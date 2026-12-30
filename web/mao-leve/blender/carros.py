# Os carros do Mão Leve, modelados no Blender por script (rode com o Python que tem o módulo bpy):
#   python carros.py SAIDA.js [PASTA_DAS_FOTOS]
# Cada carro é uma carroceria feita por seções (um "loft": a cada estação ao longo do comprimento, um anel com a
# soleira, a linha de cintura, a estufa dos vidros e o teto), lisa pela subdivisão do Blender, com as caixas de roda
# recortadas. Em cima dela vão as peças: farol, lanterna, grade, para-choques, retrovisor, maçaneta e as rodas com aro.
# Sai um arquivo .js com as malhas compactadas (posição em Int16, normal em Int8, índices em Uint16), por material.
import bpy, bmesh, math, sys, json, base64, struct, os
from mathutils import Vector, Matrix

SAIDA = sys.argv[-2] if len(sys.argv) > 2 and sys.argv[-2].endswith('.js') else sys.argv[-1]
FOTOS = sys.argv[-1] if not sys.argv[-1].endswith('.js') else None
MATS = ['lata', 'vidro', 'friso', 'farol', 'lanterna', 'pneu', 'aro']

def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n in MATS:
        bpy.data.materials.new(n)

def mat(o, nome):
    o.data.materials.append(bpy.data.materials[nome])

# ---- a carroceria por seções ----
# estações: (y ao longo do carro, z do teto ali, meia largura, z da soleira)
def anel(top, w, sill, belt_pad):
    belt = min(belt_pad, top - 0.06)
    estufa = top - belt > 0.12          # tem vidro em cima (a cabine) ou é capô/porta-malas
    wt = w * (0.8 if estufa else 0.93)
    pts = [(0.0, sill), (w * 0.9, sill), (w * 0.985, sill + 0.06), (w, (sill + belt) / 2), (w * 0.985, belt),
           (wt, top - (0.09 if estufa else 0.03)), (wt * 0.78, top), (0.0, top)]
    lado = pts[1:7]
    return [pts[0]] + lado + [pts[7]] + [(-x, z) for (x, z) in reversed(lado)]

def densa(est, passo=0.15):
    # mais estações entre as que o desenho dá (interpoladas), pra caixa de roda sair redonda e a soleira reta
    out = []
    for a, b in zip(est, est[1:]):
        n = max(1, round(abs(a[0] - b[0]) / passo))
        for k in range(n): t = k / n; out.append(tuple(a[i] + (b[i] - a[i]) * t for i in range(4)))
    out.append(est[-1])
    return out

