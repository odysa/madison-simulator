// Enterable University Book Store interior module (711 State St., Madison).
// Implements the standard indoor visit contract consumed by src/indoors.js.
import * as T from 'three';
import {fixedLocal} from './mesh.js';
import {angle, bookstoreArea, counters, exits, floor, origin, spawn, staff} from './bookstore-plan.js';
import {createBookstoreTextures} from './bookstore-textures.js';
import {buildBookstoreRoom} from './bookstore-room.js';

export async function createBookstore({scene, renderer, compact = false, light}) {
  const root = new T.Group();
  root.name = 'University Book Store';

  const anisotropy = compact || light?.software
    ? 1
    : Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);

  const textures = createBookstoreTextures(anisotropy);
  const built = buildBookstoreRoom(textures);

  built.group.position.set(origin.x, floor, origin.z);
  built.group.rotation.y = -angle;
  root.add(built.group);
  scene.add(fixedLocal(root));
  for (const sign of built.animated.signs) sign.matrixAutoUpdate = true;

  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let active = true;

  return {
    floor,
    seats: built.seats,
    counters: counters.map(c => ({ ...c })),
    staff: staff.map(s => ({ ...s })),
    spawn: { ...spawn },
    exits: exits.map(e => ({ ...e })),
    visibleAt: () => active,
    areaAt: bookstoreArea,
    floorAt: () => floor,
    blocked: (x, z, r = 0.34) => !active || built.stage.blocked(x, z, r),
    tick(time) {
      if (!active || reduced?.matches) return;
      for (let i = 0; i < built.animated.signs.length; i++) {
        built.animated.signs[i].rotation.x = Math.sin(time * 0.65 + i * 1.9) * 0.004;
      }
    },
    dispose() {
      if (!active) return;
      active = false;
      root.removeFromParent();
      built.dispose();
      textures.dispose();
      root.clear();
    }
  };
}
