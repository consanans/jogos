// o giro: o celular deita mas a página continua em pé (o app do Claude, a rotação travada). O jogo gira sozinho
// pelo sensor, ou pelo botão "Deitei e não girou"; os botões girados respondem no dedo e o direcional anda pro lado certo.
// Uso: com o NODE_PATH igual ao do teste.cjs.
const { abre } = require('./abre.cjs');
const ok = [], ruim = [];
const conf = (c, t) => { (c ? ok : ruim).push(t); console.log((c ? 'ok' : 'FALHOU') + ' ' + t); };
(async () => {
  for (const [nome, vp] of [['390x844', { width: 390, height: 844 }], ['375x667', { width: 375, height: 667 }]]) {
    const { b, p, erros } = await abre({ vp, toque: true });
    const M = (f, a) => p.evaluate(f, a);
    await M(() => localStorage.clear());
    await p.tap('#b-jogar', { timeout: 90000 }); await M(() => window.__mao.passo(0.3)); await p.waitForTimeout(300);
    conf(await p.isVisible('#vira'), `[${nome}] em pé, pede pra deitar`);
    // o sensor: a gravidade no eixo do lado do celular (direita pra cima = deitou com o alto pra esquerda)
    const sensor = (x, y, z) => M(([x, y, z]) => { const ev = new Event('devicemotion'); ev.accelerationIncludingGravity = { x, y, z }; dispatchEvent(ev); }, [x, y, z]);
    const deita = async (x, y, z) => { await sensor(x, y, z); await p.waitForTimeout(120); for (let i = 0; i < 4; i++) { await sensor(x, y, z); await p.waitForTimeout(110); } };
    await deita(8.5, 0.6, 4);
    const g = await M(() => ({ giro: document.documentElement.classList.contains('girado'), tf: getComputedStyle(document.querySelector('#app')).transform, vira: !document.querySelector('#vira').hidden, cv: [document.querySelector('#c').clientWidth, document.querySelector('#c').clientHeight], W: innerWidth, H: innerHeight }));
    conf(g.giro && g.tf !== 'none', `[${nome}] o sensor diz que deitou: o jogo gira`);
    conf(!g.vira, `[${nome}] o aviso de deitar some`);
    conf(g.cv[0] === g.H && g.cv[1] === g.W, `[${nome}] o jogo ocupa a tela deitada (${g.cv.join('x')})`);
    // os botões: cabem na tela de verdade e respondem no dedo onde aparecem
    const r = await M(() => { const q = s => { const o = document.querySelector(s).getBoundingClientRect(); return { l: o.left, t: o.top, r: o.right, b: o.bottom, cx: (o.left + o.right) / 2, cy: (o.top + o.bottom) / 2 }; }; return { st: q('#stick'), pu: q('#t-pula'), ci: q('#t-cipo'), ca: q('#t-cam'), W: innerWidth, H: innerHeight }; });
    const dentro = o => o.l >= -1 && o.t >= -1 && o.r <= r.W + 1 && o.b <= r.H + 1;
    conf(dentro(r.st) && dentro(r.pu) && dentro(r.ci) && dentro(r.ca), `[${nome}] girado, tudo cabe na tela`);
    // deitado com o alto pra esquerda: o canto do polegar direito (botões) fica embaixo da tela, o direcional em cima
    conf(r.ci.cy > r.H * 0.6 && r.st.cy < r.H * 0.45, `[${nome}] os botões ficam do lado do polegar direito`);
    const cdp = await p.context().newCDPSession(p);
    const toca = async (tipo, pts) => { await cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: q[2] ?? i })) }); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))))); };
    await toca('touchStart', [[r.pu.cx, r.pu.cy, 5]]);
    const pulou = await M(() => window.__mao.inAgora().pulaSeg);
    await toca('touchEnd', []);
    conf(pulou, `[${nome}] o pular girado responde no dedo`);
    await toca('touchStart', [[r.ci.cx, r.ci.cy, 6]]);
    const cipo = await M(() => window.__mao.inAgora().cipo);
    await toca('touchEnd', []);
    conf(cipo, `[${nome}] o cipó girado responde no dedo`);
    // o direcional: empurrar pra "frente" do jogo (que agora é pra direita da tela de verdade, com o giro de 90)
    await M(() => { const m = window.__mao; m.poe(36, 0.3, 90, 0, -0.6); m.passo(0.3); });
    await toca('touchStart', [[r.st.cx, r.st.cy, 7]]); await toca('touchMove', [[r.st.cx + 40, r.st.cy, 7]]);
    const fz = await M(() => window.__mao.inAgora());
    await toca('touchMove', [[r.st.cx, r.st.cy + 40, 7]]);
    const fx = await M(() => window.__mao.inAgora());
    await toca('touchEnd', []);
    conf(fz.fz > 0.4 && Math.abs(fz.fx) < 0.3, `[${nome}] o direcional girado: pra cima do jogo anda pra frente (${fz.fz.toFixed(2)})`);
    conf(fx.fx > 0.4 && Math.abs(fx.fz) < 0.3, `[${nome}] o direcional girado: pro lado do jogo anda de lado (${fx.fx.toFixed(2)})`);
    // virar pro outro lado: o botão do alto
    await M(() => document.querySelector('#b-gira').click());
    const o = await M(() => ({ tf: getComputedStyle(document.querySelector('#app')).transform, ci: document.querySelector('#t-cipo').getBoundingClientRect().top / innerHeight }));
    conf(o.ci < 0.4, `[${nome}] o botão de virar põe o jogo do outro lado`);
    await M(() => document.querySelector('#b-gira').click());
    // o sensor deitado pro outro lado
    await deita(-8.5, 0.4, 4);
    const o2 = await M(() => document.querySelector('#t-cipo').getBoundingClientRect().top / innerHeight);
    conf(o2 < 0.4, `[${nome}] deitou pro outro lado: o jogo vira junto`);
    // em pé de novo: volta e pede pra deitar
    await deita(0.3, 9.4, 2);
    const ep = await M(() => ({ giro: document.documentElement.classList.contains('girado'), vira: !document.querySelector('#vira').hidden }));
    conf(!ep.giro && ep.vira, `[${nome}] levantou o celular: desgira e pede pra deitar de novo`);
    await p.screenshot({ path: `giro-fim-${nome}.png` });
    conf(!erros.filter(e => !e.includes('ERR_FAILED')).length, `[${nome}] sem erro de JavaScript` + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await b.close();
  }
  // sem sensor (o app do Claude não deixa a página ler o sensor): o botão gira na hora
  {
    const { b, p, erros } = await abre({ vp: { width: 390, height: 844 }, toque: true });
    const M = (f, a) => p.evaluate(f, a);
    await M(() => localStorage.clear());
    await p.tap('#b-jogar', { timeout: 90000 }); await M(() => window.__mao.passo(0.3)); await p.waitForTimeout(300);
    await p.tap('#b-gira-ja'); await p.waitForTimeout(300);
    const g = await M(() => ({ giro: document.documentElement.classList.contains('girado'), vira: !document.querySelector('#vira').hidden, gira: !document.querySelector('#b-gira').hidden }));
    conf(g.giro && !g.vira, '[sem sensor] "Deitei e não girou" gira o jogo na hora');
    conf(g.gira, '[sem sensor] o botão de virar pro outro lado aparece');
    await p.screenshot({ path: 'giro-botao-390x844.png' });
    // a pausa tem o jogar em pé
    await M(() => document.querySelector('#b-pausa').click()); await p.waitForTimeout(200);
    conf(await p.isVisible('#b-empe'), '[sem sensor] na pausa dá pra voltar a jogar em pé');
    await M(() => document.querySelector('#b-empe').click()); await M(() => document.querySelector('#b-volta').click()); await p.waitForTimeout(200);
    const e = await M(() => ({ giro: document.documentElement.classList.contains('girado'), vira: !document.querySelector('#vira').hidden }));
    conf(!e.giro && !e.vira, '[sem sensor] em pé, sem pedir pra deitar');
    conf(!erros.filter(e => !e.includes('ERR_FAILED')).length, '[sem sensor] sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await b.close();
  }
  console.log(`\n${ok.length} ok, ${ruim.length} falharam`);
  process.exit(ruim.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
