// ===== a cidade viva: o povo, a guarda, os carros, o bando, as missões, o placar e as telas =====
let travaMouse = () => {};
const RANK = [[0, 'Filhote curioso'], [150, 'Trombadinha do Calçadão'], [800, 'Mão Leve'], [2500, 'Terror de Londrina'], [5500, 'O prego mais procurado do Paraná']];
const ENCOMENDAS = ['oculos', 'banana', 'chave', 'bone', 'sorvete', 'marmita', 'coxinha', 'pipoca', 'celular'];
// o que fica alto demais pra pegar andando (pulando ou empurrando, dá)
const ALTO = { oculos: 1, bone: 1 };
const FALA_GUARDA = { ve: ['Pega esse macaco!', 'Ô bicho, para aí!', 'Desce daí, macaco!', 'De novo esse?'], pega: ['Peguei!', 'Isso aqui volta pro dono.', 'Agora você sossega.'], perdeu: ['Sumiu de novo.', 'Esse bicho é liso.'] };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- o bando: quem dá missão em cada lugar ----------
const QUEM = {
  'Dom Prego': { lugar: 'arthur', x: 407.4, z: 373.4, barba: true },
  'Faísca': { lugar: 'igapo', x: -16, z: 163 },
  'Tiquinho': { lugar: 'zerao', x: 36, z: 104 },
  'Tonico': { lugar: 'estadio', x: 6, z: -315 },
  'Branca': { lugar: 'catedral', x: -54, z: -160, claro: true },
  'Bigode': { lugar: 'calcadao', x: -30, z: -147, barba: true },
  'Zóio': { lugar: 'bosque', x: 150, z: -192.5 },
  'Pipoca': { lugar: 'gleba', x: 0, z: 0 },
};
const LUGAR_DE = { calcadao: 'calcadao', catedral: 'catedral', bosque: 'bosque', arthur: 'arthur', igapo: 'igapo', zerao: 'zerao', estadio: 'estadio', gleba: 'gleba' };

// ---------- as missões a pé: quinze, duas em quase todo lugar (as cinco de carro tão em missoes-carro.js) ----------
// tipos: argolas (passar por dentro, na ordem), alto (chegar num ponto alto), coleta (juntar N coisas),
// roubo1 (pegar a coisa de uma pessoa certa e levar), rush (N roubos num lugar), entrega (levar sem a guarda pegar), pedido (o do dia)
// o que é sorteado pelo dia nunca cai dentro de parede, tronco ou água (em 1º de janeiro uma pipoca caía, e a missão não fechava)
function cabePegar(x, z) {
  let ok = !naAgua(x, z);
  FIS.perto(x, z, 1.5, (o, t) => { if (t === 'c') { if (Math.hypot(x - o.x, z - o.z) < o.r + 0.5) ok = false; } else if (o.y1 > 0.35 && o.y0 < 2.2 && x > o.x0 - 0.5 && x < o.x1 + 0.5 && z > o.z0 - 0.5 && z < o.z1 + 0.5) ok = false; });
  return ok;
}
const MISSOES = [
  { id: 'escola', quem: 'Dom Prego', titulo: 'Escola de cipó', tipo: 'argolas', limite: 90,
    fala: 'Macaco que não voa vira enfeite de praça. Passa pelas seis argolas aqui na mata, de cipó em cipó. Mira num galho e segura.',
    argolas: () => rotaCipo(V3(410, 9, 366), V3(-0.6, 0, -1), 6, { min: 7, max: 21 }) },
  { id: 'pedido', quem: 'Dom Prego', titulo: 'O pedido do dia', tipo: 'pedido', limite: 0,
    fala: () => `Hoje eu quero ${ITENS[S.pedido].pede}. Arruma por aí, com qualquer um, e guarda no oco. Vale dobrado.${ALTO[S.pedido] ? ' Fica na cabeça da pessoa: pula nela, ou empurra que ela cai sentada.' : ''}` },
  { id: 'travessia', quem: 'Faísca', titulo: 'Travessia do Igapó', tipo: 'argolas', limite: 80, semAgua: true,
    fala: 'Tá vendo os postes amarelos no meio do lago? É o caminho. Atravessa de cipó em cipó. Caiu na água, perdeu.',
    argolas: () => rotaBalizas() },
  { id: 'pedalinho', quem: 'Faísca', titulo: 'A chave do pedalinho', tipo: 'roubo1', limite: 150, pessoa: 'jairo', item: 'chave', leva: true,
    fala: 'O Seu Jairo tá passeando na beira do lago com a chave do pedalinho no bolso. Pega e me traz aqui.' },
  { id: 'volta', quem: 'Tiquinho', titulo: 'Volta no Zerão', tipo: 'argolas', limite: 85,
    fala: 'Dá uma volta inteira na pista do Zerão passando pelas argolas. O pessoal corre aqui todo fim de tarde: vai mais rápido que eles.',
    argolas: () => { const o = LUGARES.zerao.oval, a = []; for (let i = 1; i <= 12; i++) { const t = Math.PI / 2 + i / 12 * TAU; a.push(V3(o.cx + Math.cos(t) * o.a, 1.1, o.cz + Math.sin(t) * o.b)); } return a; } },
  { id: 'bolinhas', quem: 'Tiquinho', titulo: 'Bolinha perdida', tipo: 'coleta', limite: 100, n: 8, forma: 'bolinha',
    fala: 'O pessoal da quadra perdeu oito bolinhas de tênis pelo Zerão. Junta todas antes que alguém chute pro lago.',
    itens: () => { const o = LUGARES.zerao.oval, r = rng(hashS('bol' + chaveDia(S.dia))), a = []; while (a.length < 8) { const t = r() * TAU, k = Math.sqrt(r()) * 0.92; const x = o.cx + Math.cos(t) * o.a * k, z = o.cz + Math.sin(t) * o.b * k; if (!cabePegar(x, z)) continue; a.push(V3(x, chaoEm(x, z, 3) + 0.25, z)); } return a; } },
  { id: 'refletor', quem: 'Tonico', titulo: 'Bandeira no refletor', tipo: 'alto', limite: 160, bandeira: true,
    fala: 'Sobe num refletor do Estádio do Café e finca a bandeira do bando lá em cima. Qualquer um dos quatro.',
    alvo: () => LUGARES.estadio.refletores.map(r => ({ p: V3(r.x, r.y - 2.5, r.z), r: 3.6 })) },
  { id: 'olimpica', quem: 'Tonico', titulo: 'Volta olímpica', tipo: 'argolas', limite: 120,
    fala: 'Dá a volta no estádio por cima da arquibancada, que nem jogador campeão. Dez argolas.',
    argolas: () => { const T2 = LUGARES.estadio.topo, c = LUGARES.estadio.campo, a = []; for (let i = 0; i < 10; i++) { const t = Math.PI / 2 + i / 10 * TAU; a.push(V3(c.cx + Math.cos(t) * T2.ra, T2.y + 1.3, c.cz + Math.sin(t) * T2.rb)); } return a; } },
  { id: 'cruz', quem: 'Branca', titulo: 'A cruz da Catedral', tipo: 'alto', limite: 180, anc: 'cruz', bandeira: false,
    fala: 'Do alto da torre da Catedral dá pra ver Londrina inteira. Sobe a torre e pendura o cipó na cruz.',
    alvo: () => { const t = LUGARES.catedral.topo; return [{ p: V3(t.x, t.y - 2, t.z), r: 3.4 }]; } },
  { id: 'rush', quem: 'Bigode', titulo: 'Hora do rush', tipo: 'rush', limite: 75, n: 3,
    fala: 'Calçadão cheio, todo mundo com pressa e com a mão ocupada. Pega coisa de três pessoas diferentes aqui antes do tempo.' },
  { id: 'encomenda', quem: 'Bigode', titulo: 'Encomenda pro Zóio', tipo: 'entrega', limite: 110,
    fala: 'Leva essa sacola pro Zóio, no palco da Concha Acústica. Cuidado: a guarda já tá de olho em você.',
    destino: () => ({ p: V3(150, 1.4, -192.5), r: 3.2 }) },
  { id: 'pipoca', quem: 'Zóio', titulo: 'Pipoca do show', tipo: 'coleta', limite: 80, n: 10, forma: 'pipoca',
    fala: 'Acabou o show e ficou pipoca espalhada pelo Bosque inteiro. Junta dez antes dos pombos.',
    itens: () => { const r = rng(hashS('pip' + chaveDia(S.dia))), a = []; while (a.length < 10) { const x = 90 + r() * 110, z = -204 + r() * 48; if (!cabePegar(x, z)) continue; a.push(V3(x, chaoEm(x, z, 2) + 0.22, z)); } return a; } },
  { id: 'concha', quem: 'Zóio', titulo: 'Em cima da Concha', tipo: 'alto', limite: 70, bandeira: true,
    fala: 'Sobe no telhado da Concha. É de lá que o bando assiste os shows de graça.',
    alvo: () => [{ p: V3(150, 12.6, -203), r: 4.5 }] },
  { id: 'cobertura', quem: 'Pipoca', titulo: 'Cobertura da Gleba', tipo: 'alto', limite: 240, bandeira: true,
    fala: 'Tá vendo a torre mais alta da Gleba Palhano? A cobertura é do bando. Sobe lá: pela parede, pela sacada, de cipó, do jeito que der.',
    alvo: () => { const c = LUGARES.gleba.cobertura; return [{ p: V3(c.x, c.y + 0.5, c.z), r: c.s * 0.62 }]; } },
  { id: 'mergulho', quem: 'Pipoca', titulo: 'Descida da Gleba', tipo: 'argolas', limite: 75, cronoNoPrimeiro: true,
    fala: 'Agora o contrário: começa lá na cobertura e desce pelas argolas até a rua. O tempo só conta depois da primeira.',
    argolas: () => rotaDesce() },
];
const MIS = Object.fromEntries(MISSOES.map(m => [m.id, m]));
const falaDe = d => typeof d.fala === 'function' ? d.fala() : d.fala;

// ---------- as rotas de cipó das missões: uma corrente de âncoras de verdade (então dá pra fazer) ----------
function rotaCipo(ini, rumo, n, o = {}) {
  rumo = rumo.clone().setY(0).normalize();
  const pts = [], usados = new Set();
  let atual = ini.clone();
  for (let i = 0; i < n; i++) {
    let best = null, bs = 1e9;
    FIS.ancPerto(atual.x, atual.z, o.max || 20, a => {
      if (usados.has(a)) return;
      const dx = a.x - atual.x, dz = a.z - atual.z, d = Math.hypot(dx, dz);
      if (d < (o.min || 7) || d > (o.max || 20) || a.y < 3.5) return;
      const c = (dx * rumo.x + dz * rumo.z) / d;
      if (c < (o.vira ? -0.35 : 0.15)) return;
      const sc = Math.abs(d - 12.5) * 0.6 - c * 6 + Math.abs(a.y - 7) * 0.15;
      if (sc < bs) { bs = sc; best = a; }
    });
    if (!best && !o.vira) { o.vira = true; i--; continue; }   // nada na frente: aceita virar mais
    o.vira = false;
    if (!best) break;
    usados.add(best);
    const B = V3(best.x, best.y, best.z);
    pts.push(V3((atual.x + B.x) / 2, Math.max(1.8, Math.min(atual.y, B.y) - 2.8), (atual.z + B.z) / 2));
    rumo.set(B.x - atual.x, 0, B.z - atual.z).normalize().lerp(rumo, 0.5).normalize();
    atual = B;
  }
  return pts;
}
function rotaBalizas() {
  const b = LUGARES.igapo.balizas, pts = [];
  // começa na beira de cima, passa entre cada par de postes e termina na beira de baixo
  let z0 = b[0].z; while (naAgua(b[0].x, z0) && z0 > 140) z0 -= 1;
  pts.push(V3(b[0].x - 2, 1.8, z0 - 2));
  for (let i = 0; i < b.length - 1; i++) pts.push(V3((b[i].x + b[i + 1].x) / 2, 4.4, (b[i].z + b[i + 1].z) / 2));
  const u = b[b.length - 1]; let z1 = u.z; while (naAgua(u.x + 4, z1) && z1 < 300) z1 += 1;
  pts.push(V3(u.x + 4, 1.8, z1 + 3));
  return pts;
}
function rotaDesce() {
  const c = LUGARES.gleba.cobertura, pts = [V3(c.x, c.y + 1.6, c.z + c.s / 2 + 1.5)];
  let atual = V3(c.x, c.y, c.z + c.s / 2);
  const usados = new Set();
  for (let i = 0; i < 6 && atual.y > 6; i++) {
    let best = null, bs = 1e9;
    FIS.ancPerto(atual.x, atual.z, 40, a => {
      if (usados.has(a)) return;
      const dh = Math.hypot(a.x - atual.x, a.z - atual.z), dy = atual.y - a.y;
      if (dh < 9 || dh > 38 || dy < 4 || dy > 40) return;
      const sc = Math.abs(dh - 20) * 0.4 + Math.abs(dy - 16) * 0.4 + (a.z - atual.z < 0 ? 4 : 0);
      if (sc < bs) { bs = sc; best = a; }
    });
    if (!best) break;
    usados.add(best);
    pts.push(V3((atual.x + best.x) / 2, Math.max(2, best.y - 4), (atual.z + best.z) / 2 + 1.5));
    atual = V3(best.x, best.y, best.z);
  }
  pts.push(V3(atual.x, 1.4, atual.z + 5));
  return pts;
}

