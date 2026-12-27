// ===== o parque: geometria procedural =====
// A trilha corre no eixo x, de 12 m (a beira do lago) a 296 m (o portal). O macaco brinca no plano z = 0,
// o povo anda na trilha logo atrás (z = -0.6) e as árvores ficam atrás dela, com os galhos esticando por
// cima da trilha: as pontas dos galhos são os pontos onde o cipó agarra.
const M = { x0: 12, x1: 296, trilha: -0.6, oco: { x: 150, y: 5.4 }, quiosque: 279, portal: 294 };

const ESPECIES = {
  ipe:    { nome: 'ipê-amarelo', cores: ['#F2B705', '#FFC93C', '#F5A300'], sombra: '#B5560C', peso: 34 },
  rosa:   { nome: 'ipê-rosa', cores: ['#E8559B', '#FF7FB5', '#D93F86'], sombra: '#83245A', peso: 26 },
  jaca:   { nome: 'jacarandá', cores: ['#8F63D2', '#A884E8', '#7A4FC0'], sombra: '#3E2577', peso: 19 },
  flamb:  { nome: 'flamboyant', cores: ['#E2431F', '#FF6A3D', '#C9301A'], sombra: '#7A1A0E', peso: 15 },
  branco: { nome: 'ipê-branco', cores: ['#F4EDE4', '#FFF7F0', '#E9DCCF'], sombra: '#9C8780', peso: 6 },
};
const sorteiaEsp = r => { let t = r() * 100; for (const k in ESPECIES) { t -= ESPECIES[k].peso; if (t <= 0) return k; } return 'ipe'; };

