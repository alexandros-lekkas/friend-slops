"""The plaza's stationery: felt sewn like Slop, hung on the treehouse's rope. Felt is what one presses, rope holds.
  blender -b --factory-startup -P tools/blender/felt.py -- <out folder> <nunito.ttf> [samples]
One picture (atlas.png) and where each piece lies in it (atlas.json). tools/board/felt.py cuts and packs them.
Everything is measured in pixels of the page. The pictures are three times as large."""
import json
import math
import os
import random
import sys

import bpy
from mathutils import Vector, noise

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT, FONT = ARGS[0], ARGS[1]
SAMPLES = int(ARGS[2]) if len(ARGS) > 2 else 64
W, H, SCALE, U = 1000, 860, 3, .01
EDGE = 14  # room for the shadow round each piece
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'
P = bpy.context.preferences.addons['cycles'].preferences
P.compute_device_type = 'OPTIX'
P.get_devices()
for d in P.devices:
    d.use = d.type == 'OPTIX'
S.cycles.device, S.cycles.samples, S.cycles.use_denoising = 'GPU', SAMPLES, True
S.render.film_transparent = True
S.view_settings.view_transform = 'Standard'
S.render.image_settings.color_mode = 'RGBA'
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = W, H, SCALE * 100
S.render.filepath = os.path.join(OUT, 'atlas.png')
world = bpy.data.worlds.new('w')
S.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.74, .82, 1, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = .72
sun = bpy.data.lights.new('sun', 'SUN')
sun.energy, sun.angle, sun.color = 2.7, .2, (1, .93, .8)
lamp = bpy.data.objects.new('sun', sun)
lamp.rotation_euler = (math.radians(-30), math.radians(-22), 0)
S.collection.objects.link(lamp)
cam = bpy.data.cameras.new('c')
cam.type, cam.ortho_scale = 'ORTHO', W * U
eye = bpy.data.objects.new('c', cam)
eye.location = (W * U / 2, -H * U / 2, 20)
S.collection.objects.link(eye)
S.camera = eye
bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -.05))
bpy.context.object.is_shadow_catcher = True


# --- Stuff ---------------------------------------------------------------------------------------------------

def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


made = {}


def material(key, build):
    if key not in made:
        m = bpy.data.materials.new(str(key))
        m.use_nodes = True
        build(m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes['Principled BSDF'])
        made[key] = m
    return made[key]


def grain(n, l, b, tex, dark, light, low, high, strength, depth):
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = low, high
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = dark, light
    bump = n.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = strength, depth
    l.new(tex, ramp.inputs[0])
    l.new(ramp.outputs[0], b.inputs['Base Color'])
    l.new(tex, bump.inputs['Height'])
    l.new(bump.outputs[0], b.inputs['Normal'])


def felt(col):
    def build(n, l, b):
        c = rgb(col)
        at = n.new('ShaderNodeTexCoord')
        a = n.new('ShaderNodeTexNoise')
        for k, v in {'Scale': 34, 'Detail': 8, 'Roughness': .78, 'Distortion': 2.2}.items():
            a.inputs[k].default_value = v
        l.new(at.outputs['Object'], a.inputs['Vector'])
        grain(n, l, b, a.outputs[0], mix(c, (0, 0, 0, 1), .26), mix(c, (1, 1, 1, 1), .05), .32, .66, .55, .025)
        b.inputs['Roughness'].default_value = 1
        b.inputs['Specular IOR Level'].default_value = .1
        b.inputs['Sheen Weight'].default_value = .14
        b.inputs['Sheen Tint'].default_value = mix(c, (1, 1, 1, 1), .5)
    return material(('felt', col), build)


def thread(col, scale=30, turn=.2):
    def build(n, l, b):
        c = rgb(col)
        at, turned, w = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexWave')
        turned.inputs['Rotation'].default_value = (0, 0, turn)
        w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value = scale, .7
        l.new(at.outputs['Object'], turned.inputs[0])
        l.new(turned.outputs[0], w.inputs[0])
        grain(n, l, b, w.outputs[1], mix(c, (0, 0, 0, 1), .36), mix(c, (1, 1, 1, 1), .12), 0, 1, .5, .02)
        b.inputs['Roughness'].default_value = .7
    return material(('thread', col, scale, turn), build)


