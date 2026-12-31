// ===== o macaco, o povo, o Seu Juca e as tralhas: tudo montado de peça, sem modelo baixado =====
// O macaco é um esqueleto de grupos (corpo, cabeça, braços de dois pedaços, pernas, rabo de oito gomos)
// e a pose de cada quadro é calculada: pendurado, voando, correndo no chão, sentado, preso na rede.
let MAT = null;   // os materiais do povo, feitos uma vez (dependem das texturas)
function matsGente(T) {
  const pelo = (cor, brilho) => {
    const m = new THREE.MeshPhysicalMaterial({ map: T.pelo.map, normalMap: T.pelo.normalMap, roughnessMap: T.pelo.orm, color: new THREE.Color(cor), roughness: 1, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(brilho) });
    m.normalScale.set(0.9, 0.9);
    return comSSS(m, '#FF9A5A', 0.22);   // a beira do pelo acende contra o sol
  };
  const tecido = cor => { const m = new THREE.MeshStandardMaterial({ map: T.tecido.map, normalMap: T.tecido.normalMap, roughnessMap: T.tecido.orm, color: new THREE.Color(cor), roughness: 1 }); m.normalScale.set(0.5, 0.5); return comOrm(m, 0.5); };
  // a pele com bump (poro e ruga), e o cabelo do povo com bump de fio (no lugar do normal map: bump é altura pura)
  const RUGAS = BUMP.rugas(), FIOS = BUMP.fios();
  const pele = cor => { const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(cor), roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#FFD6C0'), sheenRoughness: 0.6, bumpMap: RUGAS, bumpScale: 0.9 }); return comSSS(m, '#FF6A4A', 0.55); };
  MAT = {
    // o povo num material só, mas cada região com o seu jeito: a trama do tecido só na roupa, a pele mais lisa e com
    // a luz que atravessa (fica quente na sombra), o cabelo e o branco do olho com brilho (o atributo tipoMat diz quanto)
    branco: new THREE.MeshPhysicalMaterial({ color: '#E8E2D8', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }),
    gente: (() => {
      const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, normalMap: T.tecido.normalMap, roughnessMap: T.tecido.orm }); m.normalScale.set(0.35, 0.35);
      m.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 tipoMat;\nvarying vec2 vTipo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTipo = tipoMat;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTipo;')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.52, vTipo.x); roughnessFactor = mix(roughnessFactor, 0.36, vTipo.y);')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, clamp(vTipo.x + vTipo.y, 0.0, 1.0)));')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.16, 0.05, 0.02) * vTipo.x;');
      };
      m.customProgramCacheKey = () => 'gente1';
      return m;
    })(),
    pelo: pelo('#6E4428', '#D9A070'), peloEsc: pelo('#2C1A12', '#8A6048'), peloClaro: pelo('#E8C79A', '#FFF0D8'), peloGris: pelo('#9C8A80', '#F0E6E0'),
    cara: pele('#E3B58C'), mao: pele('#3A2418'),
    olho: new THREE.MeshPhysicalMaterial({ color: '#120A08', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 }),
    brilho: new THREE.MeshBasicMaterial({ color: '#FFFFFF' }),
    tecido, pele,
    cabelo: cor => new THREE.MeshStandardMaterial({ color: new THREE.Color(cor), roughness: 0.6, bumpMap: FIOS, bumpScale: 1.4 }),
    metal: (cor, r = 0.3) => new THREE.MeshStandardMaterial({ color: new THREE.Color(cor), metalness: 1, roughness: r * 1.8, roughnessMap: T.metal.orm, normalMap: T.metal.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) }),
    plastico: (cor, r = 0.35) => comGrao(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(cor), roughness: r, clearcoat: 0.6, clearcoatRoughness: 0.3 }), { esc: 180, rel: 0.12, asp: 0.22 }),
    comida: (cor, r = 0.55) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(cor), roughness: r, sheen: 0.3, sheenColor: new THREE.Color('#FFE2B0'), normalMap: T.terra.normalMap }),
    tela: () => new THREE.MeshStandardMaterial({ color: '#0A0A10', roughness: 0.15, metalness: 0.1, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.9 }),
    rede: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 4; for (let i = 0; i <= 64; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); return new THREE.MeshStandardMaterial({ color: '#F3E7D6', alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }); })(),
  };
}
const malha = (g, m, sombra = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; return o; };
const bola = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
const capsula = (r, L) => new THREE.CapsuleGeometry(r, L, 4, 10);
// um osso: um grupo na junta com a peça pendurada pra baixo (rodar o grupo dobra a junta)
function osso(L, r, mat) { const g = new THREE.Group(); const p = malha(capsula(r, L), mat); p.position.y = -L / 2; g.add(p); g.peca = p; return g; }

// ---------- as peças do macaco do Blender ----------
// decodifica uma vez (as malhas são as mesmas pra todo macaco; só a cor de vértice muda de um pro outro)
const PECAS_MAC = {}, PECAS_GENTE = {};
function pecaDe(DADOS, nome, esc, cache) {
  if (cache[nome]) return cache[nome];
  const bin = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  const r = {};
  for (const k in DADOS[nome]) {
    const d = DADOS[nome][k];
    const p16 = new Int16Array(bin(d.p)), p = new Float32Array(p16.length); for (let i = 0; i < p.length; i++) p[i] = p16[i] / 32767 * esc;
    const n8 = new Int8Array(bin(d.n)), n = new Float32Array(n8.length); for (let i = 0; i < n.length; i++) n[i] = n8[i] / 127;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.computeBoundingSphere();
    r[k] = { position: g.attributes.position, normal: new THREE.BufferAttribute(n, 3), index: new THREE.BufferAttribute(new Uint16Array(bin(d.i)), 1), w: new Uint8Array(bin(d.w)), esfera: g.boundingSphere };
  }
  return (cache[nome] = r);
}
const pecaMacaco = nome => pecaDe(MACACO_DADOS, nome, 0.5, PECAS_MAC);
// uma malha do Blender com as cores desta pessoa ou macaco (a geometria é a mesma pra todo mundo; a cor é dela)
function malhaPeca(d, cor, mat, matOlho, extra) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', d.corpo.position); g.setAttribute('normal', d.corpo.normal); g.setIndex(d.corpo.index);
  g.setAttribute('color', new THREE.BufferAttribute(cor(d.corpo.w), 3)); g.boundingSphere = d.corpo.esfera;
  if (extra) for (const k in extra) g.setAttribute(k, extra[k](d.corpo.w));
  const m = malha(g, mat);
  if (d.olho) { const go = new THREE.BufferGeometry(); go.setAttribute('position', d.olho.position); go.setAttribute('normal', d.olho.normal); go.setIndex(d.olho.index); go.boundingSphere = d.olho.esfera; m.add(malha(go, matOlho, false)); }
  return m;
}
// a cor de cada vértice: o pelo de base, puxado pro boné escuro, o pelo claro, a pele da cara e a pele preta pelos pesos
function corPorPeso(w, C) {
  const n = w.length / 4, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const e = w[i * 4] / 255, c = w[i * 4 + 1] / 255, f = w[i * 4 + 2] / 255, m = w[i * 4 + 3] / 255, b = Math.max(0, 1 - e - c - f - m);
    out[i * 3] = C.pelo.r * b + C.esc.r * e + C.claro.r * c + C.cara.r * f + C.mao.r * m;
    out[i * 3 + 1] = C.pelo.g * b + C.esc.g * e + C.claro.g * c + C.cara.g * f + C.mao.g * m;
    out[i * 3 + 2] = C.pelo.b * b + C.esc.b * e + C.claro.b * c + C.cara.b * f + C.mao.b * m;
  }
  return out;
}

