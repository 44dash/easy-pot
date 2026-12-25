# Draws every food picture in the app, in 3D, with Blender.
#   blender -b -P tools/art.py -- out_folder [name name ...]
# No names = everything. FOOD is the grocery pictures, DISHES the plated meals, COOKER the machine.
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Euler, noise

R = random.Random(4)
TAU = math.tau


# ---------- materials ----------
def lin(h):
    h = h.lstrip("#")
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)


def mat(color, rough=.45, sss=0., coat=0., metal=0., mix=None, bump=None, trans=0., spec=.5, emit=0.):
    """mix = (other colour, (sx, sy, sz) noise scale, low, high); bump = (scale, strength)"""
    m = bpy.data.materials.new("m")
    m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    I = p.inputs
    I["Base Color"].default_value = lin(color)
    I["Roughness"].default_value = rough
    I["Metallic"].default_value = metal
    I["Coat Weight"].default_value = coat
    I["Coat Roughness"].default_value = .12
    I["Specular IOR Level"].default_value = spec
    I["Transmission Weight"].default_value = trans
    if sss:
        I["Subsurface Weight"].default_value = sss
        I["Subsurface Scale"].default_value = .12
        I["Subsurface Radius"].default_value = (1, .45, .25)
    if emit:
        I["Emission Color"].default_value = lin(color)
        I["Emission Strength"].default_value = emit
    if mix or bump:
        tc = nt.nodes.new("ShaderNodeTexCoord")
    if mix:
        other, scale, lo, hi = mix
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = scale
        no = nt.nodes.new("ShaderNodeTexNoise")
        no.inputs["Scale"].default_value = 1
        no.inputs["Detail"].default_value = 4
        ra = nt.nodes.new("ShaderNodeValToRGB")
        ra.color_ramp.elements[0].position = lo
        ra.color_ramp.elements[0].color = lin(color)
        ra.color_ramp.elements[1].position = hi
        ra.color_ramp.elements[1].color = lin(other)
        nt.links.new(tc.outputs["Object"], mp.inputs[0])
        nt.links.new(mp.outputs[0], no.inputs[0])
        nt.links.new(no.outputs[0], ra.inputs[0])
        nt.links.new(ra.outputs[0], I["Base Color"])
    if bump:
        nb = nt.nodes.new("ShaderNodeTexNoise")
        nb.inputs["Scale"].default_value = bump[0]
        nb.inputs["Detail"].default_value = 5
        b = nt.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump[1]
        b.inputs["Distance"].default_value = .03
        nt.links.new(tc.outputs["Object"], nb.inputs[0])
        nt.links.new(nb.outputs[0], b.inputs["Height"])
        nt.links.new(b.outputs[0], I["Normal"])
    return m


# ---------- shapes ----------
def put(me, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    ob = bpy.data.objects.new("o", me)
    bpy.context.collection.objects.link(ob)
    ob.location, ob.rotation_euler, ob.scale = loc, rot, scale
    if m:
        me.materials.clear()
        me.materials.append(m)
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return ob


def clone(ob, loc, rot=(0, 0, 0), scale=1):
    o = ob.copy()
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return o


def smooth_profile(pts, n=8):
    out = []
    P = [pts[0]] + list(pts) + [pts[-1]]
    for i in range(1, len(P) - 2):
        a, b, c, d = (Vector((*q, 0)) for q in P[i - 1:i + 3])
        for k in range(n):
            t = k / n
            v = .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)
            out.append((max(v.x, 0), v.y))
    return out + [pts[-1]]


def lathe(pts, m, seg=72, lobes=None, curve=True, wob=0., **k):
    """pts = (radius, height) from bottom to top; lobes = (count, depth)"""
    pts = smooth_profile(pts) if curve else pts
    vs, fs = [], []
    for r, z in pts:
        for j in range(seg):
            a = TAU * j / seg
            q = r * (1 + (lobes[1] * (abs(math.cos(a * lobes[0] / 2)) ** .7 - .6) if lobes else 0))
            if wob:
                q *= 1 + wob * noise.noise(Vector((math.cos(a), math.sin(a), z)) * 1.6)
            vs.append((q * math.cos(a), q * math.sin(a), z))
    for i in range(len(pts) - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            fs.append((a, b, b + seg, a + seg))
    me = bpy.data.meshes.new("l")
    me.from_pydata(vs, [], fs)
    me.validate()
    return put(me, m, **k)


def blob(size, m, amp=.12, freq=1.4, seed=0, sub=5, flat=None, **k):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1)
    for v in bm.verts:
        d = v.co.normalized()
        s = 1 + amp * noise.noise(d * freq + Vector((seed * 7.3, seed, 0))) + amp * .35 * noise.noise(d * freq * 3 + Vector((seed, 0, 9)))
        c = d * s
        if flat:  # squares the shape off: higher = more like a cube
            c = Vector([math.copysign(abs(x) ** (1 / flat), x) for x in c])
        v.co = Vector((c.x * size[0], c.y * size[1], c.z * size[2]))
    me = bpy.data.meshes.new("b")
    bm.to_mesh(me)
    bm.free()
    return put(me, m, **k)


def box(size, m, r=.05, bulge=0., taper=0., seg=5, **k):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        t = 1 - taper * (v.co.z + .5)
        v.co = Vector((v.co.x * size[0] * t, v.co.y * size[1] * t, v.co.z * size[2]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=seg, profile=.5, affect="EDGES")
    if bulge:
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .15], cuts=12, use_grid_fill=True)
        for v in bm.verts:
            x, z = v.co.x / size[0] * 2, v.co.z / size[2] * 2
            v.co.y *= 1 + bulge * max(0, 1 - x * x) * max(0, 1 - z * z)
    me = bpy.data.meshes.new("x")
    bm.to_mesh(me)
    bm.free()
    ob = put(me, m, **k)
    ob.modifiers.new("n", "WEIGHTED_NORMAL")
    return ob


