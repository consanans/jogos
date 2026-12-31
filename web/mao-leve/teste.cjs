// Teste do Mão Leve (a cidade): abre no Chrome daqui (3D por software), joga com um robô e confere.
// Uso: NODE_PATH=<onde tem playwright e three@0.170.0> node teste.cjs [pasta-das-fotos]
// O three.js é servido do disco (o mesmo 0.170.0 do jsdelivr) e a rede de fora fica bloqueada.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const HTML = path.join(__dirname, 'mao-leve.html');
const THREE = path.join(path.dirname(require.resolve('three')), 'three.module.min.js');
const FOTOS = process.argv[2] || null;
const ok = [], ruim = [];
const conf = (tela, c, t) => { (c ? ok : ruim).push(tela + ': ' + t); console.log((c ? 'ok' : 'FALHOU') + ` [${tela}] ${t}`); };

async function abre(tela) {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
  const cel = tela === 'cel';
  const ctx = await b.newContext({ viewport: cel ? { width: 844, height: 390 } : { width: 1366, height: 768 }, deviceScaleFactor: 1, hasTouch: cel, isMobile: cel, userAgent: cel ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' : undefined });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', e => erros.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) erros.push('console: ' + m.text()); });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://jogo.local/')) return r.fulfill({ body: fs.readFileSync(HTML), contentType: 'text/html' });
    if (u.includes('three.module.min.js')) return r.fulfill({ body: fs.readFileSync(THREE), contentType: 'application/javascript' });
    return r.abort();
  });
  await p.goto('http://jogo.local/', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__mao && (window.__mao.pronto || window.__mao.erro), null, { timeout: 300000 });
  return { b, p, erros };
}
const foto = async (p, n) => { if (FOTOS) { fs.mkdirSync(FOTOS, { recursive: true }); await p.screenshot({ path: path.join(FOTOS, n + '.png') }); } };