// ---------- o mundo do jogo em cima da cidade: o oco, o bando, os esconderijos, as bandeiras ----------
let bandoM = [], ESCONDE = [], CAMINHOS = [], aneis = [], coletaveis = [], bandeirasM = {}, carrosM = null, carros = [], guardas = [], redes = [], voando = [];
let povo = [], geoAnel, matAnel, matAnel2, sacolaMesh;
function montaMundo() {
  const L = LUGARES;
  // o ipê grandão do Arthur Thomas, com o oco onde o bando guarda tudo
  {
    const f = formaArvore('ipezao'), e = 2.4, ox = 410, oz = 370;
    const casca = cid.M.casca, tr = new THREE.Mesh(f.gT, casca), cp = new THREE.InstancedMesh(f.gC, cid.M.ramos, 1);
    cp.setMatrixAt(0, new THREE.Matrix4()); cp.setColorAt(0, new THREE.Color('#F2B705'));
    sombraRala(cp);
    [tr, cp].forEach(m => { m.scale.setScalar(e); m.position.set(ox, 0, oz); m.castShadow = m.receiveShadow = true; cena.add(m); });
    const buraco = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), new THREE.MeshBasicMaterial({ color: '#120A08' }));
    buraco.scale.set(1, 1.45, 1); buraco.position.set(ox, 2.45, oz + 0.58); cena.add(buraco);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.07, 6, 20), casca); aro.scale.set(1, 1.45, 1); aro.position.copy(buraco.position); cena.add(aro);
    const c = FIS.poeCil(ox, oz, 0.62, f.H * e, { tipo: 'arvore' }); c.topo = f.H * e + 1.0 * e; c.topoR = 1.1 * e;
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; FIS.poeAnc(ox + Math.cos(a) * 3.6, f.H * e + 1.6, oz + Math.sin(a) * 3.6, 'galho'); }
    ESCONDE.push({ nome: 'Oco do bando', lugar: 'arthur', p: V3(ox, 2.45, oz + 0.62), r: 1.9, ic: 'O' });
  }
  ESCONDE.push({ nome: 'Telhado da Concha', lugar: 'bosque', p: V3(150, 12.3, -203), r: 3.4, ic: 'O' });
  // o Pipoca fica na praça da torre mais alta da Gleba
  { const c = L.gleba.cobertura; QUEM.Pipoca.x = c.x - 4; QUEM.Pipoca.z = c.z + c.s / 2 + 4; }
  // o bando: cada um sentado no seu canto, virando pra olhar quando o macaco chega
  for (const nome in QUEM) {
    const q = QUEM[nome];
    const m = fazMacaco({ barba: q.barba, pelo: q.claro ? MAT.peloClaro : undefined, claro: q.claro ? MAT.peloGris : undefined });
    m.rotation.order = 'YXZ';
    q.y = q.y !== undefined ? q.y : chaoEm(q.x, q.z, 5);
    m.position.set(q.x, q.y + 0.42, q.z); m.traverse(o => { if (o.isMesh) o.castShadow = true; });
    cena.add(m); q.m = m; q.nome = nome; q.pula = 0; bandoM.push(q);
  }
  // as argolas (um anel aceso), as coisas de juntar e a sacola da entrega
  geoAnel = new THREE.TorusGeometry(2.1, 0.13, 10, 40);
  matAnel = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.3, 0.35) });
  matAnel2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.5, 0.7), transparent: true, opacity: 0.55, ...MISTURA });
  for (let i = 0; i < 4; i++) { const a = new THREE.Mesh(geoAnel, i ? matAnel2 : matAnel); a.visible = false; a.renderOrder = 3; cena.add(a); aneis.push(a); }
  montaFliperama();
  // os caminhos do povo: em volta de cada quadra (na calçada), no Calçadão, na pista do Zerão, na orla do lago, nas trilhas
  const cam = (pts, loop, peso, zona) => {
    const P2 = limpaCaminho(pts, loop); if (P2.length < 2) return;
    let cx = 0, cz = 0; P2.forEach(p => { cx += p.x; cz += p.z; }); cx /= P2.length; cz /= P2.length;
    let raio = 0; P2.forEach(p => { raio = Math.max(raio, Math.hypot(p.x - cx, p.z - cz)); });
    CAMINHOS.push({ pts: P2, loop, peso, zona, cx, cz, raio });
  };
  for (const q of cid.quadras) {
    if (PARQUE(q.z)) continue;
    const x0 = q.i * GR + 7.2, x1 = (q.i + 1) * GR - 7.2, z0 = q.j * GR + 7.2, z1 = (q.j + 1) * GR - 7.2;
    cam([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], true, q.z === 'centro' ? 2 : 1, q.z);
  }
  for (const dz of [-4, -1.2, 1.5, 4.2]) cam([[-212, -144 + dz], [212, -144 + dz]], false, 5, 'calcadao');
  { const o = L.zerao.oval, p2 = []; for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; p2.push([o.cx + Math.cos(t) * o.a, o.cz + Math.sin(t) * o.b]); } cam(p2, true, 3, 'zerao'); }
  // a orla quebra onde a ponte passa: ninguém atravessa a mureta
  L.igapo.orla.forEach(o => { let q = []; o.forEach((p, i) => { if (i && Math.hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1]) > 14) { if (q.length > 4) cam(q, false, 2, 'igapo'); q = []; } q.push(p); }); if (q.length > 4) cam(q, false, 2, 'igapo'); });
  L.arthur.trilhas.forEach(([ax, az, bx, bz]) => { const d = Math.hypot(bx - ax, bz - az), k = Math.hypot(ax - 410, az - 370) < 2 ? 4 / d : 0, f = Math.hypot(bx - 410, bz - 370) < 2 ? 1 - 4 / d : 1; cam([[lerp(ax, bx, k), lerp(az, bz, k)], [lerp(ax, bx, f), lerp(az, bz, f)]], false, 2, 'arthur'); });
  cam([[-62, -207.6], [-10, -207.6], [-10, -154], [-62, -154]], true, 2, 'catedral');
  // em volta da plateia da Concha, sem passar por dentro dela
  cam([[126, -203], [118, -190], [117, -172], [130, -160], [150, -157], [170, -160], [183, -172], [182, -190], [174, -203]], false, 2, 'bosque');
  { const c = L.estadio.campo, p2 = []; for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; p2.push([c.cx + Math.cos(t) * 104, c.cz + Math.sin(t) * 80]); } cam(p2, true, 1, 'estadio'); }
  // o povo: um de cada tipo e mais uns repetidos, que vão e voltam perto do macaco
  const tipos = Object.keys(TIPOS).filter(k => TIPOS[k].item);
  const n = celular ? 14 : 22;
  for (let i = 0; i < n; i++) { const tp = tipos[i % tipos.length], g = fazPessoa(tp); g.visible = false; cena.add(g); povo.push({ tp, T: TIPOS[tp], g, ativo: false, voz: TIPOS[tp].crianca ? 340 : TIPOS[tp].alt > 1.7 ? 120 : 210 + (i * 37) % 40 }); }
  montaCarros();
  // a sacola da entrega e a bandeira do bando (a mesma bandeira serve de molde pras fincadas)
  sacolaMesh = (() => { const g = new THREE.Group(); const m = MAT.plastico('#FF8FB8', 0.5); g.add(malha(new THREE.BoxGeometry(0.22, 0.24, 0.12), m)); const al = malha(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), m); al.position.y = 0.12; g.add(al); return g; })();
  const G2 = guardado();
  for (const d of MISSOES) if (d.bandeira && G2.feitas && G2.feitas[d.id] && G2.feitas[d.id].onde) fincaBandeira(d.id, V3(...G2.feitas[d.id].onde));
}
function fazBandeira() {
  const g = new THREE.Group();
  const mastro = malha(new THREE.CylinderGeometry(0.035, 0.04, 2.4, 8), MAT.metal('#D9D4CC', 0.35)); mastro.position.y = 1.2; g.add(mastro);
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 80; const x = cv.getContext('2d');
  x.fillStyle = '#FF4F9A'; x.fillRect(0, 0, 128, 80); x.fillStyle = '#F5C02E'; x.beginPath(); x.arc(64, 40, 22, 0, TAU); x.fill();
  x.fillStyle = '#1B1416'; x.font = '400 30px Bungee, Impact, sans-serif'; x.textAlign = 'center'; x.fillText('ML', 64, 51);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const pano = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.75, 8, 1), new THREE.MeshStandardMaterial({ map: tx, normalMap: MAT.gente.normalMap, side: THREE.DoubleSide, roughness: 0.8 }));
  pano.position.set(0.62, 2.02, 0); pano.castShadow = true; g.add(pano); g.userData.pano = pano;
  return g;
}
function fincaBandeira(id, p) {
  if (bandeirasM[id]) cena.remove(bandeirasM[id]);
  const b = fazBandeira(); b.position.copy(p); cena.add(b); bandeirasM[id] = b;
}

// ---------- ninguém passa por dentro de nada ----------
// o caminho vira pontos a cada 4 m, e cada ponto encostado em parede, tronco ou poste é empurrado pra fora
function limpaCaminho(pts, loop) {
  const out = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n]; if (!loop && i === n - 1) { out.push([a[0], a[1]]); break; }
    const q = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let s = 0; s < q; s++) out.push([lerp(a[0], b[0], s / q), lerp(a[1], b[1], s / q)]);
  }
  return out.map(([x, z]) => {
    // a loja do fliperama: quem passa por ali desvia pela frente (não atravessa a parede)
    if (x > FLIPER.x0 - 12 && x < FLIPER.x1 + 4.6 && z > FLIPER.z0 - 0.5 && z < FLIPER.z1 + 0.8) z = FLIPER.z1 + 0.9;
    for (let v = 0; v < 5; v++) {
      let mexeu = false;
      FIS.perto(x, z, 1.5, (o, t) => {
        if (t === 'c') { const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1e-3, q = o.r + 0.75; if (d < q) { x = o.x + dx / d * q; z = o.z + dz / d * q; mexeu = true; } return; }
        if (o.tipo === 'borda' || o.y1 < 0.45 || o.y0 > 1.8 || x < o.x0 - 0.7 || x > o.x1 + 0.7 || z < o.z0 - 0.7 || z > o.z1 + 0.7) return;
        const l = [x - o.x0, o.x1 - x, z - o.z0, o.z1 - z], k = l.indexOf(Math.min(...l)); mexeu = true;
        if (k === 0) x = o.x0 - 0.75; else if (k === 1) x = o.x1 + 0.75; else if (k === 2) z = o.z0 - 0.75; else z = o.z1 + 0.75;
      });
      if (!mexeu) break;
    }
    return naAgua(x, z) ? null : V3(x, baseChao(x, z), z);
  }).filter(Boolean);
}
// quem anda na rua (o povo e a guarda) desvia de tronco, poste, parede, carro e dos outros: encostou de frente, dá um
// passo pro lado mais curto por meio segundo. Confere 30 vezes por segundo, um quarto de cada vez.
const andaQ = { p: V0() }; let andaVez = 0;
function empurraDoCarro(p, raio) {
  for (const c of carros) {
    const rx = p.x - c.x, rz = p.z - c.z; if (rx * rx + rz * rz > 12) continue;
    const f = rx * c.fx + rz * c.fz, l = rx * c.fz - rz * c.fx, M = CARRO.meia[c.mod], pf = M[0] + raio - Math.abs(f), pl = M[1] + raio - Math.abs(l);
    if (pf <= 0 || pl <= 0) continue;
    // carro andando de frente: sai pro lado, não vai empurrado pelo para-choque
    if (pl < pf || (f > 0 && c.vel > 1.5)) { const s = l > 0 ? 1 : -1; p.x += c.fz * s * pl; p.z -= c.fx * s * pl; return [c.fz * s, -c.fx * s]; }
    const s = f > 0 ? 1 : -1; p.x += c.fx * s * pf; p.z += c.fz * s * pf; return [c.fx * s, c.fz * s];
  }
  return null;
}
function desviaPovo() {
  andaVez = (andaVez + 1) & 3;
  for (let i = 0; i < povo.length; i++) {
    const v = povo[i]; if (!v.ativo || (i & 3) !== andaVez) continue;
    const ax = Math.sin(v.rumo), az = Math.cos(v.rumo); let nx = 0, nz = 0;
    andaQ.p.set(v.x, v.y, v.z);
    for (const c of colide(andaQ, 0.27, 1.5, true)) { nx += c.nx; nz += c.nz; }
    const cr = empurraDoCarro(andaQ.p, 0.25); if (cr) { nx += cr[0]; nz += cr[1]; }
    const junto = (x, z, r) => { const dx = andaQ.p.x - x, dz = andaQ.p.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { const k = (r - d) * 0.6 / d; andaQ.p.x += dx * k; andaQ.p.z += dz * k; nx += dx / d; nz += dz / d; } };
    for (const o of povo) if (o !== v && o.ativo) junto(o.x, o.z, 0.62);
    for (const g of guardas) junto(g.p.x, g.p.z, 0.66);
    for (const q of bandoM) if (Math.abs(q.y - v.y) < 1) junto(q.x, q.z, 0.6);
    v.x = andaQ.p.x; v.z = andaQ.p.z;
    v.cy = FIS.chao(v.x, v.z, v.y, 0.2, 0.4);
    if (nx * ax + nz * az < -0.35 && !(v.tDesv > 0)) { const alvo = v.cam.pts[v.k], lado = (alvo.x - v.x) * -nz + (alvo.z - v.z) * nx; v.tDesv = 0.55; v.dvx = -nz * (lado >= 0 ? 1 : -1); v.dvz = nx * (lado >= 0 ? 1 : -1); const L = Math.hypot(v.dvx, v.dvz) || 1; v.dvx /= L; v.dvz /= L; }
  }
}
// ---------- o povo ----------
function passoPovo(dt) {
  const P = S.p;
  S.spawnCd = (S.spawnCd || 0) - dt;
  const px = S.demo ? camera.position.x : P.p.x, pz = S.demo ? camera.position.z : P.p.z;
  for (const v of povo) {
    if (!v.ativo) continue;
    v.tEst -= dt; if (v.esperto > 0) v.esperto -= dt;
    if (passoTombado(v, dt)) { v.y = lerp(v.y, v.cy !== undefined ? v.cy : v.y, 0.2); continue; }
    // longe demais: volta pro estoque (a não ser o alvo da missão)
    if (!v.alvo && Math.hypot(v.x - px, v.z - pz) > 115) { v.ativo = false; v.g.visible = false; continue; }
    if (v.estado === 'bravo') { if (v.tEst <= 0) { v.estado = 'aponta'; v.tEst = 1.6; } continue; }
    if (v.estado === 'aponta') { if (v.tEst <= 0) { v.estado = 'foge'; v.tEst = 4; } continue; }
    if (v.estado === 'foge' && v.tEst <= 0) v.estado = 'anda';
    const C = v.cam, alvo = C.pts[v.k];
    const vel = v.estado === 'foge' ? 2.6 : v.vel;
    const dx = alvo.x + v.ox - v.x, dz = alvo.z + v.oz - v.z, d = Math.hypot(dx, dz);
    if (d < 0.4) {
      v.k += v.dir;
      if (C.loop) v.k = (v.k + C.pts.length) % C.pts.length;
      else if (v.k < 0 || v.k >= C.pts.length) { v.dir = -v.dir; v.k = clamp(v.k + 2 * v.dir, 0, C.pts.length - 1); }
      const a = C.pts[v.k], b = C.pts[clamp(v.k - v.dir, 0, C.pts.length - 1)];
      const sx = a.x - b.x, sz = a.z - b.z, sl = Math.hypot(sx, sz) || 1;
      v.ox = -sz / sl * v.lat; v.oz = sx / sl * v.lat;
    } else {
      let ux = dx / d, uz = dz / d;
      if (v.tDesv > 0) { v.tDesv -= dt; ux = ux * 0.35 + v.dvx; uz = uz * 0.35 + v.dvz; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L; }
      v.x += ux * vel * dt; v.z += uz * vel * dt; v.fase += dt * vel * 5.2;
      v.rumo = Math.atan2(ux, uz);
      // enroscou e não chega no ponto: segue pro próximo
      v.tPt = (v.tPt || 0) + dt; if (v.tPt > 9 && d < 3) { v.k = clamp(v.k + v.dir, 0, C.pts.length - 1); v.tPt = 0; }
    }
    if (d < 0.4) v.tPt = 0;
    v.y = lerp(v.y, v.cy !== undefined ? v.cy : alvo.y, 0.2);
  }
  desviaPovo();
  // quem chega: nasce num caminho perto (mas não na cara do macaco)
  if (S.spawnCd > 0) return;
  S.spawnCd = 0.35;
  const livre = povo.find(v => !v.ativo); if (!livre) return;
  const perto = CAMINHOS.filter(c => Math.hypot(c.cx - px, c.cz - pz) - c.raio < 75);
  if (!perto.length) return;
  let tot = 0; perto.forEach(c => { tot += c.peso; });
  let r = Math.random() * tot, C = perto[0]; for (const c of perto) { r -= c.peso; if (r <= 0) { C = c; break; } }
  const ok = [];
  C.pts.forEach((p, i) => { const d = Math.hypot(p.x - px, p.z - pz); if (d > 24 && d < 75) ok.push(i); });
  if (!ok.length) return;
  poePessoa(livre, C, ok[(Math.random() * ok.length) | 0]);
}
function poePessoa(v, C, i, o = {}) {
  const a = C.pts[i];
  Object.assign(v, { ativo: true, cam: C, k: i, dir: Math.random() < 0.5 ? 1 : -1, x: a.x + (Math.random() - 0.5) * 2, y: a.y, z: a.z + (Math.random() - 0.5) * 2, lat: (Math.random() - 0.5) * 1.6, ox: 0, oz: 0,
    vel: v.T.vel * (0.85 + Math.random() * 0.3), estado: 'anda', tEst: 0, esperto: 0, fase: Math.random() * 6, rumo: 0, temItem: !!v.T.item, item: o.item || v.T.item, alvo: !!o.alvo, ix: 0, iy: -99, iz: 0 });
  v.cy = undefined; v.tDesv = 0; v.tPt = 0; andaQ.p.set(v.x, v.y, v.z); colide(andaQ, 0.3, 1.5, true); v.x = andaQ.p.x; v.z = andaQ.p.z;
  if (!C.loop && (v.k === 0 || v.k === C.pts.length - 1)) v.dir = v.k === 0 ? 1 : -1;
  const U = v.g.userData;
  if (U.item && U.item.userData.k !== v.item) { U.item.parent && U.item.parent.remove(U.item); poeItem(v.g, fazItem(v.item)); }
  if (U.item) U.item.visible = true;
  v.g.visible = true;
}
const vw = new THREE.Vector3();
function posePovo(t) {
  const cp = camera.position;
  for (const v of povo) {
    if (!v.ativo) continue;
    const g = v.g;
    g.position.set(v.x, v.y, v.z);
    // LOD do povo: longe da câmera (e longe do macaco) não anima, mais longe ainda nem aparece; atrás de prédio também não
    const dc = Math.hypot(v.x - cp.x, v.z - cp.z), dp = Math.hypot(v.x - S.p.p.x, v.z - S.p.p.z);
    g.visible = dc < 150 && !v.oclu;
    if (dc > 70 && dp > 25) {
      // sem animar: o item fica na altura da mão, aproximado (ninguém pega nada dessa distância, mas quem vai até lá precisa saber onde tá)
      if (v.temItem && v.esperto <= 0) { v.ix = v.x; v.iy = v.y + 0.95; v.iz = v.z; } else v.iy = -99;
      continue;
    }
    const olha = v.estado === 'bravo' || v.estado === 'aponta';
    const alvoR = olha ? Math.atan2(S.p.p.x - v.x, S.p.p.z - v.z) : v.rumo;
    const tomb = noChao(v); let dr = alvoR - g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); g.rotation.y += dr * (tomb ? 0.35 : 0.15);
    if (!tomb && v.qd !== undefined) { v.qd = undefined; endireita(g); }
    posePessoa(g, { estado: v.estado, temItem: v.temItem && v.esperto <= 0, vel: v.vel, fase: v.fase }, t);
    if (tomb) poseTombado(g, v, t); else g.position.y += v.y;
    if (v.temItem && v.esperto > 0) { const bd = g.userData.bracos[1]; bd.a.rotation.set(-0.3, 0, 0.9); bd.b.rotation.set(-2.2, 0, 0); }
    if (v.temItem && v.esperto <= 0 && g.userData.item) { g.updateMatrixWorld(true); g.userData.item.getWorldPosition(vw); v.ix = vw.x; v.iy = vw.y; v.iz = vw.z; }
    else v.iy = -99;
  }
}