def tube(pts, radii, m, res=12, **k):
    cu = bpy.data.curves.new("t", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.resolution_u, cu.use_fill_caps = "3D", 1, res, 10, True
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for p, c, r in zip(sp.points, pts, radii if hasattr(radii, "__len__") else [radii] * len(pts)):
        p.co, p.radius = (*c, 1), r
    sp.use_endpoint_u, sp.order_u = True, min(4, len(pts))
    ob = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(ob)
    cu.materials.append(m)
    ob.location, ob.rotation_euler = k.get("loc", (0, 0, 0)), k.get("rot", (0, 0, 0))
    ob.scale = k.get("scale", (1, 1, 1))
    return ob


def leaf(m, w=.35, n=10, bend=.35, frill=0.):
    """one leaf, 1 long, along +x"""
    vs, fs = [], []
    for i in range(n + 1):
        t = i / n
        h = w * math.sin(math.pi * t ** .75) * (1 + frill * math.sin(t * 26))
        z = bend * math.sin(t * math.pi * .8)
        vs += [(t, -h, z + h * .35), (t, 0, z), (t, h, z + h * .35)]
    for i in range(n):
        for j in (0, 1):
            a = i * 3 + j
            fs.append((a, a + 1, a + 4, a + 3))
    me = bpy.data.meshes.new("f")
    me.from_pydata(vs, [], fs)
    ob = put(me, m)
    ob.modifiers.new("s", "SUBSURF").render_levels = 1
    return ob


def disc_label(m, r, loc, rot):
    return lathe([(0, 0), (r, 0), (r, .012), (0, .012)], m, curve=False, loc=loc, rot=rot)


def sticker(color, r, size, z, lean=0.):
    """a round label wrapped onto the front of something round"""
    vs, fs, n, k = [(0, -r, z)], [], 48, 8
    for i in range(1, k + 1):
        for j in range(n):
            a, d = TAU * j / n, size * i / k
            h = d * math.sin(a)
            t, rr = d * math.cos(a) / r, r + h * lean
            vs.append((rr * math.sin(t), -rr * math.cos(t), z + h))
    for j in range(n):
        fs.append((0, 1 + j, 1 + (j + 1) % n))
        for i in range(k - 1):
            a, b = 1 + i * n + j, 1 + i * n + (j + 1) % n
            fs.append((a, a + n, b + n, b))
    me = bpy.data.meshes.new("s")
    me.from_pydata(vs, [], fs)
    return put(me, mat(color, .4, coat=.2))


# ---------- common colours ----------
def INK(): return mat("#2b1220", .4)
def WHITE(): return mat("#fbf8f2", .35, coat=.3)
def GREEN(): return mat("#3f9a3a", .5, sss=.25, mix=("#2c7a2f", (3, 3, 3), .35, .7))
def STEM(): return mat("#6fae3d", .5, sss=.3)
def STEEL(): return mat("#c9ccd2", .28, metal=1)


# ---------- grocery pictures ----------
def onion():
    m = mat("#d98a35", .28, coat=.5, mix=("#a8551c", (7, 7, .5), .4, .75))
    lathe([(0, 0), (.25, .02), (.75, .3), (.95, .8), (.72, 1.28), (.3, 1.55), (.13, 1.8), (.1, 2.02), (0, 2.06)], m, lobes=(9, .03), rot=(0, .16, 0))
    for i in range(6):
        tube([(0, 0, 0), (.1 * math.cos(i), .1 * math.sin(i), -.08), (.22 * math.cos(i), .22 * math.sin(i), -.1)], .012, mat("#c9a36a"))


def garlic():
    m = mat("#f7f0e6", .45, sss=.3, mix=("#d9bfd6", (6, 6, .7), .5, .85))
    lathe([(0, 0), (.35, 0), (.85, .28), (.92, .62), (.6, 1.05), (.2, 1.35), (.13, 1.75), (.12, 2.05), (0, 2.07)], m, lobes=(8, .16), seg=128)
    blob((.3, .24, .5), m, .06, seed=3, loc=(.95, -.62, .22), rot=(1.3, .3, .6))


def carrot(n=2):
    m = mat("#f57a12", .4, sss=.25, coat=.15, mix=("#e05c05", (1.5, 1.5, 9), .45, .8), bump=(5, .25))
    for k in range(n):
        o = lathe([(0, 0), (.06, .03), (.17, .7), (.29, 1.7), (.36, 2.35), (.3, 2.62), (.1, 2.68), (0, 2.68)], m, wob=.12,
                  loc=(-1.25, -.35 + k * .72, .34), rot=(0, math.pi / 2, -.2 + k * .3))
        q = o.rotation_euler.to_matrix()
        for i in range(9):
            a = i * 2.4
            top = Vector((.12 * math.cos(a), .12 * math.sin(a), 2.6))
            pts = [top + Vector((math.cos(a) * .22 * t * t, math.sin(a) * .22 * t * t, t * (.75 + .25 * R.random()))) for t in (0, .5, 1)]
            tube([Vector(o.location) + q @ p for p in pts], [.05, .045, .015], STEM())


def potato():
    m = mat("#c98f4a", .55, sss=.08, mix=("#a06d31", (5, 5, 5), .5, .8), bump=(7, .35))
    blob((.95, .66, .6), m, .2, seed=1, loc=(-.55, .25, .58))
    blob((.72, .56, .5), m, .2, seed=2, loc=(.72, .1, .48), rot=(0, 0, .8))
    blob((.6, .46, .42), m, .22, seed=5, loc=(.1, -.72, .4), rot=(0, 0, -.3))


def celery():
    pale = mat("#b8d977", .4, sss=.35, mix=("#8fc04c", (9, 9, .5), .35, .7))
    l = leaf(GREEN(), .34, frill=.18)
    l.location = (0, 0, -50)
    for i in range(7):
        a = (i - 3) * .15
        x = (i - 3) * .2
        y = .16 * (i % 2)
        tip = Vector((x + a * 2.6, y, 2.5 + .25 * R.random()))
        tube([(x * .75, y, 0), (x, y, .9), (x + a * 1.1, y, 1.8), tip], [.24, .2, .15, .07], pale)
        for j in range(5):
            clone(l, tip + Vector((0, 0, -.12 * j)), (R.uniform(-.6, .6), R.uniform(-1.2, .1), R.uniform(0, TAU)), R.uniform(.4, .62))


def herb(dense=1.):
    st = STEM()
    leaves = [leaf(mat(c, .5, sss=.25), .42, frill=.22) for c in ("#3f9a3a", "#58b246", "#2d7f33")]
    for l in leaves:
        l.location = (0, 0, -50)
    for i in range(16):
        a, lean = R.uniform(0, TAU), R.uniform(.1, .95)
        tip = Vector((math.cos(a) * lean, math.sin(a) * lean * .8, 1.75 + R.uniform(-.45, .35) - lean * .35))
        tube([(math.cos(a) * .07, math.sin(a) * .07, 0), (math.cos(a) * .12, math.sin(a) * .12, .8), tip], [.04, .035, .02], st)
        for j in range(int(9 * dense)):
            clone(R.choice(leaves), tip + Vector([R.gauss(0, .17) for _ in range(3)]), (R.uniform(-.7, .7), R.uniform(-1.1, .5), R.uniform(0, TAU)), R.uniform(.3, .5))
    tube([(.17 * math.cos(a), .17 * math.sin(a), .55) for a in [TAU * i / 12 for i in range(13)]], .035, mat("#e8442b"))


def calyx(z, r, n=6, m=None):
    l = leaf(m or GREEN(), .22, bend=.12)
    l.location = (0, 0, -50)
    for i in range(n):
        clone(l, (0, 0, z), (0, R.uniform(-.1, .15), TAU * i / n), r)
    tube([(0, 0, z), (.02, 0, z + .18), (.09, 0, z + .34)], [.07, .055, .06], m or GREEN())


def tomato():
    m = mat("#e02a1b", .2, sss=.2, coat=.7)
    lathe([(0, 0), (.4, .02), (.92, .4), (1, .82), (.75, 1.3), (.3, 1.45), (0, 1.36)], m, lobes=(5, .06))
    calyx(1.4, .62)


def capsicum():
    m = mat("#d9201c", .16, coat=.9, sss=.1)
    lathe([(0, .1), (.35, 0), (.72, .25), (.85, .95), (.92, 1.45), (.7, 1.85), (.25, 1.8), (0, 1.62)], m, lobes=(4, .2), seg=128)
    tube([(0, 0, 1.6), (0, 0, 1.95), (.16, 0, 2.25)], [.12, .1, .12], GREEN())


def mushroom():
    m, s = mat("#e9dcc8", .5, sss=.3, bump=(5, .15)), mat("#f6eee0", .5, sss=.3)
    for loc, k, rot in (((-.45, .2, 0), 1, (0, 0, 0)), ((.8, -.3, .32), .8, (.2, 1.25, .5))):
        g = [lathe([(0, .62), (.78, .6), (.95, .72), (.86, 1.1), (.5, 1.4), (0, 1.5)], m, loc=loc, rot=rot, scale=(k,) * 3),
             lathe([(0, 0), (.36, .02), (.32, .35), (.38, .66), (0, .66)], s, loc=loc, rot=rot, scale=(k,) * 3)]


def broccoli():
    tube([(0, 0, 0), (0, 0, .5), (0, 0, 1)], [.32, .3, .42], STEM())
    b = [blob((1, 1, 1), mat(c, .7, sss=.15, bump=(9, 1)), .2, 4, seed=i, sub=4, loc=(0, 0, -50)) for i, c in enumerate(("#3d8a34", "#4c9c3c", "#2f762d"))]
    for i in range(46):
        z = 1 - (i + .5) / 46 * 1.05
        r = math.sqrt(max(0, 1 - z * z))
        a = i * 2.399
        clone(R.choice(b), (math.cos(a) * r * .85, math.sin(a) * r * .85, 1.15 + z * .72), (R.random() * 6,) * 3, R.uniform(.24, .34))


def pumpkin():
    m = mat("#f08a1d", .4, coat=.2, sss=.15, mix=("#d96a0c", (2, 2, 2), .4, .7))
    lathe([(0, .12), (.4, .02), (1.05, .35), (1.2, .85), (.95, 1.35), (.4, 1.5), (0, 1.36)], m, lobes=(10, .16), seg=160)
    tube([(0, 0, 1.35), (.02, 0, 1.65), (.2, 0, 1.95)], [.17, .1, .13], mat("#7f8f45", .6))


def corn():
    core = tube([(-1.2, 0, .42), (0, 0, .42), (1.25, 0, .42)], [.34, .36, .1], mat("#f2c12e"))
    k = blob((.1, .1, .085), mat("#ffcf33", .25, sss=.3, coat=.4), .02, sub=2, flat=1.6, loc=(0, 0, -50))
    for i in range(22):
        x = -1.15 + i * .108
        r = .42 * min(1, (1.35 - x) / .8) ** .5
        for j in range(16):
            a = TAU * (j + .5 * (i % 2)) / 16
            clone(k, (x, math.cos(a) * r, .44 + math.sin(a) * r), (a, 0, 0), .55 + r)
    l = leaf(mat("#86bf4b", .5, sss=.3), .3, bend=.2)
    l.location = (0, 0, -50)
    for i, (y, z, ry) in enumerate(((.42, .3, .1), (-.42, .25, .05), (0, .02, 0), (.2, .7, -.12))):
        clone(l, (-1.6, y * .6, z), (y * 1.6, ry, y * .3), (2.0, 1.4, 1))


def lemon():
    m = mat("#ffd21f", .35, sss=.15, coat=.3, bump=(16, .3))
    P = [(0, 0), (.1, .03), (.14, .16), (.5, .42), (.7, .95), (.5, 1.48), (.17, 1.72), (.1, 1.86), (0, 1.88)]
    lathe(P, m, loc=(-1.05, .25, .68), rot=(0, math.pi / 2, .15))
    lathe([(0, 0), (.45, .05), (.68, .4), (.7, .62), (.68, .64), (.62, .645)], m, loc=(.55, -.62, .52), rot=(.75, 0, .3))
    f = lathe([(0, 0), (.62, 0), (.62, .02), (0, .02)], mat("#fff3b8", .4, sss=.3), curve=False, loc=(.55, -.62, .52), rot=(.75, 0, .3))
    q = Euler((.75, 0, .3)).to_matrix()
    for i in range(9):
        a = TAU * i / 9
        blob((.2, .1, .03), mat("#ffdc3d", .2, sss=.4, coat=.6), .03, sub=3, loc=Vector((.55, -.62, .52)) + q @ Vector((math.cos(a) * .34, math.sin(a) * .34, .655)), rot=(q @ Matrix.Rotation(a, 3, "Z")).to_euler())
    # sits the peel under the cut face
    for o in (f,):
        o.location = Vector((.55, -.62, .52)) + q @ Vector((0, 0, .635))


def ginger():
    m = mat("#d8b078", .6, mix=("#b98a50", (3, 3, 3), .45, .75), bump=(10, .5))
    tube([(-1.1, 0, .35), (-.4, .1, .4), (.4, -.05, .38), (1.1, .15, .42)], [.26, .36, .33, .22], m)
    tube([(-.3, 0, .4), (-.4, -.4, .4), (-.35, -.85, .36)], [.3, .28, .2], m)
    tube([(.35, 0, .4), (.45, .4, .45), (.7, .8, .5)], [.3, .26, .2], m)
    tube([(.5, 0, .4), (.6, -.3, .5), (.95, -.6, .5)], [.26, .22, .16], m)


def chilli():
    m = mat("#d9160f", .15, coat=.9)
    for y, r in ((0, .1), (.55, -.25)):
        tube([(-1.1, y, .24), (-.2, y - .2, .26), (.7, y, .22), (1.3, y + .45, .12)], [.2, .23, .15, .01], m, rot=(0, 0, r))
        tube([(-1.0, y, .24), (-1.22, y, .3), (-1.6, y + .1, .5)], [.17, .1, .07], GREEN(), rot=(0, 0, r))


def beef():
    fat = mat("#f7dfcb", .4, sss=.3, coat=.3)
    red = mat("#a81420", .3, sss=.12, coat=.5, mix=("#eebfb0", (2.6, 2.6, 5), .58, .66))
    for loc, s, rot in (((-.3, .3, .3), 1, (.5, 0, .15)), ((.3, -.35, .62), .95, (.62, 0, -.3))):
        blob((1.2 * s, .86 * s, .24), fat, .2, 1.1, seed=3, flat=1.7, loc=loc, rot=rot)
        q = Euler(rot).to_matrix()
        blob((1.1 * s, .77 * s, .24), red, .2, 1.1, seed=3, flat=1.7, loc=Vector(loc) + q @ Vector((0, 0, .02)), rot=rot)


def chicken():
    m = mat("#d98a34", .32, coat=.5, sss=.15, mix=("#a9551b", (2, 2, 2), .4, .75), bump=(9, .35))
    b = mat("#f6ead7", .5, sss=.3)
    for y, r, z in ((.35, .3, 0), (-.55, -.12, .02)):
        q = Euler((0, 0, r)).to_matrix()
        at = lambda x, yy, zz: q @ Vector((x, yy, zz)) + Vector((0, y, z))
        tube([at(-1.15, 0, .55), at(-.7, 0, .56), at(-.05, 0, .52), at(.55, 0, .36), at(.8, 0, .34)], [.2, .62, .6, .24, .2], m)
        tube([at(.7, 0, .34), at(1.0, 0, .34), at(1.3, 0, .34)], [.11, .1, .11], b)
        for d in (-.1, .1):
            blob((.15, .14, .14), b, .1, sub=3, loc=at(1.34, d, .34))


def tray(m=None):
    box((2.5, 1.7, .3), m or mat("#2a2f36", .5), .12, taper=-.12, loc=(0, 0, .15))


def mince():
    tray()
    ms = [mat(c, .35, sss=.3, coat=.3) for c in ("#c23a35", "#d4534a", "#b22d2b")]
    for i in range(150):
        x, y = R.uniform(-1, 1), R.uniform(-.62, .62)
        z = .34 + .42 * (1 - (x / 1.15) ** 2) * (1 - (y / .75) ** 2) * R.uniform(.5, 1)
        a = R.uniform(-.5, .5)
        tube([(x - .22 * math.cos(a), y - .22 * math.sin(a), z), (x, y + .07, z + .06), (x + .22 * math.cos(a), y + .22 * math.sin(a), z)], .062, R.choice(ms), res=4)


def sausage():
    m = mat("#b9573a", .28, coat=.6, sss=.25, mix=("#d98a6a", (5, 5, 5), .5, .8))
    for i, (y, z) in enumerate(((-.55, .27), (0, .27), (.55, .27), (-.05, .74))):
        tube([(-1.2, y, z), (-1.05, y, z), (0, y - .14, z), (1.05, y, z), (1.2, y, z)], [.03, .27, .28, .27, .03], m)


def fish():
    m, line, skin = mat("#fa6a3a", .3, coat=.5, sss=.15), mat("#ffcfb4", .35, coat=.4, sss=.2), mat("#7f8c98", .25, metal=.4, coat=.6)
    for x, y, z, rz in ((-.25, .5, .3, .2), (.2, -.45, .34, -.05)):
        q = Euler((.42, 0, rz)).to_matrix()
        at = lambda *p: Vector((x, y, z + .1)) + q @ Vector(p)
        blob((1.25, .66, .26), m, .05, 1, seed=2, flat=1.9, loc=at(0, 0, 0), rot=(.42, 0, rz))
        blob((1.25, .66, .1), skin, .05, 1, seed=2, flat=1.9, loc=at(0, 0, -.2), rot=(.42, 0, rz))
        for i in range(7):
            u = -.95 + i * .3
            tube([at(u - .12, -.52, .2), at(u + .1, 0, .275), at(u - .12, .52, .2)], [.012, .03, .012], line)


def chop():
    red = mat("#d4625a", .32, coat=.4, sss=.3, mix=("#f3cfc4", (2, 2, 4), .6, .72))
    fat = mat("#f7e8d8", .4, sss=.4)
    for x, y, z, r in ((-.3, .35, .35, .3), (.15, -.4, .55, -.05)):
        rot = (.6, 0, r)
        q = Euler(rot).to_matrix()
        at = lambda *p: Vector((x, y, z)) + q @ Vector(p)
        blob((.84, .66, .2), fat, .15, seed=2, flat=1.5, loc=(x, y, z), rot=rot)
        blob((.74, .56, .2), red, .15, seed=2, flat=1.5, loc=at(0, 0, .02), rot=rot)
        tube([at(.5, .1, 0), at(1.1, .22, .02), at(1.6, .42, .04)], [.14, .11, .13], mat("#f4e7d2", .5))


def egg():
    m = [mat(c, .42, sss=.2, bump=(30, .05)) for c in ("#e8b98d", "#f3e4d1", "#d99f70")]
    P = [(0, 0), (.3, .04), (.58, .38), (.62, .72), (.45, 1.2), (.2, 1.45), (0, 1.5)]
    lathe(P, m[0], loc=(-.72, .3, .02), rot=(.12, -.12, 0))
    lathe(P, m[2], loc=(.62, .4, .02), rot=(.1, .15, 0))
    lathe(P, m[1], loc=(-.75, -.62, .6), rot=(0, 1.45, -.2))


def butter():
    b = mat("#ffdf6b", .4, sss=.4, coat=.15)
    box((1.5, .95, .72), b, .07, loc=(.35, 0, .42))
    box((.13, .95, .72), b, .05, loc=(-.72, -.12, .36), rot=(0, -.45, .1))
    p = mat("#f2f4f6", .3, metal=.6)
    box((.95, 1.0, .77), p, .06, loc=(.68, 0, .42))
    box((.4, 1.02, .79), mat("#2f6fc4", .4), .05, loc=(.75, 0, .42))
    box((2.7, 1.45, .1), WHITE(), .05, loc=(.1, 0, 0))


def cheese():
    m = mat("#ffc933", .38, sss=.35, coat=.15)
    bm = bmesh.new()
    pts = [(-1.2, -.75), (1.2, -.75), (1.05, .55)]
    lo = [bm.verts.new((x, y, 0)) for x, y in pts]
    hi = [bm.verts.new((x, y, 1.05)) for x, y in pts]
    bm.faces.new(lo[::-1])
    bm.faces.new(hi)
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.05, segments=4, profile=.5, affect="EDGES")
    me = bpy.data.meshes.new("c")
    bm.to_mesh(me)
    bm.free()
    ob = put(me, m, smooth=False)
    for x, z, r in ((-.45, .3, .17), (.15, .62, .23), (.7, .3, .19), (.75, .85, .13), (-.15, .16, .1), (.35, 1.05, .16), (.85, 1.05, .14)):
        cut = blob((r, r, r), None, 0, sub=3, loc=(x, -.76 if z < 1 else -.3 + x * .3, z))
        cut.hide_render = True
        md = ob.modifiers.new("h", "BOOLEAN")
        md.object, md.operation, md.solver = cut, "DIFFERENCE", "EXACT"
        cut["skip"] = 1