def carroceria(est, belt, rodas, r_arco):
    bm = bmesh.new()
    aneis = []
    for (y, top, w, sill) in est:
        # a caixa de roda: perto do eixo, a soleira sobe num arco
        for (yr, _) in rodas:
            d = abs(y - yr)
            if d < r_arco: sill = max(sill, 0.36 + math.sqrt(r_arco * r_arco - d * d) * 0.95)
        aneis.append([bm.verts.new((x, y, z)) for (x, z) in anel(top, w, sill, belt)])
    K = len(aneis[0])
    faces = []
    for s in range(len(aneis) - 1):
        for j in range(K):
            a, b = aneis[s][j], aneis[s][(j + 1) % K]
            c, d = aneis[s + 1][(j + 1) % K], aneis[s + 1][j]
            f = bm.faces.new((a, d, c, b))
            faces.append((f, s, j))
    bm.faces.new(list(reversed(aneis[0])))
    bm.faces.new(aneis[-1])
    # os vincos: a cintura, a borda do teto, a soleira e as pontas ficam firmes (a subdivisão arredonda o resto)
    cr = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
    VINCO = {1: 1.0, 13: 1.0, 2: 0.9, 12: 0.9, 4: 0.85, 10: 0.85, 5: 0.6, 9: 0.6, 6: 0.75, 8: 0.75}
    for s in range(len(aneis) - 1):
        for j, c in VINCO.items():
            e = bm.edges.get((aneis[s][j], aneis[s + 1][j]))
            if e: e[cr] = c
    for a in (aneis[0], aneis[-1]):
        for j in range(K):
            e = bm.edges.get((a[j], a[(j + 1) % K]))
            if e: e[cr] = 0.7
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('lata'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('lata', me); bpy.context.collection.objects.link(o)
    for n in ('lata', 'vidro', 'friso'): mat(o, n)
    return o, K

def vidros(o, est, K, para_brisa, traseiro, laterais, colunas):
    # os anéis têm K = 14 pontos: 0 fundo, 1-6 o lado +x (4 = cintura, 4→5 a janela lateral), 7 o teto, 8-13 o lado -x
    me = o.data
    def faixa(y0, y1, ys): return y0 <= ys <= y1
    for i, p in enumerate(me.polygons):
        s, j = divmod(i, K) if i < (len(est) - 1) * K else (None, None)
        if s is None: continue
        ym = (est[s][0] + est[s + 1][0]) / 2
        if j in (6, 7) and (faixa(*para_brisa, ym) or faixa(*traseiro, ym)): p.material_index = 1
        if j in (4, 9) and faixa(*laterais, ym) and not any(abs(ym - c) < 0.07 for c in colunas): p.material_index = 1
        if j in (0, 13): p.material_index = 2          # o assoalho, escuro
    sub = o.modifiers.new('sub', 'SUBSURF'); sub.levels = 1; sub.render_levels = 1
    for p in me.polygons: p.use_smooth = True

def caixa(nome, m, c, s, rot=(0, 0, 0), bev=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot)
    o = bpy.context.active_object; o.scale = s; o.name = nome
    bpy.ops.object.transform_apply(scale=True)
    if bev:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 1
    mat(o, m)
    return o

def roda(x, y, r, larg, lado):
    pecas = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=r, depth=larg, location=(x, y, r), rotation=(0, math.pi / 2, 0))
    p = bpy.context.active_object; mat(p, 'pneu')
    b = p.modifiers.new('b', 'BEVEL'); b.width = 0.05; b.segments = 2
    for f in p.data.polygons: f.use_smooth = True
    pecas.append(p)
    xa = x + lado * (larg / 2 + 0.005)
    # o aro: o fundo escuro (o vão entre os raios), a borda de metal e os cinco raios
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r * 0.66, depth=0.03, location=(xa - lado * 0.005, y, r), rotation=(0, math.pi / 2, 0))
    a = bpy.context.active_object; mat(a, 'friso'); pecas.append(a)
    bpy.ops.mesh.primitive_torus_add(major_radius=r * 0.63, minor_radius=0.028, major_segments=18, minor_segments=4, location=(xa + lado * 0.008, y, r), rotation=(0, math.pi / 2, 0))
    t = bpy.context.active_object; mat(t, 'aro'); pecas.append(t)
    for k in range(5):   # os cinco raios
        ang = k / 5 * math.tau
        pecas.append(caixa('raio', 'aro', (xa + lado * 0.014, y - math.sin(ang) * r * 0.31, r + math.cos(ang) * r * 0.31), (0.025, 0.075, r * 0.58), rot=(ang, 0, 0), bev=0))
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=r * 0.2, depth=0.05, location=(xa + lado * 0.02, y, r), rotation=(0, math.pi / 2, 0))
    c = bpy.context.active_object; mat(c, 'aro'); pecas.append(c)
    return pecas