// ---------- roubar, carregar e guardar ----------
let avisoPeso = 0;
function confereRoubos() {
  const P = S.p;
  if (P.preso > 0 || S.carro) return;
  const cx = P.p.x, cy = P.p.y + CENTRO, cz = P.p.z;
  for (const v of povo) {
    if (!v.ativo || !v.temItem || v.esperto > 0 || v.iy < -50) continue;
    const d = Math.hypot(v.ix - cx, v.iy - cy, v.iz - cz);
    if (d < 1.25) rouba(v);
  }
}
function rouba(v) {
  const P = S.p, k = v.item, it = ITENS[k];
  if (P.peso + it.peso > PESO_MAX) { if (S.tempoReal > avisoPeso) { avisoPeso = S.tempoReal + 3; toast('<b>Tá pesado demais.</b> Guarda o que tem no esconderijo primeiro.'); } return; }
  v.temItem = false; if (v.g.userData.item) v.g.userData.item.visible = false;
  const mesh = fazItem(k); mesh.scale.setScalar(1.2);
  const costas = mac3.userData.costas; mesh.position.set((P.carga.length % 3 - 1) * 0.08, Math.floor(P.carga.length / 3) * 0.1, 0); costas.add(mesh);
  P.carga.push({ k, valor: it.valor, peso: it.peso, mesh, de: v.tp }); P.peso += it.peso;
  P.pega = 0.35; P.seq++;
  Som.rouba(P.carga.length - 1);
  flutua(v.ix, v.iy + 0.3, v.iz, '+' + reais(it.valor));
  est.solta(v.ix, v.iy, v.iz, 14, { cor: ['#F5C02E', '#FFFFFF', '#FF8FB8'], espalha: 2, vida: 0.7, tam: 0.06, g: 6 }, S.tempoReal);
  const f = v.T.falas; fala(v.g, f[(Math.random() * f.length) | 0], '', 2.6, v.T.alt + 0.35); Som.fala(v.voz, 4, true);
  if (!noChao(v)) { v.estado = 'bravo'; v.tEst = 1.1; }
  S.alerta = Math.min(5, S.alerta + 0.75 + (it.valor >= 400 ? 0.9 : 0));
  for (const o of povo) if (o.ativo && o !== v && !o.alvo && Math.hypot(o.x - v.x, o.z - v.z) < 9) o.esperto = 10;   // (o alvo da missão não esconde: ela tem relógio)
  if (k === 'selfie') S.fatos.selfie = true;
  S.fatos.roubos++;
  aoRoubar(v, k);
}
function limpaCarga() {
  const P = S.p;
  P.carga.forEach(c => c.mesh.parent && c.mesh.parent.remove(c.mesh));
  P.carga = []; P.peso = 0;
}
function deposita(h) {
  const P = S.p;
  const leva = P.carga.splice(0); P.peso = 0;
  let soma = 0, temPedido = false;
  leva.forEach((c, i) => {
    const w = new THREE.Vector3(); c.mesh.getWorldPosition(w);
    if (AJ.cam === 1) w.copy(camera.position).addScaledVector(frenteDe(P.yaw, P.pitch), 0.6).y -= 0.3;
    cena.attach(c.mesh); c.mesh.position.copy(w);
    voando.push({ mesh: c.mesh, de: w, para: h.p.clone(), t: -i * 0.1, i });
    soma += c.valor; if (c.k === S.pedido) temPedido = true;
    S.oco.push({ k: c.k, valor: c.valor });
  });
  if (temPedido && !S.pedidoFeito) { soma += ITENS[S.pedido].valor; S.pedidoFeito = true; }
  S.total += soma;
  flutua(h.p.x, h.p.y + 1, h.p.z, '+' + reais(soma));
  est.solta(h.p.x, h.p.y, h.p.z, 30, { cor: ['#F5C02E', '#FF8FB8', '#FFFFFF'], espalha: 3, sobe: 1.2, vida: 1.2, tam: 0.08, g: 5, forma: 2 }, S.tempoReal);
  setTimeout(() => Som.festa(), leva.length * 110 + 80);
  bandoM.forEach(q => { if (q.m.position.distanceTo(h.p) < 30) q.pula = 1.3; });
  if (temPedido && S.pedidoFeito && !S.pedidoAvisado) { S.pedidoAvisado = true; completa(MIS.pedido, true); }
  else toast(`<b>${reais(soma)}</b> guardado no ${h.nome.toLowerCase()}.`, 2);
}

// ---------- a guarda ----------
function passoGuardas(dt) {
  const P = S.p, pc = V3(P.p.x, P.p.y + CENTRO, P.p.z);
  S.guardaCd = (S.guardaCd || 0) - dt;
  let maisPerto = 1e9;
  for (let i = guardas.length - 1; i >= 0; i--) {
    const g = guardas[i];
    g.cd -= dt; g.falaCd -= dt; g.tTrava -= dt;
    const dx = P.p.x - g.p.x, dz = P.p.z - g.p.z, dh = Math.hypot(dx, dz);
    maisPerto = Math.min(maisPerto, dh);
    if (g.estado === 'vai') {
      g.tVai -= dt;
      const ax = -dx / (dh || 1), az = -dz / (dh || 1); anda(g, ax, az, 1.6, dt);
      if (g.tVai <= 0 || dh > 120) { POOLS.guarda.solta(g.g); guardas.splice(i, 1); }
      continue;
    }
    if (g.pegou > 0) { g.pegou -= dt; if (g.pegou <= 0) { g.estado = 'vai'; g.tVai = 8; } continue; }
    if (g.mira > 0) { g.mira -= dt; g.rumo = Math.atan2(dx, dz); if (g.mira <= 0) jogaRede(g, pc, dh); continue; }
    if (S.alerta < 0.35) { g.estado = 'vai'; g.tVai = 9; if (g.falaCd <= 0) fala(g.g, FALA_GUARDA.perdeu[i % 2], 'guarda', 2.2, 2.1); continue; }
    if (S.carro && dh > 75) { POOLS.guarda.solta(g.g); guardas.splice(i, 1); S.guardaCd = Math.min(S.guardaCd, 0.8); continue; }
    // corre atrás pelo chão (não sobe em nada); travou num prédio, contorna por uns segundos
    let ax = dx / (dh || 1), az = dz / (dh || 1);
    if (g.desvio > 0) { g.desvio -= dt; const s = g.lado; [ax, az] = [ax * 0.3 - az * s, az * 0.3 + ax * s]; const L2 = Math.hypot(ax, az); ax /= L2; az /= L2; }
    if (dh > 1.6) anda(g, ax, az, 5.5 + Math.min(S.alerta, 4) * 0.25, dt);
    // travou de novo: insiste mais tempo pro mesmo lado (prédio comprido), depois tenta o outro; não deu, some e outra chega por outra rua
    if (g.tTrava <= 0) {
      if (g.p.distanceTo(g.ult) < 1.2 && dh > 4) {
        g.travas = (g.travas || 0) + 1; g.desvio = 1.6 + g.travas * 1.1;
        if (g.travas === 1) g.lado = Math.random() < 0.5 ? 1 : -1; else if (g.travas % 2) g.lado = -g.lado;
        if (g.travas > 5 && dh > 14) { POOLS.guarda.solta(g.g); guardas.splice(i, 1); S.guardaCd = 0; continue; }
      } else if (g.desvio <= 0) g.travas = Math.max(0, (g.travas || 0) - 1);
      g.ult.copy(g.p); g.tTrava = 0.9;
    }
    const alto = pc.y - g.p.y;
    if (dh < 10.5 && alto < 3.8 && g.cd <= 0 && P.inv <= 0 && P.preso <= 0) { g.mira = 0.42; Som.apito(); }
    if (dh < 28 && alto < 6) S.alerta = Math.max(S.alerta, 1.1);
  }
  // o alerta cai devagar; longe de todos os guardas (ou lá no alto) cai rápido
  const longe = !guardas.length || maisPerto > 42;
  S.alerta = Math.max(0, S.alerta - dt * (longe ? 0.14 : 0.04) - (P.p.y - chaoEm(P.p.x, P.p.z, P.p.y - 0.1) > 8 ? dt * 0.05 : 0));
  const quer = S.alerta >= 3 ? 2 : S.alerta >= 1 ? 1 : 0, ativos = guardas.filter(g => g.estado !== 'vai').length;
  if (ativos < quer && S.guardaCd <= 0 && !S.demo) chamaGuarda();
  for (let i = redes.length - 1; i >= 0; i--) {
    const n = redes[i];
    if (n.preso) { n.g.position.set(P.p.x, P.p.y + 0.4, P.p.z); continue; }
    n.t += dt; n.v.y -= 9 * dt; n.p.addScaledVector(n.v, dt);
    n.g.position.copy(n.p); n.g.lookAt(tmp.copy(n.p).add(n.v));
    if (P.preso <= 0 && P.inv <= 0 && n.p.distanceTo(pc) < 1.15) { pego(n); continue; }
    if (n.t > 1.6 || n.p.y < chaoEm(n.p.x, n.p.z, n.p.y) - 0.2) { POOLS.rede.solta(n.g); redes.splice(i, 1); }
  }
}
// vem carro na faixa que ela ia pisar? espera na beira
function vemCarro(g, ax, az) {
  for (const c of carros) {
    if (c.vel < 1.5 || Math.abs(c.x - g.p.x) + Math.abs(c.z - g.p.z) > 24) continue;
    const L = CARRO.meia[c.mod][1], rx = g.p.x - c.x, rz = g.p.z - c.z, f = rx * c.fx + rz * c.fz, l = rx * c.fz - rz * c.fx, va = ax * c.fz - az * c.fx;
    if (f > -2.8 && f < c.vel * 0.9 + 3.2 && Math.abs(l) > L + 0.25 && Math.abs(l) < L + 1.7 && l * va < 0) return true;
  }
  return false;
}
function anda(g, ax, az, vel, dt) {
  if (vemCarro(g, ax, az)) { g.v.set(0, 0, 0); g.tTrava = 0.9; g.ult.copy(g.p); return; }
  g.v.set(ax * vel, 0, az * vel);
  g.p.x += ax * vel * dt; g.p.z += az * vel * dt; g.fase += dt * vel * 4.4; g.rumo = Math.atan2(ax, az);
  colide(g, 0.32, 1.7, true);
  empurraDoCarro(g.p, 0.3);
  for (const o of guardas) if (o !== g) { const dx = g.p.x - o.p.x, dz = g.p.z - o.p.z, d = Math.hypot(dx, dz); if (d < 0.75 && d > 1e-4) { g.p.x += dx / d * (0.75 - d); g.p.z += dz / d * (0.75 - d); } }
  g.p.y = chaoEm(g.p.x, g.p.z, g.p.y + 0.3);
  if (naAgua(g.p.x, g.p.z)) { g.p.x -= ax * vel * dt * 1.5; g.p.z -= az * vel * dt * 1.5; g.desvio = 1.4; g.lado = 1; }
}
function chamaGuarda() {
  const P = S.p;
  const vC = S.carro ? Math.hypot(P.v.x, P.v.z) : 0, frente = Math.atan2(P.v.z, P.v.x);
  for (let k = 0; k < 24; k++) {
    // de carro ele foge de qualquer um a pé: a guarda fecha a rua mais pra frente
    const a = vC > 6 ? frente + (Math.random() - 0.5) * 0.7 : Math.random() * TAU, d = (vC > 6 ? 12 : 0) + 38 + Math.random() * 16, x = P.p.x + Math.cos(a) * d, z = P.p.z + Math.sin(a) * d;
    if (Math.abs(x) > MAPA - 6 || Math.abs(z) > MAPA - 6 || naAgua(x, z)) continue;
    let dentro = false; FIS.perto(x, z, 0.4, (o, t) => { if (t === 'b' && o.y1 > 0.6 && x > o.x0 - 0.4 && x < o.x1 + 0.4 && z > o.z0 - 0.4 && z < o.z1 + 0.4) dentro = true; });
    if (dentro) continue;
    if (!POOLS.guarda) POOLS.guarda = new Pool(() => { const m = fazGuarda(); m.traverse(o => { if (o.isMesh) o.castShadow = true; }); return m; }, m => cena.remove(m));
    const g = { g: POOLS.guarda.pega(), p: V3(x, baseChao(x, z), z), v: V0(), ult: V3(x, 0, z), cd: 1.6, mira: 0, fase: 0, pegou: 0, falaCd: 0, tTrava: 1, desvio: 0, lado: 1, estado: 'corre', rumo: 0, tVai: 0 };
    g.g.visible = true; cena.add(g.g); guardas.push(g);
    S.guardaCd = 4;
    Som.apito(); fala(g.g, FALA_GUARDA.ve[guardas.length % FALA_GUARDA.ve.length], 'guarda', 2.4, 2.1); g.falaCd = 6;
    return;
  }
}
function jogaRede(g, pc, dh) {
  const T2 = clamp(dh / 15, 0.36, 0.72), ini = V3(g.p.x, g.p.y + 2.0, g.p.z);
  const alvo = pc.clone().addScaledVector(S.p.v, T2 * 0.85);
  const v = alvo.sub(ini).divideScalar(T2); v.y += 0.5 * 9 * T2;
  if (!POOLS.rede) POOLS.rede = new Pool(fazRedeVoando, g => cena.remove(g));
  const n = { p: ini, v, t: 0, g: POOLS.rede.pega() }; n.g.position.copy(ini); n.g.scale.setScalar(1); cena.add(n.g); redes.push(n);
  g.cd = Math.max(1.4, 3 - S.alerta * 0.3);
  Som.rede();
}
function pego(n) {
  const P = S.p;
  if (P.estado === 'cipo') larga(true);
  if (S.carro) saiDoCarro(true);
  P.preso = 2.6; P.estado = 'ar'; P.esc = null; P.v.multiplyScalar(0.2);
  const v = P.carga.reduce((s, c) => s + c.valor, 0);
  if (v) { S.perdido += v; flutua(P.p.x, P.p.y + 1, P.p.z, '-' + reais(v), true); }
  limpaCarga();
  S.fatos.presos++; S.alerta = 0.5;
  n.preso = true;
  guardas.forEach(g => { if (g.estado !== 'vai') { g.pegou = 2.2; fala(g.g, FALA_GUARDA.pega[S.fatos.presos % 3], 'guarda', 2.4, 2.1); } });
  Som.preso(); treme = 0.4;
  toast(v ? `<b>A guarda te pegou na rede.</b> Perdeu ${reais(v)} das costas.` : '<b>A guarda te pegou na rede.</b>');
  if (S.missao && S.missao.d.tipo === 'entrega') falha('A guarda pegou a sacola.');
}
function soltoDaRede() {
  const P = S.p; P.inv = 2.6; P.estado = 'chao';
  redes.forEach(n => POOLS.rede.solta(n.g)); redes = [];
  toast('Escapou da rede. <b>Corre!</b>', 1.6);
}

