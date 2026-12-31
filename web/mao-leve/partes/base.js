// ===== base: as contas, o sorteio e as texturas PBR feitas na hora =====
// O three.js vem do jsdelivr numa versão travada. Nada de imagem baixada: toda textura (casca, terra roxa,
// capim seco, madeira, pelo, tecido, flor, metal, água) é desenhada aqui, com cor, relevo (normal) e
// aspereza (roughness), e vai pro material PBR do jeito que um artista faria no Substance.
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const V0 = () => new THREE.Vector3();
// o giro: quando o celular deita e a página não gira junto (no app do Claude, ou com a rotação travada), o jogo
// gira ele mesmo 90 graus. Aí a largura e a altura do jogo são as da tela trocadas, e o toque (que vem nas
// coordenadas da tela) precisa ser traduzido pro jogo girado. Tudo que mede a tela passa por aqui.
const GIRO = { a: 0 };
const VW = () => GIRO.a ? innerHeight : innerWidth;
const VH = () => GIRO.a ? innerWidth : innerHeight;
function pt(e) { const x = e.clientX, y = e.clientY; return GIRO.a === 90 ? [y, innerWidth - x] : GIRO.a === -90 ? [innerHeight - y, x] : [x, y]; }

// sorteio que sempre dá o mesmo resultado pra mesma semente (a tarde do dia é igual pra todo mundo)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashS(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// a data de Brasília (UTC-3, sem horário de verão desde 2019): o dia muda na mesma hora pra todo mundo
function hojeBR() {
  const d = new Date(Date.now() - 3 * 3600e3);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() };
}
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const dd = n => String(n).padStart(2, '0');
const reais = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');

