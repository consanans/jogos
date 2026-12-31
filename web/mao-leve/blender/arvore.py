# As árvores do Mão Leve, modeladas no Blender por script (rode com o Python que tem o módulo bpy):
#   python arvore.py SAIDA.js [PASTA_DAS_FOTOS]
# O esqueleto cresce por colonização de espaço: pontos de luz soltos no volume da copa puxam a ponta dos galhos, que
# se dividem pra alcançar todos, como numa árvore de verdade. A grossura sai do modelo do cano (o galho tem a soma dos
# que saem dele). O tronco e os galhos grossos viram um corpo só (remesh), sem emenda; os finos são tubos.
# A copa são ramos de flor: cartões com a foto de cachos de ipê modelados aqui (flor de trombeta com cinco lóbulos),
# postos na ponta dos galhos. Sai um .js com as malhas compactadas e a foto dos cachos em WebP (cinza + alfa: a cor
# da flor vem do jogo, então a mesma forma serve pro ipê-amarelo, o rosa, o roxo, o branco e o flamboyant).
import bpy, bmesh, math, sys, json, base64, struct, os, random, io, tempfile
from mathutils import Vector, noise
from mathutils.kdtree import KDTree
from PIL import Image

SAIDA = sys.argv[1]
FOTOS = sys.argv[2] if len(sys.argv) > 2 else tempfile.mkdtemp()
ESC = 6.0   # metros que o Int16 alcança

def limpa():
    bpy.ops.wm.read_factory_settings(use_empty=True)

# ================= o esqueleto =================
def cresce(sem, H, copa, tronco_torto=0.25, n_luz=420, passo=0.24, forca_cima=0.12):
    """copa = (centro z acima de H, raio xy, raio z, achatado embaixo). Devolve nós [(pos, pai)]."""
    R = random.Random(sem); cz, rx, rz, baixo = copa
    luz = []
    while len(luz) < n_luz:
        p = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1)))
        d = p.length
        if d > 1 or d < 0.35 * R.random(): continue
        if p.z < 0: p.z *= baixo
        w = 1 + 0.22 * noise.noise(p * 1.8 + Vector((sem, 0, 0)))    # a copa não é uma bola perfeita
        luz.append(Vector((p.x * rx * w, p.y * rx * w, H + cz + p.z * rz * w)))
    nos = [(Vector((0, 0, -0.25)), -1)]
    a1, a2 = R.uniform(0, 6.28), R.uniform(0, 6.28)
    n = int((H * 0.8 + 0.25) / passo)
    for i in range(1, n + 1):
        t = i / n; k = math.sin(t * math.pi) * tronco_torto * (0.0 if i * passo < 1.0 else 1.0)
        nos.append((Vector((math.cos(a1) * k * 0.5 + math.cos(a2) * t * t * tronco_torto * 0.4, math.sin(a1) * k * 0.5 + math.sin(a2) * t * t * tronco_torto * 0.4, -0.25 + t * (H * 0.8 + 0.25))), i - 1))
    alcance, mata = 2.2, 0.42
    filhos = {}
    for it in range(90):
        kd = KDTree(len(nos))
        for i, (p, _) in enumerate(nos): kd.insert(p, i)
        kd.balance()
        puxa = {}
        sobra = []
        for L in luz:
            co, i, d = kd.find(L)
            if d < mata: continue
            sobra.append(L)
            if d < alcance or it < 3: puxa.setdefault(i, []).append((L - co).normalized())
        luz = sobra
        if not puxa: break
        novos = 0
        for i, ds in puxa.items():
            if filhos.get(i, 0) >= 3 or i < len(nos) * 0 + n - 4: continue
            d = sum(ds, Vector()) / len(ds) + Vector((R.gauss(0, 0.16), R.gauss(0, 0.16), R.gauss(0, 0.12) + forca_cima))
            if d.length < 0.05: continue
            q = nos[i][0] + d.normalized() * passo
            if any((nos[j][0] - q).length < passo * 0.45 for j in range(max(0, len(nos) - 60), len(nos))): continue
            nos.append((q, i)); filhos[i] = filhos.get(i, 0) + 1; novos += 1
        if not novos: break
    return nos, n

def grossura(nos, n, base, ponta=0.013, ex=2.35):
    F = [[] for _ in nos]
    for i, (_, p) in enumerate(nos):
        if p >= 0: F[p].append(i)
    r = [0.0] * len(nos)
    for i in range(len(nos) - 1, -1, -1):
        r[i] = ponta if not F[i] else sum(r[f] ** ex for f in F[i]) ** (1 / ex)
    k = base / r[1]
    # a base manda na grossura do tronco; a ponta fica fina
    r = [ponta + (x - ponta) * (base - ponta) / (r[1] - ponta) for x in r]
    for i in range(0, n + 1):
        z = nos[i][0].z; r[i] = r[i] + base * 0.75 * math.exp(-max(z, 0) * 4.2)    # a raiz abre no chão
    return r, F

