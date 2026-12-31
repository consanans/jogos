// o computador é computador: WASD anda sempre, mesmo quando o navegador jura que é celular; o dedo devolve o direcional
const { chromium } = require('playwright'); const fs = require('fs');
const HTML = fs.readFileSync(process.env.ARQ || __dirname + '/mao-leve.html');
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36';
const CASOS = { mac: { viewport: { width: 640, height: 400 }, userAgent: MAC }, 'toque no computador': { viewport: { width: 640, height: 400 }, userAgent: MAC, hasTouch: true, isMobile: true }, 'painel em pé': { viewport: { width: 400, height: 560 }, userAgent: MAC, hasTouch: true, isMobile: true }, 'ajuste antigo ligado': { viewport: { width: 640, height: 400 }, userAgent: MAC } };
let ok = 0, ruim = 0; const conf = (c, t) => { console.log((c ? 'ok ' : 'FALHOU ') + t); c ? ok++ : ruim++; };
async function caso(n) {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const p = await (await b.newContext(CASOS[n])).newPage(); const er = []; p.on('pageerror', e => er.push(e.message));
    await p.route('**/*', r => { const u = r.request().url(); if (u.endsWith('/pai')) return r.fulfill({ contentType: 'text/html', body: '<meta name=viewport content="width=device-width"><body style="margin:0"><iframe src="/" sandbox="allow-scripts allow-same-origin" style="border:0;width:100vw;height:100vh"></iframe>' }); return u.startsWith('http://jogo.local/') ? r.fulfill({ body: HTML, contentType: 'text/html' }) : r.abort(); });
    if (n.startsWith('ajuste')) await p.addInitScript(() => localStorage.setItem('maoleve-ajustes2', JSON.stringify({ toque: 'sempre' })));
    await p.goto('http://jogo.local/pai'); const f = p.frames().find(q => q !== p.mainFrame());
    await f.waitForFunction(() => window.__mao && window.__mao.pronto, null, { timeout: 120000 });
    await f.evaluate(() => { window.__mao.aj('qual', 'leve'); window.__mao.fixa(0); document.getElementById('b-jogar').click(); });
    await f.waitForFunction(() => !window.__mao.S.demo && document.getElementById('inicio').hidden, null, { timeout: 60000 });
    const ve = () => f.evaluate(() => { const v = s => { const e = document.querySelector(s); return !e.hidden && e.getBoundingClientRect().width > 0; }; return { toque: v('#toque'), vira: v('#vira'), x: __mao.S.p.p.x, z: __mao.S.p.p.z, yaw: __mao.S.p.yaw }; });
    const antes = await ve();
    if (n === 'toque no computador' || n === 'painel em pé') conf(antes.toque, `[${n}] o navegador diz que é celular e ele abre com o direcional`);
    await f.evaluate(() => { __mao.poe(-100, 0.3, -146, 0, -0.6); });
    await p.locator('iframe').focus();
    const anda = async t => { const a = await ve(); await p.keyboard.down(t); await f.waitForFunction(a => Math.hypot(__mao.S.p.p.x - a.x, __mao.S.p.p.z - a.z) > 1.2, a, { timeout: 25000 }).catch(() => {}); const d = await ve(); await p.keyboard.up(t); return [d.x - a.x, d.z - a.z]; };
    const W = await anda('w'), S = await anda('s'), A = await anda('a'), D = await anda('d');
    conf(W[1] < -1 && S[1] > 1 && A[0] < -1 && D[0] > 1, `[${n}] W, A, S e D andam cada um pro seu lado (${[W, A, S, D].map(v => v.map(q => q.toFixed(1)).join('/')).join('  ')})`);
    await f.waitForTimeout(700); const p1 = await ve(); await f.waitForTimeout(500); const p2 = await ve();
    conf(Math.hypot(p2.x - p1.x, p2.z - p1.z) < 0.3, `[${n}] soltou a tecla, ele para`);
    const dep = await ve();
    if (n === 'mac' || n.startsWith('ajuste')) conf(!antes.toque, `[${n}] abriu, nenhum controle de celular na tela`);
    conf(!dep.toque && !dep.vira, `[${n}] sem direcional e sem "deita o celular"`);
    // depois de mexer nos ajustes, o teclado não fica preso no controle deslizante
    await f.evaluate(() => { document.getElementById('b-pausa').click(); document.getElementById('b-aj2').click(); document.getElementById('a-fov').focus(); });
    conf(await f.evaluate(() => { const e = document.getElementById('a-bt'); return !document.getElementById('ajustes').hidden && document.activeElement.id === 'a-fov' && document.getElementById('a-qual').getBoundingClientRect().width > 0 && e.getBoundingClientRect().width === 0 && !document.getElementById('a-toque'); }), `[${n}] nos ajustes, nada de botão na tela`);
    await f.evaluate(() => { document.getElementById('b-aj-ok').click(); document.getElementById('b-volta').click(); });
    const W2 = await anda('w'); conf(W2[1] < -1, `[${n}] voltou dos ajustes e o W anda`);
    const travou = await f.evaluate(() => !!document.pointerLockElement);
    if (!travou) { await p.mouse.move(200, 150); await p.mouse.down(); await p.mouse.move(300, 160, { steps: 5 }); await p.mouse.up(); await f.waitForTimeout(600); conf(Math.abs((await ve()).yaw - dep.yaw) > 0.1, `[${n}] arrastar com o mouse gira a câmera`); }
    if (n === 'toque no computador') { await f.evaluate(() => { const c = document.getElementById('c'); for (const t of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: 'touch', pointerId: 7, clientX: 100, clientY: 250 })); }); conf((await ve()).toque, `[${n}] encostou o dedo, o direcional volta`); }
    conf(!er.length, `[${n}] sem erro de JavaScript ${er[0] || ''}`);
  } catch (e) { conf(false, `[${n}] ${String(e.message).split('\n')[0]}`); }
  await b.close();
}
(async () => { await Promise.all(Object.keys(CASOS).map(caso)); console.log(`${ok} ok, ${ruim} falharam`); process.exit(ruim ? 1 : 0); })();