// ---- ruído que emenda nas bordas (pra textura repetir sem costura) ----
function campo(per, seed) {
  const r = rng(seed), g = new Float32Array(per * per);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    let xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    xi = ((xi % per) + per) % per; yi = ((yi % per) + per) % per;
    const x1 = (xi + 1) % per, y1 = (yi + 1) % per;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = g[yi * per + xi], b = g[yi * per + x1], c = g[y1 * per + xi], d = g[y1 * per + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// fbm emendável: u e v de 0 a 1, base = quantas células na primeira oitava
function fbmT(seed, base, oct) {
  const fs = [];
  for (let o = 0; o < oct; o++) fs.push(campo(base << o, seed + o * 101));
  return (u, v) => {
    let s = 0, a = 0.5, t = 0;
    for (let o = 0; o < oct; o++) { const p = base << o; s += fs[o](u * p, v * p) * a; t += a; a *= 0.5; }
    return s / t;
  };
}
// células (Worley) emendáveis: pedrinha, placa de casca, cacho de flor
function celulas(n, seed) {
  const r = rng(seed), px = new Float32Array(n * n), py = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { px[i] = (i % n + r()) / n; py[i] = (Math.floor(i / n) + r()) / n; }
  return (u, v) => {
    const gx = Math.floor(u * n), gy = Math.floor(v * n);
    let d1 = 9, d2 = 9, id = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const cx = gx + dx, cy = gy + dy;
      const ox = cx < 0 ? -1 : cx >= n ? 1 : 0, oy = cy < 0 ? -1 : cy >= n ? 1 : 0;
      const k = ((cy + n) % n) * n + ((cx + n) % n);
      const ddx = px[k] + ox - u, ddy = py[k] + oy - v, d = Math.sqrt(ddx * ddx + ddy * ddy) * n;
      if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
    }
    return [d1, d2, id];
  };
}

// ---- o forno das texturas ----
// fn(u, v) devolve [r, g, b, altura, aspereza, metal] (cor em 0..1, sRGB). Sai cor + normal + ORM
// (oclusão no R, aspereza no G, metal no B, que é como o three lê roughnessMap e metalnessMap).
let ANISO = 4;
function forno(tam, fn, forca = 2.5) {
  const n = tam * tam, cor = new Uint8Array(n * 4), orm = new Uint8Array(n * 4), nor = new Uint8Array(n * 4), alt = new Float32Array(n);
  let emi = null;
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const i = y * tam + x, s = fn((x + 0.5) / tam, (y + 0.5) / tam);
    if (s.length > 6) { if (!emi) emi = new Uint8Array(n * 4); const e = s[6]; emi[i * 4] = clamp(e[0], 0, 1) * 255; emi[i * 4 + 1] = clamp(e[1], 0, 1) * 255; emi[i * 4 + 2] = clamp(e[2], 0, 1) * 255; emi[i * 4 + 3] = 255; }
    cor[i * 4] = clamp(s[0], 0, 1) * 255; cor[i * 4 + 1] = clamp(s[1], 0, 1) * 255; cor[i * 4 + 2] = clamp(s[2], 0, 1) * 255; cor[i * 4 + 3] = 255;
    alt[i] = s[3];
    orm[i * 4 + 1] = clamp(s[4], 0.02, 1) * 255; orm[i * 4 + 2] = clamp(s[5] || 0, 0, 1) * 255; orm[i * 4 + 3] = 255;
  }
  // normal pela diferença da altura dos vizinhos, e a oclusão pela altura (o fundo da fenda fica escuro)
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const i = y * tam + x;
    const l = alt[y * tam + (x - 1 + tam) % tam], r = alt[y * tam + (x + 1) % tam];
    const d = alt[((y - 1 + tam) % tam) * tam + x], u = alt[((y + 1) % tam) * tam + x];
    let nx = (l - r) * forca * tam / 64, ny = (d - u) * forca * tam / 64, nz = 1;
    const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
    nor[i * 4] = (nx * 0.5 + 0.5) * 255; nor[i * 4 + 1] = (ny * 0.5 + 0.5) * 255; nor[i * 4 + 2] = (nz * 0.5 + 0.5) * 255; nor[i * 4 + 3] = 255;
    orm[i * 4] = clamp(0.55 + alt[i] * 0.6, 0, 1) * 255;
  }
  const tex = (dados, srgb) => {
    const t = new THREE.DataTexture(dados, tam, tam, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = ANISO;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: tex(cor, true), normalMap: tex(nor, false), orm: tex(orm, false), emissiveMap: emi ? tex(emi, true) : null };
}
const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// as faixas da trim sheet (de baixo pra cima, em v), com folga entre elas pro mipmap não misturar
const TRIM_FAIXAS = { terreo: [0.01, 0.21], esc: [0.23, 0.39], res: [0.41, 0.57], set: [0.59, 0.75], corn: [0.77, 0.87], lisa: [0.89, 0.99] };
// o ruído feito uma vez numa grade menor e só consultado depois: a fachada em 1024 não quadruplica o tempo de abrir
function grade(fn, n) { const a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) a[y * n + x] = fn((x + 0.5) / n, (y + 0.5) / n); return (u, v) => a[(((v % 1 + 1) % 1) * n | 0) * n + (((u % 1 + 1) % 1) * n | 0)]; }
const RECEITAS = {
  // casca de árvore: fendas em pé, placas e um líquen cinza (o líquen de verdade puxa pro verde; aqui não)
  casca: () => {
    const f = fbmT(11, 4, 5), g = fbmT(12, 2, 3), c = celulas(10, 13);
    const A = hex('#5B3A28'), B = hex('#7E5640'), L = hex('#B7ADA6');
    return [512, (u, v) => {
      const w = g(u, v);
      const fen = Math.abs(Math.sin((u + 0.18 * (f(u * 0.5, v) - 0.5)) * Math.PI * 12));
      const [d1, d2] = c(u, v * 0.5 + w * 0.2);
      const placa = sstep(0.0, 0.25, d2 - d1);
      const h = Math.pow(fen, 0.35) * 0.7 + placa * 0.2 + f(u, v) * 0.25;
      let col = mix3(A, B, f(u * 2, v * 2) * 0.8 + h * 0.3);
      const lq = sstep(0.62, 0.72, f(u + 0.31, v + 0.17)) * 0.55;
      col = mix3(col, L, lq);
      return [col[0] * (0.55 + h * 0.5), col[1] * (0.55 + h * 0.5), col[2] * (0.55 + h * 0.5), h, 0.88 + (1 - h) * 0.1, 0];
    }, 3.2];
  },
  // a terra roxa da trilha: o vermelho de Londrina, com pedrisco e marca de pé
  terra: () => {
    const f = fbmT(21, 3, 5), c = celulas(26, 22), m = fbmT(23, 6, 3), q = fbmT(24, 2, 3);
    const A = hex('#6E2C1E'), B = hex('#A04A31'), P = hex('#A87660');
    return [512, (u, v) => {
      const [d1, d2, id] = c(u, v);
      // sem pedrisco: visto de cima, cada pedrinha virava um botão na trilha; a terra fica só com o pisado (as células)
      const pedra = 0;
      const n = f(u, v), mm = m(u, v), qq = q(u, v);
      let col = mix3(A, B, n * 0.8 + mm * 0.2 + (qq - 0.5) * 0.5);
      col = mix3(col, P, pedra * 0.3);
      const h = n * 0.5 + mm * 0.15;
      return [col[0], col[1], col[2], h, 0.94, 0];
    }, 2.2];
  },
  // o chão fora da trilha: capim seco de fim de ano, dourado, com terra aparecendo
  capim: () => {
    const f = fbmT(31, 4, 5), g = fbmT(32, 16, 2), t = fbmT(33, 2, 3);
    const A = hex('#B0843E'), B = hex('#DDB25C'), T = hex('#8A4A2C');
    return [512, (u, v) => {
      const fio = Math.pow(Math.abs(Math.sin((u * 1 + g(u, v) * 0.3) * Math.PI * 64)), 6);
      const n = f(u, v), terra = sstep(0.58, 0.78, t(u, v));
      let col = mix3(A, B, n * 0.7 + fio * 0.35);
      col = mix3(col, T, terra * 0.35);
      return [col[0], col[1], col[2], n * 0.4 + fio * 0.5 - terra * 0.3, 0.96, 0];
    }, 2.0];
  },
  // o gramado de longe (praça, parque, canteiro): palha dourada sem listra nenhuma (listra fina vira zebra de longe),
  // manchas mais secas, pontinho de capim e terra aparecendo
  gramado: () => {
    const f = fbmT(171, 4, 4), g = fbmT(172, 12, 3), t = fbmT(173, 3, 3), c = celulas(48, 174);
    const A = hex('#A87C38'), B = hex('#D9AE5A'), T = hex('#8A4A2C');
    return [512, (u, v) => {
      const n = f(u, v), m = g(u, v), terra = sstep(0.62, 0.8, t(u, v));
      const [d1, , id] = c(u, v), tufo = sstep(0.22, 0.05, d1) * ((id * 131) % 3 === 0 ? 1 : 0.4);
      let col = mix3(A, B, n * 0.75 + (m - 0.5) * 0.35);
      col = mix3(col, T, terra * 0.3);
      const k = 1 - tufo * 0.14;
      return [col[0] * k, col[1] * k, col[2] * k, n * 0.35 + m * 0.2 + tufo * 0.06 - terra * 0.15, 0.96, 0];
    }, 1.4];
  },
  // tábua de banco e de portal: veio e emenda
  madeira: () => {
    const f = fbmT(41, 2, 4), g = fbmT(42, 8, 3);
    const A = hex('#6A3F24'), B = hex('#A0663A');
    return [256, (u, v) => {
      const veio = Math.sin((v * 6 + f(u * 0.3, v) * 2.5) * Math.PI * 6) * 0.5 + 0.5;
      const emenda = sstep(0.02, 0.0, Math.abs(((v * 4) % 1) - 0.5) - 0.48);
      let col = mix3(A, B, veio * 0.6 + g(u, v) * 0.4);
      const k = 1 - emenda * 0.7;
      return [col[0] * k, col[1] * k, col[2] * k, veio * 0.3 - emenda * 0.8, 0.72 + veio * 0.1, 0];
    }, 2.4];
  },
  // pelo do macaco: fio fino em pé, com ponta mais clara
  pelo: () => {
    // pelo de verdade: fio fino e curto em camadas (o de baixo mais escuro, a ponta mais clara), sem listra de madeira
    const f = fbmT(51, 64, 2), f2 = fbmT(53, 128, 2), g = fbmT(52, 4, 3);
    return [512, (u, v) => {
      const fio = f(u, v * 0.4) * 0.6 + f2(u, v * 0.5) * 0.4;
      const n = g(u, v), ponta = sstep(0.55, 0.85, fio);
      const k = 0.8 + (fio - 0.5) * 0.3 + (n - 0.5) * 0.18 + ponta * 0.1;
      return [k * 1.02, k * 0.97, k * 0.92, fio * 0.8 + n * 0.2, 0.7 + (1 - fio) * 0.2, 0];
    }, 1.6];
  },
  // tecido das roupas: trama
  tecido: () => {
    const f = fbmT(61, 8, 2);
    return [128, (u, v) => {
      const a = Math.sin(u * Math.PI * 64) * 0.5 + 0.5, b = Math.sin(v * Math.PI * 64) * 0.5 + 0.5;
      const h = (((u * 32) | 0) + ((v * 32) | 0)) % 2 ? a : b;
      const k = 0.85 + h * 0.15 + (f(u, v) - 0.5) * 0.1;
      return [k, k, k, h, 0.86, 0];
    }, 1.2];
  },
  // flor do ipê: cachos que viram relevo na copa (a cor vem do vértice, a textura só clareia e escurece)
  flor: () => {
    const c = celulas(14, 71), f = fbmT(72, 4, 3);
    return [256, (u, v) => {
      const [d1, d2] = c(u, v);
      const cacho = sstep(0.55, 0.05, d1);
      const borda = sstep(0.0, 0.12, d2 - d1);
      const n = f(u, v);
      const k = 0.72 + cacho * 0.3 + n * 0.1 - (1 - borda) * 0.25;
      return [k, k, k, cacho * 0.8 + n * 0.2, 0.62, 0];
    }, 3.0];
  },
  // metal riscado (marmita, poste, chave)
  metal: () => {
    const f = fbmT(81, 4, 4), g = fbmT(82, 64, 1);
    return [256, (u, v) => {
      const risco = Math.pow(g(u * 0.05, v), 8);
      const n = f(u, v);
      const k = 0.78 + n * 0.12;
      return [k, k, k * 1.02, risco * 0.2, 0.28 + n * 0.25 + risco * 0.3, 1];
    }, 1.0];
  },
  // concreto do portal e do pé do banco
  concreto: () => {
    const f = fbmT(91, 6, 5), c = celulas(30, 92);
    return [256, (u, v) => {
      const [d1] = c(u, v), n = f(u, v), poro = sstep(0.12, 0.0, d1);
      const k = 0.66 + n * 0.2 - poro * 0.2;
      return [k, k * 0.97, k * 0.95, n * 0.5 - poro * 0.5, 0.9, 0];
    }, 1.6];
  },
  // fachada de prédio: 8 vãos de 4 m por 8 andares de 3,2 m (o bloco repete a cada 32 x 25,6 m).
  // A janela é vidro liso (reflete o céu) e um terço delas acende de noite, cada uma num tom
  fachada: () => {
    const f = fbmT(111, 8, 3), g = fbmT(112, 32, 2), rr = rng(113);
    const acesa = []; for (let i = 0; i < 64; i++) acesa.push(rr() < 0.34 ? (rr() < 0.75 ? [1, 0.72, 0.42] : [0.85, 0.9, 1]) : [0, 0, 0]);
    return [512, (u, v) => {
      const bx = u * 8, by = v * 8, ix = Math.floor(bx), iy = Math.floor(by), fx = bx - ix, fy = by - iy;
      const jan = fx > 0.2 && fx < 0.8 && fy > 0.24 && fy < 0.78;
      const moldura = !jan && fx > 0.16 && fx < 0.84 && fy > 0.2 && fy < 0.82;
      const laje = fy < 0.06;
      const n = f(u, v), s2 = g(u, v);
      if (jan) {
        const refl = 0.4 + (1 - fy) * 0.08 + (s2 - 0.5) * 0.06;
        return [refl * 0.9, refl * 0.94, refl * 1.06, 0.1, 0.05, 0.92, acesa[(iy * 8 + ix) % 64].map(c => c * (0.75 + n * 0.5))];
      }
      const k = (moldura ? 0.62 : laje ? 0.74 : 0.86) + (n - 0.5) * 0.12;
      return [k, k, k, moldura ? 0.6 : laje ? 0.8 : 0.7 + n * 0.1, 0.82, 0, [0, 0, 0]];
    }, 2.0];
  },
  // a trim sheet das fachadas: uma textura só, em faixas horizontais, e o prédio é montado escolhendo a faixa de cada
  // pedaço (o térreo de loja, o andar de escritório, o residencial de veneziana, o dos anos 70 de pastilha, a cornija
  // e a empena lisa). A faixa repete na horizontal (8 vãos de 3,2 m por volta) e cada andar pega o seu deslocamento:
  // o prédio inteiro sai de uma textura de 512 px, com a janela acesa de noite variando de andar pra andar.
  trim: () => {
    const f = grade(fbmT(141, 8, 3), 256), g = grade(fbmT(142, 4, 3), 128), rr = rng(143), pas = grade(fbmT(144, 64, 1), 256), FX = Object.keys(TRIM_FAIXAS);
    const acesa = []; for (let i = 0; i < 64; i++) acesa.push(rr() < 0.36 ? (rr() < 0.72 ? [1, 0.72, 0.42] : [0.86, 0.9, 1]) : [0, 0, 0]);
    const loja = []; for (let i = 0; i < 8; i++) loja.push(rr() < 0.75);
    const toldo = [[0.86, 0.22, 0.28], [0.25, 0.42, 0.86], [0.95, 0.72, 0.2], [0.62, 0.3, 0.75], [0.88, 0.4, 0.2], [0.2, 0.2, 0.24], [0.9, 0.5, 0.62], [0.3, 0.55, 0.9]];
    const F = TRIM_FAIXAS;
    return [512, (u, v) => {
      const n = f(u, v), sz = g(u, v);
      const bx = u * 8, ix = Math.floor(bx) % 8, fx = bx - Math.floor(bx);
      const faixa = FX.find(k => v >= F[k][0] - 0.005 && v < F[k][1] + 0.005) || 'lisa';
      const [v0, v1] = F[faixa], fy = clamp((v - v0) / (v1 - v0), 0, 1);
      const parede = (k0, rug) => { const k = k0 + (n - 0.5) * 0.1 - sstep(0.62, 0.9, sz) * 0.06 * (1 - fy); return [k, k * 0.99, k * 0.98, 0.6 + n * 0.08, rug, 0, [0, 0, 0]]; };
      const vidro = (lit, a) => { const r2 = 0.4 + (1 - fy) * 0.08 + (n - 0.5) * 0.06; return [r2 * 0.9, r2 * 0.94, r2 * 1.06, 0.2, 0.05, 0.92, lit.map(c => c * (a || 1) * 0.7 * (0.75 + n * 0.5))]; };
      if (faixa === 'terreo') {
        if (fy < 0.06) return [0.32, 0.3, 0.3, 0.7, 0.8, 0, [0, 0, 0]];                       // o rodapé de granito
        if (fy > 0.95) return parede(0.8, 0.8);
        if (fy > 0.78) {   // o letreiro: a placa na cor da loja com quatro ou cinco letras grossas
          const c = toldo[(ix + 3) % 8], placa = fx > 0.08 && fx < 0.92 && fy > 0.8 && fy < 0.93;
          const lx = (fx - 0.16) / 0.68, letra = placa && lx > 0 && lx < 1 && fy > 0.83 && fy < 0.9 && (lx * 5 % 1) < 0.72;
          if (letra) return [0.97, 0.95, 0.9, 0.7, 0.5, 0, loja[ix] ? [0.9, 0.7, 0.45] : [0, 0, 0]];
          if (placa) return [c[0] * 0.9 + 0.08, c[1] * 0.9 + 0.08, c[2] * 0.9 + 0.08, 0.62, 0.45, 0, [0, 0, 0]];
          return parede(0.86, 0.8);
        }
        if (fy > 0.64) { const c = toldo[ix], lista = (fx * 4 | 0) % 2 ? c : [0.95, 0.93, 0.9], borda = fy < 0.67; const k = borda ? 0.82 : 1; return [lista[0] * k, lista[1] * k, lista[2] * k, 0.75 + Math.sin(fx * 25.1) * 0.06 - (borda ? 0.1 : 0), 0.85, 0, [0, 0, 0]]; }   // o toldo listrado (com a beira dobrada)
        const porta = ix % 4 === 1 && fx > 0.3 && fx < 0.7;
        const montante = Math.abs(fx - 0.5) > 0.47 || (!porta && Math.abs(fx - 0.5) < 0.012) || fy < 0.09 || Math.abs(fy - 0.52) < 0.012;
        if (montante) return [0.18, 0.17, 0.18, 0.62, 0.4, 0.6, [0, 0, 0]];
        // a vitrine: o reflexo do céu em cima, a prateleira com a mercadoria colorida embaixo
        if (!porta && fy < 0.3 && fy > 0.14) { const c = toldo[(ix * 5 + (fx * 7 | 0)) % 8], k = 0.35 + (n - 0.5) * 0.2; return [c[0] * k, c[1] * k, c[2] * k, 0.4, 0.5, 0, loja[ix] ? [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3] : [0, 0, 0]]; }
        return vidro(loja[ix] ? [0.62, 0.48, 0.32] : [0, 0, 0], porta ? 0.6 : 1);
      }
      if (faixa === 'esc') {
        if (fy < 0.3 || fy > 0.94) return parede(0.84, 0.82);
        if (Math.abs((fx * 2 % 1) - 0.5) > 0.47 || Math.abs(fy - 0.33) < 0.025) return [0.3, 0.3, 0.33, 0.62, 0.35, 0.7, [0, 0, 0]];
        return vidro(acesa[(ix * 3) % 64]);
      }
      if (faixa === 'res') {
        const jan = fx > 0.22 && fx < 0.78 && fy > 0.28 && fy < 0.86;
        if (fy > 0.22 && fy < 0.28 && fx > 0.18 && fx < 0.82) return [0.9, 0.88, 0.85, 0.75, 0.6, 0, [0, 0, 0]];   // o peitoril
        if (!jan) return parede(fx > 0.18 && fx < 0.82 && fy > 0.24 && fy < 0.9 ? 0.74 : 0.86, 0.85);
        if (fy > 0.6) { const ripa = (fy * 40 | 0) % 2; const k = ripa ? 0.78 : 0.64; return [k, k * 0.96, k * 0.9, 0.55 + ripa * 0.05, 0.7, 0, [0, 0, 0]]; }   // a veneziana meio fechada
        return vidro(acesa[(ix * 5 + 1) % 64]);
      }
      if (faixa === 'set') {
        const jan = fx > 0.15 && fx < 0.85 && fy > 0.18 && fy < 0.86, mold = !jan && fx > 0.1 && fx < 0.9 && fy > 0.13 && fy < 0.9;
        if (mold) return [0.36, 0.26, 0.2, 0.75, 0.5, 0, [0, 0, 0]];                       // a esquadria marrom grossa
        if (jan) return Math.abs(fx - 0.5) < 0.015 ? [0.36, 0.26, 0.2, 0.7, 0.5, 0, [0, 0, 0]] : vidro(acesa[(ix * 7 + 2) % 64]);
        const px = (u * 8 * 14) % 1, py = (fy * 12) % 1, rej = px < 0.12 || py < 0.12;     // a pastilha
        const k = rej ? 0.6 : 0.8 + (pas(u, v) - 0.5) * 0.18;
        return [k, k * 0.98, k * 0.96, rej ? 0.4 : 0.55, rej ? 0.9 : 0.3, 0, [0, 0, 0]];
      }
      if (faixa === 'corn') {
        if (fy < 0.3) { const dente = (fx * 16 % 1) < 0.55; const k = dente ? 0.9 : 0.62; return [k, k, k * 0.98, dente ? 0.8 : 0.5, 0.8, 0, [0, 0, 0]]; }   // os dentículos
        if (fy < 0.36 || (fy > 0.86 && fy < 0.92)) return [0.66, 0.65, 0.64, 0.55, 0.8, 0, [0, 0, 0]];
        return parede(0.9, 0.8);
      }
      // a empena lisa, com a mancha de chuva escorrendo
      const esc2 = sstep(0.5, 0.9, f(u * 0.5, v * 0.1)) * 0.1;
      return parede(0.86 - esc2, 0.88);
    }, 2.2];
  },
  asfalto: () => {
    // asfalto gasto: o grão miúdo da brita (células pequenas e redondas, não quadradinho), a trinca fina e a mancha de óleo
    const f = fbmT(121, 6, 4), c = celulas(96, 122), t = fbmT(123, 3, 3), tr = fbmT(124, 5, 4);
    return [512, (u, v) => {
      const n = f(u, v), [d1, , id] = c(u, v), brita = sstep(0.32, 0.1, d1) * (0.4 + ((id * 9301) % 1) * 0.6);
      const mancha = sstep(0.58, 0.78, t(u, v)), trinca = sstep(0.018, 0.0, Math.abs(tr(u, v) - 0.5));
      const k = 0.42 + n * 0.05 + brita * 0.06 - mancha * 0.06 - trinca * 0.05;   // asfalto gasto é cinza-chumbo, não preto
      return [k * 1.06, k * 1.0, k * 0.97, n * 0.25 + brita * 0.22 - trinca * 0.4, 0.9 - mancha * 0.3, 0];
    }, 1.6];
  },
  // calçada de placa de concreto de 50 cm, com a junta e o desgaste
  calcada: () => {
    const f = fbmT(131, 4, 4), c = celulas(16, 132);
    return [256, (u, v) => {
      const fx = (u * 4) % 1, fy = (v * 4) % 1, junta = Math.min(fx, 1 - fx, fy, 1 - fy) < 0.014;
      const n = f(u, v), [d1] = c(u, v), pl = ((Math.floor(u * 4) * 7 + Math.floor(v * 4) * 13) % 5) / 5;
      const k = junta ? 0.5 : 0.62 + pl * 0.08 + n * 0.12 - sstep(0.1, 0.0, d1) * 0.08;
      return [k * 1.02, k * 0.97, k * 0.92, junta ? 0 : 0.6 + n * 0.2, 0.9, 0];
    }, 1.6];
  },
  // o petit-pavé do Calçadão de Londrina: os elos de corrente, preto no branco, um passando por dentro do outro
  pave: () => {
    const f = fbmT(141, 32, 2);
    return [512, (u, v) => {
      const lin = Math.floor(v * 4), off = lin % 2 ? 0.5 : 0, x = (u * 4 + off) % 1, y = (v * 4) % 1;
      const ext = Math.max(Math.abs(x - 0.5) / 0.42, Math.abs(y - 0.5) / 0.3), elo = ext < 1 && ext > 0.62;
      const barra = Math.abs(y - 0.5) < 0.09 && (x < 0.12 || x > 0.88);
      const preto = elo || barra;
      const pedra = f(u * 3, v * 3), junta = pedra < 0.32;
      const k = preto ? 0.2 + pedra * 0.08 : 0.66 + pedra * 0.12;
      return [junta ? k * 0.7 : k, junta ? k * 0.68 : k * 0.98, junta ? k * 0.66 : k * 0.95, junta ? 0 : 0.5 + pedra * 0.3, 0.7, 0];
    }, 2.6];
  },
  // telha de barro, fileira por fileira
  telha: () => {
    const f = fbmT(151, 4, 3);
    return [256, (u, v) => {
      const fy = (v * 8) % 1, fil = Math.floor(v * 8), fx = (u * 8 + (fil % 2) * 0.5) % 1;
      const onda = Math.pow(Math.sin(fx * Math.PI), 0.6), sobra = sstep(0.0, 0.15, fy);
      const n = f(u, v), h = onda * 0.7 * sobra + n * 0.2;
      const k = 0.6 + onda * 0.35 * sobra + (n - 0.5) * 0.2;
      return [0.72 * k, 0.32 * k, 0.18 * k, h, 0.7, 0];
    }, 2.4];
  },
  // a pista de corrida do Zerão: borracha vermelha com as raias brancas
  pista: () => {
    const f = fbmT(161, 32, 2);
    return [256, (u, v) => {
      const raia = Math.abs(((u * 6) % 1) - 0.5) > 0.47, n = f(u, v);
      const k = 0.7 + n * 0.3;
      return raia ? [0.92, 0.9, 0.88, 0.5, 0.6, 0] : [0.62 * k, 0.2 * k, 0.16 * k, n * 0.5, 0.82, 0];
    }, 1.4];
  },
  // água do lago: só o relevo (as ondas), a cor sai do céu refletido
  agua: () => {
    const f = fbmT(101, 4, 4);
    return [256, (u, v) => { const n = f(u, v); return [0.3, 0.4, 0.6, n, 0.06, 0]; }, 1.8];
  },
};
// ---- mesh quantization: a posição vira Int16 (relativa ao centro da malha, com a escala no objeto), a normal
// vira Int8 e a cor do vértice Uint8. Cada vértice sai de 44 pra 20 bytes na memória da placa de vídeo.
const QUANT = { antes: 0, depois: 0, malhas: 0 };
function quantiza(mesh) {
  const g = mesh.geometry; if (!g || g.userData.quantizada) return mesh;
  g.computeBoundingBox();
  const b = g.boundingBox, c = b.getCenter(V0()), t = b.getSize(V0()), s = Math.max(t.x, t.y, t.z) / 2 || 1;
  const bytes = () => Object.values(g.attributes).reduce((a, x) => a + x.array.byteLength, 0) + (g.index ? g.index.array.byteLength : 0);
  QUANT.antes += bytes();
  const p = g.attributes.position.array, n = p.length / 3, qp = new Int16Array(n * 3);
  for (let i = 0; i < n; i++) { qp[i * 3] = Math.round((p[i * 3] - c.x) / s * 32767); qp[i * 3 + 1] = Math.round((p[i * 3 + 1] - c.y) / s * 32767); qp[i * 3 + 2] = Math.round((p[i * 3 + 2] - c.z) / s * 32767); }
  g.setAttribute('position', new THREE.BufferAttribute(qp, 3, true));
  if (g.attributes.normal) { const a = g.attributes.normal.array, q = new Int8Array(a.length); for (let i = 0; i < a.length; i++) q[i] = Math.round(clamp(a[i], -1, 1) * 127); g.setAttribute('normal', new THREE.BufferAttribute(q, 3, true)); }
  if (g.attributes.color) { const a = g.attributes.color.array, q = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) q[i] = Math.round(clamp(a[i], 0, 1) * 255); g.setAttribute('color', new THREE.BufferAttribute(q, 3, true)); }
  mesh.position.copy(c); mesh.scale.setScalar(s); mesh.updateMatrixWorld();
  g.boundingBox = null; g.computeBoundingBox(); g.computeBoundingSphere();
  g.userData.quantizada = true;
  QUANT.depois += bytes(); QUANT.malhas++;
  return mesh;
}

