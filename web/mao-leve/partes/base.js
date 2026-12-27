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
      const pisado = sstep(0.1, 0.42, d2 - d1), pedra = 0;
      const n = f(u, v), mm = m(u, v), qq = q(u, v);
      let col = mix3(A, B, n * 0.8 + mm * 0.2 + (qq - 0.5) * 0.5);
      col = mix3(col, P, pedra * 0.3);
      col = mix3(col, A, (1 - pisado) * 0.05);
      const h = n * 0.5 + pisado * 0.015 + mm * 0.15;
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
    const f = fbmT(51, 64, 2), g = fbmT(52, 4, 3);
    return [256, (u, v) => {
      const fio = f(u, v * 0.12);
      const n = g(u, v);
      const k = 0.55 + fio * 0.6 + n * 0.15;
      return [k, k * 0.96, k * 0.92, fio, 0.62 + (1 - fio) * 0.25, 0];
    }, 3.0];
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
        const refl = 0.16 + (1 - fy) * 0.18 + (s2 - 0.5) * 0.05;
        return [refl * 0.8, refl * 0.85, refl * 1.05, 0.1, 0.08, 0, acesa[(iy * 8 + ix) % 64].map(c => c * (0.75 + n * 0.5))];
      }
      const k = (moldura ? 0.62 : laje ? 0.74 : 0.86) + (n - 0.5) * 0.12;
      return [k, k, k, moldura ? 0.6 : laje ? 0.8 : 0.7 + n * 0.1, 0.82, 0, [0, 0, 0]];
    }, 2.0];
  },
  asfalto: () => {
    const f = fbmT(121, 6, 4), g = fbmT(122, 64, 1), t = fbmT(123, 3, 3);
    return [512, (u, v) => {
      const n = f(u, v), pedra = Math.pow(g(u, v), 5), mancha = sstep(0.55, 0.75, t(u, v));
      const k = 0.17 + n * 0.08 + pedra * 0.25 - mancha * 0.05;
      return [k * 1.05, k, k * 1.02, n * 0.3 + pedra * 0.5, 0.88 - mancha * 0.25, 0];
    }, 1.4];
  },
  // calçada de placa de concreto de 50 cm, com a junta e o desgaste
  calcada: () => {
    const f = fbmT(131, 4, 4), c = celulas(16, 132);
    return [256, (u, v) => {
      const fx = (u * 4) % 1, fy = (v * 4) % 1, junta = Math.min(fx, 1 - fx, fy, 1 - fy) < 0.03;
      const n = f(u, v), [d1] = c(u, v);
      const k = junta ? 0.42 : 0.72 + n * 0.12 - sstep(0.1, 0.0, d1) * 0.08;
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
      const k = preto ? 0.1 + pedra * 0.06 : 0.84 + pedra * 0.1;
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
async function assaTexturas(passo) {
  const T = {}, nomes = Object.keys(RECEITAS);
  for (let i = 0; i < nomes.length; i++) {
    const [tam, fn, forca] = RECEITAS[nomes[i]]();
    T[nomes[i]] = forno(tam, fn, forca);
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
  if (o.aoForca !== undefined) m.aoMapIntensity = o.aoForca;
  return m;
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
