// 以 Chromium 將 SVG 輸出為印刷用 PDF 與預覽 PNG
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const dir = __dirname;
  const b = await chromium.launch();
  const page = await b.newPage({ deviceScaleFactor: 2 });
  const W = 303, H = 426; // mm，含出血
  for (const [svgFile, pdfFile, pngFile] of [
    ['board.svg', 'RE-MIX_手拿板_A3_印刷用_含刀模.pdf', null],
    ['board_nocut.svg', 'RE-MIX_手拿板_A3_印刷用_無刀模.pdf', 'RE-MIX_手拿板_A3_預覽.png'],
  ]) {
    const svg = fs.readFileSync(path.join(dir, svgFile), 'utf8');
    await page.setContent(`<!doctype html><html><head><style>
      @page{size:${W}mm ${H}mm;margin:0} html,body{margin:0;background:transparent}
      svg{display:block;width:${W}mm;height:${H}mm}</style></head><body>${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: path.join(dir, pdfFile), width: `${W}mm`, height: `${H}mm`, printBackground: true });
    if (pngFile) {
      const el = await page.$('svg');
      await el.screenshot({ path: path.join(dir, pngFile), omitBackground: true });
    }
  }
  await b.close();
  console.log('rendered');
})();