def cadeias(nos, F, r):
    """quebra a árvore em galhos: cada um segue o filho mais grosso; os outros começam dentro do pai"""
    out = []; pilha = [(0, None)]
    while pilha:
        i, pai = pilha.pop(); c = ([pai] if pai is not None else []) + [i]
        while F[i]:
            fs = sorted(F[i], key=lambda f: -r[f])
            for f in fs[1:]: pilha.append((f, i))
            i = fs[0]; c.append(i)
        out.append(c)
    return out

def tubo(bm, pts, rs, lados, fecha=True):
    aneis = []; ref = Vector((1, 0, 0))
    for k, p in enumerate(pts):
        d = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        u = (ref - d * ref.dot(d));
        if u.length < 0.05: u = Vector((0, 1, 0)) - d * d.y
        u.normalize(); v = d.cross(u); ref = u
        aneis.append([bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * rs[k]) for a in [j / lados * math.tau for j in range(lados)]])
    for a, b in zip(aneis, aneis[1:]):
        for j in range(lados): bm.faces.new((a[j], a[(j + 1) % lados], b[(j + 1) % lados], b[j]))
    if fecha:
        bm.faces.new(list(reversed(aneis[0]))); bm.faces.new(aneis[-1])

def objeto(bm, nome):
    me = bpy.data.meshes.new(nome); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nome, me); bpy.context.scene.collection.objects.link(o); return o

def aplica(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me

def madeira(nos, r, F, faces, corte=0.052, fino_min=0.017, voxel=0.04):
    cs = cadeias(nos, F, r); bg = bmesh.new(); bf = bmesh.new()
    for c in cs:
        g = [i for i in c if r[i] >= corte]
        if len(g) >= 2: tubo(bg, [nos[i][0] for i in g], [r[i] if k or len(g) < 3 or c[0] == 0 else r[c[1]] for k, i in enumerate(g)], 10)
        # o fino começa um nó pra dentro do grosso
        k0 = max(0, len(g) - 1) if len(g) >= 2 else 0
        f = c[k0:]
        f = [i for k, i in enumerate(f) if k == 0 or k == len(f) - 1 or k % 2 == 0] if len(f) > 3 else f
        if len(f) >= 2 and max(r[i] for i in f[1:]) >= fino_min:
            rs = [min(r[i], r[f[1]] * 1.15) for i in f]; rs[-1] *= 0.6
            tubo(bf, [nos[i][0] for i in f], rs, 4 if rs[0] > 0.03 else 3, False)
    o = objeto(bg, 'grosso')
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH'); s.iterations = 5; s.factor = 0.5
    aplica(o)
    # a casca: sulco comprido em pé, que torce um pouco
    for v in o.data.vertices:
        p = v.co; a = math.atan2(p.y, p.x) if p.z < 2.2 else 0
        v.co = p + v.normal * (noise.noise(Vector((p.x * 5, p.y * 5, p.z * 1.1))) * 0.02 + 0.03 * math.exp(-max(p.z, 0) * 3.5) * math.sin(a * 5 + 0.8))
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, faces / max(1, len(o.data.polygons) * 2)); d.use_collapse_triangulate = True
    aplica(o)
    f = objeto(bf, 'fino')
    return [o, f]

def madeira_longe(nos, r, F):
    bm = bmesh.new()
    for c in cadeias(nos, F, r):
        g = [i for i in c if r[i] >= 0.05]
        if len(g) < 2: continue
        q = [g[0]] + [i for k, i in enumerate(g[1:-1]) if k % 4 == 3] + [g[-1]]
        tubo(bm, [nos[i][0] for i in q], [r[i] if r[i] < 0.3 else 0.24 for i in q], 4, False)
    return [objeto(bm, 'longe')]

