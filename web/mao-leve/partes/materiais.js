// ---------- os materiais de verdade (PBR escaneado) ----------
// Asfalto, placa de calçada, capim seco, terra roxa, telha, concreto, reboco, tábua e casca vêm de foto (pbr/empacota.py,
// Poly Haven, CC0): cor, relevo, aspereza e oclusão medidos no material de verdade. O que é desenho de Londrina (o
// petit-pavé, as fachadas, a pista) continua de receita, com o reboco escaneado por cima.
// Se o aparelho não abrir alguma imagem, a receita antiga dela assume e o jogo segue.
const ESCALA_PBR = { asfalto: 1.5, calcada: 1, gramado: 4.5, terra: 1, telha: 1, concreto: 1, madeira: 1, casca: 1 };   // quantas vezes a foto cabe onde a receita cabia uma
let DET = { reboco: null, asfalto: null, concreto: null };   // relevo (rg), aspereza (b) e claro-escuro (a) num quadro só, pra camada de detalhe
const FOTOS_PBR = [];   // as que abriram neste aparelho
async function carregaPbr(T, passo) {
  const nomes = Object.keys(PBR_DADOS), abre = async b => { const im = new Image(); im.src = 'data:image/webp;base64,' + b; await im.decode(); return im; };
  for (let k = 0; k < nomes.length; k++) {
    const nome = nomes[k];
    try {
      const [ic, im] = await Promise.all([abre(PBR_DADOS[nome].c), abre(PBR_DADOS[nome].m)]), n = im.width / 2;
      const cv = document.createElement('canvas'); cv.width = cv.height = n * 2; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const q = x.getImageData(0, 0, n * 2, n * 2).data;
      x.clearRect(0, 0, n * 2, n * 2); x.drawImage(ic, 0, 0, n, n); const lc = x.getImageData(0, 0, n, n).data; let ml = 0; for (let i = 0; i < n * n; i++) ml += lc[i * 4] * 0.3 + lc[i * 4 + 1] * 0.59 + lc[i * 4 + 2] * 0.11; ml /= n * n;
      const nor = new Uint8Array(n * n * 4), orm = new Uint8Array(n * n * 4), det = nome in DET ? new Uint8Array(n * n * 4) : null;
      for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
        const o = ((n - 1 - y) * n + xx) * 4, a = (y * n * 2 + xx) * 4, b = a + n * 4, c = ((y + n) * n * 2 + xx) * 4, d = c + n * 4;   // de cabeça pra cima: a linha 0 da textura é o pé da imagem
        const nx = q[a] / 127.5 - 1, ny = q[b] / 127.5 - 1, nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
        nor[o] = q[a]; nor[o + 1] = q[b]; nor[o + 2] = (nz * 0.5 + 0.5) * 255; nor[o + 3] = 255; orm[o] = q[d]; orm[o + 1] = q[c]; orm[o + 3] = 255;
        if (det) { const i = (y * n + xx) * 4; det[o] = q[a]; det[o + 1] = q[b]; det[o + 2] = q[c]; det[o + 3] = clamp((lc[i] * 0.3 + lc[i + 1] * 0.59 + lc[i + 2] * 0.11) / ml * 127.5 * (0.35 + 0.65 * q[d] / 255), 0, 255); }
      }
      const dt = (d, an = Math.min(2, ANISO)) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = an; t.needsUpdate = true; return t; };
      const map = new THREE.Texture(ic); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = ANISO; map.needsUpdate = true;
      const r = { map, normalMap: dt(nor), orm: dt(orm), emissiveMap: null, foto: true }, e = ESCALA_PBR[nome] || 1;
      [r.map, r.normalMap, r.orm].forEach(t => t.repeat.set(e, e)); if (det) DET[nome] = dt(det, 1); if (RECEITAS[nome]) T[nome] = r; FOTOS_PBR.push(nome);
    } catch (e) { /* essa imagem não abriu: fica a receita */ }
    passo && passo(k + 1, nomes.length); await new Promise(r => setTimeout(r, 0));
  }
}
// quanto detalhe o aparelho aguenta: 0 = só a foto, 1 = completo (a qualidade manda aqui, sem recompilar nada)
const DETALHE = { value: 1 };
// ---- o chão sem repetição: a mesma textura lida em dois deslocamentos sorteados pelo lugar, misturados aos poucos ----
// (a técnica do Inigo Quilez). O capim, o asfalto e a terra param de mostrar o quadradinho repetido quando vistos de cima.
// Os dois deslocamentos se revezam (um par, outro ímpar) e cada um só troca de lugar quando tá com peso zero: assim a
// leitura é a comum, sem o textureGrad, que dobrava o custo do quadro.
const GLSL_SEMREP = /* glsl */`
uniform float uDetalhe; vec4 sr_a; float sr_f;
void srPrepara(vec2 m){ sr_f = 0.0; sr_a = vec4(0.0); if (uDetalhe < 0.5) return; float l = (rsj(m * 0.11) * 0.7 + rsj(m * 0.031 + 5.0) * 0.3) * 9.0, i = floor(l), f = smoothstep(0.3, 0.7, l - i), par = 2.0 * floor((l + 1.0) * 0.5), imp = 2.0 * floor(l * 0.5) + 1.0;
  sr_f = mod(i, 2.0) < 0.5 ? f : 1.0 - f; sr_a = vec4(sin(vec2(3.0, 7.0) * par), sin(vec2(3.0, 7.0) * imp)); }
vec4 srLe(sampler2D t, vec2 uv){ vec4 a = texture2D(t, uv + sr_a.xy); if (uDetalhe < 0.5) return a; return mix(a, texture2D(t, uv + sr_a.zw), sr_f); }`;
function semRepeticao(mat) {
  return encadeia(mat, sh => {
    sh.uniforms.uDetalhe = DETALHE;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoR;').replace('#include <project_vertex>', '#include <project_vertex>\nvMundoR = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoR;\n' + (sh.fragmentShader.includes('float rsj(') ? '//SR//' : RUIDO_SJ + '\n//SR//'))
      .replace('#include <map_fragment>', 'srPrepara(vMundoR.xz); diffuseColor *= srLe(map, vMapUv);')
      .replace('#include <roughnessmap_fragment>', 'vec4 texelRoughness = srLe(roughnessMap, vRoughnessMapUv); float roughnessFactor = roughness * texelRoughness.g;')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = srLe(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN);');
    // as funções entram depois do ruído, seja quem for que trouxe ele
    const f = sh.fragmentShader, i = f.indexOf('float fsj('), j = f.indexOf('\n', f.indexOf('rsj(p * 4.3', i)); sh.fragmentShader = (f.slice(0, j) + GLSL_SEMREP + f.slice(j)).replace('//SR//', '');
  }, 'semrep');
}
// ---- a camada de detalhe: o reboco (ou o concreto) escaneado, lido pela posição no mundo, por cima de qualquer parede ----
// De perto a parede tem grão, bolha e aspereza de verdade; de longe a textura some sozinha no mipmap. O vidro não leva
// reboco: vira espelho escuro (metal), e cada folha de janela fica um fio torta, como na rua, e reflete um pedaço de céu.
function comDetalhe(mat, qual, o = {}) {
  if (!DET[qual]) return mat; const esc = (o.esc || 0.6).toFixed(3), fo = (o.forca || 0.8).toFixed(2);
  return encadeia(mat, sh => {
    sh.uniforms.tDet = { value: DET[qual] }; sh.uniforms.uDetalhe = DETALHE;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoD, vNorD;').replace('#include <project_vertex>', '#include <project_vertex>\nvMundoD = (modelMatrix * vec4(transformed, 1.0)).xyz; vNorD = mat3(modelMatrix) * objectNormal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundoD, vNorD; uniform sampler2D tDet;\nuniform float uDetalhe;\nfloat hdt(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 aN = abs(vNorD), eT, eB; vec2 uvD; if (aN.y > aN.x && aN.y > aN.z) { eT = vec3(1.0, 0.0, 0.0); eB = vec3(0.0, 0.0, -1.0); uvD = vec2(vMundoD.x, -vMundoD.z); } else if (aN.x > aN.z) { float s = sign(vNorD.x); eT = vec3(0.0, 0.0, -s); eB = vec3(0.0, 1.0, 0.0); uvD = vec2(-s * vMundoD.z, vMundoD.y); } else { float s = sign(vNorD.z); eT = vec3(s, 0.0, 0.0); eB = vec3(0.0, 1.0, 0.0); uvD = vec2(s * vMundoD.x, vMundoD.y); }
        vec2 gx = dFdx(uvD) * ${esc}, gy = dFdy(uvD) * ${esc}; float longe = max(dot(gx, gx), dot(gy, gy));   // de longe o grão já virou média: nem lê a textura
        vec4 dt = vec4(0.5, 0.5, 0.88, 0.5); if (uDetalhe > 0.5 && longe < 0.0016) dt = mix(textureGrad(tDet, uvD * ${esc}, gx, gy), dt, smoothstep(0.0004, 0.0016, longe));
        vec2 dn = dt.rg * 2.0 - 1.0; mat3 vW = mat3(viewMatrix);
        float vidro = ${o.vidro ? '1.0 - smoothstep(0.07, 0.14, roughnessFactor)' : '0.0'}, k = (1.0 - vidro) * ${fo};
        normal = normalize(normal + vW * (eT * dn.x + eB * dn.y) * k);
        diffuseColor.rgb *= mix(1.0, dt.a * 2.0, k * ${(o.cor || 0.7).toFixed(2)}); roughnessFactor = clamp(mix(roughnessFactor, roughnessFactor * (0.55 + dt.b * 0.5), k), 0.04, 1.0);
        ${o.vidro ? `if (vidro > 0.5) { vec2 folha = floor(vec2(uvD.x / 1.6, uvD.y / 3.2)); float t1 = hdt(folha) - 0.5, t2 = hdt(folha + 7.7) - 0.5; normal = normalize(normal + vW * (eT * (t1 * 0.05 + dn.x * 0.012) + eB * (t2 * 0.035 + dn.y * 0.012))); metalnessFactor = 0.72; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.6, 0.68), 0.35); }` : ''}
      }`);
  }, 'detalhe-' + qual + (o.vidro ? 'v' : '') + esc + fo + (o.cor || 0.7));
}
// a tinta da rua: gasta onde o pneu passa, com o grão do asfalto por baixo
function comTintaGasta(mat) {
  if (!DET.asfalto) return mat;
  return encadeia(comDetalhe(mat, 'asfalto', { esc: 0.4, forca: 0.9, cor: 0.6 }), sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `{ float dt0 = texture2D(tDet, vMundoD.xz * 0.4).a, g = fsj(vMundoD.xz * 1.9) * 0.6 + fsj(vMundoD.xz * 7.0 + 3.0) * 0.4 + (dt0 - 0.5) * 0.7; float falta = smoothstep(0.5, 0.72, g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.15, 0.142), falta * 0.8); roughnessFactor = mix(roughnessFactor, 0.93, falta); }
      #include <lights_physical_fragment>`);
  }, 'gasta');
}
// ---- a oclusão e o metal que já vêm na mesma imagem da aspereza (vermelho e azul): sem ler textura de novo ----
function comOrm(mat, forca = 0.85, metal = true) {
  return encadeia(mat, sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (metal ? 'metalnessFactor = max(metalnessFactor, texelRoughness.b);' : ''))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float aoT = mix(1.0, texelRoughness.r, ${forca.toFixed(2)}); reflectedLight.indirectDiffuse *= aoT; reflectedLight.directDiffuse *= mix(1.0, aoT, 0.35);
        reflectedLight.indirectSpecular *= mix(computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), aoT, material.roughness), 1.0, metalnessFactor); }`);
  }, 'orm' + forca + metal);
}
// ---- o grão das peças sem textura (lataria, borracha, plástico, aro, laje de fibra): um ruído preso na peça ----
// Muda a aspereza e entorta um tiquinho a normal; perto do chão junta a poeira vermelha de Londrina. Longe, some.
const RUIDO_3D = /* glsl */`float h3g(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float r3g(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3g(i), h3g(i + vec3(1,0,0)), f.x), mix(h3g(i + vec3(0,1,0)), h3g(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3g(i + vec3(0,0,1)), h3g(i + vec3(1,0,1)), f.x), mix(h3g(i + vec3(0,1,1)), h3g(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
function comGrao(mat, o) {
  const n = v => v.toFixed(4);
  return encadeia(mat, sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPeca;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPeca = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPeca;\n' + RUIDO_3D)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 pg = vPeca * ${n(o.esc)}; float perto = 1.0 - smoothstep(0.25, 0.9, length(fwidth(pg))), g = perto > 0.0 ? r3g(pg) - 0.5 : 0.0;
        ${o.rel ? `if (perto > 0.0) normal = normalize(normal + (vec3(r3g(pg + 11.3), r3g(pg + 27.1), r3g(pg + 43.7)) - 0.5) * ${n(o.rel)} * perto);` : ''}
        float mg = r3g(vPeca * ${n(o.esc * 0.06)} + 5.0) - 0.5; roughnessFactor = clamp(roughnessFactor + (g * perto + mg) * ${n(o.asp || 0.2)}, 0.03, 1.0);
        ${o.floco ? `diffuseColor.rgb *= 1.0 + smoothstep(0.2, 0.5, g) * perto * ${n(o.floco)};` : ''}
        ${o.po ? `float po = (1.0 - smoothstep(${n(o.po[0])}, ${n(o.po[1])}, vPeca.y + mg * 0.35)) * (0.55 + g * 0.5 * perto) * ${n(o.po[2])}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.085, 0.05), po); roughnessFactor = mix(roughnessFactor, 0.95, po); metalnessFactor *= 1.0 - po;` : ''} }`)
      .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n' + (o.casca ? `#ifdef USE_CLEARCOAT\n{ vec3 pc = vPeca * 34.0; float pt = 1.0 - smoothstep(0.3, 1.0, length(fwidth(pc))); if (pt > 0.0) clearcoatNormal = normalize(clearcoatNormal + (vec3(r3g(pc), r3g(pc + 9.0), r3g(pc + 21.0)) - 0.5) * ${n(o.casca)} * pt); }\n#endif` : ''));
  }, 'grao' + JSON.stringify(o));
}
// a caixa d'água azul é de fibra lisa, não de concreto: o azul do vértice diz quem é ela
function comFibra(mat) {
  return encadeia(mat, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float fib = smoothstep(1.35, 1.9, vColor.b / max(vColor.r, 0.02)); normal = normalize(mix(normal, nonPerturbedNormal, fib * 0.92)); roughnessFactor = mix(roughnessFactor, 0.34, fib); }`); }, 'fibra');
}