// ---------- o macaco-prego ----------
// Escala de jogo: um prego de verdade tem uns 45 cm de corpo; aqui ele tem uns 80 cm pra ler na tela do celular
function fazMacaco(o = {}) {
  const raiz = new THREE.Group();          // fica no centro do corpo
  raiz.rotation.order = 'ZYX';            // a rolagem (z) é no plano da tela, depois de virar de lado (y)
  const corpo = new THREE.Group(); raiz.add(corpo);
  // o macaco do jogador ganha cópias marcadas dos materiais (alfa 0: o motion blur não borra ele)
  const mm = x => { if (!o.marca) return x; const c = x.clone(); c.userData = {}; if (x.userData.sss) comSSS(c, ...x.userData.sss); return marcaPersonagem(c); };
  const pelo = mm(o.pelo || MAT.pelo), esc = mm(o.esc || MAT.peloEsc), claro = mm(o.claro || MAT.peloClaro);
  const C = { cara: mm(MAT.cara), mao: mm(MAT.mao), olho: mm(MAT.olho), brilho: mm(MAT.brilho), gris: mm(MAT.peloGris) };
  // o corpo veio do Blender (blender/macaco.py): cada peça tem a origem na junta, e a cor por região sai dos pesos
  // de cada vértice (boné escuro, pelo claro, pele da cara, pele preta) misturando as cores deste macaco
  const cores = { pelo: pelo.color, esc: esc.color, claro: claro.color, cara: C.cara.color, mao: C.mao.color };
  const base = o.pelo || MAT.pelo, mPele = base.clone(); mPele.userData = {}; mPele.color.set('#FFFFFF'); mPele.vertexColors = true; mPele.sheen = 0.3;   // o brilho de pelo é uma cor só: forte, acendia a cara e o boné juntos
  if (base.userData.sss) comSSS(mPele, base.userData.sss[0], base.userData.sss[1] * 0.45);   // a cor clara da cara já acende: menos brilho por trás
  if (o.marca) marcaPersonagem(mPele);
  const peca = nome => malhaPeca(pecaMacaco(nome), w => corPorPeso(w, cores), mPele, C.olho);
  const tronco = peca('tronco'); corpo.add(tronco);
  const pesc = new THREE.Group(); pesc.position.set(0, 0.25, 0.02); corpo.add(pesc);
  const cab = peca('cabeca'); pesc.add(cab);
  const boca = new THREE.Object3D(); boca.position.set(0, 0.05, 0.135); pesc.add(boca);
  // braços e pernas: ombro → cotovelo → pulso; quadril → joelho → tornozelo (o do lado esquerdo é o espelho)
  const membro = (x, y, L1, n1, n2, n3, esq) => {
    const a = new THREE.Group(); a.position.set(x, y, 0); corpo.add(a);
    const pa = peca(n1); if (esq) pa.scale.x = -1; a.add(pa); a.peca = pa;
    const b = new THREE.Group(); b.position.y = -L1; a.add(b);
    const pb = peca(n2); if (esq) pb.scale.x = -1; b.add(pb); b.peca = pb;
    const m = peca(n3); m.position.y = n3 === 'mao' ? -0.19 : -0.17; if (esq) m.scale.x = -1; b.add(m);
    return { a, b, m };
  };
  const bE = membro(-0.16, 0.12, 0.2, 'braco', 'antebraco', 'mao', true), bD = membro(0.16, 0.12, 0.2, 'braco', 'antebraco', 'mao');
  const pE = membro(-0.1, -0.2, 0.17, 'coxa', 'canela', 'pe', true), pD = membro(0.1, -0.2, 0.17, 'coxa', 'canela', 'pe');
  // o rabo: gomos encadeados, cada um vira um pouco, e o conjunto enrola na ponta (o prego enrola o rabo)
  const rabo = []; let pai = corpo;
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(); g.position.set(0, i === 0 ? -0.22 : 0.085, i === 0 ? -0.14 : 0);
    const s = malha(capsula(0.038 - i * 0.0025, 0.07), i > 6 ? esc : pelo); s.position.y = 0.04; g.add(s);
    pai.add(g); rabo.push(g); pai = g;
  }
  if (o.barba) { const b = malha(bola(0.09, 12, 10), C.gris); b.scale.set(1.1, 1.2, 0.7); b.position.set(0, 0.03, 0.1); pesc.add(b); }
  // a pilha de tralha nas costas
  const costas = new THREE.Group(); costas.position.set(0, 0.06, -0.2); corpo.add(costas);
  raiz.userData = { corpo, pesc, cab, bE, bD, pE, pD, rabo, costas, boca };
  return raiz;
}
// pose do macaco: estado e quanto tempo, a direção que ele olha, o ângulo do corpo
function poseMacaco(m3, s, t) {
  const U = m3.userData;
  const f = s.dir;
  const lerpR = (o, x, y, z, k = 0.35) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
  // vira de perfil pra onde vai, puxando um pouco pra câmera (pra ver a cara)
  const yaw = f > 0 ? 0.9 : -0.9;
  m3.rotation.y += (yaw - m3.rotation.y) * 0.2;
  let rx = 0, rz = 0;
  const balanço = Math.sin(t * 9);
  if (s.estado === 'pendurado') {
    // o corpo segue a corda: o braço de cima aponta pro ponto onde o cipó tá preso
    const ang = Math.atan2(s.ax - s.x, s.ay - s.y);
    rz = -ang;
    const mao = f > 0 ? U.bD : U.bE, outra = f > 0 ? U.bE : U.bD;
    lerpR(mao.a, 0, 0, Math.PI * (f > 0 ? 1 : -1) * 0.98, 0.5); lerpR(mao.b, 0, 0, 0, 0.5);
    lerpR(outra.a, 0.6, 0, (f > 0 ? -1 : 1) * (1.2 + Math.sin(t * 3) * 0.3)); lerpR(outra.b, 0, 0, (f > 0 ? -1 : 1) * 0.6);
    const vel = s.vt;
    lerpR(U.pE.a, clamp(-vel * 0.05, -0.8, 0.8), 0, 0.25); lerpR(U.pD.a, clamp(-vel * 0.05, -0.8, 0.8) + 0.3, 0, -0.25);
    lerpR(U.pE.b, -0.5, 0, 0); lerpR(U.pD.b, -0.7, 0, 0);
  } else if (s.estado === 'voando') {
    // braço aberto, perna esticada pra trás, o corpo deita no sentido do voo
    rz = clamp(-s.vx * 0.03 * f, -0.9, 0.9) * f;
    rx = clamp(s.vy * 0.03, -0.6, 0.6);
    if (s.giro) rz += s.giro;
    lerpR(U.bE.a, -0.4, 0, -2.3 + Math.sin(t * 14) * 0.15); lerpR(U.bD.a, -0.4, 0, 2.3 - Math.sin(t * 14) * 0.15);
    lerpR(U.bE.b, 0, 0, -0.3); lerpR(U.bD.b, 0, 0, 0.3);
    lerpR(U.pE.a, 0.9, 0, 0.4); lerpR(U.pD.a, 0.6, 0, -0.4); lerpR(U.pE.b, -1.1, 0, 0); lerpR(U.pD.b, -0.9, 0, 0);
  } else if (s.estado === 'chao') {
    // corre de quatro: o corpo deita e as patas trocam
    rx = 1.15; const c = Math.sin(t * 16);
    lerpR(U.bE.a, -0.9 + c * 0.7, 0, 0, 0.6); lerpR(U.bD.a, -0.9 - c * 0.7, 0, 0, 0.6);
    lerpR(U.bE.b, -0.3, 0, 0, 0.6); lerpR(U.bD.b, -0.3, 0, 0, 0.6);
    lerpR(U.pE.a, -1.0 - c * 0.7, 0, 0, 0.6); lerpR(U.pD.a, -1.0 + c * 0.7, 0, 0, 0.6);
    lerpR(U.pE.b, 0.6, 0, 0, 0.6); lerpR(U.pD.b, 0.6, 0, 0, 0.6);
  } else if (s.estado === 'sentado') {
    lerpR(U.bE.a, 0.6, 0, -0.3); lerpR(U.bD.a, -0.2 + Math.sin(t * 2) * 0.3, 0, 0.5 + Math.sin(t * 6) * 0.1);
    lerpR(U.bE.b, -1.2, 0, 0); lerpR(U.bD.b, -1.6, 0, 0);
    lerpR(U.pE.a, -1.5, 0, 0.3); lerpR(U.pD.a, -1.5, 0, -0.3); lerpR(U.pE.b, 1.4, 0, 0); lerpR(U.pD.b, 1.4, 0, 0);
  } else if (s.estado === 'preso') {
    rz = Math.sin(t * 20) * 0.25;
    lerpR(U.bE.a, 0, 0, -2.6 + balanço * 0.5, 0.6); lerpR(U.bD.a, 0, 0, 2.6 - balanço * 0.5, 0.6);
    lerpR(U.pE.a, 0.4 + balanço * 0.4, 0, 0.3, 0.6); lerpR(U.pD.a, 0.4 - balanço * 0.4, 0, -0.3, 0.6);
  }
  U.corpo.rotation.x += (rx - U.corpo.rotation.x) * 0.3;
  const alvoZ = rz;
  // o corpo roda em torno do eixo da tela (z do mundo); como a raiz tá virada de lado, roda a raiz
  m3.rotation.z += (alvoZ - m3.rotation.z) * 0.35;
  // cabeça olhando pra frente, rabo que ondula e enrola na ponta
  U.pesc.rotation.x = -U.corpo.rotation.x * 0.7 + Math.sin(t * 2.3) * 0.05;
  U.rabo.forEach((g, i) => {
    const enrola = s.estado === 'sentado' ? 0.35 : 0.18 + i * 0.03;
    g.rotation.x = (i === 0 ? -1.9 : -enrola) + Math.sin(t * 4 - i * 0.6) * 0.12 * (1 + (s.estado === 'voando' ? 1.5 : 0));
    g.rotation.z = Math.sin(t * 3 - i * 0.5) * 0.08;
  });
  // a boca: abre num sorriso quando ele pega alguma coisa
  U.boca.scale.setScalar(s.sorri > 0 ? 1.6 : 1);
}

