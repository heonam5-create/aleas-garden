/* =====================================================================
 * Alea's Garden v1.3 — 카드 데이터 (46장)
 * 출처: AleasGarden_1cardLayout_v1-3.pdf (1장=1페이지, 앞/뒤 순서)
 *
 * 정원 카드 면(face) 표기: cols = [ [r0,r1,r2,r3], [..], ... ]  (왼쪽 열부터)
 *   '-'  : 칸 없음(구멍)          'B' : 빈 칸
 *   'F'  : 블라썸(꽃)             'S' : 선라이트(태양)      'P' : 소나무(복원력)
 *   'g' 접미사 : 골든 플롯 (예: 'Fg' = 황금 블라썸, 자원 +1 추가)
 *   특수: MT 미츠도모에, MU 버섯, CH 치도리, PA 파라솔, RS 레이크드 샌드,
 *         SB 스프링 브리즈, TP 찻주전자, TC 찻잔, BF 나비, DF 잠자리, CR 학,
 *         KO 잉어, BR 다리, MS 안개, LO 연꽃, TK 매듭(트레저 노트), SL 석등
 *   front.cost = 업그레이드/구매 비용(블라썸) · back.vp = 승점(코인)
 *   ext = 가든 확장(+1) 아이콘 · adv = 어드밴스드 카드
 * ===================================================================== */
