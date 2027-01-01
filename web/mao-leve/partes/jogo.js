// ===== o jogo: o macaco em primeira pessoa, a câmera, os controles, a luz e o laço de cada quadro =====
// A física roda num passo fixo de 1/120 s. O macaco é um cilindro baixinho (26 cm de raio, 62 de altura) que
// tromba nas caixas e nos troncos da cidade (FIS, em cidade.js), sobe em qualquer parede que encostar
// empurrando, e joga o cipó no galho, no poste ou na quina de prédio que a mira pega: aí vira um pêndulo de
// verdade (a corda segura o corpo numa esfera em volta do ponto preso), e soltar no embalo é voar.
let tampado = false;   // tem prédio entre a câmera e o macaco (a silhueta rosa aparece)
const PASSO = 1 / 120, G = 22, R = 0.26, ALT = 0.62, OLHO = 0.5, CENTRO = 0.32, DEGRAU = 0.48;
const ANDA = 4.2, CORRE = 8.6, PULO = 7.4, ESCALA = 4.2, ALC_CIPO = 44, VMAX = 38, PESO_MAX = 8, DIA = 1080;

let renderer, cena, camera, ceu, pos, refl, cid, T, sol, lua, hemi;
let mac3, mac3Ficha, bracos, cipo3, petal, poei, vaga, est, cenaX;
let S = null, modo = 'carrega', acc = 0, ult = 0, quadroN = 0, pr = 1, mediaDt = 1 / 60, ultAjuste = 0, reduz = false, celular = false, toqueOn = false;
let treme = 0;
const IN = { fx: 0, fz: 0, corre: false, pula: false, pulaSeg: false, cipo: false, acao: false, olhaX: 0, olhaY: 0 };

// ---------- os ajustes, guardados no aparelho ----------
// câmera: 3 = de cima (o padrão: o macaco visto de fora, de cima e de trás), 2 = atrás (mais baixa, com mira), 1 = primeira pessoa
const AJ_PADRAO = { bt: 1, cam: 3, fov: 72, dist: matchMedia('(pointer: coarse)').matches ? 7 : 9, sens: 1, inv: false, bal: true, blur: 1, qual: 'auto' };
const PITCH = { 3: [-1.38, 0.85, -0.6], 2: [-1.0, 1.0, -0.22], 1: [-1.45, 1.45, -0.05] };   // limites do olhar e onde começa, por câmera
let AJ = { ...AJ_PADRAO };
function leAjustes() { try { AJ = { ...AJ_PADRAO, ...JSON.parse(localStorage.getItem('maoleve-ajustes2') || '{}') }; } catch (e) { AJ = { ...AJ_PADRAO }; } if (reduz && localStorage.getItem('maoleve-ajustes2') === null) AJ.blur = 0; }
function guardaAjustes() { try { localStorage.setItem('maoleve-ajustes2', JSON.stringify(AJ)); } catch (e) { /* sem armazenamento: vale só agora */ } }

// ---------- o chão, as trombadas e as paredes ----------
function chaoEm(x, z, y) {
  let h = FIS.chao(x, z, y, R * 0.7, DEGRAU);
  FIS.perto(x, z, 2.5, (o, t) => {
    if (t !== 'c') return;
    const top = o.topo !== undefined ? o.topo : o.h, rr = o.topoR || o.r + 0.18;
    if (top <= y + DEGRAU && top > h && Math.hypot(x - o.x, z - o.z) < rr) h = top;
  });
  // o capô e o teto dos carros também são chão
  if (y > 0.5) { const hc = tetoCarro(x, z, y); if (hc > h) h = hc; }
  return h;
}
// a caixa do prédio esticada por um raio: em que ponto da reta a -> a + d ela é furada (1 = não fura)
function furaCaixa(b, ax, ay, az, dx, dy, dz, r) {
  // quem já tá encostado na parede não conta a folga (senão a câmera grudava no macaco)
  const fora = Math.max(b.x0 - ax, ax - b.x1, b.y0 - ay, ay - b.y1, b.z0 - az, az - b.z1); if (fora <= 0) return 1; if (fora < r) r = fora * 0.9;
  let t0 = 0, t1 = 1;
  const eixo = (a, d, mn, mx) => { if (Math.abs(d) < 1e-9) return a > mn && a < mx; let ta = (mn - a) / d, tb = (mx - a) / d; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); return t0 <= t1; };
  return eixo(ax, dx, b.x0 - r, b.x1 + r) && eixo(ay, dy, b.y0 - r, b.y1 + r) && eixo(az, dz, b.z0 - r, b.z1 + r) ? t0 : 1;
}
const CONTATOS = [];
function colide(P, raio = R, alt = ALT, chao = true) {
  CONTATOS.length = 0;
  const p = P.p, top = p.y + alt;
  FIS.perto(p.x, p.z, raio + 0.7, (o, t) => {
    if (t === 'b') {
      if (top <= o.y0 + 0.02 || p.y >= o.y1 - 0.02) return;
      if (chao && o.y1 - p.y <= DEGRAU) return;             // degrau: quem resolve é o chão
      const qx = clamp(p.x, o.x0, o.x1), qz = clamp(p.z, o.z0, o.z1), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
      if (d2 >= raio * raio) return;
      let nx, nz, pen;
      if (d2 > 1e-10) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pen = raio - d; }
      else {
        // a cabeça bateu embaixo de uma laje (marquise, sacada): desce em vez de ir pro lado
        if (P.v && P.v.y > 0 && p.y < o.y0 && o.y0 - p.y > alt * 0.4) { p.y = o.y0 - alt - 0.01; P.v.y = 0; return; }
        const a = p.x - o.x0, b = o.x1 - p.x, c = p.z - o.z0, e = o.z1 - p.z, m = Math.min(a, b, c, e);
        if (m === a) { nx = -1; nz = 0; pen = a + raio; } else if (m === b) { nx = 1; nz = 0; pen = b + raio; } else if (m === c) { nx = 0; nz = -1; pen = c + raio; } else { nx = 0; nz = 1; pen = e + raio; }
      }
      p.x += nx * pen; p.z += nz * pen;
      if (P.v) { const vn = P.v.x * nx + P.v.z * nz; if (vn < 0) { P.v.x -= nx * vn; P.v.z -= nz * vn; } }
      CONTATOS.push({ nx, nz, o, t, topo: o.y1 });
    } else {
      const y0 = o.y0 || 0, top2 = o.topo !== undefined ? o.topo : o.h;
      if (top <= y0 || p.y >= o.h - 0.02) return;
      if (chao && o.h - p.y <= DEGRAU) return;
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), rr = o.r + raio;
      if (d >= rr) return;
      const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
      p.x = o.x + nx * rr; p.z = o.z + nz * rr;
      if (P.v) { const vn = P.v.x * nx + P.v.z * nz; if (vn < 0) { P.v.x -= nx * vn; P.v.z -= nz * vn; } }
      CONTATOS.push({ nx, nz, o, t, topo: top2 });
    }
  });
  return CONTATOS;
}

