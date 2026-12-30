// ===== o céu: dispersão atmosférica (Rayleigh e Mie, o modelo de Preetham) e nuvens volumétricas =====
// O céu é desenhado numa tela pequena (uma fração da tela de verdade) e esticado no fundo: nuvem é macia,
// não precisa de pixel cheio, e assim o celular aguenta marchar raio por dentro delas a cada quadro.
// A mesma conta do céu, sem nuvem, vira o mapa de ambiente que ilumina os materiais PBR.
const GLSL_CEU = /* glsl */`
uniform vec3 uSol; uniform float uRay, uTurb, uMie, uG;
const float KPI = 3.141592653589793;
const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
float sunIntensity(float zc){ zc = clamp(zc, -1.0, 1.0); return 1000.0 * max(0.0, 1.0 - exp(-((1.6110731556870734 - acos(zc)) / 1.5))); }
vec3 ceuBase(vec3 dir, float disco){
  float sunE = sunIntensity(uSol.y);
  vec3 betaR = totalRayleigh * uRay;
  vec3 betaM = 0.434 * (0.2 * uTurb) * 10E-18 * MieConst * uMie;
  float zen = acos(max(0.0, dir.y));
  float inv = 1.0 / (cos(zen) + 0.15 * pow(93.885 - zen * 180.0 / KPI, -1.253));
  vec3 Fex = exp(-(betaR * 8.4E3 * inv + betaM * 1.25E3 * inv));
  float ct = dot(dir, uSol);
  float rP = 0.05968310365946075 * (1.0 + pow(ct * 0.5 + 0.5, 2.0));
  float g2 = uG * uG;
  float mP = 0.07957747154594767 * ((1.0 - g2) / pow(1.0 - 2.0 * uG * ct + g2, 1.5));
  vec3 fator = (betaR * rP + betaM * mP) / (betaR + betaM);
  vec3 Lin = pow(sunE * fator * (1.0 - Fex), vec3(1.5));
  Lin *= mix(vec3(1.0), pow(sunE * fator * Fex, vec3(0.5)), clamp(pow(1.0 - uSol.y, 5.0), 0.0, 1.0));
  vec3 L0 = vec3(0.1) * Fex;
  L0 += sunE * 19000.0 * Fex * smoothstep(0.99935, 0.9996, ct) * disco;
  vec3 c = (Lin + L0) * 0.04 + vec3(0.0, 0.0003, 0.00075);
  c = pow(c, vec3(1.0 / 2.4));
  // abaixo do horizonte: o chão do parque devolvendo a luz (senão o ambiente acende o pé das coisas)
  float chao = smoothstep(0.0, -0.25, dir.y);
  return mix(c, c * vec3(0.42, 0.30, 0.24), chao);
}`;

