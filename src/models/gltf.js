// Blender-Modelle (public/models/*.glb) laden. Jedes Modell folgt der Konvention aus objects.js
// (Ursprung Mitte Unterseite, +Z vorne, Meter, benannte Teile). Fehlt eine Datei oder schlägt das Laden fehl,
// nimmt createObject einfach das gecodete Modell. Die Seite funktioniert also immer.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const base = import.meta.env.BASE_URL;

// Was ein glTF nicht mitbringt, kommt hier dazu (Lichter, Flags), pro Objekt-id
const PREPARE = {
  lamp(model) {
    // Lichtquelle im Schirm, über dem Stiel: der Schirm wirft Schatten, das Licht fällt nach unten auf den Tisch
    const light = new THREE.PointLight('#ffb866', 1.2, 3, 1.6);
    light.position.set(0, 0.175, 0);
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    light.shadow.bias = -0.002;
    light.name = 'light';
    model.add(light);
    for (const name of ['cap', 'shade-inner']) {
      const m = model.getObjectByName(name);
      if (m) m.userData.noShadow = true; // leuchtende Teile werfen keinen Schatten
    }
  },
};

export async function loadModels(ids) {
  const loader = new GLTFLoader();
  const entries = await Promise.all(
    ids.map(async (id) => {
      try {
        const gltf = await loader.loadAsync(`${base}models/${id}.glb`);
        const model = gltf.scene;
        model.traverse((o) => {
          if (o.isMesh) o.material.side = THREE.FrontSide;
        });
        PREPARE[id]?.(model);
        return [id, model];
      } catch (err) {
        console.warn(`[models] ${id}.glb nicht geladen, nehme gecodetes Modell`, err);
        return [id, null];
      }
    }),
  );
  return Object.fromEntries(entries.filter(([, m]) => m));
}
