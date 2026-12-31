// Quem atravessa quem: mede, na cidade montada e com ela andando, tudo que entra por dentro de outra coisa.
// Uso: NODE_PATH=... node teste-dentro.cjs [so-conta]
const { abre } = require('./abre.cjs');
(async () => {
  const { b, p, erros } = await abre({ vp: { width: 640, height: 360 } });
  await p.evaluate(() => document.getElementById('b-jogar').click()); await p.waitForFunction(() => !window.__mao.S.demo, null, { timeout: 90000 });
  await p.evaluate(() => { const m = window.__mao; m.aj('qual', 'leve'); m.fixa(0); });
  const fixo = await p.evaluate(() => {
    const D = window.__mao.dentro(), { FIS } = D, o = {}, ex = {};
    const cx = FIS.caixas.filter(c => c.tipo !== 'borda');
    const naCaixa = (x, y, z, r) => { let a = null; FIS.perto(x, z, r + 0.1, (c, t) => { if (!a && t === 'b' && c.tipo !== 'borda' && y > c.y0 + 0.02 && y < c.y1 - 0.05 && x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) a = c; }); return a; };
    const poe = (k, v) => { o[k] = (o[k] || 0) + 1; (ex[k] = ex[k] || []).length < 5 && ex[k].push(v); };
    // a copa e o tronco de cada árvore contra parede e contra outro tronco
    const arv = FIS.cils.filter(c => c.tipo === 'arvore'); o.arvores = arv.length;
    const inst = []; D.cena.traverse(m => { if (m.isInstancedMesh && m.geometry.userData.copa) inst.push(m); });
    const e = m => m.elements || m, P = [];
    for (const m of inst) { const a = m.instanceMatrix.array, g = m.geometry, q = g.attributes.position; for (let i = 0; i < m.count; i++) { let n = 0, tot = 0; const M = a.subarray(i * 16, i * 16 + 16); for (let v = 0; v < q.count; v += 4) { const x = (q.getX(v) + q.getX(v + 2)) / 2, y = (q.getY(v) + q.getY(v + 2)) / 2, z = (q.getZ(v) + q.getZ(v + 2)) / 2; const X = M[0] * x + M[4] * y + M[8] * z + M[12], Y = M[1] * x + M[5] * y + M[9] * z + M[13], Z = M[2] * x + M[6] * y + M[10] * z + M[14]; tot++; if (naCaixa(X, Y, Z, 0)) n++; } if (n > 0 && tot > 150) { poe('copa na parede', [M[12] | 0, M[14] | 0, n + '/' + tot]); } } }
    for (const t of arv) { if (naCaixa(t.x, 1.2, t.z, t.r * 0.5)) poe('tronco na parede', [t.x | 0, t.z | 0]); FIS.perto(t.x, t.z, 3, (c, k) => { if (k === 'c' && c !== t && c.x + c.z * 1e-3 > t.x + t.z * 1e-3 && Math.hypot(c.x - t.x, c.z - t.z) < c.r + t.r + 0.25) poe('tronco em tronco ou poste', [t.x | 0, t.z | 0, c.tipo]); }); }
    // os caminhos do povo passando por dentro de parede, tronco ou poste
    for (const c of D.CAMINHOS) { const n = c.pts.length; for (let i = 0; i < (c.loop ? n : n - 1); i++) { const a = c.pts[i], d = c.pts[(i + 1) % n], L = a.distanceTo(d); for (let s = 0; s < L; s += 0.4) { const x = a.x + (d.x - a.x) * s / L, z = a.z + (d.z - a.z) * s / L, bx = naCaixa(x, 1, z, 0.2); if (bx) poe('caminho na parede (' + c.zona + ')', [x | 0, z | 0, bx.tipo]); if (D.naAgua(x, z)) poe('caminho na água (' + c.zona + ')', [x | 0, z | 0]); FIS.perto(x, z, 1, (k, t) => { if (t === 'c' && Math.hypot(k.x - x, k.z - z) < k.r + 0.2) poe('caminho no tronco (' + c.zona + ')', [x | 0, z | 0]); }); } } }
    for (const q of D.bandoM) { const bx = naCaixa(q.x, q.y + 0.4, q.z, 0.1); if (bx) poe('macaco do bando na parede', [q.nome, bx.tipo]); FIS.perto(q.x, q.z, 1.5, (k, t) => { if (t === 'c' && Math.hypot(k.x - q.x, k.z - q.z) < k.r + 0.3 && q.y < k.h) poe('macaco do bando no tronco', [q.nome]); }); }
    // o que se vê e não tem colisão: triângulo na altura do macaco e do povo longe de qualquer caixa ou cilindro
    const cel = new Map(); D.cena.updateMatrixWorld(true);
    D.cena.traverse(m => { if (!m.isMesh || m.isInstancedMesh || !m.visible || !m.geometry.attributes.position) return; let q = m, fora = false; while (q) { if (D.bandoM.some(b => b.m === q) || D.povo.some(v => v.g === q) || q === D.camera || q === D.mac3 || q.isSkinnedMesh) fora = true; q = q.parent; } if (fora) return;
      const g = m.geometry, pos = g.attributes.position, I = g.index, n = I ? I.count : pos.count, M = m.matrixWorld, v = m.position.clone(); if (n > 400000) return;
      for (let i = 0; i < n; i += 3) { let x = 0, y = 0, z = 0, y0 = 1e9, y1 = -1e9; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, I ? I.getX(i + k) : i + k).applyMatrix4(M); x += v.x / 3; z += v.z / 3; y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
        const c0 = D.baseChao(x, z); if (y1 < c0 + 0.45 || y0 > c0 + 1.3 || Math.abs(x) > 515 || Math.abs(z) > 515) continue;
        let perto = false; FIS.perto(x, z, 0.5, (k, t) => { if (perto) return; if (t === 'b') { if (x > k.x0 - 0.4 && x < k.x1 + 0.4 && z > k.z0 - 0.4 && z < k.z1 + 0.4 && k.y1 > c0 + 0.3) perto = true; } else if (Math.hypot(k.x - x, k.z - z) < k.r + 0.5) perto = true; });
        if (!perto && !D.naAgua(x, z)) { const kk = Math.round(x / 6) * 6 + ',' + Math.round(z / 6) * 6; cel.set(kk, (cel.get(kk) || 0) + 1); } } });
    o['lugares com coisa sem colisão'] = cel.size; ex['lugares com coisa sem colisão'] = [...cel].sort((a, b) => b[1] - a[1]).slice(0, 14).map(q => q.join(':'));
    // caixas de prédio e casa que se cruzam
    const gr = cx.filter(c => c.y1 - c.y0 > 2.5 && ['predio', 'casa'].includes(c.tipo)); for (let i = 0; i < gr.length; i++) for (let j = i + 1; j < gr.length; j++) { const A = gr[i], B = gr[j], dx = Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0), dz = Math.min(A.z1, B.z1) - Math.max(A.z0, B.z0), dy = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0); if (dx > 0.3 && dz > 0.3 && dy > 0.5) poe('casa dentro de casa', [A.x0 | 0, A.z0 | 0, dx.toFixed(1), dz.toFixed(1)]); }
    return { o, ex };
  });
  console.log(JSON.stringify(fixo, null, 1).replace(/\n\s{3,}/g, ' '));
  // com a cidade andando: 40 s de povo, carro e guarda em cinco lugares, olhando a cada 0,1 s
  const vivo = await p.evaluate(() => {
    const m = window.__mao, S = m.S, D = m.dentro(), { FIS } = D, o = { olhadas: 0 }, soma = (k) => { o[k] = (o[k] || 0) + 1; };
    const MC = D.CARRO.meia, casos = []; const pontos = c => { const a = c.ang !== undefined ? c.ang : c.eixo === 'h' ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI), f = [Math.sin(a), Math.cos(a)], [L, W] = MC[c.mod]; return { x: c.x, z: c.z, f, L, W }; };
    const bate = (A, B) => { const d = [B.x - A.x, B.z - A.z]; for (const e of [A.f, [-A.f[1], A.f[0]], B.f, [-B.f[1], B.f[0]]]) { const pr = q => Math.abs(q.f[0] * e[0] + q.f[1] * e[1]) * q.L + Math.abs(-q.f[1] * e[0] + q.f[0] * e[1]) * q.W; if (Math.abs(d[0] * e[0] + d[1] * e[1]) >= pr(A) + pr(B)) return false; } return true; };
    let pulo = 0, kmC = 0, kmP = 0, nP = 0; const par = new Map(); let maiorPar = 0;
    for (const L of [[-100, -144], [0, -60], [395, 380], [36, 180], [150, -160]]) {
      m.poe(L[0], 0.3, L[1], 0, -0.6); m.passo(4); S.p.inv = 1e9; const ant = new Map();
      for (let i = 0; i < 80; i++) {
        S.p.inv = 1e9; if (i % 3 === 0) m.alerta(3.5); m.poe(L[0], 0.3, L[1]); m.passo(0.1); o.olhadas++;
        const pv = D.povo.filter(v => v.ativo).map(v => ({ x: v.x, z: v.z, y: v.y, q: 'povo' })).concat(D.guardas.map(g => ({ x: g.p.x, z: g.p.z, y: g.p.y, q: 'guarda' })));
        for (let a = 0; a < pv.length; a++) { const v = pv[a];
          FIS.perto(v.x, v.z, 0.6, (c, t) => { if (t === 'c') { if (Math.hypot(c.x - v.x, c.z - v.z) < c.r + 0.12) soma(v.q + ' no tronco ou poste'); } else if (c.tipo !== 'borda' && c.y1 > v.y + 0.6 && c.y0 < v.y + 1.4 && v.x > c.x0 - 0.1 && v.x < c.x1 + 0.1 && v.z > c.z0 - 0.1 && v.z < c.z1 + 0.1) soma(v.q + ' na parede'); });
          for (let k = a + 1; k < pv.length; k++) if (Math.hypot(pv[k].x - v.x, pv[k].z - v.z) < 0.34) soma('gente em gente'); }
        D.povo.forEach((v, n) => { if (!v.ativo) return; const w = ant.get('p' + n); if (w) { const q = Math.hypot(w[0] - v.x, w[1] - v.z); if (q < 1) { kmP += q; nP++; } } ant.set('p' + n, [v.x, v.z]); });
        const cs = D.carros.map(pontos);
        for (let a = 0; a < cs.length; a++) { for (let k = a + 1; k < cs.length; k++) if (Math.hypot(cs[a].x - cs[k].x, cs[a].z - cs[k].z) < 6 && bate(cs[a], cs[k])) soma('carro em carro'); for (const v of pv) if (Math.hypot(v.x - cs[a].x, v.z - cs[a].z) < 4 && bate(cs[a], { x: v.x, z: v.z, f: [0, 1], L: 0.18, W: 0.18 })) { soma('carro em gente'); const C = D.carros[a], rx = v.x - C.x, rz = v.z - C.z; if (casos.length < 8) casos.push([v.q, 'frente ' + (rx * C.fx + rz * C.fz).toFixed(2), 'lado ' + (rx * C.fz - rz * C.fx).toFixed(2), 'vel ' + C.vel.toFixed(1), 'giro ' + C.giro.toFixed(2), MC[C.mod].map(q => q.toFixed(2)).join('x')].join(' ')); } const w = ant.get(a); if (w) { const q = Math.hypot(w[0] - cs[a].x, w[1] - cs[a].z); kmC += q; const t = q < 0.02 ? (par.get(a) || 0) + 0.1 : 0; par.set(a, t); maiorPar = Math.max(maiorPar, t); } if (w && Math.hypot(w[0] - cs[a].x, w[1] - cs[a].z) > 2.2) pulo++; ant.set(a, [cs[a].x, cs[a].z]); }
      }
    }
    o['carro que pula de faixa'] = pulo; o['velocidade média dos carros (m/s)'] = +(kmC / (400 * D.carros.length * 0.1)).toFixed(1); o['velocidade média do povo (m/s)'] = +(kmP / (nP * 0.1)).toFixed(2); o['carro parado mais tempo (s, de 8 por lugar)'] = +maiorPar.toFixed(1); o.carros = D.carros.length; if (casos.length) o.casos = casos; return o;
  });
  console.log('andando', JSON.stringify(vivo));
  // a câmera de cima e a de trás, girando em volta do macaco encostado nas coisas
  const cam = await p.evaluate(() => {
    const m = window.__mao, D = m.dentro(), { FIS } = D, o = {};
    for (const c of [3, 2]) { m.cam(c); let n = 0, tot = 0, pr = 0; for (const L of [[-190, -150], ...D.FIS.caixas.filter(b => b.tipo === 'predio' && b.y1 > 20 && b.x0 > -140 && b.x1 < 140 && b.z0 > -290 && b.z1 < -70).slice(0, 4).map(b => [b.x0 - 0.35, (b.z0 + b.z1) / 2]), [-120, -138.5], [-60, -150], [-290, 300], [60, -100], [150, -150], [395, 385], [-30, -80]]) for (let k = 0; k < 12; k++) { m.poe(L[0], 0.3, L[1], k * 0.5236, c === 3 ? -0.6 : -0.2); m.passo(0.05); for (let q = 0; q < 3; q++) m.camSo(0.2); tot++; const C = D.camera.position; let d = false; FIS.perto(C.x, C.z, 0.4, (b, t) => { if (t === 'b' && b.tipo !== 'borda' && C.x > b.x0 - 0.1 && C.x < b.x1 + 0.1 && C.z > b.z0 - 0.1 && C.z < b.z1 + 0.1 && C.y > b.y0 && C.y < b.y1) d = true; }); if (d) n++; const Q = m.S.p.p, v = C.clone().set(Q.x, Q.y + 0.4, Q.z), dd = C.distanceTo(v); v.project(D.camera); if (dd < 1.3 || Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.85 || v.z > 1) pr++; } o['câmera ' + c] = `${n} de ${tot} dentro de parede, ${pr} sem ver o macaco`; }
    m.cam(3); return o;
  });
  // três minutos de trânsito: nenhum cruzamento trava (antes, a vez dada pro carro de trás travava a esquina pra sempre)
  const fila = await p.evaluate(() => {
    const m = window.__mao, D = m.dentro(), S = m.S, par = new Map(); m.poe(-288, 40, 72, 0, -0.6); let ant = D.carros.map(c => [c.x, c.z]), pior = 0;
    for (let i = 0; i < 720; i++) { S.p.p.set(-288, 40, 72); S.p.v.set(0, 0, 0); m.passo(0.25); D.carros.forEach((c, k) => { const q = Math.hypot(c.x - ant[k][0], c.z - ant[k][1]); ant[k] = [c.x, c.z]; const t = q < 0.05 ? (par.get(k) || 0) + 0.25 : 0; par.set(k, t); pior = Math.max(pior, t); }); }
    return { pior, presos: [...par.values()].filter(t => t > 15).length };
  });
  // o corpo do macaco contra o piso: sentado, andando e correndo (no Calçadão, sem parede na frente)
  const corpo = await p.evaluate(() => {
    const m = window.__mao, D = m.dentro(), M = D.mac3, o = {}; m.cam(3); m.alerta(0);
    const baixo = () => { M.updateMatrixWorld(true); let r = 9; const v = M.position.clone(); M.traverse(q => { if (!q.isMesh || !q.geometry.attributes.position) return; const P = q.geometry.attributes.position; for (let i = 0; i < P.count; i += 2) { v.fromBufferAttribute(P, i).applyMatrix4(q.matrixWorld); r = Math.min(r, v.y - m.S.p.p.y); } }); return r; };
    m.poe(-150, 0.3, -146, -Math.PI / 2, -0.6); m.passo(0.6); for (let i = 0; i < 30; i++) m.quadro(); o.sentado = baixo();
    for (const c of [false, true]) { m.entrada({ fz: 1, corre: c }); let r = 9, n = 0; for (let i = 0; i < 24; i++) { m.passo(1 / 30); m.quadro(); if (m.S.p.estado === 'chao' && i > 6) { r = Math.min(r, baixo()); n++; } } o[c ? 'correndo' : 'andando'] = r; o[c ? 'quadros correndo' : 'quadros andando'] = n; }
    m.entrada({ fz: 0, corre: false }); for (const k in o) o[k] = +o[k].toFixed(2); return o;
  });
  console.log('corpo do macaco acima do piso (m)', JSON.stringify(corpo)); console.log(JSON.stringify(cam)); console.log('erros', erros.filter(e => !/ERR_FAILED/.test(e)).slice(0, 3));
  await b.close();
  if (process.argv.includes('so-conta')) return;
  // o resumo: o que pode sobrar é o que não se vê (um cartão de flor encostado na parede, uma quina de concreto)
  let ruim = 0; const conf = (c, t) => { console.log((c ? 'ok ' : 'FALHOU ') + t); if (!c) ruim++; };
  const F = k => Object.entries(fixo.o).filter(([n]) => n.startsWith(k)).reduce((s, [, v]) => s + v, 0);
  conf(F('copa na parede') <= 4, `copa de árvore fora da parede (${F('copa na parede')})`); conf(!F('tronco'), 'tronco fora de parede, poste e outro tronco'); conf(!F('casa dentro'), 'nenhuma construção dentro da outra');
  conf(!F('caminho na') && F('caminho no tronco') <= 3, 'os caminhos do povo livres'); conf(F('lugares com coisa sem') <= 10, `tudo que se vê na altura do macaco bate (${F('lugares com coisa sem')} quinas soltas)`);
  for (const [k, n] of [['carro em carro', 0], ['carro em gente', 2], ['gente em gente', 4], ['povo na parede', 0], ['povo no tronco ou poste', 0], ['guarda na parede', 0], ['guarda no tronco ou poste', 0], ['carro que pula de faixa', 0]]) conf((vivo[k] || 0) <= n, `${k}: ${vivo[k] || 0} em ${vivo.olhadas} olhadas`);
  conf(vivo['velocidade média dos carros (m/s)'] > 4 && vivo['carro parado mais tempo (s, de 8 por lugar)'] < 20, `o trânsito anda (${vivo['velocidade média dos carros (m/s)']} m/s)`); conf(vivo['velocidade média do povo (m/s)'] > 0.6, `o povo anda (${vivo['velocidade média do povo (m/s)']} m/s)`);
  conf(!fila.presos && fila.pior < 30, `três minutos sem esquina travada (a maior espera: ${fila.pior.toFixed(0)} s)`);
  for (const k in cam) conf(cam[k].startsWith('0 de') && / 0 sem ver/.test(cam[k]), `${k}: ${cam[k]}`);
  conf(corpo.sentado > -0.02 && corpo.andando > -0.05 && corpo.correndo > -0.06, 'mão, pé e rabo do macaco em cima do piso');
  conf(!erros.filter(e => !/ERR_FAILED/.test(e)).length, 'sem erro de JavaScript');
  console.log(ruim ? ruim + ' falharam' : 'tudo ok, 0 falharam'); process.exit(ruim ? 1 : 0);
})();
