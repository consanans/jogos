# Os materiais escaneados da cidade (Poly Haven, CC0), empacotados pra caber no jogo:
#   python3 pbr/empacota.py PASTA_DOS_JPG medias.json partes/pbr-dados.js
# Cada um vira duas imagens WebP: a cor (com a média da paleta da cidade) e um mosaico cinza de quatro quadros
# (normal x, normal y, aspereza, oclusão). No cinza a compressão não mistura um canal com o outro.
import sys, io, json, base64
import numpy as np
from PIL import Image
pasta, medias, saida = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
# nome: (escaneado, lado da cor, lado do relevo, quanto tirar da mancha grande (0 a 1), quanto de saturação do original, qualidade)
medias['madeira'] = [0.44, 0.29, 0.18, 0.8]   # (a receita antiga saía quase preta)
medias['telha'] = [0.93, 0.72, 0.6, 0.7]   # quase neutra: a cor do barro já vem no vértice de cada casa
MATS = {
  'asfalto': ('asphalt_04', 1024, 512, 0.75, 0.4, 62), 'calcada': ('concrete_tiles_02', 1024, 512, 0.5, 0.7, 60), 'gramado': ('withered_grass', 1024, 512, 0.8, 1.0, 52),
  'terra': ('red_laterite_soil_stones', 512, 512, 0.5, 1.0, 62), 'telha': ('clay_roof_tiles_02', 1024, 512, 0.4, 0.9, 58), 'concreto': ('concrete_wall_008', 512, 512, 0.6, 0.5, 66),
  'reboco': ('white_plaster_02', 512, 512, 0.7, 0.3, 66), 'madeira': ('brown_planks_08', 512, 512, 0.3, 0.9, 64), 'casca': ('bark_brown_01', 512, 512, 0.75, 0.6, 60),
}
def abre(n, m, lado, modo): return np.asarray(Image.open(f'{pasta}/{n}_{m}.jpg').convert(modo).resize((lado, lado), Image.LANCZOS), np.float32) / 255
def borra(a, s):   # desfoque que dá a volta na borda (a textura repete)
    n = a.shape[0]; f = np.fft.fftfreq(n)[:, None]; g = np.fft.rfftfreq(n)[None]; k = np.exp(-2 * (np.pi * s) ** 2 * (f ** 2 + g ** 2))
    return np.stack([np.fft.irfft2(np.fft.rfft2(a[..., c]) * k, s=(n, n)) for c in range(a.shape[2])], -1)
def webp(a, q):
    b = io.BytesIO(); im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)); im.save(b, 'WEBP', quality=q, method=6); return base64.b64encode(b.getvalue()).decode()
tot = 0; out = {}
for k, (n, lc, lm, mancha, sat, q) in MATS.items():
    c = abre(n, 'diff', lc, 'RGB'); alvo = np.array(medias.get(k, [0.8, 0.79, 0.78, 0.85])[:3], np.float32)
    c = c / (borra(c, lc / 9) ** mancha * c.mean((0, 1)) ** (1 - mancha)) ; l = c @ np.array([0.3, 0.59, 0.11], np.float32); c = l[..., None] + (c - l[..., None]) * sat
    c = c / c.mean((0, 1)) * alvo
    c[..., 1] = np.minimum(c[..., 1], c[..., 0] * 0.985)   # nada de verde: musgo vira encardido
    nm = abre(n, 'nor_gl', lm, 'RGB') * 2 - 1; nm /= np.maximum(np.linalg.norm(nm, axis=-1, keepdims=True), 1e-4)
    r = abre(n, 'rough', lm, 'L'); ao = abre(n, 'ao', lm, 'L')
    mos = np.zeros((lm * 2, lm * 2), np.float32); mos[:lm, :lm] = nm[..., 0] * 0.5 + 0.5; mos[:lm, lm:] = nm[..., 1] * 0.5 + 0.5; mos[lm:, :lm] = r; mos[lm:, lm:] = ao
    a, b = webp(c, q), webp(mos, 58); out[k] = {'c': a, 'm': b}; tot += len(a) + len(b)
    print(f'{k:9s} cor {len(a)//1024:4d} KB  relevo {len(b)//1024:4d} KB  aspereza {r.mean():.2f}  media {np.round(c.mean((0,1)),2)}')
with open(saida, 'w') as f:
    f.write('// GERADO por pbr/empacota.py (nunca à mão): materiais escaneados do Poly Haven (polyhaven.com), domínio público (CC0).\n// ' + ', '.join(f'{k} = {v[0]}' for k, v in MATS.items()) + '\n')
    f.write('const PBR_DADOS = ' + json.dumps(out, separators=(',', ':')) + ';\n')
print('total', tot // 1024, 'KB')
