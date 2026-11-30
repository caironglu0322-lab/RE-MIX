// 《編織我們的數位未來》互動展板｜施工圖共用尺寸（單位：cm，x 由正面左緣起算，h 由地面起算）
// 尺寸只改這裡，施工圖的圖面與表格會一起更新。
window.SPEC = {
  version: 'v5',
  date: '2026-11-30',
  project: '《編織我們的數位未來》互動展板',
  exhibition: 'RE-MIX 展覽',

  board: { w: 150, h: 220, ply: 1.8, bleed: 2 },
  sheetWidth: 122,          // 常見夾板寬
  seamX: 92.5,              // 拼縫位置（正面量）
  printRoll: 160,           // 建議卷材寬

  // 鑽孔
  answerX: [23, 50, 77],
  answerH: [148, 122, 96],
  answerD: 4.0,
  endX: [18, 34, 50, 66, 82],
  startH: 172,
  endH: 78,
  endD: 3.0,
  holeTol: 0.3,             // 位置誤差 ±3 mm
  clear: 5,                 // 孔中心周圍淨空半徑

  // 背框（角料 寬 6 貼板 × 深 4.5）
  lumber: { face: 6, depth: 4.5 },
  studX: [3, 92.5, 147],
  railH: [3, 40, 87, 109, 135, 160, 200, 217],

  // 封板（v5）：背面整片封板，側邊與頂邊收邊，看不到背框
  skin: 0.9,                 // 背封板厚（9 mm 夾板）
  footBoltH: [8, 35],        // 腳座立料螺栓高度（另有斜撐上端）
  footUpright: 45,           // 腳座立料高

  // 支架
  foot: { back: 60, front: 3, braceTop: 150 },
  pullTest: { force: 150, h: 150 },   // N，離地 cm
  counterweight: 20,                  // 每組腳座 kg 以上

  // 版面分區（示意用）
  zones: {
    footer: 70, kick: 15, titleFrom: 180,
    barX: [11.7, 89.5], barHt: 5,
    cardX: [94.5, 140], cardHt: 20,
    circleD: 11, markerD: 4,
  },
};

// 由 spec 推算的孔位清單
window.HOLES = (() => {
  const S = window.SPEC, out = [];
  S.endX.forEach((x, i) => out.push({ id: 'S' + (i + 1), use: '起點', x, h: S.startH, d: S.endD }));
  S.answerH.forEach((h, r) => S.answerX.forEach((x, c) =>
    out.push({ id: 'ABC'[c] + (r + 1), use: `問題 0${r + 1} 答案 ${'ABC'[c]}`, x, h, d: S.answerD })));
  S.endX.forEach((x, i) => out.push({ id: 'E' + (i + 1), use: '終點', x, h: S.endH, d: S.endD }));
  return out;
})();