def carton(main="#2f6fc4", band="#ffffff", size=(1, 1, 1.9), spot=None):
    x, y, z = size
    w = WHITE()
    box((x, y, z), w, .04, loc=(0, 0, z / 2))
    box((x * 1.006, y * 1.006, z * .62), mat(main, .35, coat=.3), .035, loc=(0, 0, z * .34))
    bm = bmesh.new()  # gable
    a = [bm.verts.new(v) for v in ((-x / 2, -y / 2, 0), (x / 2, -y / 2, 0), (x / 2, y / 2, 0), (-x / 2, y / 2, 0), (-x / 2, 0, .5), (x / 2, 0, .5))]
    for f in ((0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)):
        bm.faces.new([a[i] for i in f])
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.03, segments=3, profile=.5, affect="EDGES")
    me = bpy.data.meshes.new("g")
    bm.to_mesh(me)
    bm.free()
    put(me, w, loc=(0, 0, z - .02), smooth=False)
    box((x, .07, .24), mat(main, .35), .02, loc=(0, 0, z + .58))
    disc_label(mat(spot or band, .4), x * .3, (0, -y / 2 - .004, z * .4), (math.pi / 2, 0, 0))


def brick(main, spot, size=(1.05, .72, 1.9), cap="#ffffff"):
    x, y, z = size
    box((x, y, z), mat(main, .35, coat=.3), .045, loc=(0, 0, z / 2))
    box((x * 1.005, y * 1.005, z * .28), WHITE(), .035, loc=(0, 0, z * .84))
    disc_label(mat(spot, .4), x * .33, (0, -y / 2 - .006, z * .42), (math.pi / 2, 0, 0))
    lathe([(0, 0), (.17, 0), (.17, .16), (0, .16)], mat(cap, .3), curve=False, loc=(x * .2, 0, z))


