// ===== o jogo: a física do cipó, o povo, o Seu Juca, a tarde que cai e a ficha de procurado =====
// A física é 2D (x anda na trilha, y é a altura) num passo fixo de 1/120 s: o 3D é a roupa. Metro de verdade:
// gravidade de jogo (24 m/s², mais seca que a da Terra, que deixa o macaco boiando), cipó de até 6,4 m.
const GRAV = 24, ALC = 6.2, LMIN = 1.2, LMAX = 6.4, PUMP = 2.6, BOOST = 2.3, VMAX = 20, RAIO = 0.36, RUN = 4.4;
const PASSO = 1 / 120, DURA = 150, PESO_MAX = 8, Z_POVO = -0.45, Z_JUCA = -0.15;
const BANCOS = [34, 82, 121, 178, 214, 253];
const ENCOMENDAS = ['oculos', 'banana', 'chave', 'bone', 'sorvete', 'marmita', 'coxinha'];
const RANK = [[0, 'Filhote curioso'], [150, 'Trombadinha do lago'], [800, 'Mão Leve'], [2500, 'Terror do Arthur Thomas'], [5500, 'O prego mais procurado de Londrina']];
const FALA_JUCA = { ve: ['Pode parar aí, ô bicho!', 'Esse de novo?', 'Aqui não, macaco!', 'Desce daí!'], pega: ['Peguei!', 'Isso aqui volta pro dono.', 'Agora você vai ver.'], fecha: ['Fechou! Todo mundo pra fora!'] };
const FALA_PREGO = { pede: k => `Hoje eu quero ${ITENS[k].pede}. Capricha.`, chega: ['Isso, moleque!', 'Bom trabalho.', 'Põe aí no canto.', 'O bando agradece.'], feito: 'Era isso que eu queria!' };

let renderer, cena, camera, ceu, pos, mundo, T, sol, lua, hemi;
let mac3, mac3Ficha, juca3, alvo3, cipo3, petal, poei, vaga, est, bando = [], pastelMesh = [];
let S = null, modo = 'carrega', demo = true, acc = 0, ult = 0, quadroN = 0, pr = 1, mediaDt = 1 / 60, ultAjuste = 0, reduz = false;
const camAlvo = new THREE.Vector3(), camOlha = new THREE.Vector3();
let treme = 0;

// ---------- a tarde de hoje: o mesmo sorteio pra todo mundo no mesmo dia ----------
function tardeDe(dia) {
  const seed = hashS(`maoleve:${dia.y}-${dd(dia.m)}-${dd(dia.d)}`), r = rng(seed);
  const enc = ENCOMENDAS[(r() * ENCOMENDAS.length) | 0];
  const nomes = Object.keys(TIPOS).filter(k => TIPOS[k].peso > 0);
  const tot = nomes.reduce((s, k) => s + TIPOS[k].peso, 0);
  const sched = [];
  let t = 1.5;
  while (t < DURA - 8) {
    let x = r() * tot, tp = nomes[0];
    for (const k of nomes) { x -= TIPOS[k].peso; if (x <= 0) { tp = k; break; } }
    sched.push({ t, tp, lado: r() < 0.5 ? 1 : -1 });
    t += 2.6 + r() * 3.4;
  }
  // a dentadura do Seu Bené aparece uma vez por tarde, e o que o Dom Prego pediu, pelo menos três
  sched.push({ t: 55 + r() * 40, tp: 'bene', lado: r() < 0.5 ? 1 : -1 });
  const donos = nomes.filter(k => TIPOS[k].item === enc);
  for (let i = 0; i < 3; i++) sched.push({ t: 10 + i * 40 + r() * 20, tp: donos[(r() * donos.length) | 0], lado: r() < 0.5 ? 1 : -1 });
  sched.sort((a, b) => a.t - b.t);
  return { seed, enc, sched };
}

function novaPartida(eDemo) {
  // limpa o que ficou da partida anterior
  if (S) { S.vis.forEach(v => cena.remove(v.g)); S.redes.forEach(n => cena.remove(n.g)); S.m.carga.forEach(c => c.mesh.parent && c.mesh.parent.remove(c.mesh)); }
  const dia = hojeBR(), tarde = tardeDe(dia);
  const sentaEm = mundo.anc.filter(a => Math.abs(a.x - M.oco.x) < 5).sort((a, b) => b.y - a.y)[0];
  const tempoReal = S ? S.tempoReal || 0 : 0;
  baloes.splice(0).forEach(b => b.el.remove()); flutuantes.splice(0).forEach(f => f.el.remove());
  S = {
    tempoReal, demo: eDemo, dia, ...tarde, t: 0, fim: false, fimT: 0, si: 0, alerta: 0, ultimoX: 160, input: false, botDir: 1,
    m: { x: sentaEm.x, y: sentaEm.y - 0.4, vx: 0, vy: 0, dir: 1, anc: null, L: 3, estado: 'sentado', chao: false, carga: [], peso: 0, inv: 0, preso: 0, seq: 0, maxSeq: 0, sorri: 0, giro: 0, tombo: 0, molhado: 0, vt: 0, pulou: 0, soltouT: 0, avisoPeso: 0 },
    oco: [], total: 0, perdido: 0, vis: [], redes: [], roubos: {}, fatos: { presos: 0, tchibuns: 0, tombos: 0, selfie: false, enc: false },
    g: { x: 172, dir: 1, estado: 'ronda', wp: 200, cd: 1.5, mira: 0, falaCd: 0, pegou: 0, fase: 0 },
    pasteis: pastelMesh.map(p => ({ mesh: p, vivo: true, volta: 0 })),
    sino: false, depositando: [],
  };
  S.pasteis.forEach(p => { p.mesh.visible = true; });
  if (eDemo) { S.t = 0; S.m.estado = 'voando'; S.m.x = 60; S.m.y = 6; S.m.vx = 7; }
  // a turma do começo: umas pessoas já andando na trilha
  for (let i = 0; i < 5; i++) entraPessoa(S.sched[(i * 7) % S.sched.length].tp, 1, 30 + i * 50 + (i * 13) % 20);
  S.g.x = 172;
}

// ---------- o povo ----------
function entraPessoa(tp, lado, x) {
  if (S.vis.length >= 9) return;
  const g = fazPessoa(tp), Tp = TIPOS[tp];
  const r = rng(hashS(tp + S.vis.length + ':' + S.t));
  const v = { tp, T: Tp, g, x: x !== undefined ? x : (lado > 0 ? M.x0 + 0.5 : M.x1 - 1), dir: lado, vel: Tp.vel * (0.9 + r() * 0.2), estado: 'anda', tEst: 0, temItem: !!Tp.item, item: Tp.item, esperto: 0, fase: r() * 6, sentou: false, querSentar: r() < 0.4, ix: 0, iy: -9, iz: 0, voz: Tp.crianca ? 340 : Tp.alt > 1.7 ? 120 : 210 + r() * 40 };
  g.position.set(v.x, 0, Z_POVO);
  cena.add(g);
  S.vis.push(v);
  return v;
}
const vw = new THREE.Vector3();
function passoPovo(dt) {
  const m = S.m;
  for (let i = S.vis.length - 1; i >= 0; i--) {
    const v = S.vis[i];
    v.tEst -= dt; if (v.esperto > 0) v.esperto -= dt;
    if (v.estado === 'anda' || v.estado === 'foge') {
      const vel = v.estado === 'foge' ? 2.3 : v.vel;
      v.x += v.dir * vel * dt; v.fase += dt * vel * 5.2;
      if (v.estado === 'anda' && v.querSentar && !v.sentou) {
        const b = BANCOS.find(bx => Math.abs(bx - v.x) < 0.15);
        if (b) { v.estado = 'senta'; v.tEst = 4 + (v.fase % 1) * 5; v.sentou = true; v.x = b + (v.fase % 1 - 0.5) * 0.9; }
      }
    } else if (v.estado === 'senta') { if (v.tEst <= 0) v.estado = 'anda'; }
    else if (v.estado === 'bravo') { if (v.tEst <= 0) { v.estado = 'aponta'; v.tEst = 2; } }
    else if (v.estado === 'aponta') {
      S.alerta = Math.min(5, S.alerta + 0.22 * dt); S.ultimoX = m.x;
      if (v.tEst <= 0) { v.estado = 'foge'; v.dir = v.x < 150 ? -1 : 1; }
    } else if (v.estado === 'chora') { if (v.tEst <= 0) { v.estado = 'foge'; v.dir = v.x < 150 ? -1 : 1; } }
    if (v.x < M.x0 - 0.5 || v.x > M.x1 + 0.5) { cena.remove(v.g); S.vis.splice(i, 1); }
  }
  // quem chega da ponta da trilha, pela agenda da tarde
  const t = S.demo ? (S.tDemo || 0) : S.t;
  while (S.si < S.sched.length && S.sched[S.si].t <= t) { const e = S.sched[S.si++]; entraPessoa(e.tp, e.lado); }
  if (S.demo && S.si >= S.sched.length) { S.si = 0; S.tDemo = 0; }
}
function posePovo(t) {
  for (const v of S.vis) {
    const g = v.g;
    g.position.x = v.x;
    g.position.z = v.estado === 'senta' ? -1.85 : Z_POVO;
    const olhaMacaco = v.estado === 'bravo' || v.estado === 'aponta';
    const alvoY = olhaMacaco ? (S.m.x > v.x ? 1.0 : -1.0) : v.estado === 'senta' ? 0 : (v.dir > 0 ? 1.15 : -1.15);
    g.rotation.y += (alvoY - g.rotation.y) * 0.15;
    posePessoa(g, { estado: v.estado, temItem: v.temItem && v.esperto <= 0, vel: v.vel, fase: v.fase }, t);
    // quem viu roubo esconde a tralha no peito
    if (v.temItem && v.esperto > 0) { const bd = g.userData.bracos[1]; bd.a.rotation.set(-0.3, 0, 0.9); bd.b.rotation.set(-2.2, 0, 0); }
    if (v.temItem && v.esperto <= 0 && g.userData.item) { g.updateMatrixWorld(true); g.userData.item.getWorldPosition(vw); v.ix = vw.x; v.iy = vw.y; v.iz = vw.z; }
    else v.iy = -9;
  }
}