// ---------- o macaco ----------
function novoMacaco(x, y, z, yaw) {
  return {
    p: new THREE.Vector3(x, y, z), v: V0(), yaw: yaw || 0, pitch: -0.05, estado: 'chao', chao: true, chaoY: y,
    esc: null, cipo: null, cdEsc: 0, coyote: 0, bufPulo: 0, carga: [], peso: 0, inv: 0, preso: 0, tombo: 0, fase: 0,
    ultSeco: new THREE.Vector3(x, y, z), rumo: (yaw || 0) + Math.PI, pega: 0, olhoY: y + OLHO, rolar: 0, seq: 0, maxSeq: 0, voando: 0,
  };
}
function frenteDe(yaw, pitch, out) { const c = Math.cos(pitch); return (out || V0()).set(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c); }
// a direção que o polegar (ou o WASD) manda, já no mundo
function movimento() {
  const P = S.p, f = IN.fz, s = IN.fx, sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let x = -sy * f + cy * s, z = -cy * f - sy * s;
  const L = Math.hypot(x, z); if (L > 1) { x /= L; z /= L; }
  return { x, z, L: Math.min(1, L) };
}
const centro = V0(), tmp = V0(), tmp2 = V0(), tmp3 = V0();
function passoMacaco(dt) {
  const P = S.p, mv = movimento();
  P.cdEsc = Math.max(0, P.cdEsc - dt); P.inv = Math.max(0, P.inv - dt); P.pega = Math.max(0, P.pega - dt);
  P.coyote = Math.max(0, P.coyote - dt); P.bufPulo = Math.max(0, P.bufPulo - dt);
  if (S.carro) return passoVolante(dt);
  P.empurra = Math.max(0, (P.empurra || 0) - dt);
  if (IN.pula) { P.bufPulo = 0.14; IN.pula = false; }
  const wk = 1 - P.peso / PESO_MAX * 0.42;
  if (P.preso > 0) {
    // preso na rede: se debate no chão até o guarda soltar
    P.preso -= dt; P.v.x *= 0.9; P.v.z *= 0.9; P.v.y -= G * dt; P.p.addScaledVector(P.v, dt);
    const h = chaoEm(P.p.x, P.p.z, P.p.y); if (P.p.y < h) { P.p.y = h; P.v.y = 0; }
    colide(P);
    if (P.preso <= 0) soltoDaRede();
    return;
  }
  if (P.tombo > 0) P.tombo -= dt;

  // --- no cipó: um pêndulo ---
  if (P.estado === 'cipo') {
    const C = P.cipo;
    if (!IN.cipo || modo !== 'jogo') { larga(); return passoMacaco(dt); }
    centro.copy(P.p); centro.y += CENTRO;
    P.v.y -= G * dt;
    // o embalo: o polegar empurra o corpo pro lado que ele quer ir (é o "pedalar" do balanço)
    P.v.x += mv.x * 9.5 * dt; P.v.z += mv.z * 9.5 * dt;
    // segurando o pulo, ele sobe pelo cipó
    if (IN.pulaSeg) C.Lalvo = Math.max(2.2, C.Lalvo - 7 * dt);
    if (C.L > C.Lalvo) C.L = Math.max(C.Lalvo, C.L - 16 * dt);
    centro.addScaledVector(P.v, dt);
    tmp.subVectors(centro, C.A); const d = tmp.length();
    if (d > C.L) { tmp.multiplyScalar(C.L / d); centro.copy(C.A).add(tmp); tmp.normalize(); const vr = P.v.dot(tmp); if (vr > 0) P.v.addScaledVector(tmp, -vr); }
    const sp = P.v.length(); if (sp > VMAX) P.v.multiplyScalar(VMAX / sp);
    P.p.copy(centro); P.p.y -= CENTRO;
    colide(P, R, ALT, false);
    const h = chaoEm(P.p.x, P.p.z, P.p.y);
    if (P.p.y < h) { P.p.y = h; if (P.v.y < 0) P.v.y = 0; P.chao = true; } else P.chao = false;
    P.voando += dt;
    agua();
    return;
  }

  // --- escalando: grudado na parede, o polegar pra frente sobe ---
  if (P.estado === 'escala') {
    const E = P.esc, nx = E.nx, nz = E.nz, tx = -nz, tz = nx;
    const dentro = -(mv.x * nx + mv.z * nz), lado = mv.x * tx + mv.z * tz;
    const vs = ESCALA * wk * (IN.corre ? 1.5 : 1);
    if (P.bufPulo > 0) {
      // pula da parede: pra trás e pra cima (com o polegar de lado, sai de lado)
      P.bufPulo = 0; P.estado = 'ar'; P.cdEsc = 0.35; P.esc = null;
      P.v.set(nx * 5.5 + tx * lado * 3, PULO * 0.92 * wk, nz * 5.5 + tz * lado * 3);
      Som.pulo(); return;
    }
    P.v.set(tx * lado * 2.4, (Math.abs(dentro) > 0.2 ? dentro : 0) * vs, tz * lado * 2.4);
    P.p.addScaledVector(P.v, dt);
    P.p.x -= nx * 0.08; P.p.z -= nz * 0.08;            // encosta na parede pra continuar grudado
    P.fase += dt * (Math.abs(P.v.y) + Math.abs(lado) * 2) * 3.2;
    const cs = colide(P, R, ALT, false);
    const mesmo = cs.find(c => c.o === E.o) || cs[0];
    const topo = mesmo ? mesmo.topo : E.topo;
    if (P.p.y + ALT * 0.45 >= topo) {
      // chegou no topo: sobe pra cima da quina
      P.p.y = topo + 0.01;
      if (E.t === 'c') {
        P.p.x = E.o.x; P.p.z = E.o.z;
        // tem coisa em cima do poste (o refletor do estádio): o macaco se agarra e sobe nela também
        FIS.perto(P.p.x, P.p.z, 0.5, (o, k) => { if (k === 'b' && o.tipo !== 'borda' && P.p.x > o.x0 && P.p.x < o.x1 && P.p.z > o.z0 && P.p.z < o.z1 && o.y0 <= topo + 0.4 && o.y1 > P.p.y) P.p.y = o.y1 + 0.01; });
      } else { P.p.x -= nx * (R + 0.34); P.p.z -= nz * (R + 0.34); }
      P.estado = 'chao'; P.esc = null; P.v.set(0, 0, 0); P.chao = true; P.cdEsc = 0.25; Som.pega(0.4);
      return;
    }
    if (!mesmo) { P.estado = 'ar'; P.esc = null; P.cdEsc = 0.2; return; }
    E.nx = mesmo.nx; E.nz = mesmo.nz; E.o = mesmo.o; E.t = mesmo.t; E.topo = mesmo.topo;
    const h = chaoEm(P.p.x, P.p.z, P.p.y);
    if (P.p.y <= h + 0.005) { P.p.y = h; if (dentro < -0.2 || P.v.y <= 0) { P.estado = 'chao'; P.esc = null; P.cdEsc = 0.3; } }
    return;
  }

  // --- andando ou no ar ---
  const vmax = (IN.corre ? CORRE : ANDA) * wk * (P.tombo > 0 ? 0.35 : 1);
  if (P.chao) {
    const a = 36 * dt;
    P.v.x += clamp(mv.x * vmax - P.v.x, -a, a); P.v.z += clamp(mv.z * vmax - P.v.z, -a, a);
  } else {
    // no ar o polegar só ajeita: não freia o embalo que veio do cipó
    const h0 = Math.hypot(P.v.x, P.v.z);
    P.v.x += mv.x * 10 * dt; P.v.z += mv.z * 10 * dt;
    const h1 = Math.hypot(P.v.x, P.v.z), lim = Math.max(h0, vmax);
    if (h1 > lim) { P.v.x *= lim / h1; P.v.z *= lim / h1; }
    P.v.x *= 1 - 0.12 * dt; P.v.z *= 1 - 0.12 * dt;
  }
  if (P.bufPulo > 0 && (P.chao || P.coyote > 0) && P.tombo <= 0) {
    P.v.y = PULO * (1 - P.peso / 26); P.chao = false; P.coyote = 0; P.bufPulo = 0; Som.pulo();
  }
  P.v.y -= G * dt;
  if (P.v.y < -VMAX) P.v.y = -VMAX;
  const antesY = P.p.y;
  P.p.addScaledVector(P.v, dt);
  const cs = colide(P, R, ALT, true);
  // encostou numa parede empurrando: começa a subir (o macaco sobe em tudo)
  if (P.cdEsc <= 0 && mv.L > 0.3 && P.tombo <= 0) {
    for (const c of cs) {
      if (c.o.tipo === 'borda') continue;
      const empurra = -(mv.x * c.nx + mv.z * c.nz);
      if (empurra > 0.45 && c.topo > P.p.y + DEGRAU) {
        P.estado = 'escala'; P.esc = { nx: c.nx, nz: c.nz, o: c.o, t: c.t, topo: c.topo }; P.chao = false; P.v.set(0, 0, 0);
        if (S.missao) S.missao.escalou = true;
        return;
      }
    }
  }
  const h = chaoEm(P.p.x, P.p.z, Math.max(P.p.y, antesY));
  const eraChao = P.chao;
  if (P.p.y <= h + 0.001 || (eraChao && P.v.y <= 0 && P.p.y - h < 0.4)) {
    if (!eraChao && P.v.y < -21) tombo();
    if (!eraChao && P.v.y < -6) Som.pisada(0.5);
    P.p.y = h; if (P.v.y < 0) P.v.y = 0; P.chao = true; P.estado = 'chao'; P.voando = 0;
    if (P.seq) { P.seq = 0; }
  } else {
    if (eraChao) P.coyote = 0.12;
    P.chao = false; P.estado = 'ar'; P.voando += dt;
  }
  if (Math.hypot(P.v.x, P.v.z) > 0.8) P.rumo = Math.atan2(P.v.x, P.v.z);
  if (P.chao) {
    const sp = Math.hypot(P.v.x, P.v.z), f0 = P.fase;
    P.fase += dt * sp * 2.1;
    if (Math.floor(f0 / Math.PI) !== Math.floor(P.fase / Math.PI) && sp > 1) Som.pisada(sp / CORRE * 0.35);
    if (!naAgua(P.p.x, P.p.z)) P.ultSeco.copy(P.p);
  }
  agua();
}
function agua() {
  const P = S.p;
  if (P.p.y < NIVEL_AGUA - 0.12 && naAgua(P.p.x, P.p.z)) tchibum();
}
function tombo() {
  const P = S.p; P.tombo = 0.7; treme = 0.3; Som.tombo();
  est.solta(P.p.x, P.p.y + 0.05, P.p.z, 18, { cor: ['#B89A80', '#8A7060', '#D8C4B0'], espalha: 3, sobe: 0.4, vida: 0.8, tam: 0.07, g: 6 }, S.tempoReal);
  if (S.missao) S.missao.tombos = (S.missao.tombos || 0) + 1;
}
function tchibum() {
  const P = S.p;
  est.solta(P.p.x, NIVEL_AGUA + 0.1, P.p.z, 40, { cor: ['#BFD6F2', '#FFFFFF', '#8FB4E8'], espalha: 4, sobe: 1.6, vida: 1, tam: 0.09, g: 12 }, S.tempoReal);
  Som.tchibum();
  const v = P.carga.reduce((s, c) => s + c.valor, 0);
  if (v) { S.perdido += v; flutua(P.p.x, P.p.y + 1, P.p.z, '-' + reais(v), true); }
  limpaCarga();
  if (P.estado === 'cipo') larga(true);
  P.p.copy(P.ultSeco);
  for (let r = 2; naAgua(P.p.x, P.p.z) && r < 120; r += 2) for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, x = P.ultSeco.x + Math.cos(a) * r, z = P.ultSeco.z + Math.sin(a) * r; if (!naAgua(x, z)) { P.p.set(x, baseChao(x, z) + 0.05, z); break; } }
  P.p.y = Math.max(P.p.y, baseChao(P.p.x, P.p.z)); P.v.set(0, 0, 0); P.estado = 'chao'; P.chao = true; P.inv = 1.2;
  toast(v ? `<b>Tchibum!</b> O lago levou o que tava nas costas (${reais(v)}).` : '<b>Tchibum!</b> Macaco-prego não nada bem.');
  S.fatos.tchibuns++;
  if (S.missao) falhaMissaoAgua();
}

// ---------- o cipó: mirar, agarrar, largar ----------
let alvoAnc = null, alvoT = 0;
const fwd = V0();
function visivel(a, b) {
  // anda pela reta de a até b e vê se fura alguma caixa (deixa a ponta de fora: a âncora é a própria quina)
  const L = a.distanceTo(b), n = Math.max(2, Math.ceil(L / 1.6));
  for (let i = 1; i < n; i++) {
    const t = i / n; if (t > 1 - 0.9 / L) break;
    const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t);
    let bate = false;
    FIS.perto(x, z, 0.05, (o, k) => { if (bate || k !== 'b' || o.tipo === 'borda') return; if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && y > o.y0 && y < o.y1) bate = true; });
    if (bate) return false;
  }
  return true;
}
const candAnc = [];
function miraCipo() {
  const P = S.p;
  centro.copy(P.p); centro.y += CENTRO;
  const deCima = AJ.cam === 3;
  if (deCima) {
    // de cima não tem mira no meio da tela: vale pra onde o macaco tá indo (ou pra onde a câmera olha, parado)
    const hs = Math.hypot(P.v.x, P.v.z);
    if (hs > 1.5) fwd.set(P.v.x / hs, 0, P.v.z / hs); else fwd.set(Math.sin(P.rumo), 0, Math.cos(P.rumo));
    fwd.y = 0.62; fwd.normalize();
  } else frenteDe(P.yaw, P.pitch, fwd);
  candAnc.length = 0;
  FIS.ancPerto(centro.x, centro.z, ALC_CIPO, a => {
    const dx = a.x - centro.x, dy = a.y - centro.y, dz = a.z - centro.z, d = Math.hypot(dx, dy, dz);
    if (d > ALC_CIPO || d < 2.2 || dy < 0.9) return;
    const c = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d;
    if (c < (deCima ? 0.32 : 0.5)) return;
    const sc = Math.acos(clamp(c, -1, 1)) * (deCima ? 12 : 24) + d * (deCima ? 0.09 : 0.05) + (deCima && d < 5 ? 3 : 0) - Math.min(dy, 12) * 0.04 + (P.cipo && P.cipo.anc === a ? 6 : 0);
    candAnc.push([sc, a]);
  });
  candAnc.sort((p, q) => p[0] - q[0]);
  alvoAnc = null;
  for (let i = 0; i < Math.min(4, candAnc.length); i++) {
    const a = candAnc[i][1]; tmp2.set(a.x, a.y, a.z);
    if (visivel(centro, tmp2)) { alvoAnc = a; break; }
  }
}
function agarra(a) {
  const P = S.p;
  if (S.carro) { const vx = S.carro.vx, vz = S.carro.vz, x = S.carro.x, z = S.carro.z, y = S.carro.y; saiDoCarro(true); P.p.set(x, y + 1.7, z); P.v.set(vx, 1.5, vz); }   // agarrou o cipó dirigindo: sai pela janela no embalo
  centro.copy(P.p); centro.y += CENTRO;
  const A = new THREE.Vector3(a.x, a.y, a.z), d = centro.distanceTo(A);
  // a corda nunca é comprida a ponto de arrastar no chão (ou molhar no lago) no fundo do balanço: ela recolhe sozinha
  const chaoA = Math.max(chaoEm(a.x, a.z, a.y - 0.5), naAgua(a.x, a.z) ? NIVEL_AGUA + 0.3 : -99);
  const Lseguro = Math.max(2.2, a.y - chaoA - CENTRO - 0.75);
  P.cipo = { A, L: clamp(d * 0.95, 2.2, ALC_CIPO), Lalvo: Math.min(clamp(d * 0.95, 2.2, ALC_CIPO), Lseguro), anc: a };
  P.estado = 'cipo'; P.esc = null; P.chao = false;
  // o puxão de quem pega o cipó no embalo: um empurrão de lado, na direção que ele olha
  frenteDe(P.yaw, 0, fwd); tmp.subVectors(A, centro).normalize();
  fwd.addScaledVector(tmp, -fwd.dot(tmp)); if (fwd.lengthSq() > 1e-4) P.v.addScaledVector(fwd.normalize(), 3.6);
  P.seq++; P.maxSeq = Math.max(P.maxSeq, P.seq); S.fatos.cipos++;
  Som.pega(1);
  est.solta(a.x, a.y, a.z, 8, { cor: ['#8A5A36', '#5B3A28', '#F5C02E'], espalha: 1.6, vida: 0.9, tam: 0.06, g: 9, forma: 2 }, S.tempoReal);
  if (S.missao) S.missao.cipos = (S.missao.cipos || 0) + 1;
}
function larga(semEmbalo) {
  const P = S.p;
  if (!P.cipo) return;
  P.cipo = null; P.estado = 'ar'; P.cdEsc = 0.15;
  if (!semEmbalo) {
    // soltar subindo é o que leva longe: um tiquinho de força a mais na direção do voo
    if (P.v.y > -3) P.v.y += 2.4;
    const sp = P.v.length(); if (sp > 1) P.v.multiplyScalar(Math.min(VMAX, sp * 1.06 + 0.8) / sp);
    Som.solta(P.v.length());
  }
}

