// ---------- o Fliperama do Calçadão ----------
// A loja aberta pra rua, no lado de cima do Calçadão, com quatro máquinas que funcionam. O macaco senta no banquinho, a
// câmera entra nos olhos dele e a tela da máquina é o jogo de verdade (fliper-jogos.js). Lá dentro o dia não passa.
const FLIPER = { x0: 19, x1: 31, z0: -152.7, z1: -146.9, y: CAL + 0.05, alto: 3.5, maq: [], g: null, desde: 0 };
const PERFIL_M = [[-0.38, 0], [0.32, 0], [0.34, 0.76], [0.47, 0.86], [0.47, 0.95], [0.17, 1.03], [0.02, 1.53], [0.2, 1.6], [0.22, 1.86], [-0.38, 1.86]];   // z, y do lado da máquina
const TELA_M = { a: [0.155, 1.05], b: [0.03, 1.49], w: 0.6 };
function canvasTex(w, h, pinta, liso) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); pinta(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (!liso) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.userData = { refaz: () => { pinta(x); t.needsUpdate = true; } }; return t; }
const aceso = (map, k = 1, extra = {}) => { const m = new THREE.MeshBasicMaterial({ map, ...extra }); m.color.setScalar(k); return m; };
// um tubo fino de canto a canto (o friso da máquina e o neon)
function friso(pts, r, mat, fecha) { const gs = []; const n = pts.length; for (let i = 0; i < (fecha ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n], d = new THREE.Vector3().subVectors(b, a), L = d.length(), g = new THREE.CylinderGeometry(r, r, L + r, 6, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(EIXO_Y, d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); gs.push(g); } return new THREE.Mesh(junta(gs), mat); }
function fazMaquina(M, x, z) {
  const g = new THREE.Group(), y = FLIPER.y; g.position.set(x, y, z); const lado = new THREE.Shape(PERFIL_M.map(([a, b]) => new THREE.Vector2(a, b)));
  const arte = canvasTex(256, 512, c => { c.fillStyle = M.cor; c.fillRect(0, 0, 256, 512); c.save(); c.translate(128, 256); c.rotate(-0.5); for (let i = -6; i < 7; i++) { c.fillStyle = i % 2 ? M.neon : '#1B1428'; c.globalAlpha = 0.85; c.fillRect(-300, i * 62, 600, 22); } c.restore(); c.globalAlpha = 1; c.save(); c.translate(128, 300); c.rotate(-Math.PI / 2); M.l.forEach((s, i) => letreiro(c, s, 0, -44 + i * 50, s.length > 9 ? 5 : 6, '#FFF3E3')); c.restore(); });
  // a lateral: o perfil com a arte; o miolo: o mesmo perfil, um tiquinho pra dentro
  const gl = new THREE.ExtrudeGeometry(lado, { depth: 0.035, bevelEnabled: false }), uv = gl.attributes.uv, po = gl.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (po.getX(i) + 0.38) / 0.86, po.getY(i) / 1.86);
  gl.rotateY(-Math.PI / 2); const mL = comGrao(new THREE.MeshStandardMaterial({ map: arte, roughness: 0.42 }), { esc: 150, rel: 0.08, asp: 0.25, po: [0, 0.5, 0.25] });
  for (const s of [-1, 1]) { const m = malha(gl, mL); m.position.x = s > 0 ? 0.385 : -0.35; g.add(m); }
  const gm = new THREE.ExtrudeGeometry(lado, { depth: 0.7, bevelEnabled: false }); gm.rotateY(-Math.PI / 2); gm.translate(0.35, 0, 0); const esc2 = MAT.plastico('#17131C', 0.5), miolo = malha(gm, esc2); miolo.scale.set(1, 0.995, 0.97); g.add(miolo);
  const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(M.neon).multiplyScalar(1.5) });
  for (const s of [-1, 1]) g.add(friso(PERFIL_M.slice(1).map(([a, b]) => V3(s * 0.37, b, a + 0.004)), 0.011, neon));
  // o letreiro de cima, aceso
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.24), aceso(canvasTex(448, 154, c => { c.fillStyle = M.cor; c.fillRect(0, 0, 448, 154); c.fillStyle = '#1B1428'; c.fillRect(8, 8, 432, 138); M.l.forEach((s, i) => { const e = s.length > 9 ? 6 : 7; letreiro(c, s, 226, 24 + i * 60, e, M.cor); letreiro(c, s, 223, 20 + i * 60, e, i ? '#FFF3E3' : M.neon); }); }, true), 1.25)); mq.position.set(0, 1.73, 0.217); mq.rotation.x = -0.077; g.add(mq);
  // a tela de tubo, com a moldura
  const [za, ya] = TELA_M.a, [zb, yb] = TELA_M.b, alt = Math.hypot(zb - za, yb - ya), inc = Math.atan2(za - zb, yb - ya), cv = document.createElement('canvas'); cv.width = FW; cv.height = FH;
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.anisotropy = 4;
  const mt = encadeia(aceso(tx, 1.06, { toneMapped: false }), sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec2 q = vMapUv * vec2(288.0, 288.0); float perto = 1.0 - smoothstep(0.25, 0.6, fwidth(q.y)); diffuseColor.rgb *= 1.0 - perto * 0.14 * (0.5 + 0.5 * cos(q.y * 6.2832)); vec2 b = abs(vMapUv - 0.5) * 2.0; diffuseColor.rgb = pow(diffuseColor.rgb, vec3(0.84)); diffuseColor.rgb *= 1.0 - 0.25 * pow(max(b.x, b.y), 9.0); }`); }, 'tubo');
  const ge = new THREE.PlaneGeometry(TELA_M.w, alt), tela = new THREE.Mesh(ge, mt), sup = new THREE.Group(); sup.position.set(0, (ya + yb) / 2, (za + zb) / 2 + 0.022); sup.rotation.x = -inc; sup.add(tela); tela.position.z = 0.004; g.add(sup);
  const fr = MAT.plastico('#0E0B12', 0.35), b2 = (w, h, px, py) => { const m = malha(new THREE.BoxGeometry(w, h, 0.03), fr); m.position.set(px, py, 0.006); sup.add(m); }; b2(0.7, 0.03, 0, alt / 2 + 0.012); b2(0.7, 0.03, 0, -alt / 2 - 0.012); b2(0.05, alt + 0.05, TELA_M.w / 2 + 0.022, 0); b2(0.05, alt + 0.05, -TELA_M.w / 2 - 0.022, 0);
  // o painel: alavanca e botões
  const pn = new THREE.Group(); pn.position.set(0, 0.99, 0.32); pn.rotation.x = Math.atan2(0.08, 0.3); g.add(pn); const chapa = new THREE.Mesh(new THREE.PlaneGeometry(0.69, 0.3), comGrao(new THREE.MeshStandardMaterial({ map: canvasTex(345, 150, c => { c.fillStyle = '#1B1428'; c.fillRect(0, 0, 345, 150); c.fillStyle = M.cor; c.fillRect(0, 118, 345, 32); c.fillStyle = M.neon; c.fillRect(0, 112, 345, 6); letreiro(c, 'ANDA', 82, 126, 2, '#FFF3E3'); letreiro(c, 'BOTÃO', 262, 126, 2, '#FFF3E3'); }, true), roughness: 0.5 }), { esc: 160, rel: 0.1, asp: 0.25 })); chapa.material.emissiveMap = chapa.material.map; chapa.material.emissive.setScalar(0.75); chapa.rotation.x = -Math.PI / 2; chapa.position.y = 0.004; pn.add(chapa);
  const alav = new THREE.Group(); alav.position.set(-0.18, 0, 0); pn.add(alav); const base = malha(new THREE.CylinderGeometry(0.045, 0.05, 0.016, 20), fr); base.position.set(-0.18, 0.01, 0); pn.add(base); poeEm(alav, malha(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 10), MAT.metal('#C9C4CC', 0.25)), 0, 0.05, 0); poeEm(alav, malha(bola(0.028, 18, 14), MAT.plastico(M.neon, 0.2)), 0, 0.105, 0);
  const botoes = [[0.11, 0.02], [0.2, -0.02]].map(([a, b], i) => { const aro = malha(new THREE.CylinderGeometry(0.036, 0.038, 0.012, 22), fr); aro.position.set(a, 0.008, b); pn.add(aro); const m = malha(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 22), MAT.plastico(i ? '#F5C02E' : '#FF4F9A', 0.25)); m.position.set(a, 0.02, b); pn.add(m); return m; });
  // a porta da ficha
  const porta = malha(new THREE.BoxGeometry(0.34, 0.36, 0.02), MAT.metal('#3A3640', 0.5)); porta.position.set(0, 0.42, 0.335); g.add(porta); for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.35, 0.15) })); f.position.set(s * 0.08, 0.5, 0.347); g.add(f); }
  // o banquinho
  const bq = new THREE.Group(); bq.position.set(0, 0, 1.0); g.add(bq); poeEm(bq, malha(new THREE.CylinderGeometry(0.19, 0.18, 0.07, 26), MAT.plastico(M.cor, 0.3)), 0, 0.6, 0); poeEm(bq, malha(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 12), MAT.metal('#C9C4CC', 0.25)), 0, 0.29, 0); poeEm(bq, malha(new THREE.CylinderGeometry(0.17, 0.19, 0.03, 26), MAT.metal('#8C8892', 0.35)), 0, 0.015, 0);
  // as mãos do macaco (só aparecem jogando): a esquerda na alavanca, a direita no botão
  // (a luz da tela bate na mão: um brilho próprio, na cor da máquina)
  const MAO_F = MAT.mao.clone(), BRACO_F = MAT.peloEsc.clone(); MAO_F.color.set('#4A2C1E'); MAO_F.emissive = new THREE.Color(M.neon).lerp(new THREE.Color('#8A5638'), 0.75).multiplyScalar(0.13); BRACO_F.emissive = new THREE.Color(M.neon).lerp(new THREE.Color('#7A4A2C'), 0.7).multiplyScalar(0.16);
  const maos = new THREE.Group(); pn.add(maos); maos.visible = false; const pata = (px, pz, s) => { const h = new THREE.Group(); h.position.set(px, 0.1, pz); const p = malha(bola(0.036, 16, 12), MAO_F, false); p.scale.set(0.95, 0.62, 1.15); h.add(p); for (let i = 0; i < 4; i++) { const d = malha(new THREE.CapsuleGeometry(0.0085, 0.032, 4, 8), MAO_F, false); d.position.set((i - 1.5) * 0.017, -0.008, -0.045); d.rotation.x = -0.95; h.add(d); } const a = malha(new THREE.CapsuleGeometry(0.03, 0.3, 6, 12), BRACO_F, false); a.position.set(s * 0.06, 0.02, 0.2); a.rotation.set(1.5, 0, s * 0.35); h.add(a); maos.add(h); return h; };
  const mE = pata(-0.18, 0.02, -1), mD = pata(0.11, 0.045, 1);
  cena.add(g); g.updateMatrixWorld(true);
  const C = tela.getWorldPosition(V3(0, 0, 0)), N = V3(0, 0, 1).applyQuaternion(tela.getWorldQuaternion(new THREE.Quaternion()));
  FIS.poeCaixa(x - 0.42, 0, z - 0.4, x + 0.42, y + 1.86, z + 0.47, { tipo: 'fliper', escala: false }); const cb = FIS.poeCil(x, z + 1.0, 0.18, y + 0.64, { tipo: 'banco' }); cb.topo = y + 0.64; cb.topoR = 0.22;
  return { M, x, z, g, cv, cx: cv.getContext('2d'), tx, C, N, alt, alav, botoes, maos, mE, mD, estado: 'titulo', t: 0, jogo: null, ult: -9 };
}
function montaFliperama() {
  const F = FLIPER, { x0, x1, z0, z1, y, alto } = F, g = F.g = new THREE.Group(), topo = y + alto, mp = new Monta(), tt = new Monta(); cena.add(g);
  const ROXO = C3('#4A2E58'), CREME = C3('#E4DACB'), caixa = (a, b, c, d, e, f, cor, fis) => { mp.caixa(a, b, c, d, e, f, cor, 2, { base: true }); if (fis) FIS.poeCaixa(a, b, c, d, e, f, fis); };
  caixa(x0, 0, z0, x1, topo, z0 + 0.16, ROXO, { tipo: 'predio', escala: false }); caixa(x0, 0, z0 + 0.16, x0 + 0.16, topo, z1 - 1.2, ROXO, { tipo: 'predio' }); caixa(x1 - 0.16, 0, z0 + 0.16, x1, topo, z1 - 1.2, ROXO, { tipo: 'predio' });
  for (const a of [x0, x1 - 0.3]) caixa(a, 0, z1 - 0.34, a + 0.3, topo, z1 - 0.04, CREME, { tipo: 'predio' });
  caixa(x0 - 0.25, topo, z0, x1 + 0.25, topo + 0.24, z1 + 0.35, CREME, { tipo: 'predio' }); caixa(x0 - 0.25, topo + 0.24, z1 + 0.05, x1 + 0.25, topo + 1.2, z1 + 0.35, C3('#2A1A36'), { tipo: 'predio' });
  const casca = new THREE.Mesh(mp.geo(), cid.M.branco); casca.castShadow = casca.receiveShadow = true; g.add(casca);
  // o piso xadrez, encerado, com a luz das máquinas já pintada
  const px = (x1 - x0) / 0.6, pz = (z1 - z0) / 0.6, xad = canvasTex(1200, 580, c => { for (let i = 0; i < px; i++) for (let j = 0; j < pz; j++) { c.fillStyle = (i + j) % 2 ? '#2A1F33' : '#C9BFC8'; c.fillRect(i * 60, j * 60, 60, 60); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(i * 60, j * 60, 60, 1.5); c.fillRect(i * 60, j * 60, 1.5, 60); } }, true);
  const luz = canvasTex(300, 145, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 300, 145); MAQUINAS.forEach((M, i) => { const a = 300 * (i + 0.5) / 4, q = c.createRadialGradient(a, 30, 4, a, 42, 62); q.addColorStop(0, M.neon); q.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.55; c.fillStyle = q; c.fillRect(0, 0, 300, 145); }); }, true);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), comGrao(new THREE.MeshStandardMaterial({ map: xad, emissiveMap: luz, emissive: new THREE.Color(0.5, 0.5, 0.5), roughness: 0.2 }), { esc: 40, rel: 0.02, asp: 0.16 })); piso.rotation.x = -Math.PI / 2; piso.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); piso.receiveShadow = true; g.add(piso); FIS.poeCaixa(x0, 0, z0, x1, y, z1, { tipo: 'piso', escala: false }); F.luz = piso.material;
  // a parede atrás das máquinas, com a luz de cada uma, e as laterais
  const brilho = (w, h, cores) => aceso(canvasTex(w, h, c => { const d = c.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#5A3470'); d.addColorStop(1, '#2C1A3C'); c.fillStyle = d; c.fillRect(0, 0, w, h); cores.forEach(([a, b, r, cor]) => { const q = c.createRadialGradient(a, b, 2, a, b, r); q.addColorStop(0, cor); q.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = 0.55; c.fillStyle = q; c.fillRect(0, 0, w, h); }); c.globalAlpha = 0.1; c.fillStyle = '#FFF3E3'; for (let i = 0; i < w; i += 26) c.fillRect(i, 0, 2, h); }, true), 0.95);
  const LI = x1 - x0 - 0.34, fundo = new THREE.Mesh(new THREE.PlaneGeometry(LI, alto), brilho(600, 180, MAQUINAS.map((M, i) => [(1.73 + i * 2.55) / LI * 600, 105, 78, M.neon]))); fundo.position.set((x0 + x1) / 2, y + alto / 2, z0 + 0.168); g.add(fundo);
  for (const s of [-1, 1]) { const PL = z1 - z0 - 1.37, l = new THREE.Mesh(new THREE.PlaneGeometry(PL, alto), brilho(250, 180, [[s < 0 ? 225 : 25, 90, 130, s < 0 ? MAQUINAS[0].neon : MAQUINAS[3].neon]])); l.position.set(s < 0 ? x0 + 0.166 : x1 - 0.166, y + alto / 2, z0 + 0.165 + PL / 2); l.rotation.y = -s * Math.PI / 2; g.add(l); }
  // a parede do fundo: a pintura do macaco gigante de óculos de tela
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 0.34, 1.5), comGrao(new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(1400, 180, c => { c.fillStyle = '#FF4F9A'; c.fillRect(0, 0, 1400, 180); for (let i = 0; i < 40; i++) { c.fillStyle = ['#F5C02E', '#4A8BFF', '#FF7A3C', '#B58CFF'][i % 4]; c.beginPath(); const a = i * 71 % 1400, b = i * 47 % 180; if (i % 2) c.arc(a, b, 9 + i % 5 * 4, 0, TAU); else c.rect(a, b, 30, 9); c.fill(); } letreiro(c, 'JOGOU, GANHOU. PERDEU, É HUMANO.', 700, 66, 6.5, '#1B1428'); letreiro(c, 'JOGOU, GANHOU. PERDEU, É HUMANO.', 695, 61, 6.5, '#FFF3E3'); }, true) }), { esc: 30, rel: 0.2, asp: 0.2 })); mural.position.set((x0 + x1) / 2, y + 2.7, z0 + 0.175); g.add(mural);
  // o luminoso da frente e os tubos de neon no teto
  const placa = canvasTex(1480, 128, c => { c.fillStyle = '#2A1A36'; c.fillRect(0, 0, 1480, 128); for (let i = 0; i < 62; i++) { c.fillStyle = i % 2 ? '#F5C02E' : '#FFF3E3'; for (const b of [5, 115]) { c.beginPath(); c.arc(12 + i * 23.9, b + 4, 4.5, 0, TAU); c.fill(); } } letreiro(c, 'FLIPERAMA', 560, 30, 10, '#8A1E58'); letreiro(c, 'FLIPERAMA', 553, 24, 10, '#FF4F9A'); letreiro(c, 'DO CALÇADÃO', 1140, 48, 5, '#F5C02E'); figura(c, MACAQUINHO, 90, 16, 8); }, true);
  const lum = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 0.4, 0.94), aceso(placa, 1.25)); lum.position.set((x0 + x1) / 2, topo + 0.72, z1 + 0.36); g.add(lum);
  const tubo = (pts, cor) => g.add(friso(pts.map(p => V3(...p)), 0.025, new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(2.1) })));
  tubo([[x0 + 0.3, topo - 0.06, z1 - 0.5], [x0 + 0.3, topo - 0.06, z0 + 0.3], [x1 - 0.3, topo - 0.06, z0 + 0.3], [x1 - 0.3, topo - 0.06, z1 - 0.5]], '#FF4F9A'); tubo([[x0 + 1.4, topo - 0.06, z1 - 0.9], [x1 - 1.4, topo - 0.06, z1 - 0.9]], '#4A8BFF'); tubo([[x0 + 0.02, 0.5, z1 - 0.02], [x0 + 0.02, topo, z1 - 0.02]], '#F5C02E'); tubo([[x1 - 0.02, 0.5, z1 - 0.02], [x1 - 0.02, topo, z1 - 0.02]], '#F5C02E');
  // a máquina de ficha, encostada na lateral, e o cartaz do que tá valendo
  { const f = new THREE.Group(); f.position.set(x1 - 0.5, y, z1 - 2.2); f.rotation.y = -Math.PI / 2; poeEm(f, malha(new THREE.BoxGeometry(0.7, 1.5, 0.5), MAT.plastico('#F5C02E', 0.35)), 0, 0.75, 0); const t = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), aceso(canvasTex(240, 200, c => { c.fillStyle = '#1B1428'; c.fillRect(0, 0, 240, 200); letreiro(c, 'FICHA', 120, 20, 6, '#F5C02E'); letreiro(c, 'GRÁTIS', 120, 84, 5, '#FF4F9A'); letreiro(c, 'PRA MACACO', 120, 146, 3, '#FFF3E3'); }, true), 1.1)); t.position.set(0, 1.12, 0.256); f.add(t); poeEm(f, malha(new THREE.BoxGeometry(0.24, 0.1, 0.1), MAT.metal('#C9C4CC', 0.3)), 0, 0.5, 0.26); g.add(f); FIS.poeCaixa(x1 - 0.76, 0, z1 - 2.56, x1 - 0.2, y + 1.5, z1 - 1.84, { tipo: 'fliper', escala: false }); }
  FIS.poeAnc((x0 + x1) / 2, topo + 1.2, z1 + 0.2, 'quina');
  MAQUINAS.forEach((M, i) => F.maq.push(fazMaquina(M, x0 + 1.9 + i * 2.55, z0 + 0.62)));
}
// ---- jogar ----
const recFlip = id => { const a = guardadoCache().fliper; return (a && a[id]) || { rec: 0, dia: '' }; };
function maquinaPerto() {
  const P = S.p; if (S.carro || P.preso > 0 || P.estado === 'cipo' || P.estado === 'escala' || P.p.x < FLIPER.x0 - 1 || P.p.x > FLIPER.x1 + 1 || P.p.z < FLIPER.z0 || P.p.z > FLIPER.z1 + 1) return null;
  let m = null, bd = 1.35; for (const q of FLIPER.maq) { const d = Math.hypot(P.p.x - q.x, P.p.z - (q.z + 0.95)); if (d < bd) { bd = d; m = q; } } return m;
}
const somMaq = (f, d = 0.06, tipo = 'square', depois = 0) => { if (Som.ok()) Som.osc(tipo, f, Som.ac.currentTime + depois, d, tipo === 'square' ? 0.07 : 0.12); };
function entraMaquina(q) {
  if (S.missao) { toast('Termina a missão primeiro.'); return; } if (S.alerta >= 1 && guardas.length) { toast('A guarda tá na tua cola. Despista ela primeiro.'); return; }
  const P = S.p; S.maq = q; q.estado = 'titulo'; q.t = 0; q.jogo = null; FLIPER.volta = { yaw: P.yaw, pitch: P.pitch }; FLIPER.de = camera.position.clone(); FLIPER.deQ = camera.quaternion.clone(); FLIPER.k = 0;
  P.p.set(q.x, FLIPER.y + 0.65, q.z + 1.0); P.v.set(0, 0, 0); P.rumo = Math.PI; P.chao = true; P.estado = 'chao'; IN.pula = false; IN.cipo = false; FLIPER.ant = { x: 0, y: 0, b: true };
  $('#app').classList.add('maquina'); $('#t-pula span').textContent = 'botão'; somMaq(988, 0.08); somMaq(1318, 0.3, 'square', 0.08); vibra(20);
  let viu = true; try { viu = !!localStorage.getItem('maoleve-fliper'); } catch (e) { /* sem armazenamento */ }
  if (!viu) { toast(toqueOn ? 'O <b>direcional</b> anda e o <b>botão</b> joga.' : '<b>WASD</b> ou setas andam, <b>espaço</b> ou clique é o botão. <b>E</b> sai.', 4); try { localStorage.setItem('maoleve-fliper', '1'); } catch (e) { /* ok */ } }
}
function saiMaquina() {
  const q = S && S.maq; if (!q) return; if (q.jogo && q.estado === 'jogo') fimMaquina(q, true); const P = S.p; S.maq = null; q.estado = 'titulo'; q.jogo = null; q.maos.visible = false; q.alav.rotation.set(0, 0, 0);
  P.p.set(q.x, FLIPER.y + 0.02, q.z + 1.75); P.v.set(0, 0, 0); P.yaw = FLIPER.volta.yaw; P.pitch = FLIPER.volta.pitch; P.olhoY = P.p.y + OLHO; IN.pula = false; IN.cipo = false; camAlvo.copy(P.p); FLIPER.saiu = performance.now(); $('#app').classList.remove('maquina'); rotuloPulo(false);
}
function fimMaquina(q, quieto) {
  const g = q.jogo, id = q.M.id, G2 = guardado(), a = G2.fliper = G2.fliper || {}, r = a[id] = a[id] || { rec: 0, dia: '' }, hoje = chaveDia(S.dia); q.novoRec = g.pts > r.rec && g.pts > 0; if (q.novoRec) r.rec = g.pts;
  if (g.pts >= q.M.meta && r.dia !== hoje) { r.dia = hoje; S.total += 40; toast(`<b>Meta batida!</b> ${reais(40)} no esconderijo.`, 3); Som.festa(); }
  guarda(G2); if (!quieto) { somMaq(330, 0.16); somMaq(262, 0.16, 'square', 0.16); somMaq(196, 0.4, 'square', 0.32); }
}
function passoMaquina(dt) {
  const q = S.maq, A = FLIPER.ant, tx = (TECLAS.has('ArrowRight') ? 1 : 0) - (TECLAS.has('ArrowLeft') ? 1 : 0), ty = (TECLAS.has('ArrowDown') ? 1 : 0) - (TECLAS.has('ArrowUp') ? 1 : 0), fx = tx || IN.fx, fy = ty || -IN.fz;
  // a alavanca é de fliperama: oito direções, e a mais forte manda quando o jogo só quer uma
  const x = Math.abs(fx) > 0.35 ? Math.sign(fx) : 0, y = Math.abs(fy) > 0.35 ? Math.sign(fy) : 0, seg = IN.pulaSeg || IN.cipo || TECLAS.has('Space'), b = (IN.pula || (seg && !A.b)); IN.pula = false;
  const soX = Math.abs(fx) >= Math.abs(fy), E = { x, y, px: x && x !== A.x && (soX || !y) ? x : 0, py: y && y !== A.y && (!soX || !x) ? y : 0, b, seg }; A.x = x; A.y = y; A.b = seg; q.t += dt; q.E = E; if (b) q.ap = 0.12; q.ap = Math.max(0, (q.ap || 0) - dt);
  if (q.estado === 'titulo') { if (b && q.t > 0.45) { q.estado = 'jogo'; q.t = 0; q.jogo = q.M.novo(somMaq); somMaq(660, 0.08); somMaq(880, 0.12, 'square', 0.08); } }
  else if (q.estado === 'jogo') { q.jogo.passo(dt, E); if (q.jogo.fim) { q.estado = 'fim'; q.t = 0; fimMaquina(q); } }
  else if (b && q.t > 0.9) { q.estado = 'jogo'; q.t = 0; q.jogo = q.M.novo(somMaq); somMaq(660, 0.08); }
}
function pintaMaquina(q, t) {
  const r = recFlip(q.M.id); if (q.estado === 'titulo') pintaTitulo(q.cx, q.M, t, r.rec, r.dia === chaveDia(S.dia)); else { q.jogo.pinta(q.cx, t); if (q.estado === 'fim') pintaFim(q.cx, q.jogo, t, q.novoRec); } q.tx.needsUpdate = true;
}
function desenhaFliperama(t, dt) {
  const F = FLIPER; if (!F.g) return; const d = Math.hypot(camera.position.x - 25, camera.position.z + 150), on = d < 330; F.g.visible = on; for (const q of F.maq) q.g.visible = d < 150;
  if (d < 45) F.maq.forEach((q, i) => { if (q === S.maq ? true : t - q.ult > 0.22 || t < q.ult) { if (q !== S.maq && (quadroN + i) % 4) return; q.ult = t; pintaMaquina(q, t); } }); else if (d < 150) for (const q of F.maq) if (q.ult < 0) { q.ult = t; pintaMaquina(q, t); }
  const q = S.maq; if (!q || !q.E) return; const E = q.E, k = 1 - Math.exp(-dt * 22); q.alav.rotation.z += (-E.x * 0.34 - q.alav.rotation.z) * k; q.alav.rotation.x += (E.y * 0.34 - q.alav.rotation.x) * k;
  q.maos.visible = F.k > 0.55; q.mE.position.set(-0.18 - Math.sin(q.alav.rotation.z) * 0.1, 0.115, 0.02 + Math.sin(q.alav.rotation.x) * 0.1); const ap = q.ap > 0 ? 1 : 0; q.botoes[0].position.y = 0.02 - ap * 0.008; q.mD.position.y += ((ap ? 0.052 : 0.07) - q.mD.position.y) * Math.min(1, dt * 40);
}
// a câmera entra nos olhos do macaco: a tela ocupa quase a altura toda, com um pedaço do painel embaixo
const cmP = V3(0, 0, 0), cmQ = new THREE.Quaternion(), cmM = new THREE.Matrix4(), cmA = V3(0, 0, 0);
function cameraMaquina(dt) {
  const q = S.maq, asp = VW() / VH(), fov = 46, F = FLIPER; F.k = Math.min(1, F.k + dt / (reduz ? 0.01 : 0.55)); const k = F.k * F.k * (3 - 2 * F.k), tg = Math.tan(fov * Math.PI / 360);
  const dist = Math.max(q.alt / 2 / 0.71 / tg, (TELA_M.w / 2 + 0.03) / 0.96 / (tg * asp)); cmA.copy(q.C); cmA.y -= q.alt * 0.145; cmP.copy(cmA).addScaledVector(q.N, dist); cmM.lookAt(cmP, cmA, EIXO_Y); cmQ.setFromRotationMatrix(cmM);
  camera.position.lerpVectors(F.de, cmP, k); camera.quaternion.slerpQuaternions(F.deQ, cmQ, k); camera.fov = lerp(camera.fov, fov, k); camera.aspect = asp; camera.near = 0.05; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
