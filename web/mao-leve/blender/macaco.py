# O macaco-prego do Mão Leve, modelado no Blender por script (rode com o Python que tem o módulo bpy):
#   python macaco.py SAIDA.js [PASTA_DAS_FOTOS]
# Cada peça é um corpo de metaballs (as formas se fundem como músculo e osso de bicho), virado malha, alisado e
# reduzido. As peças têm o ponto de giro exatamente na articulação do esqueleto do jogo (o mesmo do gente.js:
# ombro, cotovelo, pulso, quadril, joelho, tornozelo, pescoço), então a animação do jogo não muda.
# A cor sai por região, como num prego-de-topete de verdade (Sapajus): o corpo marrom, braço e perna mais escuros,
# o boné preto no alto da cabeça com os dois topetes, a costeleta e o peito claros, a cara cor de pele e a mão preta.
# Sai um .js com cada peça por papel de material (pelo, esc, claro, cara, mao, olho): posição Int16, normal Int8,
# índices Uint16. Coordenadas do JOGO aqui (x pro lado, y pra cima, z pra frente); viram as do Blender na entrada.
import bpy, bmesh, math, sys, json, base64, struct, os
from mathutils import Vector

SAIDA = sys.argv[-2] if len(sys.argv) > 2 and sys.argv[-2].endswith('.js') else sys.argv[-1]
FOTOS = sys.argv[-1] if not sys.argv[-1].endswith('.js') else None
PAPEIS = ['pelo', 'esc', 'claro', 'cara', 'mao', 'olho']
K = 1 / 0.572                     # a metaball isolada fecha a superfície em 0,572 do raio: isso corrige
def B(x, y, z): return (-x, z, y)   # jogo -> Blender (giro próprio, sem espelhar)

def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n in PAPEIS: bpy.data.materials.new(n)

def metas(nome, bolas, res=0.012):
    # bolas: (x, y, z, rx, ry, rz) em coordenadas do jogo, raios de superfície
    mb = bpy.data.metaballs.new(nome); mb.resolution = res; mb.render_resolution = res; mb.threshold = 0.6
    o = bpy.data.objects.new(nome, mb); bpy.context.collection.objects.link(o)
    for bola in bolas:
        (x, y, z, rx, ry, rz), neg = bola[:6], (len(bola) > 6 and bola[6])
        e = mb.elements.new(type='ELLIPSOID'); e.co = B(x, y, z); e.stiffness = 2.0; e.use_negative = bool(neg)
        r = max(rx, ry, rz); e.radius = r * K
        sx, sy, sz = rx / r, rz / r, ry / r          # jogo (x, y, z) -> Blender (x, z, y)
        e.size_x, e.size_y, e.size_z = sx, sy, sz
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    m = bpy.data.objects.new(nome, me); bpy.context.collection.objects.link(m)
    return m

def malha_de(nome, bolas, alvo_tris, extras=(), res=0.012, liso=4):
    o = metas(nome, bolas, res)
    for e in extras: junta_em(o, e)
    sm = o.modifiers.new('liso', 'SMOOTH'); sm.factor = 0.6; sm.iterations = liso
    dec = o.modifiers.new('dec', 'DECIMATE'); dec.ratio = min(1.0, alvo_tris / max(1, len(o.data.polygons) * 2))
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    for p in o.data.polygons: p.use_smooth = True
    for n in PAPEIS: o.data.materials.append(bpy.data.materials[n])
    return o

def junta_em(o, outro):
    # junta a malha do outro na de o, já no lugar dele (a primitiva do Blender guarda a posição no objeto)
    outro.data.transform(outro.matrix_world); outro.matrix_world.identity()
    bm = bmesh.new(); bm.from_mesh(o.data); bm.from_mesh(outro.data); bm.to_mesh(o.data); bm.free()
    bpy.data.objects.remove(outro)

def pinta(o, regra):
    # cada face ganha o papel pela regra (no centro dela, em coordenadas do jogo)
    for p in o.data.polygons:
        c = p.center; x, y, z = -c.x, c.z, c.y
        p.material_index = PAPEIS.index(regra(x, y, z))

def cone(nome, base, topo, r0, r1, papel):
    # um topete: cone afinando, de base (x,y,z) até topo
    a, b = Vector(B(*base)), Vector(B(*topo)); d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r0, radius2=r1, depth=d.length, location=(a + b) / 2)
    c = bpy.context.active_object; c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = d.to_track_quat('Z', 'Y')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return c

