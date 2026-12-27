// ===== o pós-processamento: motion blur, a névoa do ar (perspectiva atmosférica), o filme =====
// A cena vai pra uma imagem HDR com a profundidade junto. Cada pixel volta pro mundo pela profundidade e é
// projetado de novo com a câmera do quadro anterior: a diferença é o quanto ele andou na tela, e o borrão
// segue esse caminho. O macaco escreve alfa 0 (ver marcaPersonagem) e não borra: a câmera anda com ele.
// Depois, a névoa: quanto mais longe, mais o ar some com a cor e põe a do céu, e contra o sol o ar acende.
const POS_FRAG = /* glsl */`
uniform sampler2D tCor, tProf; uniform mat4 uInvVP, uPrevVP; uniform vec2 uRes;
uniform float uBlur, uExpo, uTempo, uDens, uVinheta; uniform vec3 uCam, uSol, uCorSol, uNevoa;
varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  float z = texture2D(tProf, vUv).x;
  vec4 ndc = vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
  vec4 wp = uInvVP * ndc; wp.xyz /= wp.w;
  vec4 pp = uPrevVP * vec4(wp.xyz, 1.0);
  vec2 vel = (vUv - (pp.xy / pp.w * 0.5 + 0.5)) * uBlur;
  float L = length(vel);
  if (L > 0.045) vel *= 0.045 / L;
  vec4 c0 = texture2D(tCor, vUv);
  vec3 acc = c0.rgb; float w = 1.0;
  if (c0.a > 0.5 && L * max(uRes.x, uRes.y) > 0.75){
    float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTempo * 7.0) * 43758.5453);
    for (int i = 0; i < 8; i++){
      float t = (float(i) + j) / 8.0 - 0.5;
      vec4 s = texture2D(tCor, vUv + vel * t);
      float m = step(0.5, s.a);          // amostra que caiu no macaco não entra (senão ele borra no fundo)
      acc += s.rgb * m; w += m;
    }
  }
  vec3 col = acc / w;
  if (z < 0.99999){
    vec3 d = wp.xyz - uCam; float dist = length(d); vec3 v = d / dist;
    vec3 ext = exp(-dist * uDens * vec3(0.62, 0.8, 1.1));
    float mu = dot(v, uSol), g = 0.72;
    float mie = (1.0 - g * g) / (12.566 * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
    col = col * ext + (uNevoa + uCorSol * mie * 0.9) * (1.0 - ext);
  }
  col *= uExpo;
  col = aces(col);
  // regra da casa: nenhum pixel com o verde mandando (o céu e a névoa às vezes puxam pro verde-água)
  float rb = max(col.r, col.b);
  col.g = min(col.g, rb * 1.02 + 0.006);
  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q, q) * uVinheta;
  col = srgb(col);
  float gr = fract(sin(dot(gl_FragCoord.xy + uTempo * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  col += (gr - 0.5) * 0.022;
  gl_FragColor = vec4(col, 1.0);
}`;

class Pos {
  constructor(renderer) {
    this.r = renderer;
    this.hdr = renderer.capabilities.isWebGL2 && !!renderer.extensions.get('EXT_color_buffer_float');
    this.rt = null;
    this.uni = {
      tCor: { value: null }, tProf: { value: null }, uInvVP: { value: new THREE.Matrix4() }, uPrevVP: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2(1, 1) },
      uBlur: { value: 1 }, uExpo: { value: 1 }, uTempo: { value: 0 }, uDens: { value: 0.0011 }, uVinheta: { value: 0.9 },
      uCam: { value: new THREE.Vector3() }, uSol: { value: new THREE.Vector3() }, uCorSol: { value: new THREE.Color() }, uNevoa: { value: new THREE.Color() },
    };
    this.mat = new THREE.ShaderMaterial({ vertexShader: CEU_VERT, fragmentShader: POS_FRAG, uniforms: this.uni, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.quad.frustumCulled = false;
    this.cena = new THREE.Scene(); this.cena.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.prev = new THREE.Matrix4(); this.temPrev = false;
  }
  tamanho(w, h, amostras) {
    if (this.rt && this.rt.width === w && this.rt.height === h && this.rt.samples === amostras) return;
    if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); }
    const dt = new THREE.DepthTexture(w, h); dt.type = THREE.UnsignedIntType;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: this.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: amostras, depthTexture: dt, depthBuffer: true });
    this.uni.tCor.value = this.rt.texture; this.uni.tProf.value = dt;
    this.uni.uRes.value.set(w, h);
  }
  // desenha a cena na imagem HDR e depois passa o filtro pra tela
  desenha(cena, camera, dt, tempo) {
    const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.r.setRenderTarget(this.rt);
    this.r.setClearColor(0x000000, 1);
    this.r.clear(true, true, false);
    this.r.render(cena, camera);
    if (this.depois) { this.r.autoClear = false; this.depois(); this.r.autoClear = true; }
    const u = this.uni;
    u.uInvVP.value.copy(vp).invert();
    u.uPrevVP.value.copy(this.temPrev ? this.prev : vp);
    // obturador de meio quadro, igual em 30 ou 120 quadros por segundo
    u.uBlur.value = this.blurLiga ? clamp((1 / 60) / Math.max(dt, 1e-3), 0.3, 2.5) * 0.55 * (this.blurForca || 1) : 0;
    u.uTempo.value = tempo;
    u.uCam.value.copy(camera.position);
    this.prev.copy(vp); this.temPrev = true;
    this.r.setRenderTarget(null);
    this.r.render(this.cena, this.cam);
  }
}
// o macaco e o cipó dele escrevem alfa 0 na imagem: é o recado pro motion blur não borrar ele
function marcaPersonagem(mat) {
  mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 0.0;'); };
  mat.customProgramCacheKey = () => 'personagem';
  return mat;
}
