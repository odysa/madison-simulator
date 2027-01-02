// @ts-check
// Keep builders lazy. Each visit owns the model returned by its builder.
import {neighbors} from '#src/union-neighbors.js';

/** @param {import('#src/union-neighbors.js').NeighborSlug} slug @returns {import('./contracts.ts').SceneBuilder} */
function neighbor(slug){
  const site=neighbors.find(s=>s.slug===slug);
  return async options=>(await import('#src/neighbor-visit.js')).openNeighbor(site,options)
}

/** @satisfies {Record<string, import('./contracts.ts').SceneBuilder>} */
export const scenes={
  union:async options=>(await import('#src/rathskeller.js')).createRathskeller(options),
  college:async options=>(await import('#src/college-visit.js')).createCollege(options),
  redgym:async options=>(await import('#src/redgym.js')).createRedGym(options),
  fugu:async options=>(await import('#src/fugu.js')).createFugu(options),
  bookstore:async options=>(await import('#src/bookstore.js')).createBookstore(options),
  nick:async options=>(await import('#src/nick-room.js')).createNick(options),
  bakke:async options=>(await import('#src/bakke-room.js')).createBakke(options),
  'memorial-library':neighbor('memorial-library'),
  historical:neighbor('historical'),
  pyle:neighbor('pyle'),
  'one-alumni':neighbor('one-alumni'),
  'science-hall':neighbor('science-hall'),
  'radio-hall':neighbor('radio-hall'),
  'water-science':neighbor('water-science'),
  education:neighbor('education')
};
