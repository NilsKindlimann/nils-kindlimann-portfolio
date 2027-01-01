# Original-Karten (Rauheit, Metall, Normalen) aus der Master-Szene holen, für Modelle, deren UVs die Website noch hat.
#   Blender -b <desk-scene.blend> -P blender/pbr/extract.py -- <Ordner>      (die .blend bleibt unverändert)
import bpy, sys, os, json
OUT = sys.argv[sys.argv.index('--') + 1]; os.makedirs(OUT, exist_ok=True)
WANT = ['1920s Wooden Office Desk', 'Bookcase wood', 'monitor_displaypro', 'magic_keyboard', 'magic_mouse', 'mug_ceramic_pbr']
def image(sock, depth=0):
    if not sock.is_linked or depth > 7: return None
    n = sock.links[0].from_node
    if n.type == 'TEX_IMAGE': return n.image
    for i in n.inputs:
        r = image(i, depth + 1)
        if r: return r
for name in WANT:
    m = bpy.data.materials[name]
    nodes = m.node_tree.nodes
    b = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    print('[extract]', name, [(n.type, n.bl_idname) for n in nodes if n.type in ('NORMAL_MAP', 'BUMP', 'DISPLACEMENT', 'GROUP', 'INVERT')])
    for key in ('Roughness', 'Metallic', 'Normal'):
        img = image(b.inputs[key])
        if not img: print('  kein', key); continue
        f = os.path.join(OUT, f'{name}-{key}.png'.replace(' ', '_'))
        c = img.copy(); c.colorspace_settings.name = img.colorspace_settings.name
        w, h = img.size; s = min(1, 2048 / max(w, h))
        if s < 1: c.scale(int(w * s), int(h * s))
        sc = bpy.context.scene; sc.render.image_settings.file_format = 'PNG'; sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.identifier for v in sc.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
        c.filepath_raw = f; c.file_format = 'PNG'; c.save()
        print('  ', key, img.name, tuple(img.size), img.colorspace_settings.name, img.is_float, os.path.getsize(f) // 1024, 'KB')
