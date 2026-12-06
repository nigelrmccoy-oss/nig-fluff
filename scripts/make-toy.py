# Nig-Fluff toy model (original design). Run: blender --background --python scripts/make-toy.py
# Output: public/models/fluff.glb. Z-up in Blender; the exporter converts to Y-up (front = -Y here, +Z in glTF).
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

here = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(here, '..', 'public', 'models', 'fluff.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, rough=0.8, emit=0.0, double=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    if emit:
        b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emit
    m.use_backface_culling = not double
    return m

M = {
 'fur': mat('fur', (1.0, 0.55, 0.78)), 'belly': mat('belly', (1, 0.94, 0.97)), 'mask': mat('mask', (1, 0.9, 0.95)),
 'inner': mat('ear_inner', (1, 0.7, 0.8)), 'beak': mat('beak', (1, 0.7, 0.25), 0.4), 'eyewhite': mat('eyewhite', (1, 1, 1), 0.08),
 'pupil': mat('pupil', (0.08, 0.05, 0.15), 0.05), 'glint': mat('glint', (1, 1, 1), 0.0, 3.0), 'lid': mat('lid', (1.0, 0.5, 0.75), 0.9, 0, True),
 'feet': mat('feet', (1, 0.7, 0.25), 0.6), 'tongue': mat('tongue', (1, 0.3, 0.45), 0.35), 'sensor': mat('sensor', (0.1, 0.1, 0.12), 0.2),
 'switch': mat('switch', (0.95, 0.85, 0.3), 0.4),
}

def finish(o, name, material, loc=None, origin=None, smooth=True):
    o.name = name; o.data.name = name
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if smooth: bpy.ops.object.shade_smooth()
    o.data.materials.append(material)
    if origin is not None:
        off = Vector(origin) - o.location
        o.data.transform(Matrix.Translation(-off)); o.location = Vector(origin)
    o.select_set(False)
    return o

def sphere(name, material, loc, scale, r=1.0, seg=24, rings=14):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=rings, location=loc)
    o = bpy.context.object; o.scale = scale
    return finish(o, name, material)

def cone(name, material, loc, r1, r2, depth, scale=(1, 1, 1), rot=(0, 0, 0), origin=None, verts=14):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc)
    o = bpy.context.object; o.scale = scale; o.rotation_euler = rot
    return finish(o, name, material, origin=origin)

def cyl(name, material, loc, r, depth, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=r, depth=depth, location=loc)
    o = bpy.context.object; o.rotation_euler = rot
    return finish(o, name, material)

def parent(child, par):
    bpy.context.view_layer.update()
    child.parent = par; child.matrix_parent_inverse = par.matrix_world.inverted()

# Body: round fuzzy ball, centre z=1.1, feet at z=0
body = sphere('Body', M['fur'], (0, 0, 1.1), (1, 0.9, 1.05), seg=32, rings=20)
sk = body.shape_key_add(name='Basis')
sq = body.shape_key_add(name='Squash')
for i, v in enumerate(body.data.vertices):
    sq.data[i].co = Vector((v.co.x * 1.1, v.co.y * 1.08, v.co.z * 0.86))  # local coords
belly = sphere('Tummy', M['belly'], (0, -0.74, 0.85), (0.55, 0.26, 0.62))
sphere('Mask', M['mask'], (0, -0.74, 1.5), (0.74, 0.16, 0.5))
sphere('Tail', M['fur'], (0, 0.95, 0.4), (0.38, 0.32, 0.34))

# Ears: tall, pointy, tilt outward; pivot at ear base
for s, side in ((-1, 'L'), (1, 'R')):
    ear = cone('Ear' + side, M['fur'], (s * 0.5, 0.0, 2.45), 0.3, 0.015, 0.95, scale=(1, 0.7, 1), origin=(s * 0.5, 0.0, 2.0))
    ear.rotation_euler = (0, s * 0.28, 0)
    inner = cone('EarInner' + side, M['inner'], (s * 0.5, -0.14, 2.34), 0.17, 0.01, 0.62, scale=(1, 0.4, 1))
    # hang the inner part under the ear so it moves with it
    inner.data.transform(Matrix.Translation(Vector((0, 0, 0))))
    parent(inner, ear)

# Eyes: big, glossy, with specular catchlight; lids are front hemispheres that swing back to open
for s, side in ((-1, 'L'), (1, 'R')):
    c = (s * 0.34, -0.74, 1.66)
    sphere('Eyeball' + side, M['eyewhite'], c, (1, 1, 1), r=0.26)
    sphere('Pupil' + side, M['pupil'], (c[0], c[1] - 0.19, c[2] - 0.02), (1, 0.6, 1), r=0.15)
    sphere('Glint' + side, M['glint'], (c[0] + 0.06, c[1] - 0.285, c[2] + 0.07), (1, 1, 1), r=0.045, seg=10, rings=6)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.275, segments=20, ring_count=12, location=c)
    lid = bpy.context.object
    bm = bmesh.new(); bm.from_mesh(lid.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > 0.0001], context='VERTS')
    bm.to_mesh(lid.data); bm.free()
    finish(lid, 'Lid' + side, M['lid'])

# Beak (upper fixed, lower hinged) and tongue (the feed button)
cone('BeakTop', M['beak'], (0, -0.98, 1.4), 0.17, 0.0, 0.3, scale=(1, 1, 0.6), rot=(math.radians(90), 0, 0), verts=12)
low = cone('BeakBottom', M['beak'], (0, -0.95, 1.26), 0.13, 0.0, 0.24, scale=(1, 1, 0.55), rot=(math.radians(90), 0, 0), origin=(0, -0.86, 1.32), verts=12)
tongue = sphere('Tongue', M['tongue'], (0, -0.98, 1.2), (1, 0.8, 0.6), r=0.1, seg=14, rings=8)
parent(tongue, low)

# Forehead light sensor, back switch, arms, feet
sphere('LightSensor', M['sensor'], (0, -0.52, 2.0), (1, 1, 0.6), r=0.07, seg=12, rings=8)
cyl('BackSwitch', M['switch'], (0, 0.93, 0.95), 0.1, 0.12, rot=(math.radians(90), 0, 0))
for s, side in ((-1, 'L'), (1, 'R')):
    sphere('Arm' + side, M['fur'], (s * 0.98, -0.1, 1.0), (0.2, 0.3, 0.42)).rotation_euler = (0, s * -0.3, 0)
    foot = sphere('Foot' + side, M['feet'], (s * 0.4, -0.5, 0.1), (0.3, 0.45, 0.12), seg=16, rings=8)
    for t in (-1, 0, 1):
        toe = sphere('Toe%s%d' % (side, t), M['feet'], (s * 0.4 + t * 0.14, -0.9, 0.09), (0.09, 0.12, 0.08), seg=8, rings=6)
        parent(toe, foot)

# Deluxe head crest (shown only for that edition)
crest = sphere('Crest', M['fur'], (0, -0.05, 2.12), (0.12, 0.12, 0.3), seg=10, rings=8)
for k, s in enumerate((-1, 1)):
    t = sphere('CrestTuft%d' % k, M['fur'], (s * 0.14, -0.05, 2.08), (0.08, 0.08, 0.22), seg=10, rings=8)
    t.rotation_euler = (0, s * 0.5, 0); parent(t, crest)

bpy.ops.object.select_all(action='DESELECT')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=False, export_morph=True, export_materials='EXPORT', export_yup=True)
print('WROTE', OUT, os.path.getsize(OUT))