// ---------- as tralhas que o povo carrega ----------
const ITENS = {
  pastel:    { nome: 'pastel', pede: 'um pastel', plural: 'pastéis', valor: 9, peso: 1 },
  coxinha:   { nome: 'coxinha', pede: 'uma coxinha', plural: 'coxinhas', valor: 7, peso: 1 },
  pipoca:    { nome: 'pipoca', pede: 'uma pipoca', plural: 'pipocas', valor: 8, peso: 1 },
  sorvete:   { nome: 'sorvete', pede: 'um sorvete', plural: 'sorvetes', valor: 12, peso: 1 },
  banana:    { nome: 'cacho de banana', pede: 'um cacho de banana', plural: 'cachos de banana', valor: 7, peso: 2 },
  marmita:   { nome: 'marmita', pede: 'uma marmita', plural: 'marmitas', valor: 25, peso: 3 },
  bone:      { nome: 'boné', pede: 'um boné', plural: 'bonés', valor: 70, peso: 1 },
  oculos:    { nome: 'óculos escuros', pede: 'uns óculos escuros', plural: 'óculos escuros', valor: 180, peso: 1 },
  chave:     { nome: 'chave do carro', pede: 'uma chave de carro', plural: 'chaves de carro', valor: 450, peso: 1 },
  celular:   { nome: 'celular', pede: 'um celular', plural: 'celulares', valor: 1300, peso: 1 },
  selfie:    { nome: 'celular da selfie', pede: 'um celular', plural: 'celulares da selfie', valor: 1500, peso: 1 },
  live:      { nome: 'celular da live', pede: 'um celular', plural: 'celulares da live', valor: 2100, peso: 1 },
  dentadura: { nome: 'dentadura do Seu Bené', pede: 'uma dentadura', plural: 'dentaduras', valor: 1800, peso: 1 },
};
function fazItem(k) {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = malha(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  if (k === 'pastel') {
    // meia-lua frita, com a beira apertada no garfo
    const geo = new THREE.CylinderGeometry(0.11, 0.11, 0.035, 20, 1, false, 0, Math.PI);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > 0.1) { const a = Math.atan2(z, x); p.setY(i, p.getY(i) * (1 + Math.sin(a * 22) * 0.4)); } else p.setY(i, p.getY(i) * 1.3); }
    geo.computeVertexNormals();
    add(geo, MAT.comida('#E3A646', 0.42), 0, 0, 0, Math.PI / 2, 0, 0);
  } else if (k === 'coxinha') {
    const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(Math.sin(t * Math.PI) * 0.06 * (1 - t * 0.55) + 0.002, t * 0.14 - 0.07)); }
    add(new THREE.LatheGeometry(pts, 16), MAT.comida('#C47A30', 0.7));
  } else if (k === 'pipoca') {
    const t = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#FFF3E3' : '#E8323A'; x.fillRect(i * 8, 0, 8, 32); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
    add(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 12, 1, true), new THREE.MeshStandardMaterial({ map: t, normalMap: MAT.gente.normalMap, roughness: 0.8, side: THREE.DoubleSide }));
    const pm = MAT.comida('#FFF1D6', 0.8);
    for (let i = 0; i < 9; i++) add(bola(0.022, 6, 5), pm, (Math.random() - 0.5) * 0.08, 0.075 + Math.random() * 0.03, (Math.random() - 0.5) * 0.08);
  } else if (k === 'sorvete') {
    add(new THREE.ConeGeometry(0.04, 0.13, 12), MAT.comida('#C88A44', 0.7), 0, -0.04, 0, Math.PI, 0, 0);
    add(bola(0.048, 14, 10), MAT.plastico('#FF8FB8', 0.25), 0, 0.045, 0);
  } else if (k === 'banana') {
    const am = MAT.plastico('#F5C20E', 0.5);
    for (let i = 0; i < 4; i++) { const pts = curva([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06 + i * 0.01, 0.05, (i - 1.5) * 0.03), new THREE.Vector3(0.1, 0.13, (i - 1.5) * 0.04)], 8); g.add(malha(tubo(pts, pts.map((_, j) => 0.022 * Math.sin((j + 1) / 10 * Math.PI) + 0.006), 7), am)); }
    add(bola(0.025, 8, 6), MAT.comida('#5A3A1E', 0.8), 0, 0, 0);
  } else if (k === 'marmita') {
    const mt = MAT.metal('#D9D4CC', 0.32);
    add(new THREE.BoxGeometry(0.2, 0.07, 0.14), mt); add(new THREE.BoxGeometry(0.205, 0.015, 0.145), mt, 0, 0.042, 0);
  } else if (k === 'bone') {
    const vm = MAT.tecido('#D8323A');
    add(new THREE.SphereGeometry(0.1, 16, 8, 0, TAU, 0, Math.PI / 2), vm);
    const aba = add(new THREE.CylinderGeometry(0.09, 0.09, 0.01, 16, 1, false, -Math.PI / 2, Math.PI), vm, 0, 0.005, 0.06);
    aba.scale.set(1, 1, 1.1);
  } else if (k === 'oculos') {
    const ar = MAT.metal('#222026', 0.35), lente = new THREE.MeshPhysicalMaterial({ color: '#1A1218', roughness: 0.04, metalness: 0.3, clearcoat: 1 });
    [-1, 1].forEach(s => { add(new THREE.TorusGeometry(0.03, 0.006, 6, 18), ar, s * 0.038, 0, 0); add(new THREE.CircleGeometry(0.03, 18), lente, s * 0.038, 0, 0.001); });
    add(new THREE.BoxGeometry(0.02, 0.005, 0.005), ar, 0, 0.008, 0);
  } else if (k === 'chave') {
    const ou = MAT.metal('#E0B04A', 0.28);
    add(new THREE.TorusGeometry(0.03, 0.006, 6, 18), ou, 0, 0.03, 0);
    add(new THREE.BoxGeometry(0.018, 0.07, 0.006), MAT.metal('#C9CED6', 0.25), 0, -0.02, 0);
    add(new THREE.BoxGeometry(0.04, 0.03, 0.015), MAT.plastico('#1B1416', 0.4), 0.04, 0.03, 0);
  } else if (k === 'celular' || k === 'selfie' || k === 'live') {
    const tela = MAT.tela();
    const tx = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); const gr = x.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, k === 'live' ? '#FF4F9A' : '#6FA8E8'); gr.addColorStop(1, k === 'live' ? '#FF9A4A' : '#F5C02E'); x.fillStyle = gr; x.fillRect(0, 0, 64, 128); if (k === 'live') { x.fillStyle = '#E8323A'; x.fillRect(6, 8, 30, 14); x.fillStyle = '#fff'; x.font = '800 10px Rubik,sans-serif'; x.fillText('AO VIVO', 8, 19); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    tela.emissiveMap = tx;
    add(new THREE.BoxGeometry(0.075, 0.15, 0.01), MAT.metal('#2A2A30', 0.25));
    add(new THREE.PlaneGeometry(0.068, 0.14), tela, 0, 0, 0.0055);
    if (k === 'selfie') add(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6), MAT.metal('#1B1416', 0.4), 0, -0.5, 0);
  } else if (k === 'dentadura') {
    const gengiva = MAT.plastico('#E87A9A', 0.2), dente = MAT.plastico('#FFFDF7', 0.12);
    add(new THREE.TorusGeometry(0.045, 0.014, 8, 18, Math.PI), gengiva, 0, 0, 0, Math.PI / 2, 0, 0);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (i + 0.5) / 9; add(new THREE.BoxGeometry(0.014, 0.016, 0.01), dente, Math.cos(a) * 0.045, -0.012, Math.sin(a) * 0.045, 0, -a + Math.PI / 2, 0); }
  }
  g.userData.k = k;
  return g;
}

