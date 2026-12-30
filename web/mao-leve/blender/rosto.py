# Os rostos de verdade do povo do Mão Leve: a cabeça sai da malha base do MakeHuman (CC0, makehumancommunity.org),
# a anatomia humana de verdade, com as deformações dele (gênero, idade, origem, nariz, boca, queixo, bochecha, olho,
# testa, sobrancelha, formato da cabeça). O jogo mistura essas deformações e cada pessoa ganha o próprio rosto.
#   python rosto.py SAIDA.js [PASTA_DAS_FOTOS]
# Baixa a malha e as deformações do repositório do MakeHuman na primeira vez (ficam em blender/mh-cache, fora do git).
# Sai a cabeça (corte no pescoço, no referencial da cabeça do jogo: o meio da cabeça na origem, a 1,58 m numa pessoa de
# 1,70 m), os pesos de cor (lábio, sobrancelha, cabelo pintado no couro), onde ficam os olhos, cada deformação só nos
# vértices que ela mexe (Int8) e o cabelo de verdade (mechas assentadas na cabeça) em cinco cortes.
import os, sys, math, json, base64, struct, urllib.request
AQUI = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(AQUI, 'gente.py')).read().split('limpa()\ndados')[0]
__file__ = os.path.join(AQUI, 'gente.py')
exec(_src)                       # limpa, metas, malha_de, junta_em, B, ss, exporta (ESC 2), cor, esfera
__file__ = os.path.join(AQUI, 'rosto.py')
SAIDA = sys.argv[1]; FOTOS = sys.argv[2] if len(sys.argv) > 2 else None

CACHE = os.path.join(AQUI, 'mh-cache'); os.makedirs(CACHE, exist_ok=True)
URL = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/'
def baixa(rel):
    arq = os.path.join(CACHE, rel.replace('/', '_'))
    if not os.path.exists(arq):
        with urllib.request.urlopen(URL + rel, timeout=60) as r: open(arq, 'wb').write(r.read())
    return arq

MACRO = [f'{e}-{g}-{a}' for e in ('african', 'caucasian') for g in ('male', 'female') for a in ('young', 'old')] + ['caucasian-male-child', 'african-male-child']
MODS = ['nose/nose-scale-horiz-incr', 'nose/nose-scale-horiz-decr', 'nose/nose-scale-vert-incr', 'nose/nose-scale-depth-incr',
        'nose/nose-hump-incr', 'nose/nose-point-width-incr', 'nose/nose-nostrils-width-incr', 'nose/nose-trans-up',
        'mouth/mouth-scale-horiz-incr', 'mouth/mouth-scale-horiz-decr', 'mouth/mouth-lowerlip-height-incr', 'mouth/mouth-upperlip-height-incr',
        'mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-upperlip-volume-incr', 'chin/chin-prominent-incr', 'chin/chin-prominent-decr',
        'chin/chin-width-incr', 'chin/chin-width-decr', 'chin/chin-height-incr', 'cheek/l-cheek-bones-incr', 'cheek/r-cheek-bones-incr',
        'eyes/l-eye-scale-incr', 'eyes/r-eye-scale-incr', 'eyes/l-eye-scale-decr', 'eyes/r-eye-scale-decr',
        'head/head-fat-incr', 'head/head-fat-decr', 'head/head-oval', 'head/head-round', 'head/head-square',
        'forehead/forehead-trans-forward', 'forehead/forehead-scale-vert-incr', 'eyebrows/eyebrows-trans-up', 'eyebrows/eyebrows-trans-forward']

# ---------- a malha base ----------
V, FG = [], {}
g = None
for l in open(baixa('3dobjs/base.obj')):
    if l.startswith('v '): V.append(tuple(map(float, l.split()[1:4])))
    elif l.startswith('g '): g = l.split()[1]
    elif l.startswith('f '): FG.setdefault(g, []).append([int(x.split('/')[0]) - 1 for x in l.split()[1:]])
def alvo(rel):
    d = {}
    for l in open(baixa('targets/' + rel + '.target')):
        if l[0] in '#\n': continue
        a = l.split(); d[int(a[0])] = (float(a[1]), float(a[2]), float(a[3]))
    return d