# ---------------- as peças ----------------
def tronco():
    # a origem é o centro do corpo; o ombro fica em (±0,16, 0,12), o quadril em (±0,1, -0,2), o pescoço em (0, 0,25)
    bolas = [(0, 0.06, -0.01, 0.15, 0.15, 0.12),     # a caixa torácica
             (0, -0.08, 0.0, 0.125, 0.13, 0.105),     # a barriga
             (0, -0.18, -0.03, 0.12, 0.08, 0.1),      # o quadril
             (0.12, 0.13, -0.01, 0.06, 0.06, 0.06), (-0.12, 0.13, -0.01, 0.06, 0.06, 0.06),   # os ombros
             (0.08, -0.19, -0.02, 0.06, 0.06, 0.06), (-0.08, -0.19, -0.02, 0.06, 0.06, 0.06),  # as ancas
             (0, 0.21, 0.0, 0.065, 0.07, 0.065),      # a base do pescoço
             (0, -0.21, -0.11, 0.035, 0.035, 0.04)]   # a raiz do rabo
    return malha_de('tronco', bolas, 1800)

def pesos_tronco(x, y, z):
    claro = ss(0.03, 0.09, z) * ss(-0.08, 0.0, y) * (1 - ss(0.06, 0.1, abs(x))) * (1 - ss(0.2, 0.24, y))
    return 0.0, claro * 0.85, 0.0, 0.0

def ss(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def cabeca():
    # a origem é o pescoço (pesc no jogo). O prego tem a cara chata e curta, a arcada da sobrancelha marcada,
    # os olhos juntos e pra frente, fundos na órbita, o focinho curtinho e a costeleta de pelo claro em volta.
    bolas = [(0, 0.15, -0.02, 0.105, 0.1, 0.108),       # o crânio
             (0, 0.1, 0.055, 0.07, 0.068, 0.05),          # a máscara da cara
             (0, 0.143, 0.088, 0.072, 0.019, 0.03),       # a arcada da sobrancelha
             (0, 0.07, 0.108, 0.042, 0.033, 0.04),        # o focinho
             (0, 0.088, 0.122, 0.026, 0.018, 0.018),      # o nariz e o lábio de cima
             (0, 0.042, 0.083, 0.043, 0.024, 0.038),      # o queixo
             (0.054, 0.095, 0.062, 0.038, 0.043, 0.034), (-0.054, 0.095, 0.062, 0.038, 0.043, 0.034),   # as bochechas
             (0.074, 0.085, 0.02, 0.04, 0.06, 0.048), (-0.074, 0.085, 0.02, 0.04, 0.06, 0.048),          # a costeleta
             (0, 0.03, -0.015, 0.058, 0.06, 0.058),       # o pescoço
             (0.042, 0.24, -0.03, 0.032, 0.035, 0.03), (-0.042, 0.24, -0.03, 0.032, 0.035, 0.03),        # os topetes: tufo de pelo
             (0.056, 0.272, -0.045, 0.02, 0.03, 0.02), (-0.056, 0.272, -0.045, 0.02, 0.03, 0.02),
             (0.034, 0.12, 0.128, 0.017, 0.015, 0.012, True), (-0.034, 0.12, 0.128, 0.017, 0.015, 0.012, True)]   # as órbitas
    o = malha_de('cabeca', bolas, 2200, res=0.007, liso=1)
    for s_ in (-1, 1):
        junta_em(o, malha_de('orelha', [(s_ * 0.104, 0.13, -0.03, 0.016, 0.036, 0.03)], 160, res=0.006, liso=1))
    for s_ in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.019, location=B(s_ * 0.034, 0.12, 0.108))
        ol = bpy.context.active_object
        for n in PAPEIS: ol.data.materials.append(bpy.data.materials[n])
        for p in ol.data.polygons: p.material_index = PAPEIS.index('olho'); p.use_smooth = True
        junta_em(o, ol)
    for s_ in (-1, 1):   # as pálpebras: a arcada escura por cima do olho, que dá o olhar de prego
        junta_em(o, malha_de('palpebra', [(s_ * 0.034, 0.134, 0.112, 0.024, 0.008, 0.016)], 120, res=0.005, liso=1))
    for s_ in (-1, 1):   # as narinas
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.006, location=B(s_ * 0.009, 0.082, 0.138))
        na = bpy.context.active_object
        for n in PAPEIS: na.data.materials.append(bpy.data.materials[n])
        for p in na.data.polygons: p.material_index = PAPEIS.index('olho')
        junta_em(o, na)
    # a boca: um vinco escuro fino
    bpy.ops.mesh.primitive_torus_add(major_radius=0.018, minor_radius=0.0035, major_segments=16, minor_segments=6, location=B(0, 0.052, 0.135))
    bo = bpy.context.active_object; bo.scale = (1, 0.5, 0.35); bo.rotation_euler = (0, 0, 0)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    for n in PAPEIS: bo.data.materials.append(bpy.data.materials[n])
    for p in bo.data.polygons: p.material_index = PAPEIS.index('olho')
    junta_em(o, bo)
    for p in o.data.polygons:
        if p.material_index != PAPEIS.index('olho'): p.use_smooth = True
    return o

