// ---------- os jogos das máquinas do fliperama ----------
// Cada um é desenhado num canvas de 384 x 288 que vira a tela da máquina. Nada baixado: letra, bicho e som feitos aqui.
// Um jogo = { nome, meta, cores, novo(som) } e a partida = { pts, fim, passo(dt, E), pinta(x, t) }
// E = { x, y (direção segurada), px, py (acabou de apertar), b (acabou de apertar o botão), seg (segurando) }
const FW = 384, FH = 288;
// a letra de 5 x 7 de placar antigo, coluna por coluna (o bit de baixo é a linha de cima)
const LETRA5 = (() => { const o = {}; `A7E1111117E B7F49494936 C3E41414122 D7F4141413E E7F49494941 F7F09090901 G3E41415173 H7F0808087F I00417F4100 J2040413F01 K7F08142241 L7F40404040 M7F021C027F N7F0408107F O3E4141413E P7F09090906 Q3E4151215E R7F09192946 S2649494932 T03017F0103 U3F4040403F V1F2040201F W3F4038403F X6314081463 Y0304780403 Z6159494D43 03E5149453E 100427F4000 27249494946 32141494D33 41814127F10 52745454539 63C4A494931 74121110907 83649494936 9464949291E .0060600000 ,0050300000 !00005F0000 ?0201590906 :0036360000 -0808080808 +08083E0808 /2010080402 $242A7F2A12 (001C224100 )0041221C00 '0000070000 %2313086462 ^04027F0204 _1020 >08082A1C08 <081C2A0808`.split(' ').forEach(s => { if (s.length === 11) o[s[0]] = [0, 2, 4, 6, 8].map(i => parseInt(s.substr(1 + i, 2), 16)); }); o['~'] = [0x10, 0x20, 0x7F, 0x20, 0x10]; return o; })();
// escreve em maiúscula com acento de verdade. ^ ~ < > viram as setas do direcional
function letreiro(x, s, px, py, e = 2, cor = '#FFF3E3', al = 'c') {
  s = String(s).toUpperCase(); const L = s.length * 6 * e - e; let ox = Math.round(al === 'c' ? px - L / 2 : al === 'd' ? px - L : px); x.fillStyle = cor;
  for (const ch of s) {
    const d = ch.normalize('NFD'), g = LETRA5[d[0]], ac = d.charCodeAt(1);
    if (g) for (let c = 0; c < 5; c++) for (let l = 0; l < 7; l++) if (g[c] >> l & 1) x.fillRect(ox + c * e, py + l * e, e, e);
    const pt = { 0x301: [[3, -3], [2, -2]], 0x300: [[1, -3], [2, -2]], 0x302: [[1, -2], [2, -3], [3, -2]], 0x303: [[0, -2], [1, -3], [2, -2], [3, -3]], 0x327: [[2, 7], [1, 8]] }[ac];
    if (pt) for (const [a, b] of pt) x.fillRect(ox + a * e, py + b * e, e, e);
    ox += 6 * e;
  }
}
const ret = (x, a, b, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
// desenho de pixel: cada letra é uma cor da paleta
const PAL = { k: '#1B1416', w: '#FFF3E3', r: '#FF4F9A', y: '#F5C02E', o: '#FF7A3C', b: '#4A8BFF', m: '#8A4A2C', M: '#5B2E1C', c: '#B9AEB8', g: '#7C7080', l: '#B58CFF', s: '#E3B58C', v: '#D8342B', p: '#2C1A3A' };
function figura(x, linhas, px, py, e, esp) { linhas.forEach((l, j) => { for (let i = 0; i < l.length; i++) { const c = PAL[l[esp ? l.length - 1 - i : i]]; if (c) ret(x, px + i * e, py + j * e, e, e, c); } }); }
const MACAQUINHO = ['...MMMM...', '..MkMMkM..', '.sMssssMs.', '.sskssks s', '..ssssss..', '...skks...', '.MMMMMMMM.', 'M.MssssM.M', 's.MssssM.s', '..MMMMMM..', '..MM..MM..', '.sss..sss.'];
const POMBO = [['..cc......', '.ckcc.....', 'oyccccc...', '..llcccgg.', '..ccggggcc', '...ccccc..', '....o.o...'], ['..cc..gg..', '.ckcc.ggg.', 'oycccgggg.', '..llcccggc', '..cccccccc', '...ccccc..', '...o...o..']];

// ===== 1. SIMULADOR DE HUMANO: um dia comum, visto pelo macaco. Oito tarefas por dia, três paciências =====
const PELE_H = ['#E3B58C', '#8A5638', '#C98A5E', '#F0CDA8'];
function pessoaH(x, px, py, e, o = {}) {   // px = meio do corpo, py = o pé
  const p = (a, b, w, h, c) => ret(x, px + a * e, py + b * e, w * e, h * e, c), pele = o.pele || PELE_H[0], and = o.anda ? Math.sin(o.anda) * 2 : 0;
  p(-3 + Math.min(0, and), -7, 2.6, 6, '#3B3A5A'); p(0.6 + Math.max(0, and), -7, 2.6, 6, '#3B3A5A'); p(-4 + Math.min(0, and), -1, 3.6, 1, '#1B1416'); p(0.6 + Math.max(0, and), -1, 3.6, 1, '#1B1416');
  p(-4, -16, 8, 9, o.camisa || '#DCE4F5'); if (o.gravata !== false) { p(-0.6, -16, 1.4, 6, '#D8342B'); }
  const bb = o.braco || 0; p(-5.6, -16 - bb * 4, 1.8, 7, o.camisa || '#C5D0E8'); p(3.8, -16 - bb * 4, 1.8, 7, o.camisa || '#C5D0E8'); p(-5.6, -9.6 - bb * 8, 1.8, 1.6, pele); p(3.8, -9.6 - bb * 8, 1.8, 1.6, pele);
  p(-3.4, -24, 7, 8, pele); p(-3.8, -25.4, 7.8, 2.8, '#3A241C'); p(-3.8, -24, 1.2, 4, '#3A241C');
  const fecha = o.olho === undefined ? 1 : o.olho; p(-2, -20.6 + (1 - fecha), 1.4, Math.max(0.35, 1.6 * fecha), '#1B1416'); p(1.2, -20.6 + (1 - fecha), 1.4, Math.max(0.35, 1.6 * fecha), '#1B1416');
  if (o.triste) { p(-1, -17.4, 2.6, 0.7, '#8A3A30'); p(-1.7, -17, 0.8, 0.7, '#8A3A30'); p(1.5, -17, 0.8, 0.7, '#8A3A30'); } else p(-1, -17.6, 2.6, 0.8, '#8A3A30');
}
const TAREFAS_H = [
  { h: '06:00', nome: 'ACORDAR', faz: 'APERTA SEM PARAR!',
    ini: (g, d) => { g.n = 0; g.tot = Math.min(16, 9 + d * 2); },
    passo: (g, dt, E, som) => { if (E.b) { g.n++; som(300 + g.n * 40, 0.05); } g.n = Math.max(0, g.n - dt * 0.6); return g.n >= g.tot - 0.5 ? 1 : 0; },
    pinta: (x, g, t) => { ret(x, 0, 60, FW, 228, '#2B2547'); ret(x, 270, 80, 70, 60, '#F5A04A'); ret(x, 302, 80, 6, 60, '#4A3A6A'); ret(x, 270, 107, 70, 6, '#4A3A6A'); const k = g.n / g.tot; ret(x, 50, 220, 230, 26, '#8A4A2C'); ret(x, 56, 196, 220, 26, '#DCE4F5'); ret(x, 46, 168, 10, 80, '#5B2E1C');
      x.save(); x.translate(110, 214); x.rotate(-Math.PI / 2 * (1 - k)); pessoaH(x, 0, 0, 3.4, { olho: k, camisa: '#B58CFF', gravata: false }); x.restore(); ret(x, 60 + 70 * k, 200, 216 - 70 * k, 30, '#4A8BFF'); ret(x, 60 + 70 * k, 200, 216 - 70 * k, 6, '#7FB0FF');
      const q = Math.sin(t * 50) * 3; ret(x, 306 + q, 200, 44, 30, '#D8342B'); ret(x, 311 + q, 205, 34, 18, '#1B1416'); letreiro(x, '6:00', 328 + q, 208, 1, '#FF7A3C'); for (let i = 0; i < 3; i++) letreiro(x, 'Z', 130 + i * 20, 120 - i * 16 - k * 20, 2 + i * 0, '#B58CFF'); ret(x, 60, 262, 264, 12, '#1B1416'); ret(x, 62, 264, 260 * k, 8, '#F5C02E'); } },
  { h: '07:10', nome: 'PEGAR O BUSÃO', faz: 'APERTA NA PORTA!',
    ini: (g, d) => { g.x = FW + 30; g.v = 190 + d * 34; g.ok = 0; },
    passo: (g, dt, E, som) => { if (g.ok) { g.x -= g.v * dt * 1.4; return g.x < -260 ? g.ok : 0; } g.x -= g.v * dt; if (E.b) { const porta = g.x + 54; if (Math.abs(porta - 130) < 24) { g.ok = 1; som(660, 0.12); } else { som(120, 0.2, 'sawtooth'); return -1; } } return g.x < -120 ? -1 : 0; },
    pinta: (x, g, t) => { ret(x, 0, 60, FW, 140, '#F2B27A'); for (let i = 0; i < 9; i++) ret(x, i * 46 - 4, 100 + (i * 37 % 40), 38, 120, i % 2 ? '#C77A5A' : '#A85F4E'); ret(x, 0, 236, FW, 52, '#3A343C'); ret(x, 0, 226, FW, 12, '#B9AEB8'); for (let i = 0; i < 8; i++) ret(x, i * 54, 262, 30, 4, '#F5C02E');
      ret(x, 104, 140, 4, 88, '#4A3A4A'); ret(x, 92, 130, 28, 18, '#4A8BFF'); letreiro(x, '302', 106, 135, 1); if (!g.ok) pessoaH(x, 132, 234, 2.6, { braco: 1 });
      const b = g.x, y = 138; ret(x, b, y, 220, 92, '#F4EDE4'); ret(x, b, y + 54, 220, 16, '#FF4F9A'); ret(x, b + 6, y + 12, 32, 32, '#2C3A5A'); for (let i = 0; i < 4; i++) ret(x, b + 82 + i * 34, y + 12, 28, 30, '#2C3A5A'); ret(x, b + 42, y + 8, 26, 80, g.ok ? '#8A5638' : '#1B1416'); ret(x, b + 53, y + 8, 3, 80, '#B9AEB8'); [40, 176].forEach(o => { ret(x, b + o - 4, y + 82, 30, 18, '#1B1416'); ret(x, b + o + 5, y + 87, 12, 8, '#B9AEB8'); }); letreiro(x, 'CENTRO LOTADO', b + 140, y + 1, 1, '#1B1416'); } },
  { h: '08:00', nome: 'BATER PONTO', faz: 'PARA NO ROSA!',
    ini: (g, d) => { g.a = 0; g.v = 2.3 + d * 0.5; g.z = 0.22 + Math.random() * 0.56; g.l = Math.max(0.07, 0.12 - d * 0.012); },
    passo: (g, dt, E, som) => { g.a += dt * g.v; g.p = 0.5 - Math.cos(g.a) * 0.5; if (E.b) { const ok = Math.abs(g.p - g.z) < g.l; som(ok ? 880 : 120, 0.15, ok ? 'square' : 'sawtooth'); return ok ? 1 : -1; } return 0; },
    pinta: (x, g) => { ret(x, 0, 60, FW, 228, '#3A4466'); ret(x, 112, 84, 160, 110, '#B9AEB8'); ret(x, 122, 94, 140, 46, '#1B1416'); letreiro(x, '08:00', 192, 106, 3, '#FF7A3C'); ret(x, 140, 150, 104, 8, '#1B1416'); ret(x, 168, 140, 48, 30, '#FFF3E3'); letreiro(x, 'PONTO', 192, 176, 2, '#3A4466'); pessoaH(x, 320, 270, 3.6); ret(x, 32, 222, 250, 30, '#1B1416'); ret(x, 36, 226, 242, 22, '#5A5470'); ret(x, 36 + 242 * (g.z - g.l), 226, 242 * g.l * 2, 22, '#FF4F9A'); ret(x, 34 + 242 * (g.p || 0), 218, 5, 38, '#F5C02E'); } },
  { h: '09:30', nome: 'RESPONDER E-MAIL', faz: 'FAZ AS SETAS!',
    ini: (g, d) => { g.s = Array.from({ length: Math.min(8, 4 + d) }, () => '^~<>'[Math.random() * 4 | 0]); g.i = 0; },
    passo: (g, dt, E, som) => { const a = E.py < 0 ? '^' : E.py > 0 ? '~' : E.px < 0 ? '<' : E.px > 0 ? '>' : ''; if (a) { if (a === g.s[g.i]) { g.i++; som(440 + g.i * 70, 0.06); if (g.i >= g.s.length) return 1; } else { som(120, 0.2, 'sawtooth'); return -1; } } return 0; },
    pinta: (x, g, t) => { ret(x, 0, 60, FW, 228, '#4A4466'); ret(x, 60, 78, 264, 140, '#1B1416'); ret(x, 68, 86, 248, 124, '#DCE4F5'); ret(x, 68, 86, 248, 16, '#4A8BFF'); letreiro(x, 'CAIXA DE ENTRADA (9999)', 192, 90, 1, '#FFF3E3'); ['URGENTE', 'URGENTISSIMO', 'RE: RE: RE: RE:'].forEach((s, i) => { ret(x, 76, 110 + i * 17, 232, 13, '#FFF3E3'); letreiro(x, s, 82, 113 + i * 17, 1, '#D8342B', 'e'); }); const n = g.s.length, l = Math.min(34, 232 / n); g.s.forEach((s, i) => { const a = 192 - n * l / 2 + i * l; ret(x, a + 2, 168, l - 4, 32, i < g.i ? '#B58CFF' : i === g.i ? '#F5C02E' : '#3A4466'); letreiro(x, s, a + l / 2, 177, 2, i === g.i ? '#1B1416' : '#FFF3E3'); }); ret(x, 172, 218, 40, 18, '#1B1416'); ret(x, 40, 236, 304, 52, '#8A4A2C'); ret(x, 110, 244, 164, 18, '#B9AEB8'); for (let i = 0; i < 12; i++) ret(x, 114 + i * 13.3, 247 + ((t * 14 | 0) % 12 === i ? 2 : 0), 10, 5, '#5A5470'); } },
  { h: '12:00', nome: 'ALMOÇAR EM 12 MINUTOS', faz: 'PEGA 4 COMIDAS!',
    ini: (g, d) => { g.x = 192; g.n = 0; g.c = []; g.t = 0; g.d = d; },
    passo: (g, dt, E, som) => { g.x = clamp(g.x + E.x * 250 * dt, 34, 350); g.t -= dt; if (g.t <= 0) { g.t = 0.5 - Math.min(0.15, g.d * 0.03); g.c.push({ x: clamp(g.x + (Math.random() - 0.5) * 230, 40, 344), y: 56, k: Math.random() * 3 | 0 }); } for (const c of g.c) { c.y += (150 + g.d * 20) * dt; if (!c.foi && c.y > 222 && c.y < 246 && Math.abs(c.x - g.x) < 34) { c.foi = 1; g.n++; som(500 + g.n * 120, 0.07); } } g.c = g.c.filter(c => !c.foi && c.y < 300); return g.n >= 4 ? 1 : 0; },
    pinta: (x, g) => { ret(x, 0, 60, FW, 228, '#7A3A4A'); for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) ret(x, i * 32, 60 + j * 32, 32, 32, '#8A4656'); for (const c of g.c) { if (c.k === 0) { ret(x, c.x - 8, c.y, 16, 12, '#E08A2E'); ret(x, c.x - 5, c.y - 6, 10, 6, '#E08A2E'); ret(x, c.x - 2, c.y - 10, 4, 4, '#F5B85A'); } else if (c.k === 1) { ret(x, c.x - 12, c.y, 24, 10, '#FFF3E3'); ret(x, c.x - 12, c.y + 4, 24, 6, '#5B2E1C'); } else { ret(x, c.x - 10, c.y - 3, 20, 5, '#F5C02E'); ret(x, c.x - 10, c.y + 2, 20, 5, '#D8342B'); ret(x, c.x - 10, c.y + 7, 20, 5, '#F5C02E'); } } ret(x, g.x - 34, 238, 68, 14, '#B9AEB8'); ret(x, g.x - 30, 234, 60, 6, '#FFF3E3'); pessoaH(x, g.x, 318, 3.4, { braco: 1 }); letreiro(x, g.n + '/4', 350, 70, 3, '#F5C02E', 'd'); } },
  { h: '15:00', nome: 'REUNIÃO', faz: 'NÃO DORME!', aguenta: true,
    ini: (g, d) => { g.o = 0.7; g.q = 0.42 + d * 0.06; },
    passo: (g, dt, E, som) => { g.o -= g.q * dt; if (E.b) { g.o = Math.min(1, g.o + 0.17); som(240 + g.o * 300, 0.04); } return g.o <= 0 ? -1 : 0; },
    pinta: (x, g, t) => { ret(x, 0, 60, FW, 228, '#3E3A5A'); ret(x, 210, 74, 150, 88, '#FFF3E3'); letreiro(x, 'SINERGIA', 285, 80, 1, '#1B1416'); [22, 34, 30, 48, 60].forEach((h, i) => ret(x, 226 + i * 26, 150 - h, 18, h, i % 2 ? '#FF4F9A' : '#4A8BFF')); pessoaH(x, 352, 226, 3, { pele: PELE_H[1], camisa: '#F4EDE4', braco: (Math.sin(t * 9) + 1) / 2 }); letreiro(x, ['BLA', 'BLA BLA', 'BLA BLA BLA'][(t * 3 | 0) % 3], 310, 66 + 100, 1, '#F5C02E'); pessoaH(x, 110, 268, 5, { olho: clamp(g.o, 0, 1) }); ret(x, 0, 236, FW, 52, '#8A4A2C'); ret(x, 0, 236, FW, 6, '#A85F3C'); ret(x, 200, 250, 150, 16, '#1B1416'); ret(x, 203, 253, 144 * clamp(g.o, 0, 1), 10, g.o < 0.3 ? '#D8342B' : '#F5C02E'); letreiro(x, 'OLHO ABERTO', 275, 272, 1); } },
  { h: '18:00', nome: 'FUGIR DO BOLETO', faz: 'DESVIA!', aguenta: true,
    ini: (g, d) => { g.x = 192; g.c = []; g.t = 0.2; g.d = d; },
    passo: (g, dt, E, som) => { g.x = clamp(g.x + E.x * 230 * dt, 20, 364); g.t -= dt; if (g.t <= 0) { g.t = 0.44 - Math.min(0.2, g.d * 0.035); g.c.push({ x: Math.random() < 0.45 ? g.x : 20 + Math.random() * 344, y: 50, v: 130 + Math.random() * 60 + g.d * 16 }); } for (const c of g.c) { c.y += c.v * dt; if (c.y > 196 && c.y < 270 && Math.abs(c.x - g.x) < 25) { som(110, 0.25, 'sawtooth'); return -1; } } g.c = g.c.filter(c => c.y < 300); return 0; },
    pinta: (x, g, t) => { ret(x, 0, 60, FW, 228, '#5A2A4A'); ret(x, 0, 268, FW, 20, '#3A1A30'); for (const c of g.c) { ret(x, c.x - 15, c.y - 10, 30, 22, '#FFF3E3'); ret(x, c.x - 12, c.y - 7, 14, 2, '#5A5470'); for (let i = 0; i < 9; i++) if (i % 3 !== 1) ret(x, c.x - 12 + i * 2.7, c.y + 2, 1.6, 7, '#1B1416'); letreiro(x, '$', c.x + 9, c.y - 8, 1, '#D8342B'); } pessoaH(x, g.x, 270, 2.6, { anda: t * 14, triste: true, braco: 0.8 }); } },
  { h: '23:00', nome: 'DORMIR', faz: 'NÃO ENCOSTA EM NADA!', aguenta: true,
    ini: g => { g.t = 0; }, passo: (g, dt, E, som) => { g.t += dt; if (g.t > 0.45 && (E.b || E.px || E.py)) { som(110, 0.25, 'sawtooth'); return -1; } return 0; },
    pinta: (x, g, t) => { ret(x, 0, 60, FW, 228, '#14122A'); ret(x, 50, 220, 230, 26, '#3A2230'); ret(x, 56, 196, 220, 26, '#5A5A80'); x.save(); x.translate(110, 214); x.rotate(-Math.PI / 2); pessoaH(x, 0, 0, 3.4, { olho: g.t > 1.2 ? 0.9 : 0, camisa: '#5A4A8A', gravata: false, pele: '#8A7080' }); x.restore(); ret(x, 60, 200, 216, 30, '#2A3A70'); if (g.t > 1) { const q = Math.sin(t * 60) * 2; ret(x, 296 + q, 176, 42, 64, '#1B1416'); ret(x, 300 + q, 181, 34, 52, '#7FB0FF'); ret(x, 120, 84, 236, 46, '#FFF3E3'); letreiro(x, g.t < 2.4 ? '1 MENSAGEM NOVA' : 'O CHEFE DIGITANDO...', 238, 92, 2 - (g.t >= 2.4), '#1B1416'); letreiro(x, 'APERTA PRA VER!', 238, 114, 1, '#D8342B'); } } },
];
const PENSA_H = ['HUMANO TROCA SOL POR PLANILHA.', 'HUMANO PAGA PRA MORAR. ESTRANHO.', 'HUMANO TEM POLEGAR E USA PRA BOLETO.', 'HUMANO ACORDA CANSADO DE DORMIR.', 'HUMANO NÃO COÇA NINGUÉM. TRISTE.', 'HUMANO ESPERA SEXTA. SEXTA ACABA.'];
const ERRO_H = ['PERDEU A HORA', 'FOI ANDANDO', 'DESCONTADO', 'CAIU NO SPAM', 'FICOU COM FOME', 'RONCOU ALTO', 'PAGOU COM JUROS', 'VIROU A NOITE'];
function novoHumano(som) {
  const g = { pts: 0, fim: false, dia: 1, i: 0, vida: 3, fase: 'avisa', t: 0, m: {} }, dura = () => Math.max(2.6, 5 * Math.pow(0.88, g.dia - 1));
  g.tarefa = () => TAREFAS_H[g.i]; g.dura = dura;
  g.passo = (dt, E) => {
    g.t += dt; const T = TAREFAS_H[g.i];
    if (g.fase === 'avisa') { if (g.t > (g.dia === 1 ? 1.7 : 1.15)) { g.fase = 'faz'; g.t = 0; g.m = {}; T.ini(g.m, g.dia - 1); } return; }
    if (g.fase === 'faz') { let r = T.passo(g.m, dt, E, som); const lim = dura() * (T.aguenta ? 0.9 : 1); if (!r && g.t >= lim) r = T.aguenta ? 1 : -1;
      if (r) { g.ok = r > 0; g.fase = 'res'; g.t = 0; if (g.ok) { g.pts += 10 * g.dia; som(784, 0.09); som(1046, 0.14, 'square', 0.09); } else { g.vida--; som(200, 0.3, 'sawtooth'); } } return; }
    if (g.fase === 'res') { if (g.t < 0.95) return; if (g.vida <= 0) { g.fim = true; return; } g.t = 0; if (++g.i >= TAREFAS_H.length) { g.fase = 'noite'; g.pts += 50; [523, 659, 784, 1046].forEach((f, k) => som(f, 0.14, 'square', k * 0.11)); } else g.fase = 'avisa'; return; }
    if (g.fase === 'noite' && (g.t > 4.2 || (g.t > 1 && E.b))) { g.dia++; g.i = 0; g.t = 0; g.fase = 'avisa'; }
  };
  g.pinta = (x, t) => {
    const T = TAREFAS_H[g.i] || TAREFAS_H[0]; ret(x, 0, 0, FW, FH, '#1B1428');
    if (g.fase === 'noite') {
      letreiro(x, `DIA ${g.dia} SOBREVIVIDO`, 192, 34, 2, '#F5C02E'); [['SALÁRIO', 'R$ 1.412'], ['CONTAS', '-R$ 1.410'], ['SOBRA', 'R$ 2']].forEach(([a, b], i) => { if (g.t < 0.4 + i * 0.5) return; letreiro(x, a, 70, 80 + i * 28, 2, '#FFF3E3', 'e'); letreiro(x, b, 314, 80 + i * 28, 2, i === 2 ? '#FF4F9A' : '#FFF3E3', 'd'); });
      if (g.t > 1.9) { figura(x, MACAQUINHO, 24, 194, 5); const p = PENSA_H[(g.dia - 1) % PENSA_H.length], c = p.indexOf(' ', p.length / 2 - 2); ret(x, 92, 196, 268, 44, '#FFF3E3'); ret(x, 82, 212, 12, 8, '#FFF3E3'); letreiro(x, p.slice(0, c), 226, 204, 1.5, '#1B1416'); letreiro(x, p.slice(c + 1), 226, 222, 1.5, '#1B1416'); } return;
    }
    if (g.fase === 'avisa') { const k = Math.min(1, g.t * 5); letreiro(x, T.h, 192, 58, 5, '#FF7A3C'); letreiro(x, T.nome, 192, 128, T.nome.length > 17 ? 2 : 3, '#FFF3E3'); ret(x, 192 - 180 * k, 176, 360 * k, 50, '#FF4F9A'); if (k === 1) letreiro(x, T.faz, 192, 192, T.faz.length > 17 ? 2.5 : 3, '#1B1416'); }
    else { T.pinta(x, g.m, t); if (g.fase === 'res') { ret(x, 0, 118, FW, 62, g.ok ? '#F5C02E' : '#D8342B'); letreiro(x, g.ok ? 'BOA, HUMANO!' : ERRO_H[g.i], 192, 138, 3, g.ok ? '#1B1416' : '#FFF3E3'); } else { letreiro(x, T.faz, 192, 36, 2, '#F5C02E'); const k = 1 - g.t / (dura() * (T.aguenta ? 0.9 : 1)); ret(x, 0, 56, FW, 5, '#1B1416'); ret(x, 0, 56, FW * k, 5, k < 0.3 ? '#D8342B' : '#FF4F9A'); } }
    ret(x, 0, 0, FW, 26, '#1B1428'); letreiro(x, 'DIA ' + g.dia, 10, 8, 2, '#FFF3E3', 'e'); for (let i = 0; i < 3; i++) { const c = i < g.vida ? '#FF4F9A' : '#4A3A5A', a = 158 + i * 24; ret(x, a, 7, 6, 6, c); ret(x, a + 9, 7, 6, 6, c); ret(x, a, 10, 15, 6, c); ret(x, a + 3, 16, 9, 3, c); ret(x, a + 6, 19, 3, 3, c); } letreiro(x, g.pts, 374, 8, 2, '#F5C02E', 'd');
  };
  return g;
}

