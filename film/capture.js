// Usage: node capture.js <outDir> <frames comma list | start-end> [scale]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.otf': 'font/otf', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, res)); const port = srv.address().port;
  const [outDir, spec] = process.argv.slice(2); fs.mkdirSync(outDir, { recursive: true });
  let frames = [];
  if (spec.includes('-')) { const [a, b] = spec.split('-').map(Number); for (let i = a; i <= b; i++) frames.push(i); } else frames = spec.split(',').map(Number);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  p.on('console', m => console.log('[page]', m.text())); p.on('pageerror', e => console.log('[err]', e.message));
  await p.goto(`http://127.0.0.1:${port}/index.html`); await p.evaluate(() => window.ready);
  const el = await p.$('#gl');
  for (const f of frames) {
    const t0 = Date.now();
    await p.evaluate(f => window.renderAt(f), f);
    await el.screenshot({ path: path.join(outDir, `f${String(f).padStart(4, '0')}.png`) });
    console.log('frame', f, Date.now() - t0, 'ms');
  }
  await b.close(); srv.close();
})();
