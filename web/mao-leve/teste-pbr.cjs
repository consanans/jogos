// Todo material iluminado do mapa tem relevo e aspereza que variam (textura, bump ou grão), sem erro de shader, sem verde,
// e o jogo abre mesmo se as fotos dos materiais não abrirem.   node teste-pbr.cjs
const { abre } = require('./abre.cjs'); let ok = 0, mal = 0; const T = (n, v, x = '') => { v ? ok++ : mal++; console.log((v ? 'ok ' : 'FALHOU ') + n + (x ? ' (' + x + ')' : '')); };
(async () => {
  const { b, p, erros } = await abre({ vp: { width: 480, height: 270 } }); await p.evaluate(() => document.getElementById('b-jogar').click()); await p.waitForFunction(() => !window.__mao.S.demo);
  const r = await p.evaluate(() => { const m = window.__mao, v = new Map(); m.passo(1); m.quadro();
    m.cena.traverse(o => { if (o.material) [].concat(o.material).forEach(x => { if (x.isMeshStandardMaterial && !v.has(x)) v.set(x, o); }); });
    const liso = [], verdes = []; let grao = 0; for (const [x] of v) { const k = x.userData.chaveShader || ''; const t = x.normalMap || x.bumpMap || /grao|detalhe|tufo|sss|vento/.test(k); if (!t && x.roughness > 0.4) liso.push(x.color.getHexString() + '/' + x.roughness); if (/grao/.test(k)) grao++;
      const c = x.color; if (c.g > c.r * 1.12 && c.g > c.b * 1.12) verdes.push(c.getHexString()); }
    return { n: v.size, liso, verdes, grao, fotos: m.pbrFotos() }; });
  T('as 9 fotos de material abriram', r.fotos.length === 9, r.fotos.join(' ')); T('os materiais do mapa têm relevo ou grão', !r.liso.length, r.n + ' materiais; lisos só vidro, olho e tela. Sobrou: ' + r.liso.join(' ')); T('peça sem textura com grão (carro, plástico)', r.grao >= 4, String(r.grao)); T('nenhuma cor verde', !r.verdes.length, r.verdes.join(' '));
  for (const [q, n] of [['leve', 0], ['bonita', 1]]) { const d = await p.evaluate(q => { const m = window.__mao; m.aj('qual', q); m.fixa(1); m.quadro(); return m.detalhe(); }, q); T('qualidade ' + q + ' ' + (n ? 'com' : 'sem') + ' o detalhe', d === n); }
  T('nenhum erro de shader nem de JS', !erros.filter(e => !/ERR_FAILED/.test(e)).length, erros.filter(e => !/ERR_FAILED/.test(e)).join(' ').slice(0, 200)); await b.close();
  const s = await abre({ vp: { width: 480, height: 270 }, troca: h => h.replace(/("(?:asfalto|telha|reboco)":\{"c":"|(?:asfalto|telha|reboco):\{c:")[A-Za-z0-9+/]{40}/g, (x, a) => a + 'A'.repeat(40)) });
  const f = await s.p.evaluate(() => { const m = window.__mao; document.getElementById('b-jogar').click(); m.passo(1); m.quadro(); return m.pbrFotos(); });
  T('foto que não abre vira a receita e o jogo segue', f.length < 9 && f.length > 3 && !s.erros.filter(e => !/ERR_FAILED/.test(e)).length, f.length + ' fotos'); await s.b.close();
  console.log(ok + ' ok, ' + mal + ' falharam'); process.exit(mal ? 1 : 0);
})();