// ---------- o povo da trilha ----------
// cada tipo: quem é, a altura, a pressa, a roupa, o que carrega e onde, e o que grita quando perde
const TIPOS = {
  nene:    { nome: 'Seu Nenê', alt: 1.62, vel: 0.75, pele: '#C98E62', cab: '#E8E4DE', camisa: '#E9D6B4', calca: '#6A4A36', item: 'pastel', onde: 'mao', chapeu: true, peso: 10,
             falas: ['Ô, meu pastel!', 'Esse macaco não tem mãe?', 'Quarenta anos vindo aqui sossegado.'] },
  bene:    { nome: 'Seu Bené', alt: 1.6, vel: 0.65, pele: '#6B4630', cab: '#DCD6D0', camisa: '#7FA6D9', calca: '#3A3040', item: 'dentadura', onde: 'mao', peso: 0,
             falas: ['Minha dentadura!', 'Devolve, ô bicho, que amanhã tem almoço de família!'] },
  lari:    { nome: 'Lari', alt: 1.66, vel: 3.1, pele: '#E2B48E', cab: '#3A2418', camisa: '#FF4F9A', calca: '#2A2236', item: 'celular', onde: 'mao', rabo: true, corre: true, peso: 8,
             falas: ['Meu celular!', 'Tava no meio do treino!', 'Volta aqui, macaco!'] },
  kaue:    { nome: 'Kauê', alt: 1.78, vel: 1.2, pele: '#8C5A3C', cab: '#1B1416', camisa: '#F5C02E', calca: '#3D4A70', item: 'selfie', onde: 'alto', peso: 6,
             falas: ['A selfie, cara!', 'Pelo menos ele saiu bem na foto.', 'Ô, devolve o pau de selfie!'] },
  juninho: { nome: 'Juninho', alt: 1.12, vel: 1.15, pele: '#D8A27A', cab: '#5A3420', camisa: '#4AA8FF', calca: '#E8E0D0', item: 'sorvete', onde: 'mao', crianca: true, peso: 8,
             falas: ['Mãe! O macaco!', 'Meu sorveteee!'] },
  cida:    { nome: 'Dona Cida', alt: 1.55, vel: 0.9, pele: '#A86E4A', cab: '#2A1A12', camisa: '#B07CFF', calca: '#5A3A55', item: 'banana', onde: 'mao', coque: true, peso: 9,
             falas: ['Minhas bananas!', 'Era pra vitamina!', 'Pode levar, mas devolve a sacola!'] },
  valdir:  { nome: 'Valdir', alt: 1.74, vel: 1.35, pele: '#7A4E34', cab: '#1B1416', camisa: '#E07A3A', calca: '#2E3550', item: 'marmita', onde: 'mao', peso: 7,
             falas: ['Meu almoço!', 'Era feijoada, macaco!', 'Hoje eu almoço o quê?'] },
  turista: { nome: 'Tio Zé', alt: 1.75, vel: 1.05, pele: '#F0C8A8', cab: '#8A6A50', camisa: '#FF8FB8', calca: '#E8D8B8', item: 'oculos', onde: 'rosto', peso: 8,
             falas: ['Meus óculos!', 'Paguei caro nesse óculos!', 'Não tô enxergando nada agora!'] },
  jairo:   { nome: 'Seu Jairo', alt: 1.72, vel: 1.25, pele: '#D49A70', cab: '#5A4A40', camisa: '#3D4A70', calca: '#1F1B24', item: 'chave', onde: 'mao', barriga: true, peso: 6,
             falas: ['A chave do carro!', 'Como é que eu vou embora agora?', 'Pelo amor de Deus, a chave!'] },
  brenda:  { nome: 'Brenda', alt: 1.65, vel: 1.0, pele: '#B9825C', cab: '#F5C02E', camisa: '#FFF3E3', calca: '#FF4F9A', item: 'live', onde: 'peito', rabo: true, peso: 4,
             falas: ['Gente, o macaco entrou na live!', 'Bateu mil pessoas assistindo!', 'Ele levou a live inteira!'] },
  gabi:    { nome: 'Gabi', alt: 1.58, vel: 1.15, pele: '#E8BC98', cab: '#7A3A22', camisa: '#FFC93C', calca: '#3A2340', item: 'pipoca', onde: 'mao', peso: 8,
             falas: ['Minha pipoca!', 'Ele comeu tudo na minha cara!'] },
  biel:    { nome: 'Biel', alt: 1.76, vel: 1.4, pele: '#5E3B28', cab: '#1B1416', camisa: '#1F1B24', calca: '#5A6A8A', item: 'bone', onde: 'cabeca', peso: 8,
             falas: ['Meu boné!', 'Era edição limitada!', 'Ele ficou melhor que eu com ele.'] },
  tonhao:  { nome: 'Tonhão', alt: 1.82, vel: 1.2, pele: '#9A6444', cab: '#2A1A12', camisa: '#E8323A', calca: '#2A2236', item: 'coxinha', onde: 'mao', barriga: true, peso: 9,
             falas: ['Minha coxinha!', 'Ô loco, nem deu tempo de morder.'] },
};
// o corpo veio do Blender (blender/gente.py): homem, mulher ou barrigudo, cabelo curto ou comprido, medido pra 1,70 m.
// Cada peça escala pela altura; a criança ganha a cabeça maior. A cor de cada um sai dos pesos de vértice.
const MULHER = { lari: 1, cida: 1, brenda: 1, gabi: 1 }, CAB_LONGO = { gabi: 1 };
function corGente(w, C) {
  const n = w.length / 4, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = w[i * 4] / 255, b = w[i * 4 + 1] / 255, c = w[i * 4 + 2] / 255, d = w[i * 4 + 3] / 255, p = Math.max(0, 1 - a - b - c - d);
    for (let j = 0; j < 3; j++) { const q = ['r', 'g', 'b'][j]; out[i * 3 + j] = C.pele[q] * p + C.camisa[q] * a + C.calca[q] * b + C.cab[q] * c + C.sapato[q] * d; }
  }
  return out;
}
const TIPO_MAT = {};
function tipoMat(nome, w) {
  if (TIPO_MAT[nome]) return TIPO_MAT[nome];
  const n = w.length / 4, out = new Float32Array(n * 2), cab = nome.startsWith('cabeca');
  for (let i = 0; i < n; i++) {
    const a = w[i * 4] / 255, b = w[i * 4 + 1] / 255, c = w[i * 4 + 2] / 255, d = w[i * 4 + 3] / 255;
    // na cabeça o 1º peso é o branco do olho (brilha) e o 2º o lábio (pele); no corpo são camisa e calça (tecido)
    out[i * 2] = cab ? Math.max(0, 1 - a - c - d) : Math.max(0, 1 - a - b - c - d);
    out[i * 2 + 1] = cab ? c * 0.8 + a : d * 0.6;   // o sapato e o cinto, de couro, brilham um pouco
  }
  return (TIPO_MAT[nome] = new THREE.BufferAttribute(out, 2));
}
// ---------- o rosto de verdade (blender/rosto.py, da malha base do MakeHuman, CC0) ----------
// A cabeça vem com as deformações de gênero, idade e origem e as de cada traço (nariz, boca, queixo, bochecha, olho,
// testa, sobrancelha, formato). Cada pessoa mistura do jeito dela: a mistura é sempre a mesma pro mesmo nome.
let RB = null;
function rostoBase() {
  if (RB) return RB;
  const D = ROSTO_DADOS, bin = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  const p16 = new Int16Array(bin(D.p)), P = new Float32Array(p16.length); for (let i = 0; i < P.length; i++) P[i] = p16[i] / 32767 * 0.25;
  const alvos = {};
  for (const k in D.alvos) { const a = D.alvos[k]; const d8 = new Int8Array(bin(a.d)); const d = new Float32Array(d8.length); for (let i = 0; i < d.length; i++) d[i] = d8[i] / 127 * a.e; alvos[k] = { i: new Uint16Array(bin(a.i)), d }; }
  const w = {}; for (const k in D) if (k.startsWith('w_')) w[k.slice(2)] = new Uint8Array(bin(D[k]));
  const cabelo = {}, cc = {}; for (const k in D.cabelo) cabelo[k] = pecaDe(D.cabelo, k, 2, cc);
  RB = { P, I: new Uint16Array(bin(D.i)), nv: D.nv, alvos, w, cabelo, olho: D.olho, marcos: D.marcos };
  return RB;
}
const CORTE_CABELO = { nene: 'careca', bene: 'careca', lari: 'preso', kaue: 'crespo', juninho: 'curto', cida: 'preso', valdir: 'curto', turista: 'curto',
  jairo: 'careca', brenda: 'preso', gabi: 'longo', biel: 'crespo', tonhao: 'curto', juca: 'curto' };