// ---------- os carros: vão e voltam em algumas avenidas, param pra quem tá na frente ----------
// as cores de carro que andam de verdade nas ruas daqui: branco, prata, preto e cinza de monte, e uns coloridos sóbrios
const CORES_CARRO = ['#F2F0EC', '#B9BCC1', '#1B1C1F', '#6E7176', '#9E1B1F', '#23324F', '#F2F0EC', '#5A1E26', '#BFAE90'].map(h => new THREE.Color(h));
// Os carros vêm do Blender (blender/carros.py): hatch, sedã e picape, com caixa de roda, colunas, vidro lateral,
// farol, lanterna, grade, para-choque, retrovisor e roda de cinco raios. Cada modelo vira duas malhas instanciadas:
// a lata (a pintura com verniz, na cor de cada carro) e o resto (vidro, friso, farol, lanterna, pneu e aro).
const CARRO = { modelos: [], luzF: null, luzT: null, meia: [], perfil: [], cruz: new Map(), acel: 6, volta: 12 };
const MODELOS_CARRO = ['sedan', 'hatch', 'picape'];
function carroGeo(partes) {
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const pos = [], idx = [], grupos = [];
  let nv = 0;
  for (const [k, d] of partes) {
    const P = new Int16Array(b64(d.p)), I = new Uint16Array(b64(d.i)), i0 = idx.length;
    for (let i = 0; i < P.length; i++) pos.push(P[i] * 3 / 32767);
    for (let i = 0; i < I.length; i++) idx.push(I[i] + nv);
    grupos.push([i0, I.length, k]); nv += P.length / 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  grupos.forEach(([a, n, k]) => g.addGroup(a, n, k));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
function montaCarros() {
  const RESTO = ['vidro', 'friso', 'farol', 'lanterna', 'pneu', 'aro'];
  CARRO.luzF = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.95, 0.85) });
  CARRO.luzT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.07, 0.04) });
  const lata = new THREE.MeshPhysicalMaterial({ roughness: 0.36, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05 });
  // a lataria: floco metálico na tinta, o verniz com a casca de laranja e a poeira vermelha embaixo
  comGrao(lata, { esc: 220, asp: 0.16, floco: 0.35, casca: 0.012, po: [0.28, 0.75, 0.6] });
  const mats = [
    new THREE.MeshPhysicalMaterial({ color: '#0A0D11', roughness: 0.04, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 }),
    comGrao(new THREE.MeshStandardMaterial({ color: '#17181A', roughness: 0.62, metalness: 0.1 }), { esc: 160, rel: 0.25, asp: 0.25, po: [0.2, 0.6, 0.5] }),
    CARRO.luzF, CARRO.luzT,
    comGrao(new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.92 }), { esc: 90, rel: 0.3, asp: 0.2, po: [0.0, 0.7, 0.45] }),
    comGrao(new THREE.MeshStandardMaterial({ color: '#B9BCC1', roughness: 0.28, metalness: 0.9 }), { esc: 120, rel: 0.06, asp: 0.3, po: [0.05, 0.6, 0.35] }),
  ];
  const lin = (eixo, k, a, b) => { const n = Math.max(1, Math.round((b - a) / 70)); for (let i = 0; i < n * 2; i++) carros.push({ eixo, k, a, b, s: lerp(a + 4, b - 4, (i + 0.5) / (n * 2)), dir: i % 2 ? 1 : -1, vel: 0, vmax: 10 + (i * 7 % 5), cor: CORES_CARRO[(carros.length * 3 + k + 9) % CORES_CARRO.length] }); };
  for (const k of [-5, -1, 1, 5]) { let i0 = null; for (let i = -NB; i <= NB; i++) { const tem = i < NB && RUA_H[k + ',' + i] && !calcadao(k, i); if (tem && i0 === null) i0 = i; if (!tem && i0 !== null) { if (i - i0 >= 3) lin('h', k, i0 * GR, i * GR); i0 = null; } } }
  for (const k of [-4, -1, 3, 5]) { let j0 = null; for (let j = -NB; j <= NB; j++) { const tem = j < NB && RUA_V[k + ',' + j]; if (tem && j0 === null) j0 = j; if (!tem && j0 !== null) { if (j - j0 >= 3) lin('v', k, j0 * GR, j * GR); j0 = null; } } }
  // quem é qual modelo: dois sedãs e dois hatches pra cada picape
  const conta = [0, 0, 0];
  carros.forEach((c, i) => { c.mod = [0, 1, 0, 1, 2][i % 5]; c.slot = conta[c.mod]++; });
  CARRO.modelos = MODELOS_CARRO.map((nome, m) => {
    const D = CARROS_DADOS[nome], n = Math.max(1, conta[m]);
    const gL = carroGeo([['lata', D.lata]].map(([k, d]) => [0, d]));
    const gR = carroGeo(RESTO.map((k, i) => [i, D[k]]).filter(([, d]) => d));
    const oL = new THREE.InstancedMesh(gL, lata, n), oR = new THREE.InstancedMesh(gR, mats, n);
    // o tamanho de verdade de cada modelo e a altura dele ao longo do comprimento (capô, vidro, teto, porta-malas)
    const pp = gL.attributes.position; let mz = 0, mx2 = 0; for (let i = 0; i < pp.count; i++) { mz = Math.max(mz, Math.abs(pp.getZ(i))); mx2 = Math.max(mx2, Math.abs(pp.getX(i))); }
    const pf = new Float32Array(16); for (let i = 0; i < pp.count; i++) { if (Math.abs(pp.getX(i)) > mx2 * 0.7) continue; const b = clamp(Math.floor((pp.getZ(i) / mz + 1) * 8), 0, 15); pf[b] = Math.max(pf[b], pp.getY(i)); }
    for (const a of [oR.geometry.attributes.position]) for (let i = 0; i < a.count; i++) { if (Math.abs(a.getX(i)) > mx2 * 0.7) continue; const b = clamp(Math.floor((a.getZ(i) / mz + 1) * 8), 0, 15); pf[b] = Math.max(pf[b], a.getY(i)); }
    CARRO.meia[m] = [mz + 0.05, mx2 + 0.03]; CARRO.perfil[m] = pf;
    for (const o of [oL, oR]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = conta[m]; cena.add(o); }
    return { oL, oR };
  });
  carros.forEach(c => CARRO.modelos[c.mod].oL.setColorAt(c.slot, c.cor));
  carrosM = CARRO.modelos[0].oL;
  // os cruzamentos que cada carro atravessa (os que ficam antes do retorno)
  for (const c of carros) {
    c.giro = 0; c.vel = 0; c.cruz = [];
    const vistos = new Set();
    for (const o of carros) if (o.eixo !== c.eixo && !vistos.has(o.k)) { const s = o.k * GR; if (s > c.a + CARRO.volta && s < c.b - CARRO.volta && c.k * GR > o.a + CARRO.volta && c.k * GR < o.b - CARRO.volta) { vistos.add(o.k); c.cruz.push({ s, id: c.eixo === 'h' ? o.k + ',' + c.k : c.k + ',' + o.k }); } }
    // só confere quem tá na mesma rua: são quase duzentos carros
    c.rua = carros.filter(o => o !== c && o.eixo === c.eixo && o.k === c.k);
    poeCarro(c);
  }
}
const eC = new THREE.Euler(), mxC = new THREE.Matrix4(), qC = new THREE.Quaternion(), pC = V0(), sC = new THREE.Vector3(1, 1, 1);
// onde o carro tá e pra onde aponta. No fim da rua ele faz o retorno: meia-volta num arco, de uma mão pra outra
function poeCarro(c) {
  const h = c.eixo === 'h', m = h ? 1 : -1, F = 2.4;
  let ao = c.s, lat = c.dir * m * F, f = c.dir, l = 0;
  if (c.giro > 0) { const t = c.giro * Math.PI; ao = c.s + c.dir * Math.sin(t) * F; lat = c.dir * m * F * Math.cos(t); f = c.dir * Math.cos(t); l = -c.dir * m * Math.sin(t); }
  if (h) { c.x = ao; c.z = c.k * GR + lat; c.fx = f; c.fz = l; } else { c.x = c.k * GR + lat; c.z = ao; c.fx = l; c.fz = f; }
  c.ang = Math.atan2(c.fx, c.fz);
}
// a altura da lataria num ponto (pro macaco cair em cima do carro, e não dentro)
function tetoCarro(x, z, y) {
  let h = -9;
  for (const c of carros) {
    const rx = x - c.x, rz = z - c.z; if (rx * rx + rz * rz > 9) continue;
    const f = rx * c.fx + rz * c.fz, l = rx * c.fz - rz * c.fx, M = CARRO.meia[c.mod]; if (Math.abs(f) > M[0] || Math.abs(l) > M[1]) continue;
    if (c.afunda > 0) continue; const t = (c.y || 0) + CARRO.perfil[c.mod][clamp(Math.floor((f / M[0] + 1) * 8), 0, 15)]; if (t <= y + 0.35 && t > h) h = t;
  }
  return h;
}
let vezCarros = 0;
function passoCarros(dtP) {
  const P = S.p, A = CARRO.acel, px = S.demo ? camera.position.x : P.p.x, pz = S.demo ? camera.position.z : P.p.z;
  vezCarros = (vezCarros + 1) % 8;
  const ate = d => Math.sqrt(2 * A * Math.max(0, d));   // a velocidade de quem ainda consegue parar em d metros
  for (let i = 0; i < carros.length; i++) {
    if (carros[i].mao) continue;   // esse não é mais do trânsito (partes/rua.js)
    const c = carros[i], longe = Math.abs(c.x - px) + Math.abs(c.z - pz);
    // perto do macaco, 60 vezes por segundo; longe, 15 (um pouco dos carros a cada passo): ninguém vê a diferença
    if (longe < 150 ? (vezCarros & 1) !== (i & 1) : vezCarros !== (i & 7)) { c.dtA = (c.dtA || 0) + dtP; continue; }
    const dt = dtP + (c.dtA || 0); c.dtA = 0;
    const Mc = CARRO.meia[c.mod]; let quer = c.vmax;
    if (c.giro > 0) quer = 3.2;
    else {
      // o da frente na mesma mão, e quem tá fazendo o retorno
      for (const o of c.rua) {
        if (o.mao) continue;
        const d = (o.s - c.s) * c.dir, M = CARRO.meia[o.mod];
        if (d > 0 && (o.dir === c.dir || o.giro > 0)) quer = Math.min(quer, ate(d - Mc[0] - M[0] - (o.giro > 0 ? 3.4 : 1.6)));
      }
      // o cruzamento é de uma rua por vez: quem chega primeiro passa, quem espera há mais de 4 s ganha a vez
      for (const q of c.cruz) {
        const d = (q.s - c.s) * c.dir; let X = CARRO.cruz.get(q.id); if (!X) CARRO.cruz.set(q.id, X = { eixo: '', quem: new Set(), espera: { h: 0, v: 0 } });
        if (d < -(4.2 + Mc[0])) { X.quem.delete(c); continue; }
        if (X.quem.has(c) || d > 20 || d < 0) continue;
        const outro = c.eixo === 'h' ? 'v' : 'h';
        // a vez é de quem tá na frente da fila: dada pro de trás, os dois se esperavam e a esquina travava pra sempre
        if (d < 14 && c.rua.some(o => { if (o.mao || o.dir !== c.dir || o.giro > 0 || X.quem.has(o)) return false; const e = (o.s - c.s) * c.dir; return e > 0 && e < d; })) { X.espera[c.eixo] += dt; quer = Math.min(quer, ate(d - 4.4 - Mc[0])); continue; }
        if (!X.quem.size || (X.eixo === c.eixo && X.espera[outro] < 4)) { if (d < 14) { X.eixo = c.eixo; X.quem.add(c); X.espera[c.eixo] = 0; } }
        else { X.espera[c.eixo] += dt; quer = Math.min(quer, ate(d - 4.4 - Mc[0])); }
      }
      // o retorno, doze metros antes do fim da rua, se a outra mão tá livre
      const fim = c.dir > 0 ? c.b - CARRO.volta : c.a + CARRO.volta, d = (fim - c.s) * c.dir;
      if (d < 0.4) {
        const livre = !c.rua.some(o => !o.mao && (o.giro > 0 ? Math.abs(o.s - c.s) < 16 : o.dir !== c.dir && Math.abs(o.s - c.s) < 11));
        if (livre) c.giro = 1e-4; else quer = 0;
      } else quer = Math.min(quer, Math.max(3, ate(d)));
    }
    // carro largado ou do macaco na frente, e quem acabou de levar uma batida: para
    if (SOLTOS.length && longe < 150) { const d = carroNaFrente(c, Mc); if (d < 99) { quer = Math.min(quer, ate(d - 1.3)); if (d < 5 && c.vel > 3) Som.buzina(); } }
    if (c.choque > 0) { c.choque -= dt; quer = 0; }
    // gente, guarda ou macaco na frente: freia
    const freia = (x, y, z) => { const rx = x - c.x, rz = z - c.z, f = rx * c.fx + rz * c.fz, l = Math.abs(rx * c.fz - rz * c.fx); if (f > Mc[0] - 0.3 && f < 14 && l < Mc[1] + 0.6 && y < 1.2) { quer = Math.min(quer, ate(f - Mc[0] - 0.9)); return f; } return 99; };
    if (!S.demo) {
      const f = S.carro ? 99 : freia(P.p.x, P.p.y, P.p.z); if (f < 7 && c.vel > 2) Som.buzina();
      if (longe < 150) for (const g of guardas) freia(g.p.x, g.p.y, g.p.z);
      if (longe < 150) for (const v of povo) if (v.ativo && Math.abs(v.x - c.x) + Math.abs(v.z - c.z) < 20) freia(v.x, v.y, v.z);
    }
    c.vel = Math.max(0, c.vel + clamp(quer - c.vel, -16 * dt, 5 * dt)); if (quer < 0.25 && c.vel < 0.25) c.vel = 0;
    if (c.giro > 0) { c.giro += c.vel * dt / (Math.PI * 2.4); if (c.giro >= 1) { c.giro = 0; c.dir = -c.dir; } }
    else c.s += c.dir * c.vel * dt;
    poeCarro(c);
    // quem tava na frente quando ele andou sai do caminho no mesmo instante
    if (longe < 150 && c.vel > 0) {
      for (const g of guardas) if (Math.abs(g.p.x - c.x) + Math.abs(g.p.z - c.z) < 4.5) empurraDoCarro(g.p, 0.34);
      for (const v of povo) if (v.ativo && Math.abs(v.x - c.x) + Math.abs(v.z - c.z) < 4.5) { andaQ.p.set(v.x, v.y, v.z); if (empurraDoCarro(andaQ.p, 0.3)) { v.x = andaQ.p.x; v.z = andaQ.p.z; } }
    }
    if (!S.demo && longe < 12) macacoNoCarro(c, dt);
  }
  if (!S.demo && !S.carro) for (const c of SOLTOS) if (Math.abs(c.x - P.p.x) + Math.abs(c.z - P.p.z) < 12) macacoNoCarro(c, dtP);
}
function desenhaCarros() {
  carros.forEach((c, i) => {
    if (c.mao) qC.setFromEuler(eC.set(c.inc || 0, c.ang, c.rola || 0, 'YXZ')); else qC.setFromAxisAngle(EIXO_Y, c.ang); pC.set(c.x, c.y || 0, c.z); mxC.compose(pC, qC, sC);
    const M = CARRO.modelos[c.mod]; M.oL.setMatrixAt(c.slot, mxC); M.oR.setMatrixAt(c.slot, mxC);
  });
  for (const M of CARRO.modelos) { M.oL.instanceMatrix.needsUpdate = true; M.oR.instanceMatrix.needsUpdate = true; }
  // farol e lanterna: de dia é a lente (clara, sem brilho), de noite acendem e o bloom faz o halo
  const nt = ceu ? ceu.noite : 0, k = lerp(0.55, 5.5, sstep(0.1, 0.7, nt));
  CARRO.luzF.color.setRGB(1 * k, 0.95 * k, 0.85 * k); const kt = Math.min(k, 2.4); CARRO.luzT.color.setRGB(Math.max(0.6, kt), 0.04 * kt, 0.025 * kt);
}