(function (G) {
  'use strict';

  const GARDEN_CARDS = [
    // ---- 스타팅 카드 8장 ----
    { id: 's1', kind: 'start', name: '스타팅 카드', front: { cols: [['F','B','B','P']], cost: 2 }, back: { cols: [['F','B','P','P']], vp: 1 } },
    { id: 's2', kind: 'start', name: '스타팅 카드', front: { cols: [['B','F','B','S']], cost: 2 }, back: { cols: [['S','F','B','S']], vp: 1 } },
    { id: 's3', kind: 'start', name: '스타팅 카드', front: { cols: [['B','P','B','F']], cost: 2 }, back: { cols: [['F','P','B','F']], vp: 1 } },
    { id: 's4', kind: 'start', name: '스타팅 카드', front: { cols: [['S','B','F','B']], cost: 4 }, back: { cols: [['S','B','Fg','B']], vp: 2 } },
    { id: 's5', kind: 'start', name: '스타팅 카드', front: { cols: [['B','B','F','S']], cost: 4 }, back: { cols: [['B','B','F','Sg']], vp: 2 } },
    { id: 's6', kind: 'start', name: '스타팅 카드', front: { cols: [['B','S','P','B']], cost: 4 }, back: { cols: [['B','S','Pg','B']], vp: 2 } },
    { id: 's7', kind: 'start', name: '스타팅 카드', front: { cols: [['P','B','S','B']], cost: 6 }, back: { cols: [['P','Sg','Sg','B']], vp: 3 } },
    { id: 's8', kind: 'start', name: '스타팅 카드', front: { cols: [['P','F','B','B']], cost: 6 }, back: { cols: [['P','Fg','F','B']], vp: 3 } },
    // ---- 익스팬션 카드 18장 ----
    { id: 'e1', kind: 'exp', name: '넓은 화단', front: { cols: [['B','F','B','B'], ['S','B','F','P']], cost: 5 }, back: { cols: [['B','Fg','B','B'], ['S','B','F','Pg']], vp: 5 } },
    { id: 'e2', kind: 'exp', name: '구불구불 화단', ext: true, front: { cols: [['S','B','-','-'], ['-','F','-','-'], ['-','B','P','-']], cost: 3 }, back: { cols: [['S','B','B','-'], ['-','Fg','-','-'], ['B','B','P','-']], vp: 3 } },
    { id: 'e3', kind: 'exp', name: '미츠도모에', ext: true, front: { cols: [['-','MT','B','MT']], cost: 3 }, back: { cols: [['B','MT','MT','MT']], vp: 3 } },
    { id: 'e4', kind: 'exp', name: '버섯', front: { cols: [['S','MU','-','B']], cost: 3 }, back: { cols: [['S','MU','-','MU']], vp: 3 } },
    { id: 'e5', kind: 'exp', name: '치도리', ext: true, front: { cols: [['CH','-','B','-']], cost: 4 }, back: { cols: [['CH','-','P','-']], vp: 4 } },
    { id: 'e6', kind: 'exp', name: '파라솔', ext: true, front: { cols: [['-','PA','-','S']], cost: 3 }, back: { cols: [['-','PA','-','Sg']], vp: 3 } },
    { id: 'e7', kind: 'exp', name: '레이크드 샌드', front: { cols: [['B','P','B','RS']], cost: 4 }, back: { cols: [['Pg','P','B','RS']], vp: 4 } },
    { id: 'e8', kind: 'exp', name: '스프링 브리즈', front: { cols: [['B','SB','B','-']], cost: 5 }, back: { cols: [['B','SB','B','B']], vp: 5 } },
    { id: 'e9', kind: 'exp', name: '차(티)', front: { cols: [['TP','B','-','TC']], cost: 3 }, back: { cols: [['TP','B','B','TC']], vp: 3 } },
    { id: 'e10', kind: 'exp', name: '나비', front: { cols: [['B','BF','S','-']], cost: 6 }, back: { cols: [['S','BF','S','-']], vp: 6 } },
    { id: 'e11', kind: 'exp', name: '잠자리', front: { cols: [['-','-','B','DF']], cost: 5 }, back: { cols: [['-','-','B','DF']], vp: 5 } },
    { id: 'e12', kind: 'exp', name: '학', front: { cols: [['P','B','CR','S']], cost: 4 }, back: { cols: [['P','S','CR','S']], vp: 4 } },
    { id: 'e13', kind: 'exp', name: '잉어', ext: true, front: { cols: [['-','-','KO','-']], cost: 5 }, back: { cols: [['-','-','KO','B']], vp: 5 } },
    { id: 'e14', kind: 'exp', name: '다리', adv: true, front: { cols: [['B','S','B','BR']], cost: 4 }, back: { cols: [['Sg','S','B','BR']], vp: 4 } },
    { id: 'e15', kind: 'exp', name: '안개', adv: true, front: { cols: [['-','B','MS','-']], cost: 5 }, back: { cols: [['B','B','MS','B']], vp: 5 } },
    { id: 'e16', kind: 'exp', name: '연꽃', adv: true, ext: true, front: { cols: [['-','LO','B','P']], cost: 5 }, back: { cols: [['B','LO','P','P']], vp: 5 } },
    { id: 'e17', kind: 'exp', name: '트레저 노트', adv: true, front: { cols: [['-','B','TK','-']], cost: 6 }, back: { cols: [['B','B','TK','B']], vp: 6 } },
    { id: 'e18', kind: 'exp', name: '석등', adv: true, front: { cols: [['P','B','SL','-']], cost: 4 }, back: { cols: [['P','B','SL','B']], vp: 4 } },
  ];

  /* 액션 카드 16장(양면 32면)
   * water: { cells:[[x,y,req?],...] } 고정 패턴(회전/반전 가능), req = 반드시 덮어야 할 아이콘
   *        { free:'connected', n:4 }  아무 모양이든 연결된 n칸
   *        { free:'disconnected', n:2 } 서로 맞닿지 않는 n칸
   * rot: [{ n, lock, cover:[...], diag, line, minusMilestone, resMult }]
   * bonus: { F, S } */
  const ACTION_CARDS = [
    { id: 'a01', A: { water: { cells: [[0,1],[1,1],[2,1],[1,2]] }, rot: [{ n: 5 }], bonus: { F: 1, S: 1 } },
                 B: { water: { cells: [[0,1],[1,1],[2,1],[1,2]] }, rot: [{ n: 4, cover: ['S'] }], bonus: { F: 1, S: 1 } } },
    { id: 'a02', A: { water: { cells: [[0,0],[1,0],[1,1],[2,1]] }, rot: [{ n: 4, cover: ['P'] }], bonus: { F: 1 } },
                 B: { water: { cells: [[0,0],[1,0],[1,1],[2,1]] }, rot: [{ n: 1, lock: true }, { n: 1, lock: true }, { n: 1, lock: true }, { n: 1 }], bonus: { F: 1 } } },
    { id: 'a03', A: { water: { cells: [[1,0],[1,2]] }, rot: [{ n: 3 }], bonus: {} },
                 B: { water: { cells: [[1,0],[1,1]] }, rot: [{ n: 2 }], bonus: {} } },
    { id: 'a04', A: { water: { cells: [[1,0],[1,1],[1,2],[1,3]] }, rot: [{ n: 4 }], bonus: { F: 1 } },
                 B: { water: { free: 'connected', n: 4 }, rot: [{ n: 4, line: true }], bonus: { F: 1 } } },
    { id: 'a05', A: { water: { cells: [[1,0],[1,1],[1,2],[2,2]] }, rot: [{ n: 2, lock: true, cover: ['P'] }, { n: 2 }], bonus: { F: 1 } },
                 B: { water: { cells: [[1,0],[1,1],[1,2],[2,2]] }, rot: [{ n: 4, diag: true }], bonus: { F: 1 } } },
    { id: 'a06', A: { water: { cells: [[0,0],[1,0],[0,1],[1,1]] }, rot: [{ n: 4 }], bonus: { F: 1 } },
                 B: { water: { cells: [[1,0],[2,0],[1,1,'P'],[2,1]] }, rot: [{ n: 3 }], bonus: { F: 1, S: 1 } } },
    { id: 'a07', A: { water: { cells: [[0,0],[2,0],[1,1],[0,2]] }, rot: [{ n: 4 }], bonus: { F: 2, S: 1 } },
                 B: { water: { free: 'disconnected', n: 2 }, rot: [{ n: 5 }], bonus: { F: 1 } } },
    { id: 'a08', A: { water: { cells: [[0,0],[0,1],[0,2],[1,2],[2,2]] }, rot: [{ n: 1, lock: true, cover: ['F'] }, { n: 3 }], bonus: { F: 2 } },
                 B: { water: { cells: [[0,0,'F'],[0,1],[0,2],[1,2],[2,2]] }, rot: [{ n: 4 }], bonus: { F: 1, S: 1 } } },
    { id: 'a09', A: { water: { cells: [[2,0],[1,1],[0,2]] }, rot: [{ n: 3, diag: true }], bonus: {} },
                 B: { water: { cells: [[1,1]] }, rot: [{ n: 2 }], bonus: {} } },
    { id: 'a10', A: { water: { cells: [[0,0],[2,0],[1,1],[1,2]] }, rot: [{ n: 2 }, { n: 2 }], bonus: { F: 1 } },
                 B: { water: { cells: [[0,0],[1,0],[2,0],[1,2]] }, rot: [{ n: 2 }, { n: 2 }], bonus: { F: 1 } } },
    { id: 'a11', A: { water: { cells: [[0,0],[2,0],[0,1],[1,1],[2,1]] }, rot: [{ n: 4 }], bonus: { F: 1 } },
                 B: { water: { cells: [[1,0],[1,1],[2,1],[1,2],[2,2]] }, rot: [{ n: 8, resMult: 2 }], bonus: { F: 1, S: 1 } } },
    { id: 'a12', A: { water: { cells: [[1,0],[0,2],[1,2]] }, rot: [{ n: 1, lock: true }, { n: 1, lock: true }, { n: 2 }], bonus: { S: 1 } },
                 B: { water: { cells: [[1,0],[0,1],[2,1]] }, rot: [{ n: 5, minusMilestone: true, lock: true }], bonus: { F: 1 } } },
    { id: 'a13', A: { water: { cells: [[1,0],[0,1],[2,1],[1,2]] }, rot: [{ n: 1, lock: true }, { n: 3 }], bonus: { F: 1, S: 1 } },
                 B: { water: { cells: [[0,0],[2,0],[0,2]] }, rot: [{ n: 3, diag: true }], bonus: { F: 1, S: 1 } } },
    { id: 'a14', A: { water: { cells: [[0,0],[0,1],[1,2],[1,3]] }, rot: [{ n: 4, cover: ['S'] }], bonus: { S: 2 } },
                 B: { water: { cells: [[0,0],[1,1],[0,2],[0,3]] }, rot: [{ n: 4 }], bonus: { F: 1, S: 1 } } },
    { id: 'a15', A: { water: { cells: [[1,1],[1,2],[2,2]] }, rot: [{ n: 3, cover: ['S', 'P', 'F'] }], bonus: {} },
                 B: { water: { cells: [[1,0],[1,1],[1,2]] }, rot: [{ n: 2 }], bonus: {} } },
    { id: 'a16', A: { water: { cells: [[0,0],[2,0],[1,2]] }, rot: [{ n: 1, lock: true }, { n: 1, lock: true }, { n: 2 }], bonus: { S: 1 } },
                 B: { water: { cells: [[1,0],[1,1],[1,3]] }, rot: [{ n: 1 }, { n: 3, line: true }], bonus: { F: 1 } } },
  ];

  const SPECIALS = {
    MT: { name: '미츠도모에', kind: 'water', desc: '물에 젖으면: 블라썸·선라이트·복원력 중 하나 +1' },
    SB: { name: '스프링 브리즈', kind: 'water', desc: '물에 젖으면: 같은 행의 로트 큐브 수만큼 블라썸' },
    BR: { name: '다리', kind: 'water', desc: '물에 젖으면: 현재 마일스톤(X)만큼 블라썸, 이후 선라이트 +2' },
    BF: { name: '나비', kind: 'water', desc: '물에 젖으면: 이번 액션에서 물에 젖은 블라썸 칸마다 블라썸 +2 추가' },
    DF: { name: '잠자리', kind: 'water', desc: '물에 젖으면: 이번 액션에서 물에 젖은 빈 일반 칸 +1, 빈 업그레이드 칸 +2 블라썸' },
    CR: { name: '학', kind: 'water', desc: '물에 젖으면: 이번 액션의 블라썸 칸 +1 블라썸, 선라이트 칸 +1 선라이트, 소나무 칸 +1 복원력 추가' },
    KO: { name: '잉어', kind: 'water', desc: '물에 젖으면: 다음 로트 액션을 워터 큐브로 수행(로트 배치 규칙 적용, 물 효과 획득)' },
    TP: { name: '찻주전자', kind: 'water', desc: '찻주전자와 찻잔이 모두 젖으면(여러 액션 가능): 블라썸 +3, 가든 확장 +1' },
    TC: { name: '찻잔', kind: 'water', desc: '찻주전자와 찻잔이 모두 젖으면(여러 액션 가능): 블라썸 +3, 가든 확장 +1' },
    MU: { name: '버섯', kind: 'rot', desc: '로트에 덮이면: 블라썸 +2' },
    SL: { name: '석등', kind: 'rot', desc: '로트에 덮이면: 액션 종료 시 그 로트를 치울 수 있음. 치우면 블라썸 +1' },
    MS: { name: '안개', kind: 'rot', desc: '로트에 덮이면: 현재 마일스톤(X)만큼 워터 큐브 제거, 이후 선라이트 +2' },
    RS: { name: '레이크드 샌드', kind: 'ongoing', desc: '(덮이지 않은 동안) 물에 젖은 소나무 칸마다 선라이트 +1' },
    PA: { name: '파라솔', kind: 'ongoing', desc: '(덮이지 않은 동안) 근처(같은 열·좌우 열) 물에 젖은 선라이트 칸마다 선라이트 +1 추가' },
    CH: { name: '치도리', kind: 'ongoing', desc: '(덮이지 않은 동안) 근처(같은 열·좌우 열) 물에 젖은 소나무 칸마다 블라썸 +1, 선라이트 +1' },
    LO: { name: '연꽃', kind: 'ongoing', desc: '(덮이지 않은 동안) 액션당 1회: 소나무 칸 2개 이상 젖으면 블라썸 +2' },
    TK: { name: '트레저 노트', kind: 'ongoing', desc: '(덮이지 않은 동안) 액션당 1회: 블라썸·선라이트·소나무 칸이 각각 1개 이상 젖으면 블라썸 +2' },
  };

  // 카드 이미지 내 칸 좌표 (트림된 카드 기준 비율; 원본 150dpi에서 카드 375x525, 칸 97px, 가로 간격 119, 세로 117.33)
  const GEOM = { cardW: 375, cardH: 525, cellX0: 21, cellY0: 21, pitchX: 119, pitchY: 117.33, cell: 97, stripX0: 10 };

  G.AG_DATA = { GARDEN_CARDS, ACTION_CARDS, SPECIALS, GEOM };
})(typeof window !== 'undefined' ? window : globalThis);