// ---- object pooling: o que nasce e morre toda hora (balão de fala, número que sobe, rede, guarda) não é criado de
// novo: volta pra uma fila e é reusado. Sem lixo pro coletor de memória, sem engasgo no meio da perseguição.
class Pool {
  constructor(cria, reseta) { this.livres = []; this.cria = cria; this.reseta = reseta; this.criados = 0; this.reusados = 0; }
  pega() { const o = this.livres.pop(); if (o) { this.reusados++; return o; } this.criados++; return this.cria(); }
  solta(o) { if (this.reseta) this.reseta(o); this.livres.push(o); }
}
const POOLS = {};

// ---- mexer no shader do three sem perder o que outro já mexeu ----
// ---- a sujeira de cidade: o tempo, a chuva e o pé das pessoas ----
// Textura que se repete é o que mais denuncia jogo. Por cima dela vai um ruído grande no mundo (não na textura):
// no chão, a mancha de óleo, o encardido e o desbotado em placas de dezenas de metros; na parede, o respingo
// escuro do pé (a chuva que bate e volta), o escorrido vertical que desce das janelas e o encardido de cima.
const RUIDO_SJ = /* glsl */`float hsj(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rsj(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hsj(i), hsj(i + vec2(1.0, 0.0)), f.x), mix(hsj(i + vec2(0.0, 1.0)), hsj(i + vec2(1.0, 1.0)), f.x), f.y); }
float fsj(vec2 p){ return rsj(p) * 0.55 + rsj(p * 2.07 + 13.1) * 0.3 + rsj(p * 4.3 + 7.7) * 0.15; }`;
function comSujeira(mat, tipo) {
  return encadeia(mat, sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoS;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMundoS = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoS;\n' + RUIDO_SJ)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (tipo !== 'parede' ? `
      { float m1 = fsj(vMundoS.xz * 0.045), m2 = fsj(vMundoS.xz * 0.21 + 31.0), m3 = rsj(vMundoS.xz * 1.3);
        float enc = smoothstep(0.35, 0.8, m1) * 0.22 + smoothstep(0.55, 0.85, m2) * 0.16;   // o encardido em manchas grandes
        float oleo = smoothstep(0.72, 0.9, fsj(vMundoS.xz * 0.33 + 77.0)) * 0.18;            // a mancha escura e lisinha
        diffuseColor.rgb *= (1.0 - (enc + oleo) * ${tipo === 'asfalto' ? '0.55' : '1.0'}) * (0.94 + m3 * 0.1);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))), smoothstep(0.3, 0.7, m1) * 0.25);
        roughnessFactor = clamp(roughnessFactor - oleo * 2.2, 0.08, 1.0); }` : `
      { float h = vMundoS.y, al = vMundoS.x + vMundoS.z;
        float pe = (1.0 - smoothstep(0.0, 1.4 + rsj(vec2(al * 0.4, 3.0)) * 0.9, h)) * 0.32;          // o respingo do pé
        float esc = smoothstep(0.55, 0.95, fsj(vec2(al * 1.1, h * 0.045))) * smoothstep(0.0, 6.0, h) * 0.2; // o escorrido
        float cima = smoothstep(0.6, 0.9, fsj(vec2(al * 0.06, h * 0.02) + 9.0)) * 0.12;
        diffuseColor.rgb *= 1.0 - pe - esc - cima;
        roughnessFactor = clamp(roughnessFactor + pe * 0.3, 0.0, 1.0); }`));
  }, 'sujeira-' + tipo);
}
function encadeia(mat, fn, chave) {
  const a = mat.onBeforeCompile, k0 = mat.userData.chaveShader || '';
  mat.onBeforeCompile = (sh, r) => { if (a && a !== THREE.Material.prototype.onBeforeCompile) a.call(mat, sh, r); fn(sh); };
  mat.userData.chaveShader = k0 + '|' + chave;
  mat.customProgramCacheKey = () => mat.userData.chaveShader;
  mat.needsUpdate = true;
  return mat;
}
// ---- a translucidez (subsurface scattering barato): a luz do sol atravessa a folha fina, a orelha e a beira do pelo ----
// Quem olha contra o sol vê a copa acender por dentro (a parte de trás, que o sol bate, empresta a cor pra frente),
// e o lado da sombra não fica preto: a luz "embrulha" um pouco (wrap lighting).
const SSS = { uni: { uSssDir: { value: new THREE.Vector3(0, 1, 0) }, uSssLuz: { value: new THREE.Color(1, 1, 1) } } };
function comSSS(mat, cor, forca) {
  mat.userData.sss = [cor, forca];
  return encadeia(mat, sh => {
    sh.uniforms.uSssDir = SSS.uni.uSssDir; sh.uniforms.uSssLuz = SSS.uni.uSssLuz;
    sh.uniforms.uSssCor = { value: new THREE.Color(cor) }; sh.uniforms.uSssForca = { value: forca };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSssDir, uSssLuz, uSssCor; uniform float uSssForca;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 Vs = normalize(vViewPosition), Ls = normalize(uSssDir);
        float atras = pow(clamp(dot(Vs, -Ls), 0.0, 1.0), 3.0);
        float embrulha = clamp(dot(-normal, Ls) * 0.6 + 0.4, 0.0, 1.0) * (1.0 - clamp(dot(normal, Ls), 0.0, 1.0));
        reflectedLight.directDiffuse += diffuseColor.rgb * uSssCor * uSssLuz * (atras * 0.85 + embrulha * 0.4) * uSssForca; }`);
  }, 'sss');
}
// ---- texturas de bump (só altura, em tons de cinza): o three tira o relevo da derivada delas na tela ----
function bumpTex(tam, fn, rep) {
  const px = new Uint8Array(tam * tam * 4);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) { const h = clamp(fn((x + 0.5) / tam, (y + 0.5) / tam), 0, 1) * 255, i = (y * tam + x) * 4; px[i] = px[i + 1] = px[i + 2] = h; px[i + 3] = 255; }
  const t = new THREE.DataTexture(px, tam, tam, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (rep) t.repeat.set(rep, rep);
  t.needsUpdate = true;
  return t;
}
const BUMP = {
  // os fios de cabelo: listras finas na direção do fio, com o fio solto atravessado de vez em quando
  fios: () => { const f = fbmT(501, 64, 2), g = fbmT(502, 4, 3); return bumpTex(256, (u, v) => 0.5 + (f(u * 0.25, v * 4) - 0.5) * 1.6 + (g(u, v) - 0.5) * 0.3, 3); },
  // a pele: poro, ruga fina e a dobra (a cara e a mão do macaco, o rosto do povo)
  rugas: () => { const f = fbmT(511, 24, 3), c = celulas(40, 512), r = fbmT(513, 6, 4); return bumpTex(256, (u, v) => { const [d1] = c(u, v); return 0.55 + (f(u, v) - 0.5) * 0.5 - sstep(0.12, 0.0, d1) * 0.25 - sstep(0.03, 0.0, Math.abs(r(u, v) - 0.5)) * 0.3; }, 2); },
};

