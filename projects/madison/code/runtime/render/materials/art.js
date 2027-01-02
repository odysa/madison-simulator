import {asset,webp} from '#src/game-assets.js';
import {shared} from '#engine/assets/registry.js';

// Atlas order is part of the worker protocol. Keep the names in a data-only
// module so the worker need not import the browser image loaders.
import {sheets} from './sheets.js';

/** @param {boolean} compact */
function createArt(compact){
  const root=compact?'art/compact/':'art/';
  /** @param {string} id */
  const image=id=>shared(root+id+'.webp',webp);
  return {
    images:{
      woods:image('woods'),
      woodland:image('woodland'),
      treeline:image('treeline'),
      'treeline-late':image('treeline-late'),
      daylight:image('daylight'),
      afternoon:image('afternoon')
    },
    sheets:sheets.map(id=>shared(root+id+'.webp',path=>asset(path,r=>r.blob())))
  }
}

const full=createArt(false),small=createArt(true);
export const pantry=shared('art/snack/pantry.webp',webp);
export const art=(compact=false)=>compact?small:full;

/** @param {keyof typeof full.images} id */
export function getImage(id,compact=false){
  return art(compact).images[id].load()
}
