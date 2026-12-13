/* Himpun keseluruhan mahkamah dan kembalikan objek dinamik untuk fasa seterusnya. */
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { UV } from '../materials.js';
import { CHIEF } from '../config.js';
import { buildStructure } from './structure.js';
import { buildDais } from './dais.js';
import { buildFloor } from './floor.js';
import { buildDecor } from './decor.js';

export function buildCourtroom(scene, M, T) {
  const b = new Builder(M, UV, T.atlas);
  const glows = [];
  const ctx = { b, M, T, glows, scene };

  buildStructure(ctx);
  const dais = buildDais(ctx);
  buildFloor(ctx);
  const decor = buildDecor(ctx);

  T.atlas.commit();
  const parts = b.parts;
  const meshes = b.finalize(scene);

  // Halo mentol: satu draw call untuk semua cahaya kecil
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.Float32BufferAttribute(glows.flat(), 3));
  const glowMat = new THREE.PointsMaterial({
    map: T.glow, size: 0.75, sizeAttenuation: true, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd29a, opacity: 0.85,
  });
  const glowPts = new THREE.Points(gGeo, glowMat);
  glowPts.name = 'halo-mentol';
  scene.add(glowPts);

  // Habuk terapung dalam cahaya sorot Ketua Hakim (suasana sinematik)
  const N = 180;
  const dPos = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    dPos[i * 3] = CHIEF.x + (Math.random() - 0.5) * 5;
    dPos[i * 3 + 1] = 0.5 + Math.random() * 9;
    dPos[i * 3 + 2] = CHIEF.z + 2 + (Math.random() - 0.5) * 6;
    seed[i] = Math.random() * 100;
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({
    map: T.glow, size: 0.05, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, color: 0xffe6c0, opacity: 0.45,
  }));
  dust.name = 'habuk';
  scene.add(dust);

  return {
    meshes,
    parts,
    gavel: dais.gavel,
    gavelHammer: dais.hammer,
    clock: decor.clock,
    screen: decor.screen,
    setQuality(q) {
      dust.visible = q.dust;
    },
    update(t, dt) {
      decor.clock.update();
      glowMat.opacity = 0.8 + Math.sin(t * 2.3) * 0.03 + Math.sin(t * 5.1) * 0.02;
      if (dust.visible) {
        const p = dGeo.attributes.position.array;
        for (let i = 0; i < N; i++) {
          p[i * 3 + 1] += dt * (0.05 + (seed[i] % 1) * 0.06);
          p[i * 3] += Math.sin(t * 0.3 + seed[i]) * dt * 0.04;
          if (p[i * 3 + 1] > 9.5) p[i * 3 + 1] = 0.4;
        }
        dGeo.attributes.position.needsUpdate = true;
      }
    },
  };
}
