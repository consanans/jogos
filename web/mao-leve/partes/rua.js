// ---------- o que o macaco apronta na rua: empurrar gente e roubar carro ----------
// Os dois saem pelo mesmo botão (E no teclado, o amarelo no celular): o acaoAgora escolhe pelo que tá mais perto.

// ===== o empurrão =====
// empurrou: a pessoa cambaleia pra trás, cai sentada, levanta brava, aponta e vai embora. Quem tava escondendo a tralha
// larga a mão. Bateu em outra pessoa no caminho, as duas caem. Criança o macaco não empurra.
const EMP = { alc: 1.9, cambaleia: 0.45, chao: 1.7, levanta: 0.7 };
const FALA_EMPURRAO = ['Ei! Sem empurrar!', 'Que macaco folgado!', 'Ai, minhas costas!', 'Um macaco me empurrou. Ninguém vai acreditar.', 'Que falta de educação!', 'Chama a guarda!', 'Eu tava quieto aqui!', 'Olha o tamanho e olha a força!'];
const noChao = v => v.estado === 'empurrado' || v.estado === 'caido' || v.estado === 'levanta';
function quemEmpurro() {
  const P = S.p; if (S.carro || P.preso > 0 || P.estado === 'cipo' || P.estado === 'escala' || P.empurra > 0) return null;
  let m = null, md = 1e9;
  for (const v of povo) {
    if (!v.ativo || v.T.crianca || noChao(v)) continue;
    const dx = v.x - P.p.x, dz = v.z - P.p.z, d = Math.hypot(dx, dz); if (d > EMP.alc || Math.abs(v.y - P.p.y) > 0.9) continue;
    const nota = d - 0.5 * (dx * Math.sin(P.rumo) + dz * Math.cos(P.rumo)) / (d || 1);   // quem tá na frente ganha de quem tá do lado
    if (nota < md) { md = nota; m = v; }
  }
  return m;
}
function empurra(v) {
  const P = S.p; if (!v || !v.ativo || noChao(v)) return;
  let dx = v.x - P.p.x, dz = v.z - P.p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  P.empurra = 0.42; P.rumo = Math.atan2(dx, dz); P.v.x = dx * 3; P.v.z = dz * 3;
  derruba(v, dx, dz, 5.2 + Math.hypot(P.v.x, P.v.z) * 0.3);
  S.fatos.empurroes++; treme = Math.max(treme, 0.12); vibra(18);
  S.alerta = Math.min(5, S.alerta + 0.6);
}
// a pessoa sai voando baixo na direção (dx, dz); fala = o que ela reclama (padrão: uma da lista)
function derruba(v, dx, dz, forca, diz) {
  if (noChao(v)) return;
  v.estado = 'empurrado'; v.tEst = EMP.cambaleia; v.evx = dx * forca; v.evz = dz * forca; v.rumo = Math.atan2(-dx, -dz); v.tDesv = 0;
  v.esperto = 0; v.falaE = diz === undefined ? FALA_EMPURRAO[(Math.random() * FALA_EMPURRAO.length) | 0] : diz;
  Som.empurrao();
}
// um passo de quem foi empurrado; devolve true enquanto ela não volta a andar
function passoTombado(v, dt) {
  if (!noChao(v)) return false;
  const f = Math.hypot(v.evx, v.evz);
  if (f > 0.05) {
    const x0 = v.x, z0 = v.z, freio = v.estado === 'empurrado' ? 5 : 14, k = Math.max(0, f - freio * dt) / f;
    andaQ.p.set(v.x + v.evx * dt, v.y, v.z + v.evz * dt); v.evx *= k; v.evz *= k;
    let bateu = false; for (const c of colide(andaQ, 0.27, 1.5, true)) { const n = v.evx * c.nx + v.evz * c.nz; if (n < 0) { v.evx -= c.nx * n; v.evz -= c.nz * n; bateu = bateu || n < -1.5; } }
    if (naAgua(andaQ.p.x, andaQ.p.z)) { andaQ.p.x = x0; andaQ.p.z = z0; v.evx = v.evz = 0; }
    v.x = andaQ.p.x; v.z = andaQ.p.z; if (bateu && v.estado === 'empurrado') v.tEst = Math.min(v.tEst, 0.08);
    // dominó: bateu com força em outra pessoa, ela vai junto
    if (f > 2.4) for (const o of povo) if (o !== v && o.ativo && !o.T.crianca && !noChao(o)) { const ax = o.x - v.x, az = o.z - v.z, d = Math.hypot(ax, az); if (d < 0.75 && ax * v.evx + az * v.evz > 0) { derruba(o, ax / (d || 1), az / (d || 1), f * 0.75, 'Ô, cuidado aí!'); if (S.fatos.domino !== undefined) S.fatos.domino++; } }
  }
  if (v.tEst > 0) return true;
  if (v.estado === 'empurrado') {
    v.estado = 'caido'; v.tEst = EMP.chao + Math.random() * 0.5; Som.tombo();
    est.solta(v.x, v.y + 0.08, v.z, 10, { cor: ['#B89A80', '#D8C4B0', '#8A7060'], espalha: 2, sobe: 0.4, vida: 0.7, tam: 0.07, g: 5 }, S.tempoReal);
    if (v.falaE) { fala(v.g, v.falaE, '', 2.6, 1.35); Som.fala(v.voz, 4, true); }
  } else if (v.estado === 'caido') { v.estado = 'levanta'; v.tEst = EMP.levanta; }
  else { v.estado = 'bravo'; v.tEst = 1; return false; }
  return true;
}
// o corpo de quem cambaleia (q de 0 a 1), cai sentado e levanta. s.q é o quanto já desceu
function poseTombado(g, v, t) {
  const U = g.userData, k = U.k, q = v.estado === 'empurrado' ? sstep(0, 1, 1 - v.tEst / EMP.cambaleia) * 0.35 : v.estado === 'caido' ? 1 : clamp(v.tEst / EMP.levanta, 0, 1);
  const dtq = clamp(t - (v.qt || t), 0, 0.1); v.qt = t; v.qd = v.qd === undefined ? 0 : v.qd + clamp(q - v.qd, -5 * dtq, 7 * dtq); const d = v.qd, bate = v.estado === 'empurrado' ? Math.sin(t * 26) : 0;
  // sentado no chão: o quadril desce até a altura da coxa, perna esticada pra frente, o tronco um pouco pra trás, a mão no chão
  g.position.y = v.y - 0.8 * k * d;
  U.pernas.forEach((p, i) => { const s = i ? -1 : 1; p.p.rotation.set(-1.42 * d + bate * s * 0.3, 0, -s * 0.12 * d); p.c.rotation.x = 0.22 * d + Math.abs(bate) * 0.4; if (p.pe) p.pe.rotation.x = -0.1; });
  U.tronco.rotation.set(-0.2 * d, 0, 0); U.cabeca.rotation.set(0.12 * d, 0, 0); U.cabeca.position.z = -0.3 * k * d; U.cabeca.position.y = (1.58 - 0.03 * d) * k;
  U.bracos.forEach((b, i) => { const s = i ? 1 : -1; b.a.position.z = -0.1 * k * d; b.a.rotation.set(v.estado === 'empurrado' ? -1.6 + bate * s * 0.7 : 0.55 * d, 0, s * (v.estado === 'empurrado' ? 0.9 : 0.22)); b.b.rotation.set(v.estado === 'empurrado' ? -0.4 : -0.05, 0, 0); });
  U.boca.scale.set(1, 2.4, 1);
}
function endireita(g) { const U = g.userData; U.cabeca.position.z = 0; U.cabeca.position.y = 1.58 * U.k; U.tronco.rotation.set(0, 0, 0); U.bracos.forEach(b => { b.a.position.z = 0; }); U.pernas.forEach(p => { p.p.rotation.z = 0; }); }