// ---- o ruído das nuvens: um cubo de 64 x 64 x 64 que repete sem emenda, feito uma vez na placa de vídeo ----
// R = a forma (Perlin com Worley: o miolo macio e o contorno em bolhas, a couve-flor do cúmulo)
// G = o detalhe miúdo (Worley fino), que rói a borda · B = o tempo largo (onde tem muita nuvem e onde o céu abre)
const RUIDO_FRAG = /* glsl */`
varying vec2 vUv; uniform float uZ;
float hh(vec3 p, float n){ p = mod(p, n); p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p, float n){ p = mod(p, n); p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 x, float n){ x *= n; vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(mix(hh(i, n), hh(i + vec3(1,0,0), n), f.x), mix(hh(i + vec3(0,1,0), n), hh(i + vec3(1,1,0), n), f.x), f.y),
             mix(mix(hh(i + vec3(0,0,1), n), hh(i + vec3(1,0,1), n), f.x), mix(hh(i + vec3(0,1,1), n), hh(i + vec3(1,1,1), n), f.x), f.y), f.z); }
float wo(vec3 x, float n){ x *= n; vec3 i = floor(x), f = fract(x); float d = 1.0;
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++){ vec3 o = vec3(float(a), float(b), float(c)); vec3 r = o + h33(i + o, n) - f; d = min(d, dot(r, r)); }
  return 1.0 - sqrt(d); }
void main(){
  vec3 p = vec3(vUv, uZ);
  float pe = vn(p, 4.0) * 0.52 + vn(p + 0.31, 8.0) * 0.27 + vn(p + 0.67, 16.0) * 0.14 + vn(p + 0.13, 32.0) * 0.07;
  float w1 = wo(p, 4.0) * 0.6 + wo(p + 0.5, 8.0) * 0.28 + wo(p + 0.25, 14.0) * 0.12;
  float forma = smoothstep(0.24, 0.78, pe * 0.62 + w1 * 0.55 - 0.08);
  float det = wo(p + 0.7, 8.0) * 0.55 + wo(p + 0.2, 16.0) * 0.3 + wo(p, 24.0) * 0.15;
  float largo = vn(p + 0.4, 3.0) * 0.62 + vn(p + 0.9, 6.0) * 0.38;
  gl_FragColor = vec4(forma, det, largo, 1.0);
}`;
// ---- as nuvens: usadas no céu da tela (com muitos passos) e no mapa que os vidros e o lago refletem (com poucos) ----
const GLSL_NUVEM = /* glsl */`
uniform sampler3D tRuido; uniform float uTempo, uCobre, uNoite; uniform vec3 uCorSol, uAmbA, uAmbB;
const float NB = 1.25, NT = 3.1;   // a base e o topo dos cúmulos, em km
float dens(vec3 p, float fino){
  float h = (p.y - NB) / (NT - NB);
  if (h < 0.0 || h > 1.0) return 0.0;
  vec3 v = vec3(uTempo * 0.0085, 0.0, uTempo * 0.0034);   // o vento (km por segundo de jogo: dá pra ver andar)
  float largo = texture(tRuido, vec3((p.xz + v.xz * 0.6) * 0.047, 0.37)).b;
  float cob = clamp(uCobre + (largo - 0.5) * 1.3, 0.0, 0.85);
  float alto = mix(0.3, 1.0, smoothstep(0.35, 0.8, cob));   // onde tem mais nuvem ela cresce mais pra cima
  float perfil = smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(alto * 0.35, alto, h));
  float f = texture(tRuido, (p + v) * vec3(0.17, 0.21, 0.17)).r;
  float d = (f * perfil - (1.0 - cob)) / max(cob, 0.05);
  if (d <= 0.0) return 0.0;
  if (fino > 0.5){
    float g = texture(tRuido, (p + v * 1.25) * 0.55).g;
    float g2 = texture(tRuido, (p + v * 1.4) * 1.7).g;
    g = g * 0.6 + g2 * 0.4;
    g = mix(1.0 - g, g, clamp(h * 6.0, 0.0, 1.0));     // embaixo a borda é fiapo, em cima é bolha
    d -= smoothstep(0.82, 0.25, g) * 0.5 * (1.0 - d * 0.75);
  }
  return max(d, 0.0) * mix(0.6, 1.25, h);
}
float hg(float c, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * KPI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
// devolve a luz da nuvem e, no w, quanto do céu passa por ela
vec4 nuvens(vec3 dir, float n, float j, vec3 deCeu){
  float t0 = NB / dir.y, t1 = min(NT / dir.y, t0 + 11.0), dt = (t1 - t0) / n, T = 1.0;
  vec3 L = vec3(0.0); float mu = dot(dir, uSol), pesoT = 0.0, somaT = 0.0;
  // a fase em três voltas de espalhamento: a luz que entra direto, a que já bateu uma vez e a que se perdeu lá dentro
  float f1 = mix(hg(mu, 0.8), hg(mu, -0.2), 0.45), f2 = mix(hg(mu, 0.4), hg(mu, -0.1), 0.45), f3 = 1.0 / (4.0 * KPI);
  for (int i = 0; i < 56; i++){
    if (float(i) >= n || T < 0.02) break;
    float t = t0 + dt * (float(i) + j);
    vec3 p = dir * t;
    float d = dens(p, 1.0);
    if (d > 0.002){
      float od = 0.0, passo = 0.05, a = 0.02;
      for (int k = 0; k < 5; k++){ od += dens(p + uSol * (a + passo * 0.5), k < 2 ? 1.0 : 0.0) * passo; a += passo; passo *= 1.75; }
      od *= 26.0;
      float luz = min(exp(-od) * f1, 0.35) * 0.8 + exp(-od * 0.3) * f2 * 0.42 + exp(-od * 0.07) * f3 * 0.16;
      float h = clamp((p.y - NB) / (NT - NB), 0.0, 1.0);
      luz *= 1.0 - 0.45 * exp(-d * 9.0) * clamp(0.5 - mu * 0.5, 0.0, 1.0);   // o "pó": o vão entre as bolhas escurece de costas pro sol
      vec3 S = uCorSol * luz * 4.0 * KPI + mix(uAmbB, uAmbA, 0.45 + 0.55 * h) * (0.3 + 0.7 * h) * 0.62 + uNoite * mix(vec3(0.034, 0.022, 0.018), vec3(0.008, 0.009, 0.016), h);
      float al = exp(-d * dt * 34.0);
      L += T * S * (1.0 - al); pesoT += T * (1.0 - al) * t; somaT += T * (1.0 - al);
      T *= al;
    }
  }
  // longe, a nuvem some no ar do horizonte
  float longe = exp(-(somaT > 0.0 ? pesoT / somaT : t0) * 0.03);
  float k = 1.0 - T;
  return vec4(mix(deCeu * k, L, longe), T);
}`;

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FRAG_ENV = GLSL_CEU + GLSL_NUVEM + /* glsl */`
varying vec3 vDir;
// a luz que chega numa rua de cidade não é só o céu azul: metade vem quicando das fachadas e do chão ensolarados.
// O ambiente leva o céu meio desbotado (a névoa da cidade) em cima e, embaixo do horizonte, o chão e as paredes
// claros pegando sol; assim a sombra fica levemente fria, não azul-piscina. As nuvens entram aqui também: é este
// mapa que o vidro do prédio, a lataria e o lago refletem.
void main(){
  vec3 d = normalize(vDir), c = ceuBase(vec3(d.x, max(d.y, 0.02), d.z), 0.0);
  float lu = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(lu), c, 0.72) * 0.86;
  if (d.y > 0.03){ vec4 n = nuvens(d, 18.0, 0.5, c); c = c * n.w + n.rgb * 0.9; }
  vec3 chao = vec3(0.62, 0.55, 0.47) * dot(ceuBase(vec3(0.0, 1.0, 0.0), 0.0), vec3(0.33)) * 1.6 + uCorSol * 0.06 * max(uSol.y, 0.0);
  c = mix(c, chao, smoothstep(0.05, -0.25, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;

// passo do céu de verdade: tela cheia, reconstrói a direção de cada pixel e marcha as nuvens.
// Cada quadro anda por um pedacinho diferente da nuvem e soma com o quadro anterior (nuvem tá no infinito: basta
// acompanhar o giro da câmera), então com poucos passos por quadro ela fica lisa e cheia de detalhe.
const CEU_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const CEU_FRAG = GLSL_CEU + GLSL_NUVEM + /* glsl */`
varying vec2 vUv;
uniform sampler2D tHist; uniform mat4 uInvProj, uCamRot, uPrevVP; uniform float uPassos, uMistura, uQuadro; uniform vec3 uNevoa; uniform vec2 uTam;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec2 treme = vec2(fract(uQuadro * 0.7548777), fract(uQuadro * 0.5698403)) - 0.5;
  vec2 uvT = vUv + (uMistura < 0.99 ? treme / uTam : vec2(0.0));
  vec4 v = uInvProj * vec4(uvT * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize((uCamRot * vec4(v.xyz / v.w, 0.0)).xyz);
  // o azul de verdade: a conta do ar sai desbotada (já vem com a curva da tela); aqui ela volta pra luz linear
  vec3 col = ceuBase(vec3(dir.x, max(dir.y, 0.0), dir.z), 0.0);
  col = pow(col, vec3(1.5)) * vec3(0.42, 0.42, 0.52); col /= 1.0 + dot(col, vec3(0.2126, 0.7152, 0.0722)) * 0.62;
  col += uNoite * mix(vec3(0.030, 0.022, 0.020), vec3(0.006, 0.009, 0.020), smoothstep(0.0, 0.55, dir.y));   // de noite, o brilho da cidade no ar
  // estrelas quando o sol vai embora
  if (uNoite > 0.0 && dir.y > 0.0){
    vec3 cel = floor(dir * 260.0);
    float s = h3(cel);
    if (s > 0.9965){ float pisca = 0.6 + 0.4 * sin(uTempo * (2.0 + s * 9.0) + s * 60.0); col += vec3(1.0, 0.92, 0.85) * uNoite * pisca * (s - 0.9965) * 900.0 * smoothstep(0.0, 0.25, dir.y); }
  }
  float passa = 1.0, y = max(dir.y, 0.0);
  if (dir.y > 0.02){
    // o cirro: fiapo de gelo a 8 km, penteado pelo vento
    vec2 c = dir.xz * (8.0 / (dir.y + 0.06)) + uTempo * vec2(0.012, 0.004);
    c = vec2(c.x * 0.86 + c.y * 0.5, c.y * 0.86 - c.x * 0.5);
    float torce = texture(tRuido, vec3(c * 0.014, 0.61)).b - 0.5;
    float ci = texture(tRuido, vec3(c.x * 0.02 + torce * 0.35, c.y * 0.034 + torce * 0.5, 0.2)).r * 0.6 + texture(tRuido, vec3(c.x * 0.05 + torce * 0.9, c.y * 0.15 + torce, 0.8)).r * 0.4;
    float a = smoothstep(0.42, 0.95, ci + torce * 0.5) * 0.42 * smoothstep(0.04, 0.3, dir.y);
    float mu = dot(dir, uSol);
    col = mix(col, uCorSol * (0.62 + 0.9 * pow(max(mu, 0.0), 12.0)) + uAmbA * 0.35, a);
    passa *= 1.0 - a * 0.4;
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uQuadro * 0.61803399);
    vec4 n = nuvens(dir, uPassos, ign, col);
    col = col * n.w + n.rgb; passa *= n.w;
  }
  // o ar grosso perto do horizonte, na mesma cor da névoa que apaga os prédios de longe (o céu e a cidade se encontram)
  col = mix(col, uNevoa, exp(-y * 16.0) * 0.6);
  if (dir.y < 0.0) col = mix(col, uNevoa * 0.9, smoothstep(0.0, -0.1, dir.y));
  vec4 agora = vec4(col, passa);
  vec4 q = uPrevVP * vec4(dir, 0.0);
  vec2 uh = q.xy / q.w * 0.5 + 0.5;
  float m = uMistura;
  if (q.w <= 0.0 || uh.x < 0.0 || uh.y < 0.0 || uh.x > 1.0 || uh.y > 1.0) m = 1.0;
  gl_FragColor = m > 0.99 ? agora : mix(texture2D(tHist, uh), agora, m);
}`;
const COPIA_FRAG = /* glsl */`varying vec2 vUv; uniform sampler2D tCor; void main(){ gl_FragColor = texture2D(tCor, vUv); }`;

// ---- a sombra das nuvens no chão ----
// Uma imagem que repete a cada 1,3 km diz onde tem nuvem; toda superfície que o sol ilumina olha pra ela na direção
// do sol e perde a luz direta ali. A mancha anda com o vento por cima da rua, do prédio, do macaco e do povo.
// Entra direto na conta da luz do three (só na primeira luz direcional, o sol), então vale pra todo material.
const NUVS_FRAG = /* glsl */`varying vec2 vUv; uniform sampler3D tRuido;
void main(){ float f = texture(tRuido, vec3(vUv, 0.42)).b * 0.75 + texture(tRuido, vec3(vUv, 0.71)).r * 0.45 + texture(tRuido, vec3(vUv * 3.0, 0.2)).g * 0.1;
  gl_FragColor = vec4(vec3(smoothstep(0.7, 0.84, f)), 1.0); }`;
const NUVS = { uni: { tNuvS: { value: null }, uNuvS: { value: new THREE.Vector4(0, 0, 1 / 1300, 0) }, uNuvK: { value: new THREE.Vector2() },
  tLonge: { value: null }, uLongeM: { value: new THREE.Matrix4() }, uPertoM: { value: new THREE.Matrix4() }, uLongeT: { value: 0 } } };
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
  `getDirectionalLightInfo( directionalLight, directLight );
		#if defined( SOMBRA_NUVEM ) && ( UNROLLED_LOOP_INDEX < 1 )
		directLight.color *= solNaNuvem( vViewPosition, geometryNormal );
		#endif`);