// ---------- as missões em andamento ----------
function comecaMissao(d) {
  if (S.missao) acabaMissao();
  S.rota = null;
  const M2 = S.missao = { d, t: 0, i: 0, conta: 0, roubados: new Set(), fase: 0, rel: !d.cronoNoPrimeiro };
  if (d.tipo === 'argolas') { M2.pts = d.argolas(); if (M2.pts.length < 3) { S.missao = null; toast('Essa missão não montou direito aqui. Tenta outra.'); return; } }
  if (d.tipo === 'alto') M2.alvos = d.alvo();
  if (d.tipo === 'coleta') {
    M2.pts = d.itens(); M2.pegos = M2.pts.map(() => false);
    M2.meshes = M2.pts.map(p => { const m = fazColetavel(d.forma); m.position.copy(p); cena.add(m); return m; });
  }
  if (d.tipo === 'roubo1') {
    const v = povo.find(o => o.tp === d.pessoa) || povo[0];
    const C = CAMINHOS.filter(c => c.zona === QUEM[d.quem].lugar && c.pts.length > 4).sort((a, b) => b.pts.length - a.pts.length)[0] || CAMINHOS[0];
    let melhor = 0, bd = 1e9; C.pts.forEach((p, i) => { const dd2 = Math.abs(p.distanceTo(S.p.p) - 40); if (dd2 < bd) { bd = dd2; melhor = i; } });
    poePessoa(v, C, melhor, { item: d.item, alvo: true }); M2.pessoa = v;
  }
  if (d.tipo === 'rush') for (let i = 0; i < 6; i++) { const v = povo.find(o => !o.ativo); if (!v) break; const C = CAMINHOS.filter(c => c.zona === 'calcadao')[i % 4]; poePessoa(v, C, 0); v.x = S.p.p.x + (Math.random() - 0.5) * 60; v.z = C.pts[0].z; v.k = v.x > S.p.p.x ? 0 : 1; }
  if (d.tipo === 'entrega') { M2.dest = d.destino(); S.alerta = Math.max(S.alerta, 3.2); S.guardaCd = 0; const s = sacolaMesh.clone(); s.position.set(0, 0.06, 0.02); mac3.userData.costas.add(s); M2.sacola = s; }
  if (d.carro) comecaCarro(M2);
  Som.argola(0);
  toast(`<b>${d.titulo}</b>${d.limite ? ` · ${tempoTxt(d.limite)}` : ''}`, 2.2);
  $('#missao').hidden = false;
}
function tempoTxt(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${dd(s % 60)}`; }
function passoMissao(dt) {
  const M2 = S.missao; if (!M2) return;
  const d = M2.d, P = S.p, pc = V3(P.p.x, P.p.y + CENTRO, P.p.z);
  if (M2.rel) M2.t += dt;
  if (d.carro) { if (d.limite && M2.t > d.limite) return falha('Acabou o tempo.'); return passoMissaoCarro(dt); }
  if (d.limite && M2.t > d.limite) return falha('Acabou o tempo.');
  if (d.tipo === 'argolas') {
    const alvo = M2.pts[M2.i];
    if (pc.distanceTo(alvo) < 2.3) {
      M2.i++; M2.rel = true; Som.argola(M2.i - 1);
      est.solta(alvo.x, alvo.y, alvo.z, 24, { cor: ['#F5C02E', '#FFFFFF', '#FF8FB8'], espalha: 4, vida: 0.8, tam: 0.07, g: 3, forma: 3 }, S.tempoReal);
      if (M2.i >= M2.pts.length) return completa(d);
    }
  } else if (d.tipo === 'alto') {
    for (const a of M2.alvos) {
      const naCruz = d.anc && P.cipo && P.cipo.anc.tipo === d.anc;
      if (naCruz || pc.distanceTo(a.p) < a.r) { M2.onde = a.p; return completa(d); }
    }
  } else if (d.tipo === 'coleta') {
    M2.pts.forEach((p, i) => {
      if (M2.pegos[i] || pc.distanceTo(p) > 1.4) return;
      M2.pegos[i] = true; M2.conta++; cena.remove(M2.meshes[i]); Som.argola(M2.conta - 1);
      est.solta(p.x, p.y, p.z, 12, { cor: d.forma === 'bolinha' ? ['#F5D020', '#FFFFFF'] : ['#FFF1D6', '#F5C02E'], espalha: 2, vida: 0.6, tam: 0.05, g: 6 }, S.tempoReal);
    });
    if (M2.conta >= d.n) return completa(d);
  } else if (d.tipo === 'roubo1') {
    if (M2.fase === 1 && Math.hypot(P.p.x - QUEM[d.quem].x, P.p.z - QUEM[d.quem].z) < 3.2) {
      const i = P.carga.findIndex(c => c.k === d.item); if (i >= 0) { const c = P.carga.splice(i, 1)[0]; P.peso -= c.peso; c.mesh.parent && c.mesh.parent.remove(c.mesh); }
      return completa(d);
    }
    if (M2.fase === 1 && !P.carga.some(c => c.k === d.item)) return falha('Perdeu a chave no caminho.');
  } else if (d.tipo === 'entrega') {
    if (pc.distanceTo(M2.dest.p) < M2.dest.r) return completa(d);
  }
}
function aoRoubar(v, k) {
  const M2 = S.missao; if (!M2) return;
  if (M2.d.tipo === 'roubo1' && v === M2.pessoa) { M2.fase = 1; Som.argola(3); toast(`Pegou! Agora leva pro <b>${M2.d.quem}</b>.`, 2.2); }
  if (M2.d.tipo === 'rush' && Math.abs(v.z + 144) < 11 && Math.abs(v.x) < 216 && !M2.roubados.has(v)) { M2.roubados.add(v); M2.conta++; Som.argola(M2.conta); if (M2.conta >= M2.d.n) completa(M2.d); }
}
function falhaMissaoAgua() { if (S.missao && S.missao.d.semAgua) falha('Caiu no lago.'); }
function acabaMissao() {
  const M2 = S.missao; if (!M2) return;
  if (M2.meshes) M2.meshes.forEach(m => cena.remove(m));
  if (M2.sacola) M2.sacola.parent && M2.sacola.parent.remove(M2.sacola);
  if (M2.pessoa) M2.pessoa.alvo = false;
  if (M2.d.carro) limpaMissaoCarro(M2);
  aneis.forEach(a => { a.visible = false; });
  S.missao = null; $('#missao').hidden = true;
}
function falha(motivo) {
  const d = S.missao && S.missao.d;
  acabaMissao(); Som.falha();
  toast(`<b>${motivo}</b> Fala de novo com ${d ? d.quem : 'o bando'} pra tentar outra vez.`, 3.2);
}
function completa(d, semTempo) {
  const M2 = S.missao && S.missao.d === d ? S.missao : null;
  const t = M2 ? M2.t : 0, extra = M2 && M2.extra ? M2.extra + '<br>' : '';
  const G2 = guardado(); G2.feitas = G2.feitas || {};
  const ant = G2.feitas[d.id], recorde = d.limite && (!ant || !ant.melhor || t < ant.melhor);
  const reg = { melhor: d.limite ? (ant && ant.melhor ? Math.min(ant.melhor, t) : t) : 0, quando: chaveDia(S.dia) };
  if (d.bandeira && M2 && M2.onde) { reg.onde = [M2.onde.x, M2.onde.y - 0.4, M2.onde.z]; fincaBandeira(d.id, M2.onde.clone().setY(M2.onde.y - 0.4)); }
  else if (ant && ant.onde) reg.onde = ant.onde;
  if (d.id === 'pedido') reg.dia = chaveDia(S.dia);
  G2.feitas[d.id] = reg; guarda(G2);
  S.fatos.missoes++; S.feitasHoje.add(d.id);
  if (M2) acabaMissao();
  Som.festa(); setTimeout(() => Som.festa(), 260);
  const q = QUEM[d.quem]; q.pula = 1.6;
  if (q.m.position.distanceTo(S.p.p) < 40) fala(q.m, ['Isso, moleque!', 'Aí sim!', 'Respeito, hein.', 'O bando agradece.'][S.fatos.missoes % 4], 'bando', 2.6, 0.75);
  const pc = S.p.p;
  est.solta(pc.x, pc.y + 1.2, pc.z, 50, { cor: ['#F5C02E', '#FF4F9A', '#FFFFFF', '#B07CFF'], espalha: 5, sobe: 1.4, vida: 1.4, tam: 0.08, g: 4, forma: 2 }, S.tempoReal);
  const total = Object.keys(G2.feitas).filter(k => MIS[k]).length;
  toast(`<b>Missão cumprida!</b> ${d.titulo}${!semTempo && d.limite ? ` em ${tempoTxt(t)}${recorde && ant ? ' (recorde)' : ''}` : ''}.<br>${extra}${total} de ${MISSOES.length} com o bando.`, 3.6);
}
function fazColetavel(forma) {
  const g = new THREE.Group();
  if (forma === 'bolinha') {
    const b = malha(bola(0.11, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#F5D020', roughness: 0.9, sheen: 1, sheenColor: new THREE.Color('#FFF6C0'), emissive: new THREE.Color('#F5C02E'), emissiveIntensity: 0.35 }));
    g.add(b);
  } else { const pm = MAT.comida('#FFF1D6', 0.8); pm.emissive = new THREE.Color('#FFE2B0'); pm.emissiveIntensity = 0.25; for (let i = 0; i < 6; i++) { const q = malha(bola(0.05, 6, 5), pm); q.position.set((Math.random() - 0.5) * 0.14, Math.random() * 0.1, (Math.random() - 0.5) * 0.14); g.add(q); } }
  const luz = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.4), side: THREE.DoubleSide, transparent: true, opacity: 0.7, ...MISTURA }));
  luz.rotation.x = -Math.PI / 2; luz.position.y = -0.18; g.add(luz);
  return g;
}

// ---------- o mundo a cada passo e a cada quadro ----------
let lugarAgora = null, lugarT = 0, lugarMostrado = null;
function passoMundo(dt) {
  const P = S.p;
  confereRoubos();
  // o macaco não atravessa gente
  for (const v of povo) {
    if (!v.ativo) continue;
    const dx = P.p.x - v.x, dz = P.p.z - v.z, d = Math.hypot(dx, dz);
    if (d < R + 0.28 && d > 1e-4 && P.p.y < v.y + v.T.alt - 0.3) { const k = (R + 0.28 - d) / d; P.p.x += dx * k; P.p.z += dz * k; }
  }
  // nem os outros macacos, nem a guarda
  const empurra = (x, y, z, r, alt) => { const dx = P.p.x - x, dz = P.p.z - z, d = Math.hypot(dx, dz); if (d < r && d > 1e-4 && P.p.y < y + alt && P.p.y > y - 0.6) { P.p.x += dx / d * (r - d); P.p.z += dz / d * (r - d); } };
  for (const q of bandoM) empurra(q.x, q.y, q.z, R + 0.26, 0.6);
  for (const g of guardas) empurra(g.p.x, g.p.y, g.p.z, R + 0.3, 1.4);
  // guardar no esconderijo é só encostar
  if (P.carga.length && P.preso <= 0) for (const h of ESCONDE) if (Math.hypot(P.p.x - h.p.x, P.p.y + CENTRO - h.p.y, P.p.z - h.p.z) < h.r) { deposita(h); break; }
  // o nome do lugar aparece quando ele chega
  const lg = lugarEm(P.p.x, P.p.z);
  if (lg !== lugarAgora) { lugarAgora = lg; lugarT = 0; }
  lugarT += dt;
  if (lg && lg !== lugarMostrado && lugarT > 0.8) { lugarMostrado = lg; mostraLugar(lg); }
  if (!lg && lugarT > 6) lugarMostrado = null;
  for (const q of bandoM) if (q.pula > 0) q.pula -= dt;
  for (let i = voando.length - 1; i >= 0; i--) {
    const f = voando[i]; f.t += dt;
    const k = clamp(f.t / 0.45, 0, 1);
    if (f.t >= 0) { f.mesh.position.lerpVectors(f.de, f.para, k); f.mesh.position.y += Math.sin(k * Math.PI) * 0.9; f.mesh.scale.setScalar(1.2 * (1 - k * 0.7)); }
    if (k >= 1) { cena.remove(f.mesh); voando.splice(i, 1); Som.guarda(f.i); }
  }
  if (!S.demo) Som.vento(P.v.length());
}
function mostraLugar(k) {
  const L = k === 'centro' ? { nome: 'Centro', sub: 'Londrina' } : LUGARES[k];
  $('#l-nome').textContent = L.nome; $('#l-sub').textContent = L.sub;
  const e = $('#lugar'); e.classList.add('on'); clearTimeout(mostraLugar.t); mostraLugar.t = setTimeout(() => e.classList.remove('on'), 2600);
}
function desenhaMundo(t, dt) {
  // o bando: sentado, vira pra olhar o macaco quando chega perto, pula quando o bando ganha
  for (const q of bandoM) {
    const m = q.m, d = S.demo ? 99 : Math.hypot(S.p.p.x - q.x, S.p.p.z - q.z);
    if (d > 140) { m.visible = false; continue; }
    m.visible = true;
    poseMacaco(m, { estado: 'sentado', dir: 1, sorri: q.pula > 0 ? 1 : 0 }, t + q.x);
    const ang = d < 12 ? Math.atan2(S.p.p.x - q.x, S.p.p.z - q.z) : (q.ang || 0);
    m.rotation.set(0, ang, 0);
    m.position.y = q.y + 0.42 + (q.pula > 0 ? Math.abs(Math.sin(q.pula * 9)) * 0.35 : 0);
    if (d < 40) raboNoChao(m.userData, q.y);
  }
  for (const g of guardas) {
    g.g.position.copy(g.p);
    let dr = g.rumo - g.g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); g.g.rotation.y += dr * 0.2;
    const parado = g.mira > 0 || g.pegou > 0;
    posePessoa(g.g, { estado: parado ? 'para' : 'anda', temItem: false, vel: 1, fase: g.fase }, t);
    const bd = g.g.userData.bracos[1];
    if (g.mira > 0) { bd.a.rotation.set(-2.9, 0, -0.2); bd.b.rotation.set(0, 0, 0); } else bd.a.rotation.set(-0.35, 0, 0.25);
    g.g.userData.rede.visible = !(g.mira <= 0 && g.cd > 1.2 && redes.length);
  }
  // as argolas da missão: a da vez acesa e girando, as duas seguintes apagadinhas
  const M2 = S.missao;
  aneis.forEach(a => { a.visible = false; });
  if (M2 && M2.d.tipo === 'argolas') {
    for (let k = 0; k < 3; k++) {
      const i = M2.i + k, a = aneis[k]; if (i >= M2.pts.length) break;
      a.visible = true; a.position.copy(M2.pts[i]);
      const prox = M2.pts[Math.min(i + 1, M2.pts.length - 1)], ant = i > 0 ? M2.pts[i - 1] : S.p.p;
      tmp2.subVectors(prox === M2.pts[i] ? M2.pts[i] : prox, ant); tmp2.y *= 0.3;
      a.lookAt(tmp2.add(a.position));
      a.scale.setScalar(k ? 0.85 : 1 + Math.sin(t * 6) * 0.06);
    }
  }
  if (M2 && M2.d.carro) desenhaMissaoCarro(M2, t);
  desenhaRota(t); desenhaFliperama(t, dt);
  if (M2 && M2.meshes) M2.meshes.forEach((m, i) => { m.position.y = M2.pts[i].y + Math.sin(t * 3 + i) * 0.07; m.rotation.y = t * 1.5 + i; });
  for (const id in bandeirasM) { const p = bandeirasM[id].userData.pano; const pa = p.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, Math.sin(t * 5 + x * 4) * 0.08 * (x + 0.6)); } pa.needsUpdate = true; }
  desenhaCarros();
  // a tralha nas costas, que só aparece na terceira pessoa
  mac3.userData.costas.visible = AJ.cam !== 1;
}

// ---------- o que dá pra fazer aqui (o E no teclado, o botão amarelo no celular) ----------
function acaoAgora() {
  const P = S.p;
  if (P.preso > 0 || S.demo) return null;
  if (S.maq) return { txt: 'Sair da máquina', fn: () => saiMaquina() };
  if (S.carro) return { txt: 'Sair do carro', fn: () => saiDoCarro() };
  const mq = maquinaPerto(); if (mq) return { txt: `Jogar ${mq.M.nome}`, fn: () => entraMaquina(mq) };
  for (const q of bandoM) {
    if (Math.hypot(P.p.x - q.x, P.p.z - q.z) < 3.4 && Math.abs(P.p.y - q.y) < 3) {
      if (S.missao && S.missao.d.quem === q.nome) return null;
      return { txt: `Falar com ${q.nome}`, fn: () => abreConversa(q.nome) };
    }
  }
  const cr = carroPerto(), v = quemEmpurro();
  if (cr && (!v || cr.d < 0.35 || cr.d < Math.hypot(v.x - P.p.x, v.z - P.p.z) - 0.4)) return { txt: cr.c.mao ? 'Pegar o carro' : 'Roubar o carro', fn: () => entraNoCarro(cr.c) };
  if (v) return { txt: `Empurrar ${v.T.nome}`, fn: () => empurra(v) };
  return null;
}
function faz() { const a = acaoAgora(); if (a) a.fn(); }

// ---------- os balões, os números que sobem e o aviso do meio ----------
const baloes = [];
POOLS.balao = new Pool(() => document.createElement('div'), el => el.remove());
POOLS.mais = new Pool(() => document.createElement('div'), el => el.remove());
function fala(obj, txt, tipo, dur, alt) {
  if (!obj || modo === 'carrega') return;
  const ant = baloes.find(b => b.obj === obj); if (ant) { POOLS.balao.solta(ant.el); baloes.splice(baloes.indexOf(ant), 1); }
  const el = POOLS.balao.pega(); el.className = 'balao' + (tipo ? ' ' + tipo : ''); el.textContent = txt; el.style.opacity = 0;
  $('#baloes').appendChild(el);
  baloes.push({ obj, el, t: dur || 2.4, alt: alt || 2 });
  while (baloes.length > 4) { POOLS.balao.solta(baloes[0].el); baloes.shift(); }
}
const flutuantes = [];
function flutua(x, y, z, txt, menos) {
  const el = POOLS.mais.pega(); el.className = 'mais' + (menos ? ' menos' : ''); el.textContent = txt; el.style.opacity = 0;
  $('#baloes').appendChild(el); flutuantes.push({ el, p: V3(x, y, z), t: 1.3 });
}
let toastT = 0;
function toast(html, dur = 2.6) { const t = $('#toast'); t.innerHTML = html; t.classList.add('on'); toastT = dur; }
const proj = V0();
function telaDe(p) { proj.copy(p).project(camera); return [(proj.x * 0.5 + 0.5) * VW(), (-proj.y * 0.5 + 0.5) * VH(), proj.z < 1 && proj.z > -1]; }
function atualizaBaloes(dt) {
  for (let i = baloes.length - 1; i >= 0; i--) {
    const b = baloes[i]; b.t -= dt;
    if (b.t <= 0 || !b.obj.parent || !b.obj.visible) { POOLS.balao.solta(b.el); baloes.splice(i, 1); continue; }
    b.obj.getWorldPosition(vw); vw.y += b.alt;
    const [x, y, ok] = telaDe(vw);
    const dentro = ok && x > -20 && x < VW() + 20 && y > 40 && y < VH() + 40 && vw.distanceTo(camera.position) < 60;
    b.el.style.transform = `translate(${clamp(x, 100, VW() - 100)}px,${clamp(y, 120, VH() - 20)}px) translate(-50%,-100%)`;
    b.el.style.opacity = dentro ? Math.min(1, b.t * 3) : 0;
  }
  for (let i = flutuantes.length - 1; i >= 0; i--) {
    const f = flutuantes[i]; f.t -= dt; f.p.y += dt * 0.9;
    if (f.t <= 0) { POOLS.mais.solta(f.el); flutuantes.splice(i, 1); continue; }
    const [x, y, ok] = telaDe(f.p);
    f.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${1 + (1.3 - f.t) * 0.2})`;
    f.el.style.opacity = ok ? Math.min(1, f.t * 2) : 0;
  }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('on'); }
}