// ===== o carro =====
// c.mao: 'macaco' (ele tá dirigindo) ou 'solto' (largado na rua, de freio de mão ou ainda rolando). Sem c.mao, é do
// trânsito, no trilho da rua dele. Largado e longe da vista, o dono busca e ele volta pro trânsito.
const SOLTOS = [];
const DIRIGE = { max: [25, 27, 23], acel: 9.5, freio: 20, re: 7, entre: 2.6, pifa: 100, fumaca: 55, banco: [0.12, 0.12, 0.35], janela: [1.02, 1.12, 1.18] };
const cantosC = c => { const M = CARRO.meia[c.mod], o = []; for (const a of [-1, 1]) for (const b of [-1, 1]) o.push([c.x + c.fx * M[0] * a + c.fz * M[1] * b, c.z + c.fz * M[0] * a - c.fx * M[1] * b]); return o; };
// a distância de um ponto até a lataria (0 = em cima ou encostado)
function longeDoCarro(c, x, z) { const M = CARRO.meia[c.mod], rx = x - c.x, rz = z - c.z; return Math.hypot(Math.max(0, Math.abs(rx * c.fx + rz * c.fz) - M[0]), Math.max(0, Math.abs(rx * c.fz - rz * c.fx) - M[1])); }
function carroPerto() {
  const P = S.p; if (S.carro || P.preso > 0 || P.estado === 'cipo' || P.estado === 'escala') return null;
  let m = null, md = 1.25;
  for (const c of carros) {
    if (Math.abs(c.x - P.p.x) + Math.abs(c.z - P.p.z) > 7) continue;
    const d = longeDoCarro(c, P.p.x, P.p.z), emCima = d === 0 && P.p.y > (c.y || 0) + 0.5; if (!emCima && (P.p.y > (c.y || 0) + 1.2 || Math.abs(c.vel) > 7)) continue;
    if (c.afunda > 0 || c.travado) continue;
    if (d < md) { md = d; m = c; }
  }
  return m && { c: m, d: md };
}
function entraNoCarro(c) {
  const P = S.p, doDono = !c.mao;
  if (doDono) {
    for (const X of CARRO.cruz.values()) X.quem.delete(c);
    const dir = c.vel; c.y = 0; c.vx = c.fx * dir; c.vz = c.fz * dir; c.dano = 0; c.rola = c.inc = 0; c.afunda = 0;
    // o motorista sai pela porta dele, sentado no asfalto
    const v = povo.find(o => !o.ativo && !o.T.crianca) || povo.filter(o => o.ativo && !o.alvo && !o.T.crianca && !noChao(o)).sort((a, b) => Math.hypot(b.x - P.p.x, b.z - P.p.z) - Math.hypot(a.x - P.p.x, a.z - P.p.z))[0];
    if (v) {
      let C = CAMINHOS[0], ci = 0, bd = 1e9; for (const q of CAMINHOS) if (Math.hypot(q.cx - c.x, q.cz - c.z) - q.raio < bd) q.pts.forEach((p, i) => { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < bd) { bd = d; C = q; ci = i; } });
      poePessoa(v, C, ci); const M = CARRO.meia[c.mod]; v.x = c.x + c.fz * (M[1] + 0.35); v.z = c.z - c.fx * (M[1] + 0.35); v.y = baseChao(v.x, v.z);
      v.temItem = v.temItem && Math.random() < 0.5; if (!v.temItem && v.g.userData.item) v.g.userData.item.visible = false;
      derruba(v, c.fz, -c.fx, 4.4, ['Meu carro!', 'O macaco levou meu carro!', 'Faltam 40 parcelas!', 'Volta aqui, eu acabei de encher o tanque!', 'Nem tem carteira, esse bicho!'][(Math.random() * 5) | 0]);
    }
    S.alerta = Math.min(5, Math.max(S.alerta + 1.4, 2.2)); S.fatos.carros++;
    if (!SOLTOS.includes(c)) SOLTOS.push(c);
    // largou muito carro por aí: o mais antigo volta pro dono
    if (SOLTOS.length > 4) { const v0 = SOLTOS.find(o => o !== c && !(S.missao && S.missao.carro === o)); if (v0) devolve(v0); }
  }
  c.mao = 'macaco'; c.tSolto = 0; S.carro = c;
  P.estado = 'volante'; P.esc = null; P.seq = 0; P.chao = true; P.tombo = 0; S.camCarro = 1; S.volante = 0;
  Som.porta(); vibra(20); rotuloPulo(true); entrouMissao(c);
  if (!S.ensinouCarro) { S.ensinouCarro = true; toast(toqueOn ? 'O <b>direcional dirige</b>, o pular é o freio de mão.' : '<b>W acelera, S freia e dá ré, A e D viram.</b> Espaço é o freio de mão.', 4); }
}
function rotuloPulo(no) { const e = $('#t-pula span'); if (e) e.textContent = no ? 'freio' : 'pular'; }
// sai pela porta (ou pelo outro lado, se ela tá na parede). Quieto: quem tira o macaco é a rede, o cipó ou o fim do dia
function saiDoCarro(quieto) {
  const c = S.carro, P = S.p; if (!c) return; S.carro = null; c.mao = 'solto'; c.tSolto = 0; rotuloPulo(false);
  const M = CARRO.meia[c.mod], vel = Math.hypot(c.vx, c.vz); P.estado = 'chao'; P.chao = true; P.fase = 0;
  let ok = false;
  for (const l of [1, -1]) {
    const d = (M[1] + R + 0.16) * l; P.p.set(c.x + c.fz * d, c.y + 0.05, c.z - c.fx * d); P.v.set(0, 0, 0);
    const x = P.p.x, z = P.p.z; colide(P, R, ALT, true);
    if (Math.hypot(P.p.x - x, P.p.z - z) < 0.12 && !naAgua(P.p.x, P.p.z) && !carros.some(o => o !== c && longeDoCarro(o, P.p.x, P.p.z) < R)) { ok = true; break; }
  }
  if (!ok) P.p.set(c.x, c.y + CARRO.perfil[c.mod][8] + 0.02, c.z);   // apertado dos dois lados: sai pelo teto
  P.p.y = Math.max(P.p.y, chaoEm(P.p.x, P.p.z, P.p.y + 0.3)); P.v.set(c.vx * 0.6, 0, c.vz * 0.6); P.olhoY = P.p.y + OLHO; P.inv = Math.max(P.inv, 0.6);
  if (!quieto) { Som.porta(); if (vel > 9) tombo(); }
}
// volta pro trânsito num pedaço livre da rua dele, longe da vista
function devolve(c, agora) {
  for (let v = 0; v < 60; v++) {
    const s = lerp(c.a + 16, c.b - 16, Math.random()), dir = v & 1 ? 1 : -1, x = c.eixo === 'h' ? s : c.k * GR, z = c.eixo === 'h' ? c.k * GR : s;
    if (!agora && Math.hypot(x - camera.position.x, z - camera.position.z) < 80) continue;
    if (c.rua.some(o => !o.mao && Math.abs(o.s - s) < 15) || c.cruz.some(q => Math.abs(q.s - s) < 12) || SOLTOS.some(o => o !== c && Math.hypot(o.x - x, o.z - z) < 16)) continue;
    Object.assign(c, { mao: undefined, s, dir, giro: 0, vel: 4, y: 0, rola: 0, inc: 0, dano: 0, afunda: 0, dtA: 0, choque: 0, travado: false, pifou: false }); poeCarro(c);
    SOLTOS.splice(SOLTOS.indexOf(c), 1); return true;
  }
  return false;
}
function devolveTodos() { rotuloPulo(false); for (const c of [...SOLTOS]) if (!devolve(c, true)) { c.mao = undefined; c.y = 0; c.vel = 0; c.giro = 0; poeCarro(c); SOLTOS.splice(SOLTOS.indexOf(c), 1); } }
const rodaQ = [0, 1, 2].map(() => ({ p: V0() }));
// a física do carro na mão do macaco (ou rolando sozinho): acelera no eixo dele, o pneu segura o lado, o freio de mão solta
function rodaCarro(c, dt, gas, volta, mao) {
  const M = CARRO.meia[c.mod], vmax = DIRIGE.max[c.mod] * (noAsfalto(c.x, c.z) ? 1 : 0.55);
  if (c.afunda > 0) { c.afunda += dt; c.y = -Math.min(3, (c.afunda - 0.01) * 1.1); c.inc = Math.min(0.5, c.afunda * 0.4); return; }
  let f = c.vx * c.fx + c.vz * c.fz, l = c.vx * c.fz - c.vz * c.fx;
  if (c.dano >= DIRIGE.pifa) gas = Math.min(0, gas) * (f > 0.5 ? 1 : 0);
  if (gas > 0) f += (f < 0 ? DIRIGE.freio : DIRIGE.acel * Math.max(0, 1 - f / vmax)) * gas * dt;
  else if (gas < 0) { if (f > 0.4) f = Math.max(0, f + DIRIGE.freio * gas * dt); else f = Math.max(-DIRIGE.re, f + 6 * gas * dt); }
  if (f > vmax) f = Math.max(vmax, f - 12 * dt);
  const arrasto2 = (c.mao === 'macaco' ? (gas ? 0.4 : 2.6) : 7) + (mao ? 13 : 0); f -= clamp(f, -arrasto2 * dt, arrasto2 * dt);
  l *= Math.exp(-dt * (mao ? 1.6 : 8));
  // o volante: menos ângulo quanto mais rápido, um pouco mais no freio de mão
  const est2 = volta * 0.62 / (1 + Math.abs(f) / 11) * (mao ? 1.7 : 1), gira = f * Math.tan(est2) / DIRIGE.entre;
  c.vx = c.fx * f + c.fz * l; c.vz = c.fz * f - c.fx * l;
  c.ang += gira * dt; c.fx = Math.sin(c.ang); c.fz = Math.cos(c.ang);
  c.x += c.vx * dt; c.z += c.vz * dt;
  c.x = clamp(c.x, -MAPA + 4, MAPA - 4); c.z = clamp(c.z, -MAPA + 4, MAPA - 4);
  // a rua, a parede e o tronco: três bolas no comprimento do carro
  const L = M[0] - M[1]; let batida = 0;
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * L, q = rodaQ[i]; q.p.set(c.x + c.fx * a, c.y, c.z + c.fz * a); const x = q.p.x, z = q.p.z;
    const cs = colide(q, M[1], 1.35, true); if (!cs.length) continue;
    const dx = q.p.x - x, dz = q.p.z - z, d = Math.hypot(dx, dz); if (d < 1e-6) continue;
    c.x += dx; c.z += dz; c.ang += clamp((dx * c.fz - dz * c.fx) * a / (L * L + 1), -0.05, 0.05); c.fx = Math.sin(c.ang); c.fz = Math.cos(c.ang);
    const nx = dx / d, nz = dz / d, vn = c.vx * nx + c.vz * nz; if (vn < 0) { batida = Math.max(batida, -vn); c.vx -= nx * vn * 1.18; c.vz -= nz * vn * 1.18; }
  }
  for (const o of carros) if (o !== c && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 9) batida = Math.max(batida, carroNoCarro(c, o));
  for (const q of bandoM) { const d = longeDoCarro(c, q.x, q.z); if (d < 0.35 && Math.abs(q.y - c.y) < 1.4) { const dx = c.x - q.x, dz = c.z - q.z, k = (0.35 - d) / (Math.hypot(dx, dz) || 1); c.x += dx * k; c.z += dz * k; c.vx *= 0.5; c.vz *= 0.5; } }
  if (batida > 2.5) {
    c.dano += Math.max(0, batida - 5) * 2.6; Som.batida(batida / 16); if (c === S.carro) bateuMissao(c, batida);
    est.solta(c.x + c.fx * M[0], c.y + 0.6, c.z + c.fz * M[0], Math.round(6 + batida), { cor: ['#F5C02E', '#FFFFFF', '#FF8A3D'], espalha: 4, vida: 0.5, tam: 0.05, g: 9 }, S.tempoReal);
    if (c === S.carro) { treme = Math.max(treme, Math.min(0.45, batida * 0.03)); vibra(30); if (c.dano >= DIRIGE.pifa && !c.pifou) { c.pifou = true; toast('<b>O carro pifou.</b> Arruma outro.', 2.6); } }
  }
  // a altura: a frente e a traseira no chão que tiver (guia, praça), e o carro inclina junto
  const h = a => FIS.chao(c.x + c.fx * a, c.z + c.fz * a, c.y + 0.1, 0.3, DEGRAU), hf = h(L), ht = h(-L), ky = 1 - Math.exp(-dt * 14);
  c.y = lerp(c.y, (hf + ht) / 2, ky); c.inc = lerp(c.inc || 0, Math.atan2(ht - hf, L * 2), ky);
  c.vel = c.vx * c.fx + c.vz * c.fz; c.rola = lerp(c.rola || 0, clamp(gira * c.vel * 0.006, -0.07, 0.07), 1 - Math.exp(-dt * 6));
  if (naAgua(c.x + c.fx * L * 0.6, c.z + c.fz * L * 0.6)) {
    c.afunda = 0.01; c.vx = c.vz = 0; c.vel = 0; Som.tchibum();
    est.solta(c.x, NIVEL_AGUA + 0.2, c.z, 60, { cor: ['#BFD6F2', '#FFFFFF', '#8FB4E8'], espalha: 6, sobe: 1.6, vida: 1.2, tam: 0.12, g: 12 }, S.tempoReal);
    if (c === S.carro) { saiDoCarro(true); tchibum(); toast('<b>Tchibum!</b> O carro foi pro fundo do Igapó.'); }
  }
}
// dois carros se encostando (cada um é um retângulo girado): c sai pelo lado mais curto. Devolve a força da batida
function carroNoCarro(c, o) {
  const A = CARRO.meia[c.mod], B = CARRO.meia[o.mod], dx = o.x - c.x, dz = o.z - c.z; let pen = 1e9, nx = 0, nz = 0;
  if (o.afunda > 0) return 0;
  for (const [ex, ez] of [[c.fx, c.fz], [c.fz, -c.fx], [o.fx, o.fz], [o.fz, -o.fx]]) {
    const ra = A[0] * Math.abs(c.fx * ex + c.fz * ez) + A[1] * Math.abs(c.fz * ex - c.fx * ez), rb = B[0] * Math.abs(o.fx * ex + o.fz * ez) + B[1] * Math.abs(o.fz * ex - o.fx * ez), d = dx * ex + dz * ez, p = ra + rb - Math.abs(d);
    if (p <= 0) return 0; if (p < pen) { pen = p; const s = d > 0 ? -1 : 1; nx = ex * s; nz = ez * s; }
  }
  const solto = o.mao === 'solto', ovx = o.mao ? o.vx : o.fx * o.vel, ovz = o.mao ? o.vz : o.fz * o.vel, vn = (c.vx - ovx) * nx + (c.vz - ovz) * nz;
  const parte = solto ? 0.5 : 1; c.x += nx * pen * parte; c.z += nz * pen * parte; if (solto) { o.x -= nx * pen * 0.5; o.z -= nz * pen * 0.5; }
  if (vn < 0) { const k = solto ? 0.6 : 1.2; c.vx -= nx * vn * k; c.vz -= nz * vn * k; if (solto) { o.vx += nx * vn * 0.6; o.vz += nz * vn * 0.6; } }
  if (!o.mao) { if (vn < -2.5) { o.choque = 2.2; Som.buzina(); } o.vel = Math.min(o.vel, 1); }
  return Math.max(0, -vn);
}
// quem tá na frente do carro que o macaco dirige pula pro lado; não deu tempo, leva o tombo do empurrão (é desenho)
function povoNoCarro(c) {
  const v2 = Math.hypot(c.vx, c.vz), M = CARRO.meia[c.mod];
  for (const v of povo) {
    if (!v.ativo) continue; const rx = v.x - c.x, rz = v.z - c.z; if (Math.abs(rx) + Math.abs(rz) > 22) continue;
    const f = (rx * c.fx + rz * c.fz) * (c.vel < 0 ? -1 : 1), l = rx * c.fz - rz * c.fx, s = l > 0 ? 1 : -1;
    if (longeDoCarro(c, v.x, v.z) < 0.27 && Math.abs(v.y - c.y) < 1.3) {
      if (v2 > 3 && !v.T.crianca && !noChao(v)) { const k = 0.55; let ax = c.vx / v2 * k + c.fz * s, az = c.vz / v2 * k - c.fx * s; const L = Math.hypot(ax, az); derruba(v, ax / L, az / L, Math.min(8, 3.5 + v2 * 0.25), ['Olha por onde anda!', 'Tem um macaco dirigindo!', 'Cadê a carteira desse bicho?'][(Math.random() * 3) | 0]); S.alerta = Math.min(5, S.alerta + 0.5); c.vx *= 0.93; c.vz *= 0.93; }
      andaQ.p.set(v.x, v.y, v.z); if (empurraDoCarro(andaQ.p, 0.28)) { colide(andaQ, 0.27, 1.5, true); v.x = andaQ.p.x; v.z = andaQ.p.z; }
    } else if (v2 > 5 && !noChao(v) && f > 0 && f < v2 * 0.9 + 3 && Math.abs(l) < M[1] + 1) {
      v.estado = 'foge'; v.tEst = 1.6; v.tDesv = 0.6; v.dvx = c.fz * s; v.dvz = -c.fx * s; v.x += v.dvx * 3.4 * PASSO; v.z += v.dvz * 3.4 * PASSO;
    }
  }
  for (const g of guardas) if (Math.abs(g.p.x - c.x) + Math.abs(g.p.z - c.z) < 5) empurraDoCarro(g.p, 0.34);
}
function passoVolante(dt) {
  const P = S.p, c = S.carro; IN.pula = false; P.bufPulo = 0; P.inv = Math.max(0, P.inv - dt);
  S.volante = lerp(S.volante || 0, -clamp(IN.fx, -1, 1), 1 - Math.exp(-dt * 9));
  rodaCarro(c, dt, clamp(IN.fz, -1, 1), S.volante, IN.pulaSeg);
  if (S.carro !== c) return;   // caiu no lago
  povoNoCarro(c);
  P.p.set(c.x, c.y + 0.35, c.z); P.v.set(c.vx, 0, c.vz); P.rumo = c.ang; P.estado = 'volante'; P.chao = true; P.voando = 0; P.ultSeco.copy(P.p);
  // o pneu cantando e a fumaça de quem apanhou
  const l = Math.abs(c.vx * c.fz - c.vz * c.fx); if (l > 3.5 || (IN.pulaSeg && Math.abs(c.vel) > 5)) { Som.pneu(); if (Math.random() < dt * 40) est.solta(c.x - c.fx * 1.4, c.y + 0.12, c.z - c.fz * 1.4, 1, { cor: ['#CFC8C2', '#B8B0AA'], espalha: 0.6, vida: 0.8, tam: 0.22, g: -0.6 }, S.tempoReal); }
}
function passoSoltos(dt) {
  for (let i = SOLTOS.length - 1; i >= 0; i--) {
    const c = SOLTOS[i];
    if (c.dano > DIRIGE.fumaca && !(c.afunda > 0) && Math.random() < dt * (c.dano >= DIRIGE.pifa ? 26 : 10)) est.solta(c.x + c.fx * 1.5, c.y + 0.95, c.z + c.fz * 1.5, 1, { cor: c.dano >= DIRIGE.pifa ? ['#3A3438', '#5A5256'] : ['#CFC8C2', '#A8A09A'], espalha: 0.5, vida: 1.5, tam: 0.28, g: -1.6 }, S.tempoReal);
    if (c.mao !== 'solto') continue;
    c.tSolto += dt;
    if (c.afunda > 0 || Math.hypot(c.vx, c.vz) > 0.03) rodaCarro(c, dt, 0, 0, false);
    const d = Math.hypot(c.x - camera.position.x, c.z - camera.position.z), some = c.afunda > 3.5 || (d > 70 && c.tSolto > 6) || (c.travado && d > 45) || (c.tSolto > 90 && d > 40);
    if (some && !(S.missao && S.missao.carro === c && !(c.afunda > 3.5)) && (c.vezD = (c.vezD || 0) + 1) % 30 === 0) devolve(c);
  }
}
// o trânsito enxerga o carro largado e o do macaco: a distância livre até ele, na faixa deste
function carroNaFrente(c, Mc) {
  let livre = 99;
  for (const o of SOLTOS) {
    if (o === c || o.afunda > 0 || Math.abs(o.x - c.x) + Math.abs(o.z - c.z) > 30) continue;
    let f0 = 99, f1 = -99, l0 = 99, l1 = -99; for (const [x, z] of cantosC(o)) { const rx = x - c.x, rz = z - c.z, f = rx * c.fx + rz * c.fz, l = rx * c.fz - rz * c.fx; f0 = Math.min(f0, f); f1 = Math.max(f1, f); l0 = Math.min(l0, l); l1 = Math.max(l1, l); }
    if (l0 < Mc[1] + 0.3 && l1 > -Mc[1] - 0.3 && f1 > Mc[0] * 0.5 && f0 < 22) livre = Math.min(livre, f0 - Mc[0]);
  }
  return livre;
}
// o macaco a pé perto de um carro (do trânsito ou largado): anda em cima, é atropelado ou contorna
function macacoNoCarro(c, dt) {
  const P = S.p, Mc = CARRO.meia[c.mod], y0 = c.y || 0; if (S.carro || c.afunda > 0) return;
  const rx = P.p.x - c.x, rz = P.p.z - c.z, f = rx * c.fx + rz * c.fz, l = rx * c.fz - rz * c.fx, T = CARRO.perfil[c.mod];
  if (Math.abs(f) >= Mc[0] + R || Math.abs(l) >= Mc[1] + R) return;
  const alt = y0 + T[clamp(Math.floor((f / Mc[0] + 1) * 8), 0, 15)];
  if (P.p.y >= alt - 0.36) { if (P.chao && P.p.y < alt + 0.1) { P.p.x += (c.mao ? c.vx : c.fx * c.vel) * dt; P.p.z += (c.mao ? c.vz : c.fz * c.vel) * dt; } }   // em cima do carro: vai junto
  else if (!c.mao && c.vel > 3 && f > 0 && P.preso <= 0 && P.inv <= 0) {
    // bateu: o macaco voa (de leve, que é desenho)
    if (P.estado === 'cipo') larga(true); const s = l > 0 ? 1 : -1;
    P.v.set(c.fx * c.vel * 0.8 + c.fz * s * 3, 6.5, c.fz * c.vel * 0.8 - c.fx * s * 3); P.estado = 'ar'; P.chao = false; P.p.y += 0.2; tombo(); P.inv = 1; S.fatos.atropelos++;
  } else if (P.preso <= 0) empurraDoCarro(P.p, R);
}