// ===== 2. POMBO INVASOR: o bando de pombo desce no Calçadão e o macaco responde na pipoca =====
function novoPombo(som) {
  const g = { pts: 0, fim: false, vida: 3, onda: 0, x: 192, tiros: [], caca: [], sois: [], inv: 0, cd: 0, dir: 1, ox: 0, oy: 0 };
  const onda = () => { g.onda++; g.b = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) g.b.push({ x: 40 + i * 36, y: 40 + j * 25, j }); g.ox = 0; g.oy = Math.min(40, (g.onda - 1) * 10); g.dir = 1; if (g.onda === 1) g.sois = [70, 192, 314].map(x => ({ x, v: 5 })); else g.sois.forEach(s => { s.v = Math.min(5, s.v + 2); }); };
  onda();
  g.passo = (dt, E) => {
    g.cd -= dt; g.inv -= dt; g.x = clamp(g.x + E.x * 210 * dt, 18, 366);
    if ((E.b || (E.seg && g.cd <= -0.12)) && g.cd <= 0 && g.tiros.length < 3) { g.tiros.push({ x: g.x, y: 232 }); g.cd = 0.2; som(900, 0.05, 'square'); }
    const v = (16 + (32 - g.b.length) * 2.6 + g.onda * 7) * g.dir; g.ox += v * dt;
    let mn = 1e9, mx = -1e9, by = 0; for (const b of g.b) { mn = Math.min(mn, b.x + g.ox); mx = Math.max(mx, b.x + g.ox + 20); by = Math.max(by, b.y + g.oy + 14); } if ((g.dir > 0 && mx > 376) || (g.dir < 0 && mn < 8)) { g.dir *= -1; g.oy += 9; som(90, 0.06, 'triangle'); }
    if (by > 224) { g.fim = true; return; }
    for (const t of g.tiros) { t.y -= 300 * dt; for (const b of g.b) if (!b.foi && t.x > b.x + g.ox - 2 && t.x < b.x + g.ox + 22 && t.y > b.y + g.oy && t.y < b.y + g.oy + 15) { b.foi = t.foi = 1; g.pts += (4 - b.j) * 5 + 5; som(260 + Math.random() * 120, 0.08, 'sawtooth'); break; } for (const s of g.sois) if (s.v > 0 && Math.abs(t.x - s.x) < 20 && t.y < 214 && t.y > 196) t.foi = 1; }
    if (Math.random() < dt * (0.7 + g.onda * 0.35) && g.b.length) { const b = g.b[Math.random() * g.b.length | 0]; g.caca.push({ x: b.x + g.ox + 10, y: b.y + g.oy + 14 }); }
    for (const c of g.caca) { c.y += (110 + g.onda * 12) * dt; for (const s of g.sois) if (s.v > 0 && Math.abs(c.x - s.x) < 22 && c.y > 196 && c.y < 212) { c.foi = 1; s.v--; } if (!c.foi && g.inv <= 0 && c.y > 232 && c.y < 262 && Math.abs(c.x - g.x) < 14) { c.foi = 1; g.vida--; g.inv = 1.6; som(120, 0.35, 'sawtooth'); if (g.vida <= 0) g.fim = true; } }
    g.b = g.b.filter(b => !b.foi); g.tiros = g.tiros.filter(t => !t.foi && t.y > 20); g.caca = g.caca.filter(c => !c.foi && c.y < 270);
    if (!g.b.length) { g.pts += 50; [523, 784, 1046].forEach((f, k) => som(f, 0.12, 'square', k * 0.1)); onda(); }
  };
  g.pinta = (x, t) => {
    ret(x, 0, 0, FW, FH, '#2C1A3A'); ret(x, 0, 120, FW, 148, '#43264A'); for (let i = 0; i < 9; i++) { const h = 60 + i * 53 % 70; ret(x, i * 44, 268 - h, 40, h, '#35203F'); for (let k = 0; k < 4; k++) if ((i + k) % 3) ret(x, i * 44 + 8 + (k % 2) * 16, 268 - h + 10 + (k >> 1) * 18, 8, 8, '#F5A04A55'); }
    for (let i = 0; i < 24; i++) { ret(x, i * 16, 268, 15, 20, i % 2 ? '#E8E0D6' : '#3A343C'); }
    for (const s of g.sois) if (s.v > 0) { const w = 10 + s.v * 7; ret(x, s.x - 1.5, 206, 3, 62, '#B9AEB8'); ret(x, s.x - w / 2, 198, w, 8, '#FF4F9A'); ret(x, s.x - w / 4, 194, w / 2, 5, '#FFF3E3'); }
    for (const b of g.b) figura(x, POMBO[(t * 4 + b.j | 0) % 2], b.x + g.ox, b.y + g.oy, 2, g.dir > 0);
    for (const q of g.tiros) { ret(x, q.x - 3, q.y - 3, 6, 6, '#FFF3E3'); ret(x, q.x - 1, q.y - 5, 4, 4, '#F5C02E'); } for (const c of g.caca) { ret(x, c.x - 2, c.y - 5, 4, 8, '#FFF3E3'); ret(x, c.x - 3, c.y, 6, 4, '#FFF3E3'); }
    if (g.inv <= 0 || (t * 12 | 0) % 2) figura(x, MACAQUINHO, g.x - 15, 232, 3);
    ret(x, 0, 0, FW, 26, '#1B1428'); letreiro(x, 'ONDA ' + g.onda, 10, 8, 2, '#FFF3E3', 'e'); for (let i = 0; i < g.vida; i++) figura(x, MACAQUINHO.slice(0, 6), 160 + i * 26, 6, 2); letreiro(x, g.pts, 374, 8, 2, '#F5C02E', 'd');
  };
  return g;
}

