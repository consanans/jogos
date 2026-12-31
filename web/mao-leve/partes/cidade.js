// ===== a cidade: Londrina de bolso, gerada por código =====
// Uns 1 km de lado. x é leste, z é sul (o norte fica pra -z). As ruas são uma grade de 72 m (quadra de
// 56 m + rua de 16 m: 10 de asfalto e 3 de calçada de cada lado). Os lugares tomam o lugar das quadras:
// o Estádio do Café no norte, o Centro com o Calçadão, a Catedral, a Concha e o Bosque, o Zerão, o Lago
// Igapó com a ponte, a Gleba Palhano a oeste do lago e o Parque Arthur Thomas no sudeste, onde mora o bando.
// Além do desenho, sai daqui tudo que a física precisa: as caixas (onde se tromba e onde se pisa), os
// troncos e postes (cilindros que dá pra escalar), a água, e as âncoras (onde o cipó agarra).
const GR = 72, Q0 = 8, ASF = 5, CAL = 0.12, NB = 7;           // grade, recuo da quadra, meia rua de asfalto, altura da calçada
const MAPA = 520;                                              // a cidade vai de -520 a 520
const ZONAS = (i, j) => {
  if (i >= 4 && i <= 6 && j >= 3 && j <= 6) return 'arthur';
  if (i >= -2 && i <= 3 && j >= 2 && j <= 3) return 'igapo';
  if (i >= -1 && i <= 1 && j >= 0 && j <= 1) return 'zerao';
  if (i >= -2 && i <= 1 && j >= -7 && j <= -5) return 'estadio';
  if (i === -1 && j === -3) return 'catedral';
  if (i >= 1 && i <= 2 && j === -3) return 'bosque';
  if (i >= -6 && i <= -3 && j >= 2 && j <= 5) return 'gleba';
  if (i >= -4 && i <= 3 && j >= -4 && j <= -1) return 'centro';
  return 'urbano';
};
const PARQUE = z => z === 'arthur' || z === 'igapo' || z === 'zerao' || z === 'estadio' || z === 'bosque' || z === 'catedral';

// ---------- o montador de geometria: quadriláteros com normal, uv em metros e cor por vértice ----------
class Monta {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  quad(a, b, c, d, n, uv, cor) {
    const o = this.p.length / 3;
    [a, b, c, d].forEach((v, k) => { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[k][0], uv[k][1]); this.c.push(cor[0], cor[1], cor[2]); });
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  tri(a, b, c, n, uv, cor) {
    const o = this.p.length / 3;
    [a, b, c].forEach((v, k) => { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[k][0], uv[k][1]); this.c.push(cor[0], cor[1], cor[2]); });
    this.i.push(o, o + 1, o + 2);
  }
  // a fachada de trim sheet: em cada face, o térreo de loja, um quad por andar (cada um com o seu deslocamento de vão)
  // e a cornija em cima. O v de cada pedaço é o da faixa (TRIM_FAIXAS); o u corre 8 vãos de 3,2 m por volta da textura.
  fachadaTrim(x0, z0, x1, z1, y0, h, cor, estilo, r) {
    const F = TRIM_FAIXAS, VAO = 3.2 * 8, TER = 4.6, AND = 3.2, CORN = 1.3;
    const faces = [[x0, z1, x1, z1, [0, 0, 1]], [x1, z1, x1, z0, [1, 0, 0]], [x1, z0, x0, z0, [0, 0, -1]], [x0, z0, x0, z1, [-1, 0, 0]]];
    for (const [ax, az, bx, bz, nn] of faces) {
      const L = Math.hypot(bx - ax, bz - az), uL = L / VAO;
      const faixa = (ya, yb, k, uo) => { const [v0, v1] = F[k]; this.quad([ax, ya, az], [bx, ya, bz], [bx, yb, bz], [ax, yb, az], nn, [[uo, v0], [uo + uL, v0], [uo + uL, v1], [uo, v1]], cor); };
      const lisa = L < 5.5;   // a parede estreita (encostada no vizinho) fica sem janela
      faixa(y0, Math.min(y0 + TER, h - CORN), lisa ? 'lisa' : 'terreo', ((r() * 8) | 0) / 8);
      let y = y0 + TER;
      for (; y + AND <= h - CORN + 0.01; y += AND) faixa(y, y + AND, lisa ? 'lisa' : estilo, ((r() * 8) | 0) / 8);
      if (h - CORN - y > 0.05) faixa(y, h - CORN, 'lisa', 0);
      faixa(h - CORN, h, 'corn', 0);
    }
  }
  // caixa com uv em metros (um ladrilho = m metros); topo e base opcionais; uo desloca o u (varia a janela)
  caixa(x0, y0, z0, x1, y1, z1, cor, m = 1, o = {}) {
    const W = x1 - x0, H = y1 - y0, D = z1 - z0, uo = o.uo || 0, vo = o.vo || 0;
    const uv = (w, h, a = 0) => [[uo + a / m, vo], [uo + (a + w) / m, vo], [uo + (a + w) / m, vo + h / m], [uo + a / m, vo + h / m]];
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], uv(W, H, 0), cor);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], uv(D, H, W), cor);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], uv(W, H, W + D), cor);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], uv(D, H, 2 * W + D), cor);
    if (!o.semTopo) { const t = o.topo || this; t.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [[x0 / (o.mt || m), z1 / (o.mt || m)], [x1 / (o.mt || m), z1 / (o.mt || m)], [x1 / (o.mt || m), z0 / (o.mt || m)], [x0 / (o.mt || m), z0 / (o.mt || m)]], o.corTopo || cor); }
    if (o.base) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], cor);
  }
  // chão plano (uv pelo mundo, um ladrilho = m metros)
  chao(x0, z0, x1, z1, y, cor, m = 1) {
    this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [[x0 / m, z1 / m], [x1 / m, z1 / m], [x1 / m, z0 / m], [x0 / m, z0 / m]], cor);
  }
  // telhado de duas águas em cima de uma caixa (a cumeeira no comprido)
  duasAguas(x0, z0, x1, z1, y, alto, cor) {
    const ladoX = (x1 - x0) >= (z1 - z0);
    if (ladoX) {
      const zm = (z0 + z1) / 2, L = Math.hypot((z1 - z0) / 2, alto), ny = (z1 - z0) / 2 / L, nz = alto / L;
      const u = (a, b) => [[x0 / 2, a], [x1 / 2, a], [x1 / 2, b], [x0 / 2, b]];
      this.quad([x0 - 0.4, y - 0.2, z1 + 0.5], [x1 + 0.4, y - 0.2, z1 + 0.5], [x1 + 0.4, y + alto, zm], [x0 - 0.4, y + alto, zm], [0, ny, nz], u(0, L / 2), cor);
      this.quad([x1 + 0.4, y - 0.2, z0 - 0.5], [x0 - 0.4, y - 0.2, z0 - 0.5], [x0 - 0.4, y + alto, zm], [x1 + 0.4, y + alto, zm], [0, ny, -nz], u(0, L / 2), cor);
      this.tri([x1, y, z1], [x1, y, z0], [x1, y + alto, zm], [1, 0, 0], [[0, 0], [1, 0], [0.5, 0.5]], cor);
      this.tri([x0, y, z0], [x0, y, z1], [x0, y + alto, zm], [-1, 0, 0], [[0, 0], [1, 0], [0.5, 0.5]], cor);
    } else {
      const xm = (x0 + x1) / 2, L = Math.hypot((x1 - x0) / 2, alto), ny = (x1 - x0) / 2 / L, nx = alto / L;
      const u = (a, b) => [[z1 / 2, a], [z0 / 2, a], [z0 / 2, b], [z1 / 2, b]];
      this.quad([x1 + 0.5, y - 0.2, z1 + 0.4], [x1 + 0.5, y - 0.2, z0 - 0.4], [xm, y + alto, z0 - 0.4], [xm, y + alto, z1 + 0.4], [nx, ny, 0], u(0, L / 2), cor);
      this.quad([x0 - 0.5, y - 0.2, z0 - 0.4], [x0 - 0.5, y - 0.2, z1 + 0.4], [xm, y + alto, z1 + 0.4], [xm, y + alto, z0 - 0.4], [-nx, ny, 0], u(0, L / 2), cor);
      this.tri([x0, y, z1], [x1, y, z1], [xm, y + alto, z1], [0, 0, 1], [[0, 0], [1, 0], [0.5, 0.5]], cor);
      this.tri([x1, y, z0], [x0, y, z0], [xm, y + alto, z0], [0, 0, -1], [[0, 0], [1, 0], [0.5, 0.5]], cor);
    }
  }
  vazio() { return this.i.length === 0; }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}
const C3 = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const BRANCO = [1, 1, 1];