def bottle(fill, label="#ffffff", cap="#2b1220", spot=None, h=2.3, r=.42, glass=False):
    m = mat(fill, .12, coat=.8) if not glass else mat(fill, .05, trans=.75, coat=.5)
    lathe([(0, 0), (r * .92, 0), (r, .06), (r, h * .55), (r * .85, h * .68), (r * .36, h * .82), (r * .33, h * .93), (0, h * .93)], m)
    lathe([(0, 0), (r * .43, 0), (r * .43, h * .14), (0, h * .14)], mat(cap, .35), curve=False, loc=(0, 0, h * .9))
    lathe([(r * 1.012, 0), (r * 1.012, h * .34)], mat(label, .45), curve=False, loc=(0, 0, h * .13))
    if spot:
        sticker(spot, r * 1.025, r * .5, h * .3)


def jar(fill, lid="#e8442b", label="#fbf8f2", spot=None, h=1.5, r=.62):
    lathe([(0, 0), (r * .93, 0), (r, .08), (r, h * .74), (r * .82, h * .84), (r * .82, h * .88), (0, h * .88)], mat(fill, .12, coat=.9, sss=.1))
    lathe([(0, 0), (r * .9, 0), (r * .9, h * .16), (r * .84, h * .18), (0, h * .18)], mat(lid, .3, coat=.3), curve=False, loc=(0, 0, h * .85))
    lathe([(r * 1.012, 0), (r * 1.012, h * .42)], mat(label, .45), curve=False, loc=(0, 0, h * .17))
    if spot:
        sticker(spot, r * 1.02, r * .5, h * .38)


def spice(fill):
    lathe([(0, 0), (.4, 0), (.43, .05), (.43, .95), (.36, 1.08), (.36, 1.12), (0, 1.12)], mat(fill, .5, coat=1, bump=(26, .4)))
    lathe([(0, 0), (.42, 0), (.42, .3), (.38, .34), (0, .34)], mat("#2b1220", .35), curve=False, loc=(0, 0, 1.1))
    lathe([(.436, 0), (.436, .44)], WHITE(), curve=False, loc=(0, 0, .3))
    sticker(fill, .443, .17, .52)
    g = blob((.05, .04, .03), mat(fill, .6), .3, sub=2, loc=(0, 0, -50))
    for i in range(170):
        a, d = R.uniform(0, TAU), abs(R.gauss(0, .24))
        clone(g, (.78 + math.cos(a) * d, -.28 + math.sin(a) * d, max(.02, .2 - d * .45)), (R.random() * 6, R.random() * 6, 0), R.uniform(.5, 1))


def tin(label, spot, h=1.45, r=.62):
    s = STEEL()
    lathe([(0, 0), (r, 0), (r * 1.03, .03), (r * 1.03, .07), (r, .1), (r, h - .1), (r * 1.03, h - .07), (r * 1.03, h - .02), (r * .96, h), (r * .94, h - .06), (0, h - .06)], s, curve=False)
    lathe([(r * 1.008, 0), (r * 1.008, h - .3)], mat(label, .4, coat=.3), curve=False, loc=(0, 0, .15))
    sticker(spot, r * 1.02, r * .55, h * .5)


def packet(main, spot, w=1.35, h=1.75):
    m = mat(main, .3, coat=.4)
    box((w, .36, h), m, .05, bulge=1.1, loc=(0, 0, h / 2 + .02), rot=(-.1, 0, 0))
    for z in (.05, h + .0):
        box((w * 1.02, .05, .15), mat(main, .3, coat=.4), .012, loc=(0, .1 * (z / h) * 1.6, z), rot=(-.1, 0, 0))
    disc_label(mat(spot, .4), w * .3, (0, -.4, h * .5), (math.pi / 2 - .1, 0, 0))


def bag(main, spot, grain=None, w=1.3, h=1.8):
    m = mat(main, .55, bump=(4, .25))
    box((w, .72, h), m, .14, bulge=.22, taper=.06, loc=(0, 0, h / 2))
    box((w * .8, .3, .24), m, .06, loc=(0, 0, h + .02))
    disc_label(mat(spot, .45), w * .3, (0, -.455, h * .5), (math.pi / 2, 0, 0))
    if grain:
        g = blob((.075, .034, .032), mat(grain, .4, sss=.3), .02, sub=2, loc=(0, 0, -50))
        for i in range(420):
            a, d = R.uniform(0, TAU), abs(R.gauss(0, .3))
            clone(g, (.55 + math.cos(a) * d * 1.3, -.95 + math.sin(a) * d * .8, max(.03, .3 - d * .6)), (R.uniform(-.4, .4), R.uniform(-.4, .4), R.random() * 6), 1.1)


def pasta():
    bag("#2f6fc4", "#ffd94a", w=1.3)
    m = mat("#f2c14b", .4, sss=.3)
    for i in range(20):
        x, y = .5 + R.gauss(0, .42), -.95 + R.gauss(0, .2)
        a = R.uniform(0, TAU)
        v = Vector((math.cos(a), math.sin(a), R.uniform(-.25, .25))) * .24
        c = Vector((x, y, .12 + .2 * R.random()))
        tube([c - v, c, c + v], .085, m, res=6)


