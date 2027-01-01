// abre o jogo no Chrome daqui (WebGL por software), com o three.js servido do disco
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const HTML = process.env.ARQ || path.join(__dirname, 'mao-leve.html');   // ARQ testa outro arquivo
const THREE = path.join(path.dirname(require.resolve('three')), 'three.module.min.js');
async function abre(o = {}) {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: o.vp || { width: 390, height: 844 }, deviceScaleFactor: o.dpr || 1, hasTouch: !!o.toque, isMobile: !!o.toque, userAgent: o.toque ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' : undefined });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', e => erros.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://jogo.local/')) return r.fulfill({ body: o.troca ? o.troca(fs.readFileSync(HTML, 'utf8')) : fs.readFileSync(HTML), contentType: 'text/html; charset=utf-8' });
    if (u.includes('three.module.min.js')) return r.fulfill({ body: fs.readFileSync(THREE), contentType: 'application/javascript' });
    if (u.includes('fonts.googleapis') || u.includes('fonts.gstatic')) return r.abort();
    return r.abort();
  });
  const t0 = Date.now();
  await p.goto('http://jogo.local/', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__mao && (window.__mao.pronto || window.__mao.erro), null, { timeout: 600000 });
  const err = await p.evaluate(() => window.__mao.erro);
  return { b, p, erros, err, ms: Date.now() - t0 };
}
module.exports = { abre };
if (require.main === module) (async () => {
  const { b, p, erros, err, ms } = await abre();
  console.log('abriu em', ms, 'ms', err ? 'ERRO ' + err : '');
  await p.evaluate(() => window.__mao.fixa(4));
  await p.waitForTimeout(3000);
  console.log(await p.evaluate(() => JSON.stringify(window.__mao.qualidade())));
  await p.screenshot({ path: path.join(__dirname, 'fotos/inicio.png') });
  console.log('erros:', erros.slice(0, 10));
  await b.close();
})();