// ---------- o mundo físico: caixas, cilindros, água e âncoras, numa grade de busca rápida ----------
const FIS = {
  cel: 12, caixas: [], cils: [], grade: new Map(), ancs: [], gradeA: new Map(),
  chave(cx, cz) { return cx * 4096 + cz; },
  poeCaixa(x0, y0, z0, x1, y1, z1, o = {}) {
    const b = { x0, y0, z0, x1, y1, z1, escala: o.escala !== false, tipo: o.tipo || 'predio' };
    this.caixas.push(b);
    for (let cx = Math.floor(x0 / this.cel); cx <= Math.floor(x1 / this.cel); cx++)
      for (let cz = Math.floor(z0 / this.cel); cz <= Math.floor(z1 / this.cel); cz++) {
        const k = this.chave(cx, cz); let l = this.grade.get(k); if (!l) { l = { b: [], c: [] }; this.grade.set(k, l); } l.b.push(b);
      }
    return b;
  },
  poeCil(x, z, r, h, o = {}) {
    const c = { x, z, r, h, y0: o.y0 || 0, tipo: o.tipo || 'arvore' };
    this.cils.push(c);
    const k = this.chave(Math.floor(x / this.cel), Math.floor(z / this.cel));
    let l = this.grade.get(k); if (!l) { l = { b: [], c: [] }; this.grade.set(k, l); } l.c.push(c);
    return c;
  },
  poeAnc(x, y, z, tipo) {
    const a = { x, y, z, tipo: tipo || 'galho', id: this.ancs.length };
    this.ancs.push(a);
    const k = this.chave(Math.floor(x / 24), Math.floor(z / 24));
    let l = this.gradeA.get(k); if (!l) { l = []; this.gradeA.set(k, l); } l.push(a);
    return a;
  },
  tiraCil(c) { this.cils.splice(this.cils.indexOf(c), 1); const l = this.grade.get(this.chave(Math.floor(c.x / this.cel), Math.floor(c.z / this.cel))); l.c.splice(l.c.indexOf(c), 1); },
  tiraAnc(a) { const l = this.gradeA.get(this.chave(Math.floor(a.x / 24), Math.floor(a.z / 24))); l.splice(l.indexOf(a), 1); },
  // as caixas e os cilindros num raio (sem repetir)
  perto(x, z, r, fn) {
    const vis = new Set();
    for (let cx = Math.floor((x - r) / this.cel); cx <= Math.floor((x + r) / this.cel); cx++)
      for (let cz = Math.floor((z - r) / this.cel); cz <= Math.floor((z + r) / this.cel); cz++) {
        const l = this.grade.get(this.chave(cx, cz)); if (!l) continue;
        for (const b of l.b) if (!vis.has(b)) { vis.add(b); fn(b, 'b'); }
        for (const c of l.c) fn(c, 'c');
      }
  },
  ancPerto(x, z, r, fn) {
    for (let cx = Math.floor((x - r) / 24); cx <= Math.floor((x + r) / 24); cx++)
      for (let cz = Math.floor((z - r) / 24); cz <= Math.floor((z + r) / 24); cz++) { const l = this.gradeA.get(this.chave(cx, cz)); if (l) for (const a of l) fn(a); }
  },
  // a altura do chão embaixo de um ponto (sem passar da altura y + degrau)
  chao(x, z, y, raio = 0.25, degrau = 0.5) {
    let h = baseChao(x, z);
    this.perto(x, z, raio + 0.1, (o, t) => {
      if (t !== 'b') return;
      if (x > o.x0 - raio * 0.5 && x < o.x1 + raio * 0.5 && z > o.z0 - raio * 0.5 && z < o.z1 + raio * 0.5 && o.y1 <= y + degrau && o.y1 > h) h = o.y1;
    });
    return h;
  },
};
// as ruas que existem: a linha vertical x = k*72 entre z = j*72 e (j+1)*72, e a horizontal z = k*72 entre x = i*72 e (i+1)*72
const RUA_V = {}, RUA_H = {};
const calcadao = (k, i) => k === -2 && i >= -3 && i <= 2;   // o Calçadão: a Av. Paraná, só pra pedestre
function geraRuas() {
  for (let k = -NB; k <= NB; k++) for (let j = -NB; j < NB; j++) {
    const a = k - 1 >= -NB ? ZONAS(k - 1, j) : 'fora', b = k < NB ? ZONAS(k, j) : 'fora';
    let tem = !(a === b && PARQUE(a)) && !(a === 'fora' && PARQUE(b)) && !(b === 'fora' && PARQUE(a));
    if (k === 0 && (j === 2 || j === 3)) tem = true;   // a ponte do Igapó (a Av. Higienópolis)
    if ((a === 'igapo' || b === 'igapo') && !(k === 0)) tem = tem && !(a === 'igapo' && b === 'igapo');
    RUA_V[k + ',' + j] = tem;
  }
  for (let k = -NB; k <= NB; k++) for (let i = -NB; i < NB; i++) {
    const a = k - 1 >= -NB ? ZONAS(i, k - 1) : 'fora', b = k < NB ? ZONAS(i, k) : 'fora';
    RUA_H[k + ',' + i] = !(a === b && PARQUE(a)) && !(a === 'fora' && PARQUE(b)) && !(b === 'fora' && PARQUE(a));
  }
}
function ruaV(x, z) { const k = Math.round(x / GR), j = Math.floor(z / GR); return Math.abs(x - k * GR) < ASF && RUA_V[k + ',' + j] ? k : null; }
function ruaH(x, z) { const k = Math.round(z / GR), i = Math.floor(x / GR); return Math.abs(z - k * GR) < ASF && RUA_H[k + ',' + i] && !calcadao(k, i) ? k : null; }
function noAsfalto(x, z) { return ruaV(x, z) !== null || ruaH(x, z) !== null; }
// a água: o Lago Igapó (comprido, torto, do oeste pro leste) e o laguinho do Arthur Thomas
const IGAPO = [[-128, 196], [-60, 206], [10, 214], [90, 236], [170, 250], [240, 248], [280, 240]];
function distSeg(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1); return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t]; }
const largIgapo = (kk, zc) => Math.min(40 + Math.sin(kk * 2.1) * 9 - sstep(4.5, 6, kk) * 14 - sstep(1.0, 0, kk) * 10, zc - 154, 280 - zc);
function naAgua(x, z) {
  if (x > -140 && x < 292 && z > 150 && z < 282) {
    for (let k = 0; k < IGAPO.length - 1; k++) {
      const [d, t] = distSeg(x, z, IGAPO[k][0], IGAPO[k][1], IGAPO[k + 1][0], IGAPO[k + 1][1]);
      const kk = k + t, zc = lerp(IGAPO[k][1], IGAPO[k + 1][1], t);
      if (d < largIgapo(kk, zc)) return 'igapo';
    }
  }
  if (((x - 410) / 42) ** 2 + ((z - 440) / 26) ** 2 < 1) return 'arthur';
  return null;
}
const NIVEL_AGUA = 0.035;
const noCalcadao = (x, z) => Math.abs(z + 144) < Q0 && x > -216 && x < 216;
function baseChao(x, z) {
  if (Math.abs(x) > MAPA || Math.abs(z) > MAPA) return 0;
  if (naAgua(x, z)) return -1.6;
  if (noCalcadao(x, z)) return CAL + 0.012;
  if (noAsfalto(x, z)) return 0;
  const zn = ZONAS(Math.floor(x / GR), Math.floor(z / GR));
  if (zn === 'catedral') return x > -64 && x < -8 && z > -208 && z < -152 ? CAL + 0.012 : 0.02;
  return PARQUE(zn) ? 0.02 : CAL;
}

// ---------- os lugares: nome, onde, quem dá missão, o esconderijo do bando ----------
const LUGARES = {
  arthur:   { nome: 'Parque Arthur Thomas', sub: 'a casa do bando', cx: 410, cz: 370, r: 120 },
  igapo:    { nome: 'Lago Igapó', sub: 'o cartão-postal', cx: 70, cz: 225, r: 150 },
  zerao:    { nome: 'Zerão', sub: 'Área de Lazer Luigi Borghesi', cx: 36, cz: 72, r: 100 },
  estadio:  { nome: 'Estádio do Café', sub: 'zona norte', cx: 0, cz: -396, r: 120 },
  catedral: { nome: 'Catedral', sub: 'Praça Marechal Floriano', cx: -36, cz: -180, r: 45 },
  calcadao: { nome: 'Calçadão', sub: 'Av. Paraná, desde 1977', cx: -36, cz: -144, r: 60 },
  bosque:   { nome: 'Concha Acústica', sub: 'no Bosque Central', cx: 144, cz: -180, r: 60 },
  gleba:    { nome: 'Gleba Palhano', sub: 'os prédios mais altos', cx: -288, cz: 288, r: 130 },
};
function lugarEm(x, z) {
  let melhor = null, bd = 1e9;
  for (const k in LUGARES) { const L = LUGARES[k], d = Math.hypot(x - L.cx, z - L.cz) / L.r; if (d < 1 && d < bd) { bd = d; melhor = k; } }
  if (!melhor && x > -216 && x < 216 && z > -288 && z < -72) return 'centro';
  return melhor;
}

