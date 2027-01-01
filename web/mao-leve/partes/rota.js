// ---------- a rota até a missão ----------
// Clicou numa missão no mapa grande (na lista ou no ! do bando): o GPS das missões de carro passa a valer pra ela também.
// O caminho rosa aparece no mapa grande, no mapinha e em setas no chão, e a etiqueta de quem dá a missão fica sempre à vista.
const fazendo = () => !!(S && S.missao);
function caminhoAte(q) {
  const P = S.p.p, reto = Math.hypot(q.x - P.x, q.z - P.z), ini = [P.x, P.z], fim = [q.x, q.z];
  const A = pontoRua(P.x, P.z), B = pontoRua(q.x, q.z);
  // tá do lado (ou a rua fica mais longe que a pessoa): vai reto
  if (reto < 45 || Math.hypot(A.x - P.x, A.z - P.z) + Math.hypot(B.x - q.x, B.z - q.z) > reto) return [ini, fim];
  return [ini, ...rota(P.x, P.z, q.x, q.z), fim];
}
const tamanhoRota = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
function refazRota() { const r = S.rota; r.pts = caminhoAte(r.q); r.m = tamanhoRota(r.pts); r.t = S.tempoReal; }
// liga (ou desliga, se clicar de novo na mesma)
const FLIP_R = { id: 'fliperama', titulo: 'Fliperama', quem: 'Calçadão', q: V3(25, CAL, -145.4) };   // não é missão, mas tem rota
function marcaRota(id) {
  const d = id === 'fliperama' ? FLIP_R : MIS[id]; if (!d) return;
  if (S.rota && S.rota.d === d) S.rota = null;
  else { S.rota = { d, q: d.q || bandoM.find(b => b.nome === d.quem), pts: [], m: 0, t: 0, avisou: false }; refazRota(); Som.argola(2); }
  pintaRota();
}
// a missão que o ! de alguém representa: a primeira que falta
function missaoDe(nome) { const ms = MISSOES.filter(m => m.quem === nome), f = guardadoCache().feitas || {}; return ms.find(m => (m.id === 'pedido' ? !S.pedidoFeito : !f[m.id])) || ms[0]; }
function pintaRota() {
  if (modo !== 'mapa') return;
  const r = S.rota, L = r && (r.d.q ? { nome: 'quatro máquinas, ficha grátis' } : LUGARES[QUEM[r.d.quem].lugar]);
  $('#mp-rota-t').innerHTML = r ? `<b>${r.d.titulo}</b><small>${S.missao ? 'Aparece quando acabar a missão de agora' : `${Math.round(r.m)} m · ${r.d.quem}, ${L.nome}`}</small>` : '<small>Clica numa missão, ou num ! do mapa, pra traçar a rota até ela.</small>';
  $('#mp-rota').classList.toggle('on', !!r); $('#b-rota-vai').hidden = $('#b-rota-tira').hidden = !r;
  for (const b of document.querySelectorAll('#mp-lista button')) b.setAttribute('aria-pressed', String(!!r && b.dataset.m === r.d.id));
  desenhaMapaGrande();
}
function riscaRota(x, pts, px, pz, larg) {
  x.lineJoin = x.lineCap = 'round';
  for (const [cor, w] of [['#1B1416', 6], ['#FF4F9A', 3.4]]) { x.strokeStyle = cor; x.lineWidth = w * larg; x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](px(a), pz(b))); x.stroke(); }
}
// as setas no chão: as próximas vinte, andando pra frente
let SETAS = null;
const mxS = new THREE.Matrix4(), qS = new THREE.Quaternion(), eS = new THREE.Euler(), pS = V3(0, 0, 0), sS = V3(1, 1, 1);
function fazSetas() {
  const f = new THREE.Shape([[0, 0.75], [0.85, -0.1], [0.85, -0.6], [0, 0.22], [-0.85, -0.6], [-0.85, -0.1]].map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ShapeGeometry(f); g.rotateX(Math.PI / 2);   // deitada, com a ponta pro +z
  SETAS = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.05, 0.36), transparent: true, opacity: 0.95, fog: false, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 20);
  SETAS.frustumCulled = false; SETAS.visible = false; cena.add(SETAS);
}
function desenhaRota(t) {
  const r = S.rota, on = !!r && !fazendo() && !S.demo;
  if (!SETAS) { if (!on) return; fazSetas(); }
  SETAS.visible = on; if (!on) return;
  const passo = 5; let falta = 3 + (t * 2.4) % passo, n = 0;
  for (let i = 1; i < r.pts.length && n < 20; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) continue;
    eS.set(0, Math.atan2(dx, dz), 0); qS.setFromEuler(eS);
    for (; falta < L && n < 20; falta += passo) {
      const x = ax + dx * falta / L, z = az + dz * falta / L, k = Math.min(1, (20 - n) / 6); if (naAgua(x, z)) continue;
      pS.set(x, baseChao(x, z) + 0.05, z); sS.setScalar(k); mxS.compose(pS, qS, sS); SETAS.setMatrixAt(n++, mxS);
    }
    falta -= L;
  }
  SETAS.count = n; SETAS.instanceMatrix.needsUpdate = true;
}
// a cada quadro do jogo: refaz o caminho, conta a distância e percebe a chegada
function passoRota() {
  const r = S.rota; $('#missao').hidden = !S.missao && !r;
  if (!r || S.missao) return;
  if (S.tempoReal - r.t > 0.5 || S.tempoReal < r.t) refazRota();
  const P = S.p.p, perto = Math.hypot(r.q.x - P.x, r.q.z - P.z), nome = r.d.quem;
  if (!S.carro && perto < 4 && Math.abs(r.q.y - P.y) < 3) { S.rota = null; S.chegou = r.d.id; $('#missao').hidden = true; Som.argola(5); toast(r.d.q ? '<b>Chegou no fliperama.</b> Encosta num banquinho e escolhe a máquina.' : `<b>Chegou.</b> Fala com ${nome}: ${r.d.titulo}.`, 3); return; }
  if (S.carro && perto < 20 && !r.avisou) { r.avisou = true; toast(r.d.q ? '<b>É aqui.</b> Desce do carro e entra no fliperama.' : `<b>É aqui.</b> Desce do carro e fala com ${nome}.`, 3); }
}