def pecas_comuns(L, W, frente_z, tras_z, rodas, r, espelho_y, espelho_z, macanetas):
    ps = []
    yf, yt = L / 2, -L / 2
    for s in (-1, 1):
        ps.append(caixa('farol', 'farol', (s * W * 0.62, yf - 0.06, frente_z), (W * 0.36, 0.12, 0.13), bev=0.03))
        ps.append(caixa('lanterna', 'lanterna', (s * W * 0.66, yt + 0.06, tras_z), (W * 0.32, 0.1, 0.14), bev=0.025))
        ps.append(caixa('espelho', 'lata', (s * (W + 0.07), espelho_y, espelho_z), (0.14, 0.08, 0.1), bev=0.025))
        for my in macanetas: ps.append(caixa('macaneta', 'friso', (s * (W + 0.012), my, espelho_z - 0.06), (0.02, 0.16, 0.03), bev=0.008))
    ps.append(caixa('grade', 'friso', (0, yf - 0.03, frente_z - 0.04), (W * 0.75, 0.1, 0.15), bev=0.02))
    # o para-choque na cor do carro, com o friso preto embaixo
    ps.append(caixa('parachoque_f', 'lata', (0, yf - 0.02, 0.46), (W * 1.86, 0.12, 0.13), bev=0.05))
    ps.append(caixa('parachoque_t', 'lata', (0, yt + 0.02, 0.48), (W * 1.86, 0.12, 0.13), bev=0.05))
    ps.append(caixa('lip_f', 'friso', (0, yf - 0.04, 0.36), (W * 1.7, 0.1, 0.06), bev=0.02))
    ps.append(caixa('lip_t', 'friso', (0, yt + 0.04, 0.37), (W * 1.7, 0.1, 0.06), bev=0.02))
    ps.append(caixa('placa', 'aro', (0, yt - 0.075, tras_z - 0.16), (0.42, 0.01, 0.13), bev=0))
    for (yr, _) in rodas:
        for s in (-1, 1): ps += roda(s * (W - 0.1), yr, r, 0.24, s)
    return ps

def sedan():
    W, L = 0.9, 4.45
    est = [(2.24, 0.6, 0.8, 0.36), (2.16, 0.76, 0.88, 0.32), (1.9, 0.84, 0.9, 0.3), (1.2, 0.93, 0.9, 0.28), (0.95, 1.06, 0.9, 0.28),
           (0.45, 1.39, 0.9, 0.28), (0.1, 1.43, 0.9, 0.28), (-0.5, 1.43, 0.9, 0.28), (-0.85, 1.36, 0.9, 0.28), (-1.5, 1.0, 0.9, 0.28),
           (-1.9, 0.97, 0.9, 0.3), (-2.16, 0.9, 0.88, 0.34), (-2.24, 0.62, 0.8, 0.38)]
    rodas = [(1.38, 0), (-1.36, 0)]
    est = densa(est)
    o, K = carroceria(est, 0.92, rodas, 0.44)
    vidros(o, est, K, (0.5, 1.15), (-1.5, -0.86), (-1.4, 0.98), [0.1, -1.25])
    return [o] + pecas_comuns(L, W, 0.68, 0.8, rodas, 0.33, 0.85, 1.0, [0.45, -0.55])

def hatch():
    W, L = 0.86, 3.95
    est = [(1.98, 0.6, 0.78, 0.36), (1.9, 0.76, 0.85, 0.32), (1.6, 0.86, 0.86, 0.3), (0.95, 0.95, 0.86, 0.28), (0.7, 1.08, 0.86, 0.28),
           (0.2, 1.42, 0.86, 0.28), (-0.6, 1.45, 0.86, 0.28), (-1.4, 1.42, 0.85, 0.28), (-1.72, 1.2, 0.84, 0.3), (-1.9, 0.96, 0.82, 0.34),
           (-1.98, 0.62, 0.78, 0.38)]
    rodas = [(1.24, 0), (-1.24, 0)]
    est = densa(est)
    o, K = carroceria(est, 0.95, rodas, 0.42)
    vidros(o, est, K, (0.25, 0.9), (-1.85, -1.45), (-1.6, 0.75), [-0.15])
    return [o] + pecas_comuns(L, W, 0.7, 0.95, rodas, 0.31, 0.6, 1.02, [0.3])

def picape():
    W, L = 0.95, 5.1
    est = [(2.56, 0.7, 0.86, 0.42), (2.46, 0.92, 0.93, 0.38), (2.1, 1.02, 0.95, 0.36), (1.45, 1.1, 0.95, 0.36), (1.2, 1.24, 0.95, 0.36),
           (0.75, 1.68, 0.95, 0.36), (0.3, 1.72, 0.95, 0.36), (-0.5, 1.72, 0.95, 0.36), (-0.62, 1.6, 0.95, 0.36), (-0.7, 1.12, 0.95, 0.36),
           (-1.0, 1.12, 0.95, 0.36), (-2.4, 1.12, 0.95, 0.38), (-2.55, 1.08, 0.92, 0.42), (-2.56, 0.72, 0.86, 0.44)]
    rodas = [(1.62, 0), (-1.6, 0)]
    est = densa(est)
    o, K = carroceria(est, 1.1, rodas, 0.5)
    vidros(o, est, K, (0.8, 1.2), (-0.66, -0.55), (-0.55, 1.15), [0.3])
    ps = [o]
    # a caçamba aberta: o fundo escuro rebaixado e as bordas
    ps.append(caixa('cacamba', 'friso', (0, -1.72, 1.08), (W * 1.76, 1.5, 0.06), bev=0))
    ps += pecas_comuns(L, W, 0.86, 0.95, rodas, 0.38, 0.55, 1.22, [0.2])
    return ps