def tub(main, spot, lid="#ffffff"):
    lathe([(0, 0), (.62, 0), (.66, .04), (.8, 1.02), (.8, 1.06), (0, 1.06)], mat(main, .35, coat=.3), curve=False)
    lathe([(0, 0), (.86, 0), (.86, .1), (.8, .14), (0, .14)], mat(lid, .3, coat=.3), curve=False, loc=(0, 0, 1.03))
    sticker(spot, .742, .34, .55, .13)


def carton_box(main, spot, w=1.05, d=.5, h=1.5):
    box((w, d, h), mat(main, .4, coat=.2), .03, loc=(0, 0, h / 2))
    box((w * 1.006, d * 1.01, h * .2), WHITE(), .025, loc=(0, 0, h * .83))
    disc_label(mat(spot, .4), w * .3, (0, -d / 2 - .008, h * .4), (math.pi / 2, 0, 0))


def crust(): return mat("#d98e3f", .42, coat=.15, sss=.1, mix=("#b5642a", (2, 2, 2), .4, .7), bump=(14, .15))


def roll_shape(loc, rot, s=1, m=None, slashes=True):
    m = m or crust()
    q = Euler(rot).to_matrix()
    blob((1.35 * s, .5 * s, .42 * s), m, .05, 1, flat=1.25, loc=loc, rot=rot)
    if slashes:
        for i in range(4):
            c = Vector((-.75 + i * .5, 0, .37))
            blob((.2 * s, .055 * s, .06 * s), mat("#f3d9a6", .6), .05, sub=3, loc=Vector(loc) + q @ (c * s), rot=(q @ Euler((0, 0, .9)).to_matrix()).to_euler())


def longroll():
    roll_shape((0, .5, .4), (0, 0, .12))
    roll_shape((.05, -.5, .4), (0, 0, .04))


def bun_top(m, loc=(0, 0, 0), rot=(0, 0, 0), s=1., seeds=True):
    lathe([(0, 0), (.85, 0), (1, .14), (.95, .42), (.62, .72), (0, .84)], m, loc=loc, rot=rot, scale=(s,) * 3, wob=.04)
    if seeds:
        g = blob((.06, .036, .025), mat("#fbeccb", .4), .02, sub=2, loc=(0, 0, -50))
        q = Euler(rot).to_matrix()
        for i in range(46):
            a, t = i * 2.4, math.sqrt((i + .5) / 46) * .82
            z = .84 - .5 * t ** 2.6
            n = Vector((math.cos(a) * t * 1.1, math.sin(a) * t * 1.1, 1)).normalized()
            e = (q @ n.to_track_quat("Z", "Y").to_matrix() @ Matrix.Rotation(R.random() * 6, 3, "Z")).to_euler()
            clone(g, Vector(loc) + q @ (Vector((math.cos(a) * t, math.sin(a) * t, z)) * s), e, s)


def bun():
    for loc in ((-.72, .3, .12), (.78, -.25, .12)):
        lathe([(0, 0), (.8, 0), (.98, .1), (.96, .24), (0, .24)], mat("#e9bd7d", .55), loc=(loc[0], loc[1], 0), scale=(.86,) * 3)
        bun_top(crust(), (loc[0], loc[1], .2), s=.86)


def loaf():
    m = crust()
    white = mat("#f8e8c8", .7, bump=(18, .4), sss=.2)
    def slab(x, t, mm, k=1.):
        blob((t, .82 * k, .78 * k), mm, .03, 1, flat=2.2, loc=(x, 0, .8))
    slab(.45, 1.0, m)
    for x in (-.72, -.98):
        slab(x, .11, m)
        slab(x - .025, .1, white, .93)


def grocery_bag():
    m = mat("#c99a62", .7, bump=(5, .2))
    box((1.5, .9, 1.5), m, .05, loc=(0, 0, .75))
    herb_tip = GREEN()
    l = leaf(herb_tip, .3, frill=.2)
    l.location = (0, 0, -50)
    for i in range(22):
        clone(l, (-.4 + R.gauss(0, .12), R.gauss(0, .1), 1.5), (R.uniform(-.5, .5), R.uniform(-1.5, -.8), R.random() * 6), R.uniform(.6, .9))
    roll_shape((.35, 0, 1.75), (0, -1.2, 0), .62)
    disc_label(mat("#ffb81c", .4), .36, (0, -.46, .75), (math.pi / 2, 0, 0))


FOOD = {
    "onion": onion, "garlic": garlic, "carrot": carrot, "potato": potato, "celery": celery, "herb": herb, "tomato": tomato,
    "capsicum": capsicum, "mushroom": mushroom, "broccoli": broccoli, "pumpkin": pumpkin, "corn": corn, "lemon": lemon,
    "ginger": ginger, "chilli": chilli,
    "beef": beef, "chicken": chicken, "mince": mince, "sausage": sausage, "fish": fish, "chop": chop,
    "egg": egg, "butter": butter, "cheese": cheese, "milk": lambda: carton("#2f6fc4", spot="#ffffff"),
    "cream": lambda: carton("#e8442b", spot="#fff3d6", size=(.9, .9, 1.15)), "yoghurt": lambda: tub("#fbf8f2", "#6c4bb8", "#6c4bb8"),
    "longroll": longroll, "bun": bun, "loaf": loaf,
    "rice": lambda: bag("#e8442b", "#ffffff", "#fffaf0"), "flour": lambda: bag("#f4efe6", "#2f6fc4"),
    "beans": lambda: bag("#58b246", "#8a2f1c", "#8a2f1c"), "pasta": pasta,
    "stock-beef": lambda: brick("#7a2b1b", "#ffb81c"), "stock-chicken": lambda: brick("#ffb81c", "#e8442b"), "stock-veg": lambda: brick("#3f9a3a", "#ffb81c"),
    "sauce": lambda: bottle("#5a1d12", "#ffb81c", "#e8442b", "#e8442b"), "sauce-dark": lambda: bottle("#2a1410", "#f6ead2", "#2b1220", "#c0392b", h=2.4, r=.38),
    "oil": lambda: bottle("#f0b90f", "#3f9a3a", "#3f9a3a", "#ffe27a", h=2.5, r=.4), "tin-tomato": lambda: tin("#e8442b", "#ffdf6b"),
    "tin": lambda: tin("#2f6fc4", "#ffffff"), "coconut": lambda: tin("#58b246", "#fbf8f2"),
    "jar": lambda: jar("#c2571c", "#2b1220", spot="#e8442b"), "honey": lambda: jar("#f2a413", "#ffb81c", spot="#f2a413"),
    "paste": lambda: tub("#e8442b", "#ffdf6b", "#c9ccd2"), "packet": lambda: packet("#ffb81c", "#7a2b1b"), "box": lambda: carton_box("#ffcf33", "#2f6fc4"),
    "slaw": lambda: packet("#8ed49a", "#fbf8f2"), "frozen": lambda: packet("#2f6fc4", "#58b246"),
    "spice-red": lambda: spice("#c4401a"), "spice-green": lambda: spice("#6b7d3a"), "spice-yellow": lambda: spice("#e0b04a"), "spice-dark": lambda: spice("#4a2f22"),
    "bag": grocery_bag,
}


# ---------- plated meals ----------
def bowl(outside, inside="#fbf6ec", r=2., h=1.35, rim=None):
    lathe([(0, 0), (r * .45, 0), (r * .47, .1), (r * .72, .3), (r * .95, h * .72), (r, h), ], mat(outside, .16, coat=.9), seg=128)
    lathe([(r * 1.0, h), (r * 1.012, h + .035), (r * .985, h + .06), (r * .955, h + .03)], mat(rim or outside, .16, coat=.9), seg=128)
    lathe([(0, .22), (r * .5, .24), (r * .8, h * .55), (r * .96, h + .03)], mat(inside, .2, coat=.8), seg=128)