// ---------- o macaco ----------
function melhorAnc(m, qualquer) {
  let best = null, bs = 1e9;
  const f = Math.abs(m.vx) > 1.2 ? Math.sign(m.vx) : m.dir;
  for (const a of mundo.anc) {
    const dx = a.x - m.x, dy = a.y - m.y;
    if (dx * dx + dy * dy > ALC * ALC) continue;
    if (dy < (qualquer ? -0.5 : 0.45)) continue;
    const d = Math.hypot(dx, dy);
    const sc = d - f * dx * 0.85 - dy * 0.12 + (a === m.anc ? 99 : 0);
    if (sc < bs) { bs = sc; best = a; }
  }
  return best;
}
function agarra(a) {
  const m = S.m;
  const dx = m.x - a.x, dy = m.y - a.y, d = Math.hypot(dx, dy);
  m.anc = a; m.L = clamp(d, LMIN, LMAX); m.chao = false; m.estado = 'pendurado';
  // o empurrão de quem pega o cipó já no embalo
  const tx = -dy / (d || 1), ty = dx / (d || 1);
  const f = Math.abs(m.vx) > 0.8 ? Math.sign(m.vx) : m.dir, s = Math.sign(tx * f) || 1;
  m.vx += tx * s * BOOST; m.vy += ty * s * BOOST;
  m.seq++; m.maxSeq = Math.max(m.maxSeq, m.seq);
  mundo.cipoU.uAtiva.value = a.id;
  Som.pega();
  est.solta(a.x, a.y, 0, 6, { cor: ['#8A5A36', '#5B3A28', '#F5C02E'], espalha: 1.4, vida: 0.9, tam: 0.05, g: 9, forma: 1 }, S.tempoReal);
  if (m.seq >= 3 && !S.demo) mostraSeq(m.seq);
}
function larga() {
  const m = S.m, v = Math.hypot(m.vx, m.vy);
  m.anc = null; m.estado = 'voando'; mundo.cipoU.uAtiva.value = -1;
  if (m.vy > 0) { m.vy *= 1.1; m.vx *= 1.04; }
  m.vx *= 1 - m.peso * 0.012;
  m.giro = 0; m.soltouT = 0;
  if (v > 12) m.giroV = (m.vx > 0 ? -1 : 1) * TAU * 1.0;    // solto rápido, ele dá uma cambalhota
  Som.solta(v);
}
function aterrissa() {
  const m = S.m;
  if (m.vy < -17 && !S.demo) { m.tombo = 0.45; S.fatos.tombos++; Som.tombo(); treme = 0.25; est.solta(m.x, 0.05, 0, 14, { cor: ['#A24A30', '#C79576'], espalha: 3, sobe: 0.4, vida: 0.8, tam: 0.07, g: 6 }, S.tempoReal); }
  m.y = RAIO; m.vy = 0; m.chao = true; m.estado = 'chao'; m.seq = 0; m.giroV = 0; m.giro = 0;
  if (Math.abs(m.vx) > 0.5) m.dir = Math.sign(m.vx);
}
function tchibum() {
  const m = S.m;
  est.solta(m.x, 0, 0, 40, { cor: ['#BFD6F2', '#FFFFFF', '#8EB6E8'], espalha: 4, sobe: 1.6, vida: 1.1, tam: 0.07, g: 12 }, S.tempoReal);
  Som.tchibum(); treme = 0.2;
  if (m.carga.length) { const v = m.carga.reduce((s, c) => s + c.valor, 0); S.perdido += v; toast(`<b>Tchibum!</b> O lago levou o que tava nas costas.`); flutua(m.x, 1, 0, '-' + reais(v), true); }
  else toast('<b>Tchibum!</b> Macaco molhado.');
  limpaCarga(); S.fatos.tchibuns++;
  m.x = M.x0 + 2; m.y = RAIO; m.vx = 2; m.vy = 0; m.chao = true; m.estado = 'chao'; m.molhado = 3; m.dir = 1;
}
function limpaCarga() { const m = S.m; m.carga.forEach(c => c.mesh.parent && c.mesh.parent.remove(c.mesh)); m.carga = []; m.peso = 0; }
function passoMacaco(dt) {
  const m = S.m;
  m.soltouT += dt; if (m.sorri > 0) m.sorri -= dt; if (m.molhado > 0) m.molhado -= dt; if (m.avisoPeso > 0) m.avisoPeso -= dt;
  if (m.preso > 0) {
    m.preso -= dt; m.vx *= 0.9; m.vy -= GRAV * dt; m.y = Math.max(RAIO, m.y + m.vy * dt); if (m.y <= RAIO) m.vy = 0;
    if (m.preso <= 0) solto();
    return;
  }
  if (m.inv > 0) m.inv -= dt;
  const quer = S.demo ? bot(m) : S.input;
  if (m.estado === 'sentado') {
    if (quer) { const a = melhorAnc(m, true); if (a) agarra(a); else { m.estado = 'voando'; } }
    return;
  }
  if (m.tombo > 0) { m.tombo -= dt; m.vx *= 0.9; if (m.tombo > 0) return; }
  if (quer && !m.anc) {
    const a = melhorAnc(m);
    if (a) agarra(a);
    else if (m.chao && m.pulou <= 0) { m.vy = 7.5; m.vx = m.dir * 5; m.chao = false; m.estado = 'voando'; m.pulou = 0.4; }
  }
  if (m.pulou > 0) m.pulou -= dt;
  if (!quer && m.anc) larga();
  const g = GRAV * (1 + m.peso * 0.045);
  if (m.anc) {
    const a = m.anc;
    m.vy -= g * dt;
    let dx = m.x - a.x, dy = m.y - a.y, d = Math.hypot(dx, dy);
    if (dy < 0 && d > 0.01) {
      const tx = -dy / d, ty = dx / d, vt = m.vx * tx + m.vy * ty, s = Math.sign(vt) || m.dir;
      m.vx += tx * s * PUMP * dt; m.vy += ty * s * PUMP * dt;
    }
    m.x += m.vx * dt; m.y += m.vy * dt;
    dx = m.x - a.x; dy = m.y - a.y; d = Math.hypot(dx, dy);
    if (d > m.L) {
      const nx = dx / d, ny = dy / d;
      m.x = a.x + nx * m.L; m.y = a.y + ny * m.L;
      const vr = m.vx * nx + m.vy * ny; if (vr > 0) { m.vx -= vr * nx; m.vy -= vr * ny; }
    }
    m.vt = (m.vx * (-dy) + m.vy * dx) / (d || 1);
    if (Math.abs(m.vx) > 1) m.dir = Math.sign(m.vx);
  } else if (m.chao) {
    m.vx += (m.dir * RUN - m.vx) * Math.min(1, dt * 5);
    m.x += m.vx * dt; m.y = RAIO;
  } else {
    m.vy -= g * dt; m.vx *= 0.9996;
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (m.giroV) { m.giro += m.giroV * dt; if (Math.abs(m.giro) >= TAU) { m.giro = 0; m.giroV = 0; } }
    if (Math.abs(m.vx) > 1) m.dir = Math.sign(m.vx);
  }
  const v = Math.hypot(m.vx, m.vy);
  if (v > VMAX) { m.vx *= VMAX / v; m.vy *= VMAX / v; }
  if (m.y < RAIO) {
    if (m.anc) { m.y = RAIO; if (m.vy < 0) m.vy = 0; }
    else if (!m.chao) { if (m.x < M.x0) { tchibum(); return; } aterrissa(); }
  }
  if (m.chao && m.x < M.x0) { tchibum(); return; }
  if (m.x < 3) { m.x = 3; m.vx = Math.abs(m.vx) * 0.4; m.dir = 1; }
  if (m.x > 298) { m.x = 298; m.vx = -Math.abs(m.vx) * 0.4; m.dir = -1; }
  if (m.y > 16) { m.y = 16; m.vy = Math.min(m.vy, 0); }
  // roubar: a mão passa a menos de 80 cm da tralha de alguém
  for (const vi of S.vis) {
    if (!vi.temItem || vi.esperto > 0 || vi.iy < -1) continue;
    if (Math.abs(m.x - vi.ix) < 0.8 && Math.abs(m.y - vi.iy) < 0.8 && Math.hypot(m.x - vi.ix, m.y - vi.iy) < 0.85) rouba(vi);
  }
  for (const p of S.pasteis) {
    if (!p.vivo) { p.volta -= dt; if (p.volta <= 0) { p.vivo = true; p.mesh.visible = true; } continue; }
    if (Math.hypot(m.x - p.mesh.position.x, m.y - p.mesh.position.y) < 0.8) roubaPastel(p);
  }
  // o oco: entrou perto do buraco, guarda tudo
  if (m.carga.length && Math.hypot(m.x - M.oco.x, m.y - M.oco.y) < 1.7) deposita();
}
// o robô que joga sozinho atrás do cartaz da entrada (e nos testes)
function bot(m) {
  if (m.x > 284) S.botDir = -1; if (m.x < 24) S.botDir = 1;
  const f = S.botDir;
  if (m.estado === 'sentado' || m.chao) return true;
  if (m.anc) {
    const ang = Math.atan2(m.x - m.anc.x, m.anc.y - m.y);
    if (ang * f > 0.6 && m.vy > 0.4 && Math.sign(m.vx) === f) return false;
    return true;
  }
  if (m.vy < 2 && Math.sign(m.vx || f) === f) { const a = melhorAnc(m); if (a && (a.x - m.x) * f > 0.3) return true; }
  if (m.vy < -4) { const a = melhorAnc(m); if (a) return true; }
  return false;
}
function poeNasCostas(mesh, i) {
  mac3.userData.costas.add(mesh);
  mesh.position.set((i % 2 ? 0.05 : -0.05), 0.02 + i * 0.1, -0.02 - (i % 3) * 0.02);
  mesh.rotation.set((i * 1.7) % 1 - 0.5, i * 1.3, (i * 2.3) % 1 - 0.5);
  mesh.scale.setScalar(1.25);
}
function rouba(vi) {
  const m = S.m, k = vi.item, I = ITENS[k];
  if (m.peso + I.peso > PESO_MAX) {
    if (m.avisoPeso <= 0) { toast('<b>Tá pesado demais.</b> Leva pro oco primeiro.'); m.avisoPeso = 2.5; }
    return;
  }
  const mesh = vi.g.userData.item;
  vi.temItem = false; vi.g.userData.item = null;
  const valor = I.valor * (k === S.enc ? 2 : 1);
  m.carga.push({ k, valor, mesh }); m.peso += I.peso;
  poeNasCostas(mesh, m.carga.length - 1);
  m.sorri = 0.8;
  S.roubos[k] = (S.roubos[k] || 0) + 1;
  if (k === 'selfie' || k === 'live') S.fatos.selfie = true;
  est.solta(vi.ix, vi.iy, vi.iz, 18, { cor: ['#FFE27A', '#FFFFFF', '#FF8FB8'], espalha: 3, sobe: 1, vida: 0.7, tam: 0.06, g: 4, forma: 3 }, S.tempoReal);
  Som.rouba(m.carga.length - 1);
  if (S.demo) { vi.estado = 'bravo'; vi.tEst = 1.2; return; }
  flutua(vi.ix, vi.iy + 0.4, vi.iz, '+' + reais(valor));
  const crianca = vi.T.crianca;
  vi.estado = crianca ? 'chora' : 'bravo'; vi.tEst = crianca ? 3 : 1.3;
  fala(vi.g, vi.T.falas[(S.roubos[k] + vi.x | 0) % vi.T.falas.length], '', 2.6);
  if (crianca) Som.choro(); else Som.fala(vi.voz, 5, true);
  S.alerta = Math.min(5, S.alerta + (crianca ? 1.6 : k === 'live' ? 1.4 : k === 'dentadura' ? 1.2 : 1));
  S.ultimoX = m.x;
  // quem tava perto viu e esconde a tralha por uns segundos
  for (const o of S.vis) if (o !== vi && o.temItem && Math.abs(o.x - vi.x) < 7) { o.esperto = 9; if (Math.random() < 0.5) fala(o.g, ['Ó o macaco!', 'Segura a bolsa!', 'Esconde, esconde!', 'Vai, filma, filma!'][(Math.random() * 4) | 0], '', 1.8); }
  if (S.alerta >= 1 && S.g.falaCd <= 0) { Som.apito(); fala(juca3, FALA_JUCA.ve[(Math.random() * FALA_JUCA.ve.length) | 0], 'juca', 2.2); S.g.falaCd = 6; }
}
function roubaPastel(p) {
  const m = S.m;
  if (m.peso + 1 > PESO_MAX) { if (m.avisoPeso <= 0) { toast('<b>Tá pesado demais.</b> Leva pro oco primeiro.'); m.avisoPeso = 2.5; } return; }
  p.vivo = false; p.volta = 25; p.mesh.visible = false;
  const mesh = fazItem('pastel');
  const valor = ITENS.pastel.valor * (S.enc === 'pastel' ? 2 : 1);
  m.carga.push({ k: 'pastel', valor, mesh }); m.peso += 1; poeNasCostas(mesh, m.carga.length - 1);
  S.roubos.pastel = (S.roubos.pastel || 0) + 1; m.sorri = 0.8;
  Som.rouba(m.carga.length - 1);
  if (S.demo) return;
  flutua(p.mesh.position.x, p.mesh.position.y + 0.5, p.mesh.position.z, '+' + reais(valor));
  fala(kimie3, ['Ladrão de pastel!', 'De novo esse macaco!', 'Esse era de palmito!'][S.roubos.pastel % 3], '', 2.2);
  Som.fala(260, 4, true);
  S.alerta = Math.min(5, S.alerta + 0.6); S.ultimoX = m.x;
}
function deposita() {
  const m = S.m;
  const leva = m.carga.splice(0); m.peso = 0;
  let soma = 0, temEnc = false;
  const centro = new THREE.Vector3(M.oco.x + 0.1, M.oco.y, -1.45);
  leva.forEach((c, i) => {
    const w = new THREE.Vector3(); c.mesh.getWorldPosition(w);
    cena.attach(c.mesh);
    S.depositando.push({ mesh: c.mesh, de: w, para: centro, t: -i * 0.11, i });
    soma += c.valor; if (c.k === S.enc) temEnc = true;
    S.oco.push({ k: c.k, valor: c.valor });
  });
  S.total += soma;
  if (S.demo) { S.total = 0; S.oco = []; return; }
  flutua(M.oco.x, M.oco.y + 1, -1, '+' + reais(soma));
  est.solta(centro.x, centro.y, centro.z, 30, { cor: ['#F5C02E', '#FF8FB8', '#FFFFFF'], espalha: 3, sobe: 1.2, vida: 1.2, tam: 0.08, g: 5, forma: 2 }, S.tempoReal);
  setTimeout(() => Som.festa(), leva.length * 110 + 80);
  bando.forEach((b, i) => { b.userData.pula = 1.2 + i * 0.1; });
  if (temEnc && !S.fatos.enc) { S.fatos.enc = true; fala(bando[0], FALA_PREGO.feito, 'prego', 3); $('#h-enc').classList.add('feito'); $('#h-enc').innerHTML = `Dom Prego: <b>pedido entregue!</b>`; }
  else fala(bando[0], FALA_PREGO.chega[(S.oco.length) % FALA_PREGO.chega.length], 'prego', 2);
}
function solto() {
  const m = S.m;
  const a = mundo.anc.filter(q => Math.abs(q.x - M.oco.x) < 5).sort((p, q) => q.y - p.y)[0];
  m.x = a.x; m.y = a.y - 0.4; m.vx = m.vy = 0; m.estado = 'sentado'; m.anc = null; m.inv = 2.5; m.chao = false;
  S.redes.forEach(n => cena.remove(n.g)); S.redes = [];
}

