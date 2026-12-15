# Liest deine bearbeitete Szene aus und legt alles für den Nachbau in three.js ab.
# Aufruf: /Applications/Blender.app/Contents/MacOS/Blender -b blender/scene/desk-scene.blend --python blender/export.py
# Ergebnis in blender/out/:
#   layout.json   Position (Meter, three.js-Achsen), Drehung um die Hochachse, Skalierung jedes Objekts
#   <name>.glb    jedes Objekt einzeln, Ursprung auf 0, ungedreht (fürs Modell selbst)
import bpy, json, math, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
GROUPS = ['Interaktiv', 'Deko', 'Neu (eigene Modelle)']

layout, notes = {}, []
for gname in GROUPS:
    g = bpy.data.collections.get(gname)
    if not g: continue
    for o in g.objects:
        if o.parent is not None: continue
        mode = o.rotation_mode
        loc, sc = o.location.copy(), o.scale.copy()
        rot = o.matrix_basis.to_euler('XYZ')  # egal ob Euler oder Quaternion eingestellt
        saved = (o.rotation_euler.copy(), o.rotation_quaternion.copy())
        if abs(rot.x) > 1e-3 or abs(rot.y) > 1e-3:
            notes.append(f'{o.name}: gekippt (nur Drehung um Z wird als Layout übernommen)')
        layout[o.name] = {
            'group': gname,
            'p': [round(loc.x, 4), round(loc.z, 4), round(-loc.y, 4)],  # Blender (x, y, z) → three.js (x, z, -y)
            'r': round(rot.z, 4),
            's': round(sc.x, 4) if abs(sc.x - sc.y) < 1e-4 and abs(sc.x - sc.z) < 1e-4 else [round(sc.x, 4), round(sc.z, 4), round(sc.y, 4)],
        }
        # Modell einzeln: kurz an den Ursprung setzen, exportieren, zurück
        o.location = (0, 0, 0); o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, 0); o.scale = (1, 1, 1)
        bpy.ops.object.select_all(action='DESELECT')
        for x in [o, *o.children_recursive]: x.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f'{o.name}.glb'), use_selection=True, export_format='GLB',
                                  export_apply=True, export_yup=True, export_lights=True)
        o.location, o.scale = loc, sc
        o.rotation_mode = mode
        o.rotation_euler, o.rotation_quaternion = saved

cam = bpy.context.scene.camera
if cam:
    l = cam.matrix_world.translation
    layout['_camera'] = {'p': [round(l.x, 4), round(l.z, 4), round(-l.y, 4)], 'fov_deg': round(math.degrees(cam.data.angle_y), 2)}
json.dump(layout, open(os.path.join(OUT, 'layout.json'), 'w'), indent=2, ensure_ascii=False)
print('[export] layout.json +', len([k for k in layout if not k.startswith('_')]), 'Modelle in', OUT)
for n in notes: print('[export] Hinweis:', n)