def liquid(color, dark, z, r, rough=.12):
    bm = bmesh.new()
    n, rings = 128, 40
    grid = [[bm.verts.new((r * i / rings * math.cos(TAU * j / n), r * i / rings * math.sin(TAU * j / n),
                           .045 * noise.noise(Vector((r * i / rings * math.cos(TAU * j / n) * 1.8, r * i / rings * math.sin(TAU * j / n) * 1.8, 2))))) for j in range(n)] for i in range(1, rings + 1)]
    c = bm.verts.new((0, 0, 0))
    for j in range(n):
        bm.faces.new((c, grid[0][j], grid[0][(j + 1) % n]))
        for i in range(rings - 1):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][(j + 1) % n], grid[i][(j + 1) % n]))
    me = bpy.data.meshes.new("q")
    bm.to_mesh(me)
    bm.free()
    return put(me, mat(color, max(rough, .3), coat=.35, sss=.1, mix=(dark, (1.5, 1.5, 1.5), .35, .7)), loc=(0, 0, z))


def spots(n, r, gap, used):
    out = []
    for _ in range(n):
        best, room = None, -9
        for _ in range(40):
            a, d = R.uniform(0, TAU), math.sqrt(R.random()) * r
            p = (d * math.cos(a), d * math.sin(a), gap)
            free = min([math.hypot(p[0] - q[0], p[1] - q[1]) - q[2] - gap for q in used] or [9])
            if free > room:
                best, room = p, free
        used.append(best)
        out.append(best)
    return out


def parsley(at, m=None, s=.24):
    m = m or mat("#3a9a35", .5, sss=.2)
    l = leaf(m, .45, frill=.25, bend=.2)
    l.location = (0, 0, -50)
    for x, y, z in at:
        t = R.random() * 6
        for j in range(3):
            clone(l, (x, y, z), (R.uniform(-.3, .3), R.uniform(-.45, 0), t + (j - 1) * .85), s * R.uniform(.8, 1.15))


def coin(m, core, r=.3, t=.15):
    o = lathe([(0, 0), (r * .94, 0), (r, .03), (r, t - .03), (r * .94, t), (0, t)], m, curve=False, seg=40)
    p = lathe([(0, 0), (r * .42, 0), (r * .42, .006), (0, .006)], core, curve=False, seg=40)
    return o, p


def coins(at, z, m=None, r=.3):
    a, b = coin(m or mat("#f7821b", .25, sss=.3, coat=.7), mat("#ffab45", .3, sss=.3, coat=.6), r)
    a.location = b.location = (0, 0, -50)
    for x, y, _ in at:
        e = Euler((R.uniform(-.55, .55), R.uniform(-.55, .55), 0))
        clone(a, (x, y, z), e)
        clone(b, Vector((x, y, z)) + e.to_matrix() @ Vector((0, 0, .148)), e)


def stew(outside="#1d5fb8"):
    bowl(outside, rim="#fbf6ec")
    z = 1.12
    liquid("#6a2a0e", "#4a1a08", z, 1.9)
    used = []
    beefy = [mat("#5a2412", .35, coat=.6, mix=("#7d3a1e", (2, 2, 6), .4, .7), bump=(8, .7)), mat("#6b2f18", .35, coat=.6, bump=(7, .8), mix=("#8f4a2a", (2, 2, 6), .4, .7))]
    pot = mat("#f3cf7c", .35, coat=.4, sss=.35, mix=("#e0ae55", (3, 3, 3), .5, .8))
    for i, (x, y, _) in enumerate(spots(7, 1.35, .42, used)):
        blob((.42, .36, .33), beefy[i % 2], .22, 1.6, seed=i, flat=1.6, loc=(x, y, z + .13), rot=(R.uniform(-.4, .4), R.uniform(-.4, .4), R.random() * 6))
    for i, (x, y, _) in enumerate(spots(5, 1.35, .34, used)):
        blob((.4, .33, .32), pot, .08, seed=i + 9, loc=(x, y, z + .1), rot=(0, 0, R.random() * 6))
    coins(spots(9, 1.55, .24, used), z + .02)
    parsley([(x, y, z + .33) for x, y, _ in spots(11, 1.4, .1, [])])


def soup(outside="#e8442b"):
    bowl(outside, rim="#fbf6ec")
    z = 1.12
    liquid("#f0b63a", "#e09a20", z, 1.9, .06)
    used = []
    ch = mat("#f7e6c8", .5, sss=.35, bump=(5, .7), mix=("#e8c795", (2, 7, 7), .45, .7))
    for i, (x, y, _) in enumerate(spots(8, 1.4, .36, used)):
        blob((.46, .2, .17), ch, .25, 1.8, seed=i, flat=1.3, loc=(x, y, z + .05), rot=(R.uniform(-.3, .3), R.uniform(-.2, .2), R.random() * 6))
    coins(spots(9, 1.5, .28, used), z - .02)
    cel = mat("#a7cf62", .3, sss=.3, coat=.6)
    for x, y, _ in spots(9, 1.55, .2, used):
        t = R.random() * 6
        tube([(x + .22 * math.cos(t + d), y + .22 * math.sin(t + d), z + .04) for d in (0, .8, 1.6, 2.4)], .075, cel, res=6)
    for i, (x, y, _) in enumerate(spots(5, 1.4, .25, used)):
        blob((.24, .22, .2), mat("#f5dc93", .35, sss=.35, coat=.4), .05, seed=i, flat=2, loc=(x, y, z + .04), rot=(.2, .3, R.random() * 6))
    parsley([(x, y, z + .14) for x, y, _ in spots(13, 1.5, .1, [])])


def grains(n, r, top, base, color="#fffaf0", s=1.):
    g = blob((.115 * s, .044 * s, .042 * s), mat(color, .35, sss=.4, coat=.15), .02, sub=2, loc=(0, 0, -50))
    blob((r * .98, r * .98, top), mat(color, .5, sss=.4), .04, sub=5, loc=(0, 0, base))
    for i in range(n):
        d = math.sqrt((i + .5) / n)
        a = i * 2.39996
        p = Vector((math.cos(a) * d * r, math.sin(a) * d * r, base + top * math.sqrt(max(0, 1 - d * d)) + R.uniform(-.01, .06)))
        nrm = Vector((p.x / r ** 2, p.y / r ** 2, (p.z - base) / top ** 2 + .001)).normalized()
        e = nrm.to_track_quat("Z", "Y").to_matrix() @ Euler((R.uniform(-.45, .45), R.uniform(-.45, .45), R.random() * 6)).to_matrix()
        clone(g, p, e.to_euler(), R.uniform(.9, 1.12))


def rice(outside="#4a1c4f"):
    bowl(outside, rim="#fbf6ec")
    grains(4200, 1.78, .95, 1.05)
    parsley([(.05, -.1, 2.03), (.18, .1, 2.02)], s=.32)


def plate(color="#fbf6ec", r=2.5, rim=None):
    lathe([(0, 0), (r * .6, 0), (r * .66, .05), (r * .96, .26), (r, .3), (r * .985, .335), (r * .94, .31), (r * .66, .12), (r * .6, .09), (0, .09)], mat(color, .18, coat=.9), curve=False, seg=128)
    if rim:
        lathe([(r * .955, .318), (r * .99, .345), (r * 1.004, .3)], mat(rim, .18, coat=.9), curve=False, seg=128)


def strands(n, rx, ry, z0, z1, mats, rad=.075, length=.5, at=(0, 0)):
    for i in range(n):
        a, d = R.uniform(0, TAU), math.sqrt(R.random())
        x, y, z = at[0] + math.cos(a) * d * rx, at[1] + math.sin(a) * d * ry, R.uniform(z0, z1)
        t = R.uniform(0, TAU)
        v = Vector((math.cos(t), math.sin(t), R.uniform(-.25, .25))) * length * R.uniform(.6, 1.1)
        w = Vector([R.uniform(-.12, .12) for _ in range(3)])
        c = Vector((x, y, z))
        tube([c - v, c - v * .3 + w, c + v * .3 - w, c + v], [rad * .5, rad, rad * .9, rad * .4], R.choice(mats), res=5)


def pulled():
    plate("#fbf6ec", 2.35, "#1d5fb8")
    meat = [mat(c, .3, coat=.7, sss=.15, bump=(9, .4)) for c in ("#b5521f", "#cf6f30", "#93391a", "#de8a48")]
    cr = crust()
    lathe([(0, 0), (1.2, 0), (1.42, .12), (1.38, .34), (0, .36)], cr, loc=(0, 0, .1), wob=.04)
    strands(190, 1.32, 1.32, .5, .98, meat, .085, .42)
    slaw = [mat(c, .35, coat=.4, sss=.3) for c in ("#eef3cf", "#cfe59a", "#f6f4e4", "#f58a2a", "#9c4f9c", "#eef3cf")]
    strands(130, 1.22, 1.22, 1.0, 1.28, slaw, .045, .38)
    bun_top(cr, (.1, .16, 1.32), (-.13, .07, 0), 1.42)