def exporta(objs):
    P, N, U, I, ch = [], [], [], [], {}
    for o in objs:
        me = o.data; me.calc_loop_triangles(); vn = [v.normal.copy() for v in me.vertices]
        for t in me.loop_triangles:
            fn = t.normal; a = max(range(3), key=lambda k: abs(fn[k]) * (0.8 if k == 2 else 1))
            for vi in t.vertices:
                k = (o.name, vi, a)
                if k not in ch:
                    v = me.vertices[vi].co; ch[k] = len(P); n = vn[vi]
                    P.append((-v.x, v.z, v.y)); N.append((-n.x, n.z, n.y))
                    uv = ((v.y, v.z) if a == 0 else (v.x, v.z) if a == 1 else (v.x, v.y)); U.append((uv[0] * 1.1 + a * 0.37, uv[1] * 0.55))
                I.append(ch[k])
    q = lambda x, m: max(-m, min(m, round(x * m)))
    b = lambda b_: base64.b64encode(b_).decode()
    return {'p': b(struct.pack('<%dh' % (len(P) * 3), *[q(c / ESC, 32767) for p in P for c in p])),
            'n': b(struct.pack('<%db' % (len(N) * 3), *[q(c, 127) for p in N for c in p])),
            'u': b(struct.pack('<%dh' % (len(U) * 2), *[q(c / ESC, 32767) for p in U for c in p])),
            'i': b(struct.pack('<%dH' % len(I), *I)), 'nv': len(P), 'nt': len(I) // 3}

# ================= os ramos de flor =================
def ramos(sem, nos, r, F, H, copa, quantos, tam):
    """cartões: centro, pra onde olha, giro, tamanho, qual foto e a sombra dele dentro da copa"""
    R = random.Random(sem * 7 + 1); cz, rx, rz, baixo = copa; c0 = Vector((0, 0, H + cz))
    pontas = [i for i in range(len(nos)) if not F[i] and nos[i][0].z > H * 0.8]
    quase = [i for i in range(len(nos)) if F[i] and r[i] < 0.034 and nos[i][0].z > H * 0.9]
    dentro = lambda p: Vector(((p.x) / rx, (p.y) / rx, (p.z - c0.z) / rz)).length
    cand = pontas * 4 + quase; R.shuffle(cand)
    # primeiro cada ponta ganha o seu, depois o resto
    ordem = pontas[:]; R.shuffle(ordem); ordem += cand
    out = []
    while len(ordem) < quantos: ordem += cand
    for i in ordem[:quantos]:
        p = nos[i][0]; pai = nos[nos[i][1]][0]; d = (p - pai).normalized()
        fora = Vector(((p.x) / rx ** 2, (p.y) / rx ** 2, (p.z - c0.z) / rz ** 2 + 0.05)).normalized()
        q = p + d * 0.12 + Vector((R.gauss(0, 0.13), R.gauss(0, 0.13), R.gauss(0, 0.10)))
        n = (fora * 0.9 + d * 0.3 + Vector((R.gauss(0, 0.42), R.gauss(0, 0.42), R.gauss(0, 0.42) + 0.15))).normalized()
        e = min(1.0, dentro(q)); alt = (q.z - (c0.z - rz * baixo)) / (rz * (1 + baixo))
        luz = max(0.0, min(1.0, 0.34 + 0.42 * e ** 2 + 0.34 * alt + R.uniform(-0.07, 0.07)))
        out.append((q, n, R.random(), tam * R.uniform(0.78, 1.25), R.randrange(4), luz))
    return out

def exporta_ramos(rs):
    b = bytearray()
    for q, n, g, t, c, l in rs:
        b += struct.pack('<3h3bBBBBB', *[max(-32767, min(32767, round(v / ESC * 32767))) for v in (-q.x, q.z, q.y)], *[round(v * 127) for v in (-n.x, n.z, n.y)],
                         int(g * 255), min(255, round(t * 100)), c, round(l * 255), 0)
    return {'b': base64.b64encode(bytes(b)).decode(), 'n': len(rs)}

# ================= a foto dos cachos =================
def flor(nome, lob, abre, comp, onda):
    """a flor do ipê: o tubo que abre em trombeta e os cinco lóbulos ondulados"""
    bm = bmesh.new(); NA, NT = 30, 9; an = []
    for k in range(NT):
        t = k / (NT - 1); rr = 0.16 + 0.12 * t if t < 0.5 else 0.22 + (t - 0.5) ** 1.5 * abre * 2.6
        lin = []
        for j in range(NA):
            a = j / NA * math.tau; bl = abs(math.cos(a * lob / 2)); m = max(0, t - 0.55) / 0.45
            R_ = rr * (1 - m * 0.42 * (1 - bl) ** 0.8); z = comp * min(t * 1.25, 1.0) - m * m * 0.32 * bl + m * onda * math.sin(a * 11 + k)
            lin.append(bm.verts.new((math.cos(a) * R_, math.sin(a) * R_, z)))
        an.append(lin)
    for a, b in zip(an, an[1:]):
        for j in range(NA): bm.faces.new((a[j], a[(j + 1) % NA], b[(j + 1) % NA], b[j]))
    bm.faces.new(list(reversed(an[0])))
    o = objeto(bm, nome)
    for p in o.data.polygons: p.use_smooth = True
    return o

def material(nome, cor, trans=0.0):
    m = bpy.data.materials.new(nome); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*cor, 1); b.inputs['Roughness'].default_value = 0.75
    if trans:
        nt = m.node_tree; t = nt.nodes.new('ShaderNodeBsdfTranslucent'); t.inputs[0].default_value = (*cor, 1); x = nt.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = trans
        nt.links.new(b.outputs[0], x.inputs[1]); nt.links.new(t.outputs[0], x.inputs[2]); nt.links.new(x.outputs[0], nt.nodes['Material Output'].inputs[0])
    return m