const VELHO = { nene: 1, bene: 1 };
// os traços que variam de um pro outro (o par aumenta/diminui vira um número só)
const TRACOS = [['nose-scale-horiz-incr', 'nose-scale-horiz-decr'], ['nose-scale-vert-incr'], ['nose-scale-depth-incr'], ['nose-hump-incr'], ['nose-point-width-incr'],
  ['nose-nostrils-width-incr'], ['nose-trans-up'], ['mouth-scale-horiz-incr', 'mouth-scale-horiz-decr'], ['mouth-lowerlip-volume-incr'], ['mouth-upperlip-volume-incr'],
  ['mouth-lowerlip-height-incr'], ['mouth-upperlip-height-incr'], ['chin-prominent-incr', 'chin-prominent-decr'], ['chin-width-incr', 'chin-width-decr'], ['chin-height-incr'],
  ['l-cheek-bones-incr', null, 'r-cheek-bones-incr'], ['l-eye-scale-incr', 'l-eye-scale-decr', 'r-eye-scale-incr', 'r-eye-scale-decr'], ['head-fat-incr', 'head-fat-decr'],
  ['head-oval'], ['head-round'], ['head-square'], ['forehead-trans-forward'], ['forehead-scale-vert-incr'], ['eyebrows-trans-up'], ['eyebrows-trans-forward']];