def dip():
    plate("#fbf6ec", 2.75, "#e8442b")
    meat = [mat(c, .35, coat=.55, sss=.15, bump=(8, .4)) for c in ("#6b2f1c", "#824027", "#56220f")]
    ch = mat("#ffd97a", .25, coat=.6, sss=.5)
    cr, soft = crust(), mat("#f6ddac", .6, sss=.2, bump=(16, .2))
    for y, x in ((.95, -.1), (-.25, .2)):
        q = .08
        blob((1.65, .52, .26), cr, .05, 1, flat=1.4, loc=(x, y, .4), rot=(0, 0, q))
        blob((1.56, .46, .2), soft, .04, 1, flat=1.5, loc=(x, y - .02, .52), rot=(0, 0, q))
        for i in range(44):  # folded thin beef
            u = R.uniform(-1.4, 1.4)
            c = Vector((x + u, y + u * q + R.uniform(-.3, .28), .72 + R.uniform(0, .2)))
            blob((.34, .26, .045), R.choice(meat), .55, 1.5, seed=i + y, sub=4, loc=c, rot=(R.uniform(-.9, .9), R.uniform(-.5, .5), R.random() * 6))
        for i in range(4):  # cheese hanging over the edge
            u = -1.05 + i * .7
            blob((.44, .5, .05), ch, .14, 1.4, seed=i, flat=1.9, loc=(x + u, y + u * q - .13, .98 + .02 * (i % 2)), rot=(.34, 0, .5 * (i % 2) - .2))
            tube([(x + u - .1, y - .52, .86), (x + u - .1, y - .6, .7), (x + u - .1, y - .61, .52)], [.12, .1, .08], ch)
        blob((1.68, .5, .34), cr, .05, 1, flat=1.35, loc=(x, y + .2, 1.18), rot=(-.32, 0, q))
    lathe([(0, 0), (.5, 0), (.62, .2), (.66, .62), (.66, .66), (.6, .66), (.56, .5)], mat("#e8442b", .16, coat=.9), loc=(-1.05, -1.5, .1), scale=(1.12,) * 3)
    o = liquid("#6a2a0e", "#4a1a08", .62, .66, .05)
    o.location = (-1.05, -1.5, .66)
    parsley([(1.2, -1.35, .2), (1.35, -1.25, .22), (1.05, -1.2, .2)], s=.4)


def curry():
    bowl("#1d8a6a", rim="#fbf6ec")
    z = 1.12
    liquid("#e88a1e", "#cf6410", z, 1.9, .2)
    ch = mat("#e9a552", .35, coat=.6, sss=.25, bump=(6, .6), mix=("#c96f22", (2, 2, 2), .4, .7))
    used = [(.95, .5, .75)]
    for i, (x, y, _) in enumerate(spots(8, 1.4, .36, used)):
        blob((.42, .33, .28), ch, .22, 1.6, seed=i, flat=1.5, loc=(x, y, z + .1), rot=(.2, .1, R.random() * 6))
    g = blob((.115, .044, .042), mat("#fffaf0", .35, sss=.4), .02, sub=2, loc=(0, 0, -50))
    blob((.78, .78, .42), mat("#fffaf0", .5, sss=.4), .1, loc=(.95, .5, z))
    for i in range(1100):
        d, a = math.sqrt((i + .5) / 1100), i * 2.39996
        clone(g, (.95 + math.cos(a) * d * .82, .5 + math.sin(a) * d * .82, z + .43 * math.sqrt(max(0, 1 - d * d)) + R.uniform(0, .05)), (R.uniform(-.5, .5), R.uniform(-.5, .5) + d * .9, a), 1)
    tube([(-.9, -.9, z + .06), (-.2, -.5, z + .08), (.5, -.75, z + .06)], [.03, .045, .03], mat("#fff6e2", .3, coat=.6))
    parsley([(x, y, z + .28) for x, y, _ in spots(9, 1.3, .1, [])])


def pasta_bowl():
    bowl("#ffb81c", rim="#fbf6ec")
    m = mat("#f3c65c", .35, coat=.4, sss=.35)
    for i in range(130):
        a, d = R.uniform(0, TAU), math.sqrt(R.random())
        rr = d * 1.55
        z = 1.05 + .85 * (1 - d * d) * R.uniform(.55, 1)
        t = a + 1.57 + R.uniform(-.7, .7)
        c, v = Vector((math.cos(a) * rr, math.sin(a) * rr, z)), Vector((math.cos(t), math.sin(t), R.uniform(-.2, .2))) * .5
        w = Vector((math.cos(a), math.sin(a), 0)) * .16
        tube([c - v - w, c - v * .4 + w * .6, c + v * .4 + w * .6, c + v - w], .07, m, res=5)
    s = mat("#c5281a", .25, coat=.8, sss=.2, bump=(6, .9), mix=("#8f2413", (3, 3, 3), .45, .7))
    blob((1.02, 1.0, .5), s, .35, 2.4, seed=2, loc=(0, 0, 1.75))
    for i in range(26):
        a, d = R.uniform(0, TAU), math.sqrt(R.random()) * 1.05
        blob((.17, .15, .13), s, .35, 2, seed=i, sub=3, loc=(math.cos(a) * d, math.sin(a) * d, 2.2 - d * .42))
    parsley([(0, 0, 2.36), (.12, .1, 2.34)], s=.42)


def roast():
    plate("#fbf6ec", 2.6, "#3f9a3a")
    m = mat("#8a3d18", .35, coat=.5, mix=("#5a220c", (2, 2, 2), .4, .7), bump=(9, .7))
    blob((1.15, .72, .62), m, .14, seed=1, flat=1.3, loc=(-.35, .55, .68), rot=(0, 0, .15))
    pink = mat("#c9716a", .35, sss=.3, coat=.4, mix=("#a04a40", (2, 6, 6), .45, .7))
    for i in range(3):
        blob((.075, .62, .54), m, .1, seed=1, flat=1.3, loc=(.95 + i * .27, .5 - i * .12, .55), rot=(0, .55 + i * .08, .15))
        blob((.07, .57, .49), pink, .1, seed=1, flat=1.3, loc=(.975 + i * .27, .5 - i * .12, .565), rot=(0, .55 + i * .08, .15))
    pot = mat("#eab14e", .35, coat=.4, sss=.25, mix=("#c98228", (3, 3, 3), .4, .7), bump=(8, .4))
    for i, (x, y) in enumerate(((-1.35, -.55), (-.75, -.95), (-1.0, -.35), (-.35, -.6))):
        blob((.4, .33, .3), pot, .15, seed=i, flat=1.3, loc=(x, y, .42), rot=(0, 0, i))
    for i in range(9):
        a = R.uniform(-.3, .3)
        c = Vector((.55 + R.gauss(0, .28), -.95 + R.gauss(0, .16), .24 + .1 * (i % 3)))
        v = Vector((math.cos(a), math.sin(a), 0)) * .5
        tube([c - v, c, c + v], .055, mat("#4faa3a", .35, coat=.5), res=5)
    for i in range(4):
        tube([(1.35 + i * .05, -.75 + i * .2, .3), (1.6, -.7 + i * .2, .3), (1.85, -.6 + i * .19, .28)], [.15, .13, .06], mat("#f7821b", .3, coat=.6, sss=.3))
    parsley([(-.3, .5, 1.3)], s=.4)


def pot():
    c = mat("#ffb81c", .15, coat=.9)
    lathe([(0, 0), (1.65, 0), (1.85, .12), (1.95, .5), (1.95, 1.5), (1.99, 1.56), (1.95, 1.62), (0, 1.62)], c, curve=False, seg=128)
    lathe([(0, 1.6), (2.02, 1.6), (2.02, 1.68), (1.8, 1.86), (1.2, 2.12), (.5, 2.24), (0, 2.26)], c, seg=128)
    lathe([(0, 0), (.16, 0), (.16, .14), (.36, .24), (.38, .36), (.3, .42), (0, .44)], mat("#2b1220", .25, coat=.5), curve=False, loc=(0, 0, 2.23))
    for s in (-1, 1):
        tube([(s * 1.9, -.5, 1.25), (s * 2.35, -.42, 1.28), (s * 2.35, .42, 1.28), (s * 1.9, .5, 1.25)], .13, c)


DISHES = {"stew": stew, "soup": soup, "rice-bowl": rice, "pulled": pulled, "dip": dip, "curry": curry, "pasta-bowl": pasta_bowl, "roast": roast, "pot": pot}


