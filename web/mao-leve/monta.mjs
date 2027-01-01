// junta as partes num arquivo só (mao-leve.html): o topo com o HTML e o CSS, e um script de módulo com o resto.
// Com o esbuild e o three@0.170.0 por perto (npm install aqui, ou no NODE_PATH), o three vai junto no arquivo e
// passa pelo tree shaking: só entra o pedaço do three que o jogo usa, e a página abre sem depender do jsdelivr.
// Sem eles (ou com --cdn), o three vem do jsdelivr como antes.
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const dir = path.dirname(new URL(import.meta.url).pathname), le = f => fs.readFileSync(path.join(dir, 'partes', f), 'utf8');
const PARTES = ['base.js', 'pbr-dados.js', 'materiais.js', 'ceu.js', 'arvore-dados.js', 'cidade.js', 'gente.js', 'particulas.js', 'pos.js', 'som.js', 'macaco-dados.js', 'gente-dados.js', 'rosto-dados.js', 'carros-dados.js', 'missoes.js', 'rua.js', 'missoes-carro.js', 'rota.js', 'fliper-jogos.js', 'fliperama.js', 'otimiza.js', 'jogo.js'];
const js = PARTES.map(le).join('\n');
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const topo = le('topo.html').trimEnd();
const kb = n => (n / 1024).toFixed(0) + ' KB';

const caminhos = [path.join(dir, 'node_modules'), ...(process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean)];
let esbuild = null;
if (!process.argv.includes('--cdn')) {
  try { esbuild = createRequire(import.meta.url)(createRequire(import.meta.url).resolve('esbuild', { paths: caminhos })); } catch (e) { esbuild = null; }
}

let html, modo;
if (esbuild) {
  const entrada = `import * as THREE from 'three';\n{\n${js.trim()}\n}\n`;
  const r = await esbuild.build({
    stdin: { contents: entrada, resolveDir: dir, sourcefile: 'mao-leve.js', loader: 'js' },
    bundle: true, format: 'esm', target: 'es2020', minify: true, treeShaking: true, write: false,
    nodePaths: caminhos, legalComments: 'eof', metafile: true, logLevel: 'warning',
  });
  // o código não pode ter "</script" dentro (fecharia a tag antes da hora)
  const codigo = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  html = `${topo}\n<script type="module">\n${codigo}</script>\n</body>\n</html>\n`;
  const ins = r.metafile.outputs[Object.keys(r.metafile.outputs)[0]].inputs;
  const tres = Object.entries(ins).filter(([k]) => k.includes('node_modules/three')).reduce((s, [, v]) => s + v.bytesInOutput, 0);
  const inteiro = fs.statSync(path.join(path.dirname(createRequire(import.meta.url).resolve('three', { paths: caminhos })), 'three.module.min.js')).size;
  modo = `three embutido: ${kb(tres)} dos ${kb(inteiro)} do three inteiro (tree shaking)`;
} else {
  html = topo + `\n<script type="module">\n'use strict';\nimport * as THREE from '${THREE_URL}';\n{\n${js.trim()}\n}\n</script>\n</body>\n</html>\n`;
  modo = 'three do jsdelivr';
}
fs.writeFileSync(path.join(dir, 'mao-leve.html'), html);
console.log('mao-leve.html', html.length, 'bytes ·', modo);