function fazRosto(tp, T, C, fem) {
  const R = rostoBase(), P = Float32Array.from(R.P), rnd = (() => { let a = hashS(tp) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
  const soma = (nome, k) => { const a = R.alvos[nome]; if (!a || !k) return; for (let j = 0; j < a.i.length; j++) { const i = a.i[j] * 3; P[i] += a.d[j * 3] * k; P[i + 1] += a.d[j * 3 + 1] * k; P[i + 2] += a.d[j * 3 + 2] * k; } };
  // a origem pela cor da pele (mais escura, mais africana), o gênero e a idade; tira a referência (homem caucasiano jovem)
  const L = C.pele.r * 0.3 + C.pele.g * 0.59 + C.pele.b * 0.11, afr = Math.min(1, Math.max(0, (0.42 - L) / 0.32));
  const g = fem ? 'female' : 'male', idade = T.crianca ? 'child' : VELHO[tp] ? 'old' : 'young';
  const em = (e, w) => { const n = `${e}-${idade === 'child' ? 'male' : g}-${idade}`; soma(R.alvos[n] ? n : `${e}-${g}-young`, w); };
  em('african', afr); em('caucasian', 1 - afr); soma('caucasian-male-young', -1);
  for (const tr of TRACOS) {
    const v = (rnd() * 2 - 1) * 0.75;
    if (tr.length === 4) { soma(v > 0 ? tr[0] : tr[1], Math.abs(v)); soma(v > 0 ? tr[2] : tr[3], Math.abs(v)); }
    else if (tr.length === 3) { if (v > 0) { soma(tr[0], v); soma(tr[2], v); } }
    else if (tr.length === 2) soma(v > 0 ? tr[0] : tr[1], Math.abs(v));
    else if (v > 0) soma(tr[0], v);
  }
  // os olhos voltam pro lugar (a mistura mexe na altura do corpo inteiro), e o olho de cada lado sai do meio dele
  const media = ids => { const m = [0, 0, 0]; for (const i of ids) { m[0] += P[i * 3]; m[1] += P[i * 3 + 1]; m[2] += P[i * 3 + 2]; } return m.map(c => c / ids.length); };
  const ol = media(R.olho.l), or = media(R.olho.r), mo = R.marcos.olho, d = [-(ol[0] + or[0]) / 2, mo[1] - (ol[1] + or[1]) / 2, mo[2] - (ol[2] + or[2]) / 2];
  for (let i = 0; i < P.length; i += 3) { P[i] += d[0]; P[i + 1] += d[1]; P[i + 2] += d[2]; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(new THREE.BufferAttribute(R.I, 1)); geo.computeVertexNormals();
  const corte = CORTE_CABELO[tp] || (fem ? 'longo' : 'curto'), w = R.w[corte], n = P.length / 3, cor = new Float32Array(n * 3), tm = new Float32Array(n * 2);
  const labio = C.pele.clone().lerp(new THREE.Color('#A8343A'), 0.42);
  for (let i = 0; i < n; i++) {
    const b = i < R.nv ? w[i * 2] / 255 : 0, c = i < R.nv ? w[i * 2 + 1] / 255 : 0, p = Math.max(0, 1 - b - c);
    cor[i * 3] = C.pele.r * p + labio.r * b + C.cab.r * c; cor[i * 3 + 1] = C.pele.g * p + labio.g * b + C.cab.g * c; cor[i * 3 + 2] = C.pele.b * p + labio.b * b + C.cab.b * c;
    tm[i * 2] = p + b; tm[i * 2 + 1] = c * 0.6;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3)); geo.setAttribute('tipoMat', new THREE.BufferAttribute(tm, 2));
  const grupo = new THREE.Group(); grupo.add(malha(geo, MAT.gente));
  // os olhos: o branco e a íris escura, um pouco pra frente
  const r = R.olho.raio;
  for (const c of [[ol[0] + d[0], ol[1] + d[1], ol[2] + d[2]], [or[0] + d[0], or[1] + d[1], or[2] + d[2]]]) {
    const br = new THREE.Mesh(GEO_OLHO.branco, MAT.branco); br.position.set(c[0], c[1], c[2]); br.scale.setScalar(r * 0.97); grupo.add(br);
    const ir = new THREE.Mesh(GEO_OLHO.iris, MAT.olho); ir.position.set(c[0], c[1], c[2] + r * 0.6); ir.scale.setScalar(r * 0.5); grupo.add(ir);
  }
  // o cabelo de verdade, um pouco maior ou menor conforme a cabeça dessa pessoa (o cabelo nasceu na cabeça de referência)
  const hc = R.cabelo[corte];
  if (hc) {
    let lx = 0; for (let i = 0; i < R.nv; i++) { const y = P[i * 3 + 1]; if (y > 0.03 && y < 0.07) lx = Math.max(lx, Math.abs(P[i * 3])); }
    const esc = lx > 0 ? lx / (fem && (corte === 'longo' || corte === 'preso') ? R.marcos.larguraF : R.marcos.largura) : 1;
    const hm = malhaPeca(hc, ww => { const o = new Float32Array(ww.length / 4 * 3); for (let i = 0; i < o.length; i += 3) { o[i] = C.cab.r; o[i + 1] = C.cab.g; o[i + 2] = C.cab.b; } return o; }, MAT.gente, MAT.olho,
      { tipoMat: ww => { const o = new Float32Array(ww.length / 2); for (let i = 1; i < o.length; i += 2) o[i] = 0.8; return new THREE.BufferAttribute(o, 2); } });
    const cz = mo[2] - 0.085; hm.scale.setScalar(esc); hm.position.set(0, (mo[1] + 0.01) * (1 - esc), cz * (1 - esc)); grupo.add(hm);
  }
  return grupo;
}
let GEO_OLHO = null;
function fazPessoa(tp) {
  const T = TIPOS[tp], k = T.alt / 1.7, g = new THREE.Group(), fem = !!MULHER[tp], kh = k * (T.crianca ? 1.35 : 1);
  if (!GEO_OLHO) GEO_OLHO = { branco: new THREE.SphereGeometry(1, 16, 12), iris: new THREE.SphereGeometry(1, 12, 8) };
  const C = { pele: new THREE.Color(T.pele), camisa: new THREE.Color(T.camisa), calca: new THREE.Color(T.calca), cab: new THREE.Color(T.cab), sapato: new THREE.Color(T.sapato || '#2A2226') };
  // na cabeça, os dois primeiros pesos são o branco do olho e o lábio (o lábio é a pele puxada pro vermelho)
  const CR = { ...C, camisa: new THREE.Color('#EDE6DC'), calca: C.pele.clone().lerp(new THREE.Color('#B23A36'), 0.5) };
  const peca = (nome, esc, esq) => { const m = malhaPeca(pecaDe(GENTE_DADOS, nome, 2, PECAS_GENTE), w => corGente(w, nome.startsWith('cabeca') ? CR : C), MAT.gente, MAT.olho, { tipoMat: w => tipoMat(nome, w) }); m.scale.set(esq ? -esc : esc, esc, esc); return m; };
  const cab = MAT.cabelo(T.cab);
  const tronco = peca(T.barriga ? 'tronco_b' : fem ? 'tronco_f' : 'tronco_m', k); g.add(tronco);
  const pernas = [-1, 1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.1 * k, 0.92 * k, 0); p.add(peca('coxa', k, s < 0));
    const c = new THREE.Group(); c.position.y = -0.46 * k; c.add(peca('canela', k, s < 0)); p.add(c);
    const pe = peca('pe', k, s < 0); pe.position.y = -0.44 * k; c.add(pe); g.add(p); return { p, c, pe };
  });
  const cabeca = new THREE.Group(); cabeca.position.y = 1.58 * k; g.add(cabeca);
  const rosto = fazRosto(tp, T, C, fem); rosto.scale.setScalar(kh); cabeca.add(rosto);
  if (T.coque) { const c = malha(bola(0.05 * kh, 10, 8), cab); c.position.set(0, 0.09 * kh, -0.075 * kh); cabeca.add(c); }
  if (T.rabo) { const c = malha(capsula(0.03 * kh, 0.15 * kh), cab); c.position.set(0, 0.0, -0.105 * kh); c.rotation.x = 0.45; cabeca.add(c); }
  if (T.chapeu) { const ch = new THREE.Group(); const pm = MAT.tecido('#D8B068'); ch.add(malha(new THREE.CylinderGeometry(0.085 * kh, 0.095 * kh, 0.09 * kh, 16), pm)); const aba = malha(new THREE.CylinderGeometry(0.19 * kh, 0.19 * kh, 0.012, 20), pm); aba.position.y = -0.04 * kh; ch.add(aba); ch.position.set(0, 0.115 * kh, 0.01 * kh); cabeca.add(ch); }
  const boca = new THREE.Object3D(); cabeca.add(boca);   // a boca agora é do rosto (o que mexia nela segue funcionando)
  const ox = (fem ? 0.18 : 0.2) * k;
  const bracos = [-1, 1].map(s => {
    const a = new THREE.Group(); a.position.set(s * ox, 1.39 * k, 0); a.add(peca('braco', k, s < 0));
    const b = new THREE.Group(); b.position.y = -0.3 * k; b.add(peca('antebraco', k, s < 0)); a.add(b);
    const m = new THREE.Group(); m.position.y = -0.28 * k; m.add(peca('mao', k, s < 0)); b.add(m); g.add(a); return { a, b, m };
  });
  const it = T.item ? fazItem(T.item) : null;
  g.userData = { T, k, kh, pernas, bracos, cabeca, boca, item: it, tronco, sem: Math.random() * TAU };
  if (it) poeItem(g, it);
  return g;
}
// pendura a tralha no lugar certo do corpo
function poeItem(g, it) {
  const U = g.userData, onde = U.T.onde, k = U.k;
  if (onde === 'mao' || onde === 'alto' || onde === 'peito') { U.bracos[1].m.add(it); it.position.set(0, -0.04, 0.05); if (onde === 'alto') it.position.set(0, 0.5, 0.05); }
  else if (onde === 'cabeca') { U.cabeca.add(it); it.position.set(0, 0.1 * U.kh, 0.01 * U.kh); it.rotation.y = 0; }
  else if (onde === 'rosto') { U.cabeca.add(it); it.position.set(0, 0.013 * U.kh, 0.128 * U.kh); }
  U.item = it;
}
function posePessoa(g, s, t) {
  const U = g.userData, k = U.k;
  const andando = s.estado === 'anda' || s.estado === 'foge';
  const vel = s.estado === 'foge' ? 2.2 : (s.vel || 1);
  const fase = s.fase += 0;
  const ang = andando ? Math.sin(fase) * (U.T.corre || s.estado === 'foge' ? 0.75 : 0.45) : 0;
  U.pernas[0].p.rotation.x = ang; U.pernas[1].p.rotation.x = -ang;
  U.pernas[0].c.rotation.x = andando ? Math.max(0, -Math.sin(fase)) * 0.8 : 0; U.pernas[1].c.rotation.x = andando ? Math.max(0, Math.sin(fase)) * 0.8 : 0;
  if (U.pernas[0].pe) { U.pernas[0].pe.rotation.x = andando ? Math.max(0, Math.cos(fase)) * 0.35 - 0.1 : 0; U.pernas[1].pe.rotation.x = andando ? Math.max(0, -Math.cos(fase)) * 0.35 - 0.1 : 0; }
  U.bracos[0].a.rotation.set(-ang * 0.8, 0, andando ? -0.05 : -0.03);
  U.bracos[0].b.rotation.set(andando ? -0.25 - Math.max(0, Math.sin(fase)) * 0.4 : -0.12, 0, 0);
  const respira = 1 + Math.sin(t * 1.9 + U.sem) * 0.008;
  U.tronco.rotation.y = andando ? ang * 0.14 : Math.sin(t * 0.4 + U.sem) * 0.03; U.tronco.scale.y = U.k * respira;
  U.cabeca.rotation.y = andando ? -ang * 0.1 : Math.sin(t * 0.33 + U.sem) * 0.35;
  const onde = U.T.onde;
  if (s.estado === 'senta') {
    U.pernas.forEach(p => { p.p.rotation.x = -1.5; p.c.rotation.x = 1.5; });
    g.position.y = -0.42 * k;
  } else g.position.y = andando ? Math.abs(Math.sin(fase)) * 0.03 : 0;
  // o braço que segura a tralha: pra frente (mão), pra cima (selfie), no peito (live)
  const bd = U.bracos[1];
  if (s.estado === 'bravo' || s.estado === 'aponta') { bd.a.rotation.set(-2.2, 0, -0.2); bd.b.rotation.set(-0.2, 0, 0); U.bracos[0].a.rotation.set(-0.5 + Math.sin(t * 18) * 0.4, 0, 0.6); }
  else if (s.estado === 'chora') { bd.a.rotation.set(-1.9, 0, 0.6); bd.b.rotation.set(-1.4, 0, 0); U.bracos[0].a.rotation.set(-1.9, 0, -0.6); U.bracos[0].b.rotation.set(-1.4, 0, 0); }
  else if (!s.temItem) { bd.a.rotation.set(ang * 0.8, 0, andando ? 0.05 : 0.03); bd.b.rotation.set(andando ? -0.25 - Math.max(0, -Math.sin(fase)) * 0.4 : -0.12, 0, 0); }
  else if (onde === 'alto') { bd.a.rotation.set(-2.7, 0, 0.15); bd.b.rotation.set(0, 0, 0); }
  else if (onde === 'peito') { bd.a.rotation.set(-0.6, 0, 0.35); bd.b.rotation.set(-1.5, 0, 0); }
  else if (onde === 'mao') { bd.a.rotation.set(-0.45, 0, 0); bd.b.rotation.set(-0.9 + Math.sin(t * 2 + fase) * 0.08, 0, 0); }
  else { bd.a.rotation.set(ang * 0.8, 0, 0); bd.b.rotation.set(0, 0, 0); }
  U.cabeca.rotation.x = s.estado === 'chora' ? 0.35 : 0;
  U.boca.scale.set(1, s.estado === 'bravo' || s.estado === 'chora' || s.estado === 'aponta' ? 2.4 : 1, 1);
  U.boca.rotation.z = s.estado === 'anda' ? Math.PI : 0;
}