# ---------- the cooker (Philips HD2616 shape) ----------
PANEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "panel.png")  # made by tools/panel.mjs


def lid(turn):
    dark, black = mat("#34363d", .32, metal=.55, coat=.5), mat("#15151a", .3, coat=.6)
    lathe([(1.62, 2.02), (1.64, 2.06), (1.64, 2.3), (1.6, 2.38), (1.42, 2.5), (1.05, 2.7), (.8, 2.78), (0, 2.8)], dark, curve=False, seg=160)
    lathe([(1.643, 2.03), (1.655, 2.05), (1.655, 2.11), (1.643, 2.13)], black, curve=False, seg=160)
    q = Euler((0, 0, turn)).to_matrix()
    blob((1.0, .34, .22), black, 0, sub=5, flat=1.7, loc=q @ Vector((0, 0, 2.93)), rot=(0, 0, turn))
    blob((.46, .43, .24), dark, 0, sub=5, flat=1.8, loc=q @ Vector((0, 0, 2.95)), rot=(0, 0, turn))


def body(panel=True):
    steel, black = mat("#4a4c55", .3, metal=.75, coat=.25, mix=("#3c3e46", (.6, .6, 40), .3, .7)), mat("#15151a", .3, coat=.6)
    lathe([(0, .08), (1.3, .08), (1.42, .14), (1.5, .3), (1.56, 1.0), (1.58, 1.75), (1.58, 1.8)], steel, curve=False, seg=160)
    lathe([(1.58, 1.76), (1.67, 1.78), (1.69, 1.84), (1.69, 1.96), (1.66, 2.02), (0, 2.02)], black, curve=False, seg=160)
    for a in (0, math.pi):
        box((.42, .95, .13), black, .06, loc=(math.cos(a) * 1.8, 0, 1.88))
    for a in (.8, 2.35, 3.9, 5.5):
        lathe([(0, 0), (.16, 0), (.18, .1), (0, .1)], black, curve=False, loc=(math.cos(a) * 1.15, math.sin(a) * 1.15, 0))
    if not panel:
        return
    n, k, w, h, base = 40, 24, 1.5, 1.8, .06
    vs, fs, uv = [], [], []
    for i in range(k + 1):
        z = base + h * i / k
        rr = 1.6 - .07 * max(0, 1 - z / 1.0) ** 1.6 - .06 * max(0, 1 - z / .3)
        for j in range(n + 1):
            t = (j / n - .5) * w / 1.6
            vs.append((rr * math.sin(t), -rr * math.cos(t), z))
            uv.append((j / n, i / k))
    for i in range(k):
        for j in range(n):
            a = i * (n + 1) + j
            fs.append((a, a + 1, a + n + 2, a + n + 1))
    me = bpy.data.meshes.new("panel")
    me.from_pydata(vs, [], fs)
    lay = me.uv_layers.new()
    for l in me.loops:
        lay.data[l.index].uv = uv[l.vertex_index]
    m = mat("#000000", .16, coat=.6)
    nt = m.node_tree
    p = next(x for x in nt.nodes if x.type == "BSDF_PRINCIPLED")
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(PANEL)
    nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
    nt.links.new(t.outputs["Alpha"], p.inputs["Alpha"])
    nt.links.new(t.outputs["Color"], p.inputs["Emission Color"])
    p.inputs["Emission Strength"].default_value = .75
    put(me, m)
    q = Euler((math.pi / 2, 0, 0))
    kx, kz = 0, base + h * (1 - 280 / 460)
    lathe([(0, 0), (.17, 0), (.17, .1), (.155, .13), (0, .13)], mat("#4a4c55", .25, metal=.9), curve=False, loc=(kx, -1.585, kz), rot=q)


def cooker():
    body()
    lid(.5)


def near_lid(turn):
    body(False)
    lid(turn)
    return [(x, y, z) for x in (-1.98, 1.98) for y in (-1.7, 1.7) for z in (1.3, 3.2)]


def near_pin(up):
    lid(1.25)
    steel = mat("#e3e5ea", .2, metal=1)
    c = Vector((-.02, -.98, 2.66))
    lathe([(.24, 0), (.3, .02), (.3, .1), (.24, .1), (.23, .03), (0, .03)], mat("#15151a", .4, coat=.4), curve=False, loc=c)
    z = .36 if up else .1
    lathe([(0, 0), (.13, 0), (.13, z), (.1, z + .03), (0, z + .03)], steel, curve=False, loc=c + Vector((0, 0, .02)))
    return [(x, y, z) for x in (-1.0, 1.0) for y in (-1.75, -.1) for z in (2.35, 3.25)]


COOKER = {
    "cooker": (cooker, 960, 13, 14, 1.0), "lid-shut": (lambda: near_lid(-.12), 960, 17, 0, 1.5), "lid-open": (lambda: near_lid(-.68), 960, 17, 0, 1.5),
    "pin-up": (lambda: near_pin(True), 640, 30, 0, 1.25), "pin-down": (lambda: near_pin(False), 640, 30, 0, 1.25),
}


# ---------- the camera ----------
def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    pr = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            pr.compute_device_type = kind
            pr.get_devices()
            for d in pr.devices:
                d.use = d.type == kind
            s.cycles.device = "GPU"
            break
        except TypeError:
            continue
    s.cycles.samples, s.cycles.use_denoising = 160, True
    s.render.film_transparent = True
    s.view_settings.view_transform = "Khronos PBR Neutral"
    s.render.image_settings.file_format, s.render.image_settings.color_mode = "PNG", "RGBA"
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (.93, .96, 1, 1), .55
    return s


def light(loc, size, power, color=(1, 1, 1), aim=(0, 0, .6)):
    l = bpy.data.lights.new("a", "AREA")
    l.shape, l.size, l.energy, l.color = "DISK", size, power, color
    o = bpy.data.objects.new("a", l)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


def bounds():
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in bpy.context.scene.objects:
        if o.type in ("MESH", "CURVE") and o.location.z > -40 and not o.get("skip") and not o.get("floor"):
            e = o.evaluated_get(dg)
            pts += [e.matrix_world @ Vector(c) for c in e.bound_box]
    return pts


def shoot(name, build, out, px, pitch, turn, big, shape=1.0):
    global R
    R = random.Random(sum(map(ord, name)))
    s = studio()
    pts = build()
    fixed = bool(pts) and isinstance(pts, list)
    pts = [Vector(p) for p in pts] if fixed else bounds()
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    size, mid = max(hi - lo), (lo + hi) / 2
    k = size / 2.2
    light(mid + Vector((-3.2, -2.6, 5.2)) * k, 3.4 * k, 420 * k * k, (1, .97, .92), mid)
    light(mid + Vector((4.2, -2.4, 2.2)) * k, 4 * k, 120 * k * k, (.9, .95, 1), mid)
    light(mid + Vector((1.5, 4.2, 3.4)) * k, 2.4 * k, 260 * k * k, (1, .95, .88), mid)
    f = put(bpy.data.meshes.new("floor"), None)
    f.data.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)])
    f.location.z = lo.z - .002
    f.data.materials.append(mat("#8d8a92", .9))
    f.is_shadow_catcher = True
    f["floor"] = 1
    cam = bpy.data.cameras.new("c")
    cam.lens = 85
    c = bpy.data.objects.new("c", cam)
    s.collection.objects.link(c)
    s.camera = c
    c.rotation_euler = (math.radians(90 - pitch), 0, math.radians(turn))
    s.render.resolution_x, s.render.resolution_y = px, int(px / shape)
    bpy.context.view_layer.update()
    coords = [v for p in pts for v in p]
    loc, _ = c.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), coords)
    fwd = c.rotation_euler.to_matrix() @ Vector((0, 0, -1))
    c.location = Vector(loc) - fwd * (Vector(loc) - mid).length * (0 if fixed else .05 if big else .1)
    s.render.filepath = os.path.join(out, name + ".png")
    bpy.ops.render.render(write_still=True)
    print("DONE", name, flush=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    out, names = args[0], args[1:] or [*DISHES, *FOOD, *COOKER]
    os.makedirs(out, exist_ok=True)
    for n in names:
        if n in COOKER:
            build, px, pitch, turn, shape = COOKER[n]
            shoot(n, build, out, px, pitch, turn, True, shape)
        elif n in DISHES:
            shoot(n, DISHES[n], out, 960, 38, 0, True)
        else:
            shoot(n, FOOD[n], out, 288, 24, 18, False)
