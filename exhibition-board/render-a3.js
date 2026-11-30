// 用法：node render-a3.js <HTML 絕對路徑> <輸出 PDF> [預覽 PNG 前綴]
const { chromium } = require('playwright');
(async () => {
  const [html, pdf, png] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1587, height: 1123 } });
  await page.goto('file://' + html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
  if (png) {
    const n = await page.locator('.sheet').count();
    for (let i = 0; i < n; i++) {
      await page.locator('.sheet').nth(i).screenshot({ path: `${png}-${i + 1}.png` });
    }
  }
  await browser.close();
})();
