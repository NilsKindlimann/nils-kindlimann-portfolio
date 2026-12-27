# Zimmertür aus BlenderKit («Classic Interior Door») als leichtes Gitter für build.mjs vorbereiten.
# Aufruf: Blender -b --factory-startup --python blender/room/parts.py -- <classic-interior-door.blend> <out.json>
# Liest die .blend nur.
import bpy, sys, json, math

SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load(SRC) as (src, dst):
    dst.objects = [n for n in src.objects if n == 'Door']
o = dst.objects[0]
bpy.context.scene.collection.objects.link(o)
o.parent = None
bpy.context.view_layer.objects.active = o
o.select_set(True)
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
o.modifiers.clear(); o.data = me
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0004)
bpy.ops.object.mode_set(mode='OBJECT')
m = o.modifiers.new('d', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(4)
bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(28))
me = o.data
me.calc_loop_triangles()
# Zusammenhängende Teile trennen: Beschläge (klein) bekommen Messing
import bmesh
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
part = [-1] * len(bm.verts); parts = []
for v in bm.verts:
    if part[v.index] >= 0: continue
    st = [v]; part[v.index] = len(parts); lo = list(v.co); hi = list(v.co)
    while st:
        q = st.pop()
        for k in range(3): lo[k] = min(lo[k], q.co[k]); hi[k] = max(hi[k], q.co[k])
        for e in q.link_edges:
            w = e.other_vert(q)
            if part[w.index] < 0: part[w.index] = len(parts); st.append(w)
    parts.append([round(x, 3) for x in (*lo, *hi)])
bm.free()
out = {'pos': [], 'nor': [], 'part': [], 'parts': parts}
for t in me.loop_triangles:
    for li, vi in zip(t.loops, t.vertices):
        c = me.vertices[vi].co; n = me.corner_normals[li].vector
        out['pos'] += [round(c.x, 5), round(c.z, 5), round(-c.y, 5)]
        out['nor'] += [round(n.x, 4), round(n.z, 4), round(-n.y, 4)]
    out['part'].append(part[t.vertices[0]])
json.dump(out, open(OUT, 'w'))
print('PART', len(me.loop_triangles), parts)
