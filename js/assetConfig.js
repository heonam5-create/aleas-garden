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
  sfx: {
    draw: ['sfx/take_card_1.mp3', 'sfx/take_card_2.mp3', 'sfx/take_card_3.mp3', 'sfx/card_draw_01.mp3'],
    shuffle: ['sfx/riffle_shuffle.mp3', 'sfx/card_shuffle.mp3', 'sfx/riffle_card_shuffle.mp3', 'sfx/card_shuffle_riffle_01.mp3'],
    shuffleShort: ['sfx/shuffle_deck.mp3'],
    pick: ['sfx/card_deal_01.mp3', 'sfx/card_slide_01.mp3'],
    placeCard: ['sfx/place_card.mp3', 'sfx/card_place_01.mp3'],
    flip: ['sfx/card_flip_01.mp3'],
    water: ['sfx/chip_single_01.mp3'],
    rot: ['sfx/chips_slide_01.mp3', 'sfx/chips_stack_01.mp3'],
    removeCube: ['sfx/place_chips.mp3'],
    clearGarden: ['sfx/place_chips.mp3'],
    fail: ['sfx/card_burn_01.mp3'],
    upgrade: ['sfx/card_foil_shine_01.mp3'],
    buy: ['sfx/coin_flip_01.mp3'],
    tick: ['sfx/score_tick_01.mp3'],
    milestone: ['sfx/mult_up_01.mp3'],
    phase: ['sfx/turn_end_01.mp3'],
    win: ['sfx/hand_win_jingle_01.mp3', 'sfx/hand_win_01.mp3'],
    lose: ['sfx/hand_lose_01.mp3'],
    ui: ['sfx/card_select_01.mp3'],
    hover: ['sfx/card_hover_01.mp3'],
    error: ['sfx/deck_tap_01.mp3'],
    trackExtra: null, // 플레이스홀더: 트랙 전용 효과음을 추가하려면 경로 배열을 넣으세요
  },
  bgm: 'sfx/bgm_table_loop.mp3',
};
