// ===== o que não aparece não é desenhado, e o que aparece longe é desenhado barato =====
// - Espalhamento instanciado (instance scattering): o capim seco, as florzinhas e as pétalas de ipê caídas são
//   milhares de cópias da mesma peça, em blocos de 40 m. Cada bloco é um InstancedMesh só (uma chamada de desenho)
//   e só os blocos perto do macaco ficam ligados. As cópias são sorteadas embaralhadas, então pra ter menos capim
//   no celular basta desenhar as primeiras N (a densidade cai por igual).
// - LOD (level of detail): a árvore perto tem centenas de ramos de flor; longe fica um em cada quatro (maiores) e os galhos
//   grossos com 4 lados. A platibanda, a caixa d'água e as sacadas da Gleba somem longe.
// - Frustum culling: o three já não desenha o que tá fora da câmera; aqui cada bloco e cada trecho tem a esfera
//   de contorno certa pra isso valer.
// - Occlusion culling: a gente atrás de um prédio (visto da câmera) não é desenhada. Um raio da câmera até a cabeça
//   e até o pé de cada um passa pela grade dos prédios altos; se os dois batem, ele some. Testa uns 30 por quadro.
const VENTO = { uVentoT: { value: 0 } };
function comVento(mat, forca) {
  return encadeia(mat, sh => {
    sh.uniforms.uVentoT = VENTO.uVentoT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uVentoT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec3 b = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        float s = sin(uVentoT * 2.1 + b.x * 0.31 + b.z * 0.27) + 0.5 * sin(uVentoT * 3.7 + b.x * 0.9 + b.z * 0.4);
        transformed.xz += vec2(0.7, 0.45) * s * max(position.y, 0.0) * ${forca.toFixed(3)}; }
      #endif`);
  }, 'vento');
}
// ---- as peças ----
function geoDe(p, n, c) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; }
function geoTufo() {
  // seis folhas de capim seco, cada uma um triângulo fino que sai do pé e deita pra fora
  const p = [], n = [], c = [], r = rng(31);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + r() * 0.6, h = 0.16 + r() * 0.26, d = 0.05 + r() * 0.12, w = 0.03;
    const bx = Math.cos(a) * 0.035, bz = Math.sin(a) * 0.035, tx = bx + Math.cos(a) * d, tz = bz + Math.sin(a) * d, px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    p.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, h, tz);
    for (let k = 0; k < 3; k++) n.push(Math.cos(a) * 0.35, 0.92, Math.sin(a) * 0.35);
    c.push(0.78, 0.7, 0.58, 0.78, 0.7, 0.58, 1, 0.97, 0.9);
  }
  return geoDe(p, n, c);
}
function geoFlor() {
  // o cabinho cor de palha e as cinco pétalas abertas viradas pro céu, com o miolo amarelo
  const p = [], n = [], c = [], h = 0.2;
  p.push(-0.008, 0, 0, 0.008, 0, 0, 0, h, 0); for (let k = 0; k < 3; k++) { n.push(0, 0, 1); c.push(0.7, 0.58, 0.36); }
  for (let i = 0; i < 5; i++) {
    const a0 = i / 5 * TAU, a1 = a0 + TAU / 10, a2 = a0 + TAU / 5;
    p.push(0, h, 0, Math.cos(a0) * 0.05, h + 0.01, Math.sin(a0) * 0.05, Math.cos(a1) * 0.085, h + 0.02, Math.sin(a1) * 0.085);
    p.push(0, h, 0, Math.cos(a1) * 0.085, h + 0.02, Math.sin(a1) * 0.085, Math.cos(a2) * 0.05, h + 0.01, Math.sin(a2) * 0.05);
    for (let k = 0; k < 6; k++) { n.push(0, 1, 0); c.push(...(k % 3 === 0 ? [1, 0.85, 0.35] : [1, 1, 1])); }
  }
  return geoDe(p, n, c);
}
function geoPetala() {
  // a pétala caída: um losango deitado no chão
  return geoDe([-0.06, 0, 0, 0, 0, -0.035, 0.06, 0, 0, -0.06, 0, 0, 0.06, 0, 0, 0, 0, 0.035], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [1, 1, 1, 0.9, 0.9, 0.9, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.9, 0.9]);
}
// ---- onde dá pra nascer capim ----
function soloLivre(x, z) {
  const zn = ZONAS(Math.floor(x / GR), Math.floor(z / GR));
  if (!PARQUE(zn) || zn === 'catedral') return false;
  if (noAsfalto(x, z) || naAgua(x, z) || naAgua(x + 1.5, z) || naAgua(x - 1.5, z) || naAgua(x, z + 1.5) || naAgua(x, z - 1.5)) return false;
  if (baseChao(x, z) > 0.05) return false;
  let livre = true;
  FIS.perto(x, z, 0.6, (o, t) => {
    if (!livre) return;
    if (t === 'b') { if (o.y1 > 0.05 && o.tipo !== 'borda' && x > o.x0 - 0.4 && x < o.x1 + 0.4 && z > o.z0 - 0.4 && z < o.z1 + 0.4) livre = false; }
    else if (t === 'c' && Math.hypot(x - o.x, z - o.z) < o.r + 0.3) livre = false;
  });
  if (!livre) return false;
  const L = LUGARES;
  if (zn === 'arthur') for (const [ax, az, bx, bz] of L.arthur.trilhas) { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 2.2) return false; }
  if (zn === 'zerao') {
    const e = (a, b) => ((x - 36) / a) ** 2 + ((z - 72) / b) ** 2;
    if (e(92, 56) < 1.02 && e(82, 46) > 0.98) return false;
    for (let k = 0; k < 3; k++) if (Math.abs(x - (6 + k * 30)) < 9.6 && Math.abs(z - 72) < 15.6) return false;
  }
  if (zn === 'estadio' && Math.abs(x) < 54 && Math.abs(z + 396) < 36) return false;
  return true;
}
// ---- os blocos espalhados ----
const ESP = { blocos: [], tam: 40, mats: null, geos: null, ult: -99 };
const PALHA = ['#D9B25A', '#C99A45', '#E6C77A', '#B8893A', '#E0BC6A', '#CFA050'].map(h => new THREE.Color(h));
const FLORES = ['#FF8FB8', '#FFFFFF', '#F5C02E', '#C9A0FF', '#FF6A4A'].map(h => new THREE.Color(h));
function espalha() {
  ESP.geos = { tufo: geoTufo(), flor: geoFlor(), petala: geoPetala() };
  const base = { roughness: 0.95, vertexColors: true, side: THREE.DoubleSide };
  ESP.mats = { tufo: comVento(new THREE.MeshStandardMaterial(base), 0.5), flor: comVento(new THREE.MeshStandardMaterial({ ...base, roughness: 0.7 }), 0.35), petala: comGrao(new THREE.MeshStandardMaterial({ ...base, roughness: 0.8 }), { esc: 60, rel: 0.25, asp: 0.3 }) };
  comSSS(ESP.mats.tufo, '#FFE6B0', 0.25);   // o capim fino contra o sol também acende
  const r = rng(4242), T = ESP.tam, mapa = new Map();
  const bloco = (x, z) => { const k = Math.floor(x / T) + ',' + Math.floor(z / T); let b = mapa.get(k); if (!b) { b = { x: (Math.floor(x / T) + 0.5) * T, z: (Math.floor(z / T) + 0.5) * T, tufo: [], flor: [], petala: [] }; mapa.set(k, b); } return b; };
  // o capim e as flores: uma grade com sorteio dentro de cada casinha (nem fileira, nem aglomerado)
  const passo = 1.2, mancha = fbmT(77, 3, 3);
  for (let x = -MAPA + 2; x < MAPA - 2; x += passo) for (let z = -MAPA + 2; z < MAPA - 2; z += passo) {
    const px = x + r() * passo, pz = z + r() * passo;
    if (!soloLivre(px, pz)) continue;
    const m = mancha((px + MAPA) / (MAPA * 2) * 4 % 1, (pz + MAPA) / (MAPA * 2) * 4 % 1);
    if (r() > 0.35 + m * 0.9) continue;     // em mancha: tem lugar com mais capim e lugar mais pelado
    const b = bloco(px, pz);
    b.tufo.push([px, pz, 0.6 + r() * 0.6, r() * TAU, PALHA[(r() * PALHA.length) | 0]]);
    if (r() < 0.07) b.flor.push([px + (r() - 0.5), pz + (r() - 0.5), 0.8 + r() * 0.5, r() * TAU, FLORES[(r() * FLORES.length) | 0]]);
  }
  // as pétalas caídas embaixo de cada ipê, da cor da copa dele
  for (const [x, z, e, cor] of cid.arvores) {
    const n = Math.round(9 * e);
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 2.4 * e, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (noAsfalto(px, pz) || naAgua(px, pz)) continue;
      bloco(px, pz).petala.push([px, pz, 0.8 + r() * 0.6, r() * TAU, cor]);
    }
  }
  // cada bloco vira três InstancedMesh, com a ordem embaralhada (pra cortar a densidade cortando o fim)
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = V0(), pv = V0(), eixo = new THREE.Vector3(0, 1, 0), cor = new THREE.Color();
  for (const [, b] of mapa) {
    for (const k of ['tufo', 'flor', 'petala']) {
      const L = b[k]; if (!L.length) { b[k] = null; continue; }
      for (let i = L.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [L[i], L[j]] = [L[j], L[i]]; }
      const o = new THREE.InstancedMesh(ESP.geos[k], ESP.mats[k], L.length);
      L.forEach(([x, z, s, rot, c], i) => {
        q.setFromAxisAngle(eixo, rot); sv.setScalar(s); pv.set(x, baseChao(x, z) + (k === 'petala' ? 0.014 : 0), z);
        mx.compose(pv, q, sv); o.setMatrixAt(i, mx);
        cor.copy(c); if (k === 'petala') cor.multiplyScalar(0.85 + r() * 0.2); o.setColorAt(i, cor);
      });
      o.computeBoundingSphere(); o.receiveShadow = true; o.castShadow = false; o.visible = false;
      o.userData.total = L.length;
      cena.add(o); b[k] = o;
    }
    ESP.blocos.push(b);
  }
  return ESP.blocos.reduce((s, b) => s + ['tufo', 'flor', 'petala'].reduce((t, k) => t + (b[k] ? b[k].userData.total : 0), 0), 0);
}
// ---- o occlusion culling: a grade dos prédios altos ----
const OCL = { cel: 24, grade: new Map(), marca: 0, vez: 0, testes: 0, tapados: 0 };
function poeOclusores() {
  for (const b of FIS.caixas) {
    if (!(b.tipo === 'predio' || b.tipo === 'catedral' || b.tipo === 'torre') || b.y1 < 8) continue;
    for (let i = Math.floor(b.x0 / OCL.cel); i <= Math.floor(b.x1 / OCL.cel); i++) for (let j = Math.floor(b.z0 / OCL.cel); j <= Math.floor(b.z1 / OCL.cel); j++) {
      const k = i + ',' + j; let l = OCL.grade.get(k); if (!l) OCL.grade.set(k, l = []); l.push(b);
    }
  }
}
function cruzaCaixa(b, ax, ay, az, dx, dy, dz) {
  let t0 = 0, t1 = 1;
  const eixo = (a, d, mn, mx) => { if (Math.abs(d) < 1e-9) return a > mn && a < mx; let ta = (mn - a) / d, tb = (mx - a) / d; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); return t0 <= t1; };
  return eixo(ax, dx, b.x0, b.x1) && eixo(ay, dy, b.y0, b.y1) && eixo(az, dz, b.z0, b.z1) && t1 > 0.03 && t0 < 0.97;
}
function tapado(a, bx, by, bz) {
  const dx = bx - a.x, dy = by - a.y, dz = bz - a.z, L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / 8));
  OCL.marca++;
  for (let s = 0; s <= n; s++) {
    const t = s / n, k = Math.floor((a.x + dx * t) / OCL.cel) + ',' + Math.floor((a.z + dz * t) / OCL.cel), l = OCL.grade.get(k);
    if (!l) continue;
    for (const b of l) { if (b._oc === OCL.marca) continue; b._oc = OCL.marca; if (cruzaCaixa(b, a.x, a.y, a.z, dx, dy, dz)) return true; }
  }
  return false;
}
function oclusao() {
  // quem entra no teste: o povo ligado, a guarda e o bando (o macaco do jogador tem a silhueta rosa)
  const lista = [];
  for (const v of povo) if (v.ativo) lista.push([v, v.x, v.y, v.z, v.T && v.T.alt || 1.7]);
  for (const g of guardas) lista.push([g, g.p.x, g.p.y, g.p.z, 1.8]);
  if (!lista.length) return;
  const c = camera.position, n = Math.min(lista.length, 30);
  for (let i = 0; i < n; i++) {
    const [o, x, y, z, h] = lista[(OCL.vez + i) % lista.length];
    if (Math.hypot(x - c.x, z - c.z) < 12) { o.oclu = false; continue; }
    OCL.testes++;
    o.oclu = tapado(c, x, y + h, z) && tapado(c, x, y + 0.3, z);
    if (o.oclu) OCL.tapados++;
  }
  OCL.vez = (OCL.vez + n) % Math.max(1, lista.length);
  for (const g of guardas) g.g.visible = !g.oclu;
}
// ---- por quadro ----
// as distâncias por nível: [leve, médio, bonito]
const LOD_D = { arvore: [36, 60, 95], det: [90, 130, 180], capim: [32, 55, 85], dens: [0.3, 0.65, 1] };
function distCaixa(cx, cz, meia, x, z) { const dx = Math.max(Math.abs(x - cx) - meia, 0), dz = Math.max(Math.abs(z - cz) - meia, 0); return Math.hypot(dx, dz); }
function otimiza(t) {
  VENTO.uVentoT.value = t;
  if (window.__maoSemOtimiza) {   // pros testes: tudo ligado, pra comparar
    for (const l of cid.lods) { l.perto.forEach(o => { o.visible = true; }); l.longe.forEach(o => { o.visible = false; }); l.det.forEach(o => { o.visible = true; }); }
    for (const b of ESP.blocos) for (const k of ['tufo', 'flor', 'petala']) if (b[k]) { b[k].visible = true; b[k].count = b[k].userData.total; }
    for (const v of povo) v.oclu = false;
    for (const g of guardas) g.g.visible = true;
    ESP.ult = -99; return;
  }
  oclusao();
  if (quadroN - ESP.ult < 6) return;
  ESP.ult = quadroN;
  const nv = nivelFx(), c = camera.position, alvo = S.demo ? c : S.p.p, meia = 3 * GR / 2;
  for (const l of cid.lods) {
    const d = distCaixa(l.x, l.z, meia, c.x, c.z), perto = d < LOD_D.arvore[nv];
    l.perto.forEach(o => { o.visible = perto; }); l.longe.forEach(o => { o.visible = !perto; });
    const dd = d < LOD_D.det[nv]; l.det.forEach(o => { o.visible = dd; });
  }
  if (RAMOS_N.nv !== nv) { RAMOS_N.nv = nv; for (const k in FORMAS_ARV) cortaRamos(FORMAS_ARV[k].gC, RAMOS_N.copa[nv]); }
  const R = LOD_D.capim[nv] + ESP.tam * 0.71, dens = LOD_D.dens[nv];
  for (const b of ESP.blocos) {
    const lig = Math.hypot(b.x - alvo.x, b.z - alvo.z) < R;
    for (const k of ['tufo', 'flor', 'petala']) { const o = b[k]; if (!o) continue; o.visible = lig; if (lig) o.count = Math.max(1, Math.round(o.userData.total * (k === 'petala' ? Math.max(dens, 0.5) : dens))); }
  }
}
window.__maoOcl = (ax, ay, az, bx, by, bz) => ({ grade: OCL.grade.size, tapado: tapado({ x: ax, y: ay, z: az }, bx, by, bz) });