def pesos_cabeca(x, y, z):
    # quanto de cada cor (boné escuro, pelo claro, pele da cara, pele preta), transição suave
    esc = max(ss(0.165, 0.195, y) * (1 - ss(0.085, 0.11, z)), ss(0.24, 0.27, y))
    d = (x / 0.05) ** 2 + ((y - 0.1) / 0.058) ** 2
    cara = (1 - ss(0.7, 1.05, d)) * ss(0.05, 0.08, z) * (1 - esc)
    orelha = ss(0.085, 0.1, abs(x)) * (1 - ss(-0.005, 0.01, z)) * ss(0.09, 0.11, y) * (1 - ss(0.16, 0.18, y))
    cara = max(cara, orelha * 0.9)
    claro = (1 - esc) * (1 - cara) * ss(0.0, 0.05, z) * (1 - ss(0.14, 0.17, y)) * 0.9
    nariz = (1 - ss(0.008, 0.02, math.hypot(x, y - 0.085))) * ss(0.115, 0.125, z) * 0.7
    return esc, claro, cara, nariz

def osso(nome, L, r0, r1, papel_fim, alvo=500, musculo=0.0):
    # do ponto de giro (0,0,0) pra baixo até -L, afinando; o músculo engrossa o primeiro terço
    n = 6; bolas = []
    for i in range(n + 1):
        t = i / n; r = r0 + (r1 - r0) * t + musculo * math.sin(min(1, t * 1.6) * math.pi) * 0.5
        bolas.append((0, -L * t, 0, r, r * 1.05, r))
    return malha_de(nome, bolas, alvo)

def mao():
    # a mão: a palma e os dedos compridos, pretos (pele), presos no pulso (origem)
    bolas = [(0, -0.035, 0.005, 0.03, 0.04, 0.02)]
    for k, dx in enumerate((-0.021, -0.007, 0.007, 0.021)):
        for j in range(3): bolas.append((dx, -0.07 - j * 0.017, 0.006 - j * 0.004, 0.008, 0.011, 0.008))
    bolas += [(0.03, -0.03, 0.015, 0.009, 0.012, 0.009), (0.038, -0.048, 0.022, 0.008, 0.011, 0.008)]   # o polegar
    return malha_de('mao', bolas, 700, res=0.006)

def pe():
    # o pé de mão (o prego segura com o pé): a sola comprida pra frente e os dedos
    bolas = [(0, -0.02, 0.0, 0.03, 0.03, 0.03), (0, -0.035, 0.05, 0.028, 0.02, 0.05)]
    for dx in (-0.02, -0.007, 0.007, 0.02):
        for j in range(3): bolas.append((dx, -0.04, 0.1 + j * 0.016, 0.008, 0.008, 0.011))
    bolas += [(0.034, -0.035, 0.05, 0.01, 0.01, 0.014), (0.043, -0.035, 0.07, 0.009, 0.009, 0.012)]   # o dedão
    return malha_de('pe', bolas, 700, res=0.006)