def foto_ramos(px=384):
    limpa(); sc = bpy.context.scene
    mf = material('flor', (0.82, 0.82, 0.82), 0.35); mg = material('galho', (0.10, 0.09, 0.09)); mb = material('botao', (0.5, 0.5, 0.5))
    tipos = [flor('f1', 5, 1.0, 0.95, 0.03), flor('f2', 5, 0.72, 0.85, 0.045)]
    for t in tipos: t.data.materials.append(mf); t.hide_render = True
    bt = objeto((lambda b: (bmesh.ops.create_uvsphere(b, u_segments=8, v_segments=6, radius=0.2), b)[1])(bmesh.new()), 'bt'); bt.data.materials.append(mb); bt.scale = (1, 1, 2); bt.hide_render = True
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 1.0; co = bpy.data.objects.new('c', cam); co.location = (0, 0, 5); sc.collection.objects.link(co); sc.camera = co
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.75
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 2.0; s.angle = 0.6; so = bpy.data.objects.new('s', s); so.rotation_euler = (0.5, 0.35, 0); sc.collection.objects.link(so)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = px; sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    ims = []
    for c in range(4):
        R = random.Random(90 + c); novos = []
        miudo = c == 3    # o último ramo é de flor miúda (o jacarandá)
        nc = [17, 20, 15, 30][c]; esc = 0.036 if miudo else 0.052
        cent = []
        for _ in range(400):
            if len(cent) >= nc: break
            a, d = R.uniform(0, 6.28), 0.40 * math.sqrt(R.random()); d *= 0.86 + 0.14 * math.sin(a * 3 + c * 2.1); p = Vector((math.cos(a) * d, math.sin(a) * d, R.uniform(-0.14, 0.12)))
            if all((p - q).length > (0.095 if miudo else 0.125) for q in cent): cent.append(p)
        bm = bmesh.new()
        for p in cent:
            m = p * R.uniform(0.35, 0.75) + Vector((R.gauss(0, 0.05), -0.08 + R.gauss(0, 0.05), -0.14)); tubo(bm, [Vector((0.03 * math.sin(c), -0.4, -0.2)), Vector((p.x * 0.25, -0.16, -0.18)), m, p + Vector((0, 0, -0.03))], [0.008, 0.006, 0.0045, 0.003], 5, False)
        g = objeto(bm, 'g'); g.data.materials.append(mg); novos.append(g)
        for p in cent:
            nf = R.randint(12, 22); rc = (0.062 if miudo else 0.088) * R.uniform(0.6, 1.3)
            for k in range(nf):
                # a flor aponta pra fora do cacho, em volta da bola
                zz = 1 - 1.25 * (k + 0.5) / nf; an = k * 2.39996 + R.random(); s_ = math.sqrt(max(0, 1 - zz * zz)); d = Vector((math.cos(an) * s_, math.sin(an) * s_, zz)); d = (d + Vector((R.gauss(0, .2), R.gauss(0, .2), R.gauss(0, .2)))).normalized()
                t = R.choice(tipos) if R.random() > 0.12 else bt
                o = bpy.data.objects.new('i', t.data); e = esc * R.uniform(0.85, 1.15) * 1.05; o.scale = (e, e, e * (2 if t is bt else 1)); o.location = p + d * (rc * R.uniform(0.3, 0.75)); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
                sc.collection.objects.link(o); novos.append(o)
        arq = os.path.join(FOTOS, 'ramo%d.png' % c); sc.render.filepath = arq; bpy.ops.render.render(write_still=True)
        ims.append(Image.open(arq).convert('RGBA'))
        for o in novos: bpy.data.objects.remove(o)
    A = Image.new('RGBA', (px * 2, px * 2))
    for c, im in enumerate(ims):
        # a cor (cinza) escorre pra fora do recorte: a beira não fica preta quando a imagem encolhe
        import numpy as np
        a = np.asarray(im).astype(np.float32); al = np.array(a[..., 3] / 255); g = 255 * np.clip((a[..., :3].mean(2) / 255 - 0.12) / 0.8, 0, 1) ** 1.25
        cor, peso = g * al, al.copy()
        for _ in range(40):
            v = np.zeros_like(al); vp = np.zeros_like(al)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): v += np.roll(cor, (dy, dx), (0, 1)); vp += np.roll(peso, (dy, dx), (0, 1))
            m = peso < 0.02; cor = np.where(m, v / np.maximum(vp, 1e-4), cor); peso = np.where(m, np.minimum(vp, 1), peso)
        G = np.clip(cor / np.maximum(peso, 1e-3), 0, 255)
        # a borda da célula fica vazia, pra uma foto não vazar na outra
        al[:3] = al[-3:] = 0; al[:, :3] = al[:, -3:] = 0
        A.paste(Image.fromarray(np.dstack([G, G, G, al * 255]).astype(np.uint8), 'RGBA'), ((c % 2) * px, (c // 2) * px))
    A.save(os.path.join(FOTOS, 'ramos.png'))

# ================= as formas =================
# nome: (semente, H do tronco, copa, grossura da base, faces do tronco, cartões, tamanho do cartão, pontos de luz)
FORMAS = {
    'rua1':   (11, 2.8, (1.75, 2.35, 1.55, 0.75), 0.17, 300, 230, 0.92, 300),
    'rua2':   (23, 2.8, (1.95, 2.00, 1.80, 0.80), 0.16, 300, 220, 0.90, 280),
    'gde1':   (37, 3.6, (2.00, 3.05, 1.95, 0.70), 0.21, 420, 360, 1.05, 420),
    'gde2':   (41, 3.6, (2.20, 2.70, 2.15, 0.75), 0.20, 420, 340, 1.05, 400),
    'flam':   (53, 3.6, (1.75, 3.70, 1.15, 0.45), 0.21, 420, 380, 1.05, 440),
    'ipezao': (67, 3.6, (2.00, 3.10, 1.95, 0.70), 0.225, 1300, 1300, 0.62, 700),
}
if __name__ == '__main__':
    # a foto dos cachos demora: fica guardada na pasta das fotos; pra refazer, apague o ramos.png de lá
    guarda = os.path.join(FOTOS, 'ramos.png')
    if not os.path.exists(guarda): foto_ramos()
    # o galhinho e a fresta não ficam pretos: vezes a cor da flor, preto vira buraco sujo na copa
    r_, g_, b_, a_ = Image.open(guarda).split(); r_ = r_.point(lambda v: round(78 + v * 177 / 255)); b = io.BytesIO()
    Image.merge('RGBA', (r_, r_, r_, a_)).save(b, 'WEBP', quality=70, alpha_quality=70, exact=True, method=6)
    dados = {'foto': base64.b64encode(b.getvalue()).decode(), 'esc': ESC, 'formas': {}}
    for nome, (sem, H, copa, base, faces, nr, tam, luz) in FORMAS.items():
        limpa()
        nos, n = cresce(sem, H, copa, tronco_torto=0.12 if nome == 'ipezao' else 0.32, n_luz=luz)
        r, F = grossura(nos, n, base)
        t = exporta(madeira(nos, r, F, faces)); tl = exporta(madeira_longe(nos, r, F))
        rs = ramos(sem, nos, r, F, H, copa, nr, tam)
        # de longe: um em cada quatro ramos, com o dobro do tamanho
        rl = [(q, nn, g, ta * 1.75, c, l) for (q, nn, g, ta, c, l) in rs[::4]]
        topo = max(p.z for p, _ in nos)
        dados['formas'][nome] = {'H': H, 'centro': H + copa[0], 'rx': copa[1], 'rz': copa[2], 't': t, 'tl': tl, 'r': exporta_ramos(rs), 'rl': exporta_ramos(rl)}
        print(nome, 'nós', len(nos), 'pontas', sum(1 for f in F if not f), 'tronco', t['nt'], 'longe', tl['nt'], 'ramos', len(rs), 'topo %.2f' % topo)
    js = '// feito pelo blender/arvore.py: não mexa aqui à mão\nconst ARVORE_DADOS = ' + json.dumps(dados, separators=(',', ':')) + ';\n'
    open(SAIDA, 'w').write(js); print(SAIDA, len(js) // 1024, 'KB')