// ---------- o Seu Juca ----------
function passoJuca(dt) {
  const G2 = S.g, m = S.m;
  if (G2.falaCd > 0) G2.falaCd -= dt;
  if (G2.cd > 0) G2.cd -= dt;
  if (G2.pegou > 0) { G2.pegou -= dt; return; }
  if (S.demo) S.alerta = 0;
  let alvo, vel;
  if (S.alerta < 0.4) {
    if (Math.abs(G2.x - G2.wp) < 0.5) G2.wp = 30 + ((G2.x * 7.31 + S.t * 13) % 250);
    alvo = G2.wp; vel = 1.1; G2.estado = 'ronda';
  } else {
    alvo = Math.abs(m.x - G2.x) < 14 ? m.x : S.ultimoX; vel = Math.min(4.2, 2.3 + S.alerta * 0.38); G2.estado = 'corre';
  }
  if (G2.mira > 0) {
    G2.mira -= dt;
    if (G2.mira <= 0) jogaRede();
    return;
  }
  const dx = alvo - G2.x;
  if (Math.abs(dx) > 0.3) { G2.dir = Math.sign(dx); G2.x += G2.dir * vel * dt; G2.fase += dt * vel * 5; }
  G2.x = clamp(G2.x, M.x0 + 1, M.x1 - 1);
  // perto e o macaco baixo: levanta a rede (meio segundo de aviso) e joga
  const alcance = 3.4 + S.alerta * 0.35;
  if (S.alerta >= 0.4 && G2.cd <= 0 && m.preso <= 0 && m.inv <= 0 && m.estado !== 'sentado' && Math.abs(m.x - G2.x) < alcance && m.y < 4.6) {
    G2.mira = 0.38; G2.dir = Math.sign(m.x - G2.x) || G2.dir;
  }
  S.alerta = Math.max(0, S.alerta - dt * 0.045);
}
function jogaRede() {
  const G2 = S.g, m = S.m, T2 = 0.5;
  const x0 = G2.x + G2.dir * 0.4, y0 = 2.2;
  const px = m.x + m.vx * 0.42, py = clamp(m.y + m.vy * 0.25, 0.4, 5.2);
  const n = { x: x0, y: y0, vx: (px - x0) / T2, vy: (py - y0) / T2 + 0.5 * 9 * T2, t: 0, g: fazRedeVoando() };
  n.g.position.set(x0, y0, 0); cena.add(n.g);
  S.redes.push(n);
  G2.cd = Math.max(1.3, 2.9 - S.alerta * 0.3);
  Som.rede();
}
function passoRedes(dt) {
  const m = S.m;
  for (let i = S.redes.length - 1; i >= 0; i--) {
    const n = S.redes[i];
    if (n.preso) continue;
    n.t += dt; n.vy -= 9 * dt; n.x += n.vx * dt; n.y += n.vy * dt;
    if (m.preso <= 0 && m.inv <= 0 && Math.hypot(m.x - n.x, m.y - n.y) < 0.95) { pego(n); continue; }
    if (n.y < 0 || n.t > 1.4) { cena.remove(n.g); S.redes.splice(i, 1); }
  }
}
function pego(n) {
  const m = S.m;
  m.preso = 2.4; m.anc = null; m.estado = 'preso'; m.vx = n.vx * 0.2; m.vy = 0; mundo.cipoU.uAtiva.value = -1;
  const v = m.carga.reduce((s, c) => s + c.valor, 0);
  if (v) { S.perdido += v; flutua(m.x, m.y + 0.8, 0, '-' + reais(v), true); }
  limpaCarga();
  S.fatos.presos++; S.alerta = 0.6; S.g.pegou = 1.6;
  n.preso = true; n.vx = 0; n.vy = 0; n.t = 0;
  Som.preso(); treme = 0.35;
  fala(juca3, FALA_JUCA.pega[S.fatos.presos % FALA_JUCA.pega.length], 'juca', 2.4);
  toast(v ? `<b>O Seu Juca te pegou.</b> Perdeu ${reais(v)} das costas.` : '<b>O Seu Juca te pegou.</b>');
}

