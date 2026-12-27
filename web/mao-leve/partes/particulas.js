// ===== partículas na GPU =====
// Nenhuma partícula é mexida pela CPU a cada quadro: cada uma nasce com uma semente e o shader calcula
// onde ela tá pela hora (pétala caindo em espiral, poeira no facho de sol, vagalume piscando). As explosões
// (pipoca voando, respingo, poeira do tombo) usam um anel: a CPU só escreve quando nasce e o resto é a GPU.
// Todas misturam a cor sem mexer no canal alfa, que o motion blur usa pra saber onde tá o macaco.
const MISTURA = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const MISTURA_SOMA = { ...MISTURA, blendDst: THREE.OneFactor };

const PART_U = { uTempo: { value: 0 }, uPx: { value: 600 }, uCorSol: { value: new THREE.Color(1, 0.8, 0.6) }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uNoite: { value: 0 }, uAmb: { value: new THREE.Color(0.4, 0.4, 0.5) } };

// pétalas de ipê, jacarandá e flamboyant caindo, numa caixa de 56 m que anda com a câmera (a cidade é toda arborizada)
function petalas(n) {
  const g = new THREE.BufferGeometry(), s = new Float32Array(n * 4), r = rng(321);
  for (let i = 0; i < n; i++) { s[i * 4] = r(); s[i * 4 + 1] = r(); s[i * 4 + 2] = r(); s[i * 4 + 3] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: PART_U, transparent: true, depthWrite: false, ...MISTURA,
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uTempo, uPx; varying float vAng, vA, vK; varying vec2 vEsc;
      float envolve(float v, float c, float L){ return c + mod(v - c + L * 0.5, L) - L * 0.5; }
      void main(){
        float T = 9.0 + aS.w * 6.0, ph = fract(uTempo / T + aS.z), L = 56.0;
        float x = envolve(aS.x * L + ph * 3.0 + sin(uTempo * 0.9 + aS.z * 20.0) * 0.6, cameraPosition.x, L);
        float z = envolve(aS.y * L + cos(uTempo * 0.7 + aS.x * 13.0) * 0.5, cameraPosition.z, L);
        float y = cameraPosition.y + 9.0 - ph * 14.0;
        vAng = uTempo * (1.4 + aS.w * 2.2) + aS.z * 6.28;
        vA = smoothstep(0.0, 0.06, ph) * smoothstep(1.0, 0.9, ph) * step(0.05, y);
        vK = aS.w;
        vEsc = vec2(1.0, 0.35 + 0.65 * abs(sin(vAng * 0.7)));   // a pétala vira e fica fina de lado
        vec4 mv = modelViewMatrix * vec4(x, max(y, 0.02), z, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(uPx * 0.09 / -mv.z, 40.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCorSol, uAmb; varying float vAng, vA, vK; varying vec2 vEsc;
      void main(){
        vec2 p = gl_PointCoord - 0.5; float c = cos(vAng), s = sin(vAng);
        p = mat2(c, -s, s, c) * p; p /= vEsc;
        float d = length(p * vec2(1.0, 1.7));
        if (d > 0.5) discard;
        vec3 cor = vK < 0.45 ? vec3(1.0, 0.68, 0.04) : vK < 0.72 ? vec3(1.0, 0.36, 0.62) : vK < 0.9 ? vec3(0.56, 0.38, 0.86) : vec3(1.0, 0.36, 0.2);
        vec3 l = cor * (uAmb + uCorSol * (0.55 + 0.45 * vEsc.y));
        gl_FragColor = vec4(l, vA * smoothstep(0.5, 0.38, d));
      }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 2;
  return p;
}

// poeira e pólen boiando no ar: brilham contra o sol (espalhamento pra frente, o mesmo do céu)
function poeira(n) {
  const g = new THREE.BufferGeometry(), s = new Float32Array(n * 4), r = rng(654);
  for (let i = 0; i < n * 4; i++) s[i] = r();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: PART_U, transparent: true, depthWrite: false, ...MISTURA_SOMA,
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uTempo, uPx; uniform vec3 uSol; varying float vB;
      float envolve(float v, float c, float L){ return c + mod(v - c + L * 0.5, L) - L * 0.5; }
      void main(){
        float L = 30.0;
        vec3 p = vec3(envolve(aS.x * L + sin(uTempo * 0.21 + aS.y * 30.0) * 1.2, cameraPosition.x, L),
                      envolve(aS.y * 14.0 + sin(uTempo * 0.33 + aS.z * 40.0) * 0.6, cameraPosition.y, 14.0),
                      envolve(aS.z * L + cos(uTempo * 0.27 + aS.x * 20.0) * 1.2, cameraPosition.z, L));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec3 v = normalize(p - cameraPosition);
        float mu = max(dot(v, uSol), 0.0);
        vB = (0.15 + pow(mu, 6.0) * 2.2) * (0.5 + 0.5 * sin(uTempo * (1.0 + aS.w * 3.0) + aS.w * 50.0)) * step(0.1, p.y);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPx * 0.03 / -mv.z, 1.5, 12.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCorSol; uniform float uNoite; varying float vB;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uCorSol * vB, (1.0 - uNoite) * smoothstep(0.5, 0.0, d) * 0.6); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 3;
  return p;
}

// vagalumes: acendem quando o sol vai embora, voando baixo (perto do chão e das copas)
function vagalumes(n) {
  const g = new THREE.BufferGeometry(), s = new Float32Array(n * 4), r = rng(987);
  for (let i = 0; i < n * 4; i++) s[i] = r();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: PART_U, transparent: true, depthWrite: false, ...MISTURA_SOMA,
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uTempo, uPx; varying float vB;
      float envolve(float v, float c, float L){ return c + mod(v - c + L * 0.5, L) - L * 0.5; }
      void main(){
        float L = 44.0, t = uTempo * (0.25 + aS.w * 0.3);
        vec3 p = vec3(envolve(aS.x * L + sin(t + aS.y * 9.0) * 1.6, cameraPosition.x, L),
                      0.3 + aS.y * 3.2 + sin(t * 1.7 + aS.z * 7.0) * 0.4,
                      envolve(aS.z * L + cos(t * 1.3) * 1.6, cameraPosition.z, L));
        float ciclo = fract(uTempo * (0.18 + aS.w * 0.15) + aS.x * 7.0);
        vB = smoothstep(0.0, 0.08, ciclo) * smoothstep(0.32, 0.12, ciclo);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uPx * 0.12 / -mv.z, 2.0, 24.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uNoite; varying float vB;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        float nucleo = smoothstep(0.12, 0.0, d), halo = smoothstep(0.5, 0.0, d) * 0.35;
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.22) * (nucleo * 7.0 + halo * 2.0), (nucleo + halo) * vB * uNoite); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 3;
  return p;
}

// o anel das explosões: cada partícula guarda onde nasceu, a velocidade, quando, quanto vive, tamanho e gravidade
class Estouros {
  constructor(n) {
    this.n = n; this.i = 0;
    const g = new THREE.BufferGeometry();
    this.p0 = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.v0 = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    this.inf = new THREE.BufferAttribute(new Float32Array(n * 4).fill(-99), 4);
    this.cor = new THREE.BufferAttribute(new Float32Array(n * 4), 4);
    [this.p0, this.v0, this.inf, this.cor].forEach(a => a.setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('position', this.p0); g.setAttribute('aV', this.v0); g.setAttribute('aI', this.inf); g.setAttribute('aC', this.cor);
    const m = new THREE.ShaderMaterial({
      uniforms: PART_U, transparent: true, depthWrite: false, ...MISTURA,
      vertexShader: /* glsl */`
        attribute vec3 aV; attribute vec4 aI, aC; uniform float uTempo, uPx; varying vec4 vC; varying float vA, vF, vAng;
        void main(){
          float idade = uTempo - aI.x;
          vA = (idade < 0.0 || idade > aI.y) ? 0.0 : 1.0 - smoothstep(aI.y * 0.6, aI.y, idade);
          vec3 p = position + aV * idade + vec3(0.0, -0.5 * aI.w, 0.0) * idade * idade;
          p.y = max(p.y, aI.w > 0.0 ? 0.03 : -99.0);
          vC = aC; vF = fract(aC.w); vAng = idade * 6.0 + aI.z * 40.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = vA > 0.0 ? uPx * aI.z / -mv.z : 0.0;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uCorSol, uAmb; varying vec4 vC; varying float vA, vF, vAng;
        void main(){
          vec2 p = gl_PointCoord - 0.5;
          float c = cos(vAng), s = sin(vAng); p = mat2(c, -s, s, c) * p;
          float d = vC.w > 1.5 ? length(p * vec2(1.0, 2.0)) : length(p);   // 2 = pétala, 1 = bolinha
          if (d > 0.5) discard;
          vec3 l = vC.w > 2.5 ? vC.rgb : vC.rgb * (uAmb + uCorSol * 0.8);  // 3 = brilho que não depende da luz
          gl_FragColor = vec4(l, vA * smoothstep(0.5, 0.3, d));
        }`,
    });
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 4;
  }
  // nasce um punhado: posição, quantos, e o jeito (velocidade, espalhamento, vida, tamanho, gravidade, cor, forma)
  solta(x, y, z, q, o, agora) {
    const r = Math.random;
    for (let k = 0; k < q; k++) {
      const i = this.i; this.i = (this.i + 1) % this.n;
      const e = o.espalha || 2, cor = new THREE.Color(Array.isArray(o.cor) ? o.cor[(r() * o.cor.length) | 0] : o.cor || '#FFFFFF');
      this.p0.setXYZ(i, x + (r() - 0.5) * (o.raio || 0.2), y + (r() - 0.5) * (o.raio || 0.2), z + (r() - 0.5) * (o.raio || 0.2));
      this.v0.setXYZ(i, (o.vx || 0) + (r() - 0.5) * e, (o.vy || 0) + r() * e * (o.sobe || 0.8), (r() - 0.5) * e * 0.6);
      this.inf.setXYZW(i, agora + r() * (o.atraso || 0), (o.vida || 1) * (0.7 + r() * 0.6), (o.tam || 0.05) * (0.6 + r() * 0.8), o.g !== undefined ? o.g : 9);
      this.cor.setXYZW(i, cor.r, cor.g, cor.b, o.forma || 1);
    }
    [this.p0, this.v0, this.inf, this.cor].forEach(a => { a.needsUpdate = true; });
  }
}