// ---------- os marcadores na tela: o bando, o esconderijo e o objetivo da missão ----------
const MK = new Map();
let mkUsados = new Set();
function mk(chave, p, cls, ic, txt, borda) {
  let e = MK.get(chave);
  if (!e) { e = document.createElement('div'); e.className = 'mk'; e.innerHTML = '<i></i><span></span>'; $('#marcas').appendChild(e); MK.set(chave, e); e._ic = ''; e._txt = ''; e._cls = ''; }
  mkUsados.add(chave);
  if (e._cls !== cls) { e.className = 'mk ' + cls; e._cls = cls; }
  if (e._ic !== ic) { e.firstChild.textContent = ic; e._ic = ic; }
  if (e._txt !== txt) { e.lastChild.textContent = txt; e._txt = txt; }
  let [x, y, ok] = telaDe(p);
  const W = VW(), H = VH(), mg = 34;
  if (borda && (!ok || x < mg || x > W - mg || y < mg + 40 || y > H - mg)) {
    // fora da tela: gruda na beira, do lado que tá
    let dx = x - W / 2, dy = y - H / 2; if (!ok) { dx = -dx; dy = -dy; if (Math.abs(dy) < 1) dy = 1; }
    const k = Math.min((W / 2 - mg) / Math.max(Math.abs(dx), 1e-3), (H / 2 - mg - 30) / Math.max(Math.abs(dy), 1e-3));
    x = W / 2 + dx * k; y = H / 2 + dy * k;
    e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; e.style.opacity = 1;
    return;
  }
  if (!ok || x < -40 || x > W + 40 || y < -40 || y > H + 40) { e.style.opacity = 0; return; }
  e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; e.style.opacity = 1;
}
const mkP = V0();
function marcadores() {
  mkUsados = new Set();
  if (modo === 'jogo' && S && !S.demo) {
    const P = S.p, M2 = S.missao, G2 = guardadoCache();
    const dist = p => Math.round(Math.hypot(p.x - P.p.x, p.z - P.p.z));
    if (!M2 || M2.d.tipo === 'roubo1') for (const q of bandoM) {
      const rt = !M2 && S.rota && S.rota.q === q, d = dist(q); if (d > 260 && !rt && !(M2 && M2.d.quem === q.nome)) continue;
      const suas = MISSOES.filter(m => m.quem === q.nome), falta = suas.some(m => !(G2.feitas && G2.feitas[m.id]));
      if (M2 && !(M2.d.tipo === 'roubo1' && M2.fase === 1 && M2.d.quem === q.nome)) continue;
      mkP.set(q.x, q.y + 1.5, q.z);
      mk('q' + q.nome, mkP, rt ? 'obj' : falta ? '' : 'feito', M2 || rt || falta ? '!' : '✓', d > 18 ? `${q.nome} · ${d} m` : q.nome, rt || (M2 && M2.fase === 1));
    }
    if (!M2 && S.rota && S.rota.q === FLIP_R.q) { mkP.copy(FLIP_R.q); mkP.y += 3; mk('flip', mkP, 'obj', '▶', `Fliperama · ${dist(FLIP_R.q)} m`, true); }
    if (P.carga.length) {
      let h = ESCONDE[0], bd = 1e9; for (const e of ESCONDE) { const d = dist(e.p); if (d < bd) { bd = d; h = e; } }
      mkP.copy(h.p); mkP.y += 1; mk('h', mkP, 'oco', '$', `${h.nome} · ${bd} m`, true);
    }
    if (M2) {
      let p = null, txt = '';
      if (M2.d.tipo === 'argolas' && M2.pts[M2.i]) { p = M2.pts[M2.i]; txt = `${M2.i + 1}/${M2.pts.length} · ${Math.round(p.distanceTo(P.p))} m`; }
      if (M2.d.tipo === 'alto') { let bd = 1e9; for (const a of M2.alvos) { const d = a.p.distanceTo(P.p); if (d < bd) { bd = d; p = a.p; } } txt = `${Math.round(bd)} m`; }
      if (M2.d.tipo === 'coleta') { let bd = 1e9; M2.pts.forEach((q, i) => { if (M2.pegos[i]) return; const d = q.distanceTo(P.p); if (d < bd) { bd = d; p = q; } }); txt = `${M2.conta}/${M2.d.n} · ${Math.round(bd)} m`; }
      if (M2.d.tipo === 'roubo1' && M2.fase === 0 && M2.pessoa.ativo) { p = mkP.set(M2.pessoa.x, M2.pessoa.y + 2.2, M2.pessoa.z); txt = `${M2.pessoa.T.nome} · ${dist(M2.pessoa)} m`; }
      if (M2.d.tipo === 'entrega') { p = M2.dest.p; txt = `Zóio · ${Math.round(p.distanceTo(P.p))} m`; }
      if (M2.d.carro) { const a = alvoCarro(M2); if (a) { p = mkP.set(a.x, a.y, a.z); txt = `${a.txt} · ${dist(a)} m`; } }
      if (p) mk('obj', p, 'obj', '●', txt, true);
    }
  }
  for (const [k, e] of MK) if (!mkUsados.has(k)) e.style.opacity = 0;
}

