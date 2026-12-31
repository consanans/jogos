// ---------- as missões de carro ----------
// Cinco, uma pra cada macaco que faltava volante: o racha, os pastéis, a noiva, a picape e o boliche de cone. Em todas:
// a pé, o alvo é o carro mais perto (e o relógio espera ele entrar no primeiro); no volante, o GPS risca a rua no mapinha.
MISSOES.push(
  { id: 'racha', quem: 'Tonico', titulo: 'Racha do Café', tipo: 'pista', carro: true, limite: 160,
    fala: 'Arruma um carro e dá a volta no Estádio passando por dentro dos arcos. Depois desce até a Catedral. Macaco que freia chega em segundo.' },
  { id: 'pasteis', quem: 'Bigode', titulo: 'Pastel quentinho', tipo: 'frete', carro: true, limite: 170, n: 12,
    fala: 'Tenho doze pastéis e quatro clientes. Pega um carro, leva pra cada um e para do lado. Batida quebra pastel, e pastel quebrado ninguém paga.' },
  { id: 'noiva', quem: 'Branca', titulo: 'A noiva tá atrasada', tipo: 'noiva', carro: true, limite: 190,
    fala: 'Tem casamento na Catedral e a noiva ficou sem carona lá na Gleba. Busca ela e traz sem amassar o vestido. Quatro pancadas e ela desce.' },
  { id: 'picape', quem: 'Pipoca', titulo: 'A picape amarela', tipo: 'picape', carro: true, limite: 120,
    fala: 'Anda uma picape amarela pela cidade, o dono é medroso e vai devagar. Para na frente dela, toma o volante e leva inteira pro desmanche. Amassada não serve.' },
  { id: 'boliche', quem: 'Tiquinho', titulo: 'Boliche de cone', tipo: 'boliche', carro: true, limite: 100, n: 18,
    fala: 'Armei dezoito cones no gramado do lado do Zerão. Entra com o carro e derruba todos. De pé não pode ficar nenhum.' },
);
for (const d of MISSOES) MIS[d.id] = d;
const LOCAL_BOLICHE = [112, 154];

// --- o GPS: o caminho mais curto pelas ruas que existem (o Calçadão não conta) ---
const noK = (i, j) => (i + NB) * (2 * NB + 1) + j + NB;
let ARESTAS = null;
function arestas() {
  if (ARESTAS) return ARESTAS; ARESTAS = [];
  for (let k = -NB; k <= NB; k++) for (let j = -NB; j < NB; j++) {
    if (RUA_V[k + ',' + j]) ARESTAS.push([k, j, k, j + 1]);
    if (RUA_H[k + ',' + j] && !calcadao(k, j)) ARESTAS.push([j, k, j + 1, k]);
  }
  return ARESTAS;
}
// o ponto de rua mais perto (folga: longe da esquina, pra parar sem fechar o cruzamento)
function pontoRua(x, z, folga = 0) {
  let m = null, bd = 1e18;
  for (const a of arestas()) {
    const h = a[1] === a[3], ax = a[0] * GR, az = a[1] * GR, px = h ? clamp(x, ax + folga, ax + GR - folga) : ax, pz = h ? az : clamp(z, az + folga, az + GR - folga), d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bd) { bd = d; m = { x: px, z: pz, h, a }; }
  }
  return m;
}
function rota(x0, z0, x1, z1) {
  const A = pontoRua(x0, z0), B = pontoRua(x1, z1), igual = A.a === B.a; if (igual) return [[A.x, A.z], [B.x, B.z]];
  const N = (2 * NB + 1) ** 2, dist = new Float64Array(N).fill(1e9), de = new Int32Array(N).fill(-1), foi = new Uint8Array(N), viz = new Map();
  for (const [i, j, k, l] of arestas()) { const p = noK(i, j), q = noK(k, l); if (!viz.has(p)) viz.set(p, []); if (!viz.has(q)) viz.set(q, []); viz.get(p).push(q); viz.get(q).push(p); }
  const xy = n => [(Math.floor(n / (2 * NB + 1)) - NB) * GR, (n % (2 * NB + 1) - NB) * GR], ate = (P, i, j) => Math.abs(P.x - i * GR) + Math.abs(P.z - j * GR);
  dist[noK(A.a[0], A.a[1])] = ate(A, A.a[0], A.a[1]); dist[noK(A.a[2], A.a[3])] = ate(A, A.a[2], A.a[3]);
  const f0 = noK(B.a[0], B.a[1]), f1 = noK(B.a[2], B.a[3]);
  for (;;) { let u = -1, bd = 1e9; for (const n of viz.keys()) if (!foi[n] && dist[n] < bd) { bd = dist[n]; u = n; } if (u < 0) break; foi[u] = 1; for (const v of viz.get(u)) if (bd + GR < dist[v]) { dist[v] = bd + GR; de[v] = u; } }
  let n = dist[f0] + ate(B, B.a[0], B.a[1]) < dist[f1] + ate(B, B.a[2], B.a[3]) ? f0 : f1; const out = [[B.x, B.z]];
  for (let k = 0; n >= 0 && k < N; k++) { out.push(xy(n)); n = de[n]; }
  out.push([A.x, A.z]); return out.reverse();
}