// ---------- a câmera ----------
const olho = V0(), camAlvo = V0();
let fovAtual = 82, rolar = 0;
const CAM = { caixas: [], sobe: 0, k: 1, E: { dx: 0, dy: 0, dz: 0, t: 1 } };
function camera3(dt) {
  const P = S.p, W = VW(), H = VH(), asp = W / H;
  if (S.demo) {
    // a câmera da entrada: voa devagar em volta do Centro
    const t = S.tempoReal * 0.045;
    camera.position.set(Math.sin(t) * 150 - 20, 58 + Math.sin(t * 0.7) * 10, Math.cos(t) * 150 - 160);
    camera.lookAt(-20, 18, -170);
    if (Math.abs(camera.aspect - asp) > 1e-4 || camera.fov !== 55) { camera.fov = 55; camera.aspect = asp; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); return;
  }
  if (S.maq) return cameraMaquina(dt);
  const sp = P.v.length();
  // o campo de visão abre um pouco com a velocidade (sensação de voo), sem passar de 16 graus a mais
  const alvoFov = AJ.fov + clamp((sp - 9) * 0.7, 0, 16) * (reduz ? 0.3 : 1);
  fovAtual = lerp(fovAtual, alvoFov, 1 - Math.exp(-dt * 4));
  // fov do ajuste é o horizontal (num celular em pé, o vertical precisa ser bem maior pra caber)
  const fovV = 2 * Math.atan(Math.tan(fovAtual * Math.PI / 360) / Math.max(asp, 0.75)) * 180 / Math.PI;
  const fv = clamp(asp >= 1 ? fovV : Math.min(fovV, 100), 30, 110);
  if (Math.abs(camera.fov - fv) > 0.01 || Math.abs(camera.aspect - asp) > 1e-4) { camera.fov = fv; camera.aspect = asp; camera.updateProjectionMatrix(); }
  // os olhos: sobem e descem macios no meio-fio, balançam no trote
  const alvoY = P.p.y + OLHO;
  P.olhoY = Math.abs(alvoY - P.olhoY) > 1.2 ? alvoY : lerp(P.olhoY, alvoY, 1 - Math.exp(-dt * 22));
  olho.set(P.p.x, P.olhoY, P.p.z);
  if (S.carro) olho.y = S.carro.y + 1.85;
  const hs = Math.hypot(P.v.x, P.v.z);
  if (AJ.bal && P.chao && !S.carro && hs > 0.5 && !reduz) olho.y += Math.abs(Math.sin(P.fase)) * 0.045 * Math.min(1, hs / CORRE) - 0.02;
  if (P.estado === 'escala' && P.esc) { olho.x += P.esc.nx * 0.12; olho.z += P.esc.nz * 0.12; }
  // inclina de leve nas curvas do cipó
  const dir = Math.cos(P.yaw), dsn = Math.sin(P.yaw);
  const lat = P.v.x * dir - P.v.z * dsn;
  const alvoR = (P.estado === 'cipo' || P.estado === 'ar') && !reduz && AJ.cam !== 3 ? clamp(-lat * 0.01, -0.12, 0.12) : 0;
  rolar = lerp(rolar, alvoR, 1 - Math.exp(-dt * 5));
  const sx = treme > 0 && !reduz ? (Math.random() - 0.5) * treme * 0.25 : 0, sy = treme > 0 && !reduz ? (Math.random() - 0.5) * treme * 0.25 : 0;
  camera.rotation.order = 'YXZ';
  camera.rotation.set(P.pitch + sy * 0.3, P.yaw + sx * 0.3, rolar);
  if (AJ.cam !== 1) {
    // o alvo segue o macaco macio (no meio-fio e no tombo a câmera não pula junto)
    const ky = 1 - Math.exp(-dt * 9);
    camAlvo.x = P.p.x; camAlvo.z = P.p.z; camAlvo.y = Math.abs(camAlvo.y - (P.p.y + 0.6)) > 6 ? P.p.y + 0.6 : lerp(camAlvo.y, P.p.y + 0.6, ky);
    // olhando pro céu: a câmera para de rodar em volta do macaco perto do chão (desce até ali e chega mais perto)
    // e daí em diante só inclina pra cima, como no GTA; o macaco fica embaixo na tela e o céu aparece
    const deCima = AJ.cam === 3, pBaixo = deCima ? -0.22 : -0.08, sobe = clamp((P.pitch - pBaixo) / 0.9, 0, 1);
    frenteDe(P.yaw, Math.min(P.pitch, pBaixo), fwd);
    const dist = ((deCima ? AJ.dist + (S.carro ? 3 : 0) : S.carro ? 6.2 : 3.4) + clamp(sp * (deCima ? 0.08 : 0.04), 0, deCima ? 3 : 1.2)) * (1 - sobe * 0.35);
    // a câmera nunca entra em parede. A de cima, com prédio atrás do macaco, sobe por cima dele (inclina mais pra baixo)
    // até achar um vão; a de trás chega mais perto. As duas voltam macias pro lugar.
    const caixas = CAM.caixas; caixas.length = 0;
    FIS.perto(camAlvo.x, camAlvo.z, dist + 0.5, (o, kk) => { if (kk === 'b' && o.tipo !== 'borda' && o.y1 > camAlvo.y - 0.3) caixas.push(o); });
    // Pra cada inclinação: onde a câmera ficaria. Furou uma parede, ela escorrega pra fora da face mais perto do macaco
    // (o macaco sai um pouco do meio da tela, mas a distância se mantém); se nem assim, chega mais perto.
    const E = CAM.E, ve = p => {
      frenteDe(P.yaw, p, fwd); let dx = -fwd.x * dist, dy = -fwd.y * dist + (deCima ? 0 : 0.35), dz = -fwd.z * dist, desliza = 0;
      for (let v = 0; v < 3; v++) {
        let pior = null, pt = 1;
        for (const b of caixas) { const t = furaCaixa(b, camAlvo.x, camAlvo.y, camAlvo.z, dx, dy, dz, 0.36); if (t < pt) { pt = t; pior = b; } }
        if (!pior) break;
        const f = [pior.x0 - camAlvo.x, camAlvo.x - pior.x1, pior.z0 - camAlvo.z, camAlvo.z - pior.z1], q = f.indexOf(Math.max(...f)); if (f[q] <= 0) break;
        const vai = Math.max(0, f[q] - Math.min(0.37, f[q] * 0.92)), a = q < 2 ? dx : dz, n = clamp(a, q % 2 ? -vai : -1e9, q % 2 ? 1e9 : vai);
        desliza += Math.abs(a - n); if (q < 2) dx = n; else dz = n;
      }
      let t = 1; for (const b of caixas) t = Math.min(t, furaCaixa(b, camAlvo.x, camAlvo.y, camAlvo.z, dx, dy, dz, 0.33));
      const cy = baseChao(camAlvo.x + dx * t, camAlvo.z + dz * t) + (deCima ? 0.6 : 0.3); if (dy < 0 && camAlvo.y + dy * t < cy) t = Math.min(t, Math.max(0.1, (camAlvo.y - cy) / -dy));
      E.dx = dx; E.dy = dy; E.dz = dz; E.t = t; return (1 - t) * 3 + desliza / dist;
    };
    const p0 = Math.min(P.pitch, pBaixo);
    let alvo = 0;
    if (caixas.length && ve(p0) > 0.08) { let bt = 1e9; for (let i = 0; i <= 8; i++) { const o = Math.max(-1.47 - p0, -i * 0.16), c = ve(p0 + o); if (c < bt - 0.02) { bt = c; alvo = o; } if (c < 0.14) break; } }
    CAM.sobe = lerp(CAM.sobe, alvo, 1 - Math.exp(-dt * 7));
    if (Math.abs(CAM.sobe) > 0.002) camera.rotation.x += CAM.sobe;
    ve(p0 + CAM.sobe);
    CAM.k = E.t < CAM.k ? E.t : lerp(CAM.k, E.t, 1 - Math.exp(-dt * 5));
    camera.position.set(camAlvo.x + E.dx * CAM.k, camAlvo.y + E.dy * CAM.k, camAlvo.z + E.dz * CAM.k);
  } else camera.position.copy(olho);
  // o corte de perto: longe do olho dá pra ser maior, e aí o chão, a faixa e a calçada lá longe não brigam (piscam) mais
  const perto = AJ.cam === 1 ? 0.06 : 0.2;
  if (camera.near !== perto) { camera.near = perto; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  if (AJ.cam !== 1 && (quadroN & 3) === 0) { tmp2.set(P.p.x, P.p.y + 0.45, P.p.z); tampado = !visivel(camera.position, tmp2); }
}

const NOME_CAM = { 3: 'Câmera de cima', 2: 'Câmera atrás', 1: 'Primeira pessoa' };
function trocaCamera(c) {
  AJ.cam = c; guardaAjustes();
  if (S && S.p) S.p.pitch = (PITCH[c] || PITCH[3])[2];
  camAlvo.set(S.p.p.x, S.p.p.y + 0.6, S.p.p.z); if (pos) pos.temPrev = false;
}

// ---------- os braços em primeira pessoa (o que se vê do próprio macaco) ----------
function fazBracos() {
  const g = new THREE.Group();
  const pelo = marcaPersonagem(MAT.pelo.clone()), mao = marcaPersonagem(MAT.mao.clone());
  pelo.depthTest = true;
  const braco = s => {
    const ombro = new THREE.Group(); ombro.position.set(s * 0.2, -0.24, -0.06);
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 4, 10), pelo); a.position.y = -0.0; a.rotation.x = Math.PI / 2; a.position.z = -0.14; ombro.add(a);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mao); m.position.z = -0.3; m.scale.set(1, 0.8, 1.25); ombro.add(m);
    [-1, 0, 1].forEach(k => { const d = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 2, 6), mao); d.position.set(k * 0.02, -0.02, -0.355); d.rotation.x = Math.PI / 2 + 0.4; ombro.add(d); });
    g.add(ombro); return ombro;
  };
  g.userData = { e: braco(-1), d: braco(1) };
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.renderOrder = 5; } });
  return g;
}
const qBraco = new THREE.Quaternion(), mBraco = new THREE.Matrix4(), vB = V0(), vB2 = V0(), eixoZneg = new THREE.Vector3(0, 0, -1);
function poseBracos(dt, t) {
  const P = S.p, U = bracos.userData, e = U.e, d = U.d;
  bracos.visible = AJ.cam === 1 && !S.maq && !S.demo && modo !== 'carrega';
  if (!bracos.visible) return;
  const hs = Math.hypot(P.v.x, P.v.z);
  const k = 1 - Math.exp(-dt * 14);
  const alvo = (o, x, y, z, rx, ry) => { o.position.x = lerp(o.position.x, x, k); o.position.y = lerp(o.position.y, y, k); o.position.z = lerp(o.position.z, z, k); o.rotation.x = lerp(o.rotation.x, rx, k); o.rotation.y = lerp(o.rotation.y, ry, k); };
  if (P.estado === 'cipo' && P.cipo) {
    // o braço direito segura o cipó: aponta pra onde ele tá preso
    vB.copy(P.cipo.A); camera.worldToLocal(vB); vB.normalize();
    mBraco.lookAt(vB2.set(0, 0, 0), vB.clone().negate(), new THREE.Vector3(0, 1, 0));
    d.position.lerp(vB2.set(0.17, -0.12, -0.06), k); d.quaternion.slerp(qBraco.setFromRotationMatrix(mBraco), k);
    alvo(e, -0.22, -0.26, -0.04, 0.5 + Math.sin(t * 3) * 0.1, 0.3);
  } else if (P.estado === 'escala') {
    // um sobe, o outro desce: a mão de cima pega mais alto
    const c = Math.sin(P.fase);
    alvo(e, -0.18, -0.12 + c * 0.1, -0.05, 0.9 + c * 0.35, 0.1); alvo(d, 0.18, -0.12 - c * 0.1, -0.05, 0.9 - c * 0.35, -0.1);
    d.quaternion.setFromEuler(d.rotation);
  } else if (P.estado === 'ar') {
    alvo(e, -0.26, -0.2, -0.02, 0.35, 0.5); alvo(d, 0.26, -0.2, -0.02, 0.35, -0.5); d.quaternion.setFromEuler(d.rotation);
  } else {
    // no trote de quatro, as mãos aparecem batendo no chão lá embaixo
    const c = Math.sin(P.fase), on = Math.min(1, hs / 3);
    const pega = P.pega > 0 ? Math.sin(P.pega / 0.35 * Math.PI) : 0;
    alvo(e, -0.2, -0.3 + Math.max(0, c) * 0.08 * on, -0.06 - c * 0.1 * on, -0.25 - c * 0.5 * on, 0.15);
    alvo(d, 0.2, -0.3 + Math.max(0, -c) * 0.08 * on + pega * 0.14, -0.06 + c * 0.1 * on - pega * 0.12, -0.25 + c * 0.5 * on + pega * 0.6, -0.15);
    d.quaternion.setFromEuler(d.rotation);
  }
}

