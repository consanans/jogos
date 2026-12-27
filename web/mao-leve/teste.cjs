// Teste do Mão Leve no Playwright: abre o jogo (WebGL por software), joga com o robô e confere as regras.
// Uso: NODE_PATH=<pasta com playwright e three> node teste.cjs [pasta-das-fotos]
// O three.js é servido do disco (o mesmo 0.170.0 do jsdelivr) e a rede de fora fica bloqueada.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const HTML = path.join(__dirname, 'mao-leve.html');
const THREE = path.join(path.dirname(require.resolve('three')), 'three.module.min.js');
const FOTOS = process.argv[2] || path.join(__dirname, 'screenshots');
fs.mkdirSync(FOTOS, { recursive: true });
let ok = 0, falhou = 0;
const confere = (c, txt) => { if (c) { ok++; console.log('ok: ' + txt); } else { falhou++; console.log('FALHOU: ' + txt); } };

async function abre(vp, toque) {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1, hasTouch: !!toque, isMobile: !!toque });
  const p = await ctx.newPage(), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) erros.push(m.text()); });
  await p.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://jogo.local/')) return r.fulfill({ body: fs.readFileSync(HTML), contentType: 'text/html' });
    if (u.includes('three.module.min.js')) return r.fulfill({ body: fs.readFileSync(THREE), contentType: 'application/javascript' });
    return r.abort();
  });
  await p.goto('http://jogo.local/');
  await p.waitForFunction(() => window.__mao && (window.__mao.pronto || window.__mao.erro), null, { timeout: 180000 });
  await p.evaluate(() => window.__mao.fixa(3));
  return { b, p, erros };
}
const foto = (p, nome) => p.screenshot({ path: path.join(FOTOS, nome + '.png') });