// ---------- a árvore de rua e de parque: feita no Blender (blender/arvore.py), instanciada por trecho da cidade ----------
// O tronco e os galhos são malha; a copa são centenas de ramos de flor, cada um um cartão com a foto de cachos de ipê
// (a flor também modelada lá). A foto é cinza: a cor vem da instância, então a mesma forma serve pro ipê-amarelo, o
// rosa, o roxo, o branco e o flamboyant (que tem a copa dele, aberta como guarda-chuva).
let FOTO_RAMOS = null;
async function carregaRamos() {
  const im = new Image(); im.src = 'data:image/webp;base64,' + ARVORE_DADOS.foto; await im.decode();
  const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = false; t.flipY = false; t.anisotropy = Math.min(4, ANISO || 1); t.needsUpdate = true;
  FOTO_RAMOS = t; return t;
}
function binB64(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
function geoMadeira(d) {
  const E = ARVORE_DADOS.esc / 32767, g = new THREE.BufferGeometry();
  const p = Float32Array.from(new Int16Array(binB64(d.p)), v => v * E), uv = Float32Array.from(new Int16Array(binB64(d.u)), v => v * E);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(binB64(d.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(binB64(d.i)), 1)); return g;
}
function geoRamos(d, f) {
  const v = new DataView(binB64(d.b)), n = d.n, E = ARVORE_DADOS.esc / 32767, P = new Float32Array(n * 12), N = new Int8Array(n * 12), U = new Float32Array(n * 8), C = new Uint8Array(n * 12), I = new Uint16Array(n * 6);
  const c = V0(), nr = V0(), a = V0(), b = V0(), q = V0(), s = V0(), cima = new THREE.Vector3(0, 1, 0), lado = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    const o = i * 14;
    c.set(v.getInt16(o, true), v.getInt16(o + 2, true), v.getInt16(o + 4, true)).multiplyScalar(E); nr.set(v.getInt8(o + 6), v.getInt8(o + 7), v.getInt8(o + 8)).normalize();
    const g = v.getUint8(o + 9) / 255 * TAU, t = v.getUint8(o + 10) / 200, cel = v.getUint8(o + 11), l = v.getUint8(o + 12) / 255;
    a.crossVectors(Math.abs(nr.y) > 0.9 ? lado : cima, nr).normalize(); b.crossVectors(nr, a);
    for (let k = 0; k < 4; k++) {
      const x = k === 0 || k === 3 ? -1 : 1, y = k < 2 ? -1 : 1, X = x * Math.cos(g) - y * Math.sin(g), Y = x * Math.sin(g) + y * Math.cos(g), j = i * 4 + k;
      q.copy(c).addScaledVector(a, X * t).addScaledVector(b, Y * t); P.set([q.x, q.y, q.z], j * 3);
      // a normal de cada ponta sai do meio da copa: a luz desenha a copa inteira como um volume macio, não cada cartão
      s.set(q.x / f.rx, (q.y - f.centro + 0.35) / f.rz, q.z / f.rx).normalize().multiplyScalar(1.1).add(s.clone().set(nr.x, nr.y, nr.z).multiplyScalar(0.45)).normalize();
      N.set([s.x * 127, s.y * 127, s.z * 127], j * 3);
      U.set([((cel % 2) + (x + 1) / 2) / 2, ((cel >> 1) + (1 - y) / 2) / 2], j * 2);
      const m = lerp(0.42, 1, l); C.set([m * 255, m * lerp(0.86, 0.99, l) * 255, m * lerp(0.94, 0.98, l) * 255], j * 3);   // a sombra puxa pro roxo, nunca pro oliva
    }
    I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true));
  g.setIndex(new THREE.BufferAttribute(I, 1)); g.userData.copa = true; return g;
}
// Quantos ramos entram no desenho e na sombra, por nível. Os ramos vêm em ordem (primeiro a ponta de cada galho),
// então cortar o fim da lista só deixa a copa mais arejada. A sombra é o que mais pesa: vai com uma parte deles.
const RAMOS_N = { nv: 2, copa: [0.7, 0.85, 1], sombra: [0.2, 0.3, 0.45] };
const cortaRamos = (g, f) => g.setDrawRange(0, Math.round(g.index.count / 6 * f) * 6);
function sombraRala(o) {
  o.onBeforeShadow = (r, ob, c, sc, g) => cortaRamos(g, RAMOS_N.sombra[RAMOS_N.nv]);
  o.onAfterShadow = (r, ob, c, sc, g) => cortaRamos(g, RAMOS_N.copa[RAMOS_N.nv]);
  return o;
}
const FORMAS_ARV = {};
function formaArvore(nome) {
  if (FORMAS_ARV[nome]) return FORMAS_ARV[nome];
  const f = ARVORE_DADOS.formas[nome];
  // a sombra que ela faz de longe: uma bola achatada (o mapa grosso da cidade não lê a foto dos ramos)
  const gS = new THREE.IcosahedronGeometry(1, 1); gS.scale(f.rx * 0.92, f.rz * 0.9, f.rx * 0.92); gS.translate(0, f.centro, 0);
  return FORMAS_ARV[nome] = { H: f.H, rx: f.rx, rz: f.rz, centro: f.centro, gT: geoMadeira(f.t), gTl: geoMadeira(f.tl), gC: geoRamos(f.r, f), gCl: geoRamos(f.rl, f), gS };
}
// qual forma: as pequenas da calçada, as grandes do parque, e o vermelho sempre flamboyant. Sai da posição, não do sorteio
const VERMELHO_ARV = new THREE.Color('#E2431F');
function qualForma(x, z, k, cor) { return k && cor.equals(VERMELHO_ARV) ? 'flam' : (k ? 'gde' : 'rua') + (1 + ((Math.abs(Math.round(x * 7.3) + Math.round(z * 3.1)) >> 1) & 1)); }
// o material dos ramos: recorta pela foto, os dois lados com a mesma normal, e a luz do sol atravessa
function matRamos() {
  const m = new THREE.MeshStandardMaterial({ map: FOTO_RAMOS, vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.36, alphaToCoverage: true });
  comSSS(m, '#FFE0A0', 0.8);
  comVento(m, 0.007);
  return encadeia(m, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
    // a folha clara é a que tá de frente: mais lisa e com brilho de cera; a do miolo, fosca
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.98, 0.58, smoothstep(0.1, 0.6, dot(diffuseColor.rgb, vec3(0.33))));')
    // colado na câmera o ramo se desfaz em pontinhos: a câmera passa pela copa sem um cartão tampar a tela
    .replace('#include <alphatest_fragment>', `{ float dv = length(vViewPosition); if (dv < 2.6 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(0.9, 2.6, dv)) discard; }\n#include <alphatest_fragment>`); }, 'ramos');
}