// --- montar ---
let conesPool = null, noivaM = null, caixaP = null, ZONA = null;
function fazZona() {
  const g = new THREE.Group(), cil = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); cil.translate(0, 0.5, 0);
  const cor = new Float32Array(cil.attributes.position.count * 3); for (let i = 0; i < cor.length / 3; i++) { const k = cil.attributes.position.getY(i) > 0.5 ? 0 : 1; cor[i * 3] = 1.1 * k; cor[i * 3 + 1] = 0.36 * k; cor[i * 3 + 2] = 0.66 * k; }
  cil.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  g.add(new THREE.Mesh(cil, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })));
  const an = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 1.3), side: THREE.DoubleSide, transparent: true, depthWrite: false })); an.rotation.x = -Math.PI / 2; an.position.y = 0.06; g.add(an);
  g.visible = false; cena.add(g); return g;
}
const poeEm = (g, m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };   // (o add do three devolve o grupo, não a malha)
function fazCone() {
  const g = new THREE.Group(), l = MAT.plastico('#FF6A1F', 0.55), b = MAT.plastico('#F6F1EA', 0.5);
  poeEm(g, malha(new THREE.BoxGeometry(0.46, 0.05, 0.46), l), 0, 0.025, 0);
  for (const [y0, y1, m] of [[0.05, 0.28, l], [0.28, 0.44, b], [0.44, 0.58, l], [0.58, 0.68, b], [0.68, 0.8, l]]) { const r = y => 0.17 - y * 0.165, h = y1 - y0; poeEm(g, malha(new THREE.CylinderGeometry(r(y1), r(y0), h, 14), m), 0, y0 + h / 2, 0); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}
function fazNoiva() {
  TIPOS.noiva = { nome: 'Noiva', alt: 1.68, vel: 1, pele: '#D9A47C', cab: '#3A2418', camisa: '#FBF7F2', calca: '#FBF7F2', sapato: '#FBF7F2', item: null, peso: 0, falas: [] }; MULHER.noiva = 1; CORTE_CABELO.noiva = 'preso';
  const g = fazPessoa('noiva'), U = g.userData, k = U.k, pano = MAT.tecido('#FBF7F2').clone(); pano.side = THREE.DoubleSide;
  const pts = [[0.15, 1.02], [0.19, 0.92], [0.27, 0.6], [0.4, 0.22], [0.5, 0.02]].map(([r, y]) => new THREE.Vector2(r * k, y * k)), saia = malha(new THREE.LatheGeometry(pts, 28), pano); g.add(saia);
  const veu = new THREE.Mesh(new THREE.PlaneGeometry(0.34 * k, 0.75 * k, 6, 8), new THREE.MeshStandardMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.6, side: THREE.DoubleSide, roughness: 0.9 })); veu.geometry.translate(0, -0.34 * k, 0); veu.position.set(0, 0.09 * k, -0.12 * k); U.cabeca.add(veu);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); U.saia = saia; U.veu = veu; delete TIPOS.noiva; g.visible = false; cena.add(g); return g;
}
function fazCaixaPastel() {
  const g = new THREE.Group(), p = MAT.comida ? MAT.comida('#E8B060', 0.6) : MAT.plastico('#E8B060', 0.6);
  poeEm(g, malha(new THREE.BoxGeometry(0.9, 0.16, 0.7), MAT.plastico('#FF8FB8', 0.6)), 0, 0.08, 0);
  const ps = []; for (let i = 0; i < 12; i++) { const b = malha(new THREE.BoxGeometry(0.17, 0.07, 0.15), p); b.position.set((i % 4 - 1.5) * 0.21, 0.19, (Math.floor(i / 4) - 1) * 0.21); b.rotation.y = (i * 0.7) % 0.5 - 0.25; g.add(b); ps.push(b); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.userData.ps = ps; g.visible = false; cena.add(g); return g;
}
const PINTADO = { c: null, cor: null };
function pintaCarro(c, cor) { const o = CARRO.modelos[c.mod].oL; o.setColorAt(c.slot, cor); o.instanceColor.needsUpdate = true; }
function comecaCarro(M2) {
  const d = M2.d, P = S.p; M2.rel = false; M2.carro = null; M2.gps = null; M2.gpsT = 0; M2.bat = 0;
  if (!ZONA) ZONA = fazZona();
  if (d.tipo === 'pista') {
    const paradas = [[6, -288], [144, -288], [144, -500], [-144, -500], [-144, -288], [-54, -200]]; let pts = [];
    for (let i = 1; i < paradas.length; i++) { const r = rota(...paradas[i - 1], ...paradas[i]); pts.push(...(i > 1 ? r.slice(1) : r)); }
    // um arco por esquina, sem repetir e sem ficar colado no anterior
    M2.pts = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 40).map(([x, z]) => V3(x, 2.1, z)); M2.i = 0;
  }
  if (d.tipo === 'frete') { const L = LUGARES; M2.alvos = [L.catedral, L.bosque, L.zerao, L.gleba].map(l => ({ ...pontoRua(l.cx, l.cz, 20), nome: l.nome, ok: false })); M2.inteiros = d.n; if (!caixaP) caixaP = fazCaixaPastel(); caixaP.userData.ps.forEach(b => { b.visible = true; }); }
  if (d.tipo === 'noiva') {
    if (!noivaM) noivaM = fazNoiva();
    const g = pontoRua(LUGARES.gleba.cx, LUGARES.gleba.cz, 20), l = g.h ? [0, Math.sign(LUGARES.gleba.cz - g.z) || 1] : [Math.sign(LUGARES.gleba.cx - g.x) || 1, 0];
    andaQ.p.set(g.x + l[0] * 6.6, 0.3, g.z + l[1] * 6.6); colide(andaQ, 0.4, 1.5, true); M2.busca = g; M2.pe = { x: andaQ.p.x, z: andaQ.p.z, y: baseChao(andaQ.p.x, andaQ.p.z), ang: Math.atan2(-l[0], -l[1]) }; M2.fim = pontoRua(LUGARES.catedral.cx, LUGARES.catedral.cz, 20);
  }
  if (d.tipo === 'picape') {
    const pk = carros.filter(c => c.mod === 2 && !c.mao).map(c => [Math.abs(Math.hypot(c.x - P.p.x, c.z - P.p.z) - 170), c]).sort((a, b) => a[0] - b[0])[0][1];
    M2.alvoC = pk; M2.vmax = pk.vmax; pk.vmax = 4.5; PINTADO.c = pk; PINTADO.cor = pk.cor; pintaCarro(pk, new THREE.Color('#F5B81E')); M2.fim = { ...pontoRua(-400, -110, 20), nome: 'Desmanche' };
  }
  if (d.tipo === 'boliche') {
    if (!conesPool) conesPool = Array.from({ length: d.n }, () => { const m = fazCone(); m.visible = false; cena.add(m); return m; });
    const [cx, cz] = LOCAL_BOLICHE; M2.cones = [];
    for (const [ox, oz, g] of [[-20, 2, 0], [2, 12, 0], [18, -6, 0]]) for (let f = 0; f < 3; f++) for (let k = 0; k <= f; k++) M2.cones.push({ x: cx + ox + f * 1.5, z: cz + oz + (k - f / 2) * 1.7 });
    M2.cones.forEach((c, i) => { c.y = baseChao(c.x, c.z); c.m = conesPool[i]; c.m.visible = true; c.m.rotation.set(0, i, 0); c.m.position.set(c.x, c.y, c.z); c.v = null; });
  }
  if (S.carro) entrouMissao(S.carro);
}
function limpaMissaoCarro(M2) {
  if (ZONA) ZONA.visible = false; if (caixaP) caixaP.visible = false; if (noivaM) noivaM.visible = false;
  if (M2.cones) M2.cones.forEach(c => { c.m.visible = false; });
  if (PINTADO.c) { pintaCarro(PINTADO.c, PINTADO.cor); PINTADO.c.vmax = M2.vmax || 11; PINTADO.c = null; }
}
// o macaco entrou num carro no meio da missão
function entrouMissao(c) {
  const M2 = S.missao; if (!M2 || !M2.d.carro) return; const d = M2.d;
  if (d.tipo === 'picape') { if (c !== M2.alvoC) return; c.dano = 0; }
  else if (d.tipo === 'noiva' ? !M2.fase || M2.carro : d.tipo === 'frete' ? M2.carro : false) { M2.rel = true; return; }   // a carga fica no carro dela
  M2.carro = c; M2.rel = true; M2.gpsT = 0; if (d.tipo === 'picape') { M2.fase = 1; toast('É ela! Agora <b>leva inteira pro desmanche</b>.', 2.6); }
}
// o carro que ele precisa pegar agora (null se já tá no certo)
function carroQueFalta(M2) {
  const t = M2.d.tipo, com = (t === 'frete' || t === 'picape' || (t === 'noiva' && M2.fase === 1)) && M2.carro;
  if (t === 'picape' && !M2.carro) return S.carro === M2.alvoC ? null : M2.alvoC;
  if (com) return S.carro === M2.carro ? null : M2.carro;
  if (S.carro) return S.carro.dano >= DIRIGE.pifa ? carroLivre(S.carro) : null;
  return carroLivre();
}
let livreC = null, livreT = -9;
function carroLivre(menos) {
  if (S.tempoReal - livreT < 0.5 && livreC && livreC !== menos) return livreC; livreT = S.tempoReal; let bd = 1e9; livreC = null;
  for (const c of carros) { if (c === menos || c.afunda > 0 || (c.mao && c.dano >= DIRIGE.pifa)) continue; const d = Math.hypot(c.x - S.p.p.x, c.z - S.p.p.z) * (c.mao ? 0.6 : 1); if (d < bd) { bd = d; livreC = c; } }
  return livreC;
}
// pra onde ele vai agora: { x, z, y, txt, zona } (serve pro marcador, pro GPS e pra coluna de luz)
function alvoCarro(M2) {
  const t = M2.d.tipo, f = carroQueFalta(M2), P = S.p.p;
  if (f) return { x: f.x, z: f.z, y: 2.2, carro: true, txt: t === 'picape' && !M2.carro ? 'Picape amarela' : M2.carro ? 'Teu carro' : 'Carro' };
  if (t === 'pista') { const p = M2.pts[M2.i]; return p && { x: p.x, z: p.z, y: 3, txt: `${M2.i + 1}/${M2.pts.length}` }; }
  if (t === 'frete') { let m = null, bd = 1e9; for (const a of M2.alvos) if (!a.ok) { const d = Math.hypot(a.x - P.x, a.z - P.z); if (d < bd) { bd = d; m = a; } } return m && { x: m.x, z: m.z, y: 2.4, txt: m.nome, zona: 6.6, a: m }; }
  if (t === 'noiva') { const a = M2.fase ? M2.fim : M2.busca; return { x: a.x, z: a.z, y: 2.4, txt: M2.fase ? 'Catedral' : 'Noiva', zona: 6.6 }; }
  if (t === 'picape') return { x: M2.fim.x, z: M2.fim.z, y: 2.4, txt: 'Desmanche', zona: 6.6 };
  if (t === 'boliche') { let m = null, bd = 1e9; for (const c of M2.cones) if (!c.v) { const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < bd) { bd = d; m = c; } } return m && { x: m.x, z: m.z, y: 1.4, txt: `${M2.conta}/${M2.d.n}` }; }
  return null;
}
function objetivoCarro(M2) {
  const t = M2.d.tipo, f = carroQueFalta(M2);
  if (f) return t === 'picape' && !M2.carro ? 'Pega a picape amarela' : M2.carro && t !== 'pista' && t !== 'boliche' ? 'Volta pro carro' : 'Arruma um carro';
  if (t === 'pista') return `Arco ${M2.i + 1} de ${M2.pts.length}`;
  if (t === 'frete') return `${M2.alvos.filter(a => !a.ok).length} clientes · ${M2.inteiros} pastéis inteiros`;
  if (t === 'noiva') return M2.fase ? `Leva a noiva pra Catedral${M2.bat ? ` · ${M2.bat} de 4 pancadas` : ''}` : 'Busca a noiva na Gleba';
  if (t === 'picape') return `Leva pro desmanche · ${Math.max(0, Math.round(100 - S.carro.dano / 0.6))}% inteira`;
  return `${M2.conta} de ${M2.d.n} cones`;
}
// levou uma pancada dirigindo (vem do rodaCarro; f em m/s)
function bateuMissao(c, f) {
  const M2 = S.missao; if (!M2 || !M2.d.carro || c !== M2.carro || f < 4.5) return; const t = M2.d.tipo;
  if (S.tempoReal - (M2.ultBat || -9) < 0.7) return; M2.ultBat = S.tempoReal;
  if (t === 'frete') { const q = Math.min(M2.inteiros, f > 11 ? 3 : f > 7.5 ? 2 : 1); for (let i = 0; i < q; i++) { M2.inteiros--; caixaP.userData.ps[M2.inteiros].visible = false; } est.solta(c.x, c.y + 1.7, c.z, 14, { cor: ['#E8B060', '#F5D9A0', '#B9793A'], espalha: 3, vida: 0.8, tam: 0.07, g: 9, forma: 2 }, S.tempoReal); flutua(c.x, c.y + 2, c.z, `-${q} ${q > 1 ? 'pastéis' : 'pastel'}`, true); if (M2.inteiros <= 0) falha('Não sobrou um pastel inteiro.'); }
  if (t === 'noiva' && M2.fase === 1) { M2.bat++; fala(noivaM, ['Meu véu!', 'Cuidado com o vestido!', 'Mais uma dessas e eu desço!', ''][M2.bat - 1] || 'Chega!', '', 2.4, 1.9); Som.fala(300, 4, true); if (M2.bat >= 4) falha('A noiva desceu e foi a pé.'); }
}
// parou do lado do lugar certo
const chegouCarro = (a, r) => S.carro && Math.abs(S.carro.vel) < 2 && Math.hypot(S.carro.x - a.x, S.carro.z - a.z) < r;
function passoMissaoCarro(dt) {
  const M2 = S.missao, d = M2.d, t = d.tipo, c = S.carro;
  if (M2.carro && (t === 'frete' || t === 'picape' || (t === 'noiva' && M2.fase === 1))) {
    if (M2.carro.afunda > 0) return falha(t === 'noiva' ? 'A noiva saiu nadando do Igapó.' : 'Foi tudo pro fundo do Igapó.');
    if (t === 'picape' ? M2.carro.dano >= 60 : M2.carro.dano >= DIRIGE.pifa) return falha(t === 'picape' ? 'A picape virou sucata antes da hora.' : 'O carro pifou no caminho.');
  }
  if (t === 'pista' && c) {
    const p = M2.pts[M2.i];
    if (Math.hypot(c.x - p.x, c.z - p.z) < 7) {
      M2.i++; M2.gpsT = 0; Som.argola(M2.i - 1); est.solta(p.x, 2, p.z, 26, { cor: ['#F5C02E', '#FFFFFF', '#FF8FB8'], espalha: 6, vida: 0.8, tam: 0.1, g: 3, forma: 3 }, S.tempoReal);
      if (M2.i >= M2.pts.length) return completa(d);
    }
  }
  if (t === 'frete' && c && c === M2.carro) {
    for (const a of M2.alvos) if (!a.ok && chegouCarro(a, 7)) {
      a.ok = true; M2.gpsT = 0; Som.guarda(2); Som.argola(M2.alvos.filter(q => q.ok).length); flutua(c.x, c.y + 2, c.z, 'Entregue!');
      if (M2.alvos.every(q => q.ok)) { const v = M2.inteiros * 9; S.total += v; M2.extra = `Chegaram ${M2.inteiros} de ${d.n} pastéis inteiros: <b>${reais(v)}</b>.`; return completa(d); }
    }
  }
  if (t === 'noiva' && c) {
    if (!M2.fase && chegouCarro(M2.busca, 7) && c.dano < DIRIGE.pifa) { M2.fase = 1; M2.carro = c; M2.gpsT = 0; Som.porta(); fala(noivaM, 'Corre, macaco, que o padre não espera!', '', 3, 1.9); Som.fala(300, 5, false); }
    else if (M2.fase === 1 && c === M2.carro && chegouCarro(M2.fim, 7)) { M2.extra = M2.bat ? 'O vestido chegou meio amassado, mas chegou.' : 'Nem uma pancada. Ela jogou o buquê pra você.'; return completa(d); }
  }
  if (t === 'picape' && c && c === M2.carro && chegouCarro(M2.fim, 7)) { const q = Math.round(100 - c.dano / 0.6), v = q * 2; S.total += v; M2.extra = `Chegou ${q}% inteira: <b>${reais(v)}</b>.`; saiDoCarro(); c.travado = true; return completa(d); }
  if (t === 'boliche') {
    for (const k of M2.cones) {
      if (!k.v) {
        if (!c || Math.abs(c.vel) < 1 || longeDoCarro(c, k.x, k.z) > 0.2) continue;
        const v2 = Math.hypot(c.vx, c.vz), s = (k.x - c.x) * c.fz - (k.z - c.z) * c.fx; k.v = V3(c.vx * 1.15 + c.fz * s * 1.6, 2.5 + v2 * 0.22, c.vz * 1.15 - c.fx * s * 1.6); k.g = 5 + Math.random() * 9;
        M2.conta++; Som.pega(0.6); Som.argola(M2.conta % 10); vibra(12); M2.gpsT = 0;
        if (M2.conta >= d.n) { M2.acabou = 0.8; }
      } else if (k.v.lengthSq() > 0.02) {
        k.v.y -= 16 * dt; k.x += k.v.x * dt; k.z += k.v.z * dt; k.y += k.v.y * dt; const h = baseChao(k.x, k.z) + 0.16;
        if (k.y < h) { k.y = h; k.v.y = Math.abs(k.v.y) > 1.5 ? -k.v.y * 0.35 : 0; k.v.x *= 0.7; k.v.z *= 0.7; k.g *= 0.55; }
        k.m.position.set(k.x, k.y, k.z); if (k.y > h + 0.02) { k.m.rotation.x += k.g * dt; k.m.rotation.z += k.g * 0.6 * dt; } else { k.m.rotation.x += (Math.PI / 2 - k.m.rotation.x % TAU) * Math.min(1, dt * 10); k.m.rotation.z *= 1 - Math.min(1, dt * 10); }
      }
    }
    if (M2.acabou > 0 && (M2.acabou -= dt) <= 0) return completa(d);
  }
}
// --- desenhar ---
function desenhaMissaoCarro(M2, t) {
  const tp = M2.d.tipo, a = alvoCarro(M2);
  ZONA.visible = !!(a && a.zona); if (ZONA.visible) { ZONA.position.set(a.x, 0.02, a.z); ZONA.scale.set(a.zona, 3.2 + Math.sin(t * 3) * 0.4, a.zona); }
  if (tp === 'pista') for (let k = 0; k < 3; k++) { const i = M2.i + k, m = aneis[k]; if (i >= M2.pts.length) break; const p = M2.pts[i], ant = i ? M2.pts[i - 1] : S.p.p, px = p.x - ant.x, pz = p.z - ant.z; m.visible = true; m.position.copy(p); m.lookAt(p.x + px, p.y, p.z + pz); m.scale.setScalar((k ? 1.9 : 2.1) + Math.sin(t * 6) * 0.05); }
  const c = M2.carro;
  if (tp === 'frete') { caixaP.visible = !!c; if (c) { const h = CARRO.perfil[c.mod][8]; caixaP.position.set(c.x, c.y + h, c.z); caixaP.rotation.set(c.inc || 0, c.ang, c.rola || 0, 'YXZ'); } }
  if (tp === 'noiva') {
    const g = noivaM, U = g.userData, dentro = M2.fase === 1 && c; g.visible = true; U.saia.visible = !dentro; U.pernas.forEach(p => { p.p.visible = !dentro; });
    posePessoa(g, { estado: 'para', temItem: false, vel: 1, fase: 0 }, t); U.veu.rotation.x = dentro ? clamp(-0.4 - Math.abs(c.vel) * 0.07, -1.4, 0) + Math.sin(t * 17) * 0.08 : 0.08 + Math.sin(t * 2) * 0.04;
    if (dentro) { const l = -(CARRO.meia[c.mod][1] - 0.3), b = DIRIGE.banco[c.mod]; g.position.set(c.x + c.fz * l + c.fx * b, c.y + DIRIGE.janela[c.mod] - 0.98, c.z - c.fx * l + c.fz * b); g.rotation.y = c.ang; U.bracos[0].a.rotation.set(-2.7 + Math.sin(t * 9) * 0.25, 0, -0.25); }
    else { g.position.set(M2.pe.x, M2.pe.y, M2.pe.z); g.rotation.y = M2.pe.ang; U.bracos[1].a.rotation.set(-2.8, 0, 0.3 + Math.sin(t * 7) * 0.3); }
  }
}
// o risco do GPS no mapinha (x já tá no mundo, com o macaco na origem)
function gpsNoMapa(x, esc, k, M2) {
  const P = S.p.p, a = alvoCarro(M2); if (!a) return;
  if (!M2.gps || S.tempoReal - M2.gpsT > 0.7 || S.tempoReal < M2.gpsT) { M2.gps = rota(P.x, P.z, a.x, a.z); M2.gpsT = S.tempoReal; }
  const linha = (cor, w) => { x.strokeStyle = cor; x.lineWidth = w * k / esc; x.beginPath(); M2.gps.forEach(([px, pz], i) => x[i ? 'lineTo' : 'moveTo'](px - P.x, pz - P.z)); x.stroke(); };
  x.lineJoin = x.lineCap = 'round'; linha('#1B1416', 6); linha('#FF4F9A', 3.4);
}