async function roda(tela) {
  const { b, p, erros } = await abre(tela);
  const M = (f, a) => p.evaluate(f, a);
  conf(tela, !(await M(() => window.__mao.erro)), 'a cidade abre');
  await M(() => { localStorage.clear(); window.__mao.fixa(0); });
  conf(tela, await p.isVisible('#inicio') && await p.isVisible('#b-jogar'), 'a tela de entrada aparece');
  const como = await p.textContent('#i-como');
  conf(tela, tela === 'cel' ? /Polegar/.test(como) : /WASD/.test(como), 'as instruções são do aparelho certo');
  await foto(p, tela + '-0-inicio');
  // os ajustes da visão: começa de cima, troca a câmera, muda a distância e guarda
  await p.click('#b-aj1');
  conf(tela, await p.isVisible('#ajustes'), 'abre os ajustes da visão');
  conf(tela, (await p.getAttribute('#a-cam [data-v="3"]', 'aria-pressed')) === 'true', 'a câmera começa de cima');
  await p.click('#a-cam [data-v="2"]');
  conf(tela, await M(() => JSON.parse(localStorage.getItem('maoleve-ajustes2') || '{}').cam === 2), 'trocar a câmera guarda no aparelho');
  conf(tela, await p.isHidden('#a-dist-l'), 'a distância só aparece na câmera de cima');
  await p.click('#a-cam [data-v="3"]');
  await p.fill('#a-dist', '12');
  conf(tela, (await p.textContent('#a-dist-v')) === '12 m', 'a distância da câmera muda');
  await p.click('#a-blur [data-v="2"]');
  await p.click('#b-aj-ok');
  conf(tela, await p.isVisible('#inicio'), 'pronto volta pra entrada');
  await M(() => { window.__mao.aj('dist', 9); });
  // começa o dia
  await p.click('#b-jogar');
  await M(() => window.__mao.passo(0.4));
  conf(tela, await M(() => window.__mao.modo === 'jogo' && window.__mao.lugar() === 'arthur'), 'começa no Parque Arthur Thomas');
  conf(tela, (await p.textContent('#h-hora')) === '16:00', 'o placar mostra 16:00');
  conf(tela, tela === 'cel' ? await p.isVisible('#toque') && await p.isVisible('#t-cipo') : await p.isHidden('#toque'), tela === 'cel' ? 'o controle de toque aparece' : 'sem controle de toque no computador');
  const cam = await M(() => { const m = window.__mao, P = m.S.p.p; m.quadro(); const c = window.__maoCam(); return { dy: c.y - P.y, dh: Math.hypot(c.x - P.x, c.z - P.z) }; });
  conf(tela, cam.dy > 3 && cam.dh > 3, `a câmera fica de cima e de trás (${cam.dy.toFixed(1)} m acima, ${cam.dh.toFixed(1)} m atrás)`);
  await M(() => { for (let i = 0; i < 4; i++) window.__mao.quadro(); });
  await foto(p, tela + '-1-comeco');
  // andar, pular, correr
  const anda = await M(() => { const m = window.__mao, S = m.S, a = S.p.p.clone(); m.entrada({ fz: 1, corre: true }); m.passo(1.5); m.entrada({ fz: 0 }); m.passo(0.4); return a.distanceTo(S.p.p); });
  conf(tela, anda > 8, `corre ${anda.toFixed(1)} m em 1,5 s`);
  const pulo = await M(() => { const m = window.__mao, S = m.S, y0 = S.p.p.y; m.pula(); let mx = 0; for (let i = 0; i < 70; i++) { m.passo(1 / 60); mx = Math.max(mx, S.p.p.y - y0); } return mx; });
  conf(tela, pulo > 0.9 && pulo < 1.6, `pula ${pulo.toFixed(2)} m`);
  // escalar um prédio do Centro até o teto
  const sobe = await M(() => {
    const m = window.__mao, S = m.S;
    const o = window.__fis.caixas.find(o => o.tipo === 'predio' && o.y1 > 15 && o.y1 < 40 && Math.abs((o.x0 + o.x1) / 2 + 100) < 80 && Math.abs((o.z0 + o.z1) / 2 + 110) < 60);
    m.poe((o.x0 + o.x1) / 2, 0.5, o.z1 + 1.2, 0, -0.6); m.passo(0.3);
    m.entrada({ fz: 1, corre: true });
    let escalou = false; for (let i = 0; i < 600; i++) { m.passo(1 / 60); if (S.p.estado === 'escala') escalou = true; if (S.p.estado === 'chao' && S.p.p.y > o.y1 - 0.2) break; }
    m.entrada({ fz: 0 }); m.passo(0.3);
    return { escalou, y: S.p.p.y, topo: o.y1, est: S.p.estado };
  });
  conf(tela, sobe.escalou, 'encostar na parede andando faz o macaco subir');
  conf(tela, sobe.y > sobe.topo - 0.3 && sobe.est === 'chao', `chega no teto e anda lá em cima (${sobe.y.toFixed(1)} m)`);
  await M(() => { for (let i = 0; i < 4; i++) window.__mao.quadro(); });
  await foto(p, tela + '-2-teto');
  // o cipó com a mira automática da câmera de cima: um robô vai de cipó em cipó pela rua
  const cipo = await M(() => {
    const m = window.__mao, S = m.S;
    m.poe(-180 + 6.6, 0.3, -20, 0, -0.6); m.passo(0.4);
    const ini = S.p.p.clone(); let agarros = 0, noChao = 0, segura = 0;
    m.entrada({ fz: 1, corre: true });
    for (let i = 0; i < 60 * 12; i++) {
      if (S.p.estado !== 'cipo') { if (m.alvo && S.p.v.y <= 1 && !S.p.chao) m.entrada({ cipo: true }); else if (S.p.chao) { m.pula(); m.entrada({ cipo: false }); } }
      else { segura += 1 / 60; if (segura > 1.0 && S.p.v.y > 0) { m.entrada({ cipo: false }); segura = 0; } }
      const e0 = S.p.estado; m.passo(1 / 60); if (e0 !== 'cipo' && S.p.estado === 'cipo') agarros++;
      if (S.p.chao) noChao++;
    }
    m.entrada({ fz: 0, cipo: false });
    return { dist: Math.hypot(S.p.p.x - ini.x, S.p.p.z - ini.z), agarros, chao: noChao / 720 };
  });
  conf(tela, cipo.agarros >= 4, `o robô agarra ${cipo.agarros} cipós seguidos`);
  conf(tela, cipo.dist > 60, `e anda ${cipo.dist.toFixed(0)} m pela cidade em 12 s`);
  const anel = await M(() => { const m = window.__mao; m.poe(-180 + 6.6, 0.3, -60, 0, -0.6); m.passo(0.5); m.quadro(); return !!m.alvo && document.querySelector('#alvo').classList.contains('on'); });
  conf(tela, anel, 'o anel amarelo mostra onde o cipó vai agarrar');
  await foto(p, tela + '-3-mira');
  // o Igapó molha
  const agua = await M(() => { const m = window.__mao, S = m.S, n = S.fatos.tchibuns; m.poe(60, 0.3, 225, 0, -0.6); m.passo(1.2); return S.fatos.tchibuns - n; });
  conf(tela, agua === 1, 'cair no Lago Igapó dá tchibum e volta pra beira');
  // roubar e guardar
  const rob = await M(() => {
    const m = window.__mao, S = m.S;
    m.poe(-150, 0.3, -146, -Math.PI / 2, -0.6); m.passo(0.3); m.pessoa('nene', -148.3, -146); m.quadro();
    m.entrada({ fz: 1, corre: false }); for (let i = 0; i < 90 && !S.p.carga.length; i++) { m.passo(1 / 60); m.quadro(); } m.entrada({ fz: 0 });
    return { carga: S.p.carga.map(c => c.k), alerta: S.alerta };
  });
  conf(tela, rob.carga.includes('pastel'), 'chega perto do Seu Nenê e pega o pastel');
  conf(tela, rob.alerta > 0.5, 'roubar deixa a guarda em alerta');
  await M(() => { window.__mao.quadro(); });
  conf(tela, /pastel/.test(await p.textContent('#h-carga')), 'o placar mostra o pastel nas costas');
  const oco = await M(() => { const m = window.__mao, S = m.S; m.alerta(0); m.poe(410, 1.8, 371.8, Math.PI, -0.6); m.passo(0.4); return [S.total, S.p.carga.length]; });
  conf(tela, oco[0] === 9 && oco[1] === 0, 'encostar no oco guarda R$ 9');
  // a guarda: com alerta, aparece; parado na rua, joga a rede e leva o que tava nas costas
  const gua = await M(() => {
    const m = window.__mao, S = m.S;
    m.poe(-100, 0.3, -146, 0, -0.6); m.passo(0.3);
    let t = 0; for (; t < 1800 && S.p.preso <= 0; t++) { m.alerta(3.5); m.passo(1 / 60); }
    return { preso: S.p.preso > 0, guardas: m.guardas().length };
  });
  conf(tela, gua.guardas > 0, 'com alerta alto, a guarda aparece');
  conf(tela, gua.preso, 'parado na rua, a guarda alcança e joga a rede');
  await M(() => { window.__mao.passo(4); window.__mao.alerta(0); window.__mao.passo(3); });
  // as missões: cada uma monta e dá pra terminar
  const ms = await M(() => {
    const m = window.__mao, S = m.S, out = {}, V = (p, x) => { m.poe(p.x, p.y - 0.3, p.z, 0, -0.6); S.p.inv = 9; m.passo(x || 0.05); };
    for (const id of m.missoes()) {
      m.alerta(0); S.p.preso = 0;
      if (id === 'pedido') { out[id] = 'dia'; continue; }
      m.missao(id); const M2 = S.missao; if (!M2) { out[id] = 'não montou'; continue; }
      if (M2.d.tipo === 'argolas') for (const q of M2.pts.slice()) V(q);
      else if (M2.d.tipo === 'alto') { if (M2.d.anc) { const t = M2.alvos[0].p; V({ x: t.x, y: t.y + 1.5, z: t.z }); } else V(M2.alvos[0].p); }
      else if (M2.d.tipo === 'coleta') for (const q of M2.pts.slice()) V(q);
      else if (M2.d.tipo === 'entrega') V(M2.dest.p);
      else if (M2.d.tipo === 'rush') { for (let i = 0; i < 3; i++) { const x = -120 + i * 30; m.poe(x - 1.7, 0.3, -146, -Math.PI / 2, -0.6); m.pessoa(['nene', 'cida', 'gabi'][i], x, -146); m.quadro(); m.entrada({ fz: 1 }); for (let k = 0; k < 90 && S.missao && S.missao.conta <= i; k++) { m.passo(1 / 60); m.quadro(); } m.entrada({ fz: 0 }); } }
      else if (M2.d.tipo === 'roubo1') { const v = M2.pessoa; for (let k = 0; k < 120 && M2.fase === 0; k++) { m.quadro(); m.poe(v.ix - 0.3, v.iy - 0.32, v.iz, 0, -0.6); m.passo(1 / 60); } const q = m.quem()[M2.d.quem]; m.poe(q[0] + 1, q[1] + 0.3, q[2], 0, -0.6); m.passo(0.3); }
      out[id] = S.missao ? 'não terminou (' + S.missao.d.tipo + ')' : (m.feitas()[id] ? 'ok' : 'falhou');
      if (S.missao) m.missao(null);
    }
    return out;
  });
  console.log('   ', JSON.stringify(ms));
  const feitas = Object.values(ms).filter(v => v === 'ok').length;
  conf(tela, feitas === 14, `as 14 missões com tempo terminam (${feitas})`);
  conf(tela, await M(() => Object.keys(window.__mao.feitas()).length >= 14), 'as missões feitas ficam guardadas no aparelho');
  const band = await M(() => window.__maoBandeiras());
  conf(tela, band >= 3, `as bandeiras do bando ficam fincadas nos lugares altos (${band})`);
  // o pedido do dia: pega o item de alguém e guarda no oco
  const ped = await M(() => {
    const m = window.__mao, S = m.S, k = S.pedido, tp = Object.keys(window.__maoTipos).find(t => window.__maoTipos[t].item === k);
    m.poe(-150, 0.3, -146, -Math.PI / 2, -0.6); m.passo(0.2); m.pessoa(tp, -148.3, -146); m.quadro();
    m.entrada({ fz: 1 }); for (let i = 0; i < 90 && !S.p.carga.length; i++) { m.passo(1 / 60); m.quadro(); } m.entrada({ fz: 0 });
    // óculos e boné ficam na cabeça, altos demais pra quem passa andando: empurra, a pessoa senta e aí dá
    if (!S.p.carga.length) { const v = m.dentro().povo.find(q => q.ativo && q.tp === tp); m.poe(v.x - 1.3, 0.3, v.z, -Math.PI / 2, -0.6); m.passo(0.1); m.rua.faz(); m.passo(0.4); for (let i = 0; i < 100 && !S.p.carga.length; i++) { S.p.yaw = Math.atan2(S.p.p.x - v.x, S.p.p.z - v.z); m.entrada({ fz: 1 }); m.passo(1 / 60); m.quadro(); } m.entrada({ fz: 0 }); }
    m.alerta(0); m.poe(410, 1.8, 371.8, Math.PI, -0.6); m.passo(0.4);
    return S.pedidoFeito;
  });
  conf(tela, ped, 'o pedido do Dom Prego conta quando o item chega no oco');
  // conversar com o bando
  await M(() => { const m = window.__mao, q = m.quem()['Tiquinho']; m.poe(q[0] + 1.2, q[1] + 0.3, q[2], 0, -0.6); m.passo(0.3); m.quadro(); });
  if (tela === 'cel') { conf(tela, await p.isVisible('#t-acao') && /Tiquinho/.test(await p.textContent('#t-acao')), 'perto do Tiquinho aparece o botão de falar'); await p.click('#t-acao'); }
  else { conf(tela, await p.isVisible('#dica') && /Tiquinho/.test(await p.textContent('#dica')), 'perto do Tiquinho aparece a dica do E'); await p.keyboard.press('KeyE'); }
  conf(tela, await p.isVisible('#conversa') && /Zerão/.test(await p.textContent('#c-lugar')), 'abre a conversa com a missão do Zerão');
  await foto(p, tela + '-4-conversa');
  await p.click('#b-outra');
  const t2 = await p.textContent('#c-titulo');
  await p.click('#b-aceita');
  conf(tela, await M(() => window.__mao.modo === 'jogo' && !!window.__mao.S.missao), `aceitar começa a missão (${t2})`);
  await M(() => { for (let i = 0; i < 3; i++) window.__mao.quadro(); });
  conf(tela, await p.isVisible('#missao'), 'a missão aparece no placar');
  await foto(p, tela + '-5-missao');
  // o mapa
  // no computador o mouse fica travado na tela (como em jogo de PC): o mapa é a tecla M e a pausa é o Esc
  if (tela === 'pc') await p.keyboard.press('KeyM'); else await p.click('#b-mapa');
  conf(tela, await p.isVisible('#mapa-tela') && (await p.$$('#mp-lista li')).length === 8, 'o mapa abre com os 8 lugares');
  await p.waitForTimeout(200);
  await foto(p, tela + '-6-mapa');
  await p.click('#b-mapa-x');
  conf(tela, await M(() => window.__mao.modo === 'jogo'), 'fecha o mapa e volta pro jogo');
  // pausa e as outras câmeras
  if (tela === 'pc') await M(() => { if (document.pointerLockElement) document.exitPointerLock(); else window.__mao.pausaTeste(); }); else await p.click('#b-pausa');
  await p.waitForTimeout(150);
  conf(tela, await p.isVisible('#pausa') && await p.isVisible('#b-desiste'), 'pausa, com o desistir da missão');
  await p.click('#b-desiste');
  conf(tela, await M(() => window.__mao.modo === 'jogo' && !window.__mao.S.missao), 'desistir larga a missão');
  for (const c of [2, 1]) {
    await M(c => { window.__mao.cam(c); window.__mao.poe(-36, 0.3, -130, 0, -0.1); window.__mao.passo(0.3); for (let i = 0; i < 4; i++) window.__mao.quadro(); }, c);
    await foto(p, tela + '-7-cam' + c);
  }
  const fp = await M(() => { const m = window.__mao, P = m.S.p.p, c = window.__maoCam(); return Math.hypot(c.x - P.x, c.y - P.y - 0.5, c.z - P.z); });
  conf(tela, fp < 0.3, 'a primeira pessoa põe a câmera nos olhos do macaco');
  await M(() => { window.__mao.cam(3); });
  // a noite chega e o dia acaba às 19h com a ficha de procurado
  await M(() => { window.__mao.hora(0.85); window.__mao.poe(-200, 0.3, 280, 1.2, -0.45); window.__mao.passo(0.3); for (let i = 0; i < 4; i++) window.__mao.quadro(); });
  await foto(p, tela + '-8-noite');
  await M(() => window.__mao.fim());
  await p.waitForSelector('#fim:not([hidden])', { timeout: 15000 });
  conf(tela, /R\$/.test(await p.textContent('#f-total')), 'o fim do dia mostra o prejuízo');
  const ficha = await M(() => window.__mao.ficha());
  conf(tela, ficha.startsWith('data:image/jpeg') && ficha.length > 80000, 'a ficha de procurado sai em JPEG');
  await foto(p, tela + '-9-fim');
  // o céu: olhando pra cima de dia tem nuvem e tem azul, o sol cai na tela e a sombra cobre a cidade; de noite ela apaga
  const ceuT = await M(() => {
    const m = window.__mao, S = m.S, olha = (h, yaw, pitch) => { m.hora(h); for (let i = 0; i < 6; i++) { m.poe(-40, 95, -60, yaw, pitch); m.quadro(); } return m.ceu(); };
    if (S.missao) m.missao(null);
    const s = olha(0.2, 2.5, 0.5).sol, dia = [olha(0.2, 2.5, 0.5), olha(0.2, 0.9, 0.5)], sol = olha(0.2, Math.atan2(-s[0], -s[2]), 0.5), noite = olha(0.95, 1, 0.3);
    return { dia, sol, noite };
  });
  conf(tela, ceuT.dia.some(d => d.nuvem > 0.03) && ceuT.dia.some(d => d.aberto > 0.1), `o céu tem nuvem e tem azul (${ceuT.dia.map(d => (d.nuvem * 100).toFixed(0) + '% e ' + (d.aberto * 100).toFixed(0) + '%').join(', ')})`);
  conf(tela, ceuT.sol.solNaTela[2] === 1 && ceuT.sol.solNaTela[0] > 0 && ceuT.sol.solNaTela[0] < 1, 'olhando pro sol, ele tá na tela');
  conf(tela, ceuT.sol.longe > 0 && ceuT.sol.manchas > 0.3, 'de dia, a cidade inteira tem sombra e as nuvens fazem mancha no chão');
  conf(tela, ceuT.noite.longe === 0 && ceuT.noite.manchas === 0, 'de noite, sem sombra de sol');
  const largura = await M(() => [document.documentElement.scrollWidth, innerWidth]);
  conf(tela, largura[0] <= largura[1], 'nada passa da largura da tela');
  conf(tela, erros.length === 0, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
}
(async () => {
  for (const t of (process.env.TELAS || 'pc,cel').split(',')) await roda(t);
  console.log(`\n${ok.length} ok, ${ruim.length} falharam`);
  if (ruim.length) { console.log(ruim.join('\n')); process.exit(1); }
})();