def exporta(objs):
    # aplica os modificadores, junta, triangula e separa por material (a lata à parte: ela leva a cor de cada carro)
    dg = bpy.context.evaluated_depsgraph_get()
    grupos = {n: ([], [], []) for n in MATS}   # posições, normais, índices
    chaves = {n: {} for n in MATS}
    for o in objs:
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        me.transform(o.matrix_world)
        me.calc_loop_triangles()
        cn = me.corner_normals
        nomes = [m.name for m in me.materials]
        for t in me.loop_triangles:
            nome = nomes[t.material_index] if nomes else 'lata'
            P, N, I = grupos[nome]; ch = chaves[nome]
            for li in t.loops:
                v = me.vertices[me.loops[li].vertex_index].co
                n = cn[li].vector
                # do Blender (z pra cima, y pra frente) pro jogo (y pra cima, z pra frente), sem espelhar o giro
                g = (-v.x, v.z, v.y)
                k = (round(g[0] * 2000), round(g[1] * 2000), round(g[2] * 2000))
                if k not in ch:
                    ch[k] = len(P); P.append(g)
                I.append(ch[k])
        ev.to_mesh_clear()
    out = {}
    for nome, (P, N, I) in grupos.items():
        if not I: continue
        ESC = 3.0
        pb = struct.pack('<%dh' % (len(P) * 3), *[max(-32767, min(32767, round(c / ESC * 32767))) for p in P for c in p])
        ib = struct.pack('<%dH' % len(I), *I)
        out[nome] = {'p': base64.b64encode(pb).decode(), 'i': base64.b64encode(ib).decode(), 'nv': len(P), 'nt': len(I) // 3}
    return out

def foto(objs, arq):
    cores = {'lata': (0.55, 0.06, 0.08, 1), 'vidro': (0.03, 0.04, 0.05, 1), 'friso': (0.04, 0.04, 0.045, 1), 'farol': (1, 0.95, 0.85, 1),
             'lanterna': (0.9, 0.05, 0.03, 1), 'pneu': (0.02, 0.02, 0.02, 1), 'aro': (0.7, 0.7, 0.72, 1)}
    for n, c in cores.items():
        m = bpy.data.materials[n]; m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF')
        b.inputs['Base Color'].default_value = c
        b.inputs['Roughness'].default_value = 0.08 if n in ('vidro', 'lata') else 0.6
        if n in ('aro',): b.inputs['Metallic'].default_value = 1.0
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = 900, 520
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.68, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN')); sol.data.energy = 4; sol.rotation_euler = (0.7, 0.2, 0.9); sc.collection.objects.link(sol)
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 50
    cam.location = (5.2, 5.6, 2.6)
    cam.rotation_euler = (Vector((0, 0, 0.6)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = arq
    bpy.ops.render.render(write_still=True)

dados = {}
for nome, fn in [('sedan', sedan), ('hatch', hatch), ('picape', picape)]:
    limpa()
    objs = fn()
    dados[nome] = exporta(objs)
    if FOTOS: foto(objs, os.path.join(FOTOS, nome + '.png'))
    print(nome, {k: (v['nv'], v['nt']) for k, v in dados[nome].items()})

with open(SAIDA, 'w') as f:
    f.write('// GERADO pelo blender/carros.py (o Blender modela; não edite à mão). As malhas dos carros, compactadas:\n')
    f.write('// posição em Int16 (escala de 3 m) e índices em Uint16, um bloco por material (a normal o jogo calcula).\n')
    f.write('const CARROS_DADOS = ' + json.dumps(dados, separators=(',', ':')) + ';\n')
print('ok', os.path.getsize(SAIDA), 'bytes')