// ---- a luz assada no chão (light baking) ----
// Uma imagem de 1024 x 1024 cobre a cidade inteira (1 m por pixel), feita uma vez no carregamento:
// R = a oclusão (o chão perto da parede e embaixo da copa recebe menos céu; a sombra de contato fica escura e macia)
// G = a luz dos postes à noite (a poça amarela na calçada, até onde a lâmpada de verdade não chega)
// Os materiais do chão leem pela posição no mundo: o resultado é luz de verdade, sem custar nada por quadro.
const LUZ = { tam: 1024, uni: { tLuzMapa: { value: null }, uNoiteLuz: { value: 0 }, uMapaT: { value: MAPA } } };
function borra(a, N, r) {
  // desfoque de caixa separável (soma corrida), duas vezes: fica quase gaussiano
  const t = new Float32Array(N * N);
  for (let it = 0; it < 2; it++) {
    for (let y = 0; y < N; y++) { let s = 0; const o = y * N; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, N - 1)]; for (let x = 0; x < N; x++) { t[o + x] = s / (2 * r + 1); s += a[o + Math.min(N - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
    for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[clamp(y, 0, N - 1) * N + x]; for (let y = 0; y < N; y++) { a[y * N + x] = s / (2 * r + 1); s += t[Math.min(N - 1, y + r + 1) * N + x] - t[Math.max(0, y - r) * N + x]; } }
  }
}
function assaLuz(arvores, postes) {
  const N = LUZ.tam, s = N / (MAPA * 2), oc = new Float32Array(N * N), lz = new Float32Array(N * N);
  const P = v => (v + MAPA) * s;
  const ret = (x0, z0, x1, z1, v) => { for (let y = Math.max(0, P(z0) | 0); y <= Math.min(N - 1, P(z1) | 0); y++) for (let x = Math.max(0, P(x0) | 0); x <= Math.min(N - 1, P(x1) | 0); x++) oc[y * N + x] = Math.max(oc[y * N + x], v); };
  const OCLUI = { predio: 1, casa: 0.9, catedral: 1, torre: 1, arquibancada: 0.8, concha: 0.8, palco: 0.5, ponte: 0.6 };
  for (const b of FIS.caixas) { const k = OCLUI[b.tipo]; if (!k) continue; const m = clamp((b.y1 - b.y0) * 0.12, 0.8, 3.2); ret(b.x0 - m, b.z0 - m, b.x1 + m, b.z1 + m, k); }
  for (const [x, z, e] of arvores) { const r = 2.6 * e; for (let y = P(z - r) | 0; y <= P(z + r); y++) for (let xx = P(x - r) | 0; xx <= P(x + r); xx++) { if (y < 0 || xx < 0 || y >= N || xx >= N) continue; const d = Math.hypot(xx / s - MAPA - x, y / s - MAPA - z) / r; if (d < 1) oc[y * N + xx] = Math.max(oc[y * N + xx], 0.55 * (1 - d * d)); } }
  borra(oc, N, 2);
  for (const [x, z, r0, f] of postes) { const r = r0 || 9; for (let y = P(z - r) | 0; y <= P(z + r); y++) for (let xx = P(x - r) | 0; xx <= P(x + r); xx++) { if (y < 0 || xx < 0 || y >= N || xx >= N) continue; const d = Math.hypot(xx / s - MAPA - x, y / s - MAPA - z) / r; if (d < 1) lz[y * N + xx] += (1 - d) * (1 - d) * (f || 1); } }
  const px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { px[i * 4] = (1 - 0.62 * clamp(oc[i], 0, 1)) * 255; px[i * 4 + 1] = clamp(lz[i], 0, 1) * 255; px[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  LUZ.uni.tLuzMapa.value = t;
  return t;
}
// o material do chão passa a ler a luz assada
function comLuzAssada(mat) {
  return encadeia(mat, sh => {
    Object.assign(sh.uniforms, LUZ.uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoL;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMundoL = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoL; uniform sampler2D tLuzMapa; uniform float uNoiteLuz, uMapaT;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec4 lb = texture2D(tLuzMapa, (vMundoL.xz + uMapaT) / (2.0 * uMapaT));
        float ao = mix(0.5, 1.0, lb.r); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao; reflectedLight.directDiffuse *= mix(1.0, lb.r, 0.3);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.68, 0.38) * lb.g * uNoiteLuz * 1.1; }`);
  }, 'luzAssada');
}

function montaCidade(cena, T) {
  geraRuas();
  const r = rng(2026);
  const M_ = {
    chao: pbr(T, 'gramado', { ns: 0.6 }),
    asfalto: pbr(T, 'asfalto', { ns: 1.0 }),
    calcada: pbr(T, 'calcada', { ns: 0.8, vc: true }),
    pave: pbr(T, 'pave', { ns: 0.9 }),
    predio: pbr(T, 'fachada', { vc: true, emi: true, ns: 0.8 }),
    trim: pbr(T, 'trim', { vc: true, emi: true, ns: 0.35 }),
    teto: pbr(T, 'concreto', { vc: true, ns: 0.6 }),
    telha: pbr(T, 'telha', { vc: true, ns: 1.2 }),
    concreto: pbr(T, 'concreto', { vc: true, ns: 0.8 }),
    madeira: pbr(T, 'madeira', { vc: true }),
    casca: pbr(T, 'casca', { ns: 1.6 }),
    ramos: matRamos(),
    ferro: (() => { const m = pbr(T, 'metal', { metal: true, rough: 1, ns: 0.4, vc: true }); m.color.set('#3A2E34'); return m; })(),
    pista: pbr(T, 'pista', { ns: 0.8 }),
    terra: pbr(T, 'terra', { ns: 1.2 }),
    branco: pbr(T, 'concreto', { ns: 0.5, vc: true }),
  };
  M_.telha.side = THREE.DoubleSide;
  const sombra = o => { o.castShadow = true; o.receiveShadow = true; return o; };
  const TRECHO = 3;   // a cidade é desenhada em trechos de 3 x 3 quadras: o que não tá na frente da câmera nem vai pra placa de vídeo
  const trechos = new Map();
  const trecho = (x, z) => {
    const k = Math.floor((x / GR + NB) / TRECHO) + ',' + Math.floor((z / GR + NB) / TRECHO);
    let t = trechos.get(k);
    if (!t) {
      const [a, b] = k.split(',').map(Number);
      t = { cx: ((a + 0.5) * TRECHO - NB) * GR, cz: ((b + 0.5) * TRECHO - NB) * GR, predio: new Monta(), trim: new Monta(), teto: new Monta(), telha: new Monta(), calcada: new Monta(), asfalto: new Monta(), pave: new Monta(), concreto: new Monta(), det: new Monta(), detc: new Monta(), arv: [[], []], postes: [] };
      trechos.set(k, t);
    }
    return t;
  };

  // --- o chão de capim dourado embaixo de tudo ---
  {
    const g = new THREE.PlaneGeometry(MAPA * 2 + 400, MAPA * 2 + 400, 1, 1); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (MAPA * 2 + 400) / 9, uv.getY(i) * (MAPA * 2 + 400) / 9);
    const m = new THREE.Mesh(g, M_.chao); m.position.y = -0.01; m.receiveShadow = true; cena.add(m);
  }
  // --- ruas, cruzamentos, calçadas e o Calçadão ---
  const CINZA = C3('#E8E0D6');
  for (let k = -NB; k <= NB; k++) for (let j = -NB; j < NB; j++) {
    if (!RUA_V[k + ',' + j]) continue;
    const x = k * GR, z0 = j * GR - ASF, z1 = (j + 1) * GR + ASF, t = trecho(x, j * GR + GR / 2);
    t.asfalto.chao(x - ASF, z0, x + ASF, z1, 0.005, BRANCO, 6);
  }
  for (let k = -NB; k <= NB; k++) for (let i = -NB; i < NB; i++) {
    if (!RUA_H[k + ',' + i]) continue;
    const z = k * GR, x0 = i * GR - ASF, x1 = (i + 1) * GR + ASF, t = trecho(i * GR + GR / 2, z);
    if (calcadao(k, i)) t.pave.chao(i * GR, z - Q0, (i + 1) * GR, z + Q0, CAL + 0.012, BRANCO, 1.5);
    else t.asfalto.chao(x0, z - ASF, x1, z + ASF, 0.006, BRANCO, 6);
  }
  // a quadra (calçada em volta + o miolo), elevada como a calçada; os parques têm o chão deles
  const quadras = [];
  for (let i = -NB; i < NB; i++) for (let j = -NB; j < NB; j++) {
    const z = ZONAS(i, j), x0 = i * GR + ASF, x1 = (i + 1) * GR - ASF, z0 = j * GR + ASF, z1 = (j + 1) * GR - ASF;
    quadras.push({ i, j, z, x0: i * GR + Q0, x1: (i + 1) * GR - Q0, z0: j * GR + Q0, z1: (j + 1) * GR - Q0 });
    if (PARQUE(z)) continue;
    const t = trecho(i * GR + GR / 2, j * GR + GR / 2);
    t.calcada.caixa(x0, 0, z0, x1, CAL, z1, CINZA, 2, { mt: 2 });
  }
  // a faixa de pedestre nos cruzamentos do Centro
  const faixa = new Monta();
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 0; j++) {
    const x = i * GR, z = j * GR;
    const h = RUA_H[j + ',' + (i - 1)] && !calcadao(j, i - 1), v = RUA_V[i + ',' + j];
    for (let s = -3; s <= 3; s++) { if (h) faixa.chao(x - ASF - 3, z + s * 1.2 - 0.4, x - ASF, z + s * 1.2 + 0.4, 0.03, BRANCO, 8); if (v) faixa.chao(x + s * 1.2 - 0.4, z + ASF, x + s * 1.2 + 0.4, z + ASF + 3, 0.03, BRANCO, 8); }
  }
  // a pintura da rua: a faixa amarela tracejada no meio (mão dupla) e a linha de retenção branca antes de cada cruzamento
  const amarela = new Monta(), PASSO = 6, TRACO = 3;
  for (let k = -NB; k <= NB; k++) for (let j = -NB; j < NB; j++) {
    if (!RUA_V[k + ',' + j]) continue;
    const x = k * GR, a = j * GR + ASF, b = (j + 1) * GR - ASF;
    for (let z = a + 6; z + TRACO <= b - 6; z += PASSO) amarela.chao(x - 0.08, z, x + 0.08, z + TRACO, 0.014, BRANCO, 4);
    faixa.chao(x - ASF + 0.35, b - 4.4, x - 0.25, b - 3.95, 0.014, BRANCO, 4); faixa.chao(x + 0.25, a + 3.95, x + ASF - 0.35, a + 4.4, 0.014, BRANCO, 4);
  }
  for (let k = -NB; k <= NB; k++) for (let i = -NB; i < NB; i++) {
    if (!RUA_H[k + ',' + i] || calcadao(k, i)) continue;
    const z = k * GR, a = i * GR + ASF, b = (i + 1) * GR - ASF;
    for (let x = a + 6; x + TRACO <= b - 6; x += PASSO) amarela.chao(x, z - 0.08, x + TRACO, z + 0.08, 0.014, BRANCO, 4);
    faixa.chao(b - 4.4, z + 0.25, b - 3.95, z + ASF - 0.35, 0.014, BRANCO, 4); faixa.chao(a + 3.95, z - ASF + 0.35, a + 4.4, z - 0.25, 0.014, BRANCO, 4);
  }
  const tinta = cor => comTintaGasta(comSujeira(new THREE.MeshStandardMaterial({ color: cor, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'chao'));
  cena.add(quantiza(new THREE.Mesh(faixa.geo(), tinta('#E2DDD4'))));
  cena.add(quantiza(new THREE.Mesh(amarela.geo(), tinta('#D9A62E'))));

  // --- os prédios e as casas, quadra por quadra ---
  // as cores de prédio de cidade de verdade: concreto, bege, areia, tijolo aparente, pastilha cinza (sem lilás nem rosa de maquete)
  const PASTEL = ['#D6D1C8', '#CFC3B2', '#B5AEA5', '#E4DDD0', '#A7A29B', '#C7B198', '#B49B84', '#9DA3AA', '#D9CDB8', '#AE8B73'].map(C3);
  const predio = (t, x0, z0, x1, z1, h, cor, alto) => {
    // o estilo das janelas: a torre da Gleba é residencial de veneziana; no Centro sorteia entre escritório, residencial e anos 70
    // um sorteio só do sorteador da cidade (como antes), e o resto com um sorteador do próprio prédio: a cidade não muda
    const est = ['esc', 'res', 'set'][(r() * 3) | 0];
    t.trim.fachadaTrim(x0, z0, x1, z1, CAL, h, cor, alto && h > 60 ? 'res' : est, rng((Math.round(x0 * 10) * 73856093 ^ Math.round(z0 * 10) * 19349663) >>> 0));
    t.teto.chao(x0, z0, x1, z1, h, C3('#A9A39C'), 3);
    // a platibanda em volta do teto e a caixa d'água azul (todo prédio de Londrina tem)
    t.det.caixa(x0, h, z0, x1, h + 0.9, z0 + 0.3, C3('#B8B0A6'), 3); t.det.caixa(x0, h, z1 - 0.3, x1, h + 0.9, z1, C3('#B8B0A6'), 3);
    t.det.caixa(x0, h, z0, x0 + 0.3, h + 0.9, z1, C3('#B8B0A6'), 3); t.det.caixa(x1 - 0.3, h, z0, x1, h + 0.9, z1, C3('#B8B0A6'), 3);
    const cx = lerp(x0, x1, 0.3 + r() * 0.4), cz = lerp(z0, z1, 0.3 + r() * 0.4);
    t.det.caixa(cx - 1.2, h, cz - 1.2, cx + 1.2, h + 1.6, cz + 1.2, C3('#3D78C8'), 3);
    FIS.poeCaixa(x0, 0, z0, x1, h, z1);
    FIS.poeCaixa(x0, h, z0, x1, h + 0.9, z0 + 0.3, { tipo: 'mureta' }); FIS.poeCaixa(x0, h, z1 - 0.3, x1, h + 0.9, z1, { tipo: 'mureta' });
    FIS.poeCaixa(x0, h, z0, x0 + 0.3, h + 0.9, z1, { tipo: 'mureta' }); FIS.poeCaixa(x1 - 0.3, h, z0, x1, h + 0.9, z1, { tipo: 'mureta' });
    FIS.poeCaixa(cx - 1.2, h, cz - 1.2, cx + 1.2, h + 1.6, cz + 1.2, { tipo: 'caixa' });
    // as quinas do teto agarram o cipó; nos altos, a quina a cada 18 m de altura também
    [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([ax, az]) => { FIS.poeAnc(ax, h + 0.9, az, 'quina'); if (alto) for (let y = 18; y < h - 6; y += 18) FIS.poeAnc(ax, y, az, 'quina'); });
    if (x1 - x0 > 24) { FIS.poeAnc((x0 + x1) / 2, h + 0.9, z0, 'quina'); FIS.poeAnc((x0 + x1) / 2, h + 0.9, z1, 'quina'); }
    if (z1 - z0 > 24) { FIS.poeAnc(x0, h + 0.9, (z0 + z1) / 2, 'quina'); FIS.poeAnc(x1, h + 0.9, (z0 + z1) / 2, 'quina'); }
  };
  const casa = (t, x0, z0, x1, z1, h, cor) => {
    t.predio.caixa(x0, CAL, z0, x1, h, z1, cor, 1, { semTopo: true, uo: (r() * 8 | 0) * 4, vo: 0 });
    const alto = 1.4 + r() * 0.8;
    t.telha.duasAguas(x0, z0, x1, z1, h, alto, C3(['#C8643C', '#B4522E', '#D07A4C', '#9C4A2E'][(r() * 4) | 0]));
    FIS.poeCaixa(x0, 0, z0, x1, h + alto * 0.5, z1, { tipo: 'casa' });
    FIS.poeAnc((x0 + x1) / 2, h + alto, (z0 + z1) / 2, 'quina');
  };
  for (const q of quadras) {
    if (PARQUE(q.z)) continue;
    const t = trecho(q.x0 + 28, q.z0 + 28), W = q.x1 - q.x0;
    if (q.z === 'gleba') {
      // as torres da Gleba: altas e finas, com praça embaixo (e a sacada em todo andar)
      const n = r() < 0.5 ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const s1 = 16 + r() * 6, s = n === 2 ? Math.min(s1, (W - 16) / 2) : s1, h = 70 + r() * 75, cx = n === 1 ? q.x0 + W / 2 : q.x0 + 5 + s / 2 + k * (W - 10 - s), cz = q.z0 + W / 2 + (r() - 0.5) * 8;
        const cor = PASTEL[(r() * PASTEL.length) | 0];
        predio(t, cx - s / 2, cz - s / 2, cx + s / 2, cz + s / 2, h, cor, true);
        for (let y = 6.4; y < h - 3; y += 3.2) { t.detc.caixa(cx - s / 2 + 1, y, cz + s / 2, cx + s / 2 - 1, y + 0.18, cz + s / 2 + 1.4, C3('#E8E2DA'), 2); t.detc.caixa(cx - s / 2 + 1, y + 0.18, cz + s / 2 + 1.32, cx + s / 2 - 1, y + 1.1, cz + s / 2 + 1.4, C3('#9FB6D6'), 2); }
        FIS.poeCaixa(cx - s / 2, 6, cz + s / 2, cx + s / 2, h - 3, cz + s / 2 + 1.4, { tipo: 'sacada' });
        q.torres = q.torres || []; q.torres.push({ x: cx, z: cz, s, h });
      }
    } else if (q.z === 'centro') {
      // o Centro: prédio colado em prédio, mais alto perto do Calçadão
      const perto = Math.abs(q.z0 + 28 - (-144)) < 80 ? 1 : 0.6;
      const lotes = r() < 0.5 ? [[0, 0, 0.5, 0.5], [0.5, 0, 1, 0.5], [0, 0.5, 0.5, 1], [0.5, 0.5, 1, 1]] : [[0, 0, 1, 0.45], [0, 0.55, 0.55, 1], [0.6, 0.55, 1, 1]];
      for (const [a, b, c, d] of lotes) {
        const h = (14 + r() * 46) * perto + 6;
        predio(t, q.x0 + a * W + 1, q.z0 + b * W + 1, q.x0 + c * W - 1, q.z0 + d * W - 1, h, PASTEL[(r() * PASTEL.length) | 0], h > 30);
      }
    } else {
      // os bairros: casa térrea e sobrado com telha, e de vez em quando um predinho
      const lado = 14;
      for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) {
        if (r() < 0.12) continue;
        const cor = PASTEL[(r() * PASTEL.length) | 0], h = r() < 0.3 ? 6.2 : 3.4, fundo = 8 + r() * 4, larg = lado - 2 - r() * 2.5;
        let x0, z0, x1, z1;
        const a = q.x0 + k * lado + 1, b = q.z0 + k * lado + 1;
        if (s === 0) { x0 = a; x1 = a + larg; z0 = q.z0 + 1; z1 = z0 + fundo; }
        else if (s === 1) { x0 = a; x1 = a + larg; z1 = q.z1 - 1; z0 = z1 - fundo; }
        else if (s === 2) { if (k === 0 || k === 3) continue; z0 = b; z1 = b + larg; x0 = q.x0 + 1; x1 = x0 + fundo; }
        else { if (k === 0 || k === 3) continue; z0 = b; z1 = b + larg; x1 = q.x1 - 1; x0 = x1 - fundo; }
        if (r() < 0.07) predio(t, x0, z0, x1, z1, 10 + r() * 8, cor, false); else casa(t, x0, z0, x1, z1, h, cor);
      }
    }
  }
  // a textura da fachada repete a cada 32 x 25,6 m: o uv das paredes tá em metros, então o repeat faz a conta
  ['map', 'normalMap', 'roughnessMap', 'emissiveMap'].forEach(k => { const t = M_.predio[k].clone(); t.repeat.set(1 / 32, 1 / 25.6); t.needsUpdate = true; M_.predio[k] = t; });

  // --- árvores e postes nas calçadas ---
  const ESP_RUA = ['#F2B705', '#FFC93C', '#E8559B', '#FF7FB5', '#8F63D2', '#A884E8', '#E2431F', '#F4EDE4'].map(h => new THREE.Color(h));
  const poeArvore = (x, z, k, esc, cor) => {
    const t = trecho(x, z);
    const reg = { t, k, a: [x, z, esc, cor || ESP_RUA[(r() * ESP_RUA.length) | 0], r() * TAU, 1] }; ARV_REG.push(reg);
    const H = (k ? 3.6 : 2.8) * esc;
    const cil = FIS.poeCil(x, z, 0.28 * esc, H, { tipo: 'arvore' }); cil.topo = H + 1.0 * esc; cil.topoR = 1.1 * esc;
    reg.cil = cil;
    reg.ancs = [FIS.poeAnc(x + (r() - 0.5), H + 1.2 * esc, z + (r() - 0.5), 'galho'), FIS.poeAnc(x + (r() < 0.5 ? -1.6 : 1.6) * esc, H + 0.9 * esc, z, 'galho')];
  };
  // Depois da cidade pronta, cada árvore confere o lugar dela: tronco dentro de parede, em cima de outro tronco ou no
  // meio da trilha sai; copa que ia entrar no prédio encolhe até caber no vão.
  const ARV_REG = [];
  const assentaArvores = () => {
    const tira = new Set();
    for (const g of ARV_REG) {
      const [x, z, e] = g.a, c = g.cil; let mal = !!naAgua(x, z);
      FIS.perto(x, z, 2, (o, t) => {
        if (mal || o === c) return;
        if (t === 'b') { if (o.tipo !== 'borda' && o.y1 > 0.7 && o.y0 < 2 && x > o.x0 - c.r && x < o.x1 + c.r && z > o.z0 - c.r && z < o.z1 + c.r) mal = true; }
        else if (!tira.has(o) && Math.hypot(o.x - x, o.z - z) < o.r + c.r + 0.7) mal = true;
      });
      for (const [ax, az, bx, bz] of L.arthur.trilhas) if (distSeg(x, z, ax, az, bx, bz)[0] < 2 + c.r) mal = true;
      if (mal) { tira.add(c); FIS.tiraCil(c); g.ancs.forEach(a => FIS.tiraAnc(a)); continue; }
      const f = formaArvore(qualForma(x, z, g.k, g.a[3])), R = (f.rx + 0.6) * e, y0 = (f.H + 0.1) * e, y1 = (f.centro + f.rz) * e; let d = R;
      FIS.perto(x, z, R, (o, t) => { if (t !== 'b' || o.tipo === 'borda' || o.y1 < y0 || o.y0 > y1) return; d = Math.min(d, Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.z0 - z, 0, z - o.z1))); });
      g.a[5] = clamp(d / R, 0.4, 1);
      g.t.arv[g.k].push(g.a);
    }
  };
  const POSTES = [];
  const poePoste = (x, z) => { const t = trecho(x, z); t.postes.push([x, z]); POSTES.push([x + 1.2, z]); FIS.poeCil(x, z, 0.14, 6.2, { tipo: 'poste' }); FIS.poeAnc(x, 6.3, z, 'poste'); };
  for (let k = -NB; k <= NB; k++) for (let j = -NB; j < NB; j++) {
    if (!RUA_V[k + ',' + j]) continue;
    const x = k * GR;
    if (Math.abs(x) >= MAPA - 10) continue;
    for (let s = -1; s <= 1; s += 2) {
      const zz = [j * GR + 14, j * GR + 36, j * GR + 58];
      zz.forEach((z, n) => {
        const zn = ZONAS(s < 0 ? k - 1 : k, j);
        if (PARQUE(zn) || ZONAS(s < 0 ? k - 1 : k, j) === undefined) return;
        if (n === 1 && s > 0) poePoste(x + s * 6.2, z); else if (r() < 0.55) poeArvore(x + s * 6.6, z, r() < 0.4 ? 1 : 0, 0.85 + r() * 0.3);
      });
    }
  }
  for (let k = -NB; k <= NB; k++) for (let i = -NB; i < NB; i++) {
    if (!RUA_H[k + ',' + i]) continue;
    const z = k * GR;
    if (Math.abs(z) >= MAPA - 10) continue;
    const pedestre = calcadao(k, i);
    for (let s = -1; s <= 1; s += 2) {
      [i * GR + 14, i * GR + 36, i * GR + 58].forEach((x, n) => {
        const zn = ZONAS(i, s < 0 ? k - 1 : k);
        if (PARQUE(zn) && !pedestre) return;
        if (pedestre) { if (n !== 1) poeArvore(x, z + s * 3.5, 0, 0.9, ESP_RUA[(n + i) % ESP_RUA.length]); else poePoste(x, z + s * 5); return; }
        if (n === 1 && s < 0) poePoste(x, z + s * 6.2); else if (r() < 0.55) poeArvore(x, z + s * 6.6, r() < 0.4 ? 1 : 0, 0.85 + r() * 0.3);
      });
    }
  }

  // ===== os lugares =====
  const extra = { predio: new Monta(), branco: new Monta(), concreto: new Monta(), madeira: new Monta(), pista: new Monta(), terra: new Monta(), pave: new Monta(), calcada: new Monta(), asfalto: new Monta(), telha: new Monta() };
  const L = LUGARES;
  // --- Parque Arthur Thomas: a mata de ipê, o laguinho, as trilhas e o oco do bando ---
  {
    const ra = rng(1975);
    for (let n = 0; n < 280; n++) {
      const x = 300 + ra() * 196, z = 228 + ra() * 268;
      if (naAgua(x, z) || Math.hypot(x - 410, z - 370) < 9) continue;
      const k = ra() < 0.5 ? 1 : 0, esc = 1.3 + ra() * 0.7;
      poeArvore(x, z, k, esc);
    }
    // as trilhas de terra roxa
    L.arthur.trilhas = [[300, 300, 410, 370], [410, 370, 490, 300], [410, 370, 356, 420], [356, 420, 360, 490], [410, 370, 462, 410], [462, 410, 470, 470], [300, 420, 356, 420]];
    for (const [ax, az, bx, bz] of L.arthur.trilhas) {
      const L2 = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L2, dz = (bz - az) / L2, nx = dz * 1.7, nz = -dx * 1.7, y = 0.045;
      extra.terra.quad([ax + nx - dx, y, az + nz - dz], [ax - nx - dx, y, az - nz - dz], [bx - nx + dx, y, bz - nz + dz], [bx + nx + dx, y, bz + nz + dz], [0, 1, 0], [[0, 0], [3.4 / 8, 0], [3.4 / 8, (L2 + 2) / 8], [0, (L2 + 2) / 8]], BRANCO);
    }
    L.arthur.oco = { x: 410, y: 4.2, z: 370 };
    L.arthur.chegada = { x: 404, z: 379 };
  }
  // --- Lago Igapó: a água, a orla com poste, a ponte da Higienópolis e os pedalinhos ---
  {
    const forma = new THREE.Shape();
    const borda = [];
    for (let s = 0; s <= 120; s++) {
      const kk = s / 120 * (IGAPO.length - 1), k = Math.min(Math.floor(kk), IGAPO.length - 2), t = kk - k;
      const ax = lerp(IGAPO[k][0], IGAPO[k + 1][0], t), az = lerp(IGAPO[k][1], IGAPO[k + 1][1], t);
      const dx = IGAPO[k + 1][0] - IGAPO[k][0], dz = IGAPO[k + 1][1] - IGAPO[k][1], dl = Math.hypot(dx, dz);
      const larg = largIgapo(kk, az) - 0.5;
      borda.push([ax, az, -dz / dl, dx / dl, larg]);
    }
    borda.forEach(([x, z, nx, nz, l], s) => { const p = [x + nx * l, z + nz * l]; if (s === 0) forma.moveTo(p[0], -p[1]); else forma.lineTo(p[0], -p[1]); });
    L.igapo.orla = [1, -1].map(lado => borda.map(([x, z, nx, nz, l]) => [x + nx * (l + 4) * lado, z + nz * (l + 4) * lado]).filter(([x, z]) => !naAgua(x, z) && Math.abs(x) > 9));
    for (let s = borda.length - 1; s >= 0; s--) { const [x, z, nx, nz, l] = borda[s]; forma.lineTo(x - nx * l, -(z - nz * l)); }
    const gA = new THREE.ShapeGeometry(forma, 6); gA.rotateX(-Math.PI / 2);
    const uv = gA.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 9, uv.getY(i) / 9);
    const aguaN = T.agua.normalMap.clone(); aguaN.needsUpdate = true;
    const aguaMat = new THREE.MeshStandardMaterial({ color: '#1F3A66', roughness: 0.05, metalness: 0, normalMap: aguaN, envMapIntensity: 1.5 });
    aguaMat.normalScale.set(0.3, 0.3);
    // a rajada de vento: em manchas grandes a água arrepia e perde o espelho
    encadeia(aguaMat, sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoA;').replace('#include <project_vertex>', '#include <project_vertex>\nvMundoA = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoA;\n' + RUIDO_SJ).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor += smoothstep(0.45, 0.8, fsj(vMundoA.xz * vec2(0.03, 0.012))) * 0.16;'); }, 'rajada');
    const agua = new THREE.Mesh(gA, aguaMat); agua.position.y = NIVEL_AGUA; agua.receiveShadow = true; cena.add(agua);
    // o fundo (pra quem afunda não ver o céu por baixo)
    // o laguinho do Arthur Thomas
    const gP = new THREE.CircleGeometry(1, 40); gP.rotateX(-Math.PI / 2);
    const uvp = gP.attributes.uv; for (let i = 0; i < uvp.count; i++) uvp.setXY(i, uvp.getX(i) * 9, uvp.getY(i) * 9);
    const lag = new THREE.Mesh(gP, aguaMat); lag.scale.set(42, 1, 26); lag.position.set(410, NIVEL_AGUA, 440); cena.add(lag);
    // a orla: o calçamento em volta e um poste a cada 30 m
    borda.forEach(([x, z, nx, nz, l], s) => {
      if (s % 3) return;
      for (const lado of [1, -1]) {
        const px = x + nx * (l + 3) * lado, pz = z + nz * (l + 3) * lado;
        if (Math.abs(px) < 9) continue;
        extra.calcada.chao(px - 2.2, pz - 2.2, px + 2.2, pz + 2.2, 0.03, BRANCO, 2);
        if (s % 9 === 0) poePoste(px, pz);
        else if (s % 6 === 0) poeArvore(px + nx * lado * 4, pz + nz * lado * 4, 1, 1.2);
      }
    });
    // a ponte da Av. Higienópolis: tabuleiro, mureta e os arcos de concreto
    const zA = 150, zB = 282;
    extra.asfalto.chao(-ASF, zA, ASF, zB, 0.32, BRANCO, 6);
    extra.branco.caixa(-ASF - 3, 0.02, zA, ASF + 3, 0.3, zB, C3('#D8D2CA'), 2);
    for (const s of [-1, 1]) {
      extra.branco.caixa(s * (ASF + 2.6) - 0.2, 0.3, zA, s * (ASF + 2.6) + 0.2, 1.3, zB, C3('#E8E4DE'), 2);
      FIS.poeCaixa(s * (ASF + 2.6) - 0.2, 0.3, zA, s * (ASF + 2.6) + 0.2, 1.3, zB, { tipo: 'mureta' });
      for (let z = zA + 12; z < zB; z += 24) poePoste(s * (ASF + 2.6), z);
    }
    FIS.poeCaixa(-ASF - 3, -1.6, zA, ASF + 3, 0.32, zB, { tipo: 'ponte' });
    for (let z = zA + 22; z < zB - 10; z += 44) extra.branco.caixa(-ASF - 2, -1.6, z - 1.2, ASF + 2, 0.02, z + 1.2, C3('#C9C2B8'), 2);
    // as balizas de travessia (postes dentro d'água): o caminho do cipó pra cruzar o lago
    L.igapo.balizas = [];
    for (let n = 0; n < 7; n++) { const x = 100 + n * 1.5, z = 205 + n * 9 + (n % 2) * 6 - 3; const zz = z; FIS.poeCil(x + n * 5, zz, 0.18, 7, { tipo: 'baliza', y0: -1.6 }); const a = FIS.poeAnc(x + n * 5, 7.2, zz, 'poste'); L.igapo.balizas.push(a); extra.concreto.caixa(x + n * 5 - 0.2, -1.6, zz - 0.2, x + n * 5 + 0.2, 7, zz + 0.2, C3('#F0E2C8'), 1); }
    L.igapo.ponte = { zA, zB };
    L.igapo.agua = agua; L.igapo.aguaN = aguaN; L.igapo.lag = lag;
  }
  // --- Zerão: o oval com a pista vermelha, as quadras e o campo de palha ---
  {
    const cx = 36, cz = 72, a = 92, b = 56;
    const anel = (ra, rb, larg, y, m) => {
      const n = 120;
      for (let s = 0; s < n; s++) {
        const t0 = s / n * TAU, t1 = (s + 1) / n * TAU;
        const p = (t, k) => [cx + Math.cos(t) * (ra + k), y, cz + Math.sin(t) * (rb + k)];
        const A = p(t0, 0), B = p(t1, 0), Cc = p(t1, larg), D = p(t0, larg);
        m.quad(A, D, Cc, B, [0, 1, 0], [[0, s / 6], [1, s / 6], [1, (s + 1) / 6], [0, (s + 1) / 6]], BRANCO);
      }
    };
    anel(a - 9, b - 9, 8, 0.03, extra.pista);
    // as quadras no meio (concreto com a linha branca) e as traves
    for (let n = 0; n < 3; n++) {
      const x = cx - 30 + n * 30, z = cz;
      extra.concreto.chao(x - 9, z - 15, x + 9, z + 15, 0.03, C3('#C2B8AE'), 2);
      extra.branco.caixa(x - 9, 0.03, z - 0.06, x + 9, 0.04, z + 0.06, BRANCO, 1);
      for (const s of [-1, 1]) for (const l of [-1.55, 1.55]) FIS.poeCil(x + l, z + s * 15, 0.07, 2.05, { tipo: 'trave' });
      for (const s of [-1, 1]) { extra.branco.caixa(x - 1.6, 0, z + s * 15 - 0.05, x - 1.5, 2, z + s * 15 + 0.05, BRANCO, 1); extra.branco.caixa(x + 1.5, 0, z + s * 15 - 0.05, x + 1.6, 2, z + s * 15 + 0.05, BRANCO, 1); extra.branco.caixa(x - 1.6, 1.95, z + s * 15 - 0.05, x + 1.6, 2.05, z + s * 15 + 0.05, BRANCO, 1); }
    }
    for (let s = 0; s < 24; s++) { const t = s / 24 * TAU; poePoste(cx + Math.cos(t) * (a + 2), cz + Math.sin(t) * (b + 2)); if (s % 2) poeArvore(cx + Math.cos(t) * (a + 8), cz + Math.sin(t) * (b + 8), 1, 1.2); }
    L.zerao.oval = { cx, cz, a: a - 5, b: b - 5 };
    L.zerao.gols = [{ x: cx, z: cz - 15 }, { x: cx, z: cz + 15 }];
  }
  // --- Estádio do Café: o anel de arquibancada, o campo, os quatro refletores ---
  {
    const cx = 0, cz = -396, a = 100, b = 76;
    const n = 64;
    for (let s = 0; s < n; s++) {
      const t0 = s / n * TAU, t1 = (s + 1) / n * TAU;
      for (let deg = 0; deg < 8; deg++) {
        const k0 = deg * 3.2, y = 0.6 + deg * 1.6;
        const p = (t, k, yy) => [cx + Math.cos(t) * (a - 30 + k), yy, cz + Math.sin(t) * (b - 30 + k)];
        const A = p(t0, k0, y), B = p(t1, k0, y), Cc = p(t1, k0 + 3.2, y), D = p(t0, k0 + 3.2, y);
        const cor = (s + deg) % 2 ? C3('#E8E2DA') : C3('#D9D0C6');
        extra.branco.quad(A, D, Cc, B, [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], cor);
        const E = p(t0, k0, y - 1.6), F = p(t1, k0, y - 1.6);
        extra.branco.quad(E, F, B, A, [-Math.cos(t0), 0, -Math.sin(t0)], [[0, 0], [1, 0], [1, 1], [0, 1]], cor);
      }
      // a parede de fora
      const p2 = (t, yy) => [cx + Math.cos(t) * (a - 30 + 25.6), yy, cz + Math.sin(t) * (b - 30 + 25.6)];
      extra.concreto.quad(p2(t1, 0), p2(t0, 0), p2(t0, 13.4), p2(t1, 13.4), [Math.cos(t0), 0, Math.sin(t0)], [[s * 2.4, 0], [s * 2.4 + 2.4, 0], [s * 2.4 + 2.4, 3.4], [s * 2.4, 3.4]], s % 4 === 0 ? C3('#B8AEA4') : C3('#E2DAD0'));
    }
    // a arquibancada na física: um quadradinho de 3,4 m por pedaço de degrau, seguindo a curva (sem achatar os degraus)
    for (let deg = 0; deg < 8; deg++) {
      const ra = a - 30 + deg * 3.2 + 1.6, rb = b - 30 + deg * 3.2 + 1.6, y = 0.6 + deg * 1.6, nn = Math.ceil(TAU * (ra + rb) / 2 / 3.0);
      for (let k = 0; k < nn; k++) { const t = k / nn * TAU, x = cx + Math.cos(t) * ra, z = cz + Math.sin(t) * rb; FIS.poeCaixa(x - 1.65, 0, z - 1.65, x + 1.65, y, z + 1.65, { tipo: 'arquibancada' }); }
    }
    L.estadio.topo = { ra: a - 30 + 7 * 3.2 + 1.6, rb: b - 30 + 7 * 3.2 + 1.6, y: 0.6 + 7 * 1.6 };
    extra.terra.chao(cx - 52, cz - 34, cx + 52, cz + 34, 0.045, C3('#E0B860'), 14);
    for (const s of [-1, 1]) for (const l of [-3.6, 3.6]) FIS.poeCil(cx + s * 50, cz + l, 0.12, 2.5, { tipo: 'trave' });
    for (const s of [-1, 1]) { extra.branco.caixa(cx + s * 50 - 0.1, 0, cz - 3.7, cx + s * 50 + 0.1, 2.4, cz - 3.5, BRANCO, 1); extra.branco.caixa(cx + s * 50 - 0.1, 0, cz + 3.5, cx + s * 50 + 0.1, 2.4, cz + 3.7, BRANCO, 1); extra.branco.caixa(cx + s * 50 - 0.1, 2.3, cz - 3.7, cx + s * 50 + 0.1, 2.5, cz + 3.7, BRANCO, 1); }
    L.estadio.refletores = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = cx + sx * 78, z = cz + sz * 58, h = 38;
      extra.concreto.caixa(x - 0.6, 0, z - 0.6, x + 0.6, h, z + 0.6, C3('#B8B0A8'), 2);
      extra.concreto.caixa(x - 4, h, z - 0.4, x + 4, h + 4, z + 0.4, C3('#E8E4DE'), 2);
      FIS.poeCil(x, z, 0.7, h, { tipo: 'torre' });
      FIS.poeCaixa(x - 4, h, z - 0.4, x + 4, h + 4, z + 0.4, { tipo: 'refletor' });
      L.estadio.refletores.push({ x, y: h + 4.5, z });
      for (let y = 8; y < h; y += 9) FIS.poeAnc(x, y, z, 'torre');
      FIS.poeAnc(x - 4, h + 4, z, 'torre'); FIS.poeAnc(x + 4, h + 4, z, 'torre');
    }
    L.estadio.campo = { cx, cz }; L.estadio.gols = [{ x: cx - 50, z: cz }, { x: cx + 50, z: cz }];
    // a fachada de fora agarra o cipó em cima
    for (let s = 0; s < 16; s++) { const t = s / 16 * TAU; FIS.poeAnc(cx + Math.cos(t) * (a - 4.4), 13.6, cz + Math.sin(t) * (b - 4.4), 'quina'); }
  }
  // --- a Catedral: a nave de duas águas e a torre alta com a cruz, na praça ---
  {
    const cx = -36, cz = -184;
    extra.pave.chao(-64, -208, -8, -152, CAL + 0.012, BRANCO, 1.5);
    extra.calcada.caixa(-64, 0, -208, -8, CAL, -152, C3('#E8E0D6'), 2, { semTopo: true });
    const B = C3('#F4F0EA');
    extra.branco.caixa(cx - 10, CAL, cz - 22, cx + 10, 14, cz + 14, B, 3);
    extra.telha.duasAguas(cx - 10, cz - 22, cx + 10, cz + 14, 14, 12, C3('#7A6E66'));
    FIS.poeCaixa(cx - 10, 0, cz - 22, cx + 10, 20, cz + 14, { tipo: 'catedral' });
    // a torre: quadrada, alta, com a agulha e a cruz
    const tx = cx + 13, tz = cz + 10;
    extra.branco.caixa(tx - 3.5, CAL, tz - 3.5, tx + 3.5, 40, tz + 3.5, B, 3);
    const ag = new THREE.Mesh(new THREE.ConeGeometry(3.4, 12, 4, 1), M_.branco); ag.rotation.y = Math.PI / 4; ag.position.set(tx, 46, tz); cena.add(sombra(ag));
    extra.branco.caixa(tx - 0.2, 52, tz - 0.2, tx + 0.2, 56, tz + 0.2, C3('#E0B04A'), 1); extra.branco.caixa(tx - 1.2, 54.2, tz - 0.2, tx + 1.2, 54.6, tz + 0.2, C3('#E0B04A'), 1);
    FIS.poeCaixa(tx - 3.5, 0, tz - 3.5, tx + 3.5, 40, tz + 3.5, { tipo: 'torre' });
    for (let y = 10; y <= 40; y += 10) [[tx - 3.5, tz - 3.5], [tx + 3.5, tz - 3.5], [tx - 3.5, tz + 3.5], [tx + 3.5, tz + 3.5]].forEach(([x, z]) => FIS.poeAnc(x, y, z, 'quina'));
    FIS.poeAnc(tx, 55, tz, 'cruz');
    [[cx - 10, cz - 22], [cx + 10, cz - 22], [cx - 10, cz + 14], [cx + 10, cz + 14]].forEach(([x, z]) => FIS.poeAnc(x, 14, z, 'quina'));
    FIS.poeAnc(cx, 26, cz - 22, 'quina'); FIS.poeAnc(cx, 26, cz + 14, 'quina');
    // o vitral redondo na frente
    const vitral = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshStandardMaterial({ color: '#2A1E3A', emissive: new THREE.Color('#FF8FB8'), emissiveIntensity: 0, roughness: 0.2 }));
    vitral.position.set(cx, 9, cz + 14.05); cena.add(vitral); L.catedral.vitral = vitral;
    L.catedral.topo = { x: tx, y: 55, z: tz };
    for (let n = 0; n < 6; n++) poeArvore(-60 + (n % 3) * 22, n < 3 ? -200 : -158, 1, 1.1);
  }
  // --- o Bosque Central e a Concha Acústica ---
  {
    const cx = 150, cz = -196;
    extra.terra.chao(80, -208, 208, -152, 0.045, C3('#C9A070'), 9);
    // a concha: um quarto de esfera branco virado pro sul, o palco e a plateia
    const g = new THREE.SphereGeometry(13, 32, 16, Math.PI, Math.PI, 0, Math.PI / 2);
    const concha = new THREE.Mesh(g, M_.branco); concha.position.set(cx, 0.9, cz); concha.material.side = THREE.DoubleSide; cena.add(sombra(concha));
    extra.branco.caixa(cx - 12, 0, cz - 2, cx + 12, 0.9, cz + 6, C3('#E0D8CE'), 2);
    FIS.poeCaixa(cx - 12, 0, cz - 2, cx + 12, 0.9, cz + 6, { tipo: 'palco' });
    FIS.poeCaixa(cx - 13, 0, cz - 13, cx + 13, 12, cz - 1, { tipo: 'concha' });
    for (let f = 0; f < 6; f++) for (let s = -3; s <= 3; s++) { if (!s) continue; extra.madeira.caixa(cx + s * 3.4 - 1.4, 0.42, cz + 12 + f * 2.2, cx + s * 3.4 + 1.4, 0.48, cz + 12.5 + f * 2.2, C3('#C08A5A'), 1); FIS.poeCaixa(cx + s * 3.4 - 1.4, 0, cz + 12 + f * 2.2, cx + s * 3.4 + 1.4, 0.48, cz + 12.5 + f * 2.2, { tipo: 'banco' }); }
    FIS.poeAnc(cx, 13.4, cz - 6, 'quina'); FIS.poeAnc(cx - 9, 9.5, cz - 6, 'quina'); FIS.poeAnc(cx + 9, 9.5, cz - 6, 'quina');
    L.bosque.concha = { x: cx, z: cz, topo: { x: cx, y: 13.5, z: cz - 7 }, palco: { x: cx, y: 0.9, z: cz + 2 } };
    const rb = rng(55);
    for (let n = 0; n < 40; n++) { const x = 84 + rb() * 120, z = -206 + rb() * 52; if (Math.hypot(x - cx, z - cz - 8) < 18) continue; poeArvore(x, z, 1, 1.3 + rb() * 0.5); }
  }
  // --- as torres da Gleba têm a mais alta marcada (a cobertura) ---
  {
    let alta = null; for (const q of quadras) if (q.torres) for (const t of q.torres) if (!alta || t.h > alta.h) alta = t;
    L.gleba.cobertura = { x: alta.x, y: alta.h + 0.9, z: alta.z, h: alta.h, s: alta.s };
    const outras = quadras.filter(q => q.torres).flatMap(q => q.torres).filter(t => t !== alta).sort((a, b) => Math.hypot(a.x - alta.x, a.z - alta.z) - Math.hypot(b.x - alta.x, b.z - alta.z));
    const viz = outras[0];
    L.gleba.sacada = { x: viz.x, y: 6.4 + 3.2 * 12 + 0.2, z: viz.z + viz.s / 2 + 0.7 };
  }

  assentaArvores();
  // ---- junta tudo em malhas ----
  const malhaDe = (m, mat, sombraSim = true) => { if (m.vazio()) return null; const o = quantiza(new THREE.Mesh(m.geo(), mat)); if (sombraSim) sombra(o); else o.receiveShadow = true; cena.add(o); return o; };
  const postes = (() => {
    const m = new Monta(); m.caixa(-0.07, 0, -0.07, 0.07, 6.2, 0.07, C3('#3A2E34'), 1); m.caixa(-0.05, 6.0, -0.05, 1.3, 6.12, 0.05, C3('#3A2E34'), 1); m.caixa(0.9, 5.8, -0.18, 1.5, 6.0, 0.18, C3('#3A2E34'), 1);
    return m.geo();
  })();
  const lampMat = new THREE.MeshStandardMaterial({ color: '#FFE7B0', emissive: new THREE.Color('#FFC56A'), emissiveIntensity: 0, roughness: 0.4 });
  const lampGeo = new THREE.BoxGeometry(0.5, 0.12, 0.3);
  const mx = new THREE.Matrix4(), q4 = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3(), eixoY = new THREE.Vector3(0, 1, 0);
  // cada trecho vira um grupo de LOD: as árvores de perto (todos os ramos) e as de longe (um em cada quatro), e o detalhe
  // do teto e das sacadas, que some longe. Quem decide é o otimiza.js, pela distância da câmera.
  const LODS = [];
  for (const [, t] of trechos) {
    const lod = { x: t.cx, z: t.cz, perto: [], longe: [], det: [], sombra: [] };
    malhaDe(t.predio, M_.predio); malhaDe(t.trim, M_.trim); malhaDe(t.teto, M_.teto); malhaDe(t.telha, M_.telha); malhaDe(t.concreto, M_.concreto);
    [malhaDe(t.det, M_.teto), malhaDe(t.detc, M_.concreto)].forEach(o => o && lod.det.push(o));
    malhaDe(t.calcada, M_.calcada, false); malhaDe(t.asfalto, M_.asfalto, false); malhaDe(t.pave, M_.pave, false);
    const porForma = {};
    t.arv.forEach((lista, k) => lista.forEach(a => { const n = qualForma(a[0], a[1], k, a[3]); (porForma[n] = porForma[n] || []).push(a); }));
    for (const nome in porForma) {
      const lista = porForma[nome], F = formaArvore(nome), n = lista.length;
      const iT = new THREE.InstancedMesh(F.gT, M_.casca, n), iC = new THREE.InstancedMesh(F.gC, M_.ramos, n);
      const iTl = new THREE.InstancedMesh(F.gTl, M_.casca, n), iCl = new THREE.InstancedMesh(F.gCl, M_.ramos, n), iS = new THREE.InstancedMesh(F.gS, M_.casca, n);
      lista.forEach(([x, z, e, cor, rot, cabe], i) => { q4.setFromAxisAngle(eixoY, rot); sv.set(e * cabe, e, e * cabe); pv.set(x, CAL, z); mx.compose(pv, q4, sv); [iT, iC, iTl, iCl, iS].forEach(o => o.setMatrixAt(i, mx)); iC.setColorAt(i, cor); iCl.setColorAt(i, cor); });
      [iT, iC, iTl, iCl, iS].forEach(o => o.computeBoundingSphere());
      sombra(iT); sombraRala(sombra(iC)); iTl.receiveShadow = iCl.receiveShadow = true; iTl.visible = iCl.visible = iS.visible = false;
      cena.add(iT, iC, iTl, iCl, iS); lod.perto.push(iT, iC); lod.longe.push(iTl, iCl); lod.sombra.push(iTl, iS);
    }
    LODS.push(lod);
    if (t.postes.length) {
      const iP = new THREE.InstancedMesh(postes, M_.ferro, t.postes.length), iL = new THREE.InstancedMesh(lampGeo, lampMat, t.postes.length);
      t.postes.forEach(([x, z], i) => { mx.makeTranslation(x, CAL, z); iP.setMatrixAt(i, mx); mx.makeTranslation(x + 1.2, CAL + 5.78, z); iL.setMatrixAt(i, mx); });
      iP.computeBoundingSphere(); iL.computeBoundingSphere(); iP.castShadow = true; cena.add(iP, iL);
    }
  }
  // a luz assada no chão: a sombra de contato dos prédios e das copas, e a poça dos postes (e dos refletores do estádio)
  const ARVS = [], ARVS_COR = []; for (const [, t] of trechos) t.arv.forEach(l => l.forEach(([x, z, e, cor]) => { ARVS.push([x, z, e]); ARVS_COR.push([x, z, e, cor]); }));
  const poças = POSTES.map(([x, z]) => [x, z, 7, 0.9]).concat((L.estadio.refletores || []).map(f => [f.x * 0.55, f.z * 0.55 + L.estadio.campo.cz * 0.45, 46, 0.55]));
  assaLuz(ARVS, poças);
  [M_.chao, M_.asfalto, M_.calcada, M_.pave, M_.terra, M_.pista].forEach(comLuzAssada);
  comSujeira(M_.asfalto, 'asfalto'); [M_.calcada, M_.pave].forEach(m => comSujeira(m, 'chao'));
  [M_.predio, M_.trim, M_.concreto].forEach(m => m && comSujeira(m, 'parede'));
  // o material escaneado: o chão sem repetição e o reboco e o concreto por cima das paredes, lajes, bancos e muretas
  [['chao', 'gramado'], ['asfalto', 'asfalto'], ['terra', 'terra']].forEach(([m, t]) => { if (T[t].foto) semRepeticao(M_[m]); });
  comFibra(M_.concreto); comDetalhe(M_.trim, 'reboco', { vidro: true, esc: 0.55, forca: 0.75 }); comDetalhe(M_.predio, 'reboco', { vidro: true, esc: 0.55, forca: 0.9 });
  comDetalhe(M_.branco, 'reboco', { esc: 0.7, forca: 0.8 }); comDetalhe(M_.teto, 'concreto', { esc: 0.3, forca: 0.7 }); comDetalhe(M_.pave, 'concreto', { esc: 0.9, forca: 0.35, cor: 0.5 });
  const ME = { predio: M_.predio, branco: M_.branco, concreto: M_.concreto, madeira: M_.madeira, pista: M_.pista, terra: M_.terra, pave: M_.pave, calcada: M_.calcada, asfalto: M_.asfalto, telha: M_.telha };
  for (const k in extra) malhaDe(extra[k], ME[k], !['terra', 'pave', 'calcada', 'asfalto', 'pista'].includes(k));
  // a borda do mapa: um muro de mato alto (ninguém sai de Londrina por aqui)
  FIS.poeCaixa(-MAPA - 20, -2, -MAPA - 20, MAPA + 20, 400, -MAPA, { escala: false, tipo: 'borda' });
  FIS.poeCaixa(-MAPA - 20, -2, MAPA, MAPA + 20, 400, MAPA + 20, { escala: false, tipo: 'borda' });
  FIS.poeCaixa(-MAPA - 20, -2, -MAPA, -MAPA, 400, MAPA, { escala: false, tipo: 'borda' });
  FIS.poeCaixa(MAPA, -2, -MAPA, MAPA + 20, 400, MAPA, { escala: false, tipo: 'borda' });

  // ---- o mapa visto de cima (pro minimapa e pro mapa grande) ----
  const mapaCv = document.createElement('canvas'); mapaCv.width = mapaCv.height = 1024;
  {
    const x = mapaCv.getContext('2d'), s = 1024 / (MAPA * 2), P = v => (v + MAPA) * s;
    x.fillStyle = '#C9A55A'; x.fillRect(0, 0, 1024, 1024);
    for (const q of quadras) {
      x.fillStyle = q.z === 'arthur' ? '#9A7A3A' : q.z === 'bosque' ? '#A8834A' : PARQUE(q.z) ? '#C49A52' : '#D8CBB8';
      x.fillRect(P(q.x0 - 3), P(q.z0 - 3), (q.x1 - q.x0 + 6) * s, (q.z1 - q.z0 + 6) * s);
    }
    x.fillStyle = '#3B3436';
    for (let k = -NB; k <= NB; k++) for (let j = -NB; j < NB; j++) if (RUA_V[k + ',' + j]) x.fillRect(P(k * GR - ASF), P(j * GR - ASF), ASF * 2 * s, (GR + ASF * 2) * s);
    for (let k = -NB; k <= NB; k++) for (let i = -NB; i < NB; i++) if (RUA_H[k + ',' + i]) { x.fillStyle = calcadao(k, i) ? '#EDE7DD' : '#3B3436'; x.fillRect(P(i * GR - ASF), P(k * GR - ASF), (GR + ASF * 2) * s, ASF * 2 * s); }
    x.fillStyle = '#8E7E70';
    for (const b of FIS.caixas) if (b.tipo === 'predio' || b.tipo === 'casa' || b.tipo === 'catedral' || b.tipo === 'torre') { x.fillStyle = b.tipo === 'casa' ? '#B86A48' : b.y1 > 40 ? '#6E6276' : '#8E7E70'; x.fillRect(P(b.x0), P(b.z0), (b.x1 - b.x0) * s, (b.z1 - b.z0) * s); }
    x.fillStyle = '#3E78C8';
    for (let py = 0; py < 1024; py += 2) for (let px = 0; px < 1024; px += 2) { const wx = px / s - MAPA, wz = py / s - MAPA; if (naAgua(wx, wz)) x.fillRect(px, py, 2, 2); }
    x.strokeStyle = '#B23A2A'; x.lineWidth = 4; x.beginPath(); x.ellipse(P(36), P(72), 88 * s, 52 * s, 0, 0, TAU); x.stroke();
    x.strokeStyle = '#E8E2DA'; x.lineWidth = 10; x.beginPath(); x.ellipse(P(0), P(-396), 85 * s, 61 * s, 0, 0, TAU); x.stroke();
    x.fillStyle = 'rgba(255,79,154,.85)';
    for (const c of FIS.cils) if (c.tipo === 'arvore') { x.beginPath(); x.arc(P(c.x), P(c.z), 1.6, 0, TAU); x.fill(); }
  }

  return {
    M: M_, mapaCv, lampMat, quadras, postes: POSTES, lods: LODS, arvores: ARVS_COR,
    passo(t, noite) {
      const k = sstep(0.05, 0.6, noite);
      LUZ.uni.uNoiteLuz.value = k;
      lampMat.emissiveIntensity = k * 6;
      M_.predio.emissiveIntensity = sstep(0.0, 0.7, noite) * 1.4; M_.trim.emissiveIntensity = M_.predio.emissiveIntensity;
      if (L.catedral.vitral) L.catedral.vitral.material.emissiveIntensity = k * 2.5;
      if (L.igapo.aguaN) L.igapo.aguaN.offset.set(t * 0.01, t * 0.006);
    },
  };
}