// ---------- o placar, o mapinha e o mapa grande ----------
let hudAnt = {};
function hud(dt) {
  const P = S.p, min = 16 * 60 + Math.floor(S.t / DIA * 180);
  const set = (k, v, fn) => { if (hudAnt[k] !== v) { hudAnt[k] = v; fn(v); } };
  set('hora', `${Math.floor(min / 60)}:${dd(min % 60)}`, v => { $('#h-hora').textContent = v; $('#h-rel').className = 'relogio' + (min >= 18 * 60 + 40 ? ' fecha' : min >= 17 * 60 + 30 ? ' tarde' : ''); });
  set('grana', S.total, v => { $('#h-grana').textContent = reais(v); });
  const nomes = P.carga.map(c => c.k);
  set('carga', nomes.join(','), () => {
    const q = {}; nomes.forEach(k => { q[k] = (q[k] || 0) + 1; });
    $('#h-carga').textContent = nomes.length ? Object.keys(q).map(k => (q[k] > 1 ? q[k] + ' ' + ITENS[k].plural : ITENS[k].nome)).join(', ') : 'nada';
    const b = $('#h-peso'); b.firstElementChild.style.width = (P.peso / PESO_MAX * 100) + '%'; b.classList.toggle('cheio', P.peso >= 6);
  });
  set('alerta', Math.ceil(S.alerta - 0.15), v => { [...$('#h-guarda').children].forEach((e, i) => e.classList.toggle('on', i < v)); });
  Som.alerta = S.alerta;
  passoRota();
  const M2 = S.missao;
  if (!M2 && S.rota) {
    const r = S.rota;
    set('mq', 'rota' + r.d.id, () => { $('#m-quem').textContent = `Rota · ${r.d.quem}`; });
    set('mo', r.d.titulo, v => { $('#m-obj').textContent = v; });
    set('mt', Math.round(r.m / 5) * 5 + ' m', v => { const e = $('#m-tempo'); e.textContent = v; e.classList.remove('pouco'); });
  }
  if (M2) {
    const d = M2.d;
    set('mq', d.quem + d.titulo, () => { $('#m-quem').textContent = `${d.quem} · ${d.titulo}`; });
    let obj = '';
    if (d.tipo === 'argolas') obj = M2.i === 0 && d.cronoNoPrimeiro ? 'Sobe até a primeira argola' : `Argola ${M2.i + 1} de ${M2.pts.length}`;
    if (d.tipo === 'alto') obj = d.anc ? 'Pendura o cipó na cruz' : 'Chega lá em cima';
    if (d.tipo === 'coleta') obj = `${M2.conta} de ${d.n} ${d.forma === 'bolinha' ? 'bolinhas' : 'pipocas'}`;
    if (d.tipo === 'roubo1') obj = M2.fase ? `Leva a chave pro ${d.quem}` : `Pega a chave do ${M2.pessoa.T.nome}`;
    if (d.tipo === 'rush') obj = `${M2.conta} de ${d.n} roubos no Calçadão`;
    if (d.tipo === 'entrega') obj = 'Leva a sacola pro Zóio';
    if (d.carro) obj = objetivoCarro(M2);
    set('mo', obj, v => { $('#m-obj').textContent = v; });
    const rest = d.limite ? d.limite - M2.t : 0;
    set('mt', d.limite && M2.rel ? tempoTxt(rest) : '', v => { const e = $('#m-tempo'); e.textContent = v; e.classList.toggle('pouco', rest < 10); });
  }
  const a = acaoAgora();
  // andando de carro, a dica do E sai da frente (o E continua valendo); no celular o botão fica
  set('acao', a && !(S.carro && !toqueOn && Math.abs(S.carro.vel) > 4) ? a.txt : '', v => {
    if (toqueOn) { const b = $('#t-acao'); b.hidden = !v; b.textContent = v; $('#dica').hidden = true; }
    else { const e = $('#dica'); e.hidden = !v; e.innerHTML = v ? `<kbd>E</kbd>${v}` : ''; }
  });
  $('#mira').hidden = AJ.cam === 3;
  const al = !!alvoAnc && P.estado !== 'cipo';
  const e = $('#alvo');
  if (al) {
    tmp.set(alvoAnc.x, alvoAnc.y, alvoAnc.z); let [x, y, ok] = telaDe(tmp);
    // o galho acima da tela (comum na câmera de cima): o anel encosta na borda de cima e aponta pra ele
    const fora = ok && y < 88; if (fora) y = 88;
    x = clamp(x, 30, VW() - 30);
    e.style.transform = `translate(${x}px,${y}px)`; e.classList.toggle('on', ok); e.classList.toggle('acima', fora);
  } else e.classList.remove('on');
  $('#t-cipo').classList.toggle('mira', al);
  if ((quadroN & 1) === 0) mini();
}
function corMapa(x, s) { return (x + MAPA) * s; }
function mini() {
  const c = $('#mini'), w = c.clientWidth; if (!w) return;
  const k = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * k);
  if (c.width !== W) { c.width = W; c.height = W; }
  const x = c.getContext('2d'), P = S.p, raio = 130, esc = W / 2 / raio, s = 1024 / (MAPA * 2);
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, W);
  x.save(); x.beginPath(); x.arc(W / 2, W / 2, W / 2 - 1, 0, TAU); x.clip();
  x.fillStyle = '#2A1A2E'; x.fillRect(0, 0, W, W);
  x.translate(W / 2, W / 2); x.rotate(P.yaw); x.scale(esc, esc);
  x.drawImage(cid.mapaCv, -(P.p.x + MAPA), -(P.p.z + MAPA), MAPA * 2, MAPA * 2);
  const ponto = (px, pz, cor, r) => { x.fillStyle = cor; x.beginPath(); x.arc(px - P.p.x, pz - P.p.z, r / esc, 0, TAU); x.fill(); x.lineWidth = 1.5 / esc; x.strokeStyle = '#1B1416'; x.stroke(); };
  if (S.missao && S.missao.d.carro) gpsNoMapa(x, esc, k, S.missao);
  else if (S.rota && !S.missao) riscaRota(x, S.rota.pts, a => a - P.p.x, b => b - P.p.z, k / esc);
  ponto(FLIP_R.q.x, FLIP_R.q.z, '#4A8BFF', 4.5 * k);
  for (const q of bandoM) ponto(q.x, q.z, '#F5C02E', 4.5 * k);
  for (const h of ESCONDE) ponto(h.p.x, h.p.z, '#C98A52', 4 * k);
  for (const g of guardas) ponto(g.p.x, g.p.z, '#FFF3E3', 3.5 * k);
  const M2 = S.missao;
  if (M2) { const o = M2.d.tipo === 'argolas' ? M2.pts[M2.i] : M2.d.tipo === 'entrega' ? M2.dest.p : M2.d.tipo === 'roubo1' && !M2.fase ? M2.pessoa : M2.d.tipo === 'alto' ? M2.alvos[0].p : M2.d.carro ? alvoCarro(M2) : null; if (o) ponto(o.x, o.z, '#FF4F9A', 5 * k); }
  x.restore();
  // o macaco no meio, apontando pra onde olha
  x.fillStyle = '#FF4F9A'; x.strokeStyle = '#FFF3E3'; x.lineWidth = 1.5 * k;
  x.beginPath(); x.moveTo(W / 2, W / 2 - 7 * k); x.lineTo(W / 2 + 5 * k, W / 2 + 5 * k); x.lineTo(W / 2, W / 2 + 2 * k); x.lineTo(W / 2 - 5 * k, W / 2 + 5 * k); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,243,227,.8)'; x.font = `800 ${10 * k}px Rubik, sans-serif`; x.textAlign = 'center';
  x.save(); x.translate(W / 2, W / 2); x.rotate(P.yaw); x.fillText('N', 0, -W / 2 + 12 * k); x.restore();
}
function desenhaMapaGrande() {
  const c = $('#mapa-cv'), w = c.clientWidth; if (!w) return;
  const k = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * k);
  c.width = W; c.height = W;
  const x = c.getContext('2d'), s = W / (MAPA * 2), P = (v) => (v + MAPA) * s;
  x.drawImage(cid.mapaCv, 0, 0, W, W);
  if (S.rota) riscaRota(x, S.rota.pts, P, P, 1.15 * k);
  x.textAlign = 'center';
  for (const kk in LUGARES) {
    const L = LUGARES[kk]; x.font = `400 ${Math.round(11 * k)}px Bungee, Impact, sans-serif`;
    x.lineWidth = 3 * k; x.strokeStyle = 'rgba(27,20,22,.85)'; x.fillStyle = '#FFF3E3';
    // três lugares do Centro ficam colados: cada nome vai pro seu canto pra não montar um no outro
    const [ox, oy] = ({ catedral: [-18, -26], bosque: [20, -26], calcadao: [0, 22] })[kk] || [0, -10];
    const nome = L.nome.toUpperCase(), w = x.measureText(nome).width;
    let lx = P(L.cx) + ox * k * 0.4;
    if (ox < 0) lx -= w / 2; else if (ox > 0) lx += w / 2;
    lx = clamp(lx, w / 2 + 4 * k, x.canvas.width - w / 2 - 4 * k);   // o nome nunca sai do mapa
    x.strokeText(nome, lx, P(L.cz) + oy * k); x.fillText(nome, lx, P(L.cz) + oy * k);
  }
  const G2 = guardadoCache();
  for (const q of bandoM) { const falta = MISSOES.some(m => m.quem === q.nome && !(G2.feitas && G2.feitas[m.id])); x.fillStyle = falta ? '#F5C02E' : '#E6CFC0'; x.strokeStyle = '#1B1416'; x.lineWidth = 2 * k; x.beginPath(); x.arc(P(q.x), P(q.z), 7 * k, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#1B1416'; x.font = `400 ${Math.round(9 * k)}px Bungee, Impact, sans-serif`; x.fillText(falta ? '!' : '✓', P(q.x), P(q.z) + 3.5 * k); }
  { const a = P(FLIP_R.q.x) + 5 * k, b = P(FLIP_R.q.z) - 7 * k; x.fillStyle = '#4A8BFF'; x.strokeStyle = '#1B1416'; x.lineWidth = 2 * k; x.beginPath(); x.arc(a, b, 7 * k, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#FFF3E3'; x.beginPath(); x.moveTo(a - 2 * k, b - 3.4 * k); x.lineTo(a + 3.6 * k, b); x.lineTo(a - 2 * k, b + 3.4 * k); x.fill(); }
  if (S.rota) { const q = S.rota.q; x.strokeStyle = '#FF4F9A'; x.lineWidth = 3 * k; x.beginPath(); x.arc(P(q.x), P(q.z), 11 * k, 0, TAU); x.stroke(); x.strokeStyle = '#1B1416'; x.lineWidth = 2 * k; }
  for (const h of ESCONDE) { x.fillStyle = '#C98A52'; x.beginPath(); x.arc(P(h.p.x), P(h.p.z), 6 * k, 0, TAU); x.fill(); x.stroke(); }
  // o macaco: a setinha rosa
  const pl = S.p, yaw = pl.yaw;
  x.save(); x.translate(P(pl.p.x), P(pl.p.z)); x.rotate(-yaw); x.fillStyle = '#FF4F9A'; x.strokeStyle = '#FFF3E3'; x.lineWidth = 2 * k;
  x.beginPath(); x.moveTo(0, -10 * k); x.lineTo(7 * k, 7 * k); x.lineTo(0, 3 * k); x.lineTo(-7 * k, 7 * k); x.closePath(); x.fill(); x.stroke(); x.restore();
}
function listaMapa() {
  const G2 = guardadoCache(), f = G2.feitas || {};
  const feitas = MISSOES.filter(m => f[m.id]).length;
  $('#mp-conta').textContent = `${feitas} de ${MISSOES.length} missões feitas com o bando · ${reais(S.total)} guardado hoje`;
  const bt = (m, ok, x) => `<button type="button" data-m="${m.id}" aria-pressed="false" class="${ok ? 'ok' : ''}"><i aria-hidden="true">${ok ? '✓' : '!'}</i>${m.titulo}${x}</button>`;
  const ord = ['arthur', 'calcadao', 'catedral', 'bosque', 'zerao', 'igapo', 'gleba', 'estadio'];
  $('#mp-lista').innerHTML = ord.map(k => {
    const L = LUGARES[k], ms = MISSOES.filter(m => QUEM[m.quem].lugar === k), quem = [...new Set(ms.map(m => m.quem))].join(', ');
    const d = Math.round(Math.hypot(L.cx - S.p.p.x, L.cz - S.p.p.z));
    return `<li><b>${L.nome} <span style="color:var(--apagado);font-weight:700">· ${d} m</span></b><small>${quem}</small><div>${ms.map(m => {
      const r = f[m.id];
      if (m.id === 'pedido') return bt(m, S.pedidoFeito, ` (${ITENS[S.pedido].nome})`);
      return bt(m, !!r, r && r.melhor ? ` ${tempoTxt(r.melhor)}` : m.carro ? ' · de carro' : '');
    }).join('')}${k === 'calcadao' ? '<button type="button" data-m="fliperama" aria-pressed="false" class="flip"><i aria-hidden="true">▶</i>Fliperama</button>' : ''}</div></li>`;
  }).join('');
}

// ---------- as telas ----------
function guardado() { try { return JSON.parse(localStorage.getItem('maoleve-v2') || '{}'); } catch (e) { return {}; } }
let cacheG = null;
function guardadoCache() { if (!cacheG) cacheG = guardado(); return cacheG; }
function guarda(o) { cacheG = o; try { localStorage.setItem('maoleve-v2', JSON.stringify(o)); } catch (e) { /* sem armazenamento: o progresso só não fica */ } }
function chaveDia(d) { return `${d.y}-${dd(d.m)}-${dd(d.d)}`; }
const TELAS = ['inicio', 'pausa', 'conversa', 'mapa-tela', 'ajustes', 'fim'];
let telaDeVolta = null;
function mostra(id) {
  TELAS.forEach(k => { $('#' + k).hidden = k !== id; });
  const jogando = !id && !S.demo;
  $('#hud').hidden = !jogando; $('#toque').hidden = !(jogando && toqueOn); $('#mira').hidden = !jogando || AJ.cam === 3;
  if (jogando) { poeControles(); confereVira(); } else { $('#vira').hidden = true; viraOn = false; $('#b-cheia').hidden = true; }
  if (id && document.pointerLockElement) document.exitPointerLock();
}
function novoDia(eDemo) {
  // limpa o que ficou do dia anterior
  saiMaquina();
  if (S && S.missao) acabaMissao();
  guardas.forEach(g => POOLS.guarda.solta(g.g)); guardas = []; redes.forEach(n => POOLS.rede.solta(n.g)); redes = [];
  voando.forEach(f => cena.remove(f.mesh)); voando = [];
  if (S && S.p && S.p.carga) S.p.carga.forEach(c => c.mesh.parent && c.mesh.parent.remove(c.mesh));
  povo.forEach(v => { v.ativo = false; v.g.visible = false; v.alvo = false; });
  baloes.splice(0).forEach(b => b.el.remove()); flutuantes.splice(0).forEach(f => f.el.remove());
  const dia = hojeBR(), seed = hashS(`maoleve-cidade:${chaveDia(dia)}`), r = rng(seed);
  const G2 = guardadoCache();
  const tempoReal = S ? S.tempoReal || 0 : 0;
  // começa no pé do ipê do oco, olhando pra cidade
  devolveTodos();
  S = {
    tempoReal, demo: eDemo, dia, t: 0, fim: false, sino: false, pedido: ENCOMENDAS[(r() * ENCOMENDAS.length) | 0],
    p: novoMacaco(407.5, 0.02, 378, 0.68), total: 0, oco: [], perdido: 0, alerta: 0, missao: null, feitasHoje: new Set(),
    fatos: { tchibuns: 0, presos: 0, cipos: 0, roubos: 0, selfie: false, missoes: 0, atropelos: 0, empurroes: 0, domino: 0, carros: 0 }, spawnCd: 0, guardaCd: 0,
  };
  S.pedidoFeito = !!(G2.feitas && G2.feitas.pedido && G2.feitas.pedido.dia === chaveDia(dia)); S.pedidoAvisado = S.pedidoFeito;
  lugarAgora = lugarMostrado = null;
  // na entrada, já tem gente andando perto do Centro (a câmera voa por lá)
  if (eDemo) for (let i = 0; i < 12; i++) passoPovo(0.4);
}
// como joga: o texto é do aparelho que a pessoa tá usando agora
function textosInicio() {
  $('#i-como').innerHTML = toqueOn
    ? `<li><span class="n">1</span><span><b>Polegar esquerdo anda</b> (empurra até o fim pra correr). O direito arrasta pra girar a câmera.</span></li>
       <li><span class="n">2</span><span><b>Encosta numa parede andando</b> e o macaco sobe. A seta pula.</span></li>
       <li><span class="n">3</span><span><b>O anel amarelo</b> mostra o galho, poste ou quina mais perto à frente. Segura o botão do <b>cipó</b> e ele agarra; solta no embalo pra voar.</span></li>
       <li><span class="n">4</span><span><b>Os ! são o bando:</b> cada lugar de Londrina tem missão. Passa raspando no povo pra pegar o que tiver na mão. <b>O botão amarelo</b> fala, empurra e rouba carro.</span></li>`
    : `<li><span class="n">1</span><span><b>WASD anda</b> (o macaco corre; Shift vai devagar) e o <b>mouse gira a câmera</b>. A rodinha aproxima.</span></li>
       <li><span class="n">2</span><span><b>Encosta numa parede andando</b> e o macaco sobe. Espaço pula.</span></li>
       <li><span class="n">3</span><span><b>O anel amarelo</b> mostra o galho, poste ou quina mais perto à frente. Segura o botão do mouse e o cipó agarra; solta no embalo pra voar.</span></li>
       <li><span class="n">4</span><span><b>Os ! são o bando:</b> cada lugar de Londrina tem missão. Passa raspando no povo pra pegar o que tiver na mão. <kbd>E</kbd> <b>fala, empurra e rouba carro</b>.</span></li>`;
  $('#i-nota').textContent = toqueOn ? 'Tem som. Fica melhor com o celular deitado.' : 'Tem som. Clica na tela pra travar o mouse; Esc pausa, M abre o mapa, V troca a câmera (de cima, atrás, 1ª pessoa).';
}
function telaInicio() {
  modo = 'inicio';
  novoDia(true);
  const d = S.dia, G2 = guardadoCache(), f = G2.feitas || {}, feitas = MISSOES.filter(m => f[m.id]).length;
  textosInicio();
  $('#i-dia').innerHTML = `${DIAS[d.w][0].toUpperCase() + DIAS[d.w].slice(1)}, ${dd(d.d)}/${dd(d.m)}: o Dom Prego quer <b>${ITENS[S.pedido].pede}</b>.`;
  const hoje = G2.dia === chaveDia(d) ? G2.melhorDia : 0;
  $('#i-rec').textContent = `${feitas} de ${MISSOES.length} missões feitas.` + (hoje ? ` Teu melhor hoje: ${reais(hoje)}.` : G2.melhor ? ` O de sempre: ${reais(G2.melhor)}.` : '');
  mostra('inicio');
}
function soltaFoco() { const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); try { window.focus(); } catch (e) { /* ok */ } }
function comeca() {
  soltaFoco();
  Som.liga();
  pedeSensor();   // no iPhone o sensor só liga com um toque da pessoa: o Bora, macaco é esse toque
  novoDia(false);
  modo = 'jogo'; hudAnt = {};
  trocaCamera(AJ.cam);
  camera3(1 / 60); pos.temPrev = false;
  mostra(null);
  travaMouse();
  setTimeout(() => { if (modo === 'jogo') { const q = QUEM['Dom Prego']; fala(q.m, `Hoje eu quero ${ITENS[S.pedido].pede}. E tem missão pra você aqui comigo.`, 'bando', 3.6, 0.75); } }, 700);
  toast(toqueOn ? '<b>Polegar esquerdo anda</b>, o direito gira a câmera.' : '<b>WASD anda</b>, o mouse gira a câmera.', 3);
}
function volta() { soltaFoco(); modo = 'jogo'; mostra(null); Som.pausa(false); ult = performance.now(); travaMouse(); }
function pausa(p) {
  if (p && modo === 'jogo') {
    modo = 'pausa'; IN.cipo = false; Som.pausa(true);
    const min = 16 * 60 + Math.floor(S.t / DIA * 180);
    $('#p-info').textContent = `${Math.floor(min / 60)}:${dd(min % 60)} · ${reais(S.total)} guardado`;
    let b = $('#b-desiste');
    if (S.missao && !b) { b = document.createElement('button'); b.id = 'b-desiste'; b.className = 'bs'; b.onclick = () => { falha('Desistiu.'); volta(); }; $('#pausa .pilha').appendChild(b); }
    if (b) { b.hidden = !S.missao; if (S.missao) b.textContent = `Desistir da missão (${S.missao.d.titulo})`; }
    mostra('pausa');
  } else if (!p && modo === 'pausa') volta();
}
function abreMapa() {
  telaDeVolta = modo === 'pausa' ? 'pausa' : 'jogo';
  modo = 'mapa'; IN.cipo = false;
  mostra('mapa-tela'); listaMapa(); if (S.rota) refazRota(); requestAnimationFrame(pintaRota);
}
function fechaMapa() { if (telaDeVolta === 'pausa') { modo = 'pausa'; mostra('pausa'); } else volta(); }
function abreAjustes(de) {
  telaDeVolta = de; modo = 'ajustes'; mostra('ajustes');
  const seg = (id, v) => [...$(id).children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  $('#a-bt').parentElement.hidden = !toqueOn;   // o tamanho dos botões só interessa pra quem tem botão na tela
  seg('#a-cam', AJ.cam); seg('#a-blur', AJ.blur); seg('#a-qual', AJ.qual); seg('#a-bt', AJ.bt);
  $('#a-dist').value = AJ.dist; $('#a-dist-v').textContent = Math.round(AJ.dist) + ' m'; $('#a-dist-l').hidden = AJ.cam !== 3;
  $('#a-fov').value = AJ.fov; $('#a-fov-v').textContent = AJ.fov + '°';
  $('#a-sens').value = AJ.sens; $('#a-sens-v').textContent = AJ.sens.toFixed(2).replace('.', ',') + '×';
  $('#a-inv').checked = AJ.inv; $('#a-bal').checked = AJ.bal;
}
function fechaAjustes() { guardaAjustes(); if (telaDeVolta === 'inicio') { modo = 'inicio'; mostra('inicio'); } else { modo = 'pausa'; mostra('pausa'); } }
let conversaCom = null, conversaI = 0;
function abreConversa(nome) {
  conversaCom = nome; modo = 'conversa'; IN.cipo = false;
  const ms = MISSOES.filter(m => m.quem === nome), G2 = guardadoCache(), f = G2.feitas || {};
  const i0 = ms.findIndex(m => (m.id === 'pedido' ? !S.pedidoFeito : !f[m.id]));
  conversaI = i0 >= 0 ? i0 : 0;
  // veio pela rota do mapa: abre na missão que a pessoa escolheu
  const quis = S.rota && S.rota.d.quem === nome ? S.rota.d.id : S.chegou, iq = ms.findIndex(m => m.id === quis); if (iq >= 0) { conversaI = iq; S.chegou = null; if (S.rota && S.rota.d.id === quis) S.rota = null; }
  pintaConversa();
  mostra('conversa'); Som.tagarela(5);
}
function pintaConversa() {
  const ms = MISSOES.filter(m => m.quem === conversaCom), d = ms[conversaI], q = QUEM[conversaCom], L = LUGARES[q.lugar], G2 = guardadoCache(), r = (G2.feitas || {})[d.id];
  $('#c-nome').textContent = conversaCom; $('#c-lugar').textContent = `${L.nome} · ${ms.length > 1 ? `missão ${conversaI + 1} de ${ms.length}` : 'missão'}`;
  $('#c-titulo').textContent = d.titulo; $('#c-fala').textContent = falaDe(d);
  const chips = [];
  if (d.carro) chips.push('De carro');
  if (d.limite) chips.push(`Tempo: ${tempoTxt(d.limite)}`);
  if (d.id === 'pedido') chips.push(S.pedidoFeito ? 'Hoje já foi entregue' : 'Vale o dobro no oco');
  else if (r) chips.push(r.melhor ? `Feita · melhor ${tempoTxt(r.melhor)}` : 'Feita');
  else chips.push('Nova');
  $('#c-ficha').innerHTML = chips.map(c => `<span>${c}</span>`).join('');
  const b = $('#b-aceita');
  b.textContent = d.id === 'pedido' ? 'Tá, vou atrás' : r ? 'Fazer de novo' : 'Bora';
  let o = $('#b-outra');
  if (ms.length > 1) { if (!o) { o = document.createElement('button'); o.id = 'b-outra'; o.className = 'bs'; o.onclick = () => { conversaI = (conversaI + 1) % MISSOES.filter(m => m.quem === conversaCom).length; pintaConversa(); }; $('#conversa .bts').appendChild(o); } o.hidden = false; o.textContent = ms.length > 2 ? 'Outra missão' : 'A outra missão'; }
  else if (o) o.hidden = true;
}
function aceita() {
  const d = MISSOES.filter(m => m.quem === conversaCom)[conversaI];
  volta();
  if (d.tipo !== 'pedido') comecaMissao(d);
  else toast(`Pedido do dia: <b>${ITENS[S.pedido].nome}</b>. Pega de quem tiver e guarda no oco.`, 3);
}
function voltaDaTela() {
  if (modo === 'conversa') volta();
  else if (modo === 'mapa') fechaMapa();
  else if (modo === 'ajustes') fechaAjustes();
  else if (modo === 'pausa') volta();
}
function acaba() {
  S.fim = true; IN.cipo = false;
  if (S.missao) acabaMissao();
  Som.sino();
  toast('<b>19h.</b> O dia acabou. Hora do bando dormir.', 2.2);
  setTimeout(mostraFim, 1600);
}
function mostraFim() {
  modo = 'fim';
  const total = S.total, d = S.dia, G2 = guardado(), k = chaveDia(d);
  const melhorDia = G2.dia === k ? Math.max(G2.melhorDia || 0, total) : total;
  const novo = total > (G2.dia === k ? G2.melhorDia || 0 : 0) && total > 0;
  G2.dia = k; G2.melhorDia = melhorDia; G2.melhor = Math.max(G2.melhor || 0, total); guarda(G2);
  const rank = RANK.filter(r => total >= r[0]).pop()[1];
  $('#f-sobre').textContent = `O dia acabou · ${DIAS[d.w]}, ${dd(d.d)}/${dd(d.m)}`;
  $('#f-titulo').textContent = rank;
  $('#f-total').textContent = reais(total);
  const q = {}; S.oco.forEach(o => { if (!q[o.k]) q[o.k] = { n: 0, v: 0 }; q[o.k].n++; q[o.k].v += o.valor; });
  const ord = Object.keys(q).sort((a, b) => q[b].v - q[a].v);
  $('#f-lista').innerHTML = ord.length ? ord.map(kk => `<li><span>${q[kk].n > 1 ? q[kk].n + ' ' + ITENS[kk].plural : ITENS[kk].nome}</span><span>${reais(q[kk].v)}</span></li>`).join('') : '<li><span>O esconderijo ficou vazio hoje.</span><span></span></li>';
  const ext = [], f = G2.feitas || {};
  if (S.feitasHoje.size) ext.push(`Missões hoje: ${S.feitasHoje.size}. Com o bando: ${MISSOES.filter(m => f[m.id]).length} de ${MISSOES.length}.`);
  if (S.pedidoFeito) ext.push(`Entregou o pedido do Dom Prego (${ITENS[S.pedido].nome}).`);
  if (S.p.maxSeq >= 4) ext.push(`Maior sequência: ${S.p.maxSeq} cipós sem pôr o pé no chão.`);
  if (S.perdido) ext.push(`Perdeu ${reais(S.perdido)} pra guarda e pro lago.`);
  if (S.fatos.empurroes) ext.push(`Empurrou ${S.fatos.empurroes} ${S.fatos.empurroes > 1 ? 'pessoas' : 'pessoa'}.`);
  if (S.fatos.carros) ext.push(`Pegou ${S.fatos.carros} ${S.fatos.carros > 1 ? 'carros' : 'carro'} sem pedir.`);
  if (novo) ext.push('Teu melhor de hoje!');
  $('#f-extra').textContent = ext.join(' ');
  mostra('fim');
  $('#f-ficha').src = fazFicha({ total, rank, ord, q, d, selfie: S.fatos.selfie, missoes: MISSOES.filter(m => f[m.id]).length });
  $('#b-denovo').focus();
}
function telas() {
  $('#b-jogar').onclick = comeca;
  $('#b-pausa').onclick = () => pausa(true);
  $('#b-volta').onclick = () => pausa(false);
  // (no mapinha, o dedo que levantou da máquina do fliperama não conta)
  $('#b-mapa').onclick = abreMapa; $('#mini').onclick = () => { if (performance.now() - (FLIPER.saiu || -1e4) > 600) abreMapa(); }; $('#b-mapa2').onclick = abreMapa; $('#b-mapa-x').onclick = fechaMapa;
  $('#mp-lista').onclick = e => { const b = e.target.closest('button'); if (b) marcaRota(b.dataset.m); };
  // o ! do mapa também clica (offsetX já vem na conta certa com o jogo girado)
  const noPino = e => { const c = $('#mapa-cv'), s = c.clientWidth / (MAPA * 2); let m = null, bd = 24; for (const q of [...bandoM, FLIP_R.q]) { const d = Math.hypot((q.x + MAPA) * s - e.offsetX, (q.z + MAPA) * s - e.offsetY); if (d < bd) { bd = d; m = q; } } return m; };
  $('#mapa-cv').onclick = e => { const q = noPino(e); if (!q) return; if (S.rota && S.rota.q === q) return; marcaRota(q === FLIP_R.q ? 'fliperama' : missaoDe(q.nome).id); const b = document.querySelector('#mp-lista [aria-pressed="true"]'); if (b) b.scrollIntoView({ block: 'nearest' }); };
  $('#mapa-cv').onpointermove = e => { $('#mapa-cv').style.cursor = noPino(e) ? 'pointer' : ''; };
  $('#b-rota-vai').onclick = () => { telaDeVolta = 'jogo'; fechaMapa(); };
  $('#b-rota-tira').onclick = () => { if (S.rota) marcaRota(S.rota.d.id); };
  $('#b-aj1').onclick = () => abreAjustes('inicio'); $('#b-aj2').onclick = () => abreAjustes('pausa'); $('#b-aj-ok').onclick = fechaAjustes;
  $('#b-som').onclick = () => { Som.liga_desliga(!Som.ligado); $('#b-som').textContent = 'Som: ' + (Som.ligado ? 'ligado' : 'desligado'); };
  $('#b-fecha').onclick = () => { volta(); acaba(); };
  $('#b-aceita').onclick = aceita; $('#b-recusa').onclick = volta;
  $('#b-denovo').onclick = comeca; $('#b-salvar').onclick = salvaFicha; $('#b-copiar').onclick = copiaPlacar;
  const seg = (id, k, conv) => $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; AJ[k] = conv(b.dataset.v); [...$(id).children].forEach(x => x.setAttribute('aria-pressed', String(x === b))); if (k === 'qual') aplicaQualidade(); guardaAjustes(); });
  seg('#a-cam', 'cam', Number); seg('#a-blur', 'blur', Number); seg('#a-qual', 'qual', String);
  seg('#a-bt', 'bt', Number);
  $('#a-cam').addEventListener('click', () => { trocaCamera(AJ.cam); $('#a-dist-l').hidden = AJ.cam !== 3; });
  $('#a-dist').oninput = e => { AJ.dist = +e.target.value; $('#a-dist-v').textContent = Math.round(AJ.dist) + ' m'; };
  $('#a-fov').oninput = e => { AJ.fov = +e.target.value; $('#a-fov-v').textContent = AJ.fov + '°'; };
  $('#a-sens').oninput = e => { AJ.sens = +e.target.value; $('#a-sens-v').textContent = AJ.sens.toFixed(2).replace('.', ',') + '×'; };
  $('#a-inv').onchange = e => { AJ.inv = e.target.checked; }; $('#a-bal').onchange = e => { AJ.bal = e.target.checked; };
  addEventListener('resize', () => { aplicaTamanho(); if (modo === 'mapa') desenhaMapaGrande(); });
}

// ---------- a ficha de procurado: o macaco em 3D, de verdade, no cartaz de lambe-lambe ----------
function fotoMacaco(Lr, perto) {
  const W = Lr, H = Lr, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  const c2 = new THREE.Scene(); c2.environment = cena.environment;
  c2.add(new THREE.HemisphereLight('#FFE9D0', '#3A2420', 0.9));
  const k1 = new THREE.DirectionalLight('#FFF1E0', 2.6); k1.position.set(1.5, 2, 3); c2.add(k1);
  const k2 = new THREE.DirectionalLight('#FF8FB8', 1.6); k2.position.set(-2, 1, -1.5); c2.add(k2);
  mac3Ficha.position.set(0, 0, 0); c2.add(mac3Ficha);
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
  x.fillStyle = '#F5C02E'; x.fillRect(0, 0, W, H);
  const rr = rng(r.total + 7);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${rr() < 0.5 ? '120,70,0' : '255,240,200'},${0.05 + rr() * 0.08})`; x.fillRect(rr() * W, rr() * H, 1 + rr() * 3, 1 + rr() * 3); }
  const vin = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75); vin.addColorStop(0, 'rgba(0,0,0,0)'); vin.addColorStop(1, 'rgba(120,60,0,.35)'); x.fillStyle = vin; x.fillRect(0, 0, W, H);
  x.fillStyle = '#1B1416'; x.textAlign = 'center';
  x.font = '400 150px Bungee, Impact, sans-serif'; x.fillText('PROCURADO', W / 2, 175);
  x.font = '800 34px Rubik, sans-serif'; x.fillText('MACACO-PREGO · SOLTO EM LONDRINA · PR', W / 2, 232);
  const fx = 90, fy = 270, fw = 900, fh = 610;
  x.fillStyle = '#2A1E22'; x.fillRect(fx, fy, fw, fh);
  x.strokeStyle = 'rgba(255,243,227,.25)'; x.lineWidth = 3; x.fillStyle = 'rgba(255,243,227,.45)'; x.font = '700 22px Rubik, sans-serif'; x.textAlign = 'left';
  for (let i = 0; i <= 6; i++) { const y = fy + fh - 40 - i * 90; x.beginPath(); x.moveTo(fx, y); x.lineTo(fx + fw, y); x.stroke(); x.fillText(`${(i * 0.2).toFixed(1).replace('.', ',')} m`, fx + 14, y - 8); }
  try { const foto = fotoMacaco(640, false); x.drawImage(foto, fx + fw / 2 - 330, fy - 20, 660, 660); } catch (e) { /* sem a foto, o cartaz sai só com o texto */ }
  x.save(); x.translate(W / 2, fy + fh - 70); x.rotate(-0.02);
  x.fillStyle = '#1B1416'; x.fillRect(-250, -62, 500, 124);
  x.fillStyle = '#FFF3E3'; x.textAlign = 'center'; x.font = '400 54px Bungee, Impact, sans-serif'; x.fillText('MÃO LEVE', 0, -4);
  x.font = '800 30px Rubik, sans-serif'; x.fillText(`${dd(r.d.d)}/${dd(r.d.m)}/${r.d.y} · 19:00`, 0, 42); x.restore();
  if (r.selfie) {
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
  quebra(x, itens.length ? 'Levou: ' + itens.join(' · ') : 'Hoje ele só passeou pela cidade.', W / 2, 1130, 900, 42);
  x.save(); x.translate(W - 250, H - 110); x.rotate(-0.1);
  x.strokeStyle = '#D93F86'; x.lineWidth = 8; x.fillStyle = '#D93F86';
  x.font = '400 40px Bungee, Impact, sans-serif'; const tw = Math.min(520, x.measureText(r.rank.toUpperCase()).width + 50);
  x.strokeRect(-tw / 2, -48, tw, 92);
  quebra(x, r.rank.toUpperCase(), 0, 12, tw - 30, 42, true);
  x.restore();
  x.fillStyle = '#1B1416'; x.textAlign = 'left'; x.font = '800 26px Rubik, sans-serif';
  x.fillText('Mão Leve', 70, H - 92); x.font = '500 24px Rubik, sans-serif'; x.fillText(`${r.missoes} de ${MISSOES.length} missões do bando`, 70, H - 60);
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
    if (DL) { await DL.save({ filename: 'mao-leve-procurado.jpg', data: blob }); return; }
    if (navigator.canShare && navigator.canShare({ files: [arq] })) { await navigator.share({ files: [arq], title: 'Mão Leve', text: placarTxt() }); return; }
    const a = document.createElement('a'); a.href = url; a.download = 'mao-leve-procurado.jpg'; document.body.appendChild(a); a.click(); a.remove();
    toast('Se não baixou: <b>segura o dedo na ficha</b> pra salvar a imagem.', 3.5);
  } catch (e) { if (e && e.name === 'AbortError') return; toast('Não deu pra salvar daqui: <b>segura o dedo na ficha</b> pra salvar a imagem.', 3.5); }
}
function placarTxt() { const d = S.dia; return `Mão Leve, ${dd(d.d)}/${dd(d.m)}: ${reais(S.total)} de prejuízo em Londrina. ${$('#f-titulo').textContent}. Bate essa?`; }
async function copiaPlacar() { try { await navigator.clipboard.writeText(placarTxt()); toast('<b>Copiado.</b> Cola onde quiser.'); } catch (e) { toast('Não deu pra copiar daqui.'); } }

// ---------- pros testes: mexer no tempo e no polegar sem depender da tela ----------
window.__mao = {
  cabePegar, chaveDia, get fliper() { return { F: FLIPER, MAQUINAS, entra: i => entraMaquina(FLIPER.maq[i]), sai: saiMaquina, perto: maquinaPerto }; },
  rotas: { marca: marcaRota, caminhoAte, refaz: refazRota, setas: () => SETAS, missaoDe },
  pbrFotos: () => FOTOS_PBR, detalhe: () => DETALHE.value, get cena() { return cena; },
  pronto: false,
  get S() { return S; }, get modo() { return modo; }, get alvo() { return alvoAnc; },
  comeca: () => comeca(),
  poe: (x, y, z, yaw, pitch) => { const P = S.p; P.p.set(x, y, z); P.v.set(0, 0, 0); if (yaw !== undefined) P.yaw = yaw; if (pitch !== undefined) P.pitch = pitch; P.estado = 'ar'; P.chao = false; P.cipo = null; P.esc = null; P.olhoY = y + OLHO; if (!naAgua(x, z)) P.ultSeco.set(x, Math.max(y, 0), z); },
  entrada: o => Object.assign(IN, o),
  pula: () => { IN.pula = true; },
  pausaTeste: () => pausa(true),
  inAgora: () => ({ ...IN }),
  passo: (seg) => { const n = Math.round(seg / PASSO); for (let i = 0; i < n; i++) { if (i % 2 === 0) miraCipo(); passo(PASSO); } },
  camSo: dt => camera3(dt),
  quadro: () => { render(1 / 60); hud(1 / 60); marcadores(); },
  mira: () => { miraCipo(); return alvoAnc && { x: alvoAnc.x, y: alvoAnc.y, z: alvoAnc.z, tipo: alvoAnc.tipo }; },
  missao: id => { if (!id) { acabaMissao(); return null; } comecaMissao(MIS[id]); return !!S.missao; },
  missoes: () => MISSOES.map(m => m.id),
  feitas: () => guardado().feitas || {},
  quem: () => Object.fromEntries(Object.entries(QUEM).map(([k, q]) => [k, [q.x, q.y, q.z]])),
  cam: n => { AJ.cam = n; },
  aj: (k, v) => { AJ[k] = v; if (k === 'qual') aplicaQualidade(); },
  hora: f => { S.t = f * DIA; },
  alerta: v => { S.alerta = v; },
  fim: () => acaba(),
  ficha: () => $('#f-ficha').src,
  // tudo que pode atravessar alguma coisa (pro teste-dentro.cjs)
  bateMissao: (c, f) => bateuMissao(c, f),
  rua: { alvoCarro, objetivoCarro, rota, pontoRua, empurra, quemEmpurro, carroPerto, entra: entraNoCarro, sai: saiDoCarro, devolve, get SOLTOS() { return SOLTOS; }, carroNoCarro, faz, acao: acaoAgora, poePessoa },
  dentro: () => ({ mac3, CARRO, FIS, povo, carros, guardas, bandoM, CAMINHOS, camera, cena, cid, naAgua, baseChao, chaoEm, GR, MAPA, MISSOES, QUEM, ARVORE_DADOS }),
  // quanto do céu na tela é nuvem fechada e quanto é aberto, a sombra de longe e a das nuvens (pros testes)
  ceu: () => { const w = ceu.rt.width, h = ceu.rt.height, a = new Uint16Array(w * h * 4); renderer.readRenderTargetPixels(ceu.rt, 0, 0, w, h, a); let f = 0, l = 0; for (let i = 3; i < a.length; i += 4) { if (a[i] < 0x34CD) f++; else if (a[i] > 0x3B33) l++; } const n = w * h; return { nuvem: f / n, aberto: l / n, sol: ceu.sol.toArray(), longe: NUVS.uni.uLongeT.value, manchas: NUVS.uni.uNuvS.value.w, solNaTela: pos.uni.uSolUv.value.toArray() }; },
  qualidade: () => ({ pr, prI, mediaDt, rt: pos.rt && [pos.rt.width, pos.rt.height, pos.rt.samples], ceu: [ceu.rt.width, ceu.rt.height] }),
  fixa: i => { prI = i; aplicaTamanho(); ultAjuste = 1e12; },
  lugar: () => lugarEm(S.p.p.x, S.p.p.z),
  povo: () => povo.filter(v => v.ativo).map(v => ({ tp: v.tp, x: v.x, z: v.z, item: v.temItem ? v.item : null, ix: v.ix, iy: v.iy, iz: v.iz })),
  pessoa: (tp, x, z) => { const v = povo.find(o => o.tp === tp) || povo[0]; const C = { pts: [V3(x, baseChao(x, z), z), V3(x + 0.01, baseChao(x, z), z)], loop: false }; poePessoa(v, C, 0); v.vel = 0; v.x = x; v.z = z; v.y = baseChao(x, z); return v.tp; },
  guardas: () => guardas.map(g => ({ x: g.p.x, z: g.p.z, estado: g.estado })),
  carros: () => carros.map(c => ({ x: c.x, z: c.z, vel: c.vel })),
  semXray: false,
};
window.__fis = FIS;
window.__maoCam = () => camera.position.clone();
window.__maoBandeiras = () => Object.keys(bandeirasM).length;
window.__maoTipos = TIPOS;
window.__maoPos = () => ({ ...pos.ms, nivel: pos.nivel });
window.__maoInfo = () => ({ ...pos.cenaInfo, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, esp: ESP.n, ocl: [OCL.testes, OCL.tapados], quant: [QUANT.malhas, QUANT.antes, QUANT.depois], pools: Object.fromEntries(Object.entries(POOLS).map(([k, p]) => [k, [p.criados, p.reusados]])) });
window.__maoRefl = () => { const rt = refl.rt, w = rt.width, h = rt.height, a = new Uint16Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, a); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const y = h - 1 - Math.floor(i / w), j = (y * w + i % w) * 4; for (let k = 0; k < 3; k++) im.data[j + k] = Math.min(255, Math.pow(THREE.DataUtils.fromHalfFloat(a[i * 4 + k]) * 0.8, 1 / 2.2) * 255); im.data[j + 3] = 255; } x.putImageData(im, 0, 0); return c.toDataURL(); };
