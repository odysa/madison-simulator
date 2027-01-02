import {indoorTexture} from '#src/indoor-texture.js';

/** @param {string} stem */
function sheet(stem){
  const path='inside/'+stem+'.webp';
  return {
    path,
    /** @template T @param {import('#engine/assets/contracts.ts').TextureLoader<T>} loader */
    load(loader){return indoorTexture(loader,path)}
  }
}

/** @param {string} prefix */
function common(prefix){
  return {
    light:sheet(prefix+'-light'),sun:sheet(prefix+'-sun'),
    probes:sheet(prefix+'-probes'),prints:sheet(prefix+'-prints')
  }
}
const tiles=sheet('rath-tiles');
export const union={...common('rath'),tiles};
export const redgym={...common('redgym'),tiles,yarn:sheet('redgym-yarn')};
export const college={
  ...common('hcw'),matter:sheet('hcw-matter'),volumes:sheet('hcw-volumes'),
  '2f-light':sheet('hcw-2f-light'),'2f-sun':sheet('hcw-2f-sun'),'2f-probes':sheet('hcw-2f-probes')
};
