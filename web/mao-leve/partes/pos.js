// ===== o pós-processamento: a cena vira imagem HDR (com a profundidade junto) e passa por várias passadas =====
// 1. AO de tela (meia resolução): cada pixel volta pro mundo pela profundidade e olha em volta; o canto e o pé da
//    parede, onde a luz do céu chega menos, escurecem.
// 2. Luz volumétrica do sol (um quarto da resolução): o raio da câmera até o pixel anda pelo ar e pergunta pro
//    mapa de sombra do sol se cada pedaço tá no sol ou na sombra. O ar iluminado acende; a sombra da árvore e do
//    prédio vira um facho escuro no ar (os "god rays" vistos de cima).
// 3. Bloom em cadeia (desce em 5 tamanhos e sobe somando): o que passa do branco (poste, vitral, sol na água) brilha.
// 4. A composição: motion blur pela profundidade, profundidade de campo focada no macaco (o fundo desfoca como
//    maquete), a névoa do ar, o volumétrico, o bloom, o tom (ACES), o color grade pela hora e o grão.
// O nível (0 leve, 1 médio, 2 bonito) liga o que o aparelho aguenta.
const POS_COMUM = /* glsl */`
uniform sampler2D tProf; uniform mat4 uInvVP; uniform vec3 uCam;
vec3 mundo(vec2 uv){ float z = texture2D(tProf, uv).x; vec4 w = uInvVP * vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); return w.xyz / w.w; }
float h12(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;
const AO_FRAG = /* glsl */`
${POS_COMUM}
uniform float uTanF, uAsp, uRaio; varying vec2 vUv;
void main(){
  float z = texture2D(tProf, vUv).x;
  if (z >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = mundo(vUv);
  vec3 N = normalize(cross(dFdx(P), dFdy(P)));
  if (dot(N, uCam - P) < 0.0) N = -N;
  float dist = length(uCam - P);
  float ruv = min(uRaio / (uTanF * dist) * 0.5, 0.07);
  float a0 = h12(gl_FragCoord.xy) * 6.2832, occ = 0.0;
  for (int i = 0; i < 10; i++){
    float t = (float(i) + 0.5) / 10.0, a = a0 + float(i) * 2.39996;
    vec3 S = mundo(vUv + vec2(cos(a) / uAsp, sin(a)) * ruv * sqrt(t));
    vec3 d = S - P; float l = length(d);
    occ += max(0.0, dot(N, d) / (l + 1e-4) - 0.1) * smoothstep(uRaio * 2.2, uRaio * 0.4, l);
  }
  gl_FragColor = vec4(clamp(1.0 - occ / 10.0 * 1.9, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;
const VOL_FRAG = /* glsl */`
#include <packing>
${POS_COMUM}
uniform sampler2D tSombra; uniform mat4 uSombraM; uniform float uMax, uTempo; varying vec2 vUv;
void main(){
  vec3 P = mundo(vUv), d = P - uCam;
  float L = min(length(d), uMax); vec3 v = normalize(d);
  float j = h12(gl_FragCoord.xy + fract(uTempo * 7.13) * 91.0), acc = 0.0;
  for (int i = 0; i < 18; i++){
    vec3 p = uCam + v * ((float(i) + j) / 18.0 * L);
    vec4 sc = uSombraM * vec4(p, 1.0); vec3 s = sc.xyz / sc.w;
    float lit = 1.0;
    if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0) lit = step(s.z - 0.003, unpackRGBAToDepth(texture2D(tSombra, s.xy)));
    acc += lit;
  }
  gl_FragColor = vec4(acc / 18.0 * L / uMax, 0.0, 0.0, 1.0);
}`;
// o bloom: o primeiro passo corta o que não brilha (joelho macio), os outros são o filtro duplo de Kawase
const BRILHO_FRAG = /* glsl */`
uniform sampler2D tCor; uniform vec2 uPx; uniform float uLimiar; varying vec2 vUv;
void main(){
  vec3 c = (texture2D(tCor, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tCor, vUv + uPx * vec2(1.0, -1.0)).rgb
          + texture2D(tCor, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tCor, vUv + uPx * vec2(1.0, 1.0)).rgb) * 0.25;
  float b = max(c.r, max(c.g, c.b)), k = uLimiar * 0.5;
  float s = clamp(b - uLimiar + k, 0.0, 2.0 * k); s = s * s / (4.0 * k + 1e-4);
  gl_FragColor = vec4(c * max(s, b - uLimiar) / max(b, 1e-4), 1.0);
}`;
const DESCE_FRAG = /* glsl */`
uniform sampler2D tCor; uniform vec2 uPx; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tCor, vUv).rgb * 4.0;
  c += texture2D(tCor, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tCor, vUv + uPx * vec2(1.0, -1.0)).rgb;
  c += texture2D(tCor, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tCor, vUv + uPx * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`;
const SOBE_FRAG = /* glsl */`
uniform sampler2D tCor; uniform vec2 uPx; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tCor, vUv + uPx * vec2(-2.0, 0.0)).rgb + texture2D(tCor, vUv + uPx * vec2(2.0, 0.0)).rgb;
  c += texture2D(tCor, vUv + uPx * vec2(0.0, -2.0)).rgb + texture2D(tCor, vUv + uPx * vec2(0.0, 2.0)).rgb;
  c += (texture2D(tCor, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tCor, vUv + uPx * vec2(1.0, -1.0)).rgb
      + texture2D(tCor, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tCor, vUv + uPx * vec2(1.0, 1.0)).rgb) * 2.0;
  gl_FragColor = vec4(c / 12.0, 1.0);
}`;
// quanto do sol a câmera vê (prédio, árvore e nuvem na frente apagam o brilho aos poucos): 13 olhadas em volta dele
const POS_VERT = /* glsl */`
uniform sampler2D tProf, tCeu; uniform vec3 uSolUv; uniform vec2 uRes; varying vec2 vUv; varying float vVis;
void main(){
  vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); vVis = 0.0;
  if (uSolUv.z > 0.0){
    float v = 0.0;
    for (int i = 0; i < 13; i++){
      float t = sqrt(float(i) / 13.0), a = float(i) * 2.39996;
      vec2 q = clamp(uSolUv.xy + vec2(cos(a) * uRes.y / uRes.x, sin(a)) * t * 0.013, 0.001, 0.999);
      v += step(0.99999, textureLod(tProf, q, 0.0).x) * textureLod(tCeu, q, 0.0).a;
    }
    vec2 b = smoothstep(vec2(-0.02), vec2(0.07), uSolUv.xy) * smoothstep(vec2(1.02), vec2(0.93), uSolUv.xy);
    vVis = v / 13.0 * b.x * b.y;
  }
}`;
const POS_FRAG = /* glsl */`
${POS_COMUM}
uniform sampler2D tCor, tAO, tVol, tBloom; uniform mat4 uPrevVP; uniform vec2 uRes, uPxAO;
uniform float uBlur, uExpo, uTempo, uDens, uVinheta, uTemAO, uTemVol, uVol, uVolMax, uBloom, uDof, uFoco, uDofR;
uniform vec3 uSol, uCorSol, uNevoa, uLift, uGamma, uGain, uSolUv; uniform float uSat, uContr, uLente, uPertoZ; uniform sampler2D tCeu;
varying vec2 vUv; varying float vVis;
float disco(vec2 p, float r){ return smoothstep(r, r * 0.82, length(p)); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float coc(float d){ return clamp((d - max(uFoco * 5.0, 55.0)) / 160.0, 0.0, 1.0) * 0.6; }
void main(){
  float z = texture2D(tProf, vUv).x;
  vec4 wp = uInvVP * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0); wp.xyz /= wp.w;
  float dist = length(wp.xyz - uCam);
  // motion blur: onde o pixel tava no quadro anterior
  vec4 pp = uPrevVP * vec4(wp.xyz, 1.0);
  vec2 vel = (vUv - (pp.xy / pp.w * 0.5 + 0.5)) * uBlur;
  float L = length(vel);
  if (L > 0.045) vel *= 0.045 / L;
  vec4 c0 = texture2D(tCor, vUv);
  { vec2 dq = (vUv - 0.5) * dot(vUv - 0.5, vUv - 0.5) * 0.005; c0.r = texture2D(tCor, vUv + dq).r; c0.b = texture2D(tCor, vUv - dq).b; }
  vec3 acc = c0.rgb; float w = 1.0;
  if (c0.a > 0.5 && L * max(uRes.x, uRes.y) > 0.75){
    float j = h12(gl_FragCoord.xy + uTempo * 7.0);
    for (int i = 0; i < 8; i++){
      vec4 s = texture2D(tCor, vUv + vel * ((float(i) + j) / 8.0 - 0.5));
      float m = step(0.5, s.a);
      acc += s.rgb * m; w += m;
    }
  }
  vec3 col = acc / w;
  // profundidade de campo: o fundo longe do macaco desfoca num disco (as amostras perto e nítidas não vazam pro fundo)
  float cc = z < 0.99999 ? uDof * coc(dist) : 0.0;
  if (cc > 0.04){
    vec3 s = vec3(0.0); float ws = 0.0; float a0 = h12(gl_FragCoord.xy) * 6.2832;
    for (int i = 0; i < 12; i++){
      float t = sqrt((float(i) + 0.5) / 12.0), a = a0 + float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a) * uRes.y / uRes.x, sin(a)) * t * cc * uDofR;
      float zs = texture2D(tProf, uv).x;
      float wz = zs < 0.99999 ? coc(length(mundo(uv) - uCam)) : 1.0;
      float k = clamp(wz * 2.0, 0.0, 1.0) + 0.02;
      s += texture2D(tCor, uv).rgb * k; ws += k;
    }
    col = mix(col, s / ws, smoothstep(0.04, 0.35, cc));
  }
  if (z < 0.99999){
    // AO: as 5 amostras da meia resolução, pesadas pela profundidade (não borra a quina de um prédio no fundo)
    if (uTemAO > 0.5){
      float ao = 0.0, wa = 0.0;
      for (int i = 0; i < 5; i++){
        vec2 o = i == 0 ? vec2(0.0) : vec2(i < 3 ? -1.0 : 1.0, mod(float(i), 2.0) < 0.5 ? -1.0 : 1.0) * uPxAO;
        float zs = texture2D(tProf, vUv + o).x;
        float k = 1.0 / (1.0 + abs(zs - z) * uPertoZ);
        ao += texture2D(tAO, vUv + o).r * k; wa += k;
      }
      col *= mix(1.0, ao / wa, 0.85);
    }
    vec3 v = (wp.xyz - uCam) / dist;
    vec3 ext = exp(-dist * uDens * vec3(0.62, 0.8, 1.1));
    float mu = dot(v, uSol), g = 0.72;
    float mie = (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    col = col * ext + (uNevoa + uCorSol * min(mie, 1.2) * 0.14) * (1.0 - ext);
  }
  // o sol: o disco nítido (com a beira mais escura, como o de verdade), que a nuvem apaga
  vec3 vd = normalize(wp.xyz - uCam); float ang = length(vd - uSol);
  if (z >= 0.99999){ float T = texture2D(tCeu, vUv).a, r = ang / 0.0125; if (r < 1.0) col += uCorSol * 26.0 * T * T * T * sqrt(1.0 - r * r * 0.8) * smoothstep(1.0, 0.86, r); }
  // o clarão em volta dele e o reflexo dentro da lente da câmera
  if (vVis > 0.002){
    col += uCorSol * vVis * (0.6 * exp(-ang * 42.0) + 0.09 * exp(-ang * 9.0) + 0.02 * exp(-ang * 2.6));
    if (uLente > 0.0){
      vec2 as = vec2(uRes.x / uRes.y, 1.0), s0 = (uSolUv.xy - 0.5) * as, q0 = (vUv - 0.5) * as, d0 = q0 - s0; float an = atan(d0.y, d0.x), rr = length(d0);
      float raio = pow(abs(sin(an * 4.0 + 0.4)), 26.0) + 0.5 * pow(abs(sin(an * 7.0 + 1.1)), 40.0);
      vec3 le = uCorSol * raio * exp(-rr * 9.0) * 0.32;
      le += vec3(1.0, 0.62, 0.3) * disco(q0 + s0 * 0.32, 0.045) * 0.05 + vec3(0.95, 0.4, 0.62) * disco(q0 + s0 * 0.62, 0.09) * 0.028;
      le += vec3(0.42, 0.5, 1.0) * disco(q0 + s0 * 1.05, 0.14) * 0.022 + vec3(1.0, 0.75, 0.45) * disco(q0 - s0 * 0.42, 0.022) * 0.06;
      float ar = length(q0 + s0 * 0.85); le += mix(vec3(1.0, 0.45, 0.3), vec3(0.5, 0.42, 1.0), smoothstep(0.33, 0.39, ar)) * smoothstep(0.31, 0.35, ar) * smoothstep(0.41, 0.37, ar) * 0.022;
      col += le * vVis * uLente * max(uCorSol.r, uCorSol.b);
    }
  }
  // o ar iluminado pelo sol, só onde ele passa (o facho)
  if (uTemVol > 0.5){
    float mu = dot(normalize(wp.xyz - uCam), uSol), g = 0.55;
    float fase = 0.3 + (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * mu, 1.5)) * 3.0;
    col += uCorSol * texture2D(tVol, vUv).r * uVolMax * uVol * fase;
  }
  col += texture2D(tBloom, vUv).rgb * uBloom;
  col *= uExpo;
  col = aces(col);
  // color grade pela hora: lift (sombra), gamma (meio), gain (luz), saturação e contraste
  col = pow(max(col * uGain + uLift * (1.0 - col), vec3(0.0)), 1.0 / uGamma);
  float lu = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = clamp((mix(vec3(lu), col, uSat) - 0.5) * uContr + 0.5, 0.0, 1.0);
  // regra da casa: nenhum pixel com o verde mandando (o céu e a névoa às vezes puxam pro verde-água)
  float rb = max(col.r, col.b);
  col.g = min(col.g, rb * 1.02 + 0.006);
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * uVinheta;
  col = srgb(col);
  col += (h12(gl_FragCoord.xy + uTempo * 61.0) - 0.5) * 0.022;
  gl_FragColor = vec4(col, 1.0);
}`;

class Pos {
  constructor(renderer) {
    this.r = renderer;
    this.hdr = renderer.capabilities.isWebGL2 && !!renderer.extensions.get('EXT_color_buffer_float');
    this.rt = null; this.nivel = 2; this.sombra = null; this.foco = 9; this.dofLiga = true;
    const V2 = () => new THREE.Vector2(1, 1), C = () => new THREE.Color();
    this.uni = {
      tCor: { value: null }, tProf: { value: null }, tAO: { value: null }, tVol: { value: null }, tBloom: { value: null },
      uInvVP: { value: new THREE.Matrix4() }, uPrevVP: { value: new THREE.Matrix4() }, uRes: { value: V2() }, uPxAO: { value: V2() },
      uBlur: { value: 1 }, uExpo: { value: 1 }, uTempo: { value: 0 }, uDens: { value: 0.0016 }, uVinheta: { value: 0.55 },
      uTemAO: { value: 0 }, uTemVol: { value: 0 }, uVol: { value: 0.012 }, uVolMax: { value: 60 }, uBloom: { value: 0.12 },
      uDof: { value: 0 }, uFoco: { value: 9 }, uDofR: { value: 0.0042 },
      uCam: { value: new THREE.Vector3() }, uSol: { value: new THREE.Vector3() }, uCorSol: { value: C() }, uNevoa: { value: C() },
      uLift: { value: new THREE.Vector3(0, 0, 0) }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1 }, uContr: { value: 1 },
      tCeu: { value: null }, uSolUv: { value: new THREE.Vector3() }, uLente: { value: 1 }, uPertoZ: { value: 4000 },
    };
    const U = this.uni;
    const mat = (frag, uni, vert) => new THREE.ShaderMaterial({ vertexShader: vert || CEU_VERT, fragmentShader: frag, uniforms: uni, depthTest: false, depthWrite: false });
    this.mat = mat(POS_FRAG, U, POS_VERT); this.v4 = new THREE.Vector4();
    this.matAO = mat(AO_FRAG, { tProf: U.tProf, uInvVP: U.uInvVP, uCam: U.uCam, uTanF: { value: 0.5 }, uAsp: { value: 1 }, uRaio: { value: 1.1 } });
    this.matVol = mat(VOL_FRAG, { tProf: U.tProf, uInvVP: U.uInvVP, uCam: U.uCam, tSombra: { value: null }, uSombraM: { value: new THREE.Matrix4() }, uMax: U.uVolMax, uTempo: U.uTempo });
    this.matBrilho = mat(BRILHO_FRAG, { tCor: { value: null }, uPx: { value: V2() }, uLimiar: { value: 1.6 } });
    this.matDesce = mat(DESCE_FRAG, { tCor: { value: null }, uPx: { value: V2() } });
    this.matSobe = mat(SOBE_FRAG, { tCor: { value: null }, uPx: { value: V2() } });
    this.matSobe.blending = THREE.AdditiveBlending; this.matSobe.transparent = true;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false;
    this.cena = new THREE.Scene(); this.cena.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.prev = new THREE.Matrix4(); this.temPrev = false;
    this.vp = new THREE.Matrix4();
    this.branco = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.branco.needsUpdate = true;
    this.preto = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.preto.needsUpdate = true;
    this.ms = {};   // quanto cada passada levou (pra medir; só com window.__maoMede)
  }
  tamanho(w, h, amostras) {
    if (this.rt && this.rt.width === w && this.rt.height === h && this.rt.samples === amostras) return;
    const tipo = this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    [this.rt, this.rtAO, this.rtVol, ...(this.cadeia || [])].forEach(r => { if (r) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); } });
    const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: tipo, samples: amostras, depthTexture: dt, depthBuffer: true });
    const rt = (a, b, t) => { const r = new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: t, depthBuffer: false }); r.texture.minFilter = r.texture.magFilter = THREE.LinearFilter; return r; };
    this.rtAO = rt(w / 2, h / 2, THREE.UnsignedByteType);
    this.rtVol = rt(w / 4, h / 4, THREE.UnsignedByteType);
    this.cadeia = [2, 4, 8, 16, 32].map(d => rt(w / d, h / d, tipo));
    this.uni.tCor.value = this.rt.texture; this.uni.tProf.value = dt;
    this.uni.uRes.value.set(w, h); this.uni.uPxAO.value.set(2 / w, 2 / h);
  }
  passa(mat, alvo) { this.quad.material = mat; this.r.setRenderTarget(alvo); this.r.render(this.cena, this.cam); }
  // desenha a cena na imagem HDR, faz as passadas e passa o resultado pra tela
  desenha(cena, camera, dt, tempo) {
    const mede = window.__maoMede, gl = mede && this.r.getContext(), t0 = mede ? performance.now() : 0;
    const U = this.uni, n = this.nivel;
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.r.setRenderTarget(this.rt);
    this.r.setClearColor(0x000000, 1);
    this.r.clear(true, true, false);
    this.r.render(cena, camera);
    this.cenaInfo = { chamadas: this.r.info.render.calls, triangulos: this.r.info.render.triangles };
    if (this.depois) { this.r.autoClear = false; this.depois(); this.r.autoClear = true; }
    U.uInvVP.value.copy(this.vp).invert();
    U.uPrevVP.value.copy(this.temPrev ? this.prev : this.vp);
    // obturador de meio quadro, igual em 30 ou 120 quadros por segundo
    U.uBlur.value = this.blurLiga ? clamp((1 / 60) / Math.max(dt, 1e-3), 0.3, 2.5) * 0.55 * (this.blurForca || 1) : 0;
    U.uTempo.value = tempo;
    U.uCam.value.copy(camera.position); U.uPertoZ.value = 4000 * 0.06 / camera.near;
    // onde o sol cai na tela (z > 0 só quando ele tá na frente da câmera)
    const s4 = this.v4.set(U.uSol.value.x, U.uSol.value.y, U.uSol.value.z, 0).applyMatrix4(this.vp);
    if (s4.w > 0.01 && U.uSol.value.y > -0.03) U.uSolUv.value.set(s4.x / s4.w * 0.5 + 0.5, s4.y / s4.w * 0.5 + 0.5, 1); else U.uSolUv.value.z = 0;
    if (mede) { gl.finish(); this.ms.cena = performance.now() - t0; }
    const t1 = mede ? performance.now() : 0;
    this.r.autoClear = false;
    // 1. AO
    U.uTemAO.value = n >= 1 ? 1 : 0;
    if (n >= 1) {
      const a = this.matAO.uniforms; a.uTanF.value = Math.tan(camera.fov * Math.PI / 360); a.uAsp.value = camera.aspect;
      this.passa(this.matAO, this.rtAO); U.tAO.value = this.rtAO.texture;
    } else U.tAO.value = this.branco;
    // 2. luz volumétrica do sol (precisa do mapa de sombra e do sol acima do horizonte)
    const sb = this.sombra, comVol = n >= 2 && sb && sb.map && U.uCorSol.value.r + U.uCorSol.value.g > 0.05;
    U.uTemVol.value = comVol ? 1 : 0;
    if (comVol) {
      const v = this.matVol.uniforms; v.tSombra.value = sb.map.texture; v.uSombraM.value.copy(sb.matrix);
      this.passa(this.matVol, this.rtVol); U.tVol.value = this.rtVol.texture;
    } else U.tVol.value = this.preto;
    // 3. bloom
    if (n >= 1) {
      const c = this.cadeia, b = this.matBrilho.uniforms;
      b.tCor.value = this.rt.texture; b.uPx.value.set(0.5 / this.rt.width, 0.5 / this.rt.height);
      this.passa(this.matBrilho, c[0]);
      for (let i = 1; i < c.length; i++) { const d = this.matDesce.uniforms; d.tCor.value = c[i - 1].texture; d.uPx.value.set(0.5 / c[i - 1].width, 0.5 / c[i - 1].height); this.passa(this.matDesce, c[i]); }
      for (let i = c.length - 1; i > 0; i--) { const s = this.matSobe.uniforms; s.tCor.value = c[i].texture; s.uPx.value.set(0.5 / c[i].width, 0.5 / c[i].height); this.passa(this.matSobe, c[i - 1]); }
      U.tBloom.value = c[0].texture;
    } else U.tBloom.value = this.preto;
    U.uDof.value = n >= 1 && this.dofLiga ? 1 : 0;
    U.uFoco.value = this.foco;
    this.r.autoClear = true;
    this.prev.copy(this.vp); this.temPrev = true;
    this.passa(this.mat, null);
    if (mede) { gl.finish(); this.ms.pos = performance.now() - t1; }
  }
}
// o macaco e o cipó dele escrevem alfa 0 na imagem: é o recado pro motion blur não borrar ele
function marcaPersonagem(mat) {
  return encadeia(mat, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 0.0;'); }, 'personagem');
}

// ===== o reflexo planar do lago =====
// Uma segunda câmera, espelhada na superfície da água, desenha a cidade de ponta-cabeça numa imagem (meia
// resolução no bonito, um quarto no médio, um quadro sim outro não). A água lê essa imagem pela posição na tela,
// tremida pelo relevo das ondas, e mistura com o que ela já tinha pelo Fresnel (de cima reflete pouco, de lado
// reflete muito). O plano de corte oblíquo (o mesmo truque do Reflector do three) não deixa o que tá embaixo
// d'água aparecer no reflexo. A sombra não é refeita pro reflexo (sai a do quadro).
class Reflexo {
  constructor(renderer, altura) {
    this.r = renderer; this.h = altura; this.cam = new THREE.PerspectiveCamera(); this.rt = null; this.n = 0;
    this.texM = new THREE.Matrix4();
    this.uni = { tReflexo: { value: null }, uTexM: { value: this.texM }, uReflexo: { value: 0 } };
    this.aguas = []; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4();
    this.plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -altura); this.clip = new THREE.Vector4(); this.q = new THREE.Vector4();
  }
  tamanho(w, h, div) {
    const W = Math.max(64, Math.round(w / div)), H = Math.max(64, Math.round(h / div));
    if (this.rt && this.rt.width === W && this.rt.height === H) return;
    if (this.rt) this.rt.dispose();
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true });
    this.uni.tReflexo.value = this.rt.texture;
  }
  // a água passa a misturar o reflexo
  prepara(mesh) {
    this.aguas.push(mesh);
    const U = this.uni;
    if (mesh.material.userData.comReflexo) return;   // o laguinho do Arthur Thomas usa o mesmo material do Igapó
    mesh.material.userData.comReflexo = true;
    encadeia(mesh.material, sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoR;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvMundoR = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoR; uniform sampler2D tReflexo; uniform mat4 uTexM; uniform float uReflexo;')
        .replace('#include <opaque_fragment>', `if (uReflexo > 0.5) {
          vec4 pr = uTexM * vec4(vMundoR, 1.0);
          vec3 refl = texture2D(tReflexo, pr.xy / pr.w + normal.xy * 0.045).rgb * vec3(0.8, 0.86, 0.96);
          float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          float fr = 0.06 + 0.94 * pow(1.0 - ndv, 4.0);
          outgoingLight = mix(outgoingLight, refl, clamp(fr * 1.3, 0.0, 0.66));
        }
        #include <opaque_fragment>`);
    }, 'reflexo');
  }
  desenha(cena, camera, nivel, fundo, esconde) {
    const U = this.uni;
    if (nivel === 0 || !this.aguas.length) { U.uReflexo.value = 0; return; }
    // só quando tem água na tela
    this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m4);
    if (!this.aguas.some(a => this.fr.intersectsObject(a))) { U.uReflexo.value = 0; return; }
    if (camera.position.y < this.h + 0.05) { U.uReflexo.value = 0; return; }
    this.n++;
    U.uReflexo.value = 1;
    if (nivel === 1 && this.n % 2 && this.rt.texture.__pronto) return;
    // a câmera espelhada
    const c = this.cam, h = this.h;
    c.copy(camera, false);
    c.position.set(camera.position.x, 2 * h - camera.position.y, camera.position.z);
    const fw = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    fw.y = -fw.y; up.y = -up.y;
    c.up.copy(up); c.lookAt(c.position.clone().add(fw));
    c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    this.texM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // o plano de corte oblíquo na projeção
    const pl = this.plano.clone().applyMatrix4(c.matrixWorldInverse), P = c.projectionMatrix.elements;
    this.clip.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
    this.q.set((Math.sign(this.clip.x) + P[8]) / P[0], (Math.sign(this.clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    this.clip.multiplyScalar(2 / this.clip.dot(this.q));
    P[2] = this.clip.x; P[6] = this.clip.y; P[10] = this.clip.z + 1 - 0.003; P[14] = this.clip.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    // desenha sem a água e sem refazer a sombra
    const bg = cena.background, sa = this.r.shadowMap.autoUpdate;
    this.aguas.forEach(a => { a.visible = false; }); (esconde || []).forEach(o => { o.userData.visAntes = o.visible; o.visible = false; });
    cena.background = fundo; this.r.shadowMap.autoUpdate = false;
    this.r.setRenderTarget(this.rt); this.r.setClearColor(0x000000, 1); this.r.clear(true, true, false);
    this.r.render(cena, c);
    this.r.setRenderTarget(null);
    cena.background = bg; this.r.shadowMap.autoUpdate = sa;
    this.aguas.forEach(a => { a.visible = true; }); (esconde || []).forEach(o => { o.visible = o.userData.visAntes; });
    this.rt.texture.__pronto = true;
  }
}