# MakeHuman em decímetros, y pra cima, z pra frente (o mesmo jeito do jogo): passa pro referencial da cabeça
# a deformação de gênero e idade muda a altura do corpo inteiro: a cabeça é posta sempre pelo meio dos dois olhos
# (no jogo também: depois de misturar as deformações, o meio dos olhos volta pro mesmo lugar)
ZS = 0.028                       # a cabeça vai 2,8 cm pra frente pra o pescoço dela cair no pescoço do corpo
OLHO_J = (0.0, 0.012, 0.078 + ZS)
REF = alvo('macrodetails/caucasian-male-young')      # a cabeça de referência (o cabelo e os pesos de cor saem dela)
def cru(i): d = REF.get(i, (0, 0, 0)); return (V[i][0] + d[0], V[i][1] + d[1], V[i][2] + d[2])
_ol = sorted({i for f in FG['helper-l-eye'] + FG['helper-r-eye'] for i in f})
OLHO_MH = tuple(sum(cru(i)[k] for i in _ol) / len(_ol) for k in range(3))
def jogo(p): return (p[0] * 0.1, (p[1] - OLHO_MH[1]) * 0.1 + OLHO_J[1], (p[2] - OLHO_MH[2]) * 0.1 + OLHO_J[2])
def ref(i): return jogo(cru(i))
# o corte: os quadriláteros do corpo com todos os vértices acima do pescoço
CORTE = -0.16
faces = [f for f in FG['body'] if all(ref(i)[1] > CORTE for i in f)]
usa = sorted({i for f in faces for i in f})
olhos = {s: sorted({i for f in FG['helper-%s-eye' % s] for i in f}) for s in 'lr'}
todos = usa + [i for s in 'lr' for i in olhos[s] if i not in usa]
novo = {i: k for k, i in enumerate(todos)}
tris = []
for f in faces:
    q = [novo[i] for i in f]
    tris += [q[0], q[1], q[2]] + ([q[0], q[2], q[3]] if len(q) == 4 else [])
