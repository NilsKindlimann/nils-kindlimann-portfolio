// Nur im Dev-Server (npm run dev): exportiert die aktuelle Szene für Blender.
// In der Browser-Konsole bei Desktop-Fensterbreite: __portfolio.exportScene()
// Lädt desk-scene.glb und layout-live.json herunter → nach blender/scene/ legen, dann blender/build-scene.py laufen lassen.
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export function installSceneExport(p) {
  p.exportScene = async () => {
    const hidden = [];
    p.scene.traverse((o) => {
      if (o.userData.hitProxy && o.visible) { o.visible = false; hidden.push(o); }
    });
    for (const c of p.scene.children) {
      const g = c.isMesh && !c.name ? c.geometry.parameters : null;
      if (g) c.name = g.height === 8 ? 'wall' : g.width === 20 ? 'floor' : c.name;
    }
    const glb = await new GLTFExporter().parseAsync(p.scene, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
    hidden.forEach((o) => (o.visible = true));
    const layout = Object.fromEntries(Object.entries(p.objects).map(([id, o]) => [id, { p: o.position.toArray(), r: o.rotation.y, s: o.scale.x }]));
    const meta = { w: innerWidth, h: innerHeight, camera: { pos: p.camera.position.toArray(), fov: p.camera.fov }, layout };
    const save = (blob, name) => {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    save(new Blob([glb]), 'desk-scene.glb');
    save(new Blob([JSON.stringify(meta, null, 2)]), 'layout-live.json');
    return `${(glb.byteLength / 1e6).toFixed(1)} MB exportiert`;
  };
}
