"""Run by tools/broke-by-midnight/light.mjs inside Blender. Y is up, as in the game."""
import json, os, sys
import bpy, numpy as np
from mathutils import Matrix, Vector

at = sys.argv[sys.argv.index('--') + 1]
draft = bool(os.environ.get('DRAFT'))
plan = json.load(open(at + '/plan.json'))
raw = np.fromfile(at + '/room.bin', np.float32)
n = int(raw[0]); verts = raw[1:1 + n].reshape(-1, 3); paint = raw[1 + n:].reshape(-1, 4)

scene = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene.render.engine = 'CYCLES'
# Cycles on the CPU also works on a machine without an OptiX card.
prefs = bpy.context.preferences.addons['cycles'].preferences
if 'OPTIX' in [item[0] for item in prefs.get_device_types(bpy.context)]:
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for d in prefs.devices: d.use = d.type == 'OPTIX'
    if any(d.use for d in prefs.devices): scene.cycles.device = 'GPU'
scene.world = bpy.data.worlds.new('dark')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0
cy = scene.cycles
cy.max_bounces = cy.diffuse_bounces = 5
cy.use_adaptive_sampling = False
cy.sample_clamp_indirect = 6
cy.blur_glossy = 1

def mesh_of(name, v, faces):
    m = bpy.data.meshes.new(name)
    count = len(v)
    m.vertices.add(count); m.vertices.foreach_set('co', np.ascontiguousarray(v, np.float32).ravel())
    m.loops.add(count); m.loops.foreach_set('vertex_index', np.arange(count, dtype=np.int32))
    k = count // faces
    m.polygons.add(faces); m.polygons.foreach_set('loop_start', np.arange(0, count, k, dtype=np.int32))
    m.update()
    o = bpy.data.objects.new(name, m); scene.collection.objects.link(o)
    return o

# The room, in the colours it has, shining where it shines.
room = mesh_of('room', verts, len(verts) // 3)
color = np.ones((len(paint), 4), np.float32); color[:, :3] = np.clip(paint[:, :3], 0, 8)
shines = paint[:, 3] > 0.5
glow = color.copy(); glow[~shines, :3] = 0
color[:, :3] = np.minimum(color[:, :3], 0.8); color[shines, :3] = 0.2
for name, c in (('paint', color), ('glow', glow)):
    a = room.data.attributes.new(name, 'FLOAT_COLOR', 'FACE'); a.data.foreach_set('color', c.ravel())
mat = bpy.data.materials.new('room'); mat.use_nodes = True
nt = mat.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); both = nt.nodes.new('ShaderNodeAddShader')
dif = nt.nodes.new('ShaderNodeBsdfDiffuse'); emi = nt.nodes.new('ShaderNodeEmission'); emi.inputs[1].default_value = 3
for name, to in (('paint', dif), ('glow', emi)):
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name; nt.links.new(a.outputs['Color'], to.inputs[0])
nt.links.new(dif.outputs[0], both.inputs[0]); nt.links.new(emi.outputs[0], both.inputs[1]); nt.links.new(both.outputs[0], out.inputs[0])
room.data.materials.append(mat)

lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
for l in plan['lamps']:
    w, d = l['size']
    if l.get('to'):
        q = bpy.data.lights.new('lamp', 'AREA'); q.shape = 'RECTANGLE'; q.size = w; q.size_y = d; q.spread = np.radians(l['wide'])
    else:
        q = bpy.data.lights.new('lamp', 'POINT'); q.shadow_soft_size = w / 2
    h = l['color']; q.color = [lin((h >> s & 255) / 255) for s in (16, 8, 0)]; q.energy = l['power']
    o = bpy.data.objects.new('lamp', q); scene.collection.objects.link(o)
    p = Vector(l['at']); o.location = p
    if l.get('to'):
        back = (p - Vector(l['to'])).normalized()
        # The long side of a lamp runs along x.
        side = Vector((1, 0, 0)); side = (side - back * side.dot(back)).normalized() if abs(back.x) < 0.9 else Vector((0, 0, 1)) - back * back.z
        side.normalize(); up = back.cross(side)
        if l.get('to') and abs(back.x) >= 0.9: q.size, q.size_y = d, w
        o.matrix_world = Matrix((( side.x, up.x, back.x, p.x), (side.y, up.y, back.y, p.y), (side.z, up.z, back.z, p.z), (0, 0, 0, 1)))

