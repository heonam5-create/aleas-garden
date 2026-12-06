/* =====================================================================
 * Alea's Garden v1.3 — 룰 엔진 (UI와 분리된 순수 로직, 상태는 JSON 직렬화 가능)
 * ===================================================================== */
(function (G) {
  'use strict';
  const { GARDEN_CARDS, ACTION_CARDS, SPECIALS } = G.AG_DATA;
  const CARD = Object.fromEntries(GARDEN_CARDS.map(c => [c.id, c]));
  const ACARD = Object.fromEntries(ACTION_CARDS.map(c => [c.id, c]));
  const ROWS = 4;
  const MILESTONES = [1, 3, 6, 10];
  const ONGOING = ['RS', 'PA', 'CH', 'LO', 'TK'];
  const BUDGET = 60000; // 탐색 노드 한도(초과 시 "배치 가능"으로 간주해 오판정 방지)

  const key = (c, r) => c + ',' + r;
  const unkey = k => k.split(',').map(Number);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const clone = o => JSON.parse(JSON.stringify(o));

  function parseTok(t) {
    if (!t || t === '-') return null;
    const gold = t.length > 1 && t.endsWith('g');
    return { t: gold ? t.slice(0, -1) : t, gold };
  }
  function faceOf(entry) { const c = CARD[entry.id]; return entry.side === 'back' ? c.back : c.front; }
  function faceWidth(face) {
    let w = 1; face.cols.forEach((col, i) => { if (col.some(x => x !== '-')) w = Math.max(w, i + 1); });
    return w;
  }
  function milestoneOf(sun) { return MILESTONES.filter(m => sun >= m).length; }

  /* ---------- 정원 그리드 ---------- */
  function buildGrid(st) {
    const cells = {}; let col = 0; const cardCols = [];
    st.garden.forEach((entry, gi) => {
      const face = faceOf(entry); const w = faceWidth(face);
      for (let c = 0; c < w; c++) {
        for (let r = 0; r < ROWS; r++) {
          const p = parseTok((face.cols[c] || [])[r]);
          if (p) cells[key(col + c, r)] = { c: col + c, r, t: p.t, gold: p.gold, upg: entry.side === 'back', gi };
        }
        cardCols.push({ gi, sub: c });
      }
      col += w;
    });
    return { cols: col, cells, cardCols };
  }
  const isFree = (st, grid, k) => !!grid.cells[k] && !st.cubes[k];

  /* ---------- 기하 유틸 ---------- */
  const N4 = [[1,0],[-1,0],[0,1],[0,-1]];
  const ND = [[1,1],[1,-1],[-1,1],[-1,-1]];
  function orthAdj(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1; }
  function connected(keys, dirs) {
    if (keys.length <= 1) return true;
    const set = new Set(keys); const seen = new Set([keys[0]]); const q = [keys[0]];
    while (q.length) { const [c, r] = unkey(q.pop()); for (const [dx, dy] of dirs) { const k = key(c + dx, r + dy); if (set.has(k) && !seen.has(k)) { seen.add(k); q.push(k); } } }
    return seen.size === set.size;
  }
  function orientations(cells) {
    const outs = []; const sigs = new Set();
    for (let f = 0; f < 2; f++) for (let rot = 0; rot < 4; rot++) {
      let pts = cells.map(([x, y, q]) => [f ? -x : x, y, q]);
      for (let i = 0; i < rot; i++) pts = pts.map(([x, y, q]) => [-y, x, q]);
      const mx = Math.min(...pts.map(p => p[0])), my = Math.min(...pts.map(p => p[1]));
      pts = pts.map(([x, y, q]) => [x - mx, y - my, q]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      const sig = JSON.stringify(pts);
      if (!sigs.has(sig)) { sigs.add(sig); outs.push({ pts, f, rot }); }
    }
    return outs;
  }

  /* ---------- 워터 배치 ---------- */
  function waterCandidates(st, spec) {
    const grid = buildGrid(st); const res = [];
    if (!spec.cells) return res;
    orientations(spec.cells).forEach((o, oi) => {
      const w = Math.max(...o.pts.map(p => p[0])) + 1, h = Math.max(...o.pts.map(p => p[1])) + 1;
      for (let ox = 0; ox + w <= grid.cols; ox++) for (let oy = 0; oy + h <= ROWS; oy++) {
        const ks = []; let ok = true;
        for (const [x, y, q] of o.pts) {
          const k = key(ox + x, oy + y);
          if (!isFree(st, grid, k)) { ok = false; break; }
          if (q && grid.cells[k].t !== q) { ok = false; break; }
          ks.push(k);
        }
        if (ok) res.push({ oi, keys: ks });
      }
    });
    return res;
  }
  function validateFreeWater(st, spec, keys) {
    const grid = buildGrid(st);
    if (new Set(keys).size !== keys.length) return '같은 칸을 두 번 고를 수 없어요';
    if (keys.length !== spec.n) return `${spec.n}칸을 골라야 해요`;
    for (const k of keys) { if (!grid.cells[k]) return '정원 칸이 아닌 곳이에요'; if (st.cubes[k]) return '이미 큐브가 있는 칸이에요'; }
    if (spec.free === 'connected' && !connected(keys, N4)) return '모든 칸이 상하좌우로 이어져야 해요';
    if (spec.free === 'disconnected') {
      const pts = keys.map(unkey);
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (orthAdj(pts[i], pts[j])) return '두 칸이 서로 맞닿으면 안 돼요';
    }
    return null;
  }
  function waterFeasible(st, spec) {
    if (spec.cells) return waterCandidates(st, spec).length > 0;
    const grid = buildGrid(st);
    const free = Object.keys(grid.cells).filter(k => !st.cubes[k]);
    if (spec.free === 'connected') {
      const seen = new Set();
      for (const s of free) {
        if (seen.has(s)) continue; let size = 0; const q = [s]; seen.add(s);
        while (q.length) { const [c, r] = unkey(q.pop()); size++; for (const [dx, dy] of N4) { const k = key(c + dx, r + dy); if (isFree(st, grid, k) && !seen.has(k)) { seen.add(k); q.push(k); } } }
        if (size >= spec.n) return true;
      }
      return false;
    }
    if (spec.free === 'disconnected') {
      const pts = free.map(unkey);
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (!orthAdj(pts[i], pts[j])) return true;
      return false;
    }
    return false;
  }

  /* ---------- 로트 배치 솔버 ---------- */
  function instValid(grid, inst, keys) {
    if (keys.length !== inst.final) return false;
    if (inst.cover && inst.cover.length && !keys.some(k => inst.cover.includes(grid.cells[k].t))) return false;
    if (inst.line) {
      const pts = keys.map(unkey);
      const sameR = pts.every(p => p[1] === pts[0][1]), sameC = pts.every(p => p[0] === pts[0][0]);
      if (!sameR && !sameC) return false;
      const vals = pts.map(p => sameR ? p[0] : p[1]).sort((a, b) => a - b);
      for (let i = 1; i < vals.length; i++) if (vals[i] !== vals[i - 1] + 1) return false;
      return true;
    }
    if (inst.diag) {
      const pts = keys.map(unkey);
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) if (orthAdj(pts[i], pts[j])) return false;
      return connected(keys, ND);
    }
    return connected(keys, N4);
  }

  // 사용 가능 칸: 빈 정원 칸 + 이번 액션의 다른 인스턴스와 상하좌우 비인접
  function allowedFn(st, grid, otherKeys) {
    const other = new Set(otherKeys);
    return k => {
      if (!isFree(st, grid, k) || other.has(k)) return false;
      const [c, r] = unkey(k);
      for (const [dx, dy] of N4) if (other.has(key(c + dx, r + dy))) return false;
      return true;
    };
  }

  // 시드(연결된 부분집합)를 포함하는 크기 n 배치를 열거 (Redelmeier). cb가 true 반환 시 중단.
  function enumInst(grid, inst, allowed, seed, cb, budget) {
    const n = inst.final;
    if (inst.line) {
      const opts = [];
      for (let c = 0; c < grid.cols; c++) for (let r = 0; r < ROWS; r++) {
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const ks = []; let ok = true;
          for (let i = 0; i < n; i++) { const k = key(c + dx * i, r + dy * i); if (!allowed(k) && !seed.includes(k)) { ok = false; break; } ks.push(k); }
          if (ok && seed.every(s => ks.includes(s))) opts.push(ks);
          if (n === 1) break;
        }
      }
      for (const ks of opts) { if (--budget.n < 0) return true; if (cb(ks)) return true; }
      return false;
    }
    const dirs = inst.diag ? ND : N4;
    const nb = k => { const [c, r] = unkey(k); return dirs.map(([dx, dy]) => key(c + dx, r + dy)); };
    const okAdd = (S, v) => {
      if (!inst.diag) return true;
      const p = unkey(v); return !S.some(s => orthAdj(unkey(s), p));
    };
    function rec(S, untried, seen) {
      if (--budget.n < 0) return true;
      if (S.length === n) return cb(S.slice());
      const U = untried.slice();
      while (U.length) {
        const v = U.pop();
        if (!okAdd(S, v)) continue;
        const add = []; const seen2 = new Set(seen);
        for (const w of nb(v)) if (!seen2.has(w) && allowed(w)) { seen2.add(w); add.push(w); }
        if (rec(S.concat([v]), U.concat(add), seen2)) return true;
      }
      return false;
    }
    if (seed.length) {
      if (seed.length > n) return false;
      const seen = new Set(seed); const untried = [];
      for (const s of seed) for (const w of nb(s)) if (!seen.has(w) && allowed(w)) { seen.add(w); untried.push(w); }
      return rec(seed.slice(), untried, seen);
    }
    const all = Object.keys(grid.cells).filter(allowed).sort((a, b) => { const [ac, ar] = unkey(a), [bc, br] = unkey(b); return ac - bc || ar - br; });
    const idx = Object.fromEntries(all.map((k, i) => [k, i]));
    for (let i = 0; i < all.length; i++) {
      const root = all[i];
      const allowed2 = k => idx[k] !== undefined && idx[k] > i;
      const seen = new Set([root]); const untried = [];
      for (const w of nb(root)) if (!seen.has(w) && allowed2(w)) { seen.add(w); untried.push(w); }
      const rec2 = (S, untr, sn) => {
        if (--budget.n < 0) return true;
        if (S.length === n) return cb(S.slice());
        const U = untr.slice();
        while (U.length) {
          const v = U.pop(); if (!okAdd(S, v)) continue;
          const add = []; const s2 = new Set(sn);
          for (const w of nb(v)) if (!s2.has(w) && allowed2(w)) { s2.add(w); add.push(w); }
          if (rec2(S.concat([v]), U.concat(add), s2)) return true;
        }
        return false;
      };
      if (rec2([root], untried, seen)) return true;
    }
    return false;
  }

  // instances[i..]를 모두 배치 가능한가? placed: 이미 확정된 이번 액션 셀들, partial: instances[from]의 진행 중 셀
  function solveRot(st, grid, instances, from, placed, partial, budget) {
    budget = budget || { n: BUDGET };
    const go = (i, used, part) => {
      if (budget.n < 0) return true;
      if (i >= instances.length) return true;
      const inst = instances[i];
      if (inst.final <= 0) return go(i + 1, used, []);
      const allowed = allowedFn(st, grid, used);
      let found = false;
      enumInst(grid, inst, allowed, part, ks => {
        if (!instValid(grid, inst, ks)) return false;
        if (go(i + 1, used.concat(ks), [])) { found = true; return true; }
        return false;
      }, budget);
      if (budget.n < 0) return true;
      return found;
    };
    return go(from, placed.slice(), partial.slice());
  }
  function solveRotOne(st, grid, instances, from, placed, partial) {
    // 실제 해 하나 반환 (자동 배치용)
    const budget = { n: BUDGET }; let sol = null;
    const go = (i, used, part, acc) => {
      if (i >= instances.length) { sol = acc; return true; }
      const inst = instances[i];
      if (inst.final <= 0) return go(i + 1, used, [], acc.concat([[]]));
      const allowed = allowedFn(st, grid, used); let found = false;
      enumInst(grid, inst, allowed, part, ks => {
        if (!instValid(grid, inst, ks)) return false;
        if (go(i + 1, used.concat(ks), [], acc.concat([ks]))) { found = true; return true; }
        return false;
      }, budget);
      return found;
    };
    go(from, placed.slice(), partial.slice(), []);
    return sol;
  }

  /* =================================================================
   * 게임 상태 & 진행
   * ================================================================= */
  function newGame(opts) {
    const st = {
      v: 1, opts: { easy: !!opts.easy, adv: opts.adv !== false },
      year: 1, phase: 'yearStart', blossom: 0, sun: 0, res: 0,
      gardenDeck: [], garden: [], cubes: {}, off: {}, tea: { TP: false, TC: false, done: false },
      koiPending: false, expDeck: [], market: [], piles: [[], []], discard: [],
      replantUsed: false, cur: null, pending: [], log: [], fx: [],
      stats: { actions: 0, failures: 0, maxSun: 0, totalBlossom: 0 }, result: null,
    };
    st.gardenDeck = shuffle(GARDEN_CARDS.filter(c => c.kind === 'start').map(c => ({ id: c.id, side: 'front' })));
    st.expDeck = shuffle(GARDEN_CARDS.filter(c => c.kind === 'exp' && (st.opts.adv || !c.adv)).map(c => c.id));
    dealActions(st, ACTION_CARDS.map(c => c.id));
    buildGarden(st);
    log(st, '1년 차가 시작됐어요. 정원이 만들어졌습니다.');
    return st;
  }
  function dealActions(st, ids) {
    const deck = shuffle(ids.map(id => ({ id, face: Math.random() < 0.5 ? 'A' : 'B' })));
    const half = Math.ceil(deck.length / 2);
    st.piles = [deck.slice(0, half), deck.slice(half)];
    st.discard = [];
  }
  function log(st, msg) { st.log.push(msg); if (st.log.length > 60) st.log.shift(); }
  function fx(st, e) { st.fx.push(e); }

  function drawToGarden(st, n, reason) {
    let drawn = 0;
    while (n > 0) {
      n--;
      if (!st.gardenDeck.length) { log(st, '가든 덱이 비어 더 이상 확장할 수 없어요.'); fx(st, { type: 'msg', text: '가든 덱이 비었어요' }); break; }
      const e = st.gardenDeck.pop(); // 덱 바닥에서
      st.garden.push(e); drawn++;
      fx(st, { type: 'draw', id: e.id, reason });
      if (CARD[e.id].ext) { n++; log(st, `${CARD[e.id].name}의 +1 아이콘: 카드 1장을 추가로 정원에 놓아요.`); }
    }
    return drawn;
  }
  function buildGarden(st) {
    st.garden = []; st.cubes = {}; st.off = {}; st.tea = { TP: false, TC: false, done: false }; st.koiPending = false;
    drawToGarden(st, 5, 'setup');
  }
  function replant(st) {
    if (st.phase !== 'yearStart' || st.replantUsed) return false;
    st.gardenDeck = shuffle(st.gardenDeck.concat(st.garden));
    st.replantUsed = true; buildGarden(st);
    fx(st, { type: 'shuffle' }); log(st, '리플랜트: 가든 카드를 다시 섞어 정원을 새로 만들었어요.');
    return true;
  }
  function startActions(st) { if (st.phase !== 'yearStart') return; st.phase = 'chooseAction'; fx(st, { type: 'phase', text: `${st.year}년 차 · 액션 페이즈` }); }

  /* ---------- 자원 획득 ---------- */
  function addSun(st, n, src) {
    for (let i = 0; i < n; i++) {
      if (st.sun >= 10) { fx(st, { type: 'msg', text: '선라이트 최대(10)' }); break; }
      st.sun++; st.stats.maxSun = Math.max(st.stats.maxSun, st.sun);
      if (MILESTONES.includes(st.sun)) {
        const m = milestoneOf(st.sun);
        log(st, `선라이트 마일스톤 ${m} 달성! 가든 확장 +1`); fx(st, { type: 'milestone', m });
        drawToGarden(st, 1, 'milestone');
      }
    }
  }
  function addBlossom(st, n) { st.blossom += n; if (n > 0) st.stats.totalBlossom += n; }
  function applyGains(st, g, label) {
    if (g.F) addBlossom(st, g.F);
    if (g.R) st.res += g.R;
    if (g.S) addSun(st, g.S);
    if (g.ext) drawToGarden(st, g.ext, 'tea');
    if (g.F || g.S || g.R) fx(st, { type: 'gain', F: g.F || 0, S: g.S || 0, R: g.R || 0, label });
  }

  /* ---------- 액션 선택 ---------- */
  function topCard(st, p) { return st.piles[p][0] || null; }
  function curFace(st) { const c = st.cur; return c ? ACARD[c.card.id][c.card.face] : null; }
  function chooseAction(st, p) {
    if (st.phase !== 'chooseAction' || !st.piles[p].length) return false;
    const card = st.piles[p].shift();
    st.cur = { pile: p, card, step: 'water', rot: null, rotIdx: 0, placed: [], partial: [], koi: false, sl: [], wateredNow: [] };
    st.stats.actions++;
    fx(st, { type: 'pick' });
    const face = curFace(st);
    if (!waterFeasible(st, face.water)) { failAction(st, '물 패턴을 정원 어디에도 놓을 수 없어요.'); return true; }
    return true;
  }

  function deactivateIfOngoing(st, k, grid) { const c = grid.cells[k]; if (c && ONGOING.includes(c.t) && !st.off[k]) { st.off[k] = true; log(st, `${SPECIALS[c.t].name} 효과가 꺼졌어요(큐브가 놓임).`); } }

  function placeWater(st, keys) {
    const face = curFace(st); if (!st.cur || st.cur.step !== 'water') return '지금은 물을 놓을 차례가 아니에요';
    const spec = face.water;
    if (spec.cells) {
      const cands = waterCandidates(st, spec);
      const sk = keys.slice().sort().join('|');
      if (!cands.some(c => c.keys.slice().sort().join('|') === sk)) return '패턴과 맞지 않는 배치예요';
    } else {
      const err = validateFreeWater(st, spec, keys); if (err) return err;
    }
    const grid = buildGrid(st);
    keys.forEach(k => { st.cubes[k] = 'W'; deactivateIfOngoing(st, k, grid); });
    fx(st, { type: 'cubes', color: 'W', keys });
    resolveWater(st, keys, '워터링');
    st.cur.step = 'waterDone';
    proceed(st);
    return null;
  }

  function resolveWater(st, keys, label) {
    const grid = buildGrid(st);
    const cells = keys.map(k => grid.cells[k]).filter(Boolean);
    const g = { F: 0, S: 0, R: 0, ext: 0 };
    const cnt = { F: 0, S: 0, P: 0 };
    const has = t => cells.some(c => c.t === t);
    cells.forEach(c => {
      const extra = c.gold ? 1 : 0;
      if (c.t === 'F') { g.F += 1 + extra; cnt.F++; }
      if (c.t === 'S') { g.S += 1 + extra; cnt.S++; }
      if (c.t === 'P') { g.R += 1 + extra; cnt.P++; }
    });
    const notes = [];
    if (has('BF') && cnt.F) { g.F += 2 * cnt.F; notes.push(`나비 +${2 * cnt.F}블라썸`); }
    if (has('DF')) {
      let d = 0; cells.forEach(c => { if (c.t === 'B') d += c.upg ? 2 : 1; });
      if (d) { g.F += d; notes.push(`잠자리 +${d}블라썸`); }
    }
    if (has('CR')) { g.F += cnt.F; g.S += cnt.S; g.R += cnt.P; if (cnt.F + cnt.S + cnt.P) notes.push('학 보너스'); }
    // 온고잉 (덮이지 않고 꺼지지 않은 칸)
    Object.entries(grid.cells).forEach(([k, c]) => {
      if (!ONGOING.includes(c.t) || st.cubes[k] || st.off[k]) return;
      if (c.t === 'RS' && cnt.P) { g.S += cnt.P; notes.push(`레이크드 샌드 +${cnt.P}선라이트`); }
      if (c.t === 'PA') { const n = cells.filter(x => x.t === 'S' && Math.abs(x.c - c.c) <= 1).length; if (n) { g.S += n; notes.push(`파라솔 +${n}선라이트`); } }
      if (c.t === 'CH') { const n = cells.filter(x => x.t === 'P' && Math.abs(x.c - c.c) <= 1).length; if (n) { g.F += n; g.S += n; notes.push(`치도리 +${n}/+${n}`); } }
      if (c.t === 'LO' && cnt.P >= 2) { g.F += 2; notes.push('연꽃 +2블라썸'); }
      if (c.t === 'TK' && cnt.F && cnt.S && cnt.P) { g.F += 2; notes.push('트레저 노트 +2블라썸'); }
    });
    cells.forEach(c => {
      if (c.t === 'SB') { const n = Object.entries(st.cubes).filter(([k, v]) => v === 'R' && unkey(k)[1] === c.r).length; if (n) { g.F += n; notes.push(`스프링 브리즈 +${n}블라썸`); } }
      if (c.t === 'KO') { st.koiPending = true; notes.push('잉어: 다음 로트가 물로 바뀜'); }
      if (c.t === 'TP' || c.t === 'TC') st.tea[c.t] = true;
      if (c.t === 'MT') st.pending.push({ type: 'MT', key: key(c.c, c.r) });
    });
    if (st.tea.TP && st.tea.TC && !st.tea.done) { st.tea.done = true; g.F += 3; g.ext += 1; notes.push('차: +3블라썸, 가든 확장 +1'); }
    applyGains(st, g, label);
    // 다리: 선라이트 정산 후 현재 마일스톤 기준
    cells.forEach(c => { if (c.t === 'BR') { const x = milestoneOf(st.sun); notes.push(`다리 +${x}블라썸 · +2선라이트`); applyGains(st, { F: x }, '다리'); applyGains(st, { S: 2 }, '다리'); } });
    if (notes.length) log(st, notes.join(' · '));
    st.cur && (st.cur.wateredNow = keys.slice());
  }

  function chooseMitsu(st, kind) {
    const p = st.pending[0]; if (!p || p.type !== 'MT') return;
    st.pending.shift();
    applyGains(st, { [kind]: 1 }, '미츠도모에');
    proceed(st);
  }

  /* ---------- 로트 ---------- */
  function setupRot(st) {
    const face = curFace(st); const ms = milestoneOf(st.sun);
    const mult = Math.max(1, ...face.rot.map(r => r.resMult || 1));
    const inst = face.rot.map(r => ({ base: r.minusMilestone ? Math.max(0, r.n - ms) : r.n, lock: !!r.lock, cover: r.cover || null, diag: !!r.diag, line: !!r.line, red: 0, final: 0 }));
    inst.forEach(i => i.final = i.base);
    const koi = st.koiPending; st.koiPending = false;
    const resPool = st.res * mult;
    st.cur.rot = inst; st.cur.koi = koi; st.cur.resPool = resPool; st.cur.resUsedFrom = st.res; st.cur.mult = mult;
    st.res = 0; // 복원력은 이번 로트 액션에서 소모
    const reducible = inst.map((x, i) => x.lock ? -1 : i).filter(i => i >= 0);
    const maxRed = Math.min(resPool, reducible.reduce((s, i) => s + inst[i].base, 0));
    st.cur.maxRed = maxRed;
    const grid = buildGrid(st);
    // 가능한 분배 탐색
    const splits = [];
    const gen = (idx, left, arr) => {
      if (idx === reducible.length) { if (koi ? true : left === 0) splits.push(arr.slice()); return; }
      const i = reducible[idx];
      for (let v = Math.min(left, inst[i].base); v >= 0; v--) { arr[idx] = v; gen(idx + 1, left - v, arr); }
    };
    if (koi) { for (let t = maxRed; t >= 0; t--) gen(0, t, []); } else gen(0, maxRed, []);
    const feasible = [];
    for (const sp of splits.slice(0, 200)) {
      const test = inst.map(x => ({ ...x })); sp.forEach((v, j) => { const i = reducible[j]; test[i].red = v; test[i].final = test[i].base - v; });
      if (solveRot(st, grid, test, 0, [], [], { n: 20000 })) { feasible.push(sp); if (koi || feasible.length > 0) break; }
    }
    if (!feasible.length) { failAction(st, koi ? '물(잉어 효과)을 로트 규칙대로 놓을 수 없어요.' : '로트를 정원에 놓을 수 없어요.'); return false; }
    const sp = feasible[0]; sp.forEach((v, j) => { const i = reducible[j]; inst[i].red = v; inst[i].final = inst[i].base - v; });
    st.cur.reducible = reducible;
    const needAlloc = reducible.length > 1 && maxRed > 0 || (koi && maxRed > 0);
    st.cur.step = needAlloc ? 'rotAlloc' : 'rot';
    st.cur.rotIdx = 0; st.cur.placed = []; st.cur.partial = [];
    if (st.cur.step === 'rot') advanceRotIdx(st);
    return true;
  }
  function setRotAlloc(st, i, delta) {
    const c = st.cur; if (!c || c.step !== 'rotAlloc') return;
    const inst = c.rot[i]; if (inst.lock) return;
    const used = c.rot.reduce((s, x) => s + x.red, 0);
    const nv = inst.red + delta;
    if (nv < 0 || nv > inst.base) return;
    if (delta > 0 && used >= c.maxRed) {
      // 다른 인스턴스에서 하나 가져오기(필수 사용 규칙 유지)
      if (c.koi) return;
      const donor = c.rot.findIndex((x, j) => j !== i && !x.lock && x.red > 0);
      if (donor < 0) return; c.rot[donor].red--; c.rot[donor].final++;
    }
    if (delta < 0 && !c.koi) {
      const recv = c.rot.findIndex((x, j) => j !== i && !x.lock && x.red < x.base);
      if (recv < 0) return; c.rot[recv].red++; c.rot[recv].final--;
    }
    inst.red = nv; inst.final = inst.base - nv;
  }
  function rotAllocFeasible(st) { const c = st.cur; return solveRot(st, buildGrid(st), c.rot, 0, [], []); }
  function confirmRotAlloc(st) {
    const c = st.cur; if (!c || c.step !== 'rotAlloc') return '지금은 분배 단계가 아니에요';
    if (!rotAllocFeasible(st)) return '이 분배로는 로트를 놓을 수 없어요. 분배를 바꿔 주세요.';
    c.step = 'rot'; advanceRotIdx(st); return null;
  }
  function advanceRotIdx(st) {
    const c = st.cur;
    while (c.rotIdx < c.rot.length && c.rot[c.rotIdx].final <= 0) c.rotIdx++;
    if (c.rotIdx >= c.rot.length) { finishRot(st); }
  }
  function placedKeys(c) { return c.placed.flat(); }
  function rotCellOptions(st) {
    // 현재 인스턴스에 추가 가능한 칸(완성 가능성까지 검증)
    const c = st.cur; if (!c || c.step !== 'rot') return [];
    const grid = buildGrid(st); const inst = c.rot[c.rotIdx];
    const used = placedKeys(c); const allowed = allowedFn(st, grid, used);
    const out = [];
    Object.keys(grid.cells).forEach(k => {
      if (c.partial.includes(k) || !allowed(k)) return;
      const part = c.partial.concat([k]);
      if (part.length > inst.final) return;
      // 국소 조건
      if (c.partial.length) {
        const p = unkey(k);
        if (inst.line) { const pts = part.map(unkey); const sr = pts.every(q => q[1] === pts[0][1]), sc = pts.every(q => q[0] === pts[0][0]); if (!sr && !sc) return; }
        else if (inst.diag) { if (c.partial.some(s => orthAdj(unkey(s), p))) return; if (!c.partial.some(s => { const q = unkey(s); return Math.abs(q[0] - p[0]) === 1 && Math.abs(q[1] - p[1]) === 1; })) return; }
        else if (!c.partial.some(s => orthAdj(unkey(s), p))) return;
      }
      if (solveRot(st, grid, c.rot, c.rotIdx, used, part, { n: 8000 })) out.push(k);
    });
    return out;
  }
  function addRotCell(st, k) {
    const c = st.cur; if (!c || c.step !== 'rot') return '지금은 로트를 놓을 차례가 아니에요';
    const grid = buildGrid(st);
    if (!grid.cells[k]) return '정원 칸이 아닌 곳이에요';
    if (st.cubes[k]) return '이미 큐브가 있는 칸이에요';
    const opts = rotCellOptions(st);
    if (!opts.includes(k)) {
      const inst = c.rot[c.rotIdx];
      const used = placedKeys(c); const p = unkey(k);
      if (used.some(u => orthAdj(unkey(u), p))) return '같은 액션의 다른 로트 덩어리와 맞닿을 수 없어요';
      if (c.partial.length) {
        if (inst.line) return '이 로트는 한 줄(직선)로 이어져야 해요';
        if (inst.diag) return '이 로트는 대각선으로만 이어져야 해요(변끼리 맞닿으면 안 됨)';
        if (!c.partial.some(s => orthAdj(unkey(s), p))) return '로트는 상하좌우로 이어져야 해요';
      }
      if (inst.cover) return '이 칸을 고르면 덮어야 할 아이콘 조건/나머지 배치를 만족할 수 없어요';
      return '이 칸을 고르면 나머지 로트를 놓을 수 없어요';
    }
    c.partial.push(k);
    const inst = c.rot[c.rotIdx];
    if (c.partial.length === inst.final) commitRotInstance(st);
    return null;
  }
  function undoRotCell(st) { const c = st.cur; if (c && c.step === 'rot' && c.partial.length) { c.partial.pop(); return true; } return false; }
  function autoRot(st) {
    const c = st.cur; if (!c || c.step !== 'rot') return;
    const sol = solveRotOne(st, buildGrid(st), c.rot, c.rotIdx, placedKeys(c), c.partial);
    if (!sol) return '자동 배치를 찾지 못했어요';
    const ks = sol[0]; c.partial = ks.slice(); commitRotInstance(st); return null;
  }
  function commitRotInstance(st) {
    const c = st.cur; const grid = buildGrid(st); const ks = c.partial.slice();
    const color = c.koi ? 'W' : 'R';
    ks.forEach(k => { st.cubes[k] = color; deactivateIfOngoing(st, k, grid); });
    fx(st, { type: 'cubes', color, keys: ks });
    c.placed.push(ks); c.partial = [];
    if (!c.koi) {
      ks.forEach(k => {
        const cell = grid.cells[k];
        if (cell.t === 'MU') { applyGains(st, { F: 2 }, '버섯'); log(st, '버섯이 로트에 덮였어요: +2 블라썸'); }
        if (cell.t === 'SL') c.sl.push(k);
        if (cell.t === 'MS') {
          const x = milestoneOf(st.sun); const water = Object.values(st.cubes).filter(v => v === 'W').length;
          const n = Math.min(x, water);
          if (n > 0) st.pending.push({ type: 'MIST', n, picked: [] });
          st.pending.push({ type: 'MIST_GAIN' });
        }
      });
    }
    c.rotIdx++;
    if (st.pending.length) { c.step = 'rotPending'; proceed(st); return; }
    advanceRotIdx(st);
  }
  function mistPick(st, k) {
    const p = st.pending[0]; if (!p || p.type !== 'MIST') return '지금은 안개 효과 차례가 아니에요';
    if (st.cubes[k] !== 'W') return '워터 큐브를 골라 주세요';
    delete st.cubes[k]; p.picked.push(k); fx(st, { type: 'remove', keys: [k] });
    if (p.picked.length >= p.n) { st.pending.shift(); proceed(st); }
    return null;
  }
  function finishRot(st) {
    const c = st.cur;
    if (c.koi) { resolveWater(st, placedKeys(c), '잉어(물)'); }
    c.step = 'rotDone';
    c.sl.forEach(k => { if (st.cubes[k] === 'R') st.pending.push({ type: 'SL', key: k }); });
    proceed(st);
  }
  function stoneLantern(st, yes) {
    const p = st.pending[0]; if (!p || p.type !== 'SL') return;
    st.pending.shift();
    if (yes) { delete st.cubes[p.key]; fx(st, { type: 'remove', keys: [p.key] }); applyGains(st, { F: 1 }, '석등'); log(st, '석등: 로트를 치우고 +1 블라썸'); }
    proceed(st);
  }

  /* ---------- 진행 컨트롤러 ---------- */
  function proceed(st) {
    let guard = 0;
    while (st.cur && guard++ < 20) {
      if (st.pending.length) {
        const p = st.pending[0];
        if (p.type === 'MIST_GAIN') { st.pending.shift(); applyGains(st, { S: 2 }, '안개'); log(st, '안개가 로트에 덮였어요: 선라이트 +2'); continue; }
        if (p.type === 'MIST' && Object.values(st.cubes).filter(v => v === 'W').length === 0) { st.pending.shift(); continue; }
        return; // UI 입력 대기
      }
      const c = st.cur;
      if (c.step === 'waterDone') { if (!setupRot(st)) return; if (st.cur && (st.cur.step === 'rotAlloc' || st.cur.step === 'rot')) return; continue; }
      if (c.step === 'rotPending') { c.step = 'rot'; advanceRotIdx(st); if (st.cur && st.cur.step === 'rot') return; continue; }
      if (c.step === 'rotDone') {
        const b = curFace(st).bonus || {};
        if (b.F || b.S) applyGains(st, { F: b.F || 0, S: b.S || 0 }, '보너스');
        st.discard.push(c.card); st.cur = null; st.phase = 'chooseAction';
        if (!st.piles[0].length && !st.piles[1].length) { failAction(st, '액션 카드를 모두 사용했어요.'); }
        return;
      }
      return;
    }
  }

  /* ---------- 실패/페이즈 전환 ---------- */
  function failAction(st, why) {
    if (st.cur) st.discard.push(st.cur.card);
    st.cur = null; st.pending = [];
    st.stats.failures++;
    log(st, `${why} 정원의 큐브를 모두 치우고 다음 페이즈로 넘어가요.`);
    fx(st, { type: 'fail', text: why });
    st.cubes = {}; st.res = 0; st.koiPending = false;
    if (st.year >= 5) { startEndgame(st); }
    else {
      st.phase = 'upgrade';
      st.market = [];
      for (let i = 0; i < 3 && st.expDeck.length; i++) st.market.push(st.expDeck.shift());
      fx(st, { type: 'phase', text: `${st.year}년 차 · 업그레이드 페이즈` });
    }
  }
  function upgradeCost(entry) { return CARD[entry.id].front.cost; }
  function upgradeGarden(st, gi) {
    const list = st.phase === 'endgame' ? st.all : st.garden;
    if (st.phase !== 'upgrade' && st.phase !== 'endgame') return '업그레이드 페이즈가 아니에요';
    const e = list[gi]; if (!e || e.side === 'back') return '이미 업그레이드된 카드예요';
    const cost = upgradeCost(e); if (st.blossom < cost) return `블라썸이 부족해요 (필요 ${cost})`;
    st.blossom -= cost; e.side = 'back';
    fx(st, { type: 'flip', id: e.id }); log(st, `${CARD[e.id].name} 업그레이드 (-${cost} 블라썸, +${CARD[e.id].back.vp} 승점)`);
    return null;
  }
  function buyExpansion(st, mi) {
    if (st.phase !== 'upgrade') return '업그레이드 페이즈가 아니에요';
    const id = st.market[mi]; if (!id) return '';
    const cost = CARD[id].front.cost; if (st.blossom < cost) return `블라썸이 부족해요 (필요 ${cost})`;
    st.blossom -= cost; st.market.splice(mi, 1);
    st.gardenDeck.push({ id, side: 'front' });
    fx(st, { type: 'buy', id }); log(st, `${CARD[id].name} 확장 카드를 가든 덱에 추가했어요 (-${cost} 블라썸)`);
    return null;
  }
  function endUpgrade(st) {
    if (st.phase !== 'upgrade') return;
    // 클린업
    st.expDeck = st.expDeck.concat(st.market); st.market = [];
    dealActions(st, ACTION_CARDS.map(c => c.id));
    st.gardenDeck = shuffle(st.gardenDeck.concat(st.garden)); st.garden = [];
    st.blossom = 0; st.sun = 0; st.res = 0;
    st.year++; st.replantUsed = false;
    buildGarden(st);
    st.phase = 'yearStart';
    fx(st, { type: 'shuffle' }); fx(st, { type: 'phase', text: `${st.year}년 차 시작` });
    log(st, `클린업 완료. ${st.year}년 차가 시작됐어요.`);
  }
  function startEndgame(st) {
    st.phase = 'endgame'; st.all = st.garden.concat(st.gardenDeck); st.garden = []; st.gardenDeck = [];
    st.cubes = {};
    fx(st, { type: 'phase', text: '엔드게임 · 마지막 업그레이드' });
    log(st, '5년 차가 끝났어요. 남은 블라썸으로 원하는 카드를 업그레이드하세요.');
  }
  function score(st) {
    const list = st.phase === 'endgame' || st.phase === 'over' ? st.all : st.garden.concat(st.gardenDeck);
    return list.reduce((s, e) => s + (e.side === 'back' ? CARD[e.id].back.vp : 0), 0);
  }
  function finishGame(st) {
    if (st.phase !== 'endgame') return;
    const sc = score(st); const target = st.opts.easy ? 20 : 25;
    st.phase = 'over'; st.result = { score: sc, target, win: sc >= target };
    fx(st, { type: st.result.win ? 'win' : 'lose' });
  }

  G.AG = {
    CARD, ACARD, SPECIALS, ROWS, MILESTONES, key, unkey, clone, buildGrid, faceOf, faceWidth, milestoneOf, orientations,
    newGame, replant, startActions, topCard, curFace, chooseAction, waterCandidates, waterFeasible, validateFreeWater,
    placeWater, chooseMitsu, setRotAlloc, rotAllocFeasible, confirmRotAlloc, rotCellOptions, addRotCell, undoRotCell, autoRot,
    mistPick, stoneLantern, upgradeGarden, upgradeCost, buyExpansion, endUpgrade, score, finishGame, proceed,
  };
})(typeof window !== 'undefined' ? window : globalThis);