// ---------- o macaco visto de fora (terceira pessoa) ----------
const qM = new THREE.Quaternion(), mM = new THREE.Matrix4(), vM1 = V0(), vM2 = V0(), vM3 = V0(), EIXO_Y = new THREE.Vector3(0, 1, 0);
// o rabo não fura o chão: gomo por gomo, se a ponta dele ficaria embaixo do piso, o gomo dobra o que falta pra cima
const rb1 = V0(), rb2 = V0(), rbX = V0();
function raboNoChao(U, y) {
  const L = U.rabo, n = L.length;
  L[0].parent.updateWorldMatrix(true, false);
  for (let i = 0; i < n; i++) {
    const g = L[i], prox = L[i + 1]; 
    for (let v = 0; v < 3; v++) {
      g.updateMatrix(); g.matrixWorld.multiplyMatrices(g.parent.matrixWorld, g.matrix);
      rb1.setFromMatrixPosition(g.matrixWorld); rb2.copy(prox ? prox.position : L[n - 1].position).applyMatrix4(g.matrixWorld);
      const falta = y + 0.045 - rb2.y; if (falta <= 0.002) break;
      rbX.setFromMatrixColumn(g.matrixWorld, 0).normalize(); rb2.sub(rb1);
      const sobe = rbX.z * rb2.x - rbX.x * rb2.z;   // quanto a ponta sobe por radiano
      if (Math.abs(sobe) < 0.01) { g.rotation.x += 0.25; continue; }
      g.rotation.x += clamp(falta / sobe, -0.7, 0.7);
    }
  }
}
function poseMacaco3(dt, t) {
  const P = S.p, U = mac3.userData;
  mac3.visible = AJ.cam !== 1 && !S.demo && !(S.maq && FLIPER.k > 0.3) && camera.position.distanceTo(tmp3.set(P.p.x, P.p.y + 0.5, P.p.z)) > 0.75 && !(P.inv > 0 && Math.floor(P.inv * 10) % 2 === 0);
  if (!mac3.visible) return;
  const lerpR = (o, x, y, z, k = 0.35) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.y += (y - o.rotation.y) * k; o.rotation.z += (z - o.rotation.z) * k; };
  const hs = S.carro ? 0 : Math.hypot(P.v.x, P.v.z), emp = P.empurra > 0;
  const rumo = emp ? P.rumo : hs > 0.6 && P.estado !== 'escala' ? Math.atan2(P.v.x, P.v.z) : P.estado === 'escala' && P.esc ? Math.atan2(-P.esc.nx, -P.esc.nz) : P.rumo;
  let up = EIXO_Y, rx = 0;
  if (P.estado === 'cipo' && P.cipo) { up = vM1.subVectors(P.cipo.A, vM3.set(P.p.x, P.p.y + 0.5, P.p.z)).normalize(); }
  // a orientação: o "pra cima" do corpo (a corda, no cipó) e o "pra frente" (o rumo)
  vM2.set(Math.sin(rumo), 0, Math.cos(rumo)); vM2.addScaledVector(up, -vM2.dot(up)).normalize();
  const dirX = vM3.crossVectors(up, vM2).normalize();
  mM.makeBasis(dirX, up, vM2); qM.setFromRotationMatrix(mM);
  mac3.quaternion.slerp(qM, 1 - Math.exp(-dt * 12));
  mac3.position.set(P.p.x, P.p.y + 0.5, P.p.z);
  // no volante: meio corpo pra fora da janela do motorista (a esquerda), a mão no teto
  if (S.carro) { const c2 = S.carro, l2 = CARRO.meia[c2.mod][1] - 0.27, a2 = DIRIGE.banco[c2.mod]; mac3.position.set(c2.x + c2.fz * l2 + c2.fx * a2, c2.y + DIRIGE.janela[c2.mod], c2.z - c2.fx * l2 + c2.fz * a2); }
  // na parede, o corpo fica um palmo pra fora (a mão e o pé encostam, não entram); correndo, um dedo mais alto
  if (P.estado === 'escala' && P.esc) { const kf = P.esc.t === 'c' ? -0.03 : 0.11; mac3.position.x += P.esc.nx * kf; mac3.position.z += P.esc.nz * kf; }
  else if (P.chao && hs > 0.5) mac3.position.y += 0.05;
  const c = Math.sin(P.fase * 2);
  if (P.preso > 0) {
    lerpR(U.bE.a, 0, 0, -2.6 + Math.sin(t * 20) * 0.5, 0.6); lerpR(U.bD.a, 0, 0, 2.6 - Math.sin(t * 20) * 0.5, 0.6);
  } else if (S.carro) {
    const vira = S.volante || 0;
    lerpR(U.bE.a, -1.7, 0, -0.3); lerpR(U.bE.b, -0.5, 0, 0); lerpR(U.bD.a, -1.3 + vira * 0.3, 0, 0.9); lerpR(U.bD.b, -0.9, 0, 0);
    lerpR(U.pE.a, -1.4, 0, 0.1); lerpR(U.pD.a, -1.4, 0, -0.1); lerpR(U.pE.b, 1.3, 0, 0); lerpR(U.pD.b, 1.3, 0, 0);
    rx = 0.15;
  } else if (emp) {
    // o empurrão: em pé, os dois braços pra frente num tranco
    const q = Math.sin(clamp(P.empurra / 0.42, 0, 1) * Math.PI); rx = 0.25 * q;
    lerpR(U.bE.a, -0.6 - q * 1.0, 0, -0.12, 0.7); lerpR(U.bD.a, -0.6 - q * 1.0, 0, 0.12, 0.7); lerpR(U.bE.b, -0.9 + q * 0.85, 0, 0, 0.7); lerpR(U.bD.b, -0.9 + q * 0.85, 0, 0, 0.7);
    lerpR(U.pE.a, -0.5, 0, 0.1, 0.6); lerpR(U.pD.a, 0.25, 0, -0.1, 0.6); lerpR(U.pE.b, 0.5, 0, 0, 0.6); lerpR(U.pD.b, 0.3, 0, 0, 0.6);
  } else if (P.estado === 'cipo') {
    lerpR(U.bD.a, 0, 0, Math.PI * 0.98, 0.5); lerpR(U.bD.b, 0, 0, 0, 0.5);
    lerpR(U.bE.a, 0.6, 0, -1.2 - Math.sin(t * 3) * 0.3); lerpR(U.bE.b, 0, 0, -0.6);
    lerpR(U.pE.a, 0.3, 0, 0.25); lerpR(U.pD.a, 0.6, 0, -0.25); lerpR(U.pE.b, -0.5, 0, 0); lerpR(U.pD.b, -0.7, 0, 0);
  } else if (P.estado === 'escala') {
    const s = Math.sin(P.fase);
    lerpR(U.bE.a, -2.6 + s * 0.4, 0, -0.2, 0.5); lerpR(U.bD.a, -2.6 - s * 0.4, 0, 0.2, 0.5); lerpR(U.bE.b, -0.4, 0, 0); lerpR(U.bD.b, -0.4, 0, 0);
    lerpR(U.pE.a, -1.2 - s * 0.4, 0, 0.2, 0.5); lerpR(U.pD.a, -1.2 + s * 0.4, 0, -0.2, 0.5); lerpR(U.pE.b, 1.2, 0, 0); lerpR(U.pD.b, 1.2, 0, 0);
  } else if (P.estado === 'ar') {
    rx = clamp(-P.v.y * 0.03, -0.5, 0.7);
    lerpR(U.bE.a, -0.4, 0, -2.3 + Math.sin(t * 14) * 0.15); lerpR(U.bD.a, -0.4, 0, 2.3 - Math.sin(t * 14) * 0.15);
    lerpR(U.bE.b, 0, 0, -0.3); lerpR(U.bD.b, 0, 0, 0.3);
    lerpR(U.pE.a, 0.9, 0, 0.4); lerpR(U.pD.a, 0.6, 0, -0.4); lerpR(U.pE.b, -1.1, 0, 0); lerpR(U.pD.b, -0.9, 0, 0);
  } else if (hs > 0.5) {
    // corre de quatro: o corpo deita e as patas trocam
    rx = 1.15;
    lerpR(U.bE.a, -0.9 + c * 0.7, 0, 0, 0.6); lerpR(U.bD.a, -0.9 - c * 0.7, 0, 0, 0.6);
    lerpR(U.bE.b, -0.3, 0, 0, 0.6); lerpR(U.bD.b, -0.3, 0, 0, 0.6);
    lerpR(U.pE.a, -1.0 - c * 0.7, 0, 0, 0.6); lerpR(U.pD.a, -1.0 + c * 0.7, 0, 0, 0.6);
    lerpR(U.pE.b, 0.6, 0, 0, 0.6); lerpR(U.pD.b, 0.6, 0, 0, 0.6);
  } else {
    lerpR(U.bE.a, 0.6, 0, -0.3); lerpR(U.bD.a, -0.2 + Math.sin(t * 2) * 0.3, 0, 0.5);
    lerpR(U.bE.b, -1.2, 0, 0); lerpR(U.bD.b, -1.6, 0, 0);
    lerpR(U.pE.a, -1.5, 0, 0.3); lerpR(U.pD.a, -1.5, 0, -0.3); lerpR(U.pE.b, 1.4, 0, 0); lerpR(U.pD.b, 1.4, 0, 0);
  }
  U.corpo.rotation.x += (rx - U.corpo.rotation.x) * 0.3;
  U.pesc.rotation.x = -U.corpo.rotation.x * 0.7 + Math.sin(t * 2.3) * 0.05;
  U.rabo.forEach((g, i) => { g.rotation.x = (i === 0 ? -1.9 : -(0.18 + i * 0.03)) + Math.sin(t * 4 - i * 0.6) * 0.14; g.rotation.z = Math.sin(t * 3 - i * 0.5) * 0.08; });
  if (!S.carro && (P.chao || P.estado === 'chao')) raboNoChao(U, P.p.y);
  U.costas.children.forEach((o, i) => { o.rotation.z = Math.sin(t * 5 + i) * 0.15; });
}

