// ===== o som: tudo sintetizado na hora, nada gravado =====
// O cavaquinho é a corda de Karplus-Strong (ruído num laço que vai amaciando), o pandeiro é ruído
// filtrado, a voz do povo é um "blá-blá" com dois formantes (a boca abrindo em vogal), e o apito do
// Seu Juca é um seno com o tremido da bolinha de dentro.
const Som = {
  ac: null, ligado: true, mus: null, sfx: null, cordas: {}, ruido: null, proxBat: 0, passo: 0, alerta: 0,
  liga() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = this.ac = new AC();
    this.mestre = ac.createGain(); this.mestre.gain.value = this.ligado ? 0.9 : 0;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.mestre.connect(comp); comp.connect(ac.destination);
    this.sfx = ac.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.mestre);
    this.mus = ac.createGain(); this.mus.gain.value = 0.3; this.mus.connect(this.mestre);
    const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.ruido = b;
    // as cordas do cavaco (afinação de cavaquinho: ré sol si ré) nas notas do chorinho
    const notas = { G3: 196, A3: 220, B3: 246.9, C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, A4: 440, B4: 493.9, C5: 523.3, Cs4: 277.2, D5: 587.3, E5: 659.3, F5: 698.5, G5: 784 };
    for (const k in notas) this.cordas[k] = this.corda(notas[k], 1.1);
    this.musicaLiga();
  },
  corda(f, dur) {
    const ac = this.ac, sr = ac.sampleRate, n = Math.floor(sr * dur), N = Math.max(2, Math.round(sr / f));
    const b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), lp = new Float32Array(N);
    for (let i = 0; i < N; i++) lp[i] = Math.random() * 2 - 1;
    let k = 0;
    for (let i = 0; i < n; i++) { const a = lp[k], nx = lp[(k + 1) % N]; d[i] = a; lp[k] = (a + nx) * 0.5 * 0.994; k = (k + 1) % N; }
    return b;
  },
  toca(buf, t, vol, destino, rate = 1) {
    const s = this.ac.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = this.ac.createGain(); g.gain.value = vol; s.connect(g); g.connect(destino || this.sfx); s.start(t); return { s, g };
  },
  env(g, t, a, v, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); },
  osc(tipo, f, t, dur, vol, destino) {
    const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t);
    o.connect(g); g.connect(destino || this.sfx); this.env(g, t, 0.006, vol, dur); o.start(t); o.stop(t + dur + 0.05); return o;
  },
  barulho(t, dur, vol, tipo, f, q, destino) {
    const s = this.ac.createBufferSource(); s.buffer = this.ruido; s.loop = true;
    const fi = this.ac.createBiquadFilter(); fi.type = tipo; fi.frequency.setValueAtTime(f, t); fi.Q.value = q;
    const g = this.ac.createGain(); s.connect(fi); fi.connect(g); g.connect(destino || this.sfx);
    this.env(g, t, 0.004, vol, dur); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); return fi;
  },
  ok() { return this.ac && this.ligado; },
  // --- os efeitos ---
  pega(v = 1) { if (!this.ok()) return; const t = this.ac.currentTime; this.barulho(t, 0.05, 0.5, 'bandpass', 900, 1.4); this.osc('sine', 190, t, 0.09, 0.4).frequency.exponentialRampToValueAtTime(110, t + 0.08); this.barulho(t + 0.02, 0.16, 0.08, 'bandpass', 380, 9); },
  solta(v) { if (!this.ok()) return; const t = this.ac.currentTime, f = this.barulho(t, 0.32, clamp(v / 16, 0.05, 0.5), 'bandpass', 500, 1.2); f.frequency.exponentialRampToValueAtTime(2200, t + 0.3); },
  tagarela(n = 4) { if (!this.ok()) return; const t = this.ac.currentTime; for (let i = 0; i < n; i++) { const o = this.osc('triangle', 1300 + Math.random() * 700, t + i * 0.07, 0.06, 0.18); o.frequency.exponentialRampToValueAtTime(2400 + Math.random() * 500, t + i * 0.07 + 0.05); } },
  rouba(seq) {
    if (!this.ok()) return; const t = this.ac.currentTime;
    this.osc('sine', 620, t, 0.05, 0.35).frequency.exponentialRampToValueAtTime(1250, t + 0.04);
    const esc = ['C5', 'D5', 'E5', 'G5', 'G5'], nota = esc[Math.min(seq, esc.length - 1)];
    this.toca(this.cordas[nota], t + 0.04, 0.55, this.sfx, 1 + Math.max(0, seq - 4) * 0.06);
    this.tagarela(3);
  },
  // o blá-blá do povo: vogais em sequência, com a altura da voz de cada um
  fala(alt, n = 4, bravo = true) {
    if (!this.ok()) return; const ac = this.ac, t = ac.currentTime;
    const o = ac.createOscillator(); o.type = 'sawtooth'; const f0 = alt;
    const g = ac.createGain(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), m = ac.createGain();
    f1.type = f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 9;
    o.connect(f1); o.connect(f2); f1.connect(m); f2.connect(m); m.connect(g); g.connect(this.sfx);
    const V = [[700, 1200], [400, 2200], [300, 2400], [550, 900], [600, 1700]];
    g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.105, v = V[(Math.random() * V.length) | 0];
      o.frequency.setValueAtTime(f0 * (1 + (bravo ? 0.25 : 0) * (i === 0 ? 1 : Math.random())), tt);
      f1.frequency.setValueAtTime(v[0], tt); f2.frequency.setValueAtTime(v[1], tt);
      g.gain.exponentialRampToValueAtTime(0.32, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.03, tt + 0.095);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + n * 0.105 + 0.05);
    o.start(t); o.stop(t + n * 0.105 + 0.1);
  },
  choro() { if (!this.ok()) return; const t = this.ac.currentTime; for (let i = 0; i < 2; i++) { const o = this.osc('sawtooth', 620, t + i * 0.5, 0.45, 0.12); o.frequency.exponentialRampToValueAtTime(340, t + i * 0.5 + 0.42); } },
  apito() { if (!this.ok()) return; const ac = this.ac, t = ac.currentTime; [0, 0.28].forEach(d => { const o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain(); o.frequency.value = 2850; l.frequency.value = 34; lg.gain.value = 180; l.connect(lg); lg.connect(o.frequency); o.connect(g); g.connect(this.sfx); this.env(g, t + d, 0.01, 0.16, d ? 0.42 : 0.18); o.start(t + d); l.start(t + d); o.stop(t + d + 0.5); l.stop(t + d + 0.5); }); },
  rede() { if (!this.ok()) return; const t = this.ac.currentTime, f = this.barulho(t, 0.4, 0.3, 'lowpass', 1800, 0.7); f.frequency.exponentialRampToValueAtTime(300, t + 0.38); },
  preso() { if (!this.ok()) return; const t = this.ac.currentTime; this.osc('sine', 85, t, 0.25, 0.7); ['G4', 'F4', 'E4', 'D4'].forEach((k, i) => this.toca(this.cordas[k] || this.cordas.D4, t + 0.15 + i * 0.22, 0.5, this.sfx, 0.5)); },
  tombo() { if (!this.ok()) return; const t = this.ac.currentTime; this.osc('sine', 110, t, 0.16, 0.6).frequency.exponentialRampToValueAtTime(50, t + 0.15); this.barulho(t, 0.12, 0.25, 'lowpass', 600, 0.5); },
  tchibum() { if (!this.ok()) return; const t = this.ac.currentTime; this.barulho(t, 0.6, 0.5, 'lowpass', 1400, 0.4); for (let i = 0; i < 6; i++) { const o = this.osc('sine', 500 + Math.random() * 400, t + 0.1 + i * 0.07, 0.06, 0.12); o.frequency.exponentialRampToValueAtTime(1500, t + 0.15 + i * 0.07); } },
  guarda(i) { if (!this.ok()) return; const t = this.ac.currentTime, esc = ['C5', 'E5', 'G5', 'C5', 'E5', 'G5', 'D5', 'G5']; this.toca(this.cordas[esc[i % esc.length]], t, 0.5, this.sfx, i >= esc.length ? 2 : 1); },
  festa() { if (!this.ok()) return; const t = this.ac.currentTime; ['C5', 'E5', 'G5'].forEach((k, i) => this.toca(this.cordas[k], t + i * 0.02, 0.4)); this.tagarela(6); },
  sino() { if (!this.ok()) return; const t = this.ac.currentTime; [1, 2.76, 5.4, 8.9].forEach((m, i) => this.osc('sine', 440 * m, t, 2.6 - i * 0.4, 0.22 / (i + 1))); },
  // --- os sons da cidade (v2: primeira pessoa) ---
  pulo() { if (!this.ok()) return; const t = this.ac.currentTime; this.barulho(t, 0.06, 0.12, 'lowpass', 900, 0.6); const o = this.osc('triangle', 900, t, 0.05, 0.06); o.frequency.exponentialRampToValueAtTime(1500, t + 0.05); },
  pisada(v) { if (!this.ok() || this.ultPasso > this.ac.currentTime - 0.09) return; this.ultPasso = this.ac.currentTime; this.barulho(this.ac.currentTime, 0.03, 0.05 + v * 0.1, 'lowpass', 700 + Math.random() * 500, 0.7); },
  argola(i) { if (!this.ok()) return; const t = this.ac.currentTime, esc = ['C5', 'D5', 'E5', 'G5', 'A4', 'C5', 'D5', 'E5', 'G5', 'G5']; this.toca(this.cordas[esc[i % esc.length]], t, 0.5, this.sfx, i >= esc.length ? 2 : 1); this.osc('sine', 1320, t, 0.12, 0.08); },
  falha() { if (!this.ok()) return; const t = this.ac.currentTime; ['E4', 'D4', 'C4'].forEach((k, i) => this.toca(this.cordas[k], t + i * 0.16, 0.45, this.sfx, 0.5)); },
  buzina() { if (!this.ok() || (this.ultBuz || 0) > this.ac.currentTime - 1.2) return; this.ultBuz = this.ac.currentTime; const t = this.ac.currentTime; [370, 466].forEach(f => this.osc('square', f, t, 0.32, 0.05)); },
  empurrao() { if (!this.ok()) return; const t = this.ac.currentTime; this.osc('sine', 150, t, 0.12, 0.5).frequency.exponentialRampToValueAtTime(60, t + 0.11); this.barulho(t, 0.07, 0.35, 'lowpass', 900, 0.7); },
  porta() { if (!this.ok()) return; const t = this.ac.currentTime; this.barulho(t, 0.03, 0.3, 'bandpass', 1800, 1.5); this.osc('sine', 95, t + 0.16, 0.12, 0.6); this.barulho(t + 0.16, 0.08, 0.5, 'lowpass', 600, 0.8); },
  batida(f) { if (!this.ok() || (this.ultBat || 0) > this.ac.currentTime - 0.12) return; this.ultBat = this.ac.currentTime; const t = this.ac.currentTime, v = clamp(f, 0.15, 1); this.osc('sine', 80, t, 0.22, 0.8 * v).frequency.exponentialRampToValueAtTime(40, t + 0.2); this.barulho(t, 0.28, 0.7 * v, 'lowpass', 2400, 0.6); this.barulho(t + 0.03, 0.4, 0.25 * v, 'highpass', 3200, 0.7); },
  pneu() { if (!this.ok() || (this.ultPneu || 0) > this.ac.currentTime - 0.1) return; this.ultPneu = this.ac.currentTime; const t = this.ac.currentTime; this.barulho(t, 0.16, 0.12, 'bandpass', 1150 + Math.random() * 250, 6); },
  // o motor do carro roubado: dois osciladores que sobem com a velocidade e caem a cada marcha; null desliga
  motor(v, gas, pifou) {
    if (!this.ac || (v === null && !this.mg)) return;
    if (!this.mg) {
      this.mf = this.ac.createBiquadFilter(); this.mf.type = 'lowpass'; this.mf.frequency.value = 500; this.mg = this.ac.createGain(); this.mg.gain.value = 0; this.mf.connect(this.mg); this.mg.connect(this.sfx);
      this.mo = ['sawtooth', 'square'].map(k => { const o = this.ac.createOscillator(); o.type = k; o.frequency.value = 45; o.connect(this.mf); o.start(); return o; });
    }
    const t = this.ac.currentTime, a = Math.abs(v || 0), LIM = [0, 7, 13, 19, 30]; let m = 1; while (m < 4 && a > LIM[m]) m++;
    const giro = (a - LIM[m - 1] * 0.55) / (LIM[m] - LIM[m - 1] * 0.55), f = pifou ? 30 : 42 + giro * 95;
    this.mo[0].frequency.setTargetAtTime(f, t, 0.06); this.mo[1].frequency.setTargetAtTime(f * 0.5, t, 0.06);
    this.mf.frequency.setTargetAtTime(260 + giro * 700 + (gas ? 350 : 0), t, 0.08);
    this.mg.gain.setTargetAtTime(v === null || !this.ligado ? 0 : pifou ? 0.02 : gas ? 0.13 : 0.075, t, 0.08);
  },
  // o vento no ouvido quando ele voa rápido: um ruído que abre com a velocidade
  vento(v) {
    if (!this.ac) return;
    if (!this.vg) {
      const s = this.ac.createBufferSource(); s.buffer = this.ruido; s.loop = true;
      this.vf = this.ac.createBiquadFilter(); this.vf.type = 'bandpass'; this.vf.Q.value = 0.8; this.vf.frequency.value = 400;
      this.vg = this.ac.createGain(); this.vg.gain.value = 0; s.connect(this.vf); this.vf.connect(this.vg); this.vg.connect(this.sfx); s.start();
    }
    const k = clamp((v - 7) / 24, 0, 1), t = this.ac.currentTime;
    this.vg.gain.setTargetAtTime(this.ligado ? k * k * 0.32 : 0, t, 0.12); this.vf.frequency.setTargetAtTime(300 + k * 1500, t, 0.12);
  },
  // --- a música: um chorinho em 2/4, dó maior, com o pandeiro e a baixaria do violão ---
  musicaLiga() {
    if (this.tick) return;
    this.bpm = 102; this.passo = 0; this.proxBat = this.ac.currentTime + 0.12;
    const HAR = [['C4', 'E4', 'G4', 'C5'], ['C4', 'E4', 'G4', 'C5'], ['Cs4', 'E4', 'G4', 'A4'], ['Cs4', 'E4', 'G4', 'A4'], ['D4', 'F4', 'A4', 'D5'], ['D4', 'F4', 'A4', 'D5'], ['B3', 'D4', 'F4', 'G4'], ['B3', 'D4', 'F4', 'G4']];
    const BAI = [['C4', 'G3'], ['E4', 'G3'], ['A3', 'E4'], ['G3', 'E4'], ['D4', 'A3'], ['F4', 'A3'], ['G3', 'D4'], ['B3', 'G3']];
    const MEL = ['E5', '', 'G5', 'E5', 'D5', '', 'C5', '', 'E5', '', 'G5', '', 'A4', '', '', '', 'F5', '', 'E5', 'D5', 'A4', '', 'D5', '', 'B4', '', 'D5', '', 'G4', '', '', ''];
    const RIT = [1, 0, 1, 1, 0, 1, 1, 0];
    const AC = [1, 0, 0.6, 0.8, 0, 0.7, 0.6, 0];
    this.tick = setInterval(() => {
      if (!this.ac) return;
      const s16 = 60 / this.bpm / 4;
      while (this.proxBat < this.ac.currentTime + 0.15) {
        const t = this.proxBat, p = this.passo, bar = Math.floor(p / 8) % 8, i = p % 8;
        const des = this.mus;
        if (this.ligado) {
          // pandeiro: semicolcheias, platinela no tempo fraco e o tapa grave no 2
          this.barulho(t, 0.035, i % 2 ? 0.05 : 0.09, 'highpass', 6500, 0.7, des);
          if (i === 4) this.osc('sine', 120, t, 0.12, 0.35, des).frequency.exponentialRampToValueAtTime(70, t + 0.1);
          if (i === 0) this.osc('sine', 90, t, 0.1, 0.18, des);
          if (RIT[i]) HAR[bar].forEach((k, j) => this.toca(this.cordas[k], t + j * 0.008, 0.11 * AC[i] + 0.05, des));
          if (i === 0 || i === 4) this.toca(this.cordas[BAI[bar][i ? 1 : 0]], t, 0.34, des, 0.5);
          const mk = MEL[(p % 64) >> 1];
          if (p % 2 === 0 && mk && this.passo >= 64) this.toca(this.cordas[mk], t, 0.22, des, 1);
          if (this.alerta > 1.5 && (i === 2 || i === 6)) this.osc('square', i === 2 ? 880 : 660, t, 0.06, 0.04, des);
        }
        this.passo++; this.proxBat += s16;
      }
    }, 30);
  },
  liga_desliga(on) { this.ligado = on; if (this.mestre) this.mestre.gain.setTargetAtTime(on ? 0.9 : 0, this.ac.currentTime, 0.05); },
  pausa(p) { if (!this.ac) return; if (p) this.ac.suspend(); else this.ac.resume(); },
};
