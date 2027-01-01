// as cinco missões de carro, dirigidas por um piloto automático de verdade: o mesmo pedal, volante e trânsito de quem joga
const { abre } = require('./abre.cjs');
let ok = 0, ruim = 0; const conf = (c, t) => { console.log((c ? 'ok ' : 'FALHOU ') + t); c ? ok++ : ruim++; };
const PILOTO = () => {
  // segue o GPS pela mão da direita, freia na curva e na chegada, e dá ré quando enrosca
  window.__piloto = (id, max) => {
    const m = __mao, S = m.S, U = m.rua, D = m.dentro(), q = m.quem(), d = D.MISSOES.find(x => x.id === id), g = q[d.quem]; if (S.carro) U.sai(true); m.alerta(0); S.p.preso = 0; m.poe(g[0] + 2, g[1] + 0.3, g[2] + 2, 0, -0.6); m.passo(0.2); m.missao(id); const M2 = S.missao; if (!M2) return { erro: 'não montou' };
    const r = { d: 0, lim: d.limite, bat: 0, voltas: [], ini: U.objetivoCarro(M2), max: 0 }; let re = 0, foge = 0, espera = 0, passa = 0, lado = 2.2, ult = [0, 0], tu = 0, t = 0, ux = null;
    for (; t < max && S.missao === M2; t += 0.05) {
      S.alerta = 0; S.p.inv = 9; const a = U.alvoCarro(M2); if (!a) { m.entrada({ fz: 0, fx: 0 }); m.passo(0.05); continue; }
      if (a.carro) { const c = D.carros.reduce((b, k) => Math.hypot(k.x - a.x, k.z - a.z) < Math.hypot(b.x - a.x, b.z - a.z) ? k : b); if (S.carro) U.sai(true); m.poe(c.x + c.fz * 1.6, 0.3, c.z - c.fx * 1.6, 0, -0.6); m.passo(0.05); U.entra(c); ux = null; continue; }
      const c = S.carro, R = U.rota(c.x, c.z, a.x, a.z), fim = Math.hypot(a.x - c.x, a.z - c.z); if (ux) r.d += Math.hypot(c.x - ux[0], c.z - ux[1]); ux = [c.x, c.z]; r.max = Math.max(r.max, c.vel);
      // o ponto a mirar: L metros à frente no caminho, deslocado pra mão da direita
      let L = 7 + Math.max(0, c.vel) * 0.45, tx = a.x, tz = a.z, curva = 99, ac = 0, livre = id === 'boliche' || fim < 9;
      if (!livre) { for (let i = 0; i < R.length - 1; i++) { const [x0, z0] = R[i], [x1, z1] = R[i + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.01) continue; const dx = (x1 - x0) / l, dz = (z1 - z0) / l; if (i + 2 < R.length && curva === 99) { const l2 = Math.hypot(R[i + 2][0] - x1, R[i + 2][1] - z1) || 1; if (Math.abs(dx * (R[i + 2][0] - x1) / l2 + dz * (R[i + 2][1] - z1) / l2) < 0.5) curva = ac + l; } if (L <= l || i === R.length - 2) { const k = Math.min(L, l); tx = x0 + dx * k - dz * lado; tz = z0 + dz * k + dx * lado; break; } L -= l; ac += l; } if (curva === 99) curva = 60; }
      const rx = tx - c.x, rz = tz - c.z, f = rx * c.fx + rz * c.fz, l = rx * c.fz - rz * c.fx, ang = Math.atan2(l, f); let quer = livre ? (id === 'boliche' ? 10 : 9) : Math.min(17, Math.sqrt(36 + 2 * 9 * Math.max(0, curva - 6))); if (id !== 'racha' && id !== 'boliche') quer = Math.min(quer, Math.sqrt(2 * 8 * Math.max(0, fim - 4)));
      // carro ou gente na frente: segura
      // parado atrás de alguém faz tempo: ultrapassa pela outra mão
      if (passa > 0) { passa -= 0.05; lado = -2.4; quer = Math.min(quer, 8); } else lado = 2.2;
      const q0 = quer; for (const o of D.carros) if (o !== c && !(passa > 0)) { const ox = o.x - c.x, oz = o.z - c.z, of = ox * c.fx + oz * c.fz, ol = Math.abs(ox * c.fz - oz * c.fx); if (of > 0 && of < 26 && ol < 2.1) quer = Math.min(quer, Math.sqrt(2 * 9 * Math.max(0, of - 6.5))); }
      if (quer < 1.5 && q0 > 3) { espera += 0.05; if (espera > 2.5) { passa = 4; espera = 0; } } else espera = 0;
      // cone dentro da curva do carro: afasta reto e volta de frente
      if (id === 'boliche') { if (foge > 0) { foge -= 0.05; } else if (fim < 15 && Math.abs(ang) > 0.45 && fim > 3) foge = 1.6; }
      if (Math.abs(ang) > 0.9) quer = Math.min(quer, 5);
      tu += 0.05; if (tu > 2.2) { if (Math.hypot(c.x - ult[0], c.z - ult[1]) < 0.8 && quer > 1) { re = 1.3; } ult = [c.x, c.z]; tu = 0; }
      if (re > 0) { re -= 0.05; m.entrada({ fz: -1, fx: Math.sign(l) * 0.8, pulaSeg: false }); } else m.entrada({ fz: c.vel < quer - 0.5 ? 1 : c.vel > quer + 1 ? -1 : 0, fx: foge > 0 ? 0 : Math.max(-1, Math.min(1, -ang * 1.6)), pulaSeg: false });
      m.passo(0.05); r.bat = Math.max(r.bat, c.dano || 0);
    }
    m.entrada({ fz: 0, fx: 0 }); r.t = M2.t; r.fez = !S.missao && !!m.feitas()[id]; r.obj = S.missao ? U.objetivoCarro(M2) : 'acabou'; r.toast = document.getElementById('toast').textContent; r.inteiros = M2.inteiros; r.conta = M2.conta; return r;
  };
};
const CASOS = Object.fromEntries(['racha', 'pasteis', 'noiva', 'picape', 'boliche'].map(id => [id, async p => {
  await p.evaluate(PILOTO); let r = await p.evaluate(id => window.__piloto(id, 260), id);
  // o trânsito é sorteado: se um azar derrubou a missão (batida demais), o robô tenta mais uma vez, como qualquer pessoa
  if (!r.fez) { console.log('   ', id, 'primeira tentativa:', r.toast); r = await p.evaluate(id => window.__piloto(id, 260), id); }
  console.log('   ', id, JSON.stringify(r)); conf(/carro|picape/.test(r.ini), `[${id}] começa pedindo o carro ("${r.ini}")`); conf(r.fez, `[${id}] dá pra terminar dirigindo (${Math.round(r.t)} s de ${r.lim})`); conf(r.t < r.lim * 0.85, `[${id}] com folga no relógio`);
}]));
CASOS.falhas = async p => {
  const r = await p.evaluate(() => {
    const m = __mao, S = m.S, U = m.rua, D = m.dentro(), o = {}, livre = f => D.carros.find(c => !c.mao && (!f || f(c))), entra = c => { m.poe(c.x, 3, c.z, 0, -0.6); m.passo(0.05); U.entra(c); m.passo(0.05); }, bate = n => { for (let i = 0; i < n && S.missao; i++) { m.bateMissao(S.carro, 9); m.passo(0.8); S.alerta = 0; S.p.inv = 9; S.carro && (S.carro.vx = S.carro.vz = 0); } };
    m.missao('pasteis'); o.espera = S.missao.t; m.passo(1); o.espera = S.missao.t; entra(livre()); const a = S.missao.inteiros; bate(1); o.quebrou = a - S.missao.inteiros; const c0 = S.missao.carro; U.sai(true); m.passo(0.1); o.volta = U.objetivoCarro(S.missao); entra(livre(c => c !== c0)); o.outro = U.objetivoCarro(S.missao); U.sai(true); entra(c0); o.certo = U.objetivoCarro(S.missao); bate(9); o.semPastel = !S.missao;
    if (S.carro) U.sai(true); m.missao('picape'); const pk = S.missao.alvoC, cor = pk.cor; o.amarela = true; entra(pk); o.obj = U.objetivoCarro(S.missao); pk.dano = 61; m.passo(0.1); o.sucata = !S.missao; if (S.carro) U.sai(true);
    m.missao('noiva'); entra(livre()); const b = S.missao.busca; S.carro.x = b.x; S.carro.z = b.z; S.carro.vx = S.carro.vz = 0; m.passo(0.2); o.subiu = S.missao.fase === 1; m.quadro(); bate(5); o.desceu = !S.missao; if (S.carro) U.sai(true);
    m.missao('boliche'); m.quadro(); { const k = S.missao.cones[0].m; k.updateMatrixWorld(true); let a = 9, b = -9; k.traverse(q => { if (!q.isMesh) return; q.geometry.computeBoundingBox(); const y = q.position.y; a = Math.min(a, y + q.geometry.boundingBox.min.y); b = Math.max(b, y + q.geometry.boundingBox.max.y); }); o.cone = [a, b]; } m.missao(null); m.quadro(); o.limpo = !D.cena.children.some(q => q.visible && q.children.length === 6 && q.children[0].geometry && q.children[0].geometry.type === 'BoxGeometry');
    return o;
  });
  conf(r.espera === 0, 'o relógio espera ele entrar no carro'); conf(r.quebrou === 2, `pancada quebra pastel (${r.quebrou})`); conf(r.volta === 'Volta pro carro' && r.outro === 'Volta pro carro' && /pastéis/.test(r.certo), 'a carga fica no carro: em outro, manda voltar'); conf(r.semPastel, 'sem pastel inteiro, falhou');
  conf(/desmanche/.test(r.obj) && r.sucata, 'picape amassada demais, falhou'); conf(r.subiu && r.desceu, 'a noiva sobe quando ele para, e desce na quarta pancada'); conf(r.cone[0] > -0.01 && r.cone[1] > 0.7, `o cone fica em pé em cima do gramado (${r.cone.map(v => v.toFixed(2))} m)`); conf(r.limpo, 'largou a missão, os cones somem');
};
async function roda(n) {
  const { b, p, erros } = await abre({ vp: { width: 400, height: 240 } });
  try { await p.evaluate(() => { __mao.aj('qual', 'leve'); __mao.fixa(0); document.getElementById('b-jogar').click(); }); await p.waitForFunction(() => !__mao.S.demo, null, { timeout: 90000 }); await p.evaluate(() => { __mao.pausaTeste(); });
    await CASOS[n](p); const e = erros.filter(x => !/ERR_FAILED/.test(x)); conf(!e.length, `[${n}] sem erro de JavaScript ${e[0] || ''}`); } catch (e) { conf(false, `[${n}] ${String(e.message).split('\n').slice(0, 4).join(' ')}`); }
  await b.close();
}
(async () => { const q = process.argv.slice(2).filter(k => CASOS[k]); await Promise.all((q.length ? q : Object.keys(CASOS)).map(roda)); console.log(`${ok} ok, ${ruim} falharam`); process.exit(ruim ? 1 : 0); })();