P = [ref(i) for i in todos]
print('cabeça:', len(usa), 'vértices,', len(tris) // 3, 'triângulos')

# ---------- os marcos do rosto (na referência) ----------
def meio(ids): return tuple(sum(P[novo[i]][k] for i in ids) / len(ids) for k in range(3))
EL, ER = meio(olhos['l']), meio(olhos['r'])
R_OLHO = sum(math.dist(P[novo[i]], EL) for i in olhos['l']) / len(olhos['l'])
perfil = sorted([p for p in P[:len(usa)] if abs(p[0]) < 0.004 and -0.09 < p[1] < 0.0], key=lambda p: p[1])
NARIZ = max(perfil, key=lambda p: p[2])
abaixo = [p for p in perfil if p[1] < NARIZ[1] - 0.012]
# os lábios: os dois morrinhos de z abaixo do nariz; a linha da boca é o vale entre eles
picos = [p for k, p in enumerate(abaixo[1:-1], 1) if p[2] >= abaixo[k - 1][2] and p[2] >= abaixo[k + 1][2]]
picos = sorted(picos, key=lambda p: -p[1])[:2] if len(picos) >= 2 else [abaixo[len(abaixo) * 2 // 3], abaixo[len(abaixo) // 3]]
# a frente do rosto no meio (o z mais à frente a cada 2 mm de altura); descendo do nariz: o vão embaixo dele, o lábio de
# cima, a linha da boca (o 2º vale), o lábio de baixo
_fr = {}
for p in P[:len(usa)]:
    if abs(p[0]) < 0.006 and -0.1 < p[1] < NARIZ[1]:
        k = round(p[1] / 0.002); _fr[k] = max(_fr.get(k, -9), p[2])
_ks = sorted(_fr, reverse=True); _z = [_fr[k] for k in _ks]
_lab = max((k for k in _ks if NARIZ[1] - 0.034 < k * 0.002 < NARIZ[1] - 0.014), key=lambda k: _fr[k])      # o lábio de cima
_lin = min((k for k in _ks if _lab * 0.002 - 0.014 < k * 0.002 < _lab * 0.002 - 0.003), key=lambda k: _fr[k])   # a linha da boca
BOCA_Y = _lin * 0.002
BOCA_Z = max(_fr[k] for k in _ks if abs(k * 0.002 - BOCA_Y) < 0.01)
TOPO = max(p[1] for p in P[:len(usa)])
print('olho', [round(c, 4) for c in EL], 'r', round(R_OLHO, 4), 'nariz', [round(c, 4) for c in NARIZ], 'boca', round(BOCA_Y, 4), round(BOCA_Z, 4), 'topo', round(TOPO, 4))

def pesos_rosto(estilo):
    longo, careca = estilo == 'longo', estilo == 'careca'
    ey, ez = EL[1], EL[2]
    def w(x, y, z):
        # o cabelo pintado no couro (embaixo das mechas, pra não aparecer pele entre elas)
        linha = ey + 0.06 + max(0.0, abs(x) - 0.03) * 0.4
        frente = ss(ez - 0.07, ez - 0.03, z)
        baixo = ey - (0.13 if longo else 0.065)
        alto = linha * frente + baixo * (1 - frente)
        orelha = ss(0.06, 0.07, abs(x)) * ss(ez - 0.09, ez - 0.05, z) * (1 - ss(ez - 0.03, ez - 0.01, z))
        alto = alto + orelha * (0.0 if longo else 0.05)
        cabelo = ss(alto - 0.008, alto + 0.008, y)
        if careca: cabelo *= 1 - ss(ey + 0.02, ey + 0.04, y)
        # a sobrancelha: um arco por cima do olho
        u = (abs(x) - 0.012) / 0.04
        arco = ey + 0.019 + 0.005 * math.sin(min(max(u, 0), 1) * math.pi) - 0.004 * u
        sobr = (1 - ss(0.0025, 0.0048, abs(y - arco))) * ss(-0.05, 0.05, u) * (1 - ss(0.95, 1.08, u)) * ss(ez - 0.004, ez + 0.006, z)
        # o lábio: em volta da linha da boca, no rosto da frente
        labio = (1 - ss(0.017, 0.025, abs(x))) * (1 - ss(0.0075, 0.012, abs(y - BOCA_Y))) * ss(BOCA_Z - 0.012, BOCA_Z - 0.006, z)
        return 0.0, labio, min(1.0, max(cabelo, sobr * 0.95)), 0.0
    return w

# ---------- as deformações, só nos vértices da cabeça ----------
def compacta(d):
    ids = [i for i in d if i in novo]
    if not ids: return None
    dl = [tuple(c * 0.1 for c in d[i]) for i in ids]
    esc = max(1e-6, max(abs(c) for v in dl for c in v))
    ib = struct.pack('<%dH' % len(ids), *[novo[i] for i in ids])
    db = struct.pack('<%db' % (len(ids) * 3), *[max(-127, min(127, round(c / esc * 127))) for v in dl for c in v])
    return {'i': base64.b64encode(ib).decode(), 'd': base64.b64encode(db).decode(), 'e': esc}
ALVOS = {}
for m in MACRO: ALVOS[m] = compacta(alvo('macrodetails/' + m))
for m in MODS:
    c = compacta(alvo(m))
    if c: ALVOS[m.split('/')[1]] = c

# ---------- a cabeça de referência no Blender (pra o cabelo e pra a foto) ----------
limpa()
me = bpy.data.meshes.new('rosto')
me.from_pydata([B(*p) for p in P], [], [tris[k:k + 3] for k in range(0, len(tris), 3)])
me.update()
rosto = bpy.data.objects.new('rosto', me); bpy.context.collection.objects.link(rosto)
for n in PAPEIS: rosto.data.materials.append(bpy.data.materials[n])
for p in rosto.data.polygons: p.use_smooth = True

from mathutils.bvhtree import BVHTree
import random
def cabeca_de(pesos):
    Q = [list(p) for p in P]
    for nome, k in pesos.items():
        d = alvo('macrodetails/' + nome)
        for i, v in d.items():
            if i in novo:
                for c in range(3): Q[novo[i]][c] += v[c] * 0.1 * k
    oi = [novo[i] for s in 'lr' for i in olhos[s]]; m_ = [sum(Q[i][c] for i in oi) / len(oi) for c in range(3)]
    Q = [[q[0] - m_[0] + OLHO_J[0], q[1] - m_[1] + OLHO_J[1], q[2] - m_[2] + OLHO_J[2]] for q in Q]
    m2 = bpy.data.meshes.new('ref'); m2.from_pydata([B(*q) for q in Q], [], [tris[k:k + 3] for k in range(0, len(tris), 3)]); m2.update()
    o = bpy.data.objects.new('ref', m2); bpy.context.collection.objects.link(o); return o
MULHER_REF = None
def cabelo_mh(estilo):
    global MULHER_REF
    alvo_ = rosto
    if estilo in ('longo', 'preso'):
        if MULHER_REF is None: MULHER_REF = cabeca_de({'caucasian-female-young': 1.0, 'caucasian-male-young': -1.0}); MULHER_REF.hide_render = True
        alvo_ = MULHER_REF
    t = BVHTree.FromObject(alvo_, bpy.context.evaluated_depsgraph_get())
    regiao = pesos_rosto(estilo); centro = Vector((0, EL[1] + 0.01, EL[2] - 0.085)); rnd = random.Random(estilo)
    bolas = []; N = {'curto': 900, 'crespo': 1000, 'longo': 900, 'preso': 800, 'careca': 600}[estilo]
    for i in range(N):
        yy = 1 - 2 * (i + 0.5) / N; r = math.sqrt(max(0, 1 - yy * yy)); a = i * 2.39996 + rnd.uniform(-0.15, 0.15)
        d = Vector((math.cos(a) * r, yy, math.sin(a) * r))
        hit = t.ray_cast(Vector(B(*centro)), Vector(B(d.x, d.y, d.z)))
        if hit[0] is None: continue
        hx, hy, hz = -hit[0].x, hit[0].z, hit[0].y
        if regiao(hx, hy, hz)[2] < 0.9 or regiao(hx, hy - 0.012, hz)[2] < 0.5: continue
        if estilo == 'careca' and hy > EL[1] + 0.025: continue
        n = Vector((hx, hy, hz)) - centro; n.normalize()
        if estilo == 'crespo':   off, rr = 0.012 + 0.012 * max(0.0, n.y), 0.022 + rnd.uniform(0, 0.008)
        elif estilo == 'longo':  off, rr = 0.005, 0.016 + rnd.uniform(0, 0.004)
        elif estilo == 'preso':  off, rr = 0.0018, 0.011 + rnd.uniform(0, 0.003)
        elif estilo == 'careca': off, rr = 0.0012, 0.008 + rnd.uniform(0, 0.002)
        else:                    off, rr = 0.002 + 0.003 * max(0.0, n.y), 0.0105 + rnd.uniform(0, 0.003)
        c = Vector((hx, hy, hz)) + n * off
        bolas.append((c.x, c.y, c.z, rr, rr * 0.75, rr * 1.15))
    if estilo == 'longo':
        cz = EL[2] - 0.085
        for k in range(5):   # a franja: mechas assentadas na testa (o raio vem da frente e acha a pele)
            u = (k - 2) / 2.0; fx, fy = u * 0.042, EL[1] + 0.058 - abs(u) * 0.008
            h = t.ray_cast(Vector(B(fx, fy, 0.4)), Vector(B(0, 0, -1)))
            if h[0] is not None: bolas.append((fx, fy, h[0].y + 0.004, 0.014, 0.015, 0.008))
        for k in range(18):
            ang = math.pi * (0.15 + 0.7 * k / 17); x, z = math.cos(ang) * 0.085, cz - math.sin(ang) * 0.08
            for j in range(4): bolas.append((x * (1 + j * 0.02), EL[1] - 0.03 - j * 0.035, z - 0.004 * j, 0.016, 0.026, 0.014))
    o = malha_de('cabelo_' + estilo, bolas, {'curto': 1500, 'crespo': 1700, 'longo': 2200, 'preso': 1300, 'careca': 800}[estilo], res=0.004, liso=2)
    return o

dados = {'alvos': ALVOS, 'cabelo': {}, 'olho': {'l': [novo[i] for i in olhos['l']], 'r': [novo[i] for i in olhos['r']], 'raio': R_OLHO},
         'marcos': {'olho': EL, 'boca': [0, BOCA_Y, BOCA_Z], 'topo': TOPO}}
pb = struct.pack('<%dh' % (len(P) * 3), *[max(-32767, min(32767, round(c / 0.25 * 32767))) for p in P for c in p])
dados['p'] = base64.b64encode(pb).decode(); dados['i'] = base64.b64encode(struct.pack('<%dH' % len(tris), *tris)).decode()
dados['nv'] = len(usa)
for estilo in ('curto', 'crespo', 'longo', 'preso', 'careca'):
    w = pesos_rosto(estilo)
    dados['w_' + estilo] = base64.b64encode(struct.pack('<%dB' % (len(usa) * 2), *[max(0, min(255, round(c * 255))) for p in P[:len(usa)] for c in w(*p)[1:3]])).decode()
    o = cabelo_mh(estilo); dados['cabelo'][estilo] = exporta(o, lambda x, y, z: (0, 0, 1, 0)); print('cabelo', estilo, len(o.data.polygons), 'faces')
    o.hide_render = True
# a largura da cabeça na altura da testa (o jogo escala o cabelo pela largura da cabeça de cada pessoa)
def largura(pts): return max(abs(p[0]) for p in pts if 0.03 < p[1] < 0.07)
dados['marcos']['largura'] = largura(P[:len(usa)])
dados['marcos']['larguraF'] = largura([(-v.co.x, v.co.z, v.co.y) for v in MULHER_REF.data.vertices][:len(usa)])
with open(SAIDA, 'w') as f:
    f.write('// GERADO pelo blender/rosto.py a partir da malha base do MakeHuman (CC0, makehumancommunity.org): não edite à mão.\n')
    f.write('// A cabeça (posição Int16 em 0,25 m, índices Uint16), os pesos de cor por corte de cabelo (o 2º é o lábio, o 3º o\n')
    f.write('// cabelo pintado e a sobrancelha), os vértices dos olhos, as deformações (índice Uint16 + Int8 x escala) e o cabelo.\n')
    f.write('const ROSTO_DADOS = ' + json.dumps(dados, separators=(',', ':')) + ';\n')
print('ok', os.path.getsize(SAIDA), 'bytes')

if FOTOS:
    # a referência com a pele e o cabelo curto, pra conferir; e um rosto de mulher, misturando as deformações
    import numpy as np
    def aplica(pesos):
        Q = [list(p) for p in P]
        for nome, k in pesos.items():
            a = ALVOS[nome]; ids = struct.unpack('<%dH' % (len(base64.b64decode(a['i'])) // 2), base64.b64decode(a['i']))
            dd = struct.unpack('<%db' % (len(ids) * 3), base64.b64decode(a['d']))
            for j, i in enumerate(ids):
                for c in range(3): Q[i][c] += dd[j * 3 + c] / 127 * a['e'] * k
        oi = [novo[i] for s in 'lr' for i in olhos[s]]
        m_ = [sum(Q[i][c] for i in oi) / len(oi) for c in range(3)]
        return [[q[0] - m_[0] + OLHO_J[0], q[1] - m_[1] + OLHO_J[1], q[2] - m_[2] + OLHO_J[2]] for q in Q]
    lin = lambda h: tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5))
    def pessoa(nome, pesos, dx, estilo, C):
        Q = aplica(pesos)
        # o REF já está somado nas posições; a deformação do outro grupo é a diferença entre os dois
        m2 = bpy.data.meshes.new(nome); m2.from_pydata([B(q[0] + dx, q[1], q[2]) for q in Q], [], [tris[k:k + 3] for k in range(0, len(tris), 3)]); m2.update()
        o = bpy.data.objects.new(nome, m2); bpy.context.collection.objects.link(o)
        for n in PAPEIS: o.data.materials.append(bpy.data.materials[n])
        for p in o.data.polygons: p.use_smooth = True
        w = pesos_rosto(estilo); cl = m2.color_attributes.new('cor', 'FLOAT_COLOR', 'POINT')
        labio = tuple(C['pele'][i] * 0.5 + (0.45, 0.1, 0.1)[i] * 0.5 for i in range(3))
        for v in m2.vertices:
            if v.index >= len(usa): cl.data[v.index].color = (1, 1, 1, 1); continue
            q = P[v.index]; _, b_, c, _ = w(*q); r = max(0.0, 1 - b_ - c)
            cl.data[v.index].color = (*[C['pele'][i] * r + labio[i] * b_ + C['cab'][i] * c for i in range(3)], 1)
        for s, E in (('l', 1), ('r', -1)):
            cx = sum(Q[novo[i]][0] for i in olhos[s]) / len(olhos[s]) + dx; cy = sum(Q[novo[i]][1] for i in olhos[s]) / len(olhos[s]); cz = sum(Q[novo[i]][2] for i in olhos[s]) / len(olhos[s])
            for (rr, zz, papel) in ((R_OLHO * 0.98, 0.0, 'corpo'), (R_OLHO * 0.5, R_OLHO * 0.62, 'olho')):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=rr, location=B(cx, cy, cz + zz))
                e = bpy.context.active_object; e.data.materials.append(bpy.data.materials[papel if papel == 'olho' else 'branco'])
        hc = bpy.data.objects['cabelo_' + estilo].copy(); hc.data = bpy.data.objects['cabelo_' + estilo].data.copy(); bpy.context.collection.objects.link(hc); hc.location = B(dx, 0, 0); hc.hide_render = False
        hc.data.materials.clear(); hm = bpy.data.materials.new('cab_' + nome); hm.use_nodes = True; hm.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*C['cab'], 1)
        hm.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = 0.45; hc.data.materials.append(hm)
    branco = bpy.data.materials.new('branco'); branco.use_nodes = True; branco.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (0.85, 0.82, 0.78, 1)
    m = bpy.data.materials['corpo']; m.use_nodes = True; bsdf = m.node_tree.nodes.get('Principled BSDF')
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'cor'; m.node_tree.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.5
    mo = bpy.data.materials['olho']; mo.use_nodes = True; mo.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (0.02, 0.012, 0.008, 1); mo.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value = 0.05
    rosto.hide_render = True
    def dif(a, b_): return {a: 1.0, b_: -1.0}   # trocar a referência por outra mistura
    pessoa('homem', {'african-male-young': 1.0, 'caucasian-male-young': -1.0, 'nose-scale-horiz-incr': 0.5, 'chin-width-incr': 0.4}, -0.12, 'curto',
           {'pele': lin('#8C5A3C'), 'cab': lin('#1B1416')})
    pessoa('mulher', {'caucasian-female-young': 1.0, 'caucasian-male-young': -1.0, 'mouth-upperlip-volume-incr': 0.5, 'mouth-lowerlip-volume-incr': 0.5}, 0.12, 'longo',
           {'pele': lin('#E2B48E'), 'cab': lin('#3A2418')})
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 32; sc.cycles.use_denoising = False
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.63, 0.68, 1)
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sol.data.energy = 3.5; sol.rotation_euler = (0.9, 0.2, 2.5); sc.collection.objects.link(sol)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    for arq, (pos, alvo_, lente, w_, h_) in {'rosto-dois.png': ((0.1, 0.03, 0.75), (0, 0.0, 0.05), 50, 1000, 600),
                                             'rosto-m.png': ((-0.05, 0.02, 0.5), (-0.12, 0.0, 0.06), 85, 600, 600),
                                             'rosto-f.png': ((0.2, 0.02, 0.5), (0.12, 0.0, 0.06), 85, 600, 600)}.items():
        sc.render.resolution_x, sc.render.resolution_y = w_, h_
        cam.data.lens = lente; cam.location = B(*pos); cam.rotation_euler = (Vector(B(*alvo_)) - Vector(B(*pos))).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(FOTOS, arq); bpy.ops.render.render(write_still=True)