function sombraNuvem(sh) {
  if (!sh.fragmentShader.includes('#include <lights_fragment_begin>') || sh.fragmentShader.includes('SOMBRA_NUVEM')) return;
  Object.assign(sh.uniforms, NUVS.uni);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
  #define SOMBRA_NUVEM
  uniform sampler2D tNuvS; uniform vec4 uNuvS; uniform vec2 uNuvK;
  uniform sampler2D tLonge; uniform mat4 uLongeM, uPertoM; uniform float uLongeT;
  float longeEm(vec2 uv, float z){ return step(z, dot(texture2D(tLonge, uv), vec4(1.0, 1.0 / 256.0, 1.0 / 65536.0, 1.0 / 16777216.0)) * 255.0 / 256.0 + 0.0012); }
  float solNaNuvem(vec3 vv, vec3 nv){
    vec3 w = cameraPosition - vv * mat3(viewMatrix);
    float s = 1.0 - uNuvS.w * texture2D(tNuvS, (w.xz - uNuvK * w.y + uNuvS.xy) * uNuvS.z).r;
    // fora do quadrado da sombra fina: a sombra dos prédios de longe, mais grossa
    if (uLongeT > 0.0){
      vec3 p = (uPertoM * vec4(w, 1.0)).xyz; float k = smoothstep(0.47, 0.5, max(abs(p.x - 0.5), abs(p.y - 0.5)));
      vec3 q = (uLongeM * vec4(w + nv * mat3(viewMatrix) * 0.6, 1.0)).xyz; float b = max(abs(q.x - 0.5), abs(q.y - 0.5));
      if (k > 0.0 && b < 0.499){
        vec2 t = q.xy * uLongeT - 0.5, i = (floor(t) + 0.5) / uLongeT, f = fract(t); float e = 1.0 / uLongeT;
        float l = mix(mix(longeEm(i, q.z), longeEm(i + vec2(e, 0.0), q.z), f.x), mix(longeEm(i + vec2(0.0, e), q.z), longeEm(i + vec2(e), q.z), f.x), f.y);
        s *= mix(1.0, l, k * smoothstep(0.499, 0.46, b));
      }
    }
    return s;
  }`);
}
// todo material passa por aqui: quem não mexe no shader usa o padrão; quem mexe roda o dele e depois este
Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', {
  configurable: true, get() { return sombraNuvem; },
  set(f) {
    const w = function (sh, r) { f.call(this, sh, r); sombraNuvem(sh); };
    w.toString = () => f.toString() + '|nuvem';
    Object.defineProperty(this, 'onBeforeCompile', { value: w, writable: true, configurable: true, enumerable: false });
  },
});

// a mesma conta em JavaScript, pra cor da névoa, da luz do sol e do ambiente acompanharem o céu
function ceuJS(dir, sol, P) {
  const sunE = (zc => 1000 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - Math.acos(clamp(zc, -1, 1))) / 1.5))))(sol[1]);
  const TR = [5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5], MC = [1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14];
  const bR = TR.map(v => v * P.ray), bM = MC.map(v => 0.434 * (0.2 * P.turb) * 10E-18 * v * P.mie);
  const zen = Math.acos(Math.max(0, dir[1]));
  const inv = 1 / (Math.cos(zen) + 0.15 * Math.pow(93.885 - zen * 180 / Math.PI, -1.253));
  const ct = dir[0] * sol[0] + dir[1] * sol[1] + dir[2] * sol[2];
  const rP = 0.05968310365946075 * (1 + Math.pow(ct * 0.5 + 0.5, 2));
  const g2 = P.g * P.g, mP = 0.07957747154594767 * ((1 - g2) / Math.pow(1 - 2 * P.g * ct + g2, 1.5));
  const out = [0, 0, 0], fex = [0, 0, 0];
  const mixF = clamp(Math.pow(1 - sol[1], 5), 0, 1);
  for (let c = 0; c < 3; c++) {
    const Fex = Math.exp(-(bR[c] * 8.4E3 * inv + bM[c] * 1.25E3 * inv)); fex[c] = Fex;
    const fat = (bR[c] * rP + bM[c] * mP) / (bR[c] + bM[c]);
    let Lin = Math.pow(sunE * fat * (1 - Fex), 1.5);
    Lin *= lerp(1, Math.pow(sunE * fat * Fex, 0.5), mixF);
    const v = (Lin + 0.1 * Fex) * 0.04 + [0, 0.0003, 0.00075][c];
    out[c] = Math.pow(v, 1 / 2.4);
  }
  return { cor: out, fex };
}

class Ceu {
  constructor(renderer) {
    this.r = renderer;
    this.P = { ray: 1.3, turb: 3.2, mie: 0.0048, g: 0.78 };   // o ar de cidade de verdade: o azul mais claro, o horizonte esbranquiçado de poeira e calor
    this.sol = new THREE.Vector3(-0.6, 0.4, -0.7).normalize();
    this.uni = {
      uSol: { value: this.sol }, uRay: { value: this.P.ray }, uTurb: { value: this.P.turb }, uMie: { value: this.P.mie }, uG: { value: this.P.g },
      uInvProj: { value: new THREE.Matrix4() }, uCamRot: { value: new THREE.Matrix4() }, uTempo: { value: 0 }, uCobre: { value: 0.37 }, uNoite: { value: 0 },
      uPassos: { value: 26 }, tRuido: { value: null }, tHist: { value: null }, uPrevVP: { value: new THREE.Matrix4() }, uMistura: { value: 1 }, uQuadro: { value: 0 }, uNevoa: { value: new THREE.Color() }, uTam: { value: new THREE.Vector2(4, 4) }, uCorSol: { value: new THREE.Color() }, uAmbA: { value: new THREE.Color() }, uAmbB: { value: new THREE.Color() },
    };
    this.mat = new THREE.ShaderMaterial({ vertexShader: CEU_VERT, fragmentShader: CEU_FRAG, uniforms: this.uni, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.cena = new THREE.Scene(); this.cena.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const alvo = () => { const r = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); r.texture.minFilter = r.texture.magFilter = THREE.LinearFilter; return r; };
    this.rt = alvo(); this.hist = alvo(); this.uni.tHist.value = this.hist.texture;
    this.copia = new THREE.ShaderMaterial({ vertexShader: CEU_VERT, fragmentShader: COPIA_FRAG, uniforms: { tCor: { value: this.rt.texture } }, depthTest: false, depthWrite: false });
    this.vpR = new THREE.Matrix4(); this.novo = true;
    this.assaRuido();
    // o céu com as nuvens, numa esfera, pro ambiente PBR
    this.envMat = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG_ENV, uniforms: this.uni, side: THREE.BackSide, depthWrite: false });
    this.envCena = new THREE.Scene();
    this.envCena.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.envMat));
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.env = null; this.envElev = 99;
    this.frac = 0.38;
  }
  passa(mat, alvo, camada) { this.quad.material = mat; this.r.setRenderTarget(alvo, camada || 0); this.r.render(this.cena, this.cam); }
  // o cubo de ruído (64 fatias) e a imagem da sombra das nuvens, uma vez só, na placa de vídeo
  assaRuido() {
    const N = 64, r3 = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false }), t = r3.texture;
    t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.generateMipmaps = false;
    const m = new THREE.ShaderMaterial({ vertexShader: CEU_VERT, fragmentShader: RUIDO_FRAG, uniforms: { uZ: { value: 0 } }, depthTest: false, depthWrite: false });
    for (let i = 0; i < N; i++) { m.uniforms.uZ.value = (i + 0.5) / N; this.passa(m, r3, i); }
    this.uni.tRuido.value = t;
    const rs = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false }); rs.texture.wrapS = rs.texture.wrapT = THREE.RepeatWrapping; rs.texture.minFilter = rs.texture.magFilter = THREE.LinearFilter;
    const ms = new THREE.ShaderMaterial({ vertexShader: CEU_VERT, fragmentShader: NUVS_FRAG, uniforms: { tRuido: this.uni.tRuido }, depthTest: false, depthWrite: false });
    this.passa(ms, rs); NUVS.uni.tNuvS.value = rs.texture;
    m.dispose(); ms.dispose(); this.quad.material = this.mat; this.r.setRenderTarget(null);
  }
  tamanho(w, h) {
    const W = Math.max(64, Math.round(w * this.frac)), H = Math.max(64, Math.round(h * this.frac));
    if (this.rt.width !== W || this.rt.height !== H) { this.rt.setSize(W, H); this.hist.setSize(W, H); this.uni.uTam.value.set(W, H); this.novo = true; }
  }
  // elevação e rumo do sol pela hora do jogo (0 = 16h, 1 = 18h): o sol se põe pela esquerda, atrás da mata
  poeHora(f) {
    // f vai de 0 (16h) a 1,5 (19h). O sol de Londrina no verão: às 16h ainda alto (uns 42 graus), deitando devagar,
    // some lá pelas 18h15 e o céu escurece até umas 18h40 (a noite é a reta final do dia, com os postes acesos)
    const hr = 16 + f * 2;
    const elev = (hr < 18.25 ? lerp(42, 0, Math.pow((hr - 16) / 2.25, 1.1)) : lerp(0, -14, clamp((hr - 18.25) / 0.6, 0, 1.4))) * Math.PI / 180;
    const az = lerp(-0.95, -1.15, f / 1.5);
    this.sol.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev) * 0.9).normalize();
    this.elev = elev;
    const P = this.P, s = [this.sol.x, this.sol.y, this.sol.z];
    // cor da luz do sol: a transmitância na direção dele (avermelha quando baixa)
    const ex = ceuJS([this.sol.x, Math.max(this.sol.y, 0.02), this.sol.z], s, P).fex;
    const mx = Math.max(ex[0], 1e-4);
    const forca = sstep(-0.06, 0.06, this.sol.y);
    // no fim do poente a conta dá vermelho puro; o ar de verdade ainda espalha dourado e rosa
    this.corSol = new THREE.Color(ex[0] / mx, ex[1] / mx, ex[2] / mx).lerp(new THREE.Color(1, 0.62, 0.42), 0.55 * sstep(0.16, 0.0, this.sol.y)).multiplyScalar(forca);
    const cz = ceuJS([0, 1, 0], s, P).cor, ch = ceuJS([this.sol.x * 0.3, 0.06, -0.95], s, P).cor;
    this.corZenite = new THREE.Color(cz[0], cz[1], cz[2]);
    this.corHorizonte = new THREE.Color(ch[0], ch[1], ch[2]);
    const hs = ceuJS([this.sol.x, 0.04, this.sol.z], s, P).cor;
    this.corPoente = new THREE.Color(hs[0], hs[1], hs[2]);
    this.noite = sstep(0.02, -0.11, this.sol.y);
    const u = this.uni;
    // na nuvem, o poente é dourado com rosa, não laranja puro
    u.uCorSol.value.copy(this.corSol).lerp(new THREE.Color(forca, forca * 0.72, forca * 0.62), 0.38 * sstep(0.3, 0.02, this.sol.y)).multiplyScalar(1.35);
    u.uAmbA.value.copy(this.corZenite).multiplyScalar(0.55);
    u.uAmbB.value.copy(this.corHorizonte).multiplyScalar(0.42);
    u.uNoite.value = this.noite;
  }
  // o ambiente só é refeito quando o sol andou o bastante (refazer custa uns milissegundos)
  ambiente(cena, forcar) {
    if (!forcar && Math.abs(this.elev - this.envElev) < 0.03) return;
    this.envElev = this.elev;
    const novo = this.pmrem.fromScene(this.envCena, 0, 0.1, 100);
    if (this.env) this.env.dispose();
    this.env = novo;
    cena.environment = novo.texture;
  }
  desenha(camera, tempo) {
    const u = this.uni;
    u.uInvProj.value.copy(camera.projectionMatrixInverse);
    u.uCamRot.value.extractRotation(camera.matrixWorld);
    u.uTempo.value = tempo;
    u.uQuadro.value = (u.uQuadro.value + 1) % 4096;
    u.uMistura.value = this.novo ? 1 : 0.1; this.novo = false;
    // a mancha da nuvem no chão anda com o vento e escorrega com o sol (o sol muito baixo não estica ela até o infinito)
    const S = this.sol, ky = Math.max(S.y, 0.22);
    NUVS.uni.uNuvS.value.set(tempo * 8.5, tempo * 3.4, 1 / 1300, 0.78 * sstep(0.02, 0.2, S.y)); NUVS.uni.uNuvK.value.set(S.x / ky, S.z / ky);
    this.passa(this.mat, this.rt);
    // guarda este quadro pro próximo, com o giro que a câmera tinha
    this.passa(this.copia, this.hist);
    this.vpR.extractRotation(camera.matrixWorld).invert(); u.uPrevVP.value.multiplyMatrices(camera.projectionMatrix, this.vpR);
  }
}