// ---------- balões, números que sobem e o aviso do meio ----------
const baloes = [];
function fala(obj, txt, tipo, dur) {
  if (!obj || modo === 'carrega') return;
  const ant = baloes.find(b => b.obj === obj); if (ant) { ant.el.remove(); baloes.splice(baloes.indexOf(ant), 1); }
  const el = document.createElement('div'); el.className = 'balao' + (tipo ? ' ' + tipo : ''); el.textContent = txt;
  $('#baloes').appendChild(el);
  baloes.push({ obj, el, t: dur || 2.4, alt: obj === bando[0] ? 0.8 : (obj.userData && obj.userData.T ? obj.userData.T.alt + 0.35 : 2.1) });
  while (baloes.length > 4) { baloes[0].el.remove(); baloes.shift(); }
}
const flutuantes = [];
function flutua(x, y, z, txt, menos) {
  const el = document.createElement('div'); el.className = 'mais' + (menos ? ' menos' : ''); el.textContent = txt;
  $('#baloes').appendChild(el); flutuantes.push({ el, p: new THREE.Vector3(x, y, z), t: 1.3 });
}
let toastT = 0;
function toast(html, dur = 2.6) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); toastT = dur; }
let seqT = 0;
function mostraSeq(n) { const e = $('#seq'); e.textContent = `cipó em cipó ×${n}`; e.classList.add('on'); seqT = 1.2; }
const proj = new THREE.Vector3();
function telaDe(p) { proj.copy(p).project(camera); return [(proj.x * 0.5 + 0.5) * innerWidth, (-proj.y * 0.5 + 0.5) * innerHeight, proj.z < 1]; }
function atualizaBaloes(dt) {
  for (let i = baloes.length - 1; i >= 0; i--) {
    const b = baloes[i]; b.t -= dt;
    if (b.t <= 0 || !b.obj.parent) { b.el.remove(); baloes.splice(i, 1); continue; }
    b.obj.getWorldPosition(vw); vw.y += b.alt;
    const [x, y, ok] = telaDe(vw);
    // quem tá fora da tela não fala: o balão não pode grudar no canto sem dono à vista
    const dentro = ok && x > -20 && x < innerWidth + 20 && y > 40 && y < innerHeight + 40;
    b.el.style.transform = `translate(${clamp(x, 100, innerWidth - 100)}px,${clamp(y, 150, innerHeight - 20)}px) translate(-50%,-100%)`;
    b.el.style.opacity = dentro ? Math.min(1, b.t * 3) : 0;
  }
  for (let i = flutuantes.length - 1; i >= 0; i--) {
    const f = flutuantes[i]; f.t -= dt; f.p.y += dt * 0.9;
    if (f.t <= 0) { f.el.remove(); flutuantes.splice(i, 1); continue; }
    const [x, y] = telaDe(f.p);
    f.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${1 + (1.3 - f.t) * 0.2})`;
    f.el.style.opacity = Math.min(1, f.t * 2);
  }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('on'); }
  if (seqT > 0) { seqT -= dt; if (seqT <= 0) $('#seq').classList.remove('on'); }
}

// ---------- o passo fixo do mundo ----------
function passo(dt) {
  if (!S.demo && !S.fim) S.t += dt;
  if (S.demo) S.tDemo = (S.tDemo || 0) + dt;
  S.tempoReal += dt;
  passoMacaco(dt);
  passoPovo(dt);
  passoJuca(dt);
  passoRedes(dt);
  for (let i = S.depositando.length - 1; i >= 0; i--) {
    const d = S.depositando[i]; d.t += dt;
    const k = clamp(d.t / 0.4, 0, 1);
    if (d.t >= 0) { d.mesh.position.lerpVectors(d.de, d.para, k); d.mesh.position.y += Math.sin(k * Math.PI) * 0.8; d.mesh.scale.setScalar(1.25 * (1 - k * 0.7)); }
    if (k >= 1) { cena.remove(d.mesh); S.depositando.splice(i, 1); if (!S.demo) Som.guarda(d.i); }
  }
  if (!S.demo && !S.fim) {
    if (!S.sino && S.t > DURA * 0.875) { S.sino = true; Som.sino(); toast('<b>15 minutos</b> pro parque fechar. Leva tudo pro oco!', 3.2); }
    if (S.t >= DURA) acaba();
  }
}
function acaba() {
  S.fim = true; S.input = false;
  Som.sino();
  fala(juca3, FALA_JUCA.fecha[0], 'juca', 3);
  if (S.m.anc) larga();
  setTimeout(mostraFim, 1700);
}

// ---------- a câmera, a luz e o desenho de cada quadro ----------
function camera3() {
  const W = innerWidth, H = innerHeight, asp = W / H, m = S.m;
  const fov = lerp(56, 40, sstep(0.45, 1.8, asp));
  if (Math.abs(camera.fov - fov) > 0.01 || Math.abs(camera.aspect - asp) > 1e-4) { camera.fov = fov; camera.aspect = asp; camera.updateProjectionMatrix(); }
  const Wv = lerp(9.5, 20, sstep(0.45, 1.8, asp));
  const d = clamp(Wv / (2 * Math.tan(fov * Math.PI / 360) * asp), 11, 28);
  const visH = 2 * d * Math.tan(fov * Math.PI / 360);
  const look = clamp(m.vx * 0.32, -3.2, 3.2);
  const base = visH * 0.5 - 1.6;
  const ty = Math.max(base, m.y - visH * 0.12);
  camAlvo.set(clamp(m.x + look, 6, 300), ty, 0);
  camOlha.lerp(camAlvo, modo === 'carrega' ? 1 : 0.08);
  const sx = treme > 0 && !reduz ? (Math.random() - 0.5) * treme * 0.6 : 0, sy = treme > 0 && !reduz ? (Math.random() - 0.5) * treme * 0.6 : 0;
  camera.position.set(camOlha.x - 1.3 + sx, camOlha.y + 1.1 + sy, d);
  camera.lookAt(camOlha.x, camOlha.y, -1.2);
  camera.updateMatrixWorld();
}
function luzes(f) {
  ceu.poeHora(f);
  const sd = ceu.sol, alvo = camOlha;
  sol.position.set(alvo.x + sd.x * 45, Math.max(sd.y, 0.04) * 45, alvo.z + sd.z * 45);
  sol.target.position.set(alvo.x, 0, alvo.z);
  sol.target.updateMatrixWorld();
  sol.color.copy(ceu.corSol);
  sol.intensity = 3.4 * sstep(-0.04, 0.05, sd.y);
  hemi.color.copy(ceu.corZenite); hemi.groundColor.set('#6A4030');
  hemi.intensity = lerp(0.55, 0.25, ceu.noite);
  lua.intensity = ceu.noite * 0.5;
  cena.environmentIntensity = lerp(0.95, 0.35, ceu.noite);
  const u = pos.uni;
  u.uSol.value.copy(sd); u.uCorSol.value.copy(ceu.corSol).multiplyScalar(0.9);
  u.uNevoa.value.copy(ceu.corHorizonte).multiplyScalar(lerp(0.55, 0.35, ceu.noite));
  u.uExpo.value = lerp(0.9, 1.6, ceu.noite);
  PART_U.uCorSol.value.copy(ceu.corSol).multiplyScalar(0.9 * sstep(-0.04, 0.05, sd.y));
  PART_U.uAmb.value.copy(ceu.corZenite).multiplyScalar(0.5);
  PART_U.uSol.value.copy(sd); PART_U.uNoite.value = ceu.noite;
  mundo.passo(S.tempoReal, ceu.noite);
}
function desenhaMacaco(t, dt) {
  const m = S.m;
  mac3.position.set(m.x, m.y, 0);
  const est2 = m.preso > 0 ? 'preso' : m.estado === 'sentado' ? 'sentado' : m.anc ? 'pendurado' : m.chao ? 'chao' : 'voando';
  if (m.anc) { m.ax = m.anc.x; m.ay = m.anc.y; }
  poseMacaco(mac3, { estado: est2, dir: m.dir, x: m.x, y: m.y, ax: m.ax, ay: m.ay, vx: m.vx, vy: m.vy, vt: m.vt, giro: m.giro * (m.vx > 0 ? -1 : 1), sorri: m.sorri }, t);
  // pisca quando acabou de sair da rede
  mac3.visible = !(m.inv > 0 && Math.floor(m.inv * 10) % 2 === 0);
  // o cipó do macaco: do galho até a mão, com uma barriguinha quando afrouxa
  if (m.anc) {
    cipo3.visible = true;
    const a = m.anc, ux = a.x - m.x, uy = a.y - m.y, d = Math.hypot(ux, uy) || 1;
    const mx = m.x + ux / d * 0.55, my = m.y + uy / d * 0.55, folga = Math.max(0, m.L - d) * 0.5;
    atualizaCipo(a.x, a.y, mx, my, folga);
  } else cipo3.visible = false;
  // o alvo: o galho que o dedo agarraria agora
  const alvo = (!m.anc && m.preso <= 0 && !S.demo) ? melhorAnc(m, m.estado === 'sentado') : null;
  if (alvo) { alvo3.visible = true; alvo3.position.set(alvo.x, alvo.y, 0.05); const k = 1 + Math.sin(t * 8) * 0.12; alvo3.scale.setScalar(k); alvo3.lookAt(camera.position); }
  else alvo3.visible = false;
  // a tralha nas costas balança
  mac3.userData.costas.children.forEach((c, i) => { c.rotation.z = Math.sin(t * 5 + i) * 0.15; });
  if (m.molhado > 0 && Math.random() < 0.3) est.solta(m.x, m.y, 0, 1, { cor: '#BFD6F2', espalha: 0.3, sobe: 0, vida: 0.6, tam: 0.04, g: 9 }, S.tempoReal);
}
const CIPO_N = 12, CIPO_L = 6;
function fazCipo() {
  const g = new THREE.BufferGeometry(), n = (CIPO_N + 1) * (CIPO_L + 1);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const ind = [];
  for (let i = 0; i < CIPO_N; i++) for (let s = 0; s < CIPO_L; s++) { const a = i * (CIPO_L + 1) + s, b = a + CIPO_L + 1; ind.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setIndex(ind);
  const mt = marcaPersonagem(mundo.mats.cipo.clone());
  const m = new THREE.Mesh(g, mt); m.frustumCulled = false; m.castShadow = true;
  return m;
}
function atualizaCipo(x0, y0, x1, y1, folga) {
  const p = cipo3.geometry.attributes.position, n = cipo3.geometry.attributes.normal, uv = cipo3.geometry.attributes.uv;
  const tx = x1 - x0, ty = y1 - y0, L = Math.hypot(tx, ty) || 1, nx = -ty / L, ny = tx / L;
  for (let i = 0; i <= CIPO_N; i++) {
    const t = i / CIPO_N, sag = Math.sin(t * Math.PI) * folga;
    const cx = x0 + tx * t, cy = y0 + ty * t - sag;
    const r = lerp(0.035, 0.028, t);
    for (let s = 0; s <= CIPO_L; s++) {
      const a = s / CIPO_L * TAU, c = Math.cos(a), sn = Math.sin(a);
      const k = i * (CIPO_L + 1) + s;
      const ox = nx * c * r, oy = ny * c * r, oz = sn * r;
      p.setXYZ(k, cx + ox, cy + oy, 0.03 + oz); n.setXYZ(k, nx * c, ny * c, sn); uv.setXY(k, s / CIPO_L, t * L * 1.5);
    }
  }
  p.needsUpdate = n.needsUpdate = uv.needsUpdate = true;
}
function desenhaJuca(t) {
  const G2 = S.g;
  juca3.position.set(G2.x, 0, Z_JUCA);
  const alvoY = G2.dir > 0 ? 1.1 : -1.1;
  juca3.rotation.y += (alvoY - juca3.rotation.y) * 0.15;
  const anda = G2.mira <= 0 && G2.pegou <= 0;
  posePessoa(juca3, { estado: anda ? 'anda' : 'para', temItem: false, vel: 1, fase: G2.fase }, t);
  const bd = juca3.userData.bracos[1];
  if (G2.mira > 0) { bd.a.rotation.set(-2.9, 0, -0.2); bd.b.rotation.set(0, 0, 0); }
  else bd.a.rotation.set(-0.35, 0, 0.25);
  juca3.userData.rede.visible = !S.redes.length;
  for (const n of S.redes) { n.g.position.set(n.x, n.y, 0); n.g.rotation.z = Math.atan2(n.vy, n.vx) - Math.PI / 2; if (n.preso) n.g.position.set(S.m.x, S.m.y + 0.3, 0); }
}
function desenhaBando(t, dt) {
  bando.forEach((b, i) => {
    const u = b.userData;
    if (u.pula > 0) { u.pula -= dt; b.position.y = u.y0 + Math.abs(Math.sin(u.pula * 9)) * 0.35; } else b.position.y = u.y0;
    poseMacaco(b, { estado: 'sentado', dir: u.dir, sorri: u.pula > 0 ? 1 : 0 }, t + i * 1.3);
  });
}
function desenhaKimie(t) { posePessoa(kimie3, { estado: 'para', temItem: false, fase: 0 }, t); kimie3.userData.bracos[1].a.rotation.set(-0.8 + Math.sin(t * 3) * 0.15, 0, 0.2); }

// a qualidade se ajusta sozinha: se o quadro passa de ~22 ms, abaixa a resolução; se sobra, sobe
const PRS = [0.5, 0.6, 0.72, 0.85, 1, 1.25, 1.5, 1.75, 2];
let prI = 4;
function ajustaQualidade(agora) {
  if (agora - ultAjuste < 2200) return;
  const teto = PRS.findLastIndex(p => p <= Math.min(devicePixelRatio || 1, 2) + 0.01);
  if (mediaDt > 1 / 45 && prI > 0) { prI--; ultAjuste = agora; }
  else if (mediaDt < 1 / 58 && prI < teto) { prI++; ultAjuste = agora; }
  else return;
  aplicaTamanho();
}
function aplicaTamanho() {
  pr = PRS[prI];
  renderer.setPixelRatio(pr);
  renderer.setSize(innerWidth, innerHeight, false);
  const w = Math.round(innerWidth * pr), h = Math.round(innerHeight * pr);
  pos.tamanho(w, h, w * h < 1.4e6 ? 4 : 2);
  ceu.tamanho(w, h);
  PART_U.uPx.value = h / (2 * Math.tan(camera.fov * Math.PI / 360));
}
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = clamp((agora - (ult || agora)) / 1000, 0, 0.1); ult = agora;
  if (dt > 0) mediaDt = lerp(mediaDt, dt, 0.05);
  if (modo === 'jogo' || modo === 'inicio' || (modo === 'fim' && S.fim)) {
    acc += dt;
    let n = 0;
    while (acc >= PASSO && n < 24) { passo(PASSO); acc -= PASSO; n++; }
    if (n >= 24) acc = 0;
  }
  if (treme > 0) treme -= dt;
  render(dt);
  if (modo === 'jogo') hud();
  atualizaBaloes(dt);
  ajustaQualidade(agora);
}
function render(dt) {
  const t = S.tempoReal;
  camera3();
  luzes(S.demo ? 0.42 : clamp(S.t / DURA, 0, 1));
  posePovo(t); desenhaMacaco(t, dt); desenhaJuca(t); desenhaBando(t, dt); desenhaKimie(t);
  PART_U.uTempo.value = t; PART_U.uCamX.value = camOlha.x;
  PART_U.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  mundo.capim.U.uTempo.value = t; mundo.capim.U.uCamX.value = camOlha.x;
  ceu.ambiente(cena, false);
  if (quadroN++ % 2 === 0 || !ceu.pronto) { ceu.desenha(camera, t); ceu.pronto = true; }
  cena.background = ceu.rt.texture;
  pos.blurLiga = !reduz;
  pos.desenha(cena, camera, dt || 1 / 60, t);
}

// ---------- o placar ----------
let hudAnt = {};
function hud() {
  const m = S.m, f = clamp(S.t / DURA, 0, 1), min = 16 * 60 + Math.floor(f * 120);
  const hora = `${Math.floor(min / 60)}:${dd(min % 60)}`;
  const set = (k, v, fn) => { if (hudAnt[k] !== v) { hudAnt[k] = v; fn(v); } };
  set('hora', hora, v => { $('#h-hora').textContent = v; $('#h-rel').className = 'relogio' + (f > 0.875 ? ' fecha' : f > 0.6 ? ' tarde' : ''); });
  set('oco', S.total, v => { $('#h-oco').textContent = reais(v); });
  const nomes = m.carga.map(c => c.k);
  set('carga', nomes.join(','), () => {
    const q = {}; nomes.forEach(k => { q[k] = (q[k] || 0) + 1; });
    $('#h-carga').textContent = nomes.length ? Object.keys(q).map(k => (q[k] > 1 ? q[k] + ' ' + ITENS[k].plural : ITENS[k].nome)).join(', ') : 'nada';
    const b = $('#h-peso'); b.firstElementChild.style.width = (m.peso / PESO_MAX * 100) + '%'; b.classList.toggle('cheio', m.peso >= 6);
    $('#h-carga-t').textContent = m.peso >= 6 ? 'Nas costas: tá pesando' : 'Nas costas';
  });
  set('alerta', Math.ceil(S.alerta - 0.15), v => { [...$('#h-juca').children].forEach((e, i) => e.classList.toggle('on', i < v)); });
  Som.alerta = S.alerta;
  mapa();
}
function mapa() {
  const c = $('#mapa'), w = c.clientWidth, h = c.clientHeight;
  if (!w) return;
  const k = Math.min(devicePixelRatio || 1, 2);
  if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h);
  const X = v => 8 + (v - 4) / 296 * (w - 16), mid = h / 2;
  x.fillStyle = 'rgba(70,120,200,.75)'; x.fillRect(4, mid - 5, X(M.x0) - 4, 10);
  x.fillStyle = 'rgba(162,74,48,.9)'; x.fillRect(X(M.x0), mid - 1.5, X(M.x1) - X(M.x0), 3);
  x.fillStyle = '#B98352'; x.beginPath(); x.arc(X(M.oco.x), mid, 6, 0, TAU); x.fill();
  x.fillStyle = '#1B1416'; x.beginPath(); x.arc(X(M.oco.x), mid, 2.5, 0, TAU); x.fill();
  x.fillStyle = '#FF4F9A'; x.fillRect(X(M.quiosque) - 3, mid - 6, 6, 5);
  for (const v of S.vis) { x.fillStyle = v.temItem ? '#F5C02E' : 'rgba(255,243,227,.4)'; x.beginPath(); x.arc(X(v.x), mid + 6, v.temItem ? 2.6 : 1.8, 0, TAU); x.fill(); }
  x.fillStyle = '#FFF3E3'; x.strokeStyle = '#1B1416'; x.lineWidth = 1.5; x.beginPath(); x.arc(X(S.g.x), mid + 6, 3.4, 0, TAU); x.fill(); x.stroke();
  x.fillStyle = '#FF4F9A'; x.beginPath(); x.arc(X(S.m.x), clamp(mid - S.m.y * 1.3, 4, h - 4), 4.5, 0, TAU); x.fill(); x.strokeStyle = '#FFF3E3'; x.stroke();
}

// ---------- as telas ----------
function mostra(id) { ['inicio', 'pausa', 'fim'].forEach(k => { $('#' + k).hidden = k !== id; }); }
function guardado() { try { return JSON.parse(localStorage.getItem('maoleve-v1') || '{}'); } catch (e) { return {}; } }
function guarda(o) { try { localStorage.setItem('maoleve-v1', JSON.stringify(o)); } catch (e) { /* sem armazenamento: o recorde só não fica */ } }
function chaveDia(d) { return `${d.y}-${dd(d.m)}-${dd(d.d)}`; }
function telaInicio() {
  modo = 'inicio'; demo = true;
  novaPartida(true);
  $('#hud').hidden = true;
  const d = S.dia, g = guardado();
  $('#i-dia').innerHTML = `A tarde de hoje: <b>${DIAS[d.w]}, ${dd(d.d)}/${dd(d.m)}</b>. O Dom Prego quer <b>${ITENS[S.enc].pede}</b>.`;
  const hoje = g.dia === chaveDia(d) ? g.melhorDia : 0;
  $('#i-rec').textContent = hoje ? `Teu melhor hoje: ${reais(hoje)}` + (g.melhor > hoje ? ` · o de sempre: ${reais(g.melhor)}` : '') : g.melhor ? `Teu melhor de sempre: ${reais(g.melhor)}` : '';
  mostra('inicio');
}
function comeca() {
  Som.liga();
  novaPartida(false);
  modo = 'jogo'; demo = false; hudAnt = {};
  camera3(); camOlha.copy(camAlvo); pos.temPrev = false;
  mostra(null); $('#hud').hidden = false;
  const e = $('#h-enc'); e.hidden = false; e.classList.remove('feito'); e.innerHTML = `Dom Prego quer: <b>${ITENS[S.enc].nome}</b> (vale dobrado)`;
  setTimeout(() => { if (modo === 'jogo') fala(bando[0], FALA_PREGO.pede(S.enc), 'prego', 3.4); }, 600);
  toast('<b>Segura o dedo</b> pra agarrar o cipó.', 2.8);
}
function pausa(p) {
  if (p && modo === 'jogo') { modo = 'pausa'; S.input = false; Som.pausa(true); $('#p-info').textContent = `${$('#h-hora').textContent} · ${reais(S.total)} no oco`; mostra('pausa'); }
  else if (!p && modo === 'pausa') { modo = 'jogo'; Som.pausa(false); mostra(null); ult = performance.now(); }
}
function mostraFim() {
  modo = 'fim'; $('#hud').hidden = true;
  const total = S.total, d = S.dia, g = guardado(), k = chaveDia(d);
  const melhorDia = g.dia === k ? Math.max(g.melhorDia || 0, total) : total;
  const novo = total > (g.dia === k ? g.melhorDia || 0 : 0) && total > 0;
  guarda({ dia: k, melhorDia, melhor: Math.max(g.melhor || 0, total) });
  const rank = RANK.filter(r => total >= r[0]).pop()[1];
  $('#f-sobre').textContent = `O parque fechou · ${DIAS[d.w]}, ${dd(d.d)}/${dd(d.m)}`;
  $('#f-titulo').textContent = rank;
  $('#f-total').textContent = reais(total);
  const q = {}; S.oco.forEach(o => { if (!q[o.k]) q[o.k] = { n: 0, v: 0 }; q[o.k].n++; q[o.k].v += o.valor; });
  const ord = Object.keys(q).sort((a, b) => q[b].v - q[a].v);
  $('#f-lista').innerHTML = ord.length ? ord.map(kk => `<li><span>${q[kk].n > 1 ? q[kk].n + ' ' + ITENS[kk].plural : ITENS[kk].nome}</span><span>${reais(q[kk].v)}</span></li>`).join('') : '<li><span>O oco ficou vazio hoje.</span><span></span></li>';
  const ext = [];
  if (S.fatos.enc) ext.push(`Entregou o pedido do Dom Prego (${ITENS[S.enc].nome}).`);
  if (S.m.maxSeq >= 4) ext.push(`Maior sequência: ${S.m.maxSeq} cipós sem pôr o pé no chão.`);
  if (S.perdido) ext.push(`Perdeu ${reais(S.perdido)} pro Seu Juca e pro lago.`);
  if (novo) ext.push('Teu melhor de hoje!');
  $('#f-extra').textContent = ext.join(' ');
  mostra('fim');
  $('#f-ficha').src = fazFicha({ total, rank, ord, q, d, selfie: S.fatos.selfie });
  $('#b-denovo').focus();
}

// ---------- a ficha de procurado: o macaco em 3D, de verdade, no cartaz de lambe-lambe ----------
function fotoMacaco(L, perto) {
  const W = L, H = L, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  const c2 = new THREE.Scene(); c2.environment = cena.environment;
  c2.add(new THREE.HemisphereLight('#FFE9D0', '#3A2420', 0.9));
  const k1 = new THREE.DirectionalLight('#FFF1E0', 2.6); k1.position.set(1.5, 2, 3); c2.add(k1);
  const k2 = new THREE.DirectionalLight('#FF8FB8', 1.6); k2.position.set(-2, 1, -1.5); c2.add(k2);
  mac3Ficha.position.set(0, 0, 0); c2.add(mac3Ficha);
  poseMacaco(mac3Ficha, { estado: 'sentado', dir: 1, sorri: 1 }, 1.2);
  for (let i = 0; i < 12; i++) poseMacaco(mac3Ficha, { estado: 'sentado', dir: 1, sorri: 1 }, 1.2);
  mac3Ficha.rotation.set(0, perto ? 0.25 : 0.42, 0);
  const cam = new THREE.PerspectiveCamera(perto ? 52 : 30, 1, 0.05, 20);
  if (perto) { cam.position.set(0.18, 0.55, 0.62); cam.lookAt(0, 0.38, 0); } else { cam.position.set(0, 0.25, 2.5); cam.lookAt(0, 0.08, 0); }
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(c2, cam);
  const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
  renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 1); rt.dispose(); c2.remove(mac3Ficha);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), img = x.createImageData(W, H);
  const lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const v = i / 255; lut[i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const s = ((H - 1 - yy) * W + xx) * 4, o = (yy * W + xx) * 4, a = px[s + 3];
    const r = lut[px[s]], gg = lut[px[s + 1]], b = lut[px[s + 2]];
    img.data[o] = r; img.data[o + 1] = Math.min(gg, Math.max(r, b)); img.data[o + 2] = b; img.data[o + 3] = a;
  }
  x.putImageData(img, 0, 0);
  return cv;
}
function fazFicha(r) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  // o papel amarelo de lambe-lambe, com a fibra e a borda gasta
  x.fillStyle = '#F5C02E'; x.fillRect(0, 0, W, H);
  const rr = rng(r.total + 7);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${rr() < 0.5 ? '120,70,0' : '255,240,200'},${0.05 + rr() * 0.08})`; x.fillRect(rr() * W, rr() * H, 1 + rr() * 3, 1 + rr() * 3); }
  const vin = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vin.addColorStop(0, 'rgba(0,0,0,0)'); vin.addColorStop(1, 'rgba(120,60,0,.35)'); x.fillStyle = vin; x.fillRect(0, 0, W, H);
  x.fillStyle = '#1B1416'; x.textAlign = 'center';
  x.font = '400 150px Bungee, Impact, sans-serif'; x.fillText('PROCURADO', W / 2, 175);
  x.font = '800 34px Rubik, sans-serif'; x.fillText('MACACO-PREGO · PARQUE ARTHUR THOMAS · LONDRINA', W / 2, 232);
  // a foto de frente com a régua de altura atrás
  const fx = 90, fy = 270, fw = 900, fh = 610;
  x.fillStyle = '#2A1E22'; x.fillRect(fx, fy, fw, fh);
  x.strokeStyle = 'rgba(255,243,227,.25)'; x.lineWidth = 3; x.fillStyle = 'rgba(255,243,227,.45)'; x.font = '700 22px Rubik, sans-serif'; x.textAlign = 'left';
  for (let i = 0; i <= 6; i++) { const y = fy + fh - 40 - i * 90; x.beginPath(); x.moveTo(fx, y); x.lineTo(fx + fw, y); x.stroke(); x.fillText(`${(i * 0.2).toFixed(1).replace('.', ',')} m`, fx + 14, y - 8); }
  try { const foto = fotoMacaco(640, false); x.drawImage(foto, fx + fw / 2 - 330, fy - 20, 660, 660); } catch (e) { /* sem a foto, o cartaz sai só com o texto */ }
  // a plaquinha que ele segura
  x.save(); x.translate(W / 2, fy + fh - 70); x.rotate(-0.02);
  x.fillStyle = '#1B1416'; x.fillRect(-250, -62, 500, 124);
  x.fillStyle = '#FFF3E3'; x.textAlign = 'center'; x.font = '400 54px Bungee, Impact, sans-serif'; x.fillText('MÃO LEVE', 0, -4);
  x.font = '800 30px Rubik, sans-serif'; x.fillText(`${dd(r.d.d)}/${dd(r.d.m)}/${r.d.y} · 18:00`, 0, 42); x.restore();
  if (r.selfie) {
    // achado no celular roubado: a selfie dele
    x.save(); x.translate(W - 210, fy + 90); x.rotate(0.12);
    x.fillStyle = '#FFFDF7'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 18; x.fillRect(-120, -110, 240, 285); x.shadowBlur = 0;
    x.fillStyle = '#7FB0E8'; x.fillRect(-104, -94, 208, 208);
    try { const s = fotoMacaco(320, true); x.drawImage(s, -104, -94, 208, 208); } catch (e) { /* idem */ }
    x.fillStyle = '#1B1416'; x.font = '800 24px Rubik, sans-serif'; x.textAlign = 'center'; x.fillText('a selfie', 0, 150); x.restore();
  }
  x.fillStyle = '#1B1416'; x.textAlign = 'center';
  x.font = '800 36px Rubik, sans-serif'; x.fillText('PREJUÍZO CAUSADO', W / 2, 948);
  x.font = '400 128px Bungee, Impact, sans-serif'; x.fillText(reais(r.total), W / 2, 1070);
  const itens = r.ord.slice(0, 4).map(k => (r.q[k].n > 1 ? r.q[k].n + ' ' + ITENS[k].plural : ITENS[k].nome));
  x.font = '700 34px Rubik, sans-serif';
  const linha = itens.length ? 'Levou: ' + itens.join(' · ') : 'Hoje ele só passeou.';
  quebra(x, linha, W / 2, 1130, 900, 42);
  // o carimbo do título, torto
  x.save(); x.translate(W - 250, H - 110); x.rotate(-0.1);
  x.strokeStyle = '#D93F86'; x.lineWidth = 8; x.fillStyle = '#D93F86';
  x.font = '400 40px Bungee, Impact, sans-serif'; const tw = Math.min(520, x.measureText(r.rank.toUpperCase()).width + 50);
  x.strokeRect(-tw / 2, -48, tw, 92);
  quebra(x, r.rank.toUpperCase(), 0, 12, tw - 30, 42, true);
  x.restore();
  x.fillStyle = '#1B1416'; x.textAlign = 'left'; x.font = '800 26px Rubik, sans-serif';
  x.fillText('Mão Leve', 70, H - 92); x.font = '500 24px Rubik, sans-serif'; x.fillText('simulador de macaco-prego', 70, H - 60);
  return c.toDataURL('image/jpeg', 0.9);
}
function quebra(x, txt, cx, y, larg, lh, encolhe) {
  if (encolhe) { let t = 40; while (t > 18 && x.measureText(txt).width > larg) { t -= 2; x.font = `400 ${t}px Bungee, Impact, sans-serif`; } x.fillText(txt, cx, y); return; }
  const pal = txt.split(' '); let l = '', yy = y;
  for (const p of pal) { const t = l ? l + ' ' + p : p; if (x.measureText(t).width > larg && l) { x.fillText(l, cx, yy); l = p; yy += lh; } else l = t; }
  if (l) x.fillText(l, cx, yy);
}
let DL = null;   // o "salvar arquivo" do Claude, quando a página abre lá dentro (chega depois, ou nunca)
try { if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { DL = d; }, () => {}); } catch (e) { /* fora do Claude */ }
async function salvaFicha() {
  const url = $('#f-ficha').src;
  try {
    const bin = atob(url.split(',')[1]), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const blob = new Blob([u8], { type: 'image/jpeg' }), arq = new File([blob], 'mao-leve-procurado.jpg', { type: 'image/jpeg' });
    // dentro do Claude, quem salva é a página dele; fora (celular), o compartilhar do sistema; senão, o download
    if (DL) { await DL.save({ filename: 'mao-leve-procurado.jpg', data: blob }); return; }
    if (navigator.canShare && navigator.canShare({ files: [arq] })) { await navigator.share({ files: [arq], title: 'Mão Leve', text: placarTxt() }); return; }
    const a = document.createElement('a'); a.href = url; a.download = 'mao-leve-procurado.jpg'; document.body.appendChild(a); a.click(); a.remove();
    toast('Se não baixou: <b>segura o dedo na ficha</b> pra salvar a imagem.', 3.5);
  } catch (e) { if (e && e.name === 'AbortError') return; toast('Não deu pra salvar daqui: <b>segura o dedo na ficha</b> pra salvar a imagem.', 3.5); }
}
function placarTxt() { const d = S.dia; return `Mão Leve, ${dd(d.d)}/${dd(d.m)}: ${reais(S.total)} de prejuízo no Parque Arthur Thomas. ${$('#f-titulo').textContent}. Bate essa?`; }
async function copiaPlacar() { try { await navigator.clipboard.writeText(placarTxt()); toast('<b>Copiado.</b> Cola onde quiser.'); } catch (e) { toast('Não deu pra copiar daqui.'); } }