PESOS = {
    'tronco': pesos_tronco, 'cabeca': pesos_cabeca,
    'braco': lambda x, y, z: (ss(-0.08, -0.2, y) * 0.5, 0, 0, 0),
    'antebraco': lambda x, y, z: (0.55 + ss(-0.05, -0.17, y) * 0.45, 0, 0, 0),
    'coxa': lambda x, y, z: (ss(-0.06, -0.17, y) * 0.5, 0, 0, 0),
    'canela': lambda x, y, z: (0.55 + ss(-0.05, -0.15, y) * 0.45, 0, 0, 0),
    'mao': lambda x, y, z: (ss(-0.01, -0.035, -y) * 0 + (1 - ss(-0.045, -0.02, y)), 0, 0, ss(-0.02, -0.045, y)),
    'pe': lambda x, y, z: (1 - ss(0.0, 0.035, z), 0, 0, ss(0.0, 0.035, z)),
}
PECAS = {
    'tronco': tronco, 'cabeca': cabeca,
    'braco': lambda: osso('braco', 0.2, 0.05, 0.038, 'pelo', 500, musculo=0.012),
    'antebraco': lambda: osso('antebraco', 0.19, 0.037, 0.026, 'esc', 450, musculo=0.008),
    'coxa': lambda: osso('coxa', 0.17, 0.058, 0.042, 'pelo', 500, musculo=0.014),
    'canela': lambda: osso('canela', 0.17, 0.041, 0.028, 'esc', 450, musculo=0.008),
    'mao': mao, 'pe': pe,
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
        ESC = 0.5
        pb = struct.pack('<%dh' % (len(P) * 3), *[max(-32767, min(32767, round(c / ESC * 32767))) for p in P for c in p])
        nb = struct.pack('<%db' % (len(N) * 3), *[max(-127, min(127, round(c * 127))) for n in N for c in n])
        wb = struct.pack('<%dB' % (len(W) * 4), *[max(0, min(255, round(c * 255))) for w in W for c in w])
        ib = struct.pack('<%dH' % len(I), *I)
        out[grupo] = {'p': base64.b64encode(pb).decode(), 'n': base64.b64encode(nb).decode(), 'w': base64.b64encode(wb).decode(), 'i': base64.b64encode(ib).decode()}
    return out

# a pose de conferência pra foto: as peças no lugar do esqueleto, em pé
LUGAR = {'tronco': (0, 0, 0), 'cabeca': (0, 0.25, 0.02), 'braco': (0.16, 0.12, 0), 'antebraco': (0.16, -0.08, 0), 'mao': (0.16, -0.27, 0),
         'coxa': (0.1, -0.2, 0), 'canela': (0.1, -0.37, 0), 'pe': (0.1, -0.54, 0)}

def foto(objs, arq, vista):
    cores = {'pelo': (0.2, 0.11, 0.05, 1), 'esc': (0.04, 0.025, 0.015, 1), 'claro': (0.62, 0.48, 0.3, 1), 'cara': (0.42, 0.25, 0.17, 1),
             'mao': (0.03, 0.02, 0.015, 1), 'olho': (0.01, 0.005, 0.003, 1)}
    for n, c in cores.items():
        m = bpy.data.materials[n]; m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = 0.05 if n == 'olho' else 0.75
        if n != 'olho':
            at = m.node_tree.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'cor'
            m.node_tree.links.new(at.outputs['Color'], b.inputs['Base Color'])
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 700, 700
    if 'cam' in bpy.data.objects:
        cam = bpy.data.objects['cam']; cam.location = vista[0]; cam.rotation_euler = (Vector(vista[1]) - Vector(vista[0])).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = arq; bpy.ops.render.render(write_still=True); return
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.63, 0.68, 1)
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sol.data.energy = 3.5; sol.rotation_euler = (0.8, 0.2, 2.4); sc.collection.objects.link(sol)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 85
    cam.location = vista[0]; cam.rotation_euler = (Vector(vista[1]) - Vector(vista[0])).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = arq
    bpy.ops.render.render(write_still=True)

def cor_por_peso(o, pesos):
    # a cor de vértice pra foto, pela mesma conta que o jogo faz
    me = o.data; cl = me.color_attributes.new('cor', 'FLOAT_COLOR', 'POINT')
    base = {'pelo': (0.2, 0.11, 0.05), 'esc': (0.035, 0.022, 0.014), 'claro': (0.5, 0.38, 0.23), 'cara': (0.42, 0.25, 0.17), 'mao': (0.03, 0.02, 0.015)}
    for v in me.vertices:
        x, y, z = -v.co.x, v.co.z, v.co.y
        e, c, f, m = pesos(x, y, z); r = max(0.0, 1 - e - c - f - m)
        col = [base['pelo'][i] * r + base['esc'][i] * e + base['claro'][i] * c + base['cara'][i] * f + base['mao'][i] * m for i in range(3)]
        cl.data[v.index].color = (*col, 1)

limpa()
dados, objs = {}, []
for nome, fn in PECAS.items():
    o = fn()
    dados[nome] = exporta(o, PESOS[nome])
    print(nome, len(o.data.polygons), 'faces')
    cor_por_peso(o, PESOS[nome]); objs.append((nome, o))
with open(SAIDA, 'w') as f:
    f.write('// GERADO pelo blender/macaco.py (o Blender modela; não edite à mão). As peças do macaco-prego por papel de\n')
    f.write('// grupo (corpo e olho): posição em Int16 (escala de 0,5 m), normal em Int8, pesos de cor em Uint8 (boné escuro,\n')
    f.write('// pelo claro, pele da cara, pele preta) e índices em Uint16. A origem de cada peça é a junta.\n')
    f.write('const MACACO_DADOS = ' + json.dumps(dados, separators=(',', ':')) + ';\n')
print('ok', os.path.getsize(SAIDA), 'bytes')
if FOTOS:
    # monta o macaco em pé pra foto (cópias espelhadas dos membros do outro lado)
    for nome, o in objs:
        x, y, z = LUGAR[nome]; o.location = B(x, y, z)
        if nome not in ('tronco', 'cabeca'):
            c = o.copy(); c.data = o.data; bpy.context.collection.objects.link(c); c.location = B(-x, y, z); c.scale = (-1, 1, 1)
    foto(objs, os.path.join(FOTOS, 'macaco-frente.png'), (B(0.6, 0.1, 2.4), B(0, -0.05, 0)))
    foto(objs, os.path.join(FOTOS, 'macaco-cara.png'), (B(0.2, 0.42, 0.85), B(0, 0.36, 0.06)))