// ===== 3. JIBOIA NO CAFEZAL: come o café maduro, cresce, não morde o próprio rabo =====
function novaJiboia(som) {
  const NX = 24, NY = 15, CC = 16, OY = 36, g = { pts: 0, fim: false, c: [[8, 7], [7, 7], [6, 7], [5, 7]], d: [1, 0], fila: [], t: 0, n: 0, ouro: null };
  const livre = () => { for (;;) { const p = [Math.random() * NX | 0, Math.random() * NY | 0]; if (!g.c.some(q => q[0] === p[0] && q[1] === p[1])) return p; } }; g.f = livre();
  g.passo = (dt, E) => {
    const q = E.px ? [Math.sign(E.px), 0] : E.py ? [0, Math.sign(E.py)] : null, u = g.fila.length ? g.fila[g.fila.length - 1] : g.d; if (q && g.fila.length < 2 && (q[0] !== -u[0] || q[1] !== -u[1]) && (q[0] !== u[0] || q[1] !== u[1])) g.fila.push(q);
    if (g.ouro && (g.ouro.t -= dt) <= 0) g.ouro = null;
    g.t += dt; const pas = Math.max(0.075, 0.16 - g.n * 0.0032) * (E.seg ? 0.55 : 1); if (g.t < pas) return; g.t = 0; if (g.fila.length) g.d = g.fila.shift();
    const h = [(g.c[0][0] + g.d[0] + NX) % NX, (g.c[0][1] + g.d[1] + NY) % NY], come = h[0] === g.f[0] && h[1] === g.f[1]; if (!come) g.c.pop();
    if (g.c.some(p => p[0] === h[0] && p[1] === h[1])) { g.fim = true; som(110, 0.4, 'sawtooth'); return; } g.c.unshift(h);
    if (come) { g.n++; g.pts += 10; som(520 + g.n * 12, 0.07); g.f = livre(); if (g.n % 5 === 0) g.ouro = { p: livre(), t: 5 }; }
    if (g.ouro && g.ouro.p[0] === h[0] && g.ouro.p[1] === h[1]) { g.pts += 40; g.ouro = null; [784, 1046, 1318].forEach((f, k) => som(f, 0.08, 'square', k * 0.06)); }
  };
  const grao = (x, p, cor, k = 1) => { const a = p[0] * CC, b = OY + p[1] * CC; ret(x, a + 3, b + 4 - k, 10, 10, cor); ret(x, a + 5, b + 3 - k, 6, 12, cor); ret(x, a + 5, b + 6 - k, 2, 3, '#FFF3E3'); };
  g.pinta = (x, t) => { ret(x, 0, 0, FW, FH, '#7A3626'); for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) if ((i + j) % 2) ret(x, i * CC, OY + j * CC, CC, CC, '#83402C'); for (let i = 0; i < 40; i++) ret(x, i * 137 % 380, OY + i * 89 % 240, 3, 2, '#5B2416');
    grao(x, g.f, '#D8342B', (t * 4 | 0) % 2); if (g.ouro && (g.ouro.t > 1.5 || (t * 10 | 0) % 2)) grao(x, g.ouro.p, '#F5C02E', (t * 8 | 0) % 2);
    g.c.forEach((p, i) => { const a = p[0] * CC, b = OY + p[1] * CC, f = i % 3 === 0 ? '#5B2E1C' : '#E8B45A'; ret(x, a + 1, b + 1, 14, 14, '#C98A3C'); ret(x, a + 4, b + 4, 8, 8, f); }); const [hx, hy] = g.c[0], a = hx * CC, b = OY + hy * CC; ret(x, a, b, 16, 16, '#F5C870'); const [dx, dy] = g.d; ret(x, a + 6 + dx * 4 - dy * 4, b + 6 + dy * 4 - dx * 4, 4, 4, '#1B1416'); ret(x, a + 6 + dx * 4 + dy * 4, b + 6 + dy * 4 + dx * 4, 4, 4, '#1B1416'); if ((t * 3 | 0) % 2) ret(x, a + 7 + dx * 11, b + 7 + dy * 11, 3 + Math.abs(dx) * 3, 3 + Math.abs(dy) * 3, '#FF4F9A');
    ret(x, 0, 0, FW, OY - 4, '#1B1428'); ret(x, 0, OY - 4, FW, 4, '#5B2E1C'); letreiro(x, 'CAFÉ ' + g.n, 10, 11, 2, '#FFF3E3', 'e'); letreiro(x, g.pts, 374, 11, 2, '#F5C02E', 'd'); };
  return g;
}

