// empurrar gente e roubar carro: pelo E e pelo botão amarelo, sem nada entrar em parede nem carro em carro
const { abre } = require('./abre.cjs');
let ok = 0, ruim = 0; const conf = (c, t) => { console.log((c ? 'ok ' : 'FALHOU ') + t); c ? ok++ : ruim++; };
const CASOS = {
  async empurra(p, n) {
    const r = await p.evaluate(() => {
      const m = __mao, D = m.dentro(), S = m.S, U = m.rua, o = {}; m.poe(-100, 0.2, -146, 0, -0.6); m.passo(0.5);
      const limpa = () => D.povo.forEach(v => { v.ativo = false; v.g.visible = false; }), v = D.povo.find(q => !q.T.crianca), C = D.CAMINHOS.find(c => c.zona === 'calcadao');
      const bota = (q, dx, dz) => { U.poePessoa(q, C, 1); q.x = S.p.p.x + dx; q.z = S.p.p.z + dz; q.y = S.p.p.y; q.temItem = false; q.estado = 'anda'; S.spawnCd = 99; };
      limpa(); bota(v, 0, -1.4); S.alerta = 0; o.txt = (U.acao() || {}).txt; o.nome = v.T.nome; U.faz(); const z0 = v.z, est = []; let maxV = 0;
      for (let i = 0; i < 60; i++) { m.passo(0.1); if (est[est.length - 1] !== v.estado) est.push(v.estado); maxV = Math.max(maxV, z0 - v.z); if (i > 3 && i < 12) m.quadro(); if (i === 11) { o.quadril = v.g.position.y - v.y; } if (i === 45) { m.quadro(); o.empe = Math.abs(v.g.position.y - v.y); } }
      o.est = est.join('>'); o.andou = maxV; o.alerta = S.fatos.empurroes;
      const cr = D.povo.find(q => q.T.crianca); limpa(); if (cr) { m.poe(-100, 0.2, -146, 0, -0.6); m.passo(0.2); bota(cr, 0, -1.2); const a = U.acao(); o.crianca = a ? a.txt : 'nada'; }
      const ou = D.povo.filter(q => !q.T.crianca).slice(0, 2); limpa(); m.poe(-100, 0.2, -146, 0, -0.6); m.passo(0.2); bota(ou[0], 0, -1.3); bota(ou[1], 0, -2.2); U.empurra(ou[0]); let caiu = false; for (let i = 0; i < 15; i++) { m.passo(0.1); caiu = caiu || ou[1].estado === 'caido'; } o.domino = caiu;
      // de costas pra parede, de todos os lados: ninguém entra nela
      const q = D.FIS.caixas.find(c => c.tipo === 'predio' && c.x0 > -140 && c.z0 > -140 && c.y1 > 20); let dentro = 0;
      for (let k = 0; k < 4; k++) { limpa(); const z = (q.z0 + q.z1) / 2 + k - 2; m.poe(q.x0 - 1.7, 0.3, z, -Math.PI / 2, -0.6); m.passo(0.2); bota(v, 1.2, 0); U.empurra(v); for (let i = 0; i < 25; i++) { m.passo(0.1); if (v.x > q.x0 - 0.15) dentro++; } }
      o.parede = dentro;
      // óculos e boné: sentada, a pessoa fica ao alcance da mão
      o.alto = ['turista', 'biel'].map(tp => { limpa(); const w = D.povo.find(q => q.tp === tp); S.alerta = 0; S.p.preso = 0; m.poe(-100, 0.2, -146, 0, -0.6); m.passo(0.2); bota(w, 0, -1.4); U.poePessoa(w, C, 1); w.x = S.p.p.x; w.z = S.p.p.z - 1.4; const n0 = S.p.carga.length; m.quadro(); U.faz(); for (let i = 0; i < 60 && S.p.carga.length === n0; i++) { m.passo(1 / 30); S.p.yaw = Math.atan2(S.p.p.x - w.x, S.p.p.z - w.z); m.entrada({ fz: i > 12 ? 1 : 0 }); m.quadro(); } m.entrada({ fz: 0 }); return S.p.carga.length > n0; });
      return o;
    });
    conf(r.txt === 'Empurrar ' + r.nome, `perto de alguém, o botão é "${r.txt}"`); conf(r.est.startsWith('empurrado>caido>levanta>bravo>aponta'), `a pessoa cambaleia, cai, levanta e aponta (${r.est})`);
    conf(r.andou > 0.9 && r.andou < 4, `foi parar ${r.andou.toFixed(1)} m pra trás`); conf(r.quadril < -0.6 && r.empe < 0.1, `senta no chão e depois fica em pé (${r.quadril.toFixed(2)}, ${r.empe.toFixed(2)})`);
    conf(r.alerta === 1, 'conta o empurrão'); conf(r.crianca === 'nada', 'criança ele não empurra'); conf(r.domino, 'dominó: quem tava atrás cai junto'); conf(r.alto.every(Boolean), `óculos e boné, que ficam altos, dá pra pegar de quem caiu sentado (${r.alto})`); conf(!r.parede, 'empurrado na parede, ninguém entra nela');
  },
  async carro(p) {
    const r = await p.evaluate(() => {
      const m = __mao, D = m.dentro(), S = m.S, U = m.rua, o = {}, c = D.carros.find(q => q.eixo === 'h' && q.b - q.a > 400 && q.dir > 0 && q.cruz.length);
      m.poe(c.x, 0.3, c.z - 60, 0, -0.6); m.passo(0.2); c.vel = 0; const enc = () => { m.poe(c.x + c.fz * 1.7, 0.2, c.z - c.fx * 1.7, 0, -0.6); m.passo(0.05); };
      enc(); c.choque = 3; m.passo(0.3); enc(); o.txt = (U.acao() || {}).txt; U.faz(); o.dentro = S.carro === c && S.p.estado === 'volante'; o.alerta = S.alerta; S.alerta = 0; S.p.inv = 1e6;
      o.dono = D.povo.filter(v => v.ativo && v.estado === 'empurrado' && Math.hypot(v.x - c.x, v.z - c.z) < 4).length;
      const an = (e, t) => { m.entrada({ fz: 0, fx: 0, pulaSeg: false, ...e }); m.passo(t); };
      D.carros.forEach(q => { if (q !== c && q.eixo === 'h' && q.k === c.k) q.vmax = 0; });
      const x0 = c.x, z0 = c.z; an({ fz: 1 }, 1.2); o.andou = Math.hypot(c.x - x0, c.z - z0); o.vel = c.vel;
      const a0 = c.ang; an({ fz: 0.6, fx: -1 }, 0.4); o.esq = c.ang - a0; const a1 = c.ang; an({ fz: 0.6, fx: 1 }, 0.8); o.dir = c.ang - a1;
      an({ fz: -1 }, 3.5); o.re = c.vel; an({}, 3); o.parou = c.vel;
      an({ fz: 1 }, 0.8); an({ pulaSeg: true }, 1.6); o.mao = c.vel; o.sair = (U.acao() || {}).txt; U.faz(); m.passo(0.3); o.fora = !S.carro && S.p.estado === 'chao'; const M = D.CARRO.meia[c.mod], rx = S.p.p.x - c.x, rz = S.p.p.z - c.z;
      o.solta = Math.abs(rx * c.fz - rz * c.fx) > M[1] || Math.abs(rx * c.fx + rz * c.fz) > M[0] || S.p.p.y > 0.6; o.mao2 = c.mao; o.volta = (U.acao() || {}).txt; return o;
    });
    conf(r.txt === 'Roubar o carro' && r.dentro, `do lado do carro, "${r.txt}" e ele assume o volante`); conf(r.dono === 1, 'o motorista sai e cai sentado'); conf(r.alerta >= 2, 'a guarda vem atrás');
    conf(r.andou > 3 && r.vel > 5, `W acelera (${r.vel.toFixed(1)} m/s em 1,2 s)`); conf(r.esq > 0.1 && r.dir < -0.1, `A vira pra esquerda e D pra direita (${r.esq.toFixed(2)} e ${r.dir.toFixed(2)})`);
    conf(r.re < -3, 'S freia e dá ré'); conf(Math.abs(r.parou) < 0.3 && Math.abs(r.mao) < 0.5, 'soltou, para; o freio de mão também');
    conf(r.sair === 'Sair do carro' && r.fora && r.solta, `sai pela porta, do lado de fora ${JSON.stringify(r)}`); conf(r.mao2 === 'solto' && r.volta === 'Pegar o carro', 'o carro fica lá e dá pra pegar de novo');
  },
  // dirige feito doido pela cidade: nada entra em parede, nem carro em carro, e o trânsito continua
  async doido(p) {
    const r = await p.evaluate(() => {
      const m = __mao, D = m.dentro(), S = m.S, U = m.rua, o = { parede: 0, tronco: 0, carro: 0, gente: 0, olhadas: 0, carros: 0, ids: new Set() }; let sm = 7; const rnd = () => (sm = (sm * 16807) % 2147483647) / 2147483647;
      const pts = c => { const M = D.CARRO.meia[c.mod], a = []; for (const f of [-0.85, 0, 0.85]) for (const l of [-0.8, 0, 0.8]) a.push([c.x + c.fx * M[0] * f + c.fz * M[1] * l, c.z + c.fz * M[0] * f - c.fx * M[1] * l]); return a; };
      for (let g = 0; g < 8; g++) {
        const c = D.carros[(g * 23 + 5) % D.carros.length]; if (c.mao) continue; if (S.carro) U.sai(true); S.p.preso = 0; S.p.inv = 99; U.entra(c); o.carros++;
        for (let t = 0; t < 9; t += 0.25) {
          if (S.carro !== c) break; S.alerta = 0.5; m.entrada({ fz: rnd() < 0.85 ? 1 : -1, fx: rnd() < 0.45 ? 0 : rnd() * 2 - 1, pulaSeg: rnd() < 0.08 }); m.passo(0.25); o.olhadas++;
          if (S.carro !== c) break;
          for (const [x, z] of pts(c)) D.FIS.perto(x, z, 0.1, (b, k) => { if (k === 'b') { if (b.tipo !== 'borda' && b.y1 > c.y + 0.6 && b.y0 < c.y + 1.2 && x > b.x0 + 0.12 && x < b.x1 - 0.12 && z > b.z0 + 0.12 && z < b.z1 - 0.12) o.parede++; } else if (b.h > 0.8 && Math.hypot(x - b.x, z - b.z) < b.r - 0.08) o.tronco++; });
          for (const q of D.carros) if (q !== c && Math.abs(q.x - c.x) + Math.abs(q.z - c.z) < 9) { const M = D.CARRO.meia[q.mod]; for (const [x, z] of pts(c)) if (Math.abs((x - q.x) * q.fx + (z - q.z) * q.fz) < M[0] - 0.2 && Math.abs((x - q.x) * q.fz - (z - q.z) * q.fx) < M[1] - 0.2) { o.carro++; break; } }
          for (const v of D.povo) if (v.ativo) { const M = D.CARRO.meia[c.mod], rx = v.x - c.x, rz = v.z - c.z; if (Math.abs(rx * c.fx + rz * c.fz) < M[0] - 0.1 && Math.abs(rx * c.fz - rz * c.fx) < M[1] - 0.1) o.gente++; }
          if (!isFinite(c.x + c.z + c.ang)) o.nan = 1;
        }
      }
      if (S.carro) U.sai(true); m.entrada({ fz: 0, fx: 0, pulaSeg: false }); o.soltos = U.SOLTOS.length; m.poe(407, 0.3, 378, 0, -0.6); for (let i = 0; i < 24; i++) { m.passo(0.5); if (i % 6 === 0) m.camSo(0.1); }
      o.sobrou = U.SOLTOS.length; const at = D.carros.filter(c => !c.mao); let km = 0; const a = at.map(c => [c.x, c.z]); m.passo(3); at.forEach((c, i) => { km += Math.hypot(c.x - a[i][0], c.z - a[i][1]); }); o.transito = km / at.length / 3; return o;
    });
    conf(r.carros >= 6 && !r.nan, `dirigiu ${r.carros} carros, ${r.olhadas} olhadas`); conf(!r.parede && !r.tronco, `o carro não entra em parede nem em tronco (${r.parede}, ${r.tronco})`); conf(r.carro <= 2, `carro não entra em carro (${r.carro})`); conf(r.gente <= 2, `nem em gente (${r.gente})`);
    conf(r.sobrou < r.soltos, `os largados voltam pro trânsito longe da vista (${r.soltos} → ${r.sobrou})`); conf(r.transito > 4, `e o trânsito segue andando (${r.transito.toFixed(1)} m/s)`);
  },
  async resto(p) {
    const r = await p.evaluate(() => {
      const m = __mao, D = m.dentro(), S = m.S, U = m.rua, o = {}; const livre = () => D.carros.find(q => !q.mao);
      // o carro largado no meio da faixa: quem vem atrás para, não atravessa
      const a = D.carros.find(q => q.eixo === 'h' && q.cruz.length), tr = a.rua.filter(q => q.dir === a.dir && (a.s - q.s) * a.dir > 0).sort((x, y) => (y.s - x.s) * a.dir)[0]; m.poe(a.x, 3, a.z, 0, -0.6); U.entra(a); m.passo(0.1); U.sai(true); m.poe(a.x, 0.2, a.z - 12, 0, -0.6);
      let mn = 99; for (let i = 0; i < 60 && a.mao; i++) { S.p.inv = 9; m.passo(0.3); a.tSolto = 0; if (tr) mn = Math.min(mn, Math.hypot(tr.x - a.x, tr.z - a.z)); } o.fila = mn; o.freou = tr ? tr.vel : -1;
      // o lago
      const b = livre(); let lx = 0, lz = 0; for (let x = -100; x < 260 && !lx; x += 6) for (let z = 180; z < 270; z += 6) if (D.naAgua(x, z) && D.naAgua(x + 6, z) && D.naAgua(x - 6, z)) { lx = x; lz = z; break; }
      m.poe(b.x, 3, b.z, 0, -0.6); U.entra(b); b.x = lx; b.z = lz; m.passo(0.1); o.lago = !S.carro && !D.naAgua(S.p.p.x, S.p.p.z) && b.afunda > 0; m.passo(5); o.sumiu = b.afunda === 0 || !b.mao || b.y < -2;
      // a rede da guarda tira ele do carro
      const c = livre(); m.poe(c.x, 3, c.z, 0, -0.6); m.passo(0.05); U.entra(c); S.p.inv = 0; S.alerta = 5; S.guardaCd = 0; let ch = 0; for (let i = 0; i < 80 && S.carro; i++) { m.passo(0.25); S.alerta = 5; ch = Math.max(ch, D.guardas.length); } o.guardas = ch; o.rede = !S.carro && S.p.preso > 0;
      // o cipó dirigindo solta do carro
      m.passo(5); S.alerta = 0; o.fatos = { ...S.fatos };
      return o;
    });
    conf(r.fila > 4.2, `o trânsito para atrás do carro largado (o mais perto que chegou: ${r.fila.toFixed(1)} m)`); conf(r.lago && r.sumiu, 'caiu no Igapó: o macaco sai, o carro afunda'); conf(r.guardas > 0 && r.rede, `a guarda chega e a rede tira ele do volante (${r.guardas})`);
    // o dia acaba com ele no volante
    const f = await p.evaluate(() => { const m = __mao, D = m.dentro(), c = D.carros.find(q => !q.mao); m.S.p.preso = 0; m.rua.entra(c); m.passo(0.3); m.fim(); document.getElementById('b-denovo').click(); return { s: m.rua.SOLTOS.length, mao: D.carros.filter(q => q.mao).length, c: !!m.S.carro }; });
    conf(!f.s && !f.mao && !f.c, 'dia novo: todo carro de volta com o dono');
  },
  // de verdade: a tecla E e o botão amarelo
  async tecla(p) {
    await p.evaluate(() => { const m = __mao, D = m.dentro(), c = D.carros.find(q => q.eixo === 'h'); window.__c = c; c.choque = 99; m.passo(1); m.poe(c.x + c.fz * 1.7, 0.2, c.z - c.fx * 1.7, 0, -0.6); D.povo.forEach(v => { v.ativo = false; }); m.S.spawnCd = 99; });
    await p.waitForFunction(() => /Roubar/.test(document.getElementById('dica').textContent), null, { timeout: 15000 }).catch(() => {}); conf(await p.evaluate(() => /ERoubar o carro/.test(document.getElementById('dica').textContent)), 'no computador a dica é "E Roubar o carro"');
    await p.keyboard.press('e'); await p.waitForFunction(() => __mao.S.carro, null, { timeout: 8000 }).catch(() => {}); await p.keyboard.down('w'); await p.waitForFunction(() => __mao.S.carro && __mao.S.carro.vel > 3, null, { timeout: 20000 }).catch(() => {}); const v = await p.evaluate(() => __mao.S.carro ? __mao.S.carro.vel : -1); await p.keyboard.up('w');
    conf(v > 3, `E rouba e o W dirige (${v.toFixed(1)} m/s)`); await p.keyboard.press('e'); await p.waitForFunction(() => !__mao.S.carro, null, { timeout: 8000 }).catch(() => {}); conf(await p.evaluate(() => !__mao.S.carro), 'E de novo sai');
  },
  async dedo(p) {
    await p.evaluate(() => { const m = __mao, D = m.dentro(), c = D.carros.find(q => q.eixo === 'h'); c.choque = 99; m.passo(1); m.poe(c.x + c.fz * 1.7, 0.2, c.z - c.fx * 1.7, 0, -0.6); D.povo.forEach(v => { v.ativo = false; }); m.S.spawnCd = 99; });
    await p.waitForFunction(() => /Roubar/.test(document.getElementById('t-acao').textContent) && !document.getElementById('t-acao').hidden, null, { timeout: 15000 }).catch(() => {});
    await p.locator('#t-acao').tap({ timeout: 20000 }); await p.waitForFunction(() => __mao.S.carro, null, { timeout: 8000 }).catch(() => {});
    const r = await p.evaluate(() => ({ c: !!__mao.S.carro, freio: document.querySelector('#t-pula span').textContent })); conf(r.c && r.freio === 'freio', 'no celular o botão amarelo rouba o carro e o pular vira freio');
    await p.waitForTimeout(600); await p.locator('#t-acao').tap({ timeout: 20000 }); await p.waitForFunction(() => !__mao.S.carro, null, { timeout: 8000 }).catch(() => {}); conf(await p.evaluate(() => !__mao.S.carro && document.querySelector('#t-pula span').textContent === 'pular'), 'e sai pelo mesmo botão');
  },
};
async function roda(n) {
  const { b, p, erros } = await abre({ vp: { width: 640, height: 360 }, toque: n === 'dedo' });
  try {
    await p.evaluate(() => { __mao.aj('qual', 'leve'); __mao.fixa(0); document.getElementById('b-jogar').click(); }); await p.waitForFunction(() => !__mao.S.demo, null, { timeout: 90000 });
    await CASOS[n](p, n); const e = erros.filter(x => !/ERR_FAILED/.test(x)); conf(!e.length, `[${n}] sem erro de JavaScript ${e[0] || ''}`);
  } catch (e) { conf(false, `[${n}] ${String(e.message).split('\n').slice(0, 3).join(' ')}`); }
  await b.close();
}
(async () => { const q = process.argv.slice(2).filter(k => CASOS[k]); await Promise.all((q.length ? q : Object.keys(CASOS)).map(roda)); console.log(`${ok} ok, ${ruim} falharam`); process.exit(ruim ? 1 : 0); })();