def wood(light, dark):
    def build(n, l, b):
        at, far, w = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'), n.new('ShaderNodeTexNoise')
        far.inputs['Scale'].default_value = (30, 1.6, 1)
        w.inputs['Scale'].default_value = 2.4
        l.new(at.outputs['Object'], far.inputs[0])
        l.new(far.outputs[0], w.inputs[0])
        grain(n, l, b, w.outputs[0], rgb(dark), rgb(light), .3, .62, .4, .02)
        b.inputs['Roughness'].default_value = .6
    return material(('wood', light), build)


def metal(col, rough):
    def build(n, l, b):
        b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rgb(col), rough, 1
    return material(('metal', col), build)


# --- Shapes --------------------------------------------------------------------------------------------------

def put(name, data, mat, x=0, y=0, z=0, turn=0):
    o = bpy.data.objects.new(name, data)
    o.location, o.rotation_euler = (x * U, -y * U, z * U), (0, 0, math.radians(-turn))
    S.collection.objects.link(o)
    data.materials.append(mat)
    return o


def shaky(p, much, seed):
    v = noise.noise_vector(Vector((p[0] * .022, p[1] * .022, seed * 3.1)))
    return p[0] + v.x * much, p[1] + v.y * much


def ring(w, h, r, inset, count, much=0, seed=0):
    """A rounded rectangle at even steps of its outer edge, from the top left, clockwise."""
    r = min(r, w / 2, h / 2)
    a, b, q = w / 2 - r, h / 2 - r, math.pi * r / 2
    sides = [(2 * a, 't'), (q, 90), (2 * b, 'r'), (q, 0), (2 * a, 'b'), (q, -90), (2 * b, 'l'), (q, 180)]
    round_, points = sum(s for s, _ in sides), []
    centre = {90: (a, b), 0: (a, -b), -90: (-a, -b), 180: (-a, b)}
    for i in range(count):
        s = i / count * round_
        for long, kind in sides[:-1]:
            if s < long:
                break
            s -= long
        else:
            long, kind = sides[-1]
        if kind == 't':
            p = -a + s, h / 2 - inset
        elif kind == 'b':
            p = a - s, -h / 2 + inset
        elif kind == 'r':
            p = w / 2 - inset, b - s
        elif kind == 'l':
            p = -w / 2 + inset, -b + s
        else:
            g = math.radians(kind - 90 * s / long)
            p = centre[kind][0] + (r - inset) * math.cos(g), centre[kind][1] + (r - inset) * math.sin(g)
        points.append(shaky(p, much, seed) if much else p)
    return points


def cushion(x, y, z, w, h, r, mat, high, soft, much=0, seed=0, turn=0, groove=None, thick=4):
    """Flat below, puffed above. `groove`: how far in, and how deep, the thread pulls it down."""
    r = max(1, min(r, w / 2, h / 2))
    deep = min(min(w, h) * .4, r * .95)
    soft, count, steps = min(soft, deep), max(96, int((w + h) * 1.1)), 18
    ds = [deep * (i / steps) ** 1.35 for i in range(steps + 1)]

    def up(d):
        e = min(d / soft, 1)
        v = high * (1 - (1 - e) ** 2.2) ** (1 / 2.2)
        return v - (groove[1] * math.exp(-((d - groove[0]) / 2) ** 2) if groove else 0)
    v = [(p[0] * U, p[1] * U, -thick * U) for p in ring(w, h, r, 0, count, much, seed)]
    for d in ds:
        v += [(p[0] * U, p[1] * U, up(d) * U) for p in ring(w, h, r, d, count, much, seed)]
    f = [(k * count + j, (k + 1) * count + j, (k + 1) * count + i, k * count + i) for k in range(len(ds)) for i in range(count) for j in [(i + 1) % count]]
    f.append(tuple(reversed(range(len(ds) * count, (len(ds) + 1) * count))))
    me = bpy.data.meshes.new('cushion')
    me.from_pydata(v, [], f)
    for p in me.polygons:
        p.use_smooth = True
    me.polygons[-1].use_smooth = False
    return put('cushion', me, mat, x, y, z, turn)


