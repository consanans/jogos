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

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main(){ vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_FRAG_ENV = GLSL_CEU + /* glsl */`
varying vec3 vDir; uniform vec3 uCorSol;
// a luz que chega numa rua de cidade não é só o céu azul: metade vem quicando das fachadas e do chão ensolarados.
// O ambiente leva o céu meio desbotado (a névoa da cidade) em cima e, embaixo do horizonte, o chão e as paredes
// claros pegando sol; assim a sombra fica levemente fria, não azul-piscina.
void main(){
  vec3 d = normalize(vDir), c = ceuBase(vec3(d.x, max(d.y, 0.02), d.z), 0.0);
  float lu = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(lu), c, 0.55);
  vec3 chao = vec3(0.62, 0.55, 0.47) * dot(ceuBase(vec3(0.0, 1.0, 0.0), 0.0), vec3(0.33)) * 1.6 + uCorSol * 0.06 * max(uSol.y, 0.0);
  c = mix(c, chao, smoothstep(0.05, -0.25, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;

// passo do céu de verdade: tela cheia, reconstrói a direção de cada pixel e marcha as nuvens
const CEU_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const CEU_FRAG = GLSL_CEU + /* glsl */`
varying vec2 vUv;
uniform mat4 uInvProj, uCamRot; uniform float uTempo, uCobre, uNoite, uPassos; uniform vec3 uCorSol, uAmbA, uAmbB;
float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vn(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
// a camada de cúmulo de fim de tarde: base em 1,4 km, topo em 2,8 km, o vento empurrando
float dens(vec3 p){
  float h = (p.y - 1.4) / 1.4;
  if (h < 0.0 || h > 1.0) return 0.0;
  float perfil = smoothstep(0.0, 0.12, h) * smoothstep(1.0, 0.35, h);
  vec3 q = p * vec3(0.42, 0.7, 0.42) + vec3(uTempo * 0.018, 0.0, uTempo * 0.007);
  float forma = fbm(q);
  float d = forma - (1.0 - uCobre) - (1.0 - perfil) * 0.45;
  if (d <= 0.0) return 0.0;
  d -= (vn(p * 3.1 + uTempo * 0.03) - 0.5) * 0.12;   // a borda roída pelo vento
  return clamp(d, 0.0, 1.0) * 3.2;
}
float hg(float c, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * KPI * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
void main(){
  vec4 v = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize((uCamRot * vec4(v.xyz / v.w, 0.0)).xyz);
  vec3 col = ceuBase(dir, 1.0);
  // estrelas quando o sol vai embora
  if (uNoite > 0.0 && dir.y > 0.0){
    vec3 cel = floor(dir * 260.0);
    float s = h3(cel);
    if (s > 0.9965){ float pisca = 0.6 + 0.4 * sin(uTempo * (2.0 + s * 9.0) + s * 60.0); col += vec3(1.0, 0.92, 0.85) * uNoite * pisca * (s - 0.9965) * 900.0 * smoothstep(0.0, 0.25, dir.y); }
  }
  if (dir.y > 0.015){
    float t0 = 1.4 / dir.y, t1 = min(2.8 / dir.y, t0 + 14.0);
    float n = uPassos, dt = (t1 - t0) / n;
    float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTempo) * 43758.5453);
    float T = 1.0; vec3 L = vec3(0.0);
    float mu = dot(dir, uSol);
    float fase = mix(hg(mu, 0.62), hg(mu, -0.25), 0.35) * 4.0 * KPI;
    for (int i = 0; i < 24; i++){
      if (float(i) >= n || T < 0.03) break;
      vec3 p = dir * (t0 + dt * (float(i) + j));
      float d = dens(p);
      if (d > 0.002){
        // dois passos em direção ao sol: o quanto essa nuvem tá na sombra dela mesma
        float ds = dens(p + uSol * 0.18) + dens(p + uSol * 0.5) * 1.4;
        float luz = exp(-ds * 1.1) * (1.0 - exp(-d * 2.2)) * 1.8;   // e o "pó": a borda fina acende
        float hh = clamp((p.y - 1.4) / 1.4, 0.0, 1.0);
        vec3 amb = mix(uAmbB, uAmbA, hh);
        vec3 S = (uCorSol * luz * fase + amb) * d;
        float a = exp(-d * dt * 2.4);
        L += T * S * (1.0 - a) / max(d, 1e-3);
        T *= a;
      }
    }
    // longe, a nuvem some na névoa do horizonte
    float longe = exp(-t0 * 0.035);
    col = mix(col, col * T + L, longe);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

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
    this.P = { ray: 1.15, turb: 4.6, mie: 0.0062, g: 0.8 };   // o ar de cidade de verdade: o azul mais claro, o horizonte esbranquiçado de poeira e calor
    this.sol = new THREE.Vector3(-0.6, 0.4, -0.7).normalize();
    this.uni = {
      uSol: { value: this.sol }, uRay: { value: this.P.ray }, uTurb: { value: this.P.turb }, uMie: { value: this.P.mie }, uG: { value: this.P.g },
      uInvProj: { value: new THREE.Matrix4() }, uCamRot: { value: new THREE.Matrix4() }, uTempo: { value: 0 }, uCobre: { value: 0.44 }, uNoite: { value: 0 },
      uPassos: { value: 16 }, uCorSol: { value: new THREE.Color() }, uAmbA: { value: new THREE.Color() }, uAmbB: { value: new THREE.Color() },
    };
    this.mat = new THREE.ShaderMaterial({ vertexShader: CEU_VERT, fragmentShader: CEU_FRAG, uniforms: this.uni, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    this.cena = new THREE.Scene(); this.cena.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.rt.texture.minFilter = this.rt.texture.magFilter = THREE.LinearFilter;
    // o céu sem nuvem, numa esfera, pro ambiente PBR
    this.envMat = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG_ENV, uniforms: this.uni, side: THREE.BackSide, depthWrite: false });
    this.envCena = new THREE.Scene();
    this.envCena.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), this.envMat));
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.env = null; this.envElev = 99;
    this.frac = 0.38;
  }
  tamanho(w, h) {
    const W = Math.max(64, Math.round(w * this.frac)), H = Math.max(64, Math.round(h * this.frac));
    if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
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
    this.corSol = new THREE.Color(ex[0] / mx, ex[1] / mx, ex[2] / mx).multiplyScalar(forca);
    const cz = ceuJS([0, 1, 0], s, P).cor, ch = ceuJS([this.sol.x * 0.3, 0.06, -0.95], s, P).cor;
    this.corZenite = new THREE.Color(cz[0], cz[1], cz[2]);
    this.corHorizonte = new THREE.Color(ch[0], ch[1], ch[2]);
    const hs = ceuJS([this.sol.x, 0.04, this.sol.z], s, P).cor;
    this.corPoente = new THREE.Color(hs[0], hs[1], hs[2]);
    this.noite = sstep(0.02, -0.11, this.sol.y);
    const u = this.uni;
    u.uCorSol.value.copy(this.corSol).multiplyScalar(1.35);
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
    this.r.setRenderTarget(this.rt);
    this.r.render(this.cena, this.cam);
  }
}
