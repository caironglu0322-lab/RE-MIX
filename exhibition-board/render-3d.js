// 用法：node render-3d.js <three 套件資料夾> <字型資料夾> <輸出資料夾>
// 把 board-3d.html 依不同視角輸出 PNG（給施工圖第 6 頁用）。CDN 與 Google Fonts 改由本機檔案供應。
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const [threeDir, fontDir, outDir] = process.argv.slice(2);
  const html = path.join(__dirname, 'board-3d.html');
  const css = ['fontsource-noto-sans-tc-5.0.12/package/400.css', 'fontsource-noto-sans-tc-5.0.12/package/700.css', 'fontsource-noto-serif-tc-5.0.12/package/700.css']
    .map(f => fs.readFileSync(path.join(fontDir, f), 'utf8').replace(/url\(\.\/files\//g, `url(file://${path.join(fontDir, path.dirname(f))}/files/`)).join('\n');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const shots = [['front', ''], ['side', ''], ['back', ''], ['front', '&see=1&wall=0']];
  for (const [view, extra] of shots) {
    const page = await browser.newPage({ viewport: { width: 1500, height: 830 }, deviceScaleFactor: 2 });
    page.on('pageerror', e => console.error('pageerror', e.message));
    await page.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({ path: path.join(threeDir, 'build/three.min.js'), contentType: 'text/javascript' }));
    await page.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: path.join(threeDir, 'examples/js/controls/OrbitControls.js'), contentType: 'text/javascript' }));
    await page.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: css, contentType: 'text/css' }));
    await page.goto(`file://${html}?capture=1&view=${view}${extra}`);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const name = view + (extra ? '-inside' : '');
    await page.locator('#stage canvas').screenshot({ path: path.join(outDir, `3d-${name}.png`) });
    console.log('saved', name);
    await page.close();
  }
  await browser.close();
})();