// uma bola de copa: icosfera costurada, amassada pelo ruído e colorida por vértice (sombra puxa pro laranja/roxo,
// nunca pro cinza-oliva que o amarelo vira quando só escurece)
let DET_COPA = 3;   // detalhe da bola de copa: 3 no computador, 2 no celular
function copa(cx, cy, cz, raio, esp, r, det = DET_COPA) {
  const g = soldaVertices(new THREE.IcosahedronGeometry(1, det));
  const p = g.attributes.position, n = p.count, cor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const E = ESPECIES[esp], base = new THREE.Color(E.cores[(r() * E.cores.length) | 0]), sombra = new THREE.Color(E.sombra);
  const off = r() * 100, ach = 0.82 + r() * 0.14;
  for (let i = 0; i < n; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = 1 + (R3(x * 1.4 + off, y * 1.4, z * 1.4 + off) * 2 - 1) * 0.5 + (R3(x * 3.6 + off, y * 3.6, z * 3.6) - 0.5) * 0.3;
    const yy = y < 0 ? y * 0.78 : y;
    p.setXYZ(i, cx + x * d * raio, cy + yy * d * raio * ach, Math.min(cz + z * d * raio * 0.72, -0.35));
    uv[i * 2] = Math.atan2(z, x) / TAU * 3 * raio; uv[i * 2 + 1] = y * raio * 1.2;
    const k = sstep(-0.8, 0.9, y) * 0.7 + R3(x * 2.4 + off, y * 2.4, z * 2.4) * 0.5 - 0.08;
    const c = sombra.clone().lerp(base, clamp(k, 0, 1));
    cor[i * 3] = c.r; cor[i * 3 + 1] = c.g; cor[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// uma árvore do corredor de jogo: tronco com raiz, galhos que vêm pra frente, cipós e copas.
// Devolve as geometrias (pra juntar por trecho) e as âncoras (onde o macaco agarra)
function arvoreJogo(x, r, esp, opc = {}) {
  const zb = opc.zb !== undefined ? opc.zb : -2.7 - r() * 1.1;
  const H = opc.H || (4.6 + r() * 2.6);
  const r0 = opc.r0 || (0.3 + r() * 0.12);
  const madeira = [], copas = [], anc = [];
  const topo = new THREE.Vector3(x + (r() - 0.5) * 0.9, H, zb + 0.7);
  const meio = new THREE.Vector3(x + (r() - 0.5) * 0.5, H * 0.5, zb + 0.25);
  const tronco = curva([new THREE.Vector3(x, -0.3, zb), meio, topo], 14);
  madeira.push(tubo(tronco, tronco.map((_, i) => { const t = i / (tronco.length - 1); return lerp(r0, r0 * 0.45, t) + r0 * 0.9 * Math.exp(-t * 14); }), 9, 0.7));
  // raízes aparecendo
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * TAU + r(), L = 0.7 + r() * 0.6;
    madeira.push(tubo(curva([new THREE.Vector3(x, 0.35, zb), new THREE.Vector3(x + Math.cos(a) * L * 0.5, 0.08, zb + Math.sin(a) * L * 0.5), new THREE.Vector3(x + Math.cos(a) * L, -0.08, zb + Math.sin(a) * L)], 5), [0.16, 0.12, 0.08, 0.05, 0.03, 0.02], 5, 0.7));
  }
  // a coroa do ipê: um monte de cachos que se encostam, mais larga que alta, em volta do topo do tronco
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU + r() * 0.8;
    copas.push(copa(topo.x + Math.cos(a) * (1.3 + r() * 0.8), topo.y + 0.9 + r() * 1.2, topo.z - 1.5 + Math.sin(a) * 0.8, 1.15 + r() * 0.45, esp, r));
  }
  copas.push(copa(topo.x, topo.y + 2.0, topo.z - 1.6, 1.35 + r() * 0.4, esp, r));
  const nG = opc.nG || (2 + ((r() * 2.6) | 0));
  let lado = r() < 0.5 ? -1 : 1;
  for (let k = 0; k < nG; k++) {
    lado = -lado;
    const tt = 0.5 + r() * 0.45, ini = tronco[Math.round(tt * (tronco.length - 1))].clone();
    const fimY = clamp(ini.y + 0.4 + r() * 2.6, 4.0, 10.4);
    const fim = new THREE.Vector3(x + lado * (1.5 + r() * 2.9), fimY, (r() - 0.5) * 0.3);
    const ctl = new THREE.Vector3(lerp(ini.x, fim.x, 0.45), Math.max(ini.y, fim.y) + 0.5 + r() * 0.7, lerp(ini.z, fim.z, 0.5));
    const pts = curva([ini, ctl, fim], 12);
    madeira.push(tubo(pts, pts.map((_, i) => lerp(r0 * 0.42, 0.045, i / (pts.length - 1))), 6, 0.9));
    anc.push({ x: fim.x, y: fim.y, z: fim.z, cipo: 0.7 + r() * 1.8 });
    // um galhinho subindo do meio, segurando copa
    const m = pts[6], up = new THREE.Vector3(m.x + lado * 0.6, m.y + 1.4 + r(), m.z - 0.5);
    madeira.push(tubo(curva([m, up], 5), [0.07, 0.06, 0.05, 0.04, 0.03, 0.02], 5, 0.9));
    copas.push(copa(up.x + lado * 0.3, up.y + 0.4, up.z - 1.1, 1.05 + r() * 0.4, esp, r));
    copas.push(copa(lerp(ini.x, fim.x, 0.55), lerp(ini.y, fim.y, 0.55) + 0.9, lerp(ini.z, fim.z, 0.5) - 1.5, 0.95 + r() * 0.35, esp, r));
    copas.push(copa(fim.x - lado * 0.35, fim.y + 0.8, fim.z - 1.5, 0.8 + r() * 0.3, esp, r));
    // às vezes um cipó comprido no meio do galho, que também agarra
    if (r() < 0.45) { const q = pts[8]; anc.push({ x: q.x, y: q.y, z: q.z, cipo: 1.4 + r() * 1.6 }); }
  }
  return { madeira, copas, anc, x, zb, esp };
}

// o capim: milhares de folhas na GPU. O vento e o "tapete rolante" (o capim acompanha a câmera, repetindo
// a cada 60 m) são feitos no shader; a CPU nunca mexe nelas
function capim(qtd, esc) {
  const g = new THREE.BufferGeometry();
  const pos = [0, 0, -0.5, 0, 0, 0.5, 0.33, 0, -0.38, 0.33, 0, 0.38, 0.66, 0, -0.22, 0.66, 0, 0.22, 1, 0, 0];
  const P = new Float32Array(pos.length);
  for (let i = 0; i < 7; i++) { P[i * 3] = pos[i * 3 + 2] * 0.05; P[i * 3 + 1] = pos[i * 3]; P[i * 3 + 2] = 0; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, .8, .6, 0, .8, .6, 0, .85, .52, 0, .85, .52, 0, .9, .43, 0, .9, .43, 0, .95, .3]), 3));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  const mat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.92, side: THREE.DoubleSide });
  const U = { uTempo: { value: 0 }, uCamX: { value: 0 }, uFaixa: { value: 60 } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'uniform float uTempo, uCamX, uFaixa;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float bx = instanceMatrix[3].x, bz = instanceMatrix[3].z, esc = length(instanceMatrix[1].xyz);
      float nx = uCamX + mod(bx - uCamX + uFaixa * 0.5, uFaixa) - uFaixa * 0.5;
      float ang = fract(sin(bx * 12.9898 + bz * 78.233) * 43758.5453) * 6.2831;
      transformed.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * transformed.xz;
      float vento = sin(uTempo * 1.6 + nx * 0.45 + bz * 0.3) * 0.55 + sin(uTempo * 2.9 + nx * 1.3) * 0.22;
      transformed.x += vento * position.y * position.y * 0.32;
      transformed.x += (nx - bx) / esc;
      if (nx < 12.5 || nx > 301.0) transformed *= 0.0;`);
  };
  const m = new THREE.InstancedMesh(g, mat, qtd);
  const r = rng(404), mx = new THREE.Matrix4(), c = new THREE.Color();
  const tons = ['#D9AE57', '#C79945', '#E8C46E', '#B98A3E', '#E0B660', '#A8783A'].map(h => new THREE.Color(h));
  for (let i = 0; i < qtd; i++) {
    let z; do { z = -10 + r() * 17; } while (z > -1.75 && z < 0.55);
    const x = r() * 60, alto = (z < -2.5 || z > 1.2 ? 0.35 + r() * 0.5 : 0.18 + r() * 0.25) * esc;
    mx.makeScale(alto, alto, alto); mx.setPosition(x, 0, z);
    m.setMatrixAt(i, mx);
    c.copy(tons[(r() * tons.length) | 0]).multiplyScalar(0.8 + r() * 0.35);
    m.setColorAt(i, c);
  }
  m.frustumCulled = false;
  m.receiveShadow = true;
  m.U = U;
  return m;
}

// textura de placa escrita (madeira pintada) desenhada num canvas
function placaTex(linhas, o = {}) {
  const c = document.createElement('canvas'); c.width = o.w || 512; c.height = o.h || 256;
  const x = c.getContext('2d');
  x.fillStyle = o.fundo || '#6A3F24'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.06})`; x.fillRect(0, i * c.height / 18, c.width, 2); }
  x.strokeStyle = o.borda || '#F5C02E'; x.lineWidth = 10; x.strokeRect(14, 14, c.width - 28, c.height - 28);
  x.fillStyle = o.letra || '#FFF3E3'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const tam = o.tam || 54;
  linhas.forEach((l, i) => { x.font = `${i === 0 && o.tit ? '400' : '800'} ${i === 0 && o.tit ? tam * 1.15 : tam}px ${i === 0 && o.tit ? 'Bungee' : 'Rubik'}, sans-serif`; x.fillText(l, c.width / 2, c.height / 2 + (i - (linhas.length - 1) / 2) * tam * 1.2); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
  return t;
}

function montaMundo(cena, T, Q) {
  const r = rng(1975);
  const mats = {
    casca: pbr(T, 'casca', { rep: [1, 1], ns: 1.6, ao: true }),
    cipo: (() => { const m = pbr(T, 'casca', { rep: [2, 2], ns: 0.8 }); m.color.set('#8A6A55'); return m; })(),
    flor: (() => { const m = pbr(T, 'flor', { vc: true, ns: 1.2, rough: 0.9 }); return m; })(),
    chao: pbr(T, 'capim', { rep: [66, 22], ns: 1.0 }),
    trilha: pbr(T, 'terra', { ns: 1.4, ao: true }),
    madeira: pbr(T, 'madeira', { ns: 1.0 }),
    concreto: pbr(T, 'concreto', { ns: 1.0 }),
    metal: pbr(T, 'metal', { metal: true, rough: 1, ns: 0.4 }),
    ferro: (() => { const m = pbr(T, 'metal', { metal: true, rough: 1, ns: 0.4 }); m.color.set('#3A2E34'); return m; })(),
  };
  const sombra = o => { o.castShadow = true; o.receiveShadow = true; return o; };

  // --- o chão: terreno com morro atrás e a bacia do lago na esquerda ---
  const gT = new THREE.PlaneGeometry(460, 154, 230, 77);
  gT.rotateX(-Math.PI / 2); gT.translate(150, 0, -43);
  const pT = gT.attributes.position;
  for (let i = 0; i < pT.count; i++) {
    const x = pT.getX(i), z = pT.getZ(i);
    let h = sstep(-12, -60, z) * (5 + 12 * R3(x * 0.012, 0.3, z * 0.012)) + sstep(-40, -110, z) * 8;
    h += (R3(x * 0.15, 1.7, z * 0.15) - 0.5) * 0.35 * sstep(2, 5, Math.abs(z - M.trilha));
    h -= 1.4 * sstep(13.5, 6, x) * sstep(40, 10, Math.abs(z + 10));
    if (z > 10) h -= (z - 10) * 0.04;
    pT.setY(i, h);
  }
  gT.computeVertexNormals();
  const chao = new THREE.Mesh(gT, mats.chao); chao.receiveShadow = true; cena.add(chao);

  // --- a trilha de terra roxa, com a borda irregular ---
  const gL = new THREE.PlaneGeometry(292, 2.9, 292, 6);
  gL.rotateX(-Math.PI / 2); gL.translate(155, 0.02, M.trilha);
  const pL = gL.attributes.position, uvL = gL.attributes.uv;
  for (let i = 0; i < pL.count; i++) {
    const x = pL.getX(i), z = pL.getZ(i), dz = z - M.trilha;
    const borda = Math.abs(dz) > 1.3;
    if (borda) pL.setZ(i, z + Math.sign(dz) * (R3(x * 0.6, 3.1, 0) - 0.5) * 0.6);
    pL.setY(i, 0.02 + (borda ? -0.03 : 0));
    uvL.setXY(i, x / 3.4, pL.getZ(i) / 3.4);
  }
  gL.computeVertexNormals();
  const trilha = new THREE.Mesh(gL, mats.trilha); trilha.receiveShadow = true; cena.add(trilha);

  // --- as árvores do corredor de jogo, juntas por trecho de 50 m (o celular só desenha o trecho à vista) ---
  const anc = [], arvs = [];
  let x = 17;
  while (x < 290) {
    if (Math.abs(x - M.oco.x) < 5.5) { x = M.oco.x + 6; continue; }
    if (x > 271 && x < 286) { x = 286; continue; }
    const a = arvoreJogo(x, r, sorteiaEsp(r));
    arvs.push(a); a.anc.forEach(q => anc.push(q));
    x += 6.2 + r() * 3.6;
  }
  // o quiosque ganha duas árvores de sombra baixas, com galho por cima do balcão (pra dar pra roubar pastel)
  [272.5, 284.8].forEach(px => { const a = arvoreJogo(px, r, 'ipe', { H: 4.2, nG: 2, zb: -3.4 }); arvs.push(a); a.anc.forEach(q => anc.push(q)); });
  // o oco do bando: o tronco grosso, mais velho, com o buraco virado pra trilha
  const oco = arvoreJogo(M.oco.x, r, 'jaca', { H: 8.2, r0: 0.9, nG: 4, zb: -2.5 });
  arvs.push(oco); oco.anc.forEach(q => anc.push(q));
  [[-2.6, 6.3], [2.8, 6.6], [0.4, 9.2], [-4.4, 8.3], [4.6, 8.6]].forEach(([dx, y]) => anc.push({ x: M.oco.x + dx, y, z: 0, cipo: 0.9 + r() }));
  const TRECHO = 50;
  for (let t0 = 0; t0 < 320; t0 += TRECHO) {
    const no = arvs.filter(a => a.x >= t0 && a.x < t0 + TRECHO);
    if (!no.length) continue;
    const gm = junta(no.flatMap(a => a.madeira)), gc = junta(no.flatMap(a => a.copas));
    cena.add(sombra(new THREE.Mesh(gm, mats.casca)));
    cena.add(sombra(new THREE.Mesh(gc, mats.flor)));
  }
  // os galhos extras do oco (as âncoras que não vieram de galho de árvore)
  {
    const galhos = anc.slice(-5).map(a => { const pts = curva([new THREE.Vector3(M.oco.x + Math.sign(a.x - M.oco.x) * 0.6, a.y - 1.2, -1.8), new THREE.Vector3(lerp(M.oco.x, a.x, 0.6), a.y + 0.3, -0.8), new THREE.Vector3(a.x, a.y + 0.05, 0)], 10); return tubo(pts, pts.map((_, i) => lerp(0.16, 0.05, i / 10)), 6, 0.9); });
    cena.add(sombra(new THREE.Mesh(junta(galhos), mats.casca)));
  }
  // um cipó pendurado em cada âncora. Cada vértice sabe de qual âncora é (no atributo de cor): o shader
  // balança o cipó no vento e some com ele quando o macaco tá segurando (aí quem aparece é o cipó do macaco)
  anc.forEach((a, i) => { a.id = i; });
  const cipoU = { uTempo: { value: 0 }, uAtiva: { value: -1 } };
  {
    const gs = anc.map(a => {
      const pts = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(a.x + Math.sin(t * 3 + a.x) * 0.06, a.y - t * a.cipo, a.z + 0.03)); }
      const g = tubo(pts, pts.map((_, i) => lerp(0.035, 0.02, i / 8)), 5, 1.5);
      const n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { c[k * 3] = a.id; c[k * 3 + 1] = a.x; c[k * 3 + 2] = a.y; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return g;
    });
    mats.cipo.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, cipoU);
      sh.vertexShader = 'uniform float uTempo, uAtiva;\nattribute vec3 color;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float desce = color.z - transformed.y;
        transformed.x += sin(uTempo * 1.3 + color.x * 1.7) * 0.07 * desce * desce;
        transformed.z += cos(uTempo * 1.1 + color.x) * 0.04 * desce;
        if (abs(color.x - uAtiva) < 0.5) transformed = vec3(color.y, color.z, 0.0);`);
    };
    for (let t0 = 0; t0 < 320; t0 += TRECHO) {
      const meus = gs.filter((g, i) => anc[i].x >= t0 && anc[i].x < t0 + TRECHO);
      if (!meus.length) continue;
      const v = new THREE.Mesh(junta(meus), mats.cipo); v.castShadow = true; cena.add(v);
    }
  }
  // o buraco do oco: escuro por dentro, com a borda de casca inchada
  const buraco = new THREE.Group();
  const fundo = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshStandardMaterial({ color: '#0E0807', roughness: 1 }));
  fundo.scale.set(1, 1.35, 1);
  const borda = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.16, 10, 28), mats.casca);
  borda.scale.set(1, 1.35, 0.8);
  buraco.add(fundo, borda); buraco.position.set(M.oco.x + 0.1, M.oco.y, -1.55); buraco.rotation.x = -0.1;
  sombra(borda); cena.add(buraco);

  // --- o mato de fundo: árvores instanciadas (poucas formas, muitas cópias, cada uma com a sua cor de flor) ---
  const fundoArv = [];
  const formas = [0, 1, 2, 3].map(k => {
    const rr = rng(900 + k), H = 5 + rr() * 4;
    const tr = curva([new THREE.Vector3(0, -0.3, 0), new THREE.Vector3((rr() - 0.5), H * 0.5, 0), new THREE.Vector3((rr() - 0.5) * 1.5, H, 0)], 8);
    const gTr = tubo(tr, tr.map((_, i) => lerp(0.32, 0.12, i / 8)), 6, 0.7);
    const cs = [];
    for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; cs.push(copa(Math.cos(a) * (1.4 + rr()), H + 0.6 + rr() * 1.8, Math.sin(a) * 1.2, 1.4 + rr() * 0.9, 'branco', rr, 1)); }
    cs.push(copa(0, H + 2.0, 0, 1.8, 'branco', rr, 1));
    const gC = junta(cs);
    // a cor da copa vem da cópia: deixa o vértice só com a luz e a sombra (cinza)
    const cc = gC.attributes.color; for (let i = 0; i < cc.count; i++) { const l = (cc.getX(i) + cc.getY(i) + cc.getZ(i)) / 3; cc.setXYZ(i, l, l * 0.94, l * 0.94); }
    return { gTr, gC };
  });
  const cores = Object.values(ESPECIES).flatMap(e => e.cores.map(h => new THREE.Color(h)));
  const lugares = [];
  for (let i = 0; i < 620; i++) {
    const z = -6.5 - Math.pow(r(), 1.8) * 85, x2 = -50 + r() * 400;
    lugares.push([x2, z, 0.7 + r() * 0.8, (r() * 4) | 0, cores[(r() * cores.length) | 0], r() * TAU]);
  }
  formas.forEach((f, k) => {
    const meus = lugares.filter(l => l[3] === k);
    const iT = new THREE.InstancedMesh(f.gTr, mats.casca, meus.length), iC = new THREE.InstancedMesh(f.gC, mats.flor, meus.length);
    const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    meus.forEach((l, i) => {
      const hz = sstep(-12, -60, l[1]) * (5 + 12 * R3(l[0] * 0.012, 0.3, l[1] * 0.012)) + sstep(-40, -110, l[1]) * 8;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), l[5]); s.setScalar(l[2]); p.set(l[0], hz, l[1]);
      mx.compose(p, q, s); iT.setMatrixAt(i, mx); iC.setMatrixAt(i, mx); iC.setColorAt(i, l[4]);
    });
    iT.receiveShadow = iC.receiveShadow = true;   // o mato de trás não precisa fazer sombra: a sombra só cobre uns 40 m em volta da câmera
    cena.add(iT, iC); fundoArv.push(iT, iC);
  });
  // moitas floridas na frente: dão a moldura de baixo e borram bonito quando o macaco passa voando
  {
    const g = copa(0, 0.3, 0, 0.7, 'branco', rng(77), 2);
    const cc = g.attributes.color; for (let i = 0; i < cc.count; i++) { const l = (cc.getX(i) + cc.getY(i) + cc.getZ(i)) / 3; cc.setXYZ(i, l, l * 0.94, l * 0.94); }
    const n = 240, im = new THREE.InstancedMesh(g, mats.flor, n), mx = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const s = 0.5 + r() * 1.0; mx.makeScale(s * 1.3, s * 0.75, s); mx.setPosition(14 + r() * 282, 0, 1.8 + Math.pow(r(), 1.5) * 6);
      im.setMatrixAt(i, mx); im.setColorAt(i, cores[(r() * cores.length) | 0]);
    }
    im.receiveShadow = true; cena.add(im);
  }

  // --- o lago do Arthur Thomas, na ponta esquerda: a cor sai do céu refletido (PBR) ---
  const aguaN = T.agua.normalMap.clone(); aguaN.repeat.set(14, 14); aguaN.needsUpdate = true;
  const aguaMat = new THREE.MeshStandardMaterial({ color: '#21385F', roughness: 0.06, metalness: 0, normalMap: aguaN, envMapIntensity: 1.4 });
  aguaMat.normalScale.set(0.35, 0.35);
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(140, 120), aguaMat);
  agua.rotation.x = -Math.PI / 2; agua.position.set(-57.5, -0.22, -20); agua.receiveShadow = true;
  cena.add(agua);
  // o deck de madeira na beira
  const deck = new THREE.Group();
  for (let i = 0; i < 9; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 3.2), mats.madeira); t.position.set(7 + i * 0.55, 0.05, -0.6); deck.add(sombra(t)); }
  cena.add(deck);

  // --- bancos, postes, lixeiras e placas ao longo da trilha ---
  const lampadas = [], poças = [];
  const lamp = new THREE.MeshStandardMaterial({ color: '#FFE7B0', emissive: new THREE.Color('#FFC56A'), emissiveIntensity: 0, roughness: 0.4 });
  function banco(bx) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.13), mats.madeira); t.position.set(0, 0.46, -0.18 + i * 0.16); g.add(sombra(t)); }
    for (let i = 0; i < 2; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.05), mats.madeira); t.position.set(0, 0.62 + i * 0.17, -0.28); t.rotation.x = -0.12; g.add(sombra(t)); }
    [-0.75, 0.75].forEach(px => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.5), mats.concreto); p.position.set(px, 0.23, -0.08); g.add(sombra(p)); });
    g.position.set(bx, 0, -2.25); cena.add(g);
  }
  function poste(px) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 4.2, 10), mats.ferro); p.position.y = 2.1;
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), mats.ferro); b.rotation.z = Math.PI / 2; b.position.set(0.32, 4.1, 0);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.25, 12, 1, true), mats.ferro); c.position.set(0.62, 4.02, 0);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), lamp); l.position.set(0.62, 3.9, 0);
    g.add(sombra(p), sombra(b), sombra(c), l); g.position.set(px, 0, -2.0); cena.add(g);
    lampadas.push(l);
    poças.push([px + 0.62, -1.2]);
  }
  function lixeira(px) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.75, 14), (() => { const k = pbr(T, 'metal', { metal: true, rough: 1, ns: 0.3 }); k.color.set('#E24A6E'); k.metalness = 0.6; return k; })());
    m.position.set(px, 0.375, -2.05); cena.add(sombra(m));
  }
  function placa(px, linhas, o = {}) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), mats.madeira); post.position.y = 0.75;
    const mt = new THREE.MeshStandardMaterial({ map: placaTex(linhas, o), roughness: 0.8 });
    const tab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.06), [mats.madeira, mats.madeira, mats.madeira, mats.madeira, mt, mats.madeira]);
    tab.position.y = 1.55;
    g.add(sombra(post), sombra(tab)); g.position.set(px, 0, -2.1); g.rotation.y = o.rot || 0.08; cena.add(g);
  }
  [34, 82, 121, 178, 214, 253].forEach(banco);
  for (let px = 22; px < 292; px += 23) poste(px);
  [44, 131, 191, 241].forEach(lixeira);
  placa(26, ['NÃO ALIMENTE', 'OS MACACOS'], { tit: true, tam: 50 });
  placa(162, ['NÃO ALIMENTE', 'OS MACACOS'], { tit: true, tam: 50 });
  placa(98, ['TRILHA DO LAGO', '← lago   portal →'], { tam: 44 });
  placa(232, ['SALTO BEIJA-FLOR', '600 m →'], { tam: 46, fundo: '#3B2A55', borda: '#FF7FB5' });

  // as poças de luz dos postes na trilha (acendem no fim da tarde)
  const poçaTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,200,120,1)'); g.addColorStop(0.5, 'rgba(255,170,90,.35)'); g.addColorStop(1, 'rgba(255,150,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const poçaMat = new THREE.MeshBasicMaterial({ map: poçaTex, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, opacity: 0 });
  poças.forEach(([px, pz]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.5), poçaMat); m.rotation.x = -Math.PI / 2; m.position.set(px, 0.04, pz); cena.add(m); });

  // --- o quiosque de pastel, perto do portal ---
  const toldoTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#FFF3E3' : '#FF4F9A'; x.fillRect(i * 32, 0, 32, 64); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const qui = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.3), mats.madeira); corpo.position.set(0, 0.52, 0);
  const tampo = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.07, 1.5), mats.concreto); tampo.position.set(0, 1.08, 0.05);
  const fundoQ = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 0.12), mats.madeira); fundoQ.position.set(0, 1.2, -0.95);
  const toldoMat = new THREE.MeshStandardMaterial({ map: toldoTex, roughness: 0.85, side: THREE.DoubleSide });
  const toldo = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.6), toldoMat); toldo.rotation.x = -1.05; toldo.position.set(0, 2.55, -0.25);
  [-1.6, 1.6].forEach(px => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 8), mats.ferro); p.position.set(px, 1.15, 0.55); qui.add(sombra(p)); });
  const pMat = new THREE.MeshStandardMaterial({ map: placaTex(['PASTEL DA KIMIE', 'carne · queijo · palmito'], { tit: true, tam: 40, fundo: '#FFF3E3', letra: '#1B1416', borda: '#FF4F9A' }), roughness: 0.7 });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), pMat); pl.position.set(0, 1.9, -0.88);
  qui.add(sombra(corpo), sombra(tampo), sombra(fundoQ), sombra(toldo), pl);
  qui.position.set(M.quiosque, 0, -2.35); cena.add(qui);

  // --- o portal de entrada ---
  const port = new THREE.Group();
  [-2.6, 2.6].forEach(px => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 0.55), mats.concreto); p.position.set(0, 2.1, px); port.add(sombra(p)); });
  const viga = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 6.4), mats.madeira); viga.position.y = 4.35; port.add(sombra(viga));
  const vMat = new THREE.MeshStandardMaterial({ map: placaTex(['PARQUE', 'ARTHUR THOMAS'], { tit: true, tam: 58, w: 1024, h: 256 }), roughness: 0.7 });
  const vp = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), vMat); vp.position.set(0.27, 5.15, 0); vp.rotation.y = Math.PI / 2; port.add(vp);
  const vfundo = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 5.4), mats.madeira); vfundo.position.set(0.12, 5.15, 0); port.add(sombra(vfundo));
  port.position.set(M.portal, 0, M.trilha); port.rotation.y = -0.35; cena.add(port);

  // --- a Gleba Palhano lá longe: as torres que aparecem do parque, que acendem a janela quando escurece ---
  const jan = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
    const e = document.createElement('canvas'); e.width = 128; e.height = 256; const y = e.getContext('2d');
    x.fillStyle = '#8E8AA6'; x.fillRect(0, 0, 128, 256); y.fillStyle = '#000'; y.fillRect(0, 0, 128, 256);
    const rr = rng(55);
    for (let j = 0; j < 32; j++) for (let i = 0; i < 8; i++) {
      x.fillStyle = rr() < 0.5 ? '#5E6A8A' : '#77809F'; x.fillRect(i * 16 + 3, j * 8 + 2, 10, 5);
      if (rr() < 0.35) { y.fillStyle = rr() < 0.7 ? '#FFC97A' : '#FFE9C2'; y.fillRect(i * 16 + 3, j * 8 + 2, 10, 5); }
    }
    const t1 = new THREE.CanvasTexture(c), t2 = new THREE.CanvasTexture(e); t1.colorSpace = t2.colorSpace = THREE.SRGBColorSpace;
    t1.wrapS = t1.wrapT = t2.wrapS = t2.wrapT = THREE.RepeatWrapping; return [t1, t2];
  })();
  const predioMat = new THREE.MeshStandardMaterial({ map: jan[0], emissiveMap: jan[1], emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0, roughness: 0.32, metalness: 0.25 });
  const predios = new THREE.Group();
  for (let i = 0; i < 34; i++) {
    const w = 16 + r() * 16, h = 50 + r() * 105, d = 16 + r() * 14;
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 18, uv.getY(k) * h / 28);
    const m = new THREE.Mesh(g, predioMat); m.position.set(-260 + i * 24 + (r() - 0.5) * 14, h / 2 - 2, -560 - r() * 220); m.rotation.y = (r() - 0.5) * 0.4;
    predios.add(m);
  }
  cena.add(predios);
  // o morro do outro lado, entre o parque e a cidade
  const morroMat = new THREE.MeshStandardMaterial({ color: '#B98852', roughness: 1 });
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), morroMat); m.scale.set(90 + r() * 80, 20 + r() * 26, 60); m.position.set(-150 + i * 80, -6, -260 - r() * 60); cena.add(m); }

  return {
    anc, mats, agua, aguaN, lampadas, lamp, poçaMat, predioMat, buraco, cipoU,
    passo(t, noite) {
      aguaN.offset.set(t * 0.012, t * 0.007);
      cipoU.uTempo.value = t;
      lamp.emissiveIntensity = sstep(0.05, 0.6, noite) * 6;
      poçaMat.opacity = sstep(0.05, 0.6, noite) * 0.55;
      predioMat.emissiveIntensity = sstep(0.0, 0.7, noite) * 1.6;
    },
  };
}