// ---------- os controles: um dedo (ou a barra de espaço) ----------
function controles() {
  const app = $('#app');
  const naoE = e => e.target.closest && e.target.closest('button, a, .tela');
  app.addEventListener('pointerdown', e => { if (naoE(e) || modo !== 'jogo') return; S.input = true; Som.liga(); });
  const solta = e => { if (modo === 'jogo') S.input = false; };
  addEventListener('pointerup', solta); addEventListener('pointercancel', solta); addEventListener('blur', () => { if (S) S.input = false; });
  addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') { if (modo === 'jogo') { S.input = true; e.preventDefault(); } }
    if (e.code === 'Escape' || e.code === 'KeyP') { if (modo === 'jogo') pausa(true); else if (modo === 'pausa') pausa(false); }
  });
  addEventListener('keyup', e => { if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') && modo === 'jogo') S.input = false; });
  app.addEventListener('contextmenu', e => { if (!e.target.closest('img')) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(true); });
  $('#b-jogar').onclick = comeca;
  $('#b-pausa').onclick = () => pausa(true);
  $('#b-volta').onclick = () => pausa(false);
  $('#b-som').onclick = () => { Som.liga_desliga(!Som.ligado); $('#b-som').textContent = 'Som: ' + (Som.ligado ? 'ligado' : 'desligado'); };
  $('#b-sair').onclick = () => { Som.pausa(false); telaInicio(); };
  $('#b-denovo').onclick = comeca;
  $('#b-salvar').onclick = salvaFicha;
  $('#b-copiar').onclick = copiaPlacar;
  addEventListener('resize', () => aplicaTamanho());
  const mq = matchMedia('(prefers-reduced-motion: reduce)'); reduz = mq.matches; mq.addEventListener && mq.addEventListener('change', e => { reduz = e.matches; });
}

// ---------- abrir: texturas, mundo, gente, luz, e o robô jogando atrás do cartaz ----------
let kimie3;
function carregando(txt, f) { $('#c-txt').textContent = txt; $('#c-barra').style.width = Math.round(f * 100) + '%'; }
async function inicia() {
  try {
    const teste = document.createElement('canvas').getContext('webgl2');
    if (!teste) throw new Error('webgl2');
    renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const celular = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 900);
    prI = celular ? 4 : 6;
    DET_COPA = celular ? 2 : 3;
    carregando('Esperando as letras…', 0.04);
    await Promise.race([Promise.all([document.fonts.load('400 40px Bungee'), document.fonts.load('800 30px Rubik'), document.fonts.load('700 30px Rubik')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    const FRASES = ['Pintando a casca dos ipês…', 'Peneirando a terra roxa…', 'Secando o capim…', 'Lixando os bancos…', 'Penteando o macaco…', 'Costurando as roupas…', 'Abrindo as flores…', 'Polindo a marmita…', 'Assentando o concreto…', 'Enchendo o lago…'];
    T = await assaTexturas((i, n) => carregando(FRASES[i - 1] || 'Quase…', 0.06 + i / n * 0.6));
    carregando('Plantando o parque…', 0.7); await new Promise(r => setTimeout(r, 0));
    matsGente(T);
    cena = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.3, 2200);
    mundo = montaMundo(cena, T);
    mundo.capim = capim(celular ? 6000 : 11000, 1); cena.add(mundo.capim);
    carregando('Acordando o bando…', 0.82); await new Promise(r => setTimeout(r, 0));
    sol = new THREE.DirectionalLight('#FFFFFF', 3); sol.castShadow = true;
    sol.shadow.mapSize.set(celular ? 1024 : 2048, celular ? 1024 : 2048);
    Object.assign(sol.shadow.camera, { near: 1, far: 110, left: -22, right: 22, top: 16, bottom: -16 });
    sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.04; sol.shadow.radius = 3;
    cena.add(sol, sol.target);
    lua = new THREE.DirectionalLight('#8FA0E0', 0); lua.position.set(30, 40, 20); cena.add(lua);
    hemi = new THREE.HemisphereLight('#B8C8F0', '#6A4030', 0.5); cena.add(hemi);
    mac3 = fazMacaco({ marca: true }); mac3.traverse(o => { if (o.isMesh) o.castShadow = true; }); cena.add(mac3);
    mac3Ficha = fazMacaco();
    juca3 = fazGuarda(); cena.add(juca3);
    TIPOS.kimie = { nome: 'Dona Kimie', alt: 1.55, vel: 0, pele: '#E9C3A0', cab: '#1B1416', camisa: '#FF4F9A', calca: '#3A2340', item: null, peso: 0, coque: true, falas: [] };
    kimie3 = fazPessoa('kimie'); kimie3.position.set(M.quiosque + 0.4, 0, -2.85); kimie3.rotation.y = 0.15; cena.add(kimie3);
    // o bando no galho do oco: o Dom Prego (de barba branca) e dois
    [[M.oco.x - 1.6, 7.3, -1.5, 1.25, true, 1], [M.oco.x + 2.0, 8.3, -1.6, 0.95, false, -1], [M.oco.x - 0.4, 9.7, -1.7, 0.9, false, 1]].forEach(([bx, by, bz, e, barba, dir]) => {
      const b = fazMacaco({ barba }); b.scale.setScalar(e); b.position.set(bx, by, bz); b.userData.y0 = by; b.userData.dir = dir; b.userData.pula = 0; cena.add(b); bando.push(b);
    });
    // os pastéis no balcão do quiosque
    for (let i = 0; i < 3; i++) { const p = fazItem('pastel'); p.position.set(M.quiosque - 0.9 + i * 0.9, 1.16, -1.95); p.scale.setScalar(1.5); cena.add(p); pastelMesh.push(p); }
    // o alvo: a argolinha que mostra o galho que o dedo agarraria
    const anel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 32), marcaPersonagem(new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.1, 0.6), depthTest: false })));
    alvo3 = anel; alvo3.renderOrder = 10; cena.add(alvo3);
    cipo3 = fazCipo(); cena.add(cipo3);
    petal = petalas(celular ? 900 : 1700); poei = poeira(celular ? 400 : 800); vaga = vagalumes(celular ? 160 : 280); est = new Estouros(1024);
    cena.add(petal, poei, vaga, est.pts);
    ceu = new Ceu(renderer); pos = new Pos(renderer);
    // quando alguma coisa passa na frente do macaco, ele aparece em silhueta rosa (só onde tá escondido)
    const cenaX = new THREE.Scene();
    cenaX.overrideMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.35, 0.8), depthFunc: THREE.GreaterDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 });   // puxado pra frente: a própria pele do macaco não conta como "coisa na frente"
    marcaPersonagem(cenaX.overrideMaterial);
    pos.depois = () => {
      if (!mac3.visible || window.__mao.semXray) return;
      const pai = mac3.parent; cenaX.add(mac3);
      renderer.render(cenaX, camera);
      pai.add(mac3);
    };
    S = { tempoReal: 0, m: { carga: [] }, vis: [], redes: [] };
    novaPartida(true); S.tempoReal = 0;
    aplicaTamanho();
    camera3(); luzes(0.42); ceu.ambiente(cena, true);
    carregando('Abrindo o portão…', 0.94); await new Promise(r => setTimeout(r, 0));
    renderer.compile(cena, camera);
    controles();
    $('#carrega').hidden = true;
    telaInicio();
    requestAnimationFrame(quadro);
    window.__mao.pronto = true;
  } catch (e) {
    console.error(e);
    const c = $('#carrega'); c.classList.add('erro');
    $('#c-txt').innerHTML = e && e.message === 'webgl2' ? 'Esse navegador não abriu o 3D.<br>Tenta no Chrome ou no Safari atualizado.' : 'O parque não abriu.<br>Recarrega a página pra tentar de novo.';
    window.__mao.erro = String(e && e.stack || e);
  }
}

