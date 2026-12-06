/* =====================================================================
 * 오디오 — 제공된 효과음 파일만 재생 (합성 없음)
 * - Web Audio(AudioBuffer) 우선, 실패 시(file:// 등) HTMLAudio 풀로 대체
 * - iOS/카카오톡 인앱: 첫 터치에서 AudioContext.resume()으로 언락
 * ===================================================================== */
(function (G) {
  'use strict';
  const CFG = G.ASSET_CONFIG;
  const A = {
    ctx: null, buffers: {}, html: {}, unlocked: false, sfxOn: true, bgmOn: false, master: null, bgmNode: null, bgmEl: null, lastPlay: {},
    settingsKey: 'aleas-garden-audio',
  };
  try { const s = JSON.parse(localStorage.getItem(A.settingsKey) || '{}'); if (s.sfxOn === false) A.sfxOn = false; if (s.bgmOn) A.bgmOn = true; } catch (e) {}
  function save() { try { localStorage.setItem(A.settingsKey, JSON.stringify({ sfxOn: A.sfxOn, bgmOn: A.bgmOn })); } catch (e) {} }
  const url = p => CFG.basePath + p;
  function allFiles() {
    const set = new Set();
    Object.values(CFG.sfx).forEach(v => (v || []).forEach(f => set.add(f)));
    return [...set];
  }
  function initCtx() {
    if (A.ctx) return;
    const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return;
    try { A.ctx = new AC(); A.master = A.ctx.createGain(); A.master.gain.value = 0.9; A.master.connect(A.ctx.destination); } catch (e) { A.ctx = null; }
  }
  function loadBuffer(f) {
    if (!A.ctx || A.buffers[f]) return Promise.resolve();
    return fetch(url(f)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => A.ctx.decodeAudioData(ab, res, rej)))
      .then(buf => { A.buffers[f] = buf; })
      .catch(() => { // 대체: HTMLAudio
        if (!A.html[f]) { const el = new Audio(url(f)); el.preload = 'auto'; A.html[f] = el; }
      });
  }
  A.preload = function () { initCtx(); return Promise.all(allFiles().map(loadBuffer)); };
  A.unlock = function () {
    if (A.unlocked) return;
    initCtx();
    if (A.ctx && A.ctx.state !== 'running') { A.ctx.resume().catch(() => {}); }
    // HTMLAudio 대체 경로 언락(무음 재생 후 정지)
    Object.values(A.html).slice(0, 4).forEach(el => { try { el.muted = true; const p = el.play(); if (p) p.then(() => { el.pause(); el.currentTime = 0; el.muted = false; }).catch(() => { el.muted = false; }); } catch (e) {} });
    A.unlocked = true;
    if (A.bgmOn) A.startBgm();
  };
  A.play = function (name, opts) {
    if (!A.sfxOn) return;
    const list = CFG.sfx[name]; if (!list || !list.length) return;
    const now = Date.now(); if (A.lastPlay[name] && now - A.lastPlay[name] < 45) return; A.lastPlay[name] = now;
    const f = list[Math.floor(Math.random() * list.length)];
    const vol = (opts && opts.vol) || 1; const rate = (opts && opts.rate) || 1;
    if (A.ctx && A.buffers[f]) {
      if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
      const src = A.ctx.createBufferSource(); src.buffer = A.buffers[f]; src.playbackRate.value = rate;
      const g = A.ctx.createGain(); g.gain.value = vol; src.connect(g); g.connect(A.master); src.start(0);
      return;
    }
    let el = A.html[f]; if (!el) { el = new Audio(url(f)); A.html[f] = el; }
    try { const c = el.cloneNode(); c.volume = Math.min(1, vol); c.play().catch(() => {}); } catch (e) {}
  };
  A.startBgm = function () {
    if (!CFG.bgm || !A.bgmOn || !A.unlocked) return;
    if (A.bgmEl) { A.bgmEl.play().catch(() => {}); return; }
    const el = new Audio(url(CFG.bgm)); el.loop = true; el.volume = 0.28; A.bgmEl = el;
    el.play().catch(() => {});
  };
  A.stopBgm = function () { if (A.bgmEl) A.bgmEl.pause(); };
  A.toggleSfx = function () { A.sfxOn = !A.sfxOn; save(); return A.sfxOn; };
  A.toggleBgm = function () { A.bgmOn = !A.bgmOn; save(); if (A.bgmOn) A.startBgm(); else A.stopBgm(); return A.bgmOn; };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (A.ctx) A.ctx.suspend().catch(() => {}); if (A.bgmEl) A.bgmEl.pause(); }
    else { if (A.ctx && A.unlocked) A.ctx.resume().catch(() => {}); if (A.bgmOn && A.unlocked) A.startBgm(); }
  });
  G.AGAudio = A;
})(window);