async function assaTexturas(passo) {
  const T = {}; await carregaPbr(T);
  const nomes = Object.keys(RECEITAS).filter(k => !T[k] && k !== 'capim');
  for (let i = 0; i < nomes.length; i++) {
    const [tam, fn, forca] = RECEITAS[nomes[i]]();
    // a fachada em dobro: a esquadria deixa de ser um borrão grosso
    T[nomes[i]] = forno(nomes[i] === 'trim' ? tam * 2 : tam, fn, forca);
    passo && passo(i + 1, nomes.length);
    await new Promise(r => setTimeout(r, 0));   // deixa a barra andar entre uma e outra
  }
  return T;
}
// material PBR a partir da textura: cor, normal, aspereza e metal; rep = quantas vezes repete por metro
function pbr(T, k, o = {}) {
  const t = T[k];
  const clone = tx => { if (!tx) return null; if (!o.rep) return tx; const c = tx.clone(); c.repeat.set(o.rep[0], o.rep[1]); c.needsUpdate = true; return c; };
  const m = new THREE.MeshStandardMaterial({
    map: clone(t.map), normalMap: clone(t.normalMap), roughnessMap: clone(t.orm), metalnessMap: o.metal ? clone(t.orm) : null, aoMap: o.ao ? clone(t.orm) : null,
    color: o.cor !== undefined ? new THREE.Color(o.cor) : new THREE.Color(1, 1, 1),
    roughness: o.rough !== undefined ? o.rough : 1, metalness: o.metal ? 1 : 0,
    vertexColors: !!o.vc,
  });
  m.normalScale.set(o.ns || 1, o.ns || 1);
  if (o.emi && t.emissiveMap) { m.emissiveMap = clone(t.emissiveMap); m.emissive = new THREE.Color(1, 1, 1); m.emissiveIntensity = 0; }
  return comOrm(m, o.aoForca === undefined ? (t.foto ? 0.9 : 0.6) : o.aoForca, !o.metal);
}