// ---------- pros testes: mexer no tempo e no dedo sem depender da tela ----------
window.__mao = {
  pronto: false,
  get S() { return S; }, get modo() { return modo; },
  comeca: () => comeca(),
  segura: b => { if (S) S.input = b; },
  passo: (seg) => { const n = Math.round(seg / PASSO); for (let i = 0; i < n; i++) passo(PASSO); },
  quadro: () => render(1 / 60),
  encaixa: () => { camera3(); camOlha.copy(camAlvo); camera3(); pos.temPrev = false; },
  poe: (x, y, vx, vy) => { const m = S.m; Object.assign(m, { x, y, vx: vx || 0, vy: vy || 0, anc: null, estado: 'voando', chao: false, tombo: 0, preso: 0 }); },
  bot: () => bot(S.m),
  anc: () => mundo.anc.map(a => [a.x, a.y]),
  pessoa: (tp, x) => { S.vis.forEach(o => cena.remove(o.g)); S.vis = []; S.si = S.sched.length; const v = entraPessoa(tp, 1, x); if (v) { v.vel = 0; v.querSentar = false; } return !!v; },
  limpa: () => { S.pasteis.forEach(p => { p.vivo = true; p.mesh.visible = true; }); limpaCarga(); S.total = 0; S.oco = []; S.perdido = 0; S.alerta = 0; S.redes.forEach(n => cena.remove(n.g)); S.redes = []; S.m.inv = 0; S.m.preso = 0; },
  joga: (seg) => { const n = Math.round(seg / PASSO); for (let i = 0; i < n; i++) { S.input = bot(S.m); passo(PASSO); } },
  pastel: () => S.pasteis.map(p => [p.mesh.position.x, p.mesh.position.y, p.vivo]),
  alerta: v => { S.alerta = v; },
  hora: f => { S.t = f * DURA; },
  fim: () => acaba(),
  ficha: () => $('#f-ficha').src,
  qualidade: () => ({ pr, prI, mediaDt, rt: pos.rt && [pos.rt.width, pos.rt.height, pos.rt.samples], ceu: [ceu.rt.width, ceu.rt.height] }),
  fixa: i => { prI = i; aplicaTamanho(); ultAjuste = 1e12; },
};
inicia();
