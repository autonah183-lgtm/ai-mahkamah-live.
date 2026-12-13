/*
 * Pencahayaan sinematik: cahaya kunci hangat berbayang, 3 lampu chandelier,
 * cahaya sorot Ketua Hakim & lambang keadilan. Bayang dirender SEKALI sahaja
 * (scene statik) — jimat GPU besar pada Android.
 */
import * as THREE from 'three';
import { CHANDELIERS, CHIEF, INNER } from './config.js';

export function createLighting(scene) {
  const hemi = new THREE.HemisphereLight(0xfff0dc, 0x2e1c12, 0.6);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffe0b5, 1.6);
  key.position.set(7, 20, 13);
  key.target.position.set(0, 0, -4);
  const sc = key.shadow.camera;
  sc.left = -17; sc.right = 17; sc.top = 22; sc.bottom = -22; sc.near = 2; sc.far = 60;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);

  const chand = CHANDELIERS.map((z) => {
    const l = new THREE.PointLight(0xffc98a, 45, 26, 2);
    l.position.set(0, 8.6, z);
    scene.add(l);
    return l;
  });

  const spotChief = new THREE.SpotLight(0xfff1dc, 160, 30, 0.33, 0.6, 2);
  spotChief.position.set(0, 10.6, CHIEF.z + 5);
  spotChief.target.position.set(CHIEF.x, 1.2, CHIEF.z);
  scene.add(spotChief, spotChief.target);

  const spotEmblem = new THREE.SpotLight(0xffe2b0, 90, 30, 0.42, 0.7, 2);
  spotEmblem.position.set(0, 10.6, -9.5);
  spotEmblem.target.position.set(0, 6.5, INNER.zFront);
  scene.add(spotEmblem, spotEmblem.target);

  return {
    key,
    setQuality(q) {
      key.castShadow = q.shadows;
      if (q.shadows && key.shadow.mapSize.x !== q.shadowSize) {
        key.shadow.mapSize.set(q.shadowSize, q.shadowSize);
        if (key.shadow.map) {
          key.shadow.map.dispose();
          key.shadow.map = null;
        }
      }
      chand.forEach((l, i) => {
        l.visible = q.points >= 3 || i === 1;
        l.intensity = q.points >= 3 ? 45 : 110;
        l.distance = q.points >= 3 ? 26 : 40;
      });
      spotChief.visible = q.spots >= 1;
      spotEmblem.visible = q.spots >= 2;
      hemi.intensity = q.points >= 3 ? 0.6 : 0.85;
    },
  };
}
