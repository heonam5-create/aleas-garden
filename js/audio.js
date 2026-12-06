/* =====================================================================
 * 오디오 — 제공된 파일만 재생 (합성 없음)
 * - 효과음: Web Audio(AudioBuffer) → 효과음 볼륨 → 리미터(겹쳐도 찢어지지 않게) → 출력
 * - 배경음: <audio> 요소를 Web Audio 게인에 연결(iOS는 audio.volume을 무시하므로 게인으로 조절)
 * - 동시 재생 수 제한, 같은 소리 연타 제한, 첫 터치 언락(카카오톡 인앱 포함)
 * ===================================================================== */
(function (G) {
  'use strict';
  const CFG = G.ASSET_CONFIG;
  const A = {
    ctx: null, buffers: {}, html: {}, unlocked: false,
    sfxOn: true, bgmOn: true, sfxVol: 0.8, bgmVol: CFG.bgmDefaultVolume != null ? CFG.bgmDefaultVolume : 0.3, bgmTrack: CFG.bgmDefault || ((CFG.bgmTracks || [])[0] || {}).id,
    sfxGain: null, bgmGain: null, limiter: null, bgmEl: null, bgmSrc: null,
    lastPlay: {}, voices: [], MAX_VOICES: 6, settingsKey: 'aleas-garden-audio-v4',
  };
  try {
    const s = JSON.parse(localStorage.getItem(A.settingsKey) || '{}');
    ['sfxOn', 'bgmOn'].forEach(k => { if (typeof s[k] === 'boolean') A[k] = s[k]; });
    ['sfxVol', 'bgmVol'].forEach(k => { if (typeof s[k] === 'number') A[k] = Math.min(1, Math.max(0, s[k])); });
    if (s.bgmTrack && (CFG.bgmTracks || []).some(t => t.id === s.bgmTrack)) A.bgmTrack = s.bgmTrack;
  } catch (e) {}
  function save() { try { localStorage.setItem(A.settingsKey, JSON.stringify({ sfxOn: A.sfxOn, bgmOn: A.bgmOn, sfxVol: A.sfxVol, bgmVol: A.bgmVol, bgmTrack: A.bgmTrack })); } catch (e) {} }
  const url = p => CFG.basePath + p + (CFG.version ? '?v=' + CFG.version : '');
  const curve = v => v * v; // 사람 귀에 자연스러운 볼륨 곡선
  function allFiles() { const set = new Set(); Object.values(CFG.sfx).forEach(v => (v || []).forEach(f => set.add(f))); return [...set]; }

  function initCtx() {
    if (A.ctx) return;
    const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return;
    try {
      A.ctx = new AC();
      // 리미터: 여러 소리가 겹쳐도 0dB를 넘어 '지직' 찢어지지 않게
      const lim = A.ctx.createDynamicsCompressor();
      lim.threshold.value = -12; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.15;
      lim.connect(A.ctx.destination); A.limiter = lim;
      A.sfxGain = A.ctx.createGain(); A.sfxGain.connect(lim);
      A.bgmGain = A.ctx.createGain(); A.bgmGain.connect(A.ctx.destination);
      applyVolumes();
    } catch (e) { A.ctx = null; }
  }
  function applyVolumes() {
    if (A.sfxGain) A.sfxGain.gain.value = A.sfxOn ? curve(A.sfxVol) : 0;
    if (A.bgmGain) {
      const t = A.ctx.currentTime; const g = A.bgmGain.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(A.bgmOn ? A.bgmVol : 0, t + 0.25);
    }
    if (A.bgmEl && !A.bgmSrc) A.bgmEl.volume = A.bgmOn ? A.bgmVol : 0; // 대체 경로
  }
  function loadBuffer(f) {
    if (!A.ctx || A.buffers[f]) return Promise.resolve();
    return fetch(url(f)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => A.ctx.decodeAudioData(ab, res, rej)))
      .then(buf => { A.buffers[f] = buf; })
      .catch(() => { if (!A.html[f]) { const el = new Audio(url(f)); el.preload = 'auto'; A.html[f] = el; } });
  }
  A.preload = function () { initCtx(); return Promise.all(allFiles().map(loadBuffer)); };
  A.unlock = function () {
    initCtx();
    if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
    if (A.unlocked) return;
    A.unlocked = true;
    if (A.bgmOn) A.startBgm();
  };
  A.play = function (name, opts) {
    if (!A.sfxOn || A.sfxVol <= 0) return;
    const list = CFG.sfx[name]; if (!list || !list.length) return;
    const now = performance.now();
    if (A.lastPlay[name] && now - A.lastPlay[name] < 70) return; // 같은 소리 연타 방지
    A.lastPlay[name] = now;
    const f = list[Math.floor(Math.random() * list.length)];
    const vol = Math.min(1, (opts && opts.vol) || 1);
    if (A.ctx && A.buffers[f]) {
      if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
      // 동시 재생 수 제한(가장 오래된 소리부터 정리)
      A.voices = A.voices.filter(v => v.end > A.ctx.currentTime);
      while (A.voices.length >= A.MAX_VOICES) { const v = A.voices.shift(); try { v.src.stop(); } catch (e) {} }
      const src = A.ctx.createBufferSource(); src.buffer = A.buffers[f];
      const g = A.ctx.createGain(); g.gain.value = vol;
      src.connect(g); g.connect(A.sfxGain); src.start(0);
      A.voices.push({ src, end: A.ctx.currentTime + src.buffer.duration });
      return;
    }
    let el = A.html[f]; if (!el) { el = new Audio(url(f)); A.html[f] = el; }
    try { const c = el.cloneNode(); c.volume = Math.min(1, vol * curve(A.sfxVol)); c.play().catch(() => {}); } catch (e) {}
  };
  function trackFile() { const t = (CFG.bgmTracks || []).find(x => x.id === A.bgmTrack) || (CFG.bgmTracks || [])[0]; return t ? t.file : null; }
  A.startBgm = function () {
    const file = trackFile();
    if (!file || !A.bgmOn || !A.unlocked) return;
    if (!A.bgmEl) {
      const el = new Audio(url(file)); el.loop = true; el.preload = 'auto'; A.bgmEl = el; A.bgmFile = file;
      try { if (A.ctx) { A.bgmSrc = A.ctx.createMediaElementSource(el); A.bgmSrc.connect(A.bgmGain); A.bgmGain.gain.value = 0; } } catch (e) { A.bgmSrc = null; }
    }
    applyVolumes();
    A.bgmEl.play().catch(() => {});
  };
  A.setBgmTrack = function (id) {
    if (!(CFG.bgmTracks || []).some(t => t.id === id)) return;
    A.bgmTrack = id; save();
    if (!A.bgmEl) { if (A.bgmOn) A.startBgm(); return; }
    const file = trackFile(); if (file === A.bgmFile) { if (A.bgmOn) A.startBgm(); return; }
    // 짧게 줄였다가 곡 교체 후 다시 키우기
    if (A.bgmGain && A.ctx) { const t = A.ctx.currentTime; A.bgmGain.gain.cancelScheduledValues(t); A.bgmGain.gain.setValueAtTime(A.bgmGain.gain.value, t); A.bgmGain.gain.linearRampToValueAtTime(0, t + 0.2); }
    setTimeout(() => { A.bgmEl.src = url(file); A.bgmFile = file; A.bgmEl.currentTime = 0; if (A.bgmOn) { A.bgmOn = true; A.startBgm(); } }, 220);
  };
  A.stopBgm = function () { if (A.bgmEl) A.bgmEl.pause(); };
  A.setSfxVol = function (v) { A.sfxVol = v; if (v > 0) A.sfxOn = true; applyVolumes(); save(); };
  A.setBgmVol = function (v) { A.bgmVol = v; if (v > 0 && !A.bgmOn) { A.bgmOn = true; A.startBgm(); } applyVolumes(); save(); };
  A.toggleSfx = function () { A.sfxOn = !A.sfxOn; applyVolumes(); save(); return A.sfxOn; };
  A.toggleBgm = function () { A.bgmOn = !A.bgmOn; if (A.bgmOn) A.startBgm(); else { applyVolumes(); setTimeout(() => { if (!A.bgmOn) A.stopBgm(); }, 300); } save(); return A.bgmOn; };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (A.ctx) A.ctx.suspend().catch(() => {}); if (A.bgmEl) A.bgmEl.pause(); }
    else { if (A.ctx && A.unlocked) A.ctx.resume().catch(() => {}); if (A.bgmOn && A.unlocked) A.startBgm(); }
  });
  G.AGAudio = A;
})(window);