def bake(o, w, h, samples):
    """The light that arrives on `o`, which nothing else in the room can see."""
    for k in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'): setattr(o, 'visible_' + k, False)
    im = bpy.data.images.new(o.name, w, h, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.new(o.name); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t
    o.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    cy.samples = samples
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0, use_clear=True)
    px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px)
    o.hide_render = True
    return px.reshape(h, w, 4)[:, :, :3]

def uv(o, c):
    layer = o.data.uv_layers.new(name='uv'); layer.data.foreach_set('uv', np.ascontiguousarray(c, np.float32).ravel())

def soften(a, r):
    """A small blur, against grain."""
    k = np.exp(-np.arange(-3, 4) ** 2 / (2 * r * r)); k /= k.sum()
    for axis in (0, 1):
        pad = [(3, 3) if i == axis else (0, 0) for i in range(3)]
        b = np.pad(a, pad, mode='edge'); a = sum(k[i] * np.take(b, range(i, i + a.shape[axis]), axis) for i in range(7))
    return a

def save(name, a, bend, deep):
    """Rows from the top; square roots, so dark light keeps its steps."""
    # Under a lamp the light bends over instead of burning out.
    lum = a @ np.array([0.3, 0.55, 0.15], np.float32); lum = lum / (1 + lum / bend)
    # And the dark between the lamps goes a little darker, so the pools stand out.
    a = a / (1 + a @ np.array([0.3, 0.55, 0.15], np.float32) / bend)[..., None] * (1 - deep + 2 * deep * np.clip(lum / (0.62 * bend), 0, 1))[..., None]
    a = np.sqrt(np.clip(a / plan['most'], 0, 1)); h, w, _ = a.shape
    im = bpy.data.images.new(name + '8', w, h, alpha=False); im.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32); px[:, :, :3] = a[::-1]
    im.pixels.foreach_set(px.ravel()); im.file_format = 'PNG'; im.filepath_raw = f'{at}/{name}.png'; im.save()

g = plan['grid']; W, H, D = g['nx'], g['ny'], g['nz']
# The floor, just above the rugs. v = 0 is at the back wall, the first row of the picture.
# Take the actual triangles, including the step down into the pit and the raised salon.
surface = np.array(plan['carpet'], np.float32)
floor = mesh_of('floor', surface, len(surface) // 3)
uv(floor, [[(x - g['x']) / g['w'], 1 - (z - g['z']) / g['d']] for x, y, z in surface])
FW, FD = round(g['w'] * 32), round(g['d'] * 32)
light = bake(floor, FW, FD, 96 if draft else 512)[::-1]
save('floor', soften(light, 0.8), 1.15, 0.78)

# The air: at every point a tiny square facing each of six ways. Pictures of W by D, heights across and ways down.
ways = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], np.float32)
AW, AD = W * H, D * 6
way, iz, iy, ix = (a.ravel() for a in np.meshgrid(np.arange(6), np.arange(D), np.arange(H), np.arange(W), indexing='ij'))
mid = np.stack([g['x'] + (ix + 0.5) / W * g['w'], g['y'] + (iy + 0.5) / H * g['h'], g['z'] + (iz + 0.5) / D * g['d']], 1)
nrm = ways[way]; a = np.roll(nrm, 1, axis=1); b = np.cross(nrm, a); r = 0.04
quads = np.stack([mid - a * r - b * r, mid + a * r - b * r, mid + a * r + b * r, mid - a * r + b * r], 1).reshape(-1, 3)
air = mesh_of('air', quads, len(mid))
px, py = iy * W + ix, way * D + iz
corners = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], np.float32)
uv(air, ((np.stack([px, AD - 1 - py], 1)[:, None] + corners[None]) / [AW, AD]).reshape(-1, 2))
light = bake(air, AW, AD, 96 if draft else 320)[::-1]
cube = light.reshape(6, D, H, W, 3)
# Points inside furniture know nothing: they take what is around them.
lum = cube.mean(-1); known = (lum.max(0) > 0.004) & ((lum > 1e-4).sum(0) >= 4)
print('unknown', int((~known).sum()), 'of', known.size, 'mean', cube[:, known].mean((0, 1)), 'most', np.percentile(cube, 99.9))
fill = np.where(known[None, ..., None], cube, 0); k = known.astype(np.float32)
for _ in range(6):
    if k.all(): break
    s, c = np.zeros_like(fill), np.zeros_like(k)
    for axis in range(3):
        for step in (1, -1):
            q = np.roll(k, step, axis); s += np.roll(fill * k[None, ..., None], step, axis + 1); c += q
    new = (k == 0) & (c > 0)
    fill[:, new] = s[:, new] / c[new][None, :, None]; k[new] = 1
save('air', fill.reshape(AD, AW, 3), 0.44, 0.34)
