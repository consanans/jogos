// junta as partes num arquivo só (mao-leve.html): o topo com o HTML e o CSS, e um script de módulo com o resto
import fs from 'fs'; import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname), le = f => fs.readFileSync(path.join(dir, 'partes', f), 'utf8');
const js = ['base.js', 'ceu.js', 'cidade.js', 'gente.js', 'particulas.js', 'pos.js', 'som.js', 'missoes.js', 'jogo.js'].map(le).join('\n');
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const html = le('topo.html').trimEnd() + `\n<script type="module">\n'use strict';\nimport * as THREE from '${THREE_URL}';\n{\n${js.trim()}\n}\n</script>\n</body>\n</html>\n`;
fs.writeFileSync(path.join(dir, 'mao-leve.html'), html);
console.log('mao-leve.html', html.length, 'bytes');