// ---- juntar geometrias (o three tem isso nos exemplos; aqui é pequeno e não precisa importar mais nada) ----
function junta(geos) {
  const atrs = ['position', 'normal', 'uv', 'color'];
  let nv = 0, ni = 0;
  const gs = geos.map(g => (g.index ? g : soldaVertices(g, false)));
  gs.forEach(g => { nv += g.attributes.position.count; ni += g.index.count; });
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ni), arr = {};
  atrs.forEach(a => { if (gs.every(g => g.attributes[a])) arr[a] = new Float32Array(nv * gs[0].attributes[a].itemSize); });
  let ov = 0, oi = 0;
  gs.forEach(g => {
    Object.keys(arr).forEach(a => arr[a].set(g.attributes[a].array, ov * g.attributes[a].itemSize));
    const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[oi + i] = gi[i] + ov;
    ov += g.attributes.position.count; oi += gi.length;
  });
  Object.keys(arr).forEach(a => out.setAttribute(a, new THREE.BufferAttribute(arr[a], gs[0].attributes[a].itemSize)));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
// costura os vértices repetidos (a icosfera do three vem solta) pra dar normal macia depois de deformar
function soldaVertices(g, soPos = true) {
  const p = g.attributes.position, n = p.count, mapa = new Map(), novo = [], idx = new Uint32Array(n);
  const uv = g.attributes.uv;
  for (let i = 0; i < n; i++) {
    const k = soPos ? `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}` : 'i' + i;
    let j = mapa.get(k);
    if (j === undefined) { j = novo.length; mapa.set(k, j); novo.push(i); }
    idx[i] = j;
  }
  const out = new THREE.BufferGeometry();
  Object.keys(g.attributes).forEach(a => {
    if (soPos && a !== 'position' && a !== 'uv') return;
    const at = g.attributes[a], arr = new Float32Array(novo.length * at.itemSize);
    novo.forEach((src, j) => { for (let c = 0; c < at.itemSize; c++) arr[j * at.itemSize + c] = at.array[src * at.itemSize + c]; });
    out.setAttribute(a, new THREE.BufferAttribute(arr, at.itemSize));
  });
  if (!out.attributes.uv && uv) out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(novo.length * 2), 2));
  if (g.index) { const gi = g.index.array, o2 = new Uint32Array(gi.length); for (let i = 0; i < gi.length; i++) o2[i] = idx[gi[i]]; out.setIndex(new THREE.BufferAttribute(o2, 1)); }
  else out.setIndex(new THREE.BufferAttribute(idx, 1));
  if (!soPos && g.attributes.normal) return out;
  out.computeVertexNormals();
  return out;
}