// ---------- o Seu Juca, o guarda, com a rede no cabo ----------
function fazGuarda() {
  TIPOS.juca = { nome: 'Seu Juca', alt: 1.76, vel: 1.1, pele: '#8C5A3C', cab: '#1B1416', camisa: '#C9A36A', calca: '#4A3A2E', item: null, peso: 0, barriga: true, falas: [] };
  const g = fazPessoa('juca'), U = g.userData, k = U.k;
  const bone = new THREE.Group(); const bm = MAT.tecido('#3D4A70');
  bone.add(malha(new THREE.SphereGeometry(0.104 * k, 16, 8, 0, TAU, 0, Math.PI / 2), bm));
  const aba = malha(new THREE.CylinderGeometry(0.085 * k, 0.085 * k, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), bm); aba.position.set(0, 0.005, 0.085 * k); bone.add(aba);
  bone.position.set(0, 0.05 * k, 0.015 * k); U.cabeca.add(bone);
  const apito = malha(new THREE.CylinderGeometry(0.012, 0.015, 0.05, 8), MAT.metal('#E0B04A', 0.3)); apito.position.set(0.03, -0.12 * k, 0.09 * k); apito.rotation.z = Math.PI / 2; U.cabeca.add(apito);
  // a rede: cabo, aro e o saco de malha
  const rede = new THREE.Group();
  const cabo = malha(new THREE.CylinderGeometry(0.018, 0.02, 1.6, 8), MAT.tecido('#7A5236')); cabo.position.y = 0.8; rede.add(cabo);
  const aro = malha(new THREE.TorusGeometry(0.32, 0.015, 6, 24), MAT.metal('#B8B0A8', 0.4)); aro.position.y = 1.9; aro.rotation.x = Math.PI / 2; rede.add(aro);
  const saco = malha(new THREE.ConeGeometry(0.32, 0.55, 16, 1, true), MAT.rede); saco.position.y = 1.9 - 0.27; saco.rotation.x = Math.PI; rede.add(saco);
  U.bracos[1].m.add(rede); rede.position.set(0, 0, 0.02); rede.rotation.x = 0.3;
  U.rede = rede;
  return g;
}
// a rede que voa quando ele joga: aro com malha, sozinha no ar
function fazRedeVoando() {
  const g = new THREE.Group();
  const aro = malha(new THREE.TorusGeometry(0.55, 0.02, 6, 28), MAT.metal('#B8B0A8', 0.4)); aro.rotation.x = Math.PI / 2; g.add(aro);
  const saco = malha(new THREE.ConeGeometry(0.55, 0.7, 18, 1, true), MAT.rede); saco.position.y = -0.35; saco.rotation.x = Math.PI; g.add(saco);
  return g;
}
