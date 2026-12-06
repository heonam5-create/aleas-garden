/* =====================================================================
 * assetConfig — 모든 이미지/사운드 경로를 한곳에서 관리합니다.
 * - 이미지: 첨부된 카드 PDF(AleasGarden_1cardLayout_v1-3.pdf)·룰북에서 추출/편집한 파일만 사용
 * - 사운드: 첨부된 효과음(mp3 9개 + card-game-sfx-lite-v2.zip)만 사용 (Web Audio 합성 없음)
 * - 파일을 교체하려면 같은 이름으로 덮어쓰거나 아래 경로만 바꾸면 됩니다.
 * - 값이 null인 슬롯은 "비어 있는 플레이스홀더"입니다. 파일을 넣고 경로를 적으면 즉시 사용됩니다.
 *   (비어 있으면 해당 효과는 조용히 생략되거나 CSS 기본 표현으로 대체됩니다)
 * 같은 내용의 문서용 사본: /assets-manifest.json
 * ===================================================================== */
window.ASSET_CONFIG = {
  basePath: './assets/',
  version: '20261206f', // 파일을 바꾸면 이 값을 올려 주세요(브라우저 캐시 갱신)
  cards: {
    // {id}: s1~s8(스타팅), e1~e18(익스팬션) · {side}: f(앞=비업그레이드) / b(뒤=업그레이드)
    garden: 'cards/garden/{id}_{side}.webp',
    // {id}: a01~a16 · {face}: A / B (양면)
    action: 'cards/action/{id}_{face}.webp',
    misc: {
      sunFront: 'cards/misc/sun_f.webp',
      sunBack: 'cards/misc/sun_b.webp',
      track1Front: 'cards/misc/track1_f.webp',
      track1Back: 'cards/misc/track1_b.webp',
      track2Front: 'cards/misc/track2_f.webp',
      track2Back: 'cards/misc/track2_b.webp',
      refFront: 'cards/misc/ref_f.webp',
      refBack: 'cards/misc/ref_b.webp',
    },
  },
  icons: {
    title: 'icons/title.png',
    blossom: 'icons/blossom.png',
    sun: 'icons/sun.png',
    coin: 'icons/coin.png',
    rot: 'icons/rot.png',
    water: 'icons/water.png',
    pine: 'icons/plot_pine.png',
    plotBlossom: 'icons/plot_blossom.png',
    plotSun: 'icons/plot_sun.png',
    plotBlank: 'icons/plot_blank.png',
    plotMitsudomoe: 'icons/plot_mitsudomoe.png',
  },
  // 큐브(말) 이미지 슬롯 — 제공된 자료에 큐브 이미지가 없어 비워 둠(CSS 큐브로 표시)
  pieces: { cubeWater: null, cubeRot: null },
  rules: ['rules/rule_p1.webp', 'rules/rule_p2.webp', 'rules/rule_p3.webp', 'rules/rule_p4.webp'],
  og: 'og/og-image.jpg',
  // 효과음: 제공 파일(tabletop-tactile 50 WAV, card-game-sfx-lite-v2, kenney-switch-7)을
  // 저역/초고역 정리 + 치찰음(고음) 감쇠 + 잘림 없는 음량(-6~-16dBFS) + 앞뒤 페이드로 다듬은 버전
  sfx: {
    draw: ['sfx/card_take_a.mp3', 'sfx/card_take_b.mp3'], // oxidvideos taking-playing-card(3·1) 편집
    shuffle: ['sfx/shuffle_1.mp3', 'sfx/shuffle_2.mp3'],
    pick: ['sfx/card_pick.mp3'], // oxidvideos taking-playing-card-2 편집
    placeCard: ['sfx/card_place.mp3'], // oxidvideos taking-playing-card-3 편집
    flip: ['sfx/flip.mp3'],
    water: ['sfx/water_1.mp3', 'sfx/water_2.mp3'],
    rot: ['sfx/rot_1.mp3', 'sfx/rot_2.mp3'],
    removeCube: ['sfx/remove_cube.mp3'],
    clearGarden: ['sfx/clear_garden.mp3'],
    fail: ['sfx/fail.mp3'],
    upgrade: ['sfx/upgrade.mp3'],
    buy: ['sfx/buy.mp3'],
    tick: ['sfx/tick.mp3'],
    milestone: ['sfx/milestone.mp3'],
    phase: ['sfx/phase.mp3'],
    win: ['sfx/win.mp3'],
    lose: ['sfx/lose.mp3'],
    ui: ['sfx/ui.mp3'],
    hover: ['sfx/hover.mp3'],
    error: ['sfx/error.mp3'],
    trackExtra: null, // 플레이스홀더
  },
  // 배경음(선택 가능): 음량 -20 LUFS 정규화 · 반복 이음새 페이드 처리
  //  - piano: harumachimusic-peaceful-garden-healing-light-piano-...-112199.mp3
  //  - patio: higheruniversalman-garden-patio-calm-acoustic-lifestyle-...-232592.mp3
  bgmTracks: [
    { id: 'piano', name: '평화로운 정원 · 피아노', file: 'sfx/bgm_piano.mp3' },
    { id: 'patio', name: '정원 테라스 · 어쿠스틱', file: 'sfx/bgm_patio.mp3' },
  ],
  bgmDefault: 'piano',
  bgmDefaultVolume: 0.35,
};