// ---------- o cipó desenhado: um tubo do ponto preso até a mão, com barriguinha quando afrouxa ----------
const CIPO_N = 14, CIPO_L = 6;
function fazCipo() {
  const g = new THREE.BufferGeometry(), n = (CIPO_N + 1) * (CIPO_L + 1);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const ind = [];
  for (let i = 0; i < CIPO_N; i++) for (let s = 0; s < CIPO_L; s++) { const a = i * (CIPO_L + 1) + s, b = a + CIPO_L + 1; ind.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setIndex(ind);
  const mt = marcaPersonagem(pbr(T, 'casca', { cor: '#8A6A4A', ns: 0.6 }));
  const m = new THREE.Mesh(g, mt); m.frustumCulled = false; m.castShadow = true; m.renderOrder = 4;
  return m;
}
const cA = V0(), cB = V0(), cT = V0(), cN = V0(), cBi = V0();
function atualizaCipo(A, B, folga) {
  const p = cipo3.geometry.attributes.position, n = cipo3.geometry.attributes.normal, uv = cipo3.geometry.attributes.uv;
  cT.subVectors(B, A); const L = cT.length() || 1; cT.divideScalar(L);
  cN.set(0, 1, 0).addScaledVector(cT, -cT.y); if (cN.lengthSq() < 1e-4) cN.set(1, 0, 0); cN.normalize();
  cBi.crossVectors(cT, cN);
  for (let i = 0; i <= CIPO_N; i++) {
    const t = i / CIPO_N, sag = Math.sin(t * Math.PI) * folga;
    const cx = A.x + cT.x * L * t, cy = A.y + cT.y * L * t - sag, cz = A.z + cT.z * L * t;
    const r = lerp(0.05, 0.03, t);
    for (let s = 0; s <= CIPO_L; s++) {
      const a = s / CIPO_L * TAU, c = Math.cos(a), sn = Math.sin(a), k = i * (CIPO_L + 1) + s;
      const ox = cN.x * c + cBi.x * sn, oy = cN.y * c + cBi.y * sn, oz = cN.z * c + cBi.z * sn;
      p.setXYZ(k, cx + ox * r, cy + oy * r, cz + oz * r); n.setXYZ(k, ox, oy, oz); uv.setXY(k, s / CIPO_L, t * L * 1.5);
    }
  }
  p.needsUpdate = n.needsUpdate = uv.needsUpdate = true;
}
function desenhaCipo() {
  const P = S.p;
  if (P.estado !== 'cipo' || !P.cipo) { cipo3.visible = false; return; }
  cipo3.visible = true;
  if (AJ.cam === 1) { bracos.userData.d.updateMatrixWorld(true); cB.set(0, 0, -0.34); bracos.userData.d.localToWorld(cB); }
  else { mac3.userData.bD.m.updateMatrixWorld(true); mac3.userData.bD.m.getWorldPosition(cB); }
  centro.copy(P.p); centro.y += CENTRO;
  atualizaCipo(P.cipo.A, cB, Math.max(0, P.cipo.L - P.cipo.A.distanceTo(centro)) * 0.5);
}

// ---------- a luz e o céu pela hora do dia ----------
function horaF() { return S.demo ? 0.35 : S.t / DIA * 1.5; }
function luzes(f) {
  ceu.poeHora(f);
  const sd = ceu.sol, alvo = S.demo ? camera.position : S.p.p;
  // o quadrado da sombra vai mais pra frente de onde a câmera olha (é onde a rua aparece) e anda de texel em texel:
  // a beira da sombra não treme quando o macaco anda
  const sc = sol.shadow.camera, meio = sc.right, fr = S.demo ? 0 : meio * 0.5, yw = S.demo ? 0 : S.p.yaw;
  const tx = meio * 2 / sol.shadow.mapSize.x * 8, sx = Math.round((alvo.x - Math.sin(yw) * fr) / tx) * tx, sz = Math.round((alvo.z - Math.cos(yw) * fr) / tx) * tx;
  sol.position.set(sx + sd.x * 190, Math.max(sd.y, 0.05) * 190, sz + sd.z * 190);
  sol.target.position.set(sx, 0, sz); sol.target.updateMatrixWorld();
  // o sol baixo esquenta a luz, mas sem tingir tudo de laranja (o olho e a câmera compensam)
  sol.color.copy(ceu.corSol).lerp(new THREE.Color(1, 0.93, 0.84), 0.35);
  sol.intensity = 3.9 * sstep(-0.04, 0.05, sd.y);
  // de noite o céu da cidade não é preto: o azul-acinzentado do brilho das luzes nas nuvens
  // a luz do céu de dia meio neutra: o azul puro do zênite deixava toda sombra azul-piscina
  hemi.color.copy(ceu.corZenite).lerp(new THREE.Color('#C9CED6'), 0.5 * (1 - ceu.noite)).lerp(new THREE.Color('#5A6784'), ceu.noite); hemi.groundColor.set('#5C4E42');
  hemi.intensity = lerp(0.62, 1.15, ceu.noite);
  lua.intensity = ceu.noite * 0.5; lua.position.set(alvo.x + 40, 80, alvo.z + 30); lua.target.position.set(alvo.x, 0, alvo.z); lua.target.updateMatrixWorld();
  cena.environmentIntensity = lerp(0.62, 0.3, ceu.noite);
  const u = pos.uni;
  u.uSol.value.copy(sd); u.uCorSol.value.copy(ceu.corSol).multiplyScalar(0.9);
  // a névoa da cidade: de dia, o azul-acinzentado que apaga o longe (o ar quente e a poeira); de noite, o laranja das lâmpadas de sódio no céu baixo
  u.uNevoa.value.copy(ceu.corHorizonte).lerp(new THREE.Color(0.62, 0.66, 0.72), 0.45 * (1 - ceu.noite)).multiplyScalar(lerp(0.44, 0.16, ceu.noite));
  u.uNevoa.value.lerp(new THREE.Color(0.16, 0.1, 0.06), ceu.noite * 0.55);
  // no poente a névoa pega a cor do sol; de dia puxa um pouco pro azul
  { const po = sstep(0.24, 0.0, sd.y) * (1 - ceu.noite); u.uNevoa.value.lerp(new THREE.Color(0.52, 0.34, 0.27), po * 0.6); u.uNevoa.value.r *= 1 - 0.1 * (1 - po) * (1 - ceu.noite); }
  u.uDens.value = lerp(0.0008, 0.0012, ceu.noite) * (1 - 0.4 * sstep(0.2, 0.0, sd.y) * (1 - ceu.noite));
  ceu.uni.uNevoa.value.copy(u.uNevoa.value);
  u.uExpo.value = lerp(0.98, 1.8, ceu.noite);
  // o color grade de cinema de rua (o jeito do GTA): a luz quente e a sombra puxando pro azul, contraste firme,
  // saturação contida (nada de pastel). No poente a luz fica dourada (não rosa); de noite, sódio laranja e sombra azul-escura.
  const poente = sstep(0.22, 0.0, sd.y) * (1 - ceu.noite), nt = ceu.noite, dia = Math.max(0, 1 - poente - nt);
  const mixG = (a, b, c) => u.uLift.value.set(a[0] * dia + b[0] * poente + c[0] * nt, a[1] * dia + b[1] * poente + c[1] * nt, a[2] * dia + b[2] * poente + c[2] * nt);
  mixG([0.0, 0.004, 0.012], [0.004, 0.004, 0.014], [0.0, 0.006, 0.022]);
  const ga = [1.04, 1.01, 0.96], gp = [1.06, 1.0, 0.9], gn = [1.04, 0.97, 0.93];
  u.uGain.value.set(ga[0] * dia + gp[0] * poente + gn[0] * nt, ga[1] * dia + gp[1] * poente + gn[1] * nt, ga[2] * dia + gp[2] * poente + gn[2] * nt);
  u.uGamma.value.set(1.02, 1.02, 1.0);
  u.uSat.value = 0.94 * dia + 1.0 * poente + 0.86 * nt; u.uContr.value = 1.12 * dia + 1.12 * poente + 1.1 * nt;
  u.uBloom.value = lerp(0.06, 0.26, nt);
  u.uVol.value = lerp(0.007, 0.022, poente);
  PART_U.uCorSol.value.copy(ceu.corSol).multiplyScalar(0.9 * sstep(-0.04, 0.05, sd.y));
  PART_U.uAmb.value.copy(ceu.corZenite).multiplyScalar(0.5);
  PART_U.uSol.value.copy(sd); PART_U.uNoite.value = ceu.noite;
  cid.passo(S.tempoReal, ceu.noite);
  passoPraticas(S.tempoReal, ceu.noite);
}

// ---------- a sombra do sol na cidade inteira ----------
// O mapa de sombra do three é fino e só cobre a volta do macaco. Este é grosso, cobre uns 260 m pra cada lado e só é
// refeito quando o macaco andou 40 m ou o sol andou um pouco: prédio, casa e árvore de longe também fazem sombra.
const LONGE = { rt: null, cam: null, mat: null, x: 1e9, z: 1e9, sol: new THREE.Vector3(), meia: 260 };
const BIAS_M = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
function montaLonge() {
  LONGE.cam = new THREE.OrthographicCamera(-LONGE.meia, LONGE.meia, LONGE.meia, -LONGE.meia, 10, 1300); LONGE.cam.layers.set(3);
  LONGE.mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  LONGE.mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = packDepthToRGBA( fragCoordZ );', `vec4 pz = fract(fragCoordZ * vec4(1.0, 256.0, 65536.0, 16777216.0)); pz -= pz.yzww * vec4(vec3(1.0 / 256.0), 0.0); gl_FragColor = pz * 256.0 / 255.0;`); };
  const fora = new Set(); for (const l of cid.lods) { l.perto.forEach(o => fora.add(o)); l.det.forEach(o => fora.add(o)); l.sombra.forEach(o => o.layers.enable(3)); }
  cena.traverse(o => { if (o.isMesh && o.castShadow && !fora.has(o)) o.layers.enable(3); });
}
function sombraLonge() {
  const N = NUVS.uni, q = AJ.qual, tam = nivelFx() === 0 ? 0 : q === 'bonita' || !celular ? 2048 : 1024, sd = ceu.sol;
  N.uLongeT.value = sd.y > 0.03 ? tam : 0; N.uPertoM.value.copy(sol.shadow.matrix);
  if (!N.uLongeT.value) return;
  const a = S.demo ? camera.position : S.p.p;
  if (LONGE.rt && LONGE.rt.width === tam && Math.hypot(a.x - LONGE.x, a.z - LONGE.z) < 40 && LONGE.sol.distanceTo(sd) < 0.012) return;
  if (!LONGE.rt || LONGE.rt.width !== tam) { if (LONGE.rt) LONGE.rt.dispose(); LONGE.rt = new THREE.WebGLRenderTarget(tam, tam, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); N.tLonge.value = LONGE.rt.texture; }
  LONGE.x = a.x; LONGE.z = a.z; LONGE.sol.copy(sd);
  const c = LONGE.cam; c.position.set(a.x + sd.x * 650, Math.max(sd.y, 0.05) * 650, a.z + sd.z * 650); c.lookAt(a.x, 0, a.z); c.updateMatrixWorld(true);
  N.uLongeM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).premultiply(BIAS_M);
  const vis = []; for (const l of cid.lods) for (const o of l.sombra) { vis.push(o, o.visible); o.visible = true; }
  const bg = cena.background, au = renderer.shadowMap.autoUpdate;
  cena.background = null; cena.overrideMaterial = LONGE.mat; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(LONGE.rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(cena, c); renderer.setRenderTarget(null);
  cena.background = bg; cena.overrideMaterial = null; renderer.shadowMap.autoUpdate = au;
  for (let i = 0; i < vis.length; i += 2) vis[i].visible = vis[i + 1];
}

// ---------- as luzes práticas: as lâmpadas da cidade acendem de verdade à noite ----------
// Os postes perto do macaco ganham uma luz pontual de verdade (ilumina o macaco, o povo e a parede); os de longe
// ficam com a poça assada no chão. E cada poste tem o cone de luz no ar (o pó e a umidade da noite acendendo),
// e os quatro refletores do Estádio do Café jogam o facho no gramado. O número de luzes é fixo por nível
// (mudar o número faz o three recompilar os materiais).
const LP = { luzes: [], cones: null, uni: null, ult: 0, nivel: -1 };
const CONE_VERT = /* glsl */`
attribute float aFase; varying float vH, vFase; varying vec3 vN, vV;
void main(){
  vH = position.y; vFase = aFase;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CONE_FRAG = /* glsl */`
uniform float uForca, uTempo; uniform vec3 uCor; varying float vH, vFase; varying vec3 vN, vV;
void main(){
  float borda = pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
  float poeira = 0.82 + 0.18 * sin(uTempo * 1.7 + vFase + vH * 6.0);
  gl_FragColor = vec4(uCor * borda * pow(vH, 1.7) * uForca * poeira, 1.0);
}`;
function montaPraticas() {
  const P = cid.postes, ref = LUGARES.estadio.refletores || [], n = P.length + ref.length;
  const g = new THREE.ConeGeometry(1, 1, 18, 1, true); g.translate(0, 0.5, 0);   // a ponta em cima (y = 1, na lâmpada), a boca no chão (y = 0)
  LP.uni = { uForca: { value: 0 }, uTempo: { value: 0 }, uCor: { value: new THREE.Color('#FFC98A') } };
  const m = new THREE.ShaderMaterial({ vertexShader: CONE_VERT, fragmentShader: CONE_FRAG, uniforms: LP.uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const cones = new THREE.InstancedMesh(g, m, n), fase = new Float32Array(n), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), A = V0(), B = V0(), up = new THREE.Vector3(0, 1, 0);
  P.forEach(([x, z], i) => { mx.compose(A.set(x, CAL + 0.02, z), q.identity(), B.set(2.6, 5.6, 2.6)); cones.setMatrixAt(i, mx); fase[i] = Math.random() * 6; });
  ref.forEach((f, k) => {
    const i = P.length + k, alvo = B.set(f.x * 0.45, 0.05, f.z * 0.45 + LUGARES.estadio.campo.cz * 0.55);
    const d = A.set(f.x, f.y, f.z).sub(alvo), h = d.length(); q.setFromUnitVectors(up, d.normalize());
    mx.compose(alvo.clone(), q, new THREE.Vector3(24, h, 24)); cones.setMatrixAt(i, mx); fase[i] = k;
  });
  g.setAttribute('aFase', new THREE.InstancedBufferAttribute(fase, 1));
  cones.frustumCulled = false; cones.renderOrder = 3; cones.visible = false;
  cena.add(cones); LP.cones = cones;
}
function poeLuzesPraticas() {
  const quer = [0, 4, 8][nivelFx()];
  while (LP.luzes.length < quer) { const l = new THREE.PointLight('#FFC98A', 0, 20, 2); cena.add(l); LP.luzes.push(l); }
  while (LP.luzes.length > quer) cena.remove(LP.luzes.pop());
}
function passoPraticas(t, noite) {
  const k = sstep(0.05, 0.6, noite);
  LP.uni.uTempo.value = t; LP.uni.uForca.value = k * 0.9; LP.cones.visible = k > 0.01;
  if (quadroN - LP.ult < 8 && LP.nivel === nivelFx()) { for (const l of LP.luzes) l.intensity = l.userData.on ? k * 22 : 0; return; }
  LP.ult = quadroN; LP.nivel = nivelFx(); poeLuzesPraticas();
  if (!LP.luzes.length) return;
  // os postes mais perto do macaco (ou da câmera, na abertura)
  const c = S.demo ? camera.position : S.p.p, perto = [];
  for (const [x, z] of cid.postes) { const d = (x - c.x) ** 2 + (z - c.z) ** 2; if (d < 1600) perto.push([d, x, z]); }
  perto.sort((a, b) => a[0] - b[0]);
  LP.luzes.forEach((l, i) => { const p = perto[i]; l.userData.on = !!p && k > 0.01; if (p) l.position.set(p[1], CAL + 5.5, p[2]); l.intensity = l.userData.on ? k * 22 : 0; });
}

// ---------- a qualidade: automática (abaixa a resolução se o quadro passa de ~22 ms) ou fixa ----------
const PRS = [0.5, 0.6, 0.72, 0.85, 1, 1.25, 1.5, 1.75, 2];
let prI = 4;
function teto() { return PRS.findLastIndex(p => p <= Math.min(devicePixelRatio || 1, 2) + 0.01); }
// os efeitos por nível: 0 (leve) só o essencial; 1 (médio) AO, bloom, desfoque do fundo e as luzes perto; 2 (bonito) tudo,
// com o ar volumétrico e o reflexo do lago em resolução maior. Na automática começa no que o aparelho costuma aguentar
// e desce (primeiro a resolução até 0,72, depois os efeitos) se o quadro passar de ~24 ms.
let nivelAuto = 2;
function nivelFx() { return AJ.qual === 'leve' ? 0 : AJ.qual === 'media' ? 1 : AJ.qual === 'bonita' ? 2 : nivelAuto; }
function ajustaQualidade(agora) {
  if (AJ.qual !== 'auto' || agora - ultAjuste < 2200 || modo !== 'jogo') return;
  const topo = celular ? 1 : 2;
  if (mediaDt > 1 / 42) {
    if ((prI > 2 || nivelAuto === 0) && prI > 0) prI--; else if (nivelAuto > 0) nivelAuto--; else return;
  } else if (mediaDt < 1 / 57) {
    if (prI < teto()) prI++; else if (nivelAuto < topo) nivelAuto++; else return;
  } else return;
  ultAjuste = agora;
  aplicaTamanho();
}
function aplicaQualidade() {
  const q = AJ.qual, tp = teto();
  if (q === 'leve') prI = Math.min(tp, 1);
  else if (q === 'media') prI = Math.min(tp, 4);
  else if (q === 'bonita') prI = tp;
  const sm = q === 'leve' ? 1024 : q === 'bonita' ? 2048 : celular ? 1536 : 2048;
  const am = q === 'leve' ? 42 : celular && q !== 'bonita' ? 52 : 64, sc = sol.shadow.camera;
  if (sc.right !== am) { sc.left = sc.bottom = -am; sc.right = sc.top = am; sc.updateProjectionMatrix(); }
  if (sol.shadow.mapSize.x !== sm) { sol.shadow.mapSize.set(sm, sm); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; } }
  ceu.frac = q === 'leve' ? 0.3 : q === 'bonita' ? 0.6 : celular ? 0.38 : 0.5;
  ceu.uni.uPassos.value = q === 'leve' ? 14 : q === 'bonita' ? 40 : celular ? 18 : 28;
  aplicaTamanho();
}
function aplicaTamanho() {
  DETALHE.value = nivelFx() > 0 ? 1 : 0;
  pr = PRS[prI];
  renderer.setPixelRatio(pr);
  document.documentElement.classList.toggle('baixo', VH() <= 460);
  renderer.setSize(VW(), VH(), false);
  const w = Math.round(VW() * pr), h = Math.round(VH() * pr);
  const am = AJ.qual === 'leve' ? 0 : AJ.qual === 'bonita' ? 4 : w * h < 1.4e6 ? 4 : 2;
  pos.tamanho(w, h, am);
  refl.tamanho(w, h, nivelFx() >= 2 ? 2 : 4);
  ceu.tamanho(w, h);
}

// ---------- o laço ----------
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = clamp((agora - (ult || agora)) / 1000, 0, 0.1); ult = agora;
  if (dt > 0) mediaDt = lerp(mediaDt, dt, 0.05);
  leOlhar(dt);
  if ((modo === 'jogo' && !viraOn) || modo === 'inicio') {
    acc += dt;
    let n = 0;
    while (acc >= PASSO && n < 24) { passo(PASSO); acc -= PASSO; n++; }
    if (n >= 24) acc = 0;
  }
  if (treme > 0) treme -= dt;
  Som.motor(S.carro && modo === 'jogo' ? S.carro.vel : null, IN.fz > 0.1, S.carro && S.carro.dano >= DIRIGE.pifa);
  render(dt);
  if (modo === 'jogo') { hud(dt); if ((quadroN & 1) === 0) miraCipo(); }
  marcadores();
  atualizaBaloes(dt);
  ajustaQualidade(agora);
}
function passo(dt) {
  S.tempoReal += dt;
  if (S.demo) { passoPovo(dt); passoCarros(dt); return; }
  if (S.maq) { passoMaquina(dt); passoPovo(dt); passoCarros(dt); return; }   // no fliperama o dia não passa
  if (!S.fim) S.t += dt;
  // o cipó: segurou com mira, agarra
  if (IN.cipo && S.p.estado !== 'cipo' && S.p.preso <= 0 && alvoAnc && !S.cipoUsado) { agarra(alvoAnc); S.cipoUsado = true; }
  if (!IN.cipo) S.cipoUsado = false;
  passoMacaco(dt);
  passoPovo(dt);
  passoGuardas(dt);
  passoCarros(dt); passoSoltos(dt);
  passoMissao(dt);
  passoMundo(dt);
  if (!S.fim) {
    if (!S.sino && S.t > DIA - 120) { S.sino = true; Som.sino(); toast('<b>Faltam 20 minutos</b> pro dia acabar. Leva o que tiver pro esconderijo.', 3.2); }
    if (S.t >= DIA) acaba();
  }
}
function render(dt) {
  const t = S.tempoReal;
  camera3(dt);
  otimiza(t);
  luzes(horaF());
  posePovo(t); poseBracos(dt, t); poseMacaco3(dt, t); desenhaCipo(); desenhaMundo(t, dt);
  PART_U.uTempo.value = t;
  PART_U.uPx.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  ceu.ambiente(cena, false);
  sombraLonge();
  ceu.desenha(camera, t);
  cena.background = ceu.rt.texture; pos.uni.tCeu.value = ceu.rt.texture;
  // o sol da translucidez, na direção da câmera (o shader trabalha nesse espaço)
  SSS.uni.uSssDir.value.copy(ceu.sol).transformDirection(camera.matrixWorldInverse);
  SSS.uni.uSssLuz.value.copy(ceu.corSol).multiplyScalar(sol.intensity * 0.5);
  refl.desenha(cena, camera, nivelFx(), ceu.env && ceu.env.texture, [petal, poei, vaga]);
  pos.blurLiga = AJ.blur > 0 && !reduz && !S.maq;
  pos.nivel = nivelFx(); pos.sombra = sol.shadow; pos.dofLiga = AJ.cam !== 1 && !S.demo && !S.maq;
  pos.foco = S.demo ? 60 : camera.position.distanceTo(S.p.p);
  pos.blurForca = AJ.blur === 2 ? 1 : 0.5;
  pos.desenha(cena, camera, dt || 1 / 60, t);
  quadroN++;
}

// ---------- os controles ----------
const TECLAS = new Set(), TECLAS_ANDA = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'];
let andavaTecla = false, ultToque = -1e9;
// uns teclados não dizem a posição da tecla (code vazio): aí vale a letra
const codigo = e => e.code || (/^[a-z]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : e.key === ' ' ? 'Space' : e.key || '');
let travado = false, semTrava = false, arrasto = null, jaTravou = false, jaPediuTrava = false, camVira = null;
function leOlhar(dt) {
  if (!S || S.demo || modo !== 'jogo') { IN.olhaX = IN.olhaY = 0; return; }
  const P = S.p;
  // as setas também olham (pra quem não tem mouse, ou o navegador não deixou travar)
  const kx = (TECLAS.has('ArrowRight') ? 1 : 0) - (TECLAS.has('ArrowLeft') ? 1 : 0), ky = (TECLAS.has('ArrowUp') ? 1 : 0) - (TECLAS.has('ArrowDown') ? 1 : 0);
  if (IN.olhaX || kx) camVira = null;
  if (camVira !== null) {
    const d = Math.atan2(Math.sin(camVira - P.yaw), Math.cos(camVira - P.yaw));
    P.yaw += d * Math.min(1, dt * 9);
    const pa = (PITCH[AJ.cam] || PITCH[3])[2]; P.pitch = lerp(P.pitch, pa, Math.min(1, dt * 9));
    if (Math.abs(d) < 0.01) camVira = null;
  }
  // dirigindo, a câmera vai pra trás do carro sozinha (mexeu nela, espera um segundo e meio)
  if (S.carro) {
    if (Math.abs(IN.olhaX) > 1e-4 || kx) S.camLivre = 1.5; else S.camLivre = Math.max(0, (S.camLivre || 0) - dt);
    if (!S.camLivre && S.carro.vel > 2) { const q = S.carro.ang + Math.PI, d = Math.atan2(Math.sin(q - P.yaw), Math.cos(q - P.yaw)); P.yaw += d * (1 - Math.exp(-dt * Math.min(4.5, 1 + S.carro.vel * 0.3))); }
  }
  P.yaw -= (IN.olhaX + kx * 2.4 * dt * 60 * 0.0042) * AJ.sens;
  const lim = PITCH[AJ.cam] || PITCH[3];
  P.pitch = clamp(P.pitch - (IN.olhaY - ky * 1.8 * dt * 60 * 0.0042) * AJ.sens * (AJ.inv ? -1 : 1), lim[0], lim[1]);
  IN.olhaX = IN.olhaY = 0;
  // as teclas de andar: valem sempre, até com o direcional na tela
  const temTecla = TECLAS_ANDA.some(k => TECLAS.has(k));
  if (!toqueOn || temTecla || andavaTecla) {
    andavaTecla = temTecla;
    IN.fz = (TECLAS.has('KeyW') ? 1 : 0) - (TECLAS.has('KeyS') ? 1 : 0);
    IN.fx = (TECLAS.has('KeyD') ? 1 : 0) - (TECLAS.has('KeyA') ? 1 : 0);
    IN.corre = TECLAS.has('ShiftLeft') || TECLAS.has('ShiftRight') ? false : true;   // o macaco corre por padrão; Shift anda devagar
    IN.pulaSeg = TECLAS.has('Space');
  }
}
function controles() {
  const app = $('#app'), cv = $('#c');
  const naoE = e => e.target.closest && e.target.closest('button, a, input, .tela, #mini');
  // --- mouse e teclado ---
  addEventListener('keydown', e => {
    if (modo !== 'jogo' && e.target.closest && e.target.closest('input')) return;
    const code = codigo(e); if (modo === 'jogo' && !e.metaKey && !e.ctrlKey && !e.altKey) ligaMesa(true);
    if (e.repeat && !['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) { if (code === 'Space') e.preventDefault(); return; }
    if (!e.metaKey) TECLAS.add(code);   // no Mac, tecla solta com o Cmd apertado não avisa que soltou
    if (modo === 'jogo') {
      if (code === 'Space') { IN.pula = true; e.preventDefault(); }
      if (code === 'Enter' && S.maq) { IN.pula = true; e.preventDefault(); return; }
      if (code === 'KeyE' || code === 'Enter') { faz(); e.preventDefault(); }
      if (code === 'KeyF' || code === 'KeyQ') IN.cipo = true;
      if (code === 'KeyV') { trocaCamera(AJ.cam === 3 ? 2 : AJ.cam === 2 ? 1 : 3); toast(NOME_CAM[AJ.cam], 1.2); }
      if (code === 'KeyM') abreMapa();
      if (code === 'Escape' && S.maq) { saiMaquina(); return; }
      if (code === 'Escape' || code === 'KeyP') pausa(true);
      if (code.startsWith('Arrow')) e.preventDefault();
    } else if (code === 'Escape') voltaDaTela();
  });
  addEventListener('keyup', e => { const code = codigo(e); TECLAS.delete(code); if (code === 'KeyF' || code === 'KeyQ') IN.cipo = false; });
  addEventListener('blur', () => { TECLAS.clear(); IN.cipo = false; IN.fx = IN.fz = 0; });
  document.addEventListener('pointerlockchange', () => {
    travado = document.pointerLockElement === cv; if (travado) jaTravou = true;
    // o Esc solta o mouse: na máquina ele só levanta do banquinho (trocar de aba pausa de verdade)
    if (!travado && modo === 'jogo' && S.maq && !semTrava && document.hasFocus()) { saiMaquina(); return; }
    if (!travado && modo === 'jogo' && !toqueOn && !semTrava) pausa(true);
  });
  // o navegador recusou travar o mouse: se nunca travou, é porque não deixa (aí olha arrastando); se já travou, é a espera de 1 s depois do Esc
  document.addEventListener('pointerlockerror', () => { if (jaTravou) return; semTrava = true; if (modo === 'jogo') toast('Arrasta com o mouse pra olhar. <b>F</b> segura o cipó.', 3.4); });
  const trava = travaMouse = () => { if (semTrava || toqueOn || travado || modo !== 'jogo') return; jaPediuTrava = true; try { const r = cv.requestPointerLock({ unadjustedMovement: false }); if (r && r.catch) r.catch(() => { if (!jaTravou) semTrava = true; }); } catch (e) { semTrava = true; } };
  app.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') ligaMesa();
    if (naoE(e)) return;
    if (e.pointerType === 'touch') { ligaToque(); return toqueDown(e); }
    if (modo !== 'jogo') return;
    Som.liga();
    if (!travado && !semTrava && !toqueOn) { trava(); return; }
    if (semTrava || toqueOn) { arrasto = { x: e.clientX, y: e.clientY, id: e.pointerId, b: e.button }; if (e.button === 2) IN.cipo = true; return; }
    if (e.button === 0 || e.button === 2) IN.cipo = true;
  });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') { ultToque = performance.now(); return toqueMove(e); }
    if (e.movementX || e.movementY) ligaMesa();
    if (modo !== 'jogo') return;
    if (travado) { IN.olhaX += e.movementX * 0.0022; IN.olhaY += e.movementY * 0.0022; }
    else if (arrasto && arrasto.id === e.pointerId && arrasto.b === 0) { IN.olhaX += (e.clientX - arrasto.x) * 0.0045; IN.olhaY += (e.clientY - arrasto.y) * 0.0045; arrasto.x = e.clientX; arrasto.y = e.clientY; }
  });
  const solta = e => {
    if (e.pointerType === 'touch') return toqueUp(e);
    if (arrasto && arrasto.id === e.pointerId) { if (arrasto.b === 2) IN.cipo = false; arrasto = null; return; }
    if (travado) IN.cipo = false;
  };
  addEventListener('pointerup', solta); addEventListener('pointercancel', solta);
  app.addEventListener('wheel', e => { if (modo !== 'jogo' || AJ.cam !== 3) return; AJ.dist = clamp(AJ.dist + Math.sign(e.deltaY) * 0.7, 4, 16); guardaAjustes(); }, { passive: true });
  app.addEventListener('contextmenu', e => { if (!e.target.closest('img')) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(true); });
  // --- os botões de toque ---
  const segura = (id, on, off) => {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (e.pointerType !== 'mouse') ligaToque(); b.classList.add('on'); vibra(10); on(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ok */ } });
    const fim = e => { b.classList.remove('on'); off && off(); };
    b.addEventListener('pointerup', fim); b.addEventListener('pointercancel', fim); b.addEventListener('lostpointercapture', fim);
  };
  segura('#t-cipo', () => { IN.cipo = true; Som.liga(); }, () => { IN.cipo = false; });
  segura('#t-pula', () => { IN.pula = true; IN.pulaSeg = true; }, () => { IN.pulaSeg = false; });
  segura('#t-cam', () => { camVira = S.p.rumo + Math.PI; Som.liga(); }, null);
  // o botão de ação responde no encostar (o clique do celular demora e às vezes escapa no meio do arrasto)
  segura('#t-acao', () => faz(), null);
  $('#b-cheia').addEventListener('click', telaCheia);
  $('#b-vira').addEventListener('click', () => { viraFora = true; GS.manual = 0; aplicaGiro(); confereVira(); });
  $('#b-gira-ja').addEventListener('click', () => { pedeSensor(); GS.manual = 90; GS.inv = false; viraFora = false; aplicaGiro(); confereVira(); });
  $('#b-gira').addEventListener('click', () => { GS.inv = !GS.inv; aplicaGiro(); toast('Virei a tela pro outro lado.', 1.6); });
  $('#b-empe').addEventListener('click', () => { viraFora = true; GS.manual = 0; GS.emPe = true; aplicaGiro(); confereVira(); });
  addEventListener('orientationchange', () => setTimeout(() => { aplicaGiro(); confereVira(); }, 250));
  addEventListener('resize', () => { aplicaGiro(); poeControles(); confereVira(); });
}
// o direcional que nasce onde o polegar encosta (metade esquerda) e o arrasto que olha (o resto)
const TQ = { stick: null, olhar: new Map() };
// apertou tecla ou mexeu o mouse: é computador, sai do modo celular (encostou o dedo, volta). O navegador às vezes
// jura que é celular num computador com tela de toque, e aí o jogo ficava preso no direcional, surdo pro teclado.
function ligaMesa(tecla) {
  if (!toqueOn || performance.now() - ultToque < 900) return;
  const fone = /iPhone|iPad|Android/i.test(navigator.userAgent);
  if (fone && !tecla) return;   // no celular de verdade, "mouse" é leitor de tela ou o navegador imitando: os botões ficam
  toqueOn = false; TQ.stick = null; TQ.olhar.clear(); IN.fx = IN.fz = 0; IN.corre = false; IN.pulaSeg = false; IN.cipo = false;
  if (celular && !fone) { celular = false; aplicaQualidade(); }
  if (!GS.sensor) GS.manual = 0;
  $('#toque').hidden = true; hudAnt = {}; aplicaGiro(); poeControles(); confereVira(); textosInicio();
  if (modo === 'jogo') { toast('<b>WASD anda</b>, o mouse gira a câmera.', 2.4); if (tecla) travaMouse(); }
}
function ligaToque() {
  ultToque = performance.now();
  if (toqueOn) return;
  toqueOn = true;
  if (modo === 'jogo') { $('#toque').hidden = false; $('#dica').hidden = true; hudAnt = {}; poeControles(); confereVira(); }
  textosInicio();
}
// onde o direcional descansa: no canto de baixo à esquerda, longe da borda do celular (a barra de gesto do sistema)
function restoStick() {
  const k = AJ.bt || 1, cs = getComputedStyle($('#app'));
  const sl = parseFloat(cs.getPropertyValue('--sl')) || 0, sb = parseFloat(cs.getPropertyValue('--sb')) || 0;
  const kk = k * (VH() <= 340 ? 0.78 : VH() <= 460 ? 0.88 : 1);
  return [sl + 34 + 72 * kk, VH() - sb - 30 - 72 * kk];
}
function poeControles() {
  const t = $('#toque'), k = AJ.bt || 1;
  t.style.setProperty('--k', String(k * (VH() <= 340 ? 0.78 : VH() <= 460 ? 0.88 : 1)));
  if (!TQ.stick) { const [x, y] = restoStick(); $('#stick').style.transform = `translate(${x}px,${y}px)`; }
  $('#b-cheia').hidden = !(toqueOn && document.fullscreenEnabled && !document.fullscreenElement && modo === 'jogo' && !GIRO.a);
  $('#b-gira').hidden = !(GIRO.a && modo === 'jogo');
  let olhou = false; try { olhou = !!localStorage.getItem('maoleve-olhou'); } catch (x) { /* ok */ }
  if (olhou) $('#t-olhar').classList.add('some');
}
// tela cheia (onde o navegador deixa): some com a barra do navegador e trava deitado
function telaCheia() {
  const el = document.documentElement;
  const r = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
  if (r && r.then) r.then(() => { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* ok */ } poeControles(); }).catch(() => toast('O navegador não deixou pôr em tela cheia.', 2));
}
document.addEventListener('fullscreenchange', () => poeControles());
// o celular em pé: pede pra deitar (dá pra jogar em pé mesmo, se a pessoa quiser)
let viraFora = false, viraOn = false;
function confereVira() {
  viraOn = toqueOn && modo === 'jogo' && !viraFora && !GIRO.a && innerHeight > innerWidth * 1.05;
  $('#vira').hidden = !viraOn;
  if (viraOn) { IN.fx = IN.fz = 0; IN.cipo = false; }
  const be = $('#b-empe'); if (be) be.hidden = !GIRO.a;
}
// vibrar de leve no toque (onde o celular deixa; o iPhone não deixa)
function vibra(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* ok */ } }
// ---- o giro: o sensor diz pra que lado o celular deitou; a página em pé, o jogo gira 90 graus pra esse lado ----
// O sinal do sensor muda de aparelho pra aparelho (o iPhone mede ao contrário do Android): quando a tela tá
// virada pro alto (o z), ele mesmo diz o sinal certo; quase em pé, vale o do aparelho.
const GS = { sensor: false, quer: 0, cand: 0, desde: 0, manual: 0, inv: false, emPe: false, sinal: /iPhone|iPad|iPod/i.test(navigator.userAgent) ? -1 : 1, ligado: false };
function noSensor(e) {
  const g = e.accelerationIncludingGravity; if (!g || g.x == null || g.y == null) return;
  const s = g.z != null && Math.abs(g.z) > 3 ? Math.sign(g.z) : GS.sinal, x = g.x * s, y = g.y * s;
  GS.sensor = true;
  let c = GS.cand;
  if (Math.abs(x) > 5.5 && Math.abs(x) > Math.abs(y) * 1.5) c = x > 0 ? 90 : -90;
  else if (Math.abs(y) > 6 && Math.abs(y) > Math.abs(x) * 1.5) c = 0;
  const agora = performance.now();
  if (c !== GS.cand) { GS.cand = c; GS.desde = agora; }
  if (c !== GS.quer && agora - GS.desde > 300) { GS.quer = c; if (c) { GS.manual = 0; GS.emPe = false; } aplicaGiro(); confereVira(); }
}
function pedeSensor() {
  if (GS.ligado || !celular) return;
  const liga = () => { if (GS.ligado) return; GS.ligado = true; addEventListener('devicemotion', noSensor); };
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) DeviceMotionEvent.requestPermission().then(r => { if (r === 'granted') liga(); }).catch(() => {});
    else liga();
  } catch (e) { /* ok */ }
}
function giroAlvo() {
  if (!celular || innerHeight <= innerWidth * 1.05) return 0;   // a página já deitou sozinha (ou é computador)
  const a = GS.sensor && GS.quer ? GS.quer : GS.emPe ? 0 : GS.manual;
  return GS.inv ? -a : a;
}
// as bordas seguras (o entalhe, a barra de gesto) são da tela de verdade: no jogo girado, cada uma vai pra outro lado
function bordas() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.appendChild(d); const c = getComputedStyle(d), r = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(v => parseFloat(v) || 0); d.remove();
  return r;
}
function aplicaGiro() {
  const a = giroAlvo(), app = $('#app'), st = app.style, mudou = a !== GIRO.a;
  GIRO.a = a;
  const be = $('#b-empe'); if (be) be.hidden = !a;
  if (a) {
    const [t, r, b, l] = bordas(), W = innerWidth, H = innerHeight;
    Object.assign(st, { inset: 'auto', left: '0', top: '0', width: H + 'px', height: W + 'px', transformOrigin: '0 0', transform: a === 90 ? `translate(${W}px,0) rotate(90deg)` : `translate(0,${H}px) rotate(-90deg)` });
    // a = 90: a esquerda do jogo é o alto da tela; a = -90: é o pé da tela
    const [sl, sti, sr, sb] = a === 90 ? [t, r, b, l] : [b, l, t, r];
    st.setProperty('--sl', sl + 'px'); st.setProperty('--st', sti + 'px'); st.setProperty('--sr', sr + 'px'); st.setProperty('--sb', sb + 'px');
  } else if (mudou) {
    for (const k of ['inset', 'left', 'top', 'width', 'height', 'transformOrigin', 'transform']) st[k] = '';
    for (const k of ['--sl', '--st', '--sr', '--sb']) st.removeProperty(k);
  }
  document.documentElement.classList.toggle('girado', !!a);
  if (mudou) {
    if (TQ.stick) { TQ.stick = null; IN.fx = IN.fz = 0; IN.corre = false; $('#stick').classList.remove('on', 'corre'); $('#stick i').style.transform = ''; }
    TQ.olhar.clear();
    if (renderer) aplicaTamanho();
    poeControles();
    if (modo === 'mapa' && typeof desenhaMapaGrande === 'function') desenhaMapaGrande();
  }
}
function toqueDown(e) {
  if (modo !== 'jogo') return;
  Som.liga();
  const [ex, ey] = pt(e);
  if (!TQ.stick && ex < VW() * 0.45) {
    // perto do direcional, o polegar pega ele onde ele tá; longe, o direcional vai até o polegar
    const [rx, ry] = restoStick(), perto = Math.hypot(ex - rx, ey - ry) < 86 * (AJ.bt || 1);
    const x0 = perto ? rx : ex, y0 = perto ? ry : clamp(ey, 90, VH() - 60);
    TQ.stick = { id: e.pointerId, x0, y0 };
    const s = $('#stick'); s.style.transform = `translate(${x0}px,${y0}px)`; s.classList.add('on');
    toqueMove(e);
  } else { TQ.olhar.set(e.pointerId, { x: ex, y: ey }); $('#t-olhar').classList.add('some'); try { localStorage.setItem('maoleve-olhou', '1'); } catch (x) { /* ok */ } }
}
function toqueMove(e) {
  if (modo !== 'jogo') return;
  const [ex, ey] = pt(e);
  if (TQ.stick && TQ.stick.id === e.pointerId) {
    const raio = 56 * (AJ.bt || 1);
    let dx = (ex - TQ.stick.x0) / raio, dy = (ey - TQ.stick.y0) / raio;
    if (Math.hypot(dx, dy) < 0.12) dx = dy = 0;   // a zona morta: o polegar parado não anda
    const L = Math.hypot(dx, dy); if (L > 1.25) { dx *= 1.25 / L; dy *= 1.25 / L; }
    IN.fx = clamp(dx, -1, 1); IN.fz = clamp(-dy, -1, 1);
    const corria = IN.corre; IN.corre = L > 0.95;
    if (IN.corre && !corria) vibra(6);
    $('#stick').classList.toggle('corre', IN.corre);
    $('#stick i').style.transform = `translate(${dx * 42 * (AJ.bt || 1)}px,${dy * 42 * (AJ.bt || 1)}px)`;
    return;
  }
  const o = TQ.olhar.get(e.pointerId);
  if (o) { IN.olhaX += (ex - o.x) * 0.0058; IN.olhaY += (ey - o.y) * 0.0058; o.x = ex; o.y = ey; }
}
function toqueUp(e) {
  if (TQ.stick && TQ.stick.id === e.pointerId) { TQ.stick = null; IN.fx = IN.fz = 0; IN.corre = false; const s = $('#stick'); s.classList.remove('on', 'corre'); $('#stick i').style.transform = ''; poeControles(); }
  TQ.olhar.delete(e.pointerId);
}

// ---------- abrir: texturas, cidade, gente, luz, e a câmera voando em volta do Centro ----------
function carregando(txt, f) { $('#c-txt').textContent = txt; $('#c-barra').style.width = Math.round(f * 100) + '%'; }
async function inicia() {
  try {
    const teste = document.createElement('canvas').getContext('webgl2');
    if (!teste) throw new Error('webgl2');
    const mq = matchMedia('(prefers-reduced-motion: reduce)'); reduz = mq.matches; mq.addEventListener && mq.addEventListener('change', e => { reduz = e.matches; });
    leAjustes();
    renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    celular = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-hover: hover) and (any-pointer: fine)').matches);
    if (celular) toqueOn = true;
    if (celular && !(typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission)) pedeSensor();
    prI = celular ? 3 : 5; nivelAuto = celular ? 1 : 2;
    carregando('Esperando as letras…', 0.03);
    await Promise.race([Promise.all([document.fonts.load('400 40px Bungee'), document.fonts.load('800 30px Rubik'), document.fonts.load('700 30px Rubik')]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    const FRASES = ['Pintando a casca dos ipês…', 'Peneirando a terra roxa…', 'Secando o capim…', 'Lixando os bancos…', 'Penteando o macaco…', 'Costurando as roupas…', 'Abrindo as flores…', 'Polindo as marmitas…', 'Assentando o concreto…', 'Levantando as fachadas…', 'Asfaltando as ruas…', 'Varrendo as calçadas…', 'Desenhando o petit-pavé do Calçadão…', 'Queimando as telhas…', 'Pintando a pista do Zerão…', 'Enchendo o Igapó…'];
    T = await assaTexturas((i, n) => carregando(FRASES[i - 1] || 'Quase…', 0.05 + i / n * 0.55));
    carregando('Levantando Londrina…', 0.62); await new Promise(r => setTimeout(r, 0));
    matsGente(T);
    await carregaRamos();
    cena = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(70, VW() / VH(), 0.06, 1700);
    cena.add(camera);
    cid = montaCidade(cena, T);
    montaLonge();
    carregando('Acordando o bando…', 0.8); await new Promise(r => setTimeout(r, 0));
    sol = new THREE.DirectionalLight('#FFFFFF', 3); sol.castShadow = true;
    sol.shadow.mapSize.set(celular ? 1024 : 2048, celular ? 1024 : 2048);
    Object.assign(sol.shadow.camera, { near: 10, far: 420, left: -42, right: 42, top: 42, bottom: -42 });
    sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.06; sol.shadow.radius = 2.5;
    cena.add(sol, sol.target);
    lua = new THREE.DirectionalLight('#A9B4CC', 0); cena.add(lua, lua.target);
    hemi = new THREE.HemisphereLight('#B8C8F0', '#6A4030', 0.5); cena.add(hemi);
    montaPraticas();
    mac3 = fazMacaco({ marca: true }); mac3.rotation.order = 'YXZ'; mac3.traverse(o => { if (o.isMesh) o.castShadow = true; }); cena.add(mac3);
    mac3Ficha = fazMacaco();
    bracos = fazBracos(); camera.add(bracos);
    cipo3 = fazCipo(); cena.add(cipo3);
    petal = petalas(celular ? 700 : 1400); poei = poeira(celular ? 300 : 600); vaga = vagalumes(celular ? 200 : 360); est = new Estouros(1500);
    cena.add(petal, poei, vaga, est.pts);
    ceu = new Ceu(renderer); pos = new Pos(renderer);
    refl = new Reflexo(renderer, NIVEL_AGUA); refl.prepara(LUGARES.igapo.agua); refl.prepara(LUGARES.igapo.lag);
    // na terceira pessoa, quando um prédio passa na frente do macaco, ele aparece em silhueta rosa
    cenaX = new THREE.Scene();
    cenaX.overrideMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.35, 0.8), depthTest: false, depthWrite: false, transparent: true, opacity: 0.75, ...MISTURA });
    marcaPersonagem(cenaX.overrideMaterial);
    pos.depois = () => {
      if (!mac3.visible || window.__mao.semXray || !tampado) return;
      const pai = mac3.parent; cenaX.add(mac3); renderer.render(cenaX, camera); pai.add(mac3);
    };
    montaMundo();
    carregando('Espalhando o capim…', 0.9); await new Promise(r => setTimeout(r, 0));
    ESP.n = espalha(); poeOclusores();
    S = { tempoReal: 0, demo: true, p: novoMacaco(0, 0, 0), vis: [], fatos: {} };
    novoDia(true);
    aplicaQualidade();
    camera3(1 / 60); luzes(0.35); ceu.ambiente(cena, true);
    carregando('Abrindo a cidade…', 0.94); await new Promise(r => setTimeout(r, 0));
    renderer.compile(cena, camera);
    controles(); telas();
    $('#carrega').hidden = true;
    telaInicio();
    requestAnimationFrame(quadro);
    window.__mao.pronto = true;
  } catch (e) {
    console.error(e);
    const c = $('#carrega'); c.classList.add('erro');
    $('#c-txt').innerHTML = e && e.message === 'webgl2' ? 'Esse navegador não abriu o 3D.<br>Tenta no Chrome ou no Safari atualizado.' : 'A cidade não abriu.<br>Recarrega a página pra tentar de novo.';
    window.__mao.erro = String(e && e.stack || e);
  }
}
inicia();