// tubo afinando (galho, tronco, cipó, banana, rabo): pontos, raio de cada ponto, lados
function tubo(pts, raios, lados = 7, vRep = 1) {
  const n = pts.length, pos = [], nor = [], uv = [], ind = [];
  let T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3();
  const tan = i => new THREE.Vector3().subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
  T = tan(0);
  N.set(0, 0, 1); if (Math.abs(T.z) > 0.9) N.set(1, 0, 0);
  B.crossVectors(T, N).normalize(); N.crossVectors(B, T).normalize();
  let comp = 0;
  for (let i = 0; i < n; i++) {
    const t2 = tan(i);
    // transporte paralelo: gira o quadro do ponto anterior pro novo sentido, sem torcer o tubo
    const eixo = new THREE.Vector3().crossVectors(T, t2);
    if (eixo.lengthSq() > 1e-10) { const ang = Math.acos(clamp(T.dot(t2), -1, 1)); eixo.normalize(); N.applyAxisAngle(eixo, ang); B.applyAxisAngle(eixo, ang); }
    T = t2;
    if (i > 0) comp += pts[i].distanceTo(pts[i - 1]);
    for (let s = 0; s <= lados; s++) {
      const a = s / lados * TAU, c = Math.cos(a), sn = Math.sin(a);
      const nx = N.x * c + B.x * sn, ny = N.y * c + B.y * sn, nz = N.z * c + B.z * sn;
      pos.push(pts[i].x + nx * raios[i], pts[i].y + ny * raios[i], pts[i].z + nz * raios[i]);
      nor.push(nx, ny, nz);
      uv.push(s / lados, comp * vRep);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < lados; s++) {
    const a = i * (lados + 1) + s, b = a + lados + 1;
    ind.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  return g;
}
function curva(pts, n) { return new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n); }

// ruído 3D barato pra deformar copa e pedra (o mesmo ponto sempre dá o mesmo valor: não abre costura)
function ruido3(seed) {
  const P = new Uint8Array(512), r = rng(seed);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const h = (x, y, z) => P[P[P[x & 255] + (y & 255)] + (z & 255)] / 255;
  const f = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let xf = x - xi, yf = y - yi, zf = z - zi;
    xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), xf), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
      l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf), zf);
  };
  return (x, y, z, oct = 3) => { let s = 0, a = 0.5, t = 0, q = 1; for (let o = 0; o < oct; o++) { s += f(x * q, y * q, z * q) * a; t += a; a *= 0.5; q *= 2.03; } return s / t; };
}
const R3 = ruido3(7);
