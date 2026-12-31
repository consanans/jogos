// o controle do celular deitado: os botões à vista, o direcional anda, pula, cipó, câmera, ação, em pé pede pra deitar
// Uso: rode junto do abre.cjs do teste (o mesmo jeito de abrir do teste.cjs), com NODE_PATH igual.
const { abre } = require('./abre.cjs');
const ok = [], ruim = [];
const conf = (c, t) => { (c ? ok : ruim).push(t); console.log((c ? 'ok' : 'FALHOU') + ' ' + t); };
(async () => {
  for (const [nome, vp] of [['844x390', { width: 844, height: 390 }], ['667x375', { width: 667, height: 375 }]]) {
    const { b, p, erros } = await abre({ vp, toque: true });
    const M = (f, a) => p.evaluate(f, a);
    await M(() => localStorage.clear());
    await p.tap('#b-jogar', { timeout: 90000 }); await M(() => window.__mao.passo(0.4));
    await p.waitForTimeout(300);
    const vis = async s => p.isVisible(s);
    conf(await vis('#toque') && await vis('#stick') && await vis('#t-pula') && await vis('#t-cipo') && await vis('#t-cam'), `[${nome}] o direcional e os botões aparecem`);
    const r = await M(() => { const q = s => document.querySelector(s).getBoundingClientRect(); return { st: q('#stick'), pu: q('#t-pula'), ci: q('#t-cipo'), ca: q('#t-cam'), mi: q('#missao'), W: innerWidth, H: innerHeight, op: getComputedStyle(document.querySelector('#stick')).opacity }; });
    const dentro = o => o.left >= 0 && o.top >= 0 && o.right <= r.W && o.bottom <= r.H;
    conf(dentro(r.st) && dentro(r.pu) && dentro(r.ci) && dentro(r.ca), `[${nome}] tudo cabe na tela`);
    conf(r.st.left < r.W * 0.3 && r.st.bottom > r.H * 0.6, `[${nome}] o direcional descansa no canto de baixo à esquerda`);
    conf(+r.op > 0.5, `[${nome}] o direcional fica à vista parado (${r.op})`);
    const sob = (a, c) => !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top);
    conf(!sob(r.pu, r.ci) && !sob(r.ca, r.ci) && !sob(r.ca, r.pu), `[${nome}] os botões não ficam um em cima do outro`);
    conf(r.ci.width >= 64 && r.pu.width >= 50 && r.ca.width >= 40, `[${nome}] botões grandes pro dedo (${Math.round(r.ci.width)}, ${Math.round(r.pu.width)}, ${Math.round(r.ca.width)})`);
    // andar com o direcional de verdade (dedo na tela)
    const cdp = await p.context().newCDPSession(p);
    // o navegador junta os movimentos do dedo e entrega no próximo quadro: espera um quadro depois de cada toque
    const toca = async (tipo, pts) => { await cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: q[2] ?? i })) }); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))))); };
    const cx = r.st.left + r.st.width / 2, cy = r.st.top + r.st.height / 2;
    await M(() => { const m = window.__mao; m.poe(36, 0.3, 90, 0, -0.6); m.passo(0.4); });
    const p0 = await M(() => window.__mao.S.p.p.clone());
    await toca('touchStart', [[cx, cy, 1]]); await toca('touchMove', [[cx, cy - 30, 1]]);
    const devagar = await M(() => { window.__mao.passo(1); return [window.__mao.S.p.p.clone(), document.querySelector('#stick').classList.contains('corre')]; });
    await toca('touchMove', [[cx, cy - 70, 1]]);
    const rapido = await M(() => { const a = window.__mao.S.p.p.clone(); window.__mao.passo(1); return [a.distanceTo(window.__mao.S.p.p), document.querySelector('#stick').classList.contains('corre')]; });
    await toca('touchEnd', []);
    const d1 = Math.hypot(devagar[0].x - p0.x, devagar[0].z - p0.z);
    conf(d1 > 1.5 && !devagar[1], `[${nome}] meio empurrão anda (${d1.toFixed(1)} m em 1 s)`);
    conf(rapido[0] > 6 && rapido[1], `[${nome}] empurrar até a borda corre (${rapido[0].toFixed(1)} m em 1 s)`);
    const parou = await M(() => { const a = window.__mao.S.p.p.clone(); window.__mao.passo(0.6); const b = window.__mao.S.p.p.clone(); window.__mao.passo(0.4); return b.distanceTo(window.__mao.S.p.p); });
    conf(parou < 0.05, `[${nome}] soltar o direcional para o macaco`);
    // o polegar longe do direcional: ele vai até o polegar
    await toca('touchStart', [[r.W * 0.25, r.H * 0.45, 2]]);
    const foi = await M(() => { const t = document.querySelector('#stick').style.transform; return t; });
    await toca('touchEnd', []);
    conf(/translate\(2\d\d|translate\(1[5-9]\d|translate\(16/.test(foi) || foi.includes(String(Math.round(r.W * 0.25))), `[${nome}] encostar em outro ponto da esquerda leva o direcional junto (${foi})`);
    // arrastar na direita gira a câmera
    const y0 = await M(() => window.__mao.S.p.yaw);
    await toca('touchStart', [[r.W * 0.62, r.H * 0.4, 3]]); for (let i = 1; i <= 6; i++) await toca('touchMove', [[r.W * 0.62 + i * 20, r.H * 0.4, 3]]); await toca('touchEnd', []);
    await M(() => window.__mao.quadro());
    const y1 = await M(() => window.__mao.S.p.yaw);
    conf(Math.abs(y1 - y0) > 0.3, `[${nome}] arrastar na direita gira a câmera (${(y1 - y0).toFixed(2)})`);
    conf(await M(() => document.querySelector('#t-olhar').classList.contains('some')), `[${nome}] a dica de girar some depois do primeiro arrasto`);
    // dois dedos juntos: andar e girar
    await toca('touchStart', [[cx, cy, 4]]); await toca('touchMove', [[cx, cy - 70, 4]]);
    await toca('touchStart', [[cx, cy - 70, 4], [r.W * 0.62, r.H * 0.4, 5]]);
    for (let i = 1; i <= 4; i++) await toca('touchMove', [[cx, cy - 70, 4], [r.W * 0.62 - i * 20, r.H * 0.4, 5]]);
    const juntos = await M(() => { const a = window.__mao.S.p.p.clone(); window.__mao.passo(0.5); return [a.distanceTo(window.__mao.S.p.p)]; });
    await toca('touchEnd', []);
    conf(juntos[0] > 2, `[${nome}] anda e gira a câmera ao mesmo tempo (dois dedos)`);
    // pular pelo botão
    const pulo = await M(() => new Promise(res => { const m = window.__mao, S = m.S; m.passo(0.5); const y0 = S.p.p.y; // acompanha a altura desde o toque: em máquina lenta o topo do pulo passa antes de a conta começar
      let alto = 0, segue = true; const olha = () => { alto = Math.max(alto, S.p.p.y - y0); if (segue) requestAnimationFrame(olha); }; olha();
      window.__pulou = () => { segue = false; let mx = alto; for (let i = 0; i < 60; i++) { m.passo(1 / 60); mx = Math.max(mx, S.p.p.y - y0); } return mx; }; res(true); }));
    const pu = r.pu; await toca('touchStart', [[pu.left + pu.width / 2, pu.top + pu.height / 2, 6]]);
    const alt = await M(() => window.__pulou()); await toca('touchEnd', []);
    conf(alt > 0.8, `[${nome}] o botão pular pula (${alt.toFixed(2)} m)`);
    // cipó: segura o botão com um galho na frente
    const ci = r.ci;
    await M(() => { const m = window.__mao; m.poe(-180 + 6.6, 0.3, -20, 0, -0.6); m.passo(0.3); m.entrada({ fz: 1, corre: true }); m.passo(0.5); m.pula(); m.passo(0.25); m.quadro(); });
    const temAlvo = await M(() => !!window.__mao.alvo);
    await toca('touchStart', [[ci.left + ci.width / 2, ci.top + ci.height / 2, 7]]);
    const pegou = await M(() => { window.__mao.passo(0.1); return window.__mao.S.p.estado; });
    await toca('touchEnd', []);
    const soltou = await M(() => { window.__mao.passo(0.1); const e = window.__mao.S.p.estado; window.__mao.entrada({ fz: 0 }); return e; });
    conf(temAlvo && pegou === 'cipo', `[${nome}] segurar o botão do cipó agarra (${pegou})`);
    conf(soltou !== 'cipo', `[${nome}] soltar o botão larga o cipó`);
    // câmera: vira pra trás do macaco
    await M(() => { const m = window.__mao, S = m.S; m.poe(0, 0.3, 80, 0, -0.6); m.passo(0.3); S.p.rumo = 1.0; S.p.yaw = 3.5; });
    const ca = r.ca; await toca('touchStart', [[ca.left + ca.width / 2, ca.top + ca.height / 2, 8]]); await toca('touchEnd', []);
    for (let i = 0; i < 40; i++) await M(() => window.__mao.quadro());
    const yaw = await M(() => { const S = window.__mao.S; return Math.atan2(Math.sin(S.p.yaw - S.p.rumo - Math.PI), Math.cos(S.p.yaw - S.p.rumo - Math.PI)); });
    conf(Math.abs(yaw) < 0.1, `[${nome}] o botão câmera põe a câmera atrás do macaco (${yaw.toFixed(2)})`);
    // ação: perto do Tiquinho, o botão amarelo abre a conversa
    await M(() => { const m = window.__mao, q = m.quem()['Tiquinho']; m.poe(q[0] + 1.2, q[1] + 0.3, q[2], 0, -0.6); m.passo(0.3); m.quadro(); });
    const ac = await M(() => { const e = document.querySelector('#t-acao'); const q = e.getBoundingClientRect(); return { v: !e.hidden, t: e.textContent, x: q.left + q.width / 2, y: q.top + q.height / 2, r: q }; });
    conf(ac.v && /Tiquinho/.test(ac.t), `[${nome}] perto de alguém aparece o botão amarelo (${ac.t})`);
    conf(!sob(ac.r, r.ci) && !sob(ac.r, r.pu) && !sob(ac.r, r.ca) && dentro(ac.r), `[${nome}] o botão amarelo não cobre os outros`);
    await toca('touchStart', [[ac.x, ac.y, 9]]); await toca('touchEnd', []);
    await p.waitForTimeout(150);
    conf(await vis('#conversa'), `[${nome}] tocar no botão amarelo abre a conversa`);
    await p.tap('#b-recusa');
    await M(() => window.__mao.quadro());
    await p.screenshot({ path: `${process.env.FOTOS || '.'}/toque-${nome}.png` });
    // em pé: pede pra deitar e para o jogo; deitou de novo, volta
    await p.setViewportSize({ width: vp.height, height: vp.width }); await p.waitForTimeout(400);
    const pe = await M(() => { const t0 = window.__mao.S.t; return new Promise(res => setTimeout(() => res([!document.querySelector('#vira').hidden, window.__mao.S.t - t0]), 600)); });
    conf(pe[0] && pe[1] < 0.05, `[${nome}] em pé, pede pra deitar o celular e o tempo para`);
    await p.screenshot({ path: `${process.env.FOTOS || '.'}/vira-${nome}.png` });
    await p.setViewportSize(vp); await p.waitForTimeout(400);
    conf(await M(() => document.querySelector('#vira').hidden), `[${nome}] deitou de novo, o aviso some`);
    // ajustes: tamanho dos botões
    await p.tap('#b-pausa'); await p.tap('#b-aj2'); await p.tap('#a-bt [data-v="1.18"]'); await p.tap('#b-aj-ok'); await p.tap('#b-volta');
    await M(() => window.__mao.quadro());
    const g = await M(() => document.querySelector('#t-cipo').getBoundingClientRect());
    conf(g.width > r.ci.width * 1.1 && g.right <= r.W && g.bottom <= r.H, `[${nome}] botão grande nos ajustes aumenta e ainda cabe (${Math.round(g.width)})`);
    await p.screenshot({ path: `${process.env.FOTOS || '.'}/toque-g-${nome}.png` });
    const er = erros.filter(e => !/Failed to load resource/.test(e)); conf(er.length === 0, `[${nome}] sem erro de JavaScript` + (er.length ? ': ' + er.join(' | ') : ''));
    await b.close();
  }
  console.log(`\n${ok.length} ok, ${ruim.length} falharam`);
})();
