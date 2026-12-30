# O povo do Mão Leve, modelado no Blender por script (rode com o Python que tem o módulo bpy):
#   python gente.py SAIDA.js [PASTA_DAS_FOTOS]
# Usa as mesmas ferramentas do macaco.py (corpo de metaballs, alisado e reduzido). Cada peça tem a origem na junta
# do esqueleto do jogo (gente.js), medida pra uma pessoa de 1,70 m: o jogo escala pela altura de cada um.
#   tronco (origem no chão; quadril a 0,92, ombro a 1,42, pescoço até 1,50): homem, mulher e barrigudo
#   cabeça (origem no meio da cabeça, a 1,58): cabelo curto e cabelo comprido
#   braço (0,30), antebraço (0,28), mão; coxa (0,46), canela (0,44), pé (o sapato)
# A cor sai em pesos por vértice (camisa, calça, cabelo, sapato; o resto é pele): o jogo pinta cada pessoa com as
# cores dela. Coordenadas do JOGO aqui (x pro lado, y pra cima, z pra frente).
import os, sys, math, json, base64, struct
AQUI = os.path.dirname(os.path.abspath(__file__))
_fonte = open(os.path.join(AQUI, 'macaco.py')).read().split('# ---------------- as peças ----------------')[0]
exec(_fonte)                      # limpa, metas, malha_de, junta_em, B, K
PAPEIS = ['corpo', 'olho']
ESC = 2.0                         # a posição em Int16 cobre de -2 a 2 m

def ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def esfera(o, x, y, z, r, papel='olho', seg=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg * 2 // 3, radius=r, location=B(x, y, z))
    s = bpy.context.active_object
    for n in PAPEIS: s.data.materials.append(bpy.data.materials[n])
    for p in s.data.polygons: p.material_index = PAPEIS.index(papel); p.use_smooth = True
    junta_em(o, s)

# ---------------- o tronco ----------------
def tronco(tipo):
    f, b = tipo == 'f', tipo == 'b'
    om = 0.155 if f else 0.175           # a largura do ombro (a junta do braço fica uns 3 cm pra fora)
    bolas = [(0, 0.975, 0.0, 0.165 if f else 0.148, 0.095, 0.105),      # a bacia
             (0, 1.1, 0.005, 0.118 if f else 0.135, 0.085, 0.092),       # a cintura
             (0, 1.25, 0.0, 0.142 if f else 0.162, 0.115, 0.104),        # as costelas
             (0, 1.355, -0.005, om, 0.07, 0.098),                        # o peito em cima
             (om, 1.39, -0.005, 0.05, 0.048, 0.052), (-om, 1.39, -0.005, 0.05, 0.048, 0.052),   # os ombros
             (0, 1.43, -0.02, 0.085, 0.045, 0.062),                      # o trapézio
             (0, 1.485, 0.0, 0.046, 0.055, 0.046),                       # o pescoço
             (0.072, 0.95, -0.045, 0.085 if f else 0.075, 0.085, 0.072), (-0.072, 0.95, -0.045, 0.085 if f else 0.075, 0.085, 0.072),   # o bumbum
             (0.1, 0.915, 0.0, 0.08 if f else 0.073, 0.06, 0.075), (-0.1, 0.915, 0.0, 0.08 if f else 0.073, 0.06, 0.075)]              # a junta da coxa
    if f: bolas += [(0.055, 1.27, 0.075, 0.056, 0.052, 0.05), (-0.055, 1.27, 0.075, 0.056, 0.052, 0.05)]
    if b: bolas += [(0, 1.1, 0.06, 0.158, 0.13, 0.135), (0, 1.0, 0.04, 0.14, 0.07, 0.11)]
    return malha_de('tronco_' + tipo, bolas, 800, res=0.012, liso=3)

def pesos_tronco(x, y, z):
    calca = 1 - ss(0.965, 1.0, y)
    camisa = ss(0.965, 1.0, y) * (1 - ss(1.44, 1.465, y + max(0, -z) * 0.4))   # a gola desce na frente
    return camisa, calca, 0.0, 0.0

# ---------------- a cabeça ----------------
def cabeca(cab):
    longo = cab == 'longo'
    bolas = [(0, 0.022, -0.012, 0.077, 0.088, 0.095),     # o crânio
             (0, -0.022, 0.035, 0.064, 0.07, 0.062),      # a cara
             (0, -0.068, 0.028, 0.054, 0.035, 0.055),     # o maxilar
             (0, -0.09, 0.063, 0.024, 0.02, 0.02),        # o queixo
             (0.044, -0.008, 0.058, 0.03, 0.025, 0.03), (-0.044, -0.008, 0.058, 0.03, 0.025, 0.03),   # as maçãs do rosto
             (0, 0.034, 0.074, 0.056, 0.012, 0.02),       # a testa em cima do olho
             (0, 0.0, 0.088, 0.011, 0.025, 0.014),        # o nariz
             (0, -0.021, 0.097, 0.014, 0.011, 0.012),     # a ponta do nariz
             (0, -0.045, 0.083, 0.022, 0.008, 0.012),     # a boca
             (0, -0.11, -0.012, 0.045, 0.06, 0.045),      # o pescoço
             (0.031, 0.012, 0.086, 0.015, 0.01, 0.01, True), (-0.031, 0.012, 0.086, 0.015, 0.01, 0.01, True)]   # as órbitas
    # o cabelo tem volume: uma casca por cima do crânio (e caindo atrás e dos lados, no comprido)
    bolas += [(0, 0.045, -0.02, 0.082, 0.07, 0.096)]
    if longo: bolas += [(0, -0.05, -0.07, 0.085, 0.105, 0.05), (0.07, -0.03, -0.02, 0.028, 0.085, 0.055), (-0.07, -0.03, -0.02, 0.028, 0.085, 0.055)]
    o = malha_de('cabeca_' + cab, bolas, 1100, res=0.006, liso=2)
    for s in (-1, 1):
        junta_em(o, malha_de('orelha', [(s * 0.079, 0.0, -0.008, 0.012, 0.03, 0.021)], 60, res=0.005, liso=1))
        esfera(o, s * 0.031, 0.012, 0.079, 0.0105, seg=8)                 # o olho, escuro e brilhante
    return o

def pesos_cabeca(cab):
    longo = cab == 'longo'
    baixo = -0.13 if longo else -0.04                              # até onde o cabelo desce atrás
    def w(x, y, z):
        linha = 0.05 + max(0.0, abs(x) - 0.035) * 0.45             # a linha do cabelo na testa (sobe um pouco nas entradas)
        frente = ss(-0.01, 0.04, z)                                # 0 atrás, 1 na frente
        alto = linha * frente + baixo * (1 - frente)               # na frente o cabelo começa na testa; atrás, na nuca
        if not longo: alto = max(alto, -0.035 + ss(0.074, 0.08, abs(x)) * ss(-0.02, 0.02, z) * 0.06)   # a orelha aparece
        cabelo = ss(alto - 0.008, alto + 0.008, y)
        if longo: cabelo = max(cabelo, ss(0.062, 0.072, abs(x)) * (1 - ss(0.035, 0.05, z)) * ss(-0.13, -0.1, y))   # o cabelo dos lados
        sobr = (1 - ss(0.004, 0.008, abs(y - 0.031))) * ss(0.012, 0.02, abs(x)) * (1 - ss(0.044, 0.052, abs(x))) * ss(0.07, 0.078, z)
        return 0.0, 0.0, min(1.0, max(cabelo, sobr * 0.9)), 0.0
    return w

# ---------------- braço e perna ----------------
def osso(nome, L, r0, r1, musculo=0.0, fim=0.0):
    n = 7; bolas = []
    for i in range(n + 1):
        t = i / n; r = r0 + (r1 - r0) * t + musculo * math.sin(min(1.0, t * 1.5) * math.pi) * 0.5
        bolas.append((0, -L * t, (musculo * 0.4) * math.sin(t * math.pi), r, r * 1.05, r * (1.08 if fim else 1)))
    return malha_de(nome, bolas, 200, res=0.008, liso=3)

def mao():
    bolas = [(0, -0.04, 0.0, 0.034, 0.045, 0.016),                  # a palma
             (0, -0.1, 0.004, 0.03, 0.03, 0.012),                   # os dedos juntos, um pouco curvos
             (0, -0.125, 0.014, 0.024, 0.014, 0.01),
             (0.03, -0.03, 0.016, 0.01, 0.022, 0.011), (0.036, -0.058, 0.026, 0.008, 0.016, 0.009)]   # o polegar
    return malha_de('mao', bolas, 110, res=0.005, liso=2)

def pe():
    # o sapato: origem no tornozelo, sola um pouco abaixo do chão, bico pra frente
    bolas = [(0, -0.005, 0.0, 0.04, 0.035, 0.042),                 # o tornozelo (ainda a calça)
             (0, -0.045, -0.01, 0.046, 0.03, 0.05),                # o calcanhar
             (0, -0.05, 0.07, 0.047, 0.026, 0.075),                # o meio do pé
             (0, -0.055, 0.13, 0.04, 0.02, 0.04),                  # o bico
             (0, -0.072, 0.06, 0.05, 0.008, 0.12)]                 # a sola
    return malha_de('pe', bolas, 130, res=0.006, liso=2)

PECAS = {
    'tronco_m': (lambda: tronco('m'), pesos_tronco),
    'tronco_f': (lambda: tronco('f'), pesos_tronco),
    'tronco_b': (lambda: tronco('b'), pesos_tronco),
    'cabeca_curto': (lambda: cabeca('curto'), pesos_cabeca('curto')),
    'cabeca_longo': (lambda: cabeca('longo'), pesos_cabeca('longo')),
    'braco': (lambda: osso('braco', 0.3, 0.04, 0.035, musculo=0.008), lambda x, y, z: (1 - ss(0.15, 0.19, -y), 0, 0, 0)),
    'antebraco': (lambda: osso('antebraco', 0.28, 0.04, 0.03, musculo=0.009), lambda x, y, z: (0, 0, 0, 0)),
    'mao': (mao, lambda x, y, z: (0, 0, 0, 0)),
    'coxa': (lambda: osso('coxa', 0.46, 0.077, 0.052, musculo=0.016), lambda x, y, z: (0, 1, 0, 0)),
    'canela': (lambda: osso('canela', 0.44, 0.052, 0.036, musculo=0.014, fim=1), lambda x, y, z: (0, 1, 0, 0)),
    'pe': (pe, lambda x, y, z: (0, 1 - ss(-0.03, -0.015, -y), 0, ss(-0.03, -0.015, -y))),
}

def exporta(o, pesos):
    me = o.data; me.calc_loop_triangles(); cn = me.corner_normals
    out = {}
    for grupo, quais in (('corpo', lambda mi: mi != PAPEIS.index('olho')), ('olho', lambda mi: mi == PAPEIS.index('olho'))):
        P, N, W, I, ch = [], [], [], [], {}
        for t in me.loop_triangles:
            if not quais(t.material_index): continue
            for li in t.loops:
                v = me.vertices[me.loops[li].vertex_index].co; n = cn[li].vector
                g = (-v.x, v.z, v.y); gn = (-n.x, n.z, n.y)
                k = (round(g[0] * 4000), round(g[1] * 4000), round(g[2] * 4000), round(gn[0] * 30), round(gn[1] * 30), round(gn[2] * 30))
                if k not in ch:
                    ch[k] = len(P); P.append(g); N.append(gn); W.append(pesos(*g) if grupo == 'corpo' else (0, 0, 0, 0))
                I.append(ch[k])
        if not I: continue
        pb = struct.pack('<%dh' % (len(P) * 3), *[max(-32767, min(32767, round(c / ESC * 32767))) for p in P for c in p])
        nb = struct.pack('<%db' % (len(N) * 3), *[max(-127, min(127, round(c * 127))) for n in N for c in n])
        wb = struct.pack('<%dB' % (len(W) * 4), *[max(0, min(255, round(c * 255))) for w in W for c in w])
        ib = struct.pack('<%dH' % len(I), *I)
        out[grupo] = {'p': base64.b64encode(pb).decode(), 'n': base64.b64encode(nb).decode(), 'w': base64.b64encode(wb).decode(), 'i': base64.b64encode(ib).decode()}
    return out

def cor(o, pesos, C):
    me = o.data; cl = me.color_attributes.new('cor', 'FLOAT_COLOR', 'POINT')
    for v in me.vertices:
        x, y, z = -v.co.x, v.co.z, v.co.y
        a, b_, c, d = pesos(x, y, z); r = max(0.0, 1 - a - b_ - c - d)
        cl.data[v.index].color = (*[C['pele'][i] * r + C['camisa'][i] * a + C['calca'][i] * b_ + C['cab'][i] * c + C['sapato'][i] * d for i in range(3)], 1)

limpa()
dados, objs = {}, {}
for nome, (fn, pesos) in PECAS.items():
    o = fn(); dados[nome] = exporta(o, pesos); objs[nome] = o
    print(nome, len(o.data.polygons), 'faces')
with open(SAIDA, 'w') as f:
    f.write('// GERADO pelo blender/gente.py (o Blender modela; não edite à mão). As peças do povo por grupo (corpo e olho):\n')
    f.write('// posição em Int16 (escala de 2 m), normal em Int8, pesos de cor em Uint8 (camisa, calça, cabelo, sapato; o\n')
    f.write('// resto é pele) e índices em Uint16. A origem de cada peça é a junta, pra uma pessoa de 1,70 m.\n')
    f.write('const GENTE_DADOS = ' + json.dumps(dados, separators=(',', ':')) + ';\n')
print('ok', os.path.getsize(SAIDA), 'bytes')

if FOTOS:
    # duas pessoas lado a lado pra conferir: um homem de cabelo curto e uma mulher de cabelo comprido
    lin = lambda h: tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5))
    gentes = [('m', 'curto', -0.35, {'pele': lin('#8C5A3C'), 'camisa': lin('#F5C02E'), 'calca': lin('#3D4A70'), 'cab': lin('#1B1416'), 'sapato': lin('#2A2226')}),
              ('f', 'longo', 0.35, {'pele': lin('#E2B48E'), 'camisa': lin('#FF4F9A'), 'calca': lin('#2A2236'), 'cab': lin('#3A2418'), 'sapato': lin('#2A2226')})]
    lugar = {'braco': (0.2, 1.42), 'coxa': (0.1, 0.92)}
    for (t, cab, dx, C) in gentes:
        def poe(nome, x, y, z, esp=False, rx=0.0):
            src = objs[nome]; me = src.data.copy(); o = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(o)
            cor(o, PECAS[nome][1], C)
            o.location = B(dx + x, y, z); o.rotation_euler = (rx, 0, 0)
            if esp: o.scale = (-1, 1, 1)
        poe('tronco_' + t, 0, 0, 0); poe('cabeca_' + cab, 0, 1.58, 0)
        ox = 0.18 if t == 'f' else 0.2
        for s in (-1, 1):
            e = s < 0
            poe('braco', s * ox, 1.42, 0, e); poe('antebraco', s * ox, 1.12, 0, e); poe('mao', s * ox, 0.84, 0, e)
            poe('coxa', s * 0.1, 0.92, 0, e); poe('canela', s * 0.1, 0.46, 0, e); poe('pe', s * 0.1, 0.02, 0, e)
    for o in objs.values(): o.hide_render = True
    m = bpy.data.materials['corpo']; m.use_nodes = True; bsdf = m.node_tree.nodes.get('Principled BSDF')
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'cor'; m.node_tree.links.new(vc.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.7
    mo = bpy.data.materials['olho']; mo.use_nodes = True; mo.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (0.01, 0.008, 0.006, 1)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.63, 0.68, 1)
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sol.data.energy = 3.5; sol.rotation_euler = (0.8, 0.2, 2.4); sc.collection.objects.link(sol)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    for arq, (pos, alvo, lente, w_, h_) in {'gente-corpo.png': ((0.9, 1.1, 4.2), (0, 0.88, 0), 50, 800, 900),
                                            'gente-rosto-m.png': ((-0.2, 1.64, 0.75), (-0.35, 1.58, 0), 60, 600, 600),
                                            'gente-rosto-f.png': ((0.55, 1.64, 0.75), (0.35, 1.58, 0), 60, 600, 600)}.items():
        sc.render.resolution_x, sc.render.resolution_y = w_, h_
        cam.data.lens = lente; cam.location = B(*pos); cam.rotation_euler = (Vector(B(*alvo)) - Vector(B(*pos))).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(FOTOS, arq); bpy.ops.render.render(write_still=True)