// ===== 4. QUEBRA-TELHA: a bolinha solta no telhado de Londrina =====
function novaTelha(som) {
  const g = { pts: 0, fim: false, vida: 3, x: 192, w: 62, b: null, pr: [], fase: 0, tw: 0 }, CORT = ['#D8603A', '#C04E2E', '#E0784A', '#A8442C', '#F5C02E'];
  const monta = () => { g.fase++; g.t = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) { if (g.fase % 3 === 2 && (i + j) % 4 === 3) continue; if (g.fase % 3 === 0 && Math.abs(i - 4.5) > j + 1.5) continue; g.t.push({ x: 7 + i * 37, y: 44 + j * 17, c: j === 0 ? 4 : (i + j) % 4, v: j === 0 ? 2 : 1 }); } g.b = null; }; monta();
  g.passo = (dt, E) => {
    g.tw -= dt; g.w = g.tw > 0 ? 96 : 62; g.x = clamp(g.x + E.x * 300 * dt, g.w / 2, FW - g.w / 2);
    if (!g.b) { if (E.b) { g.b = { x: g.x, y: 250, vx: 90 * (Math.random() < 0.5 ? -1 : 1), vy: -190 - g.fase * 14 }; som(600, 0.07); } return; }
    const b = g.b, n = 3; for (let s = 0; s < n && g.b; s++) { b.x += b.vx * dt / n; b.y += b.vy * dt / n; if (b.x < 5) { b.x = 5; b.vx = Math.abs(b.vx); som(300, 0.03); } if (b.x > FW - 5) { b.x = FW - 5; b.vx = -Math.abs(b.vx); som(300, 0.03); } if (b.y < 31) { b.y = 31; b.vy = Math.abs(b.vy); som(300, 0.03); }
      if (b.vy > 0 && b.y > 254 && b.y < 266 && Math.abs(b.x - g.x) < g.w / 2 + 5) { const v = Math.min(360, Math.hypot(b.vx, b.vy) * 1.02), a = (b.x - g.x) / (g.w / 2) * 1.05; b.vx = Math.sin(a) * v; b.vy = -Math.cos(a) * v; b.y = 253; som(440, 0.05); }
      for (const q of g.t) if (b.x > q.x - 4 && b.x < q.x + 39 && b.y > q.y - 4 && b.y < q.y + 19) { const dx = Math.min(b.x - q.x + 4, q.x + 39 - b.x), dy = Math.min(b.y - q.y + 4, q.y + 19 - b.y); if (dx < dy) b.vx = (b.x < q.x + 17 ? -1 : 1) * Math.abs(b.vx); else b.vy = (b.y < q.y + 7 ? -1 : 1) * Math.abs(b.vy); if (--q.v <= 0) { g.pts += q.c === 4 ? 20 : 10; if (Math.random() < 0.1) g.pr.push({ x: q.x + 17, y: q.y }); } som(q.v > 0 ? 340 : 700 - q.y * 2, 0.05); break; }
      g.t = g.t.filter(q => q.v > 0); if (b.y > 292) { g.b = null; g.vida--; som(110, 0.35, 'sawtooth'); if (g.vida <= 0) g.fim = true; } }
    for (const p of g.pr) { p.y += 90 * dt; if (p.y > 250 && p.y < 272 && Math.abs(p.x - g.x) < g.w / 2 + 8) { p.foi = 1; g.tw = 12; g.pts += 15; som(880, 0.12); } } g.pr = g.pr.filter(p => !p.foi && p.y < 290);
    if (!g.t.length) { g.pts += 100; [523, 659, 784, 1046].forEach((f, k) => som(f, 0.12, 'square', k * 0.1)); monta(); }
  };
  g.pinta = (x, t) => { ret(x, 0, 0, FW, FH, '#F2A86A'); ret(x, 0, 90, FW, 60, '#F5BE80'); ret(x, 0, 150, FW, 138, '#F8D09A'); ret(x, 300, 110, 40, 40, '#FFF3E3'); for (let i = 0; i < 10; i++) ret(x, i * 42 - 6, 210 + i * 31 % 30, 38, 90, i % 2 ? '#D9986A' : '#CF8A60');
    for (const q of g.t) { const c = CORT[q.c]; ret(x, q.x, q.y, 35, 15, '#5B2416'); ret(x, q.x, q.y, 34, 13, c); for (let k = 0; k < 4; k++) ret(x, q.x + k * 9, q.y, 2, 13, '#FFFFFF2E'); if (q.v > 1) ret(x, q.x + 12, q.y + 4, 10, 4, '#FFF3E3'); }
    for (const p of g.pr) { ret(x, p.x - 8, p.y, 14, 5, '#F5C02E'); ret(x, p.x + 3, p.y - 4, 5, 6, '#F5C02E'); ret(x, p.x + 6, p.y - 6, 3, 3, '#5B2E1C'); } ret(x, g.x - g.w / 2, 258, g.w, 10, '#8A4A2C'); ret(x, g.x - g.w / 2, 258, g.w, 3, '#C98A5E'); figura(x, MACAQUINHO.slice(6), g.x - 10, 268, 2); const b = g.b || { x: g.x, y: 251 }; ret(x, b.x - 5, b.y - 4, 10, 8, '#1B1416'); ret(x, b.x - 4, b.y - 5, 8, 10, '#1B1416'); ret(x, b.x - 3, b.y - 3, 6, 6, '#FF4F9A');
    ret(x, 0, 0, FW, 26, '#1B1428'); letreiro(x, 'FASE ' + g.fase, 10, 8, 2, '#FFF3E3', 'e'); for (let i = 0; i < g.vida; i++) ret(x, 170 + i * 18, 8, 11, 11, '#FF4F9A'); letreiro(x, g.pts, 374, 8, 2, '#F5C02E', 'd'); if (!g.b && !g.fim) letreiro(x, 'APERTA O BOTÃO', 192, 190, 2, (t * 3 | 0) % 2 ? '#1B1416' : '#8A3A30'); };
  return g;
}
const MAQUINAS = [
  { id: 'pombo', nome: 'Pombo Invasor', l: ['POMBO', 'INVASOR'], meta: 600, cor: '#4A3FA8', neon: '#4A8BFF', como: 'ANDA E ATIRA PIPOCA', novo: novoPombo, arte: (x, t) => { figura(x, POMBO[(t * 3 | 0) % 2], 92, 128, 8); figura(x, MACAQUINHO, 222, 122, 7); } },
  { id: 'humano', nome: 'Simulador de Humano', l: ['SIMULADOR', 'DE HUMANO'], meta: 130, cor: '#C23A78', neon: '#FF4F9A', como: 'SOBREVIVE A UM DIA COMUM', novo: novoHumano, arte: (x, t) => { ret(x, 96, 206, 192, 6, '#4A3A5A'); pessoaH(x, 192, 208, 3.6, { anda: t * 6, triste: (t | 0) % 4 === 3, braco: (t | 0) % 4 === 2 ? 1 : 0 }); ret(x, 70, 136 + Math.sin(t * 3) * 5, 40, 30, '#FFF3E3'); letreiro(x, '$', 90, 144 + Math.sin(t * 3) * 5, 2, '#D8342B'); ret(x, 276, 138 + Math.cos(t * 3) * 5, 40, 26, '#B9AEB8'); letreiro(x, '8:00', 296, 147 + Math.cos(t * 3) * 5, 1, '#1B1416'); } },
  { id: 'jiboia', nome: 'Jiboia no Cafezal', l: ['JIBOIA', 'NO CAFEZAL'], meta: 150, cor: '#B5502E', neon: '#FF7A3C', como: 'COME CAFÉ, NÃO MORDE O RABO', novo: novaJiboia, arte: (x, t) => { for (let i = 0; i < 9; i++) { const a = 96 + i * 20, b = 160 + Math.sin(t * 4 + i * 0.8) * 16; ret(x, a, b, 20, 20, '#C98A3C'); ret(x, a + 5, b + 5, 10, 10, i % 2 ? '#5B2E1C' : '#E8B45A'); } const b = 160 + Math.sin(t * 4 + 7.2) * 16; ret(x, 274, b - 3, 26, 26, '#F5C870'); ret(x, 288, b + 3, 5, 5, '#1B1416'); ret(x, 322, 162, 16, 18, '#D8342B'); } },
  { id: 'telha', nome: 'Quebra-Telha', l: ['QUEBRA', 'TELHA'], meta: 400, cor: '#C98A1E', neon: '#F5C02E', como: 'REBATE E DERRUBA O TELHADO', novo: novaTelha, arte: (x, t) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) if ((i * 7 + j * 3 + (t | 0)) % 5) { ret(x, 90 + i * 34, 124 + j * 18, 32, 15, ['#D8603A', '#C04E2E', '#E0784A'][(i + j) % 3]); } const k = Math.abs(Math.sin(t * 2.4)); ret(x, 187 + Math.sin(t * 1.3) * 60, 200 - k * 34, 10, 10, '#FF4F9A'); ret(x, 160 + Math.sin(t * 1.3) * 60, 212, 64, 9, '#8A4A2C'); } },
];
// a tela parada da máquina: o nome grande, o desenho, a meta e o recorde
function pintaTitulo(x, M, t, rec, feita) {
  ret(x, 0, 0, FW, FH, '#1B1428'); for (let i = 0; i < 9; i++) ret(x, 0, 232 + i * i * 1.1 + (t * 12 % 8) * i * 0.14, FW, 1.5, M.neon + '66');
  M.l.forEach((s, i) => { const e = s.length > 9 ? 5 : 6; letreiro(x, s, 195, 24 + i * 46, e, M.cor); letreiro(x, s, 192, 20 + i * 46, e, i ? '#FFF3E3' : M.neon); }); M.arte(x, t);
  letreiro(x, M.como, 192, 224, M.como.length > 24 ? 1.5 : 2, '#FFF3E3'); if ((t * 1.6 | 0) % 2) letreiro(x, 'APERTA O BOTÃO', 192, 244, 2, '#F5C02E');
  letreiro(x, 'RECORDE ' + (rec || 0), 10, 270, 1.5, '#B9AEB8', 'e'); letreiro(x, feita ? 'META FEITA HOJE' : `META ${M.meta}: R$ 40`, 374, 270, 1.5, '#FF4F9A', 'd');
}
function pintaFim(x, g, t, novoRec) { x.fillStyle = 'rgba(27,20,40,.82)'; x.fillRect(0, 70, FW, 150); letreiro(x, 'FIM DE JOGO', 192, 86, 4, '#FF4F9A'); letreiro(x, g.pts + ' PONTOS', 192, 136, 3, '#FFF3E3'); if (novoRec && (t * 4 | 0) % 2) letreiro(x, 'RECORDE NOVO!', 192, 168, 2, '#F5C02E'); if ((t * 2 | 0) % 2) letreiro(x, 'BOTÃO: DE NOVO', 192, 196, 2, '#FFF3E3'); }