def tubes(lines, thick, mat, x=0, y=0, z=0, turn=0, closed=False):
    c = bpy.data.curves.new('tube', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', thick * U, 3, True
    for line in lines:
        s = c.splines.new('POLY')
        s.points.add(len(line) - 1)
        for q, p in zip(s.points, line):
            q.co = p[0] * U, p[1] * U, p[2] * U, 1
        s.use_smooth, s.use_cyclic_u = True, closed
    return put('tube', c, mat, x, y, z, turn)


def flat(outline, thick, soft, mat, x, y, z, turn=0):
    """Cut from a sheet along closed lines, holes included."""
    c = bpy.data.curves.new('flat', 'CURVE')
    c.dimensions, c.fill_mode, c.extrude, c.bevel_depth, c.bevel_resolution = '2D', 'BOTH', thick * U, soft * U, 3
    for line in outline:
        s = c.splines.new('POLY')
        s.points.add(len(line) - 1)
        s.use_cyclic_u = True
        for q, p in zip(s.points, line):
            q.co = p[0] * U, p[1] * U, 0, 1
    return put('flat', c, mat, x, y, z, turn)


def running(x, y, z, w, h, r, inset, mat, top, much=0, seed=0, turn=0, step=11, long=.56, thick=1.15):
    """Stitch, gap, stitch. On the straight parts they are at even steps, so an edge can be repeated."""
    n = 1200
    a = ring(w, h, r, inset, n, much, seed)
    around = sum(math.dist(a[i], a[i - 1]) for i in range(n))
    count, lines = round(around / step), []
    for i in range(count):
        s = i * n / count
        lines.append([(*a[int(s + n / count * long * t / 5) % n], top + 1.2 * math.sin(math.pi * t / 5) - .5) for t in range(6)])
    tubes(lines, thick, mat, x, y, z, turn)


def blanket(x, y, z, w, h, r, long, mat, top, much=0, seed=0, turn=0, step=10.5, thick=1.25):
    """Over the edge and back, all the way round, the same number on each straight side."""
    r = min(r, w / 2, h / 2)
    n = 4000
    inner, outer = ring(w, h, r, long, n, much, seed), ring(w, h, r, -.8, n, much, seed)
    side, tall, arc = w - 2 * r, h - 2 * r, math.pi * r / 2
    at, s = [], 0
    for part in (side, arc, tall, arc) * 2:
        k = max(1, round(part / step)) if part > step / 2 else 0
        at += [s + (i + .5) * part / k for i in range(k)]
        s += part
    lines = []
    for q in at:
        i = int(q / s * n) % n
        mid = [(outer[i][k] + inner[i][k]) / 2 for k in (0, 1)]
        lines.append([(*outer[i], -1), (*mid, top * .86 + 1.2), (*inner[i], top - .5)])
    tubes(lines, thick, mat, x, y, z, turn)
    tubes([[(p[0], p[1], 0) for p in outer[::10]]], thick * .9, mat, x, y, z, turn, True)


def rope(line, thick, mat, z=0):
    """Three strands along a line."""
    pts, strands, far = [Vector((p[0], -p[1], z)) for p in line], [], [0]
    for a, b in zip(pts, pts[1:]):
        far.append(far[-1] + (b - a).length)
    count = max(8, int(far[-1] / 1.4))
    for s in range(3):
        one = []
        for i in range(count + 1):
            d = far[-1] * i / count
            k = min(len(pts) - 2, next((j for j in range(len(far) - 1) if far[j + 1] >= d), len(pts) - 2))
            way = (pts[k + 1] - pts[k]).normalized()
            p = pts[k].lerp(pts[k + 1], (d - far[k]) / max(1e-6, far[k + 1] - far[k]))
            g = d / (thick * 1.5) + s * 2.094
            one.append((p + Vector((-way.y, way.x, 0)) * math.cos(g) * thick * .58 + Vector((0, 0, 1)) * math.sin(g) * thick * .58)[:])
        strands.append(one)
    tubes(strands, thick * .62, mat)


def acorn(x, y, z, size, turn):
    def lathe(profile, mat):
        v = [(r * size * math.cos(a) * U, h * size * U, r * size * math.sin(a) * U) for r, h in profile for a in (2 * math.pi * i / 32 for i in range(32))]
        f = [(k * 32 + i, k * 32 + j, (k + 1) * 32 + j, (k + 1) * 32 + i) for k in range(len(profile) - 1) for i in range(32) for j in [(i + 1) % 32]]
        me = bpy.data.meshes.new('acorn')
        me.from_pydata(v, [], f)
        for p in me.polygons:
            p.use_smooth = True
        put('acorn', me, mat, x, y, z, turn)
    lathe([(0, -1.15), (.08, -1.05), (.3, -.85), (.52, -.5), (.6, -.1), (.56, .2)], metal('#e8b24a', .24))
    lathe([(.6, .12), (.74, .16), (.74, .34), (.55, .58), (.2, .72), (.1, .74), (.1, 1.0), (0, 1.02)], metal('#8a5a22', .42))


def leaf(x, y, z, size, turn, col):
    line = []
    for i in range(90):
        t = i / 90 * 2 * math.pi
        v = (1 - math.cos(t)) / 2
        wide = .30 * math.sin(math.pi * min(1, v * .96 + .02)) ** .7 * (1 + .34 * math.sin(v * 21))
        line.append(((1 if t < math.pi else -1) * wide * size, (v - .5) * size * 1.15))
    flat([line], 1.2, 1.1, felt(col), x, y, z, turn)
    tubes([[(0, -size * .66, 2.4), (0, 0, 3), (0, size * .42, 2.4)]], .9, thread('#d9dd9a'), x, y, z, turn)


# --- Pieces --------------------------------------------------------------------------------------------------

CREAM, YELLOW, RED, GREEN, BLUE = '#fbf0d8', '#ffc62f', '#dc463e', '#64963a', '#3d93c9'
SEAM = {CREAM: '#c59a6a', YELLOW: '#fff6d6', RED: '#ffdccb', GREEN: '#eef3c6', BLUE: '#e6f5fd'}
HEMP = thread('#cfa468', 30, .9)
places = {}


def place(name, x, y, w, h, edge=EDGE):
    """Names what lies round (x, y) and gives its middle back."""
    places[name] = [x, y, w, h, edge]
    return x + w / 2, y + h / 2


def pressed(name, x, y, w, h, col, seed):
    """A cushion to press. Its seam runs close to the edge and leaves the sign alone."""
    cx, cy = place(name, x, y, w, h)
    cushion(cx, cy, 5, w, h, h / 2, felt(col), 9, min(h / 2, 15), 1.5, seed, groove=(4.8, 1.8))
    running(cx, cy, 5, w, h, h / 2, 4.8, thread(SEAM[col]), 5.8, 1.5, seed, step=9.6)


names = {'cream': CREAM, 'yellow': YELLOW, 'red': RED, 'green': GREEN, 'blue': BLUE}
for i, (name, col) in enumerate(names.items()):
    pressed('round-' + name, 16 + i * 92, 16, 58, 58, col, i + 3)
pressed('short-yellow', 490, 18, 142, 50, YELLOW, 21)
pressed('short-cream', 668, 18, 142, 50, CREAM, 22)
pressed('short-red', 846, 18, 142, 50, RED, 23)
pressed('long-yellow', 16, 108, 330, 68, YELLOW, 24)
pressed('long-cream', 382, 112, 312, 54, CREAM, 25)

# A name sewn on, as on a scout's shirt.
x, y = place('patch', 730, 112, 240, 52)
cushion(x, y, 0, 240, 52, 24, felt(CREAM), 4, 5, 1.6, 6, thick=3)
blanket(x, y, 0, 240, 52, 24, 7.5, thread('#d8463d'), 4.6, 1.6, 6)

# The sheet everything else lies on. Its edges and its middle repeat, so nothing here is shaky.
x, y = place('sheet', 16, 208, 182, 182)
cushion(x, y, 0, 182, 182, 28, felt(CREAM), 5, 7, thick=3)
blanket(x, y, 0, 182, 182, 28, 9, thread('#64963a'), 5.4, thick=1.45)

for i, col in enumerate((RED, YELLOW, GREEN, CREAM, BLUE)):
    w, h = 60, 78
    x, y = place(f'flag-{i}', 240 + i * 92, 208, w, h)
    corners = [(-w / 2, h / 2), (w / 2, h / 2), (w * .47, -h * .13), (0, -h / 2), (-w * .47, -h * .13)]
    line = [shaky((a + (c - a) * t / 24, b + (d - b) * t / 24), 1.6, 40 + i) for (a, b), (c, d) in zip(corners, corners[1:] + corners[:1]) for t in range(24)]
    flat([line], 1.5, 1.5, felt(col), x, y, 5)
    seam = [(p[0] * .85, (p[1] - 6) * .86 + 5) for p in line]
    tubes([[(*seam[(k + j) % 120], 3 + (.9 if 0 < j < 3 else 0)) for j in range(4)] for k in range(0, 120, 6)], 1.25, thread(SEAM[col]), x, y, 5)

place('peg', 712, 208, 16, 34, 8)
for side in (-1, 1):
    cushion(720 + side * 3.6, 225, 12, 6.4, 33, 2.6, wood('#f3d6a2', '#c79358'), 5, 2.4, .4, side, side * .8, thick=8)
tubes([[(-5.6, 2, 0), (-2, 2, 6), (2, 2, 6), (5.6, 2, 0)]], 1.2, metal('#b9b4a8', .35), 720, 225, 13)

# The way round the code hangs from: from off the page to an acorn.
place('rope', 16, 440, 420, 46, 10)
rope([(4 + 428 * i / 60, 448 + 22 * 4 * (i / 60) * (1 - i / 60) * .72 + 5 * i / 60) for i in range(61)], 3.2, HEMP, 2)
tubes([[(-4, 5, 0), (3, 6, 3), (5, 0, 4), (2, -6, 3), (-4, -5, 0)]], 2.4, HEMP, 428, 453, 3)
acorn(429, 470, 9, 9.5, 8)

# What the settings hang from.
x, y = place('sprig', 780, 208, 66, 48, 10)
rope([(813, 196), (813, 250)], 3, HEMP, 0)
leaf(797, 226, 7, 34, -58, '#7fa844')
leaf(828, 225, 8, 31, 57, '#a5b84a')
acorn(811, 228, 16, 9.5, 8)

# The name of the place: two words of stuffed felt on a green cloth.
font = bpy.data.fonts.load(FONT)
x, y = place('logo', 480, 330, 470, 300)


def word(text, px, py, size, col, turn, seed):
    c = bpy.data.curves.new('word', 'FONT')
    c.body, c.font, c.size, c.align_x, c.space_character = text, font, size * U, 'CENTER', .93
    c.resolution_u = 14
    o = bpy.data.objects.new('word', c)
    S.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    return me


outline = os.path.join(OUT, 'logo.json')
if os.path.exists(outline):
    shapes = json.load(open(outline))
    flat(shapes['cloth'], 2, 2.2, felt('#3f6f45'), x, y, 1)
    tubes([[(*p, 4.4) for p in q] for q in shapes['seam']], 1.35, thread('#e9efc0'), x, y, 1)
    for i, part in enumerate(shapes['letters']):
        flat(part['cut'], 3, 3.4, felt(part['col']), x, y, 9)
        tubes([[(*p, 6.6) for p in q] for q in part['seam']], 1.05, thread('#c59a6a' if part['col'] == CREAM else '#fff3c4'), x, y, 9)

json.dump({'scale': SCALE, 'places': places}, open(os.path.join(OUT, 'atlas.json'), 'w'))
bpy.ops.render.render(write_still=True)
