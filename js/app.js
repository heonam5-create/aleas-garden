/* =====================================================================
 * Alea's Garden — UI / 입력 / 렌더링
 * ===================================================================== */
(function () {
  'use strict';
  const CFG = window.ASSET_CONFIG, AG = window.AG, AU = window.AGAudio, D = window.AG_DATA;
  const { GEOM, SPECIALS } = D;
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const A = p => CFG.basePath + p;
  const gardenImg = (id, side) => A(CFG.cards.garden.replace('{id}', id).replace('{side}', side === 'back' ? 'b' : 'f'));
  const actionImg = (id, face) => A(CFG.cards.action.replace('{id}', id).replace('{face}', face));
  const icon = n => A(CFG.icons[n]);
  const ic = (n, cls) => `<img class="${cls || 'ico'}" src="${icon(n)}" alt="">`;
  const SAVE_KEY = 'aleas-garden-save-v1';

  let st = null;           // 게임 상태
  let undo = [];           // 되돌리기 스냅샷 스택(현재 액션/단계 내)
  const ui = { pileSel: null, f: 0, rot: 0, preview: null, lastTap: null, cycle: 0, freeSel: [], prevGardenLen: 0, dropKeys: new Set(), flipIds: new Set(), opts: { easy: false, adv: true } };

  /* ---------------- 공통 ---------------- */
  function setVh() { document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px'); }
  setVh();
  window.addEventListener('resize', () => { setVh(); if (st) render(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { setVh(); if (st) render(); }, 250));
  // 핀치/더블탭 확대 방지 (카카오톡 인앱 포함)
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => e.preventDefault());
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, () => AU.unlock(), { once: false, passive: true }));

  function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
  function toast(text, cls) { const t = el('div', 'toast ' + (cls || ''), text); $('#toasts').appendChild(t); setTimeout(() => t.remove(), 2700); while ($('#toasts').children.length > 2) $('#toasts').firstChild.remove(); }
  function floater(target, html) {
    const r = target.getBoundingClientRect(); const f = el('div', 'floater', html);
    f.style.left = (r.left + r.width / 2 - 20) + 'px'; f.style.top = (r.bottom - 6) + 'px';
    $('#floaters').appendChild(f); setTimeout(() => f.remove(), 1300);
  }
  function setMsg(html, err) { const m = $('#msg'); m.innerHTML = html; m.classList.toggle('err', !!err); if (err) { AU.play('error'); clearTimeout(setMsg.t); setMsg.t = setTimeout(() => m.classList.remove('err'), 900); } }
  let errTimer = null;
  function flashErr(text) { setMsg(text, true); clearTimeout(errTimer); errTimer = setTimeout(() => render(), 1800); }

  function saveGame() { try { if (st && st.phase !== 'over') { const c = AG.clone(st); c.fx = []; localStorage.setItem(SAVE_KEY, JSON.stringify(c)); } else localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  function loadGame() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.v === 1 ? s : null; } catch (e) { return null; } }

  function snap() { undo.push(JSON.stringify(st)); if (undo.length > 80) undo.shift(); }
  function doUndo() {
    if (!undo.length) { toast('되돌릴 수 있는 단계가 없어요'); return; }
    st = JSON.parse(undo.pop()); st.fx = []; ui.preview = null; ui.freeSel = []; AU.play('ui'); render(); saveGame();
  }
  // 엔진 호출 래퍼: 스냅샷 → 실행 → 효과 처리 → 렌더
  function act(fn, opts) {
    opts = opts || {};
    if (!opts.noUndo) snap();
    const before = { phase: st.phase, year: st.year };
    const r = fn();
    if (typeof r === 'string' && r) { if (!opts.noUndo) undo.pop(); flashErr(r); return r; }
    if (opts.clearUndo || st.phase !== before.phase && !(before.phase === 'chooseAction' && st.phase === 'chooseAction')) {
      if (st.phase === 'upgrade' || st.phase === 'endgame' || st.phase === 'yearStart' || st.phase === 'over') undo = [];
    }
    processFx(); render(); saveGame();
    return null;
  }

  /* ---------------- 효과(사운드/토스트) ---------------- */
  function processFx() {
    const list = st.fx.splice(0); let drawDelay = 0;
    list.forEach(e => {
      switch (e.type) {
        case 'draw': ui.newCards = true; if (drawDelay < 300) { setTimeout(() => AU.play('draw', { vol: 0.8 }), drawDelay + 150); } drawDelay += 160; break;
        case 'shuffle': AU.play('shuffle', { vol: 0.7 }); break;
        case 'pick': AU.play('pick'); break;
        case 'cubes': e.keys.forEach(k => ui.dropKeys.add(k)); AU.play(e.color === 'W' ? 'water' : 'rot'); break;
        case 'remove': AU.play('removeCube'); break;
        case 'gain': AU.play('tick');
          setTimeout(() => {
            if (e.F) { floater($('#resBlossom'), `+${e.F}${ic('blossom')}`); bump('#resBlossom'); }
            if (e.S) { floater($('#sunTrack'), `+${e.S}${ic('sun')}`); }
            if (e.R) { floater($('#resRes'), `+${e.R}${ic('pine')}`); bump('#resRes'); }
          }, 60);
          break;
        case 'milestone': AU.play('milestone'); toast(`${ic('sun')} 마일스톤 ${e.m} 달성 — 가든 확장 +1`, 'big'); break;
        case 'phase': AU.play('phase'); toast(e.text, 'big'); break;
        case 'fail': AU.play('fail'); setTimeout(() => AU.play('clearGarden'), 350); toast('수행 불가: ' + e.text, 'bad'); break;
        case 'flip': ui.flipIds.add(e.id); AU.play('flip'); setTimeout(() => AU.play('upgrade'), 180); break;
        case 'buy': AU.play('buy'); setTimeout(() => AU.play('placeCard'), 300); break;
        case 'win': AU.play('win'); break;
        case 'lose': AU.play('lose'); break;
        case 'msg': toast(e.text); break;
      }
    });
  }
  function bump(sel) { const n = $(sel); n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); }

  /* ---------------- 프리로드 ---------------- */
  function preloadList() {
    const L = [];
    D.GARDEN_CARDS.forEach(c => { L.push(gardenImg(c.id, 'front'), gardenImg(c.id, 'back')); });
    D.ACTION_CARDS.forEach(c => { L.push(actionImg(c.id, 'A'), actionImg(c.id, 'B')); });
    Object.values(CFG.icons).forEach(p => L.push(A(p)));
    L.push(A(CFG.cards.misc.sunFront));
    return L;
  }
  function boot() {
    const list = preloadList(); let done = 0;
    const tick = () => { done++; $('#bootFill').style.width = Math.round(done / list.length * 100) + '%'; if (done === list.length) finish(); };
    let finished = false;
    const finish = () => { if (finished) return; finished = true; setTimeout(goTitle, 150); };
    list.forEach(src => { const im = new Image(); im.onload = im.onerror = tick; im.src = src; });
    setTimeout(finish, 12000); // 느린 네트워크 대비
    AU.preload();
  }

  /* ---------------- 타이틀 ---------------- */
  function goTitle() {
    show('title');
    const tc = $('#titleCards'); tc.innerHTML = '';
    const ids = [['s4', 'front'], ['e3', 'back'], ['e12', 'front'], ['e10', 'back'], ['e13', 'front']];
    const w = tc.clientWidth, h = tc.clientHeight, cw = h * 0.714;
    ids.forEach(([id, side], i) => {
      const im = el('img'); im.src = gardenImg(id, side);
      const n = ids.length; const x = w / 2 - cw / 2 + (i - (n - 1) / 2) * Math.min(cw * 0.62, (w - cw) / (n - 1));
      im.style.left = x + 'px'; im.style.transform = `rotate(${(i - 2) * 6}deg)`;
      tc.appendChild(im);
    });
    $('#btnContinue').hidden = !loadGame();
    syncSoundBtns();
  }
  function segInit(id, cb) {
    $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); AU.play('ui'); cb(b.dataset.v); });
  }
  segInit('#optDiff', v => ui.opts.easy = v === 'easy');
  function syncBgmSeg() { const cur = AU.bgmOn ? AU.bgmTrack : 'off'; document.querySelectorAll('#optBgm button').forEach(b => b.classList.toggle('on', b.dataset.v === cur)); }
  $('#optBgm').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; AU.unlock();
    if (b.dataset.v === 'off') { if (AU.bgmOn) AU.toggleBgm(); }
    else { if (!AU.bgmOn) AU.toggleBgm(); AU.setBgmTrack(b.dataset.v); }
    syncBgmSeg(); syncSoundBtns();
  });
  syncBgmSeg();
  segInit('#optAdv', v => ui.opts.adv = v === '1');
  function askConfirm(text, yes) { openModal('확인', `<p>${text}</p>`, [{ label: '취소', fn: closeModal }, { label: '확인', cls: 'primary', fn: () => { closeModal(); yes(); } }]); }
  $('#btnNew').onclick = () => { if (loadGame()) askConfirm('진행 중인 게임이 있어요. 새로 시작할까요?', startNew); else startNew(); };
  function startNew() {
    st = AG.newGame(ui.opts); undo = []; ui.prevGardenLen = 0; resetUi();
    show('game'); processFx(); render(); saveGame();
    try { if (!localStorage.getItem('aleas-garden-tut')) { localStorage.setItem('aleas-garden-tut', '1'); setTimeout(showQuickGuide, 400); } } catch (e) {}
  };
  $('#btnContinue').onclick = () => { st = loadGame(); if (!st) return; st.fx = []; undo = []; ui.prevGardenLen = st.garden.length; resetUi(); show('game'); AU.play('ui'); render(); };
  $('#btnRulesT').onclick = () => openRules();
  $('#btnSoundT').onclick = () => openSound();
  $('#btnUndo').onclick = doUndo;
  $('#btnRules').onclick = () => openRules();
  $('#btnSound').onclick = () => openSound();
  $('#btnMenu').onclick = () => openMenu();
  document.querySelectorAll('img[data-icon]').forEach(i => i.src = icon(i.dataset.icon));

  function resetUi() { ui.pileSel = null; ui.preview = null; ui.freeSel = []; ui.lastTap = null; ui.f = 0; ui.rot = 0; }

  /* =================================================================
   * 렌더
   * ================================================================= */
  function render() {
    if (!st) return;
    renderHud(); renderSide(); renderGarden(); renderCtrl(); renderOverlay(); renderPending();
    $('#btnUndo').disabled = !undo.length; $('#btnUndo').classList.toggle('off', !undo.length);
    ui.dropKeys.clear(); ui.flipIds.clear(); ui.newCards = false;
  }
  const PHASE_NAME = { yearStart: '연초 · 정원 준비', chooseAction: '액션 페이즈', upgrade: '업그레이드 페이즈', endgame: '엔드게임', over: '게임 종료' };
  function renderHud() {
    const y = $('#years'); y.innerHTML = '';
    for (let i = 1; i <= 5; i++) { const s = el('span', i < st.year ? 'done' : i === st.year ? 'now' : '', i); y.appendChild(s); }
    let ph = PHASE_NAME[st.phase] || '';
    if (st.cur) ph = { water: '액션 · 워터링', waterDone: '액션 · 워터링', rotAlloc: '액션 · 복원력 분배', rot: '액션 · 로트', rotPending: '액션 · 로트', rotDone: '액션 · 보너스' }[st.cur.step] || ph;
    if (st.cur && st.cur.koi && (st.cur.step === 'rot' || st.cur.step === 'rotAlloc')) ph = '액션 · 잉어(로트→물)';
    $('#phaseLabel').textContent = ph;
    $('#resBlossom b').textContent = st.blossom;
    $('#resRes b').textContent = st.res;
    $('#resScore b').textContent = AG.score(st);
    const t = $('#sunTrack'); t.innerHTML = '';
    for (let i = 1; i <= 10; i++) { const c = el('i', (i <= st.sun ? 'on ' : '') + (AG.MILESTONES.includes(i) ? 'ms' : ''), i); t.appendChild(c); }
  }

  /* ---------- 사이드: 액션 더미 & 진행 카드 ---------- */
  function sideMetrics() {
    const board = $('#board'); const land = window.matchMedia('(orientation:landscape) and (min-aspect-ratio:4/3)').matches;
    const bh = board.clientHeight, bw = board.clientWidth;
    if (land) { const sh = bh - 12; return { land, pileH: Math.min(sh * 0.55, 280), cardH: Math.min(sh - 6, 380) }; }
    const sideH = Math.max(120, Math.min(bh * 0.36, 250, (bw - 40) / 2 / 0.714));
    return { land, pileH: sideH - 4, cardH: sideH - 4, sideH };
  }
  function faceSummary(face) {
    const w = face.water; let wt = w.cells ? `물 ${w.cells.length}칸 패턴` : (w.free === 'connected' ? `물 ${w.n}칸(연결)` : `물 ${w.n}칸(떨어지게)`);
    const rt = face.rot.map(r => (r.minusMilestone ? '(5−마일스톤)' : r.n) + (r.lock ? '🔒' : '')).join(' + ');
    const b = face.bonus || {}; const bt = [b.F ? `+${b.F}${ic('blossom')}` : '', b.S ? `+${b.S}${ic('sun')}` : ''].join(' ') || '없음';
    return `${ic('water')} ${wt} · ${ic('rot')} 로트 ${rt} · 보너스 ${bt}`;
  }
  function renderSide() {
    const m = sideMetrics(); const side = $('#side'); const piles = $('#piles'); const act = $('#active');
    if (!m.land) side.style.height = m.sideH + 'px'; else side.style.height = '';
    piles.innerHTML = ''; act.innerHTML = '';
    const acting = !!st.cur;
    const showPiles = ['yearStart', 'chooseAction'].includes(st.phase) && !acting;
    piles.style.display = showPiles ? 'flex' : 'none';
    if (showPiles) {
      [0, 1].forEach(p => {
        const top = st.piles[p][0];
        const b = el('button', 'pile' + (ui.pileSel === p ? ' sel' : '') + (top ? '' : ' empty') + (st.phase !== 'chooseAction' || acting ? ' dim' : ''));
        const h = m.pileH; b.style.height = h + 'px';
        if (top) { const im = el('img'); im.src = actionImg(top.id, top.face); im.style.height = h + 'px'; b.appendChild(im); }
        else { b.style.width = (h * 0.714) + 'px'; b.style.border = '2px dashed #cbb98f'; }
        b.appendChild(el('span', 'cnt', st.piles[p].length + '장'));
        b.onclick = () => onPile(p);
        piles.appendChild(b);
      });
    }
    if (acting) {
      const face = AG.curFace(st); const card = st.cur.card;
      const ac = el('div', 'acard'); ac.style.height = m.cardH + 'px';
      const im = el('img'); im.src = actionImg(card.id, card.face); im.style.height = m.cardH + 'px'; ac.appendChild(im);
      const four = face.water.cells && face.water.cells.some(c => c[1] === 3);
      const bands = four ? { water: [0, .63], rot: [.61, .81], bonus: [.8, 1] } : { water: [0, .555], rot: [.535, .765], bonus: [.745, 1] };
      const stepBand = { water: 'water', waterDone: 'water', rotAlloc: 'rot', rot: 'rot', rotPending: 'rot', rotDone: 'bonus' }[st.cur.step] || 'water';
      const bd = el('div', 'band'); const [a, z] = bands[stepBand]; bd.style.top = (a * 100) + '%'; bd.style.height = ((z - a) * 100) + '%'; ac.appendChild(bd);
      ac.onclick = () => zoomAction(card);
      act.appendChild(ac);
      act.appendChild(stepInfo(face));
    } else if (st.phase === 'chooseAction' && !m.land) {
      // 세로 모드: 더미 옆에 안내
    }
    if (!acting && (st.phase === 'chooseAction' || st.phase === 'yearStart')) {
      const info = el('div', 'step-info');
      if (ui.pileSel != null && st.piles[ui.pileSel][0]) {
        const top = st.piles[ui.pileSel][0]; const face = AG.ACARD[top.id][top.face];
        info.innerHTML = `<div class="sec-t">선택한 카드</div><div>${faceSummary(face)}</div>${waterMiniHtml(face.water)}`;
      } else {
        info.innerHTML = `<div class="sec-t">액션 더미</div><div>두 더미 중 한 곳의 <b>맨 위 카드</b>를 골라 위→아래 순서로 수행해요.<br>카드를 탭하면 선택, 한 번 더 탭하면 확대해 볼 수 있어요.</div>
        <div class="logbox">${st.log.slice(-3).reverse().map(l => `<p>${l}</p>`).join('')}</div>`;
      }
      if (m.land) act.appendChild(info);
    }
  }
  function waterMiniHtml(w) {
    if (!w.cells) return `<div style="margin-top:4px">${w.free === 'connected' ? `아무 모양이든 <b>상하좌우로 이어진 ${w.n}칸</b>` : `<b>서로 맞닿지 않는 ${w.n}칸</b>`}</div>`;
    return `<div style="margin-top:6px">${miniPattern(w.cells)}</div>`;
  }
  function miniPattern(pts) {
    const W = Math.max(...pts.map(p => p[0])) + 1, H = Math.max(...pts.map(p => p[1])) + 1;
    let h = `<div class="mini" style="grid-template-columns:repeat(${W},14px)">`;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = pts.find(q => q[0] === x && q[1] === y);
      if (p) h += `<i class="w${p[2] ? ' req' : ''}" style="background-image:url(${icon(p[2] === 'F' ? 'plotBlossom' : p[2] === 'P' ? 'pine' : 'water')})"></i>`;
      else h += '<i></i>';
    }
    return h + '</div>';
  }
  function stepInfo(face) {
    const c = st.cur; const box = el('div', 'step-info');
    const order = ['water', 'rot', 'bonus']; const curS = { water: 0, waterDone: 0, rotAlloc: 1, rot: 1, rotPending: 1, rotDone: 2 }[c.step];
    box.innerHTML = `<div class="steps">${['워터링', c.koi ? '로트→물(잉어)' : '로트', '보너스'].map((n, i) => `<span class="${i < curS ? 'done' : i === curS ? 'now' : ''}">${n}</span>`).join('')}</div>`;
    if (c.step === 'water') {
      const w = face.water;
      if (w.cells) { const o = curOrient(); box.innerHTML += `<div>현재 방향</div><div>${miniPattern(o.pts)}</div>`; if (w.cells.some(q => q[2])) box.innerHTML += `<div>${ic(w.cells.find(q => q[2])[2] === 'F' ? 'plotBlossom' : 'pine')} 금테 칸은 해당 아이콘을 반드시 덮어야 해요</div>`; }
      else box.innerHTML += waterMiniHtml(w) + `<div>선택 ${ui.freeSel.length}/${w.n}</div>`;
    }
    if (c.rot && ['rotAlloc', 'rot', 'rotPending', 'rotDone'].includes(c.step)) {
      const list = el('div', 'rotlist');
      if (c.step === 'rotAlloc') {
        const used = c.rot.reduce((s, x) => s + x.red, 0);
        list.appendChild(el('div', '', `${ic('pine')} 복원력 <b>${c.resPool}</b>${c.mult > 1 ? ` (획득 ${c.resUsedFrom} ×${c.mult})` : ''} · 사용 ${used}/${c.maxRed}${c.koi ? ' · 잉어 효과: 줄이지 않아도 돼요' : ''}`));
      } else if (c.resPool) list.appendChild(el('div', '', `${ic('pine')} 복원력 ${c.resPool} 사용됨`));
      c.rot.forEach((r, i) => {
        const it = el('div', 'rotitem' + (c.step === 'rot' && i === c.rotIdx ? ' now' : '') + ((c.step === 'rot' || c.step === 'rotDone' || c.step === 'rotPending') && (i < c.rotIdx || r.final === 0) ? ' done' : ''));
        const tags = [r.lock ? '<span class="tag lock">🔒잠김</span>' : '', r.cover ? `<span class="tag">덮기: ${r.cover.map(t => ic(t === 'S' ? 'plotSun' : t === 'P' ? 'pine' : 'plotBlossom')).join('/')}</span>` : '', r.diag ? '<span class="tag">대각선 연결</span>' : '', r.line ? '<span class="tag">일직선</span>' : ''].join('');
        const prog = c.step === 'rot' && i === c.rotIdx ? ` · 배치 ${c.partial.length}/${r.final}` : '';
        it.innerHTML = `<span class="n">${r.final}</span><span class="tags">${r.red ? `${r.base}−${r.red} ` : ''}${tags}${prog}</span>`;
        if (c.step === 'rotAlloc' && !r.lock) {
          const pm = el('div', 'pm'); const mi = el('button', '', '−'), pl = el('button', '', '+');
          mi.onclick = () => { act(() => AG.setRotAlloc(st, i, -1)); }; pl.onclick = () => { act(() => AG.setRotAlloc(st, i, +1)); };
          pm.append(mi, pl); it.appendChild(pm);
        }
        list.appendChild(it);
      });
      box.appendChild(list);
    }
    return box;
  }

  /* ---------- 정원 ---------- */
  let gscale = 0.6;
  function renderGarden() {
    const wrap = $('#gardenWrap'); const g = $('#garden'); g.innerHTML = '';
    const showGarden = st.garden.length > 0;
    wrap.style.display = showGarden ? 'flex' : 'none';
    if (!showGarden) return;
    const grid = AG.buildGrid(st);
    const W = wrap.clientWidth - 10, H = wrap.clientHeight - 10;
    let s = Math.min(W / (grid.cols * GEOM.pitchX), H / GEOM.cardH, 1.15);
    const sMin = Math.min(46 / GEOM.cell, H / GEOM.cardH);
    if (s < sMin) s = sMin;
    gscale = s;
    const colW = GEOM.pitchX * s, colH = GEOM.cardH * s;
    const hl = highlightSet(grid);
    const ghost = ghostSet();
    grid.cardCols.forEach((cc, ci) => {
      const entry = st.garden[cc.gi];
      const col = el('div', 'gcol');
      const isFirst = cc.sub === 0; const isLast = ci === grid.cardCols.length - 1 || grid.cardCols[ci + 1].gi !== cc.gi;
      if (isFirst) col.classList.add('first'); if (isLast) col.classList.add('last');
      if (ui.newCards && cc.gi >= ui.prevGardenLen) col.classList.add('new');
      if (ui.flipIds.has(entry.id)) col.classList.add('flipping');
      col.style.width = colW + 'px'; col.style.height = colH + 'px';
      col.style.backgroundImage = `url(${gardenImg(entry.id, entry.side)})`;
      col.style.backgroundSize = `${GEOM.cardW * s}px ${colH}px`;
      col.style.backgroundPosition = `${-(GEOM.stripX0 + GEOM.pitchX * cc.sub) * s}px 0`;
      for (let r = 0; r < 4; r++) {
        const k = AG.key(ci, r); const cell = grid.cells[k];
        const d = el('div', 'gcell' + (cell ? '' : ' hole'));
        d.dataset.k = k;
        d.style.left = ((GEOM.cellX0 - GEOM.stripX0) * s) + 'px'; d.style.top = ((GEOM.cellY0 + GEOM.pitchY * r) * s) + 'px';
        d.style.width = d.style.height = (GEOM.cell * s) + 'px';
        if (cell && st.off[k]) d.classList.add('off');
        if (hl.cells.has(k)) d.classList.add(hl.cls);
        if (ui.freeSel.includes(k) || (st.cur && st.cur.partial && st.cur.partial.includes(k))) d.classList.add('pick');
        const cube = st.cubes[k];
        if (cube) d.appendChild(cubeEl(cube, ui.dropKeys.has(k)));
        else if (ghost.has(k)) { const gc = cubeEl(ghost.get(k), false); gc.classList.add('ghost'); d.appendChild(gc); }
        col.appendChild(d);
      }
      g.appendChild(col);
    });
    ui.prevGardenLen = st.garden.length;
  }
  function cubeEl(color, drop) {
    const slot = color === 'W' ? CFG.pieces.cubeWater : CFG.pieces.cubeRot;
    const c = el('div', 'cube ' + color + (drop ? ' drop' : '') + (slot ? ' img' : ''));
    if (slot) { const im = el('img'); im.src = A(slot); c.appendChild(im); }
    return c;
  }
  function curOrient() {
    const face = AG.curFace(st); const os = AG.orientations(face.water.cells);
    const map = orientMap(face.water.cells); const oi = map[ui.f][ui.rot];
    return Object.assign({ oi }, os[oi]);
  }
  function orientMap(cells) {
    const os = AG.orientations(cells); const sigs = os.map(o => JSON.stringify(o.pts));
    const m = [[], []];
    for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) {
      let pts = cells.map(([x, y, q]) => [f ? -x : x, y, q]);
      for (let i = 0; i < r; i++) pts = pts.map(([x, y, q]) => [-y, x, q]);
      const mx = Math.min(...pts.map(p => p[0])), my = Math.min(...pts.map(p => p[1]));
      pts = pts.map(([x, y, q]) => [x - mx, y - my, q]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      m[f][r] = sigs.indexOf(JSON.stringify(pts));
    }
    return m;
  }
  function highlightSet(grid) {
    const out = { cells: new Set(), cls: 'hl' };
    if (!st.cur) return out;
    const p = st.pending[0];
    if (p && p.type === 'MIST') { Object.entries(st.cubes).forEach(([k, v]) => { if (v === 'W') out.cells.add(k); }); out.cls = 'hlr'; return out; }
    if (st.pending.length) return out;
    if (st.cur.step === 'water') {
      const face = AG.curFace(st); const w = face.water;
      if (w.cells) {
        if (ui.preview) return out;
        const cands = AG.waterCandidates(st, w); const oi = curOrient().oi;
        let use = cands.filter(c => c.oi === oi); if (!use.length) use = cands;
        use.forEach(c => c.keys.forEach(k => out.cells.add(k)));
      } else {
        Object.keys(grid.cells).forEach(k => { if (!st.cubes[k] && !ui.freeSel.includes(k)) out.cells.add(k); });
      }
    }
    if (st.cur.step === 'rot') { AG.rotCellOptions(st).forEach(k => out.cells.add(k)); out.cls = st.cur.koi ? 'hl' : 'hlr'; }
    return out;
  }
  function ghostSet() {
    const m = new Map();
    if (st.cur && st.cur.step === 'water' && ui.preview) ui.preview.keys.forEach(k => m.set(k, 'W'));
    if (st.cur && st.cur.step === 'water' && ui.freeSel.length) ui.freeSel.forEach(k => m.set(k, 'W'));
    if (st.cur && st.cur.step === 'rot') st.cur.partial.forEach(k => m.set(k, st.cur.koi ? 'W' : 'R'));
    return m;
  }

  /* ---------- 정원 탭 입력 ---------- */
  (function bindGarden() {
    const wrap = $('#gardenWrap'); let sx = 0, sy = 0, down = false;
    wrap.addEventListener('pointerdown', e => { down = true; sx = e.clientX; sy = e.clientY; });
    wrap.addEventListener('pointerup', e => {
      if (!down) return; down = false;
      if (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10) return;
      const c = document.elementFromPoint(e.clientX, e.clientY); const cell = c && c.closest('.gcell');
      if (cell) onCell(cell.dataset.k, cell.classList.contains('hole'));
    });
    wrap.addEventListener('pointercancel', () => down = false);
  })();

  function onCell(k, hole) {
    if (!st) return;
    const p = st.pending[0];
    if (p && p.type === 'MIST') { act(() => AG.mistPick(st, k)); return; }
    if (st.cur && !st.pending.length) {
      if (st.cur.step === 'water') return onWaterTap(k, hole);
      if (st.cur.step === 'rot') { if (hole) return flashErr('정원 칸이 아닌 곳이에요'); const pk = st.cur.partial; if (pk.length && pk[pk.length - 1] === k) { act(() => { AG.undoRotCell(st); }); return; } act(() => AG.addRotCell(st, k)); return; }
    }
    // 그 외: 카드 확대
    const col = +k.split(',')[0]; const grid = AG.buildGrid(st); const cc = grid.cardCols[col];
    if (cc) zoomGarden(st.garden[cc.gi]);
  }
  function onWaterTap(k, hole) {
    const face = AG.curFace(st); const w = face.water; const grid = AG.buildGrid(st);
    if (hole) return flashErr('정원 칸이 없는 자리예요');
    if (st.cubes[k]) return flashErr('이미 큐브가 있는 칸에는 물을 놓을 수 없어요');
    if (!w.cells) {
      const i = ui.freeSel.indexOf(k);
      if (i >= 0) ui.freeSel.splice(i, 1); else if (ui.freeSel.length < w.n) ui.freeSel.push(k); else return flashErr(`${w.n}칸까지만 고를 수 있어요`);
      AU.play('hover'); render(); return;
    }
    const cands = AG.waterCandidates(st, w);
    const contain = cands.filter(c => c.keys.includes(k));
    if (!contain.length) {
      const req = w.cells.find(q => q[2]);
      return flashErr(req ? '이 칸을 포함하면서 아이콘 조건(금테 칸)을 만족하는 배치가 없어요' : '이 칸을 포함하는 배치가 없어요 (정원 밖·큐브·빈자리와 겹침)');
    }
    const oi = curOrient().oi;
    const ordered = contain.filter(c => c.oi === oi).concat(contain.filter(c => c.oi !== oi));
    if (ui.lastTap === k && ui.preview) ui.cycle = (ui.cycle + 1) % ordered.length; else ui.cycle = 0;
    ui.lastTap = k; ui.preview = ordered[ui.cycle];
    setOrientFromOi(ui.preview.oi, w.cells);
    AU.play('hover'); render();
    if (ordered.length > 1) setMsg(`배치 미리보기 (${ui.cycle + 1}/${ordered.length}) — 같은 칸을 다시 탭하면 다른 배치. 확정을 누르세요.`);
  }
  function setOrientFromOi(oi, cells) { const m = orientMap(cells); for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) if (m[f][r] === oi) { if (m[ui.f][ui.rot] === oi) return; ui.f = f; ui.rot = r; return; } }
  function turn(kind) {
    const face = AG.curFace(st); const w = face.water; if (!w.cells) return;
    if (kind === 'rot') ui.rot = (ui.rot + 1) % 4; else { ui.f = 1 - ui.f; ui.rot = (4 - ui.rot) % 4; }
    AU.play('flip');
    const oi = curOrient().oi;
    if (ui.preview && ui.lastTap) {
      const c = AG.waterCandidates(st, w).find(x => x.oi === oi && x.keys.includes(ui.lastTap));
      ui.preview = c || null; ui.cycle = 0;
      render(); if (!c) setMsg('이 방향으로는 그 칸에 놓을 수 없어요. 반짝이는 칸을 탭하세요.');
      return;
    }
    render();
  }
  function suggestWater() {
    const w = AG.curFace(st).water;
    if (w.cells) {
      const cands = AG.waterCandidates(st, w); if (!cands.length) return;
      ui.sugIdx = ((ui.sugIdx || 0) + 1) % cands.length; ui.preview = cands[ui.sugIdx]; ui.lastTap = ui.preview.keys[0]; setOrientFromOi(ui.preview.oi, w.cells);
    } else {
      // 간단 추천: 가능한 첫 조합
      const grid = AG.buildGrid(st); const free = Object.keys(grid.cells).filter(k => !st.cubes[k]);
      const pick = findFree(w, free); if (pick) ui.freeSel = pick;
    }
    AU.play('hover'); render();
  }
  function findFree(w, free) {
    const res = []; let found = null;
    const rec = (i, sel) => {
      if (found) return; if (sel.length === w.n) { if (!AG.validateFreeWater(st, w, sel)) found = sel.slice(); return; }
      for (let j = i; j < free.length && !found; j++) { sel.push(free[j]); rec(j + 1, sel); sel.pop(); }
    };
    rec(0, res); return found;
  }

  /* ---------- 컨트롤 바 ---------- */
  function btn(label, cls, fn, disabled) { const b = el('button', 'btn ' + (cls || ''), label); b.onclick = () => { AU.play('ui'); fn(); }; if (disabled) b.disabled = true; return b; }
  function renderCtrl() {
    const box = $('#ctrlBtns'); box.innerHTML = '';
    const P = st.pending[0];
    if (st.phase === 'yearStart') {
      setMsg(`${st.year}년 차 정원(${st.garden.length}장)이 준비됐어요. 마음에 들지 않으면 <b>리플랜트</b>로 한 번 다시 만들 수 있어요.`);
      box.append(btn(st.replantUsed ? '리플랜트 완료' : '리플랜트 (1회)', '', () => act(() => { AG.replant(st); }, { noUndo: true }), st.replantUsed), btn('액션 페이즈 시작', 'primary', () => act(() => { AG.startActions(st); }, { noUndo: true })));
      return;
    }
    if (st.phase === 'chooseAction' && !st.cur) {
      const selTop = ui.pileSel != null && st.piles[ui.pileSel][0];
      setMsg(!selTop ? '두 액션 더미 중 하나의 맨 위 카드를 고르세요. (한 번 더 탭하면 확대)' : `${faceSummary(AG.ACARD[selTop.id][selTop.face])}`);
      box.append(btn('이 카드로 진행', 'primary', () => confirmPile(), ui.pileSel == null), btn('정원 카드 보기', '', () => openGardenList()));
      return;
    }
    if (P && P.type === 'MIST') { setMsg(`${ic('rot')} 안개가 덮였어요: 제거할 <b>워터 큐브 ${P.n - P.picked.length}개</b>를 탭하세요.`); box.append(btn('자동 선택', '', () => { const ks = Object.keys(st.cubes).filter(k => st.cubes[k] === 'W'); act(() => AG.mistPick(st, ks[0])); })); return; }
    if (P) { setMsg('선택을 기다리고 있어요…'); return; }
    if (!st.cur) { setMsg(''); return; }
    const c = st.cur; const face = AG.curFace(st);
    if (c.step === 'water') {
      const w = face.water;
      if (w.cells) {
        if (!ui.preview) setMsg(`${ic('water')} 반짝이는 칸을 탭해 물 패턴을 놓으세요. 회전/반전으로 방향을 바꿀 수 있어요.`);
        else if (!$('#msg').textContent.includes('미리보기')) setMsg(`${ic('water')} 미리보기 중 — <b>확정</b>하면 물이 놓이고 효과를 받아요.`);
        box.append(btn('⟳ 회전', '', () => turn('rot')), btn('⇋ 반전', '', () => turn('flip')), btn('추천', '', suggestWater),
          btn('확정 ✓', 'primary', () => { const keys = ui.preview.keys; ui.preview = null; ui.lastTap = null; act(() => AG.placeWater(st, keys)); }, !ui.preview));
      } else {
        setMsg(`${ic('water')} ${w.free === 'connected' ? `상하좌우로 이어진 <b>${w.n}칸</b>` : `서로 맞닿지 않는 <b>${w.n}칸</b>`}을 탭해서 고르세요. (${ui.freeSel.length}/${w.n})`);
        box.append(btn('초기화', '', () => { ui.freeSel = []; render(); }), btn('추천', '', suggestWater),
          btn('확정 ✓', 'primary', () => { const keys = ui.freeSel.slice(); const err = AG.validateFreeWater(st, w, keys); if (err) return flashErr(err); ui.freeSel = []; act(() => AG.placeWater(st, keys)); }, ui.freeSel.length !== w.n));
      }
      return;
    }
    if (c.step === 'rotAlloc') {
      const ok = AG.rotAllocFeasible(st);
      setMsg(ok ? `${ic('pine')} 복원력을 로트 덩어리에 나눠 줄이세요(🔒잠긴 로트는 불가). 확정하면 로트를 놓아요.` : '⚠ 이 분배로는 로트를 놓을 수 없어요. 분배를 바꿔 주세요.', !ok);
      box.append(btn('분배 확정', 'primary', () => act(() => AG.confirmRotAlloc(st)), !ok));
      return;
    }
    if (c.step === 'rot') {
      const r = c.rot[c.rotIdx]; const nInst = c.rot.filter(x => x.final > 0).length; const idx = c.rot.slice(0, c.rotIdx + 1).filter(x => x.final > 0).length;
      const what = c.koi ? `${ic('water')} 잉어 효과: 로트 대신 <b>물</b>` : `${ic('rot')} 로트`;
      const rules = [r.diag ? '대각선으로만 연결' : r.line ? '일직선' : '상하좌우 연결', r.cover ? '아이콘 덮기 필수' : '', nInst > 1 ? '다른 덩어리와 맞닿기 금지' : ''].filter(Boolean).join(' · ');
      setMsg(`${what} 덩어리 ${idx}/${nInst}: <b>${c.partial.length}/${r.final}칸</b> — 반짝이는 칸을 탭 (${rules})`);
      box.append(btn('한 칸 취소', '', () => act(() => { AG.undoRotCell(st); }), !c.partial.length), btn('자동 배치', '', () => act(() => AG.autoRot(st))));
      return;
    }
    setMsg('진행 중…');
  }

  /* ---------- 더미 선택 ---------- */
  function onPile(p) {
    if (st.phase === 'yearStart') { const t = st.piles[p][0]; if (t) zoomAction(t); return; }
    if (st.phase !== 'chooseAction' || st.cur) { const t = st.piles[p][0]; if (t) zoomAction(t); return; }
    if (!st.piles[p].length) return flashErr('빈 더미예요');
    if (ui.pileSel === p) { zoomAction(st.piles[p][0], true); return; }
    ui.pileSel = p; AU.play('hover'); render();
  }
  function confirmPile() {
    const p = ui.pileSel; if (p == null) return;
    ui.pileSel = null; resetUi(); undo = [];
    act(() => { AG.chooseAction(st, p); }, { noUndo: true });
  }

  /* ---------- 대기 중 선택(모달) ---------- */
  function renderPending() {
    const p = st.pending[0];
    if (!p) { if ($('#modal').dataset.pending) closeModal(); return; }
    if (p.type === 'MT') {
      openModal('미츠도모에', `<p>${ic('plotMitsudomoe')} 미츠도모에 칸이 물에 젖었어요. 받을 자원을 고르세요.</p>
        <div class="choice3"><button data-k="F">${ic('blossom', '')}블라썸 +1</button><button data-k="S">${ic('sun', '')}선라이트 +1</button><button data-k="R">${ic('pine', '')}복원력 +1</button></div>`, null, true);
      $('#modalCard').querySelectorAll('.choice3 button').forEach(b => b.onclick = () => { closeModal(); act(() => { AG.chooseMitsu(st, b.dataset.k); }); });
      $('#modal').dataset.pending = 1;
    } else if (p.type === 'SL') {
      openModal('석등', `<p>석등 칸이 로트에 덮였어요. 액션 종료 시 그 로트 큐브를 치울 수 있어요.<br>치우면 <b>블라썸 +1</b>.</p>`, [
        { label: '그대로 두기', fn: () => { closeModal(); act(() => { AG.stoneLantern(st, false); }); } },
        { label: '치우고 +1', cls: 'primary', fn: () => { closeModal(); act(() => { AG.stoneLantern(st, true); }); } }], true);
      $('#modal').dataset.pending = 1;
    }
  }

  /* ---------- 오버레이: 업그레이드 / 엔드게임 / 결과 ---------- */
  function renderOverlay() {
    const ov = $('#overlay');
    const ovOn = ['upgrade', 'endgame', 'over'].includes(st.phase);
    $('#toasts').classList.toggle('low', ovOn);
    if (st.phase === 'over') $('#toasts').innerHTML = '';
    if (!ovOn) { ov.hidden = true; ov.innerHTML = ''; return; }
    const keepScroll = ov.querySelector('.ov-body') ? ov.querySelector('.ov-body').scrollTop : 0;
    ov.hidden = false; ov.innerHTML = '';
    const head = el('div', 'ov-head'); const body = el('div', 'ov-body'); const foot = el('div', 'ov-foot');
    const wallet = `<div class="wallet">${ic('blossom', '')}${st.blossom}</div>`;
    if (st.phase === 'upgrade') {
      head.innerHTML = `<h2>${st.year}년 차 · 업그레이드</h2>${wallet}`;
      body.innerHTML = `<p style="margin:0 0 8px;font-size:13px;color:var(--ink2)">모은 블라썸으로 <b>정원 카드 업그레이드</b>(뒤집기, 승점 획득)나 <b>확장 카드 구매</b>를 원하는 만큼 하세요. 남은 블라썸은 클린업 때 사라져요.</p>`;
      body.appendChild(el('div', 'sec-t', `정원 카드 업그레이드 <small>정원에 놓인 카드만 · 비용=좌측 하단 숫자</small>`));
      body.appendChild(cardGrid(st.garden, (e, i) => zoomGarden(e, { upgradeIdx: i })));
      body.appendChild(el('div', 'sec-t', `확장 카드 <small>익스팬션 덱 위 3장 · 구매 시 가든 덱에 추가</small>`));
      if (st.market.length) body.appendChild(cardGrid(st.market.map(id => ({ id, side: 'front' })), (e, i) => zoomGarden(e, { buyIdx: i }), true));
      else body.appendChild(el('p', '', '남은 확장 카드가 없어요.'));
      body.appendChild(el('div', 'sec-t', `이번 해 기록`));
      body.appendChild(el('div', 'logbox', st.log.slice(-6).reverse().map(l => `<p>${l}</p>`).join('')));
      foot.append(btn('↶ 되돌리기', '', doUndo, !undo.length), btn('완료 → 다음 해', 'primary', () => {
        const go = () => { undo = []; resetUi(); act(() => { AG.endUpgrade(st); }, { noUndo: true }); };
        if (st.blossom > 0) askConfirm(`블라썸 ${st.blossom}개가 남았어요. 클린업 때 사라지는데 넘어갈까요?`, go); else go();
      }));
    } else if (st.phase === 'endgame') {
      head.innerHTML = `<h2>엔드게임 · 최종 업그레이드</h2>${wallet}`;
      body.innerHTML = `<p style="margin:0 0 8px;font-size:13px;color:var(--ink2)">모든 가든 카드를 펼쳤어요. 남은 블라썸으로 원하는 카드를 업그레이드한 뒤 점수를 계산하세요. 현재 <b>${AG.score(st)}점</b> / 목표 ${st.opts.easy ? 20 : 25}점</p>`;
      body.appendChild(cardGrid(st.all, (e, i) => zoomGarden(e, { upgradeIdx: i })));
      foot.append(btn('↶ 되돌리기', '', doUndo, !undo.length), btn('최종 점수 계산', 'primary', () => act(() => { AG.finishGame(st); }, { noUndo: true })));
    } else {
      const r = st.result;
      head.innerHTML = `<h2>게임 종료</h2>`;
      body.innerHTML = `<div class="result"><img src="${icon('title')}" style="width:220px"><div class="big">${ic('coin', 'ico')} ${r.score}</div>
        <div class="verdict ${r.win ? 'win' : 'lose'}">${r.win ? '아름다운 정원 완성! 승리' : '아쉽지만 패배'}</div>
        <p>목표 ${r.target}점 (${st.opts.easy ? '쉬움' : '보통'}${st.opts.adv ? ' · 어드밴스드 포함' : ''})</p>
        <div class="stats"><div>수행한 액션<br><b>${st.stats.actions}</b></div><div>모은 블라썸 총합<br><b>${st.stats.totalBlossom}</b></div>
        <div>가든 카드 수<br><b>${st.all.length}</b></div><div>업그레이드한 카드<br><b>${st.all.filter(e => e.side === 'back').length}</b></div></div></div>`;
      body.appendChild(cardGrid(st.all, e => zoomGarden(e)));
      foot.append(btn('공유하기', '', shareGame), btn('타이틀로', '', () => { ov.hidden = true; st = null; goTitle(); }), btn('다시 하기', 'primary', () => { st = AG.newGame(st.opts); undo = []; resetUi(); ov.hidden = true; processFx(); render(); saveGame(); }));
    }
    ov.append(head, body, foot);
    if (ov.dataset.phase === st.phase + st.year) body.scrollTop = keepScroll; ov.dataset.phase = st.phase + st.year;
  }
  function cardGrid(list, onTap, isMarket) {
    const g = el('div', 'cardgrid');
    list.forEach((e, i) => {
      const c = AG.CARD[e.id]; const b = el('button', 'cg' + (e.side === 'back' ? ' up' : ''));
      const im = el('img'); im.src = gardenImg(e.id, e.side); b.appendChild(im);
      const cost = c.front.cost;
      if (e.side !== 'back') { b.appendChild(el('span', 'badge', `${ic('blossom', '')}${cost}${isMarket ? '' : ` → ${ic('coin', '')}${c.back.vp}`}`)); if (st.blossom < cost) b.classList.add('cant'); }
      else b.appendChild(el('span', 'badge', `${ic('coin', '')}${c.back.vp}`));
      b.onclick = () => { AU.play('hover'); onTap(e, i); };
      g.appendChild(b);
    });
    return g;
  }

  /* ---------- 확대/모달 ---------- */
  function openModal(title, html, buttons, noClose) {
    const mc = $('#modalCard'); mc.innerHTML = '';
    const h = el('div', 'm-head', `<h3>${title}</h3>`);
    if (!noClose) { const x = el('button', 'x', '✕'); x.onclick = closeModal; h.appendChild(x); }
    const b = el('div', 'm-body', html); mc.append(h, b);
    if (buttons && buttons.length) { const f = el('div', 'm-foot'); buttons.forEach(o => f.appendChild(btn(o.label, o.cls, o.fn, o.disabled))); mc.appendChild(f); }
    $('#modal').hidden = false; delete $('#modal').dataset.pending;
    $('#modal').onclick = e => { if (e.target.id === 'modal' && !noClose) closeModal(); };
    return b;
  }
  function closeModal() { $('#modal').hidden = true; delete $('#modal').dataset.pending; }
  function specialsOf(e) {
    const c = AG.CARD[e.id]; const set = new Set();
    [c.front, c.back].forEach(f => f.cols.forEach(col => col.forEach(t => { const b = t.replace(/g$/, ''); if (SPECIALS[b]) set.add(b); })));
    return [...set];
  }
  function zoomGarden(e, o) {
    o = o || {}; const c = AG.CARD[e.id];
    const sp = specialsOf(e).map(t => `<div class="iconrow"><b style="min-width:84px">${SPECIALS[t].name}</b><span>${SPECIALS[t].desc}</span></div>`).join('');
    const html = `<div class="zoom-pair"><figure><img src="${gardenImg(e.id, 'front')}"><figcaption>앞면 · 비용 ${c.front.cost}${ic('blossom')}${e.side === 'front' ? ' (현재)' : ''}</figcaption></figure>
      <figure><img src="${gardenImg(e.id, 'back')}"><figcaption>뒷면(업그레이드) · ${c.back.vp}${ic('coin')}${e.side === 'back' ? ' (현재)' : ''}</figcaption></figure></div>
      ${c.ext ? `<p>➕ <b>가든 확장 아이콘</b>: 정원에 뽑히면 덱 바닥에서 1장을 더 뽑아 오른쪽에 붙여요.</p>` : ''}${c.adv ? '<p>✦ 어드밴스드 카드</p>' : ''}${sp}`;
    const buttons = [];
    if (o.upgradeIdx != null && e.side === 'front') buttons.push({ label: `업그레이드 (−${c.front.cost} 블라썸)`, cls: 'primary', disabled: st.blossom < c.front.cost, fn: () => { closeModal(); act(() => AG.upgradeGarden(st, o.upgradeIdx)); } });
    if (o.buyIdx != null) buttons.push({ label: `구매해 덱에 추가 (−${c.front.cost} 블라썸)`, cls: 'gold', disabled: st.blossom < c.front.cost, fn: () => { closeModal(); act(() => AG.buyExpansion(st, o.buyIdx)); } });
    openModal(c.name, html, buttons);
  }
  function zoomAction(card, selectable) {
    const face = AG.ACARD[card.id][card.face];
    const buttons = selectable ? [{ label: '이 카드로 진행', cls: 'primary', fn: () => { closeModal(); confirmPile(); } }] : [];
    openModal('액션 카드', `<div class="zoom-pair"><figure style="max-width:280px"><img src="${actionImg(card.id, card.face)}"></figure></div><p>${faceSummary(face)}</p>${waterMiniHtml(face.water)}${rotHelp(face)}`, buttons);
  }
  function rotHelp(face) {
    const t = [];
    face.rot.forEach(r => { if (r.lock) t.push('🔒 잠긴 로트는 복원력으로 줄일 수 없어요.'); if (r.cover) t.push('▶ 표시 로트는 해당 아이콘 칸을 최소 1칸 덮어야 해요.'); if (r.diag) t.push('대각선 연결 로트는 모서리끼리만 이어져요(지그재그 가능).'); if (r.line) t.push('일직선 로트는 한 줄로 이어져야 해요.'); if (r.resMult) t.push('획득한 복원력이 2배로 적용돼요.'); if (r.minusMilestone) t.push('로트 수 = 5 − 현재 마일스톤.'); });
    if (face.rot.length > 1) t.push('같은 액션의 여러 로트 덩어리는 서로 맞닿을 수 없어요.');
    return [...new Set(t)].map(x => `<p style="margin:4px 0;font-size:13px">${x}</p>`).join('');
  }
  function openGardenList() {
    const b = openModal('정원 카드', '');
    b.appendChild(el('p', '', `정원 ${st.garden.length}장 · 가든 덱 ${st.gardenDeck.length}장 · 익스팬션 덱 ${st.expDeck.length}장`));
    b.appendChild(el('div', 'sec-t', '정원'));
    b.appendChild(cardGrid(st.garden, e => zoomGarden(e)));
    if (st.gardenDeck.length) { b.appendChild(el('div', 'sec-t', '가든 덱(순서 비공개)')); b.appendChild(cardGrid(st.gardenDeck.slice().sort((a, c) => a.id.localeCompare(c.id)), e => zoomGarden(e))); }
  }
  function openSound() {
    const row = (id, label, on, vol) => `<div class="vol-row"><div class="vol-top"><b>${label}</b><button class="btn sm${on ? ' primary' : ''}" id="${id}T">${on ? '켜짐' : '꺼짐'}</button></div>
      <div class="vol-line"><span>🔈</span><input type="range" id="${id}" min="0" max="100" step="1" value="${Math.round(vol * 100)}"><span class="vol-v" id="${id}V">${Math.round(vol * 100)}</span></div></div>`;
    const tracks = (CFG.bgmTracks || []).map(t => `<button data-t="${t.id}" class="${t.id === AU.bgmTrack ? 'on' : ''}">${t.name}</button>`).join('');
    const b = openModal('소리 설정', `<div class="vol-row"><div class="vol-top"><b>배경음 선택</b></div><div class="seg trk" id="bgmPick">${tracks}</div></div>` + row('volBgm', '배경음 볼륨', AU.bgmOn, AU.bgmVol) + row('volSfx', '효과음 볼륨', AU.sfxOn, AU.sfxVol) +
      `<p style="font-size:12px;color:var(--ink2);margin:10px 0 0">카카오톡 인앱 브라우저에서는 화면을 한 번 터치한 뒤부터 소리가 나요. 설정은 자동 저장돼요.</p>`, [{ label: '닫기', cls: 'primary', fn: closeModal }]);
    AU.unlock();
    const bind = (id, setVol, toggle, getOn) => {
      const r = b.querySelector('#' + id), v = b.querySelector('#' + id + 'V'), t = b.querySelector('#' + id + 'T');
      r.addEventListener('input', () => { v.textContent = r.value; setVol(r.value / 100); sync(); });
      r.addEventListener('change', () => { if (id === 'volSfx') AU.play('ui'); });
      t.onclick = () => { toggle(); sync(); if (id === 'volSfx') AU.play('ui'); };
      const sync = () => { const on = getOn(); t.textContent = on ? '켜짐' : '꺼짐'; t.classList.toggle('primary', on); syncSoundBtns(); };
    };
    bind('volBgm', v => AU.setBgmVol(v), () => AU.toggleBgm(), () => AU.bgmOn);
    b.querySelector('#bgmPick').addEventListener('click', e => {
      const x = e.target.closest('button'); if (!x) return;
      b.querySelectorAll('#bgmPick button').forEach(y => y.classList.toggle('on', y === x));
      if (!AU.bgmOn) { AU.toggleBgm(); const t = b.querySelector('#volBgmT'); t.textContent = '켜짐'; t.classList.add('primary'); }
      AU.setBgmTrack(x.dataset.t); syncSoundBtns();
    });
    bind('volSfx', v => AU.setSfxVol(v), () => AU.toggleSfx(), () => AU.sfxOn);
  }
  function syncSoundBtns() {
    if (typeof syncBgmSeg === 'function') syncBgmSeg();
    const any = AU.sfxOn || AU.bgmOn;
    $('#btnSound').classList.toggle('off', !any);
    $('#btnSoundT').textContent = '소리 설정 (' + (AU.bgmOn ? '배경음 ' + Math.round(AU.bgmVol * 100) : '배경음 끔') + ' · ' + (AU.sfxOn ? '효과음 ' + Math.round(AU.sfxVol * 100) : '효과음 끔') + ')';
  }
  function openMenu() {
    openModal('메뉴', `<div class="logbox">${st.log.slice(-12).reverse().map(l => `<p>${l}</p>`).join('')}</div>`, [
      { label: '정원 카드', fn: () => { closeModal(); openGardenList(); } },
      { label: '공유', fn: () => { closeModal(); shareGame(); } },
      { label: '타이틀로', cls: 'danger', fn: () => { closeModal(); saveGame(); st = null; goTitle(); } }]);
  }
  function shareGame() {
    const url = location.href.split('#')[0];
    const text = st && st.result ? `알레아의 정원에서 ${st.result.score}점! (${st.result.win ? '승리' : '도전 중'}) 같이 해봐요 🌸` : '알레아의 정원 · 1인용 정원 카드게임 🌸';
    if (navigator.share) navigator.share({ title: "Alea's Garden", text, url }).catch(() => openModal('링크', `<p style="word-break:break-all">${url}</p>`));
    else if (navigator.clipboard) navigator.clipboard.writeText(text + ' ' + url).then(() => toast('링크를 복사했어요. 카톡방에 붙여넣으세요!')).catch(() => openModal('링크', `<p style="word-break:break-all">${url}</p>`));
    else openModal('링크', `<p style="word-break:break-all">${url}</p>`);
  }
  function showQuickGuide() {
    openModal('빠른 안내', `<div class="rules">
      <p>${ic('water')} <b>워터링</b>: 반짝이는 칸을 탭하면 패턴 미리보기 → ⟳회전 / ⇋반전 → <b>확정</b>.</p>
      <p>${ic('rot')} <b>로트</b>: 반짝이는 칸을 한 칸씩 탭해 이어 붙여요. 막히면 <b>자동 배치</b>.</p>
      <p>${ic('blossom')} 블라썸은 업그레이드·확장 비용, ${ic('sun')} 선라이트 마일스톤(1·3·6·10)마다 정원이 1장 넓어져요.</p>
      <p>${ic('pine')} 복원력은 바로 다음 로트 수를 줄여 줘요.</p>
      <p>더 놓을 수 없는 액션이 나오면 정원이 비워지고 업그레이드 페이즈로 넘어가요. 5년 뒤 ${ic('coin')} 25점 이상이면 승리!</p>
      <p>↶ 버튼으로 현재 액션 안에서 되돌릴 수 있고, 정원 카드를 탭하면 크게 볼 수 있어요.</p></div>`, [{ label: '시작하기', cls: 'primary', fn: closeModal }]);
  }

  /* ---------- 룰 모달 ---------- */
  function openRules() {
    const mc = $('#modalCard'); mc.innerHTML = '';
    const h = el('div', 'm-head', '<h3>룰 · 아이콘 빠른 참조</h3>'); const x = el('button', 'x', '✕'); x.onclick = closeModal; h.appendChild(x);
    const tabs = el('div', 'tabs'); const body = el('div', 'm-body rules');
    const T = { '진행': rulesFlow, '액션': rulesActions, '아이콘': rulesIcons, '카드 목록': rulesCards, '룰북 원문': rulesBook };
    Object.keys(T).forEach((n, i) => { const b = el('button', i === 0 ? 'on' : '', n); b.onclick = () => { tabs.querySelectorAll('button').forEach(z => z.classList.toggle('on', z === b)); body.innerHTML = ''; T[n](body); body.scrollTop = 0; }; tabs.appendChild(b); });
    mc.append(h, tabs, body); rulesFlow(body);
    $('#modal').hidden = false; $('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
  }
  function rulesFlow(b) {
    b.innerHTML = `<h4>목표</h4><p>5년(라운드) 동안 덱을 키워 5년 차 종료 시 가든 카드 승점 ${ic('coin')} <b>25점 이상</b>(쉬움 20점)이면 승리.</p>
    <h4>셋업</h4><ul><li>스타팅 카드 8장을 섞어 썬 카드 아래에 두면 <b>가든 덱</b>.</li><li>가든 덱 <b>바닥에서 5장</b>을 뽑아 겹쳐 놓아 5×4 정원을 만들어요. 넓은 카드는 그만큼 열을 차지해요.</li><li>익스팬션 덱 18장(어드밴스드 제외 시 13장), 액션 덱 16장은 양면을 섞어 두 더미로.</li></ul>
    <h4>① 액션 페이즈</h4><p>두 더미 중 한 곳의 맨 위 카드를 골라 위→아래(워터링 → 로트 → 보너스) 순서로 수행. <b>완전히 수행할 수 없는 액션</b>이 나오면 정원의 큐브를 모두 치우고 다음 페이즈로 (5년 차면 엔드게임).</p>
    <h4>② 업그레이드 페이즈</h4><p>익스팬션 덱 위 3장을 공개. 블라썸으로 원하는 만큼:<br>· <b>업그레이드</b>: 정원의 카드를 뒤집어 승점 획득<br>· <b>확장</b>: 공개된 카드를 사서 가든 덱에 추가<br>비용은 카드 좌측 하단 숫자.</p>
    <h4>③ 클린업</h4><p>남은 익스팬션은 덱 바닥으로, 액션 카드 모두 다시 섞어 두 더미, 가든 카드도 모두 섞기(방향 유지). 블라썸·선라이트 트랙 리셋, 연도 +1, 바닥 5장으로 새 정원. <b>리플랜트</b>: 매년 시작 시 1회 정원을 다시 만들 수 있어요.</p>
    <h4>가든 확장 ➕</h4><p>+1 아이콘 카드를 정원에 뽑으면, 또는 선라이트 마일스톤(1·3·6·10) 도달·차(티) 효과 시 덱 바닥에서 1장을 더 뽑아 정원 오른쪽에 붙여요.</p>
    <h4>엔드게임</h4><p>모든 가든 카드를 펼치고 남은 블라썸으로 업그레이드한 뒤, 뒷면(업그레이드) 카드의 승점을 합산.</p>`;
  }
  function rulesActions(b) {
    b.innerHTML = `<h4>${ic('water')} 워터링</h4><p>그려진 패턴대로 빈 칸에 워터 큐브를 놓아요(회전·반전 가능). 큐브가 있는 칸엔 못 놓아요. 어디에도 못 놓으면 수행 불가.</p>
    <div class="iconrow">${ic('plotBlossom', '')}<span>젖은 블라썸 칸 = 블라썸 +1</span></div>
    <div class="iconrow">${ic('plotSun', '')}<span>젖은 선라이트 칸 = 선라이트 +1 (최대 10, 마일스톤마다 가든 확장 +1)</span></div>
    <div class="iconrow">${ic('pine', '')}<span>젖은 소나무 칸 = 복원력 +1 → 바로 다음 로트 수를 1 줄임</span></div>
    <div class="iconrow"><span style="display:inline-block;width:34px;height:34px;border-radius:6px;background:var(--gold)"></span><span>황금 칸: 해당 자원 +1 추가</span></div>
    <h4>${ic('rot')} 로트</h4><p>표시된 수(− 복원력)만큼 빈 칸에 로트 큐브를 놓아요. 한 덩어리는 <b>상하좌우로 이어진</b> 모양. 못 놓으면 수행 불가.</p>
    <ul><li>🔒 <b>잠긴 로트</b>: 복원력으로 줄일 수 없음</li><li>▶아이콘 <b>커버링 로트</b>: 그 아이콘 칸을 최소 1칸 덮어야 함</li><li><b>대각선 연결</b>: 모서리로만 이어짐(지그재그 가능)</li><li><b>일직선</b>: 한 줄로</li><li>같은 액션의 여러 덩어리는 서로 맞닿을 수 없음(이전 액션의 로트와는 맞닿아도 됨)</li></ul>
    <h4>보너스</h4><p>카드 맨 아래의 블라썸/선라이트를 받아요.</p>
    <h4>온고잉 효과</h4><p>∞ 표시 카드는 그 칸에 큐브가 놓이는 순간 즉시 꺼져요(정원에 ✕ 표시).</p>`;
  }
  function rulesIcons(b) {
    b.innerHTML = '<h4>특수 칸</h4>' + Object.entries(SPECIALS).map(([k, v]) => `<div class="iconrow"><b style="min-width:92px">${v.name}</b><span>${v.desc}</span></div>`).join('') +
      `<h4>트랙 카드</h4><img class="rulepage" src="${A(CFG.cards.misc.track1Front)}" style="max-width:48%;display:inline-block"> <img class="rulepage" src="${A(CFG.cards.misc.track2Front)}" style="max-width:48%;display:inline-block">`;
  }
  function rulesCards(b) {
    b.appendChild(el('h4', '', '정원 카드 (앞면)'));
    const g = el('div', 'cardgrid'); D.GARDEN_CARDS.forEach(c => { const x = el('button', 'cg'); x.innerHTML = `<img src="${gardenImg(c.id, 'front')}">`; x.onclick = () => zoomGarden({ id: c.id, side: 'front' }); g.appendChild(x); }); b.appendChild(g);
    b.appendChild(el('h4', '', '액션 카드 (양면 32면)'));
    const g2 = el('div', 'cardgrid'); D.ACTION_CARDS.forEach(c => ['A', 'B'].forEach(f => { const x = el('button', 'cg'); x.innerHTML = `<img src="${actionImg(c.id, f)}">`; x.onclick = () => zoomAction({ id: c.id, face: f }); g2.appendChild(x); })); b.appendChild(g2);
  }
  function rulesBook(b) { b.innerHTML = '<p style="font-size:12px;color:var(--ink2)">공식 룰북 v1.3 (영문)</p>' + CFG.rules.map(p => `<img class="rulepage" src="${A(p)}" loading="lazy">`).join(''); }

  /* ---------- 키보드(데스크톱) ---------- */
  document.addEventListener('keydown', e => {
    if (!st || !$('#modal').hidden) return;
    if (e.key === 'r' || e.key === 'R') { if (st.cur && st.cur.step === 'water') turn('rot'); }
    if (e.key === 'f' || e.key === 'F') { if (st.cur && st.cur.step === 'water') turn('flip'); }
    if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey || !e.shiftKey)) doUndo();
    if (e.key === 'Enter') { const b = [...document.querySelectorAll('#ctrlBtns .btn.primary')].find(x => !x.disabled); if (b) b.click(); }
    if (e.key === '1' || e.key === '2') onPile(+e.key - 1);
  });

  // 디버그/테스트 훅
  window.__AG_APP = { get st() { return st; }, set st(v) { st = v; }, render, act, ui };
  boot();
})();
