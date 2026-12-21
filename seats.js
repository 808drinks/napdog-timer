/* 냅독 자리 배치 (picture-808 티백 프로그램 lib/seatMaps.ts 와 같은 좌표 · 1024 × 680 기준) */
window.NAPDOG_SEATS = (() => {
  const t = (id, x, y, w, h, zone = 'T') => ({ id, x, y, w, h, shape: 'table', zone });
  const s = (id, x, y, zone) => ({ id, x, y, w: 42, h: 42, shape: 'stool', zone });
  return {
    width: 1024,
    height: 680,
    seats: [
      // 테이블
      t('T1', 889, 346, 103, 64), t('T2', 785, 346, 102, 64), t('T3', 681, 346, 102, 64),
      t('T4', 889, 245, 103, 65), t('T5', 785, 245, 102, 65), t('T6', 681, 245, 102, 65),
      t('T7', 836, 128, 83, 63), t('T8', 680, 127, 82, 62),
      t('T9', 421, 169, 51, 64), t('T10', 421, 236, 51, 64), t('T11', 421, 302, 51, 64),
      // 바 (B1 이 가장 오른쪽)
      s('B1', 945, 482, 'B'), s('B2', 877, 482, 'B'), s('B3', 810, 482, 'B'), s('B4', 742, 482, 'B'), s('B5', 676, 482, 'B'),
      s('B6', 575, 591, 'B'),
      // 롱테이블 (주황 테이블 양쪽)
      s('S1', 254, 620, 'S'), s('S2', 186, 620, 'S'), s('S3', 118, 620, 'S'), s('S4', 50, 620, 'S'),
      s('S5', 252, 473, 'S'), s('S6', 184, 473, 'S'), s('S7', 116, 473, 'S'), s('S8', 50, 473, 'S'),
      // 룸
      t('R1', 303, 254, 51, 65, 'R'), t('R2', 251, 254, 51, 65, 'R'), t('R3', 161, 254, 51, 65, 'R'),
      t('R4', 71, 254, 51, 65, 'R'), t('R5', 19, 254, 51, 65, 'R'),
      // 야외
      { id: '야외1', x: 813, y: 20, w: 84, h: 66, shape: 'outdoor', zone: 'O' },
      { id: '야외2', x: 657, y: 18, w: 84, h: 66, shape: 'outdoor', zone: 'O' },
    ],
    // 매장 구조 (벽 · 입구 · 바 · 롱테이블 · 복도)
    decor: `
      <rect x="0" y="117" width="1024" height="563" rx="18" fill="url(#wood)"/>
      <rect x="600" y="4" width="424" height="106" rx="14" fill="url(#deck)"/>
      <text x="1010" y="98" text-anchor="end" font-size="16" fill="rgba(170,210,160,.6)" font-weight="700">야외</text>
      <rect x="38" y="110" width="950" height="14" rx="4" fill="#0b0806"/>
      <rect x="450" y="96" width="147" height="42" rx="6" fill="#efe6da" stroke="#0b0806" stroke-width="3"/>
      <text x="523" y="118" text-anchor="middle" dominant-baseline="central" font-size="18" font-weight="800" fill="#3a2a1c">입구</text>
      <rect x="403" y="117" width="14" height="431" rx="4" fill="#0b0806"/>
      <rect x="388" y="378" width="44" height="145" rx="6" fill="#efe6da" stroke="#0b0806" stroke-width="3"/>
      <rect x="22" y="433" width="293" height="18" rx="5" fill="#6b625b"/>
      <rect x="4" y="528" width="352" height="77" rx="38.5" fill="url(#orange)" stroke="#2a1405" stroke-width="3"/>
      <rect x="349" y="483" width="40" height="173" fill="#f59a12"/>
      <text x="369" y="540" text-anchor="middle" font-size="30" font-weight="800" fill="#fff">복</text>
      <text x="369" y="590" text-anchor="middle" font-size="30" font-weight="800" fill="#fff">도</text>
      <path d="M401 663V547H496Q531 547 531 582V663Z" fill="#3a2f26" stroke="rgba(245,235,224,.35)" stroke-width="3"/>
      <path d="M648 663V582Q648 547 683 547H1005V663Z" fill="#3a2f26" stroke="rgba(245,235,224,.35)" stroke-width="3"/>
      <text x="770" y="605" text-anchor="middle" dominant-baseline="central" font-size="34" font-weight="800" fill="#f5ebe0" letter-spacing="2">Bar</text>`,
  };
})();