(async () => {
  for (const [nome, vp, toque] of [['cel', { width: 390, height: 844 }, true], ['pc', { width: 1366, height: 768 }, false]]) {
    console.log(`--- ${nome} ---`);
    const { b, p, erros } = await abre(vp, toque);
    confere(!(await p.evaluate(() => window.__mao.erro)), `${nome}: o parque abriu`);
    confere(await p.isVisible('#inicio'), `${nome}: o cartaz da entrada aparece`);
    confere((await p.textContent('#i-dia')).includes('Dom Prego quer'), `${nome}: o cartaz diz a tarde de hoje e o pedido do Dom Prego`);
    const x0 = await p.evaluate(() => window.__mao.S.m.x);
    await p.waitForTimeout(2500);
    const x1 = await p.evaluate(() => window.__mao.S.m.x);
    confere(Math.abs(x1 - x0) > 1, `${nome}: o robô joga sozinho atrás do cartaz (andou ${(x1 - x0).toFixed(1)} m)`);
    await foto(p, `${nome}-1-inicio`);

    // começa: o macaco sentado no galho do oco, o placar no alto
    await p.click('#b-jogar');
    await p.waitForTimeout(400);
    confere(await p.evaluate(() => window.__mao.modo === 'jogo' && window.__mao.S.m.estado === 'sentado'), `${nome}: começa com o macaco sentado no galho do oco`);
    confere(await p.isVisible('#hud') && (await p.textContent('#h-hora')) === '16:00', `${nome}: o placar mostra 16:00`);

    // o dedo: segurar agarra o cipó, soltar voa
    const toqueEm = toque ? async (dur) => { await p.touchscreen.tap(vp.width / 2, vp.height * 0.6); } : null;
    await p.mouse.move(vp.width / 2, vp.height * 0.6); await p.mouse.down();
    await p.waitForTimeout(500);
    confere(await p.evaluate(() => window.__mao.S.m.estado === 'pendurado'), `${nome}: segurar agarra o cipó`);
    await p.mouse.up(); await p.waitForTimeout(150);
    confere(await p.evaluate(() => window.__mao.S.m.estado !== 'pendurado'), `${nome}: soltar larga o cipó`);
    await foto(p, `${nome}-2-comeco`);

    // o robô atravessa o parque (sem rede pra atrapalhar a conta)
    const anda = await p.evaluate(() => { const M = window.__mao; M.alerta(0); const a = M.S.m.x; let maxSeq = 0, chao = 0; for (let i = 0; i < 40; i++) { M.joga(0.5); M.alerta(0); maxSeq = Math.max(maxSeq, M.S.m.seq); if (M.S.m.chao) chao++; } return { de: a, ate: M.S.m.x, maxSeq, chao, roubos: Object.values(M.S.roubos).reduce((s, v) => s + v, 0) }; });
    confere(Math.abs(anda.ate - anda.de) > 25, `${nome}: em 20 s o robô atravessa ${Math.abs(anda.ate - anda.de).toFixed(0)} m pelos cipós`);
    confere(anda.maxSeq >= 4, `${nome}: emenda cipó em cipó (${anda.maxSeq} seguidos)`);

    // roubar: uma pessoa parada, o macaco passando na mão dela
    const roubo = await p.evaluate(async () => {
      const M = window.__mao; M.limpa();
      const ok = M.pessoa('nene', 100);
      M.quadro(); M.passo(0.05); M.quadro();
      const v = M.S.vis[M.S.vis.length - 1];
      M.poe(v.ix - 1.5, v.iy, 8, 0); M.segura(false);
      for (let i = 0; i < 40; i++) { M.passo(1 / 120); }
      return { ok, carga: M.S.m.carga.map(c => c.k), estado: v.estado, alerta: M.S.alerta, peso: M.S.m.peso };
    });
    confere(roubo.carga.includes('pastel'), `${nome}: passar raspando na mão do Seu Nenê pega o pastel`);
    confere(roubo.estado === 'bravo', `${nome}: o Seu Nenê fica bravo`);
    confere(roubo.alerta >= 0.9, `${nome}: o Seu Juca fica de olho (alerta ${roubo.alerta.toFixed(2)})`);
    await p.waitForTimeout(300);
    confere(await p.evaluate(() => [...document.querySelectorAll('.balao')].some(b => /pastel|mãe|sossegado/i.test(b.textContent))), `${nome}: aparece o balão dele reclamando`);
    confere((await p.textContent('#h-carga')).includes('pastel'), `${nome}: o placar mostra o pastel nas costas`);
    await foto(p, `${nome}-3-roubo`);

    // pesado demais: não pega mais
    const pesado = await p.evaluate(() => {
      const M = window.__mao; M.S.m.peso = 8; M.pessoa('valdir', 110); M.quadro(); M.passo(0.05); M.quadro();
      const v = M.S.vis[M.S.vis.length - 1]; const antes = M.S.m.carga.length;
      M.poe(v.ix - 1.2, v.iy, 8, 0); for (let i = 0; i < 40; i++) M.passo(1 / 120);
      const r = { antes, depois: M.S.m.carga.length, toast: document.querySelector('#toast').textContent }; M.S.m.peso = 1; return r;
    });
    confere(pesado.depois === pesado.antes && /pesado/.test(pesado.toast), `${nome}: com o peso no máximo, não pega e avisa que tá pesado`);

    // o oco: chegou perto do buraco, guarda tudo
    const oco = await p.evaluate(() => {
      const M = window.__mao; M.poe(150, 5.4, 0, 0); M.passo(1 / 120);
      for (let i = 0; i < 120; i++) M.passo(1 / 120);
      return { total: M.S.total, carga: M.S.m.carga.length, oco: M.S.oco.map(o => o.k) };
    });
    confere(oco.total === 9 && oco.carga === 0 && oco.oco.includes('pastel'), `${nome}: no oco o pastel vira R$ 9 guardados`);
    await p.waitForTimeout(200);
    confere((await p.textContent('#h-oco')) === 'R$ 9', `${nome}: o placar do oco mostra R$ 9`);

    // a rede do Seu Juca: macaco baixo perto dele, alerta alto
    const rede = await p.evaluate(() => {
      const M = window.__mao, S = M.S; M.limpa(); S.total = 9; M.pessoa('tonhao', S.g.x + 2); M.quadro(); M.passo(0.05); M.quadro();
      const v = S.vis[S.vis.length - 1]; M.poe(v.ix - 1, v.iy, 6, 0); for (let i = 0; i < 30; i++) M.passo(1 / 120);
      const levava = S.m.carga.length;
      M.alerta(3); S.g.cd = 0;
      const fx = S.g.x + 1.6;
      for (let i = 0; i < 400 && S.fatos.presos === 0; i++) { S.m.x = fx; S.m.y = 1.2; S.m.vx = 0; S.m.vy = 0; S.m.estado = 'voando'; S.m.chao = false; M.passo(1 / 120); }
      return { presos: S.fatos.presos, levava, carga: S.m.carga.length, perdido: S.perdido, estado: S.m.estado };
    });
    confere(rede.levava === 1, `${nome}: pegou a coxinha do Tonhão antes da rede`);
    confere(rede.presos === 1 && rede.estado === 'preso', `${nome}: o Seu Juca joga a rede e pega o macaco`);
    confere(rede.carga === 0 && rede.perdido === 7, `${nome}: perde o que tava nas costas (R$ 7)`);
    await foto(p, `${nome}-4-rede`);
    const solto = await p.evaluate(() => { const M = window.__mao; M.passo(2.6); return { estado: M.S.m.estado, inv: M.S.m.inv > 0, perto: Math.abs(M.S.m.x - 150) < 6 }; });
    confere(solto.estado === 'sentado' && solto.inv && solto.perto, `${nome}: depois da rede volta pro galho do oco, piscando`);

    // o lago: cair na água perde a carga
    const lago = await p.evaluate(() => { const M = window.__mao, S = M.S; M.limpa(); S.total = 9; S.oco = [{ k: 'pastel', valor: 9 }]; M.pessoa('gabi', 16); M.quadro(); M.passo(0.05); M.quadro(); const v = S.vis[S.vis.length - 1]; M.poe(v.ix - 1, v.iy, 3, 0); for (let i = 0; i < 30; i++) M.passo(1 / 120); const tinha = S.m.carga.length; M.poe(9, 2, -2, 0); for (let i = 0; i < 200; i++) M.passo(1 / 120); return { tinha, carga: S.m.carga.length, tchibum: S.fatos.tchibuns, x: S.m.x }; });
    confere(lago.tinha === 1 && lago.carga === 0 && lago.tchibum === 1 && lago.x > 12, `${nome}: caiu no lago, perde a pipoca e sai na beira`);

    // o pastel do quiosque
    const qui = await p.evaluate(() => { const M = window.__mao, S = M.S, ps = M.pastel(); M.limpa(); S.total = 9; S.oco = [{ k: 'pastel', valor: 9 }]; M.poe(ps[1][0] - 1, ps[1][1], 6, 0); for (let i = 0; i < 40; i++) M.passo(1 / 120); return { carga: S.m.carga.map(c => c.k), vivo: M.pastel()[1][2] }; });
    confere(qui.carga.includes('pastel') && !qui.vivo, `${nome}: dá pra roubar pastel do balcão da Dona Kimie`);

    // a silhueta rosa só aparece quando tem coisa na frente do macaco
    const rosa = await p.evaluate(async () => {
      const M = window.__mao; M.limpa(); M.hora(0.3); M.poe(60, 3.0, 0, 0); M.S.m.anc = null;
      const tira = () => { M.quadro(); const c = document.querySelector('#c'), g = c.getContext('webgl2'); const w = g.drawingBufferWidth, h = g.drawingBufferHeight; const px = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); return px; };
      M.encaixa(); tira(); tira();
      M.semXray = true; tira(); tira(); const a3 = tira(); tira(); M.semXray = false; const b = tira();
      let n = 0; for (let i = 0; i < a3.length; i += 4) if (b[i] - a3[i] > 50 && a3[i + 1] - b[i + 1] > -10 && b[i + 2] - a3[i + 2] > 15) n++;
      return n;
    });
    confere(rosa < 40, `${nome}: o macaco no ar livre não fica em silhueta rosa (${rosa} pixels rosa)`);
    // a tarde cai: pôr do sol, anoitecer, o sino de 17:45 e o fim às 18:00
    await p.evaluate(() => { const M = window.__mao; M.limpa(); M.S.total = 9; M.S.oco = [{ k: 'pastel', valor: 9 }]; M.hora(0.72); M.poe(120, 6, 6, 0); });
    await p.waitForTimeout(1500); await foto(p, `${nome}-5-poente`);
    await p.evaluate(() => { window.__mao.hora(0.95); window.__mao.poe(150, 7, 4, 0); });
    await p.waitForTimeout(1500); await foto(p, `${nome}-6-anoitecer`);
    confere((await p.textContent('#h-hora')).startsWith('17:5'), `${nome}: o relógio chega perto das 18h`);
    const ceu = await p.evaluate(() => window.__mao.S && window.__mao.S.t > 0);
    confere(ceu, `${nome}: o tempo da tarde anda`);
    await p.evaluate(() => { window.__mao.hora(0.999); });
    await p.waitForFunction(() => window.__mao.modo === 'fim', null, { timeout: 15000 }).catch(() => {});
    confere(await p.evaluate(() => window.__mao.modo === 'fim'), `${nome}: às 18h o parque fecha e vem a tela do fim`);
    await p.waitForTimeout(300);
    confere((await p.textContent('#f-total')) === 'R$ 9', `${nome}: o fim conta só o que tá no oco (R$ 9)`);
    const ficha = await p.evaluate(() => window.__mao.ficha());
    confere(ficha && ficha.startsWith('data:image/jpeg') && ficha.length > 60000, `${nome}: sai a ficha de procurado (${Math.round(ficha.length / 1024)} KB)`);
    fs.writeFileSync(path.join(FOTOS, `${nome}-ficha.jpg`), Buffer.from(ficha.split(',')[1], 'base64'));
    await foto(p, `${nome}-7-fim`);
    const larg = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    confere(larg, `${nome}: nada estoura a largura da tela`);
    await p.click('#b-denovo'); await p.waitForTimeout(300);
    confere(await p.evaluate(() => window.__mao.modo === 'jogo' && window.__mao.S.total === 0 && window.__mao.S.t < 1), `${nome}: jogar de novo zera a tarde`);
    // pausa
    await p.click('#b-pausa'); await p.waitForTimeout(200);
    confere(await p.isVisible('#pausa'), `${nome}: a pausa abre`);
    await p.click('#b-volta'); await p.waitForTimeout(200);
    confere(await p.evaluate(() => window.__mao.modo === 'jogo'), `${nome}: continuar volta pro jogo`);
    confere(erros.length === 0, `${nome}: sem erro de JavaScript` + (erros.length ? ' (' + erros.slice(0, 3).join(' | ') + ')' : ''));
    await b.close();
  }
  console.log(`\n${ok} ok, ${falhou} falharam`);
  process.exit(falhou ? 1 : 0);
})();
