// @ts-check
// Keep builders lazy. Each visit owns the model returned by its builder.
/** @satisfies {Record<string, import('./contracts.ts').SceneBuilder>} */
export const scenes={
  union:async options=>(await import('#src/rathskeller.js')).createRathskeller(options),
  college:async options=>(await import('#src/college-visit.js')).createCollege(options),
  redgym:async options=>(await import('#src/redgym.js')).createRedGym(options),
  fugu:async options=>(await import('#src/fugu.js')).createFugu(options),
  bookstore:async options=>(await import('#src/bookstore.js')).createBookstore(options),
  nick:async options=>(await import('#src/nick-room.js')).createNick(options),
  bakke:async options=>(await import('#src/bakke-room.js')).createBakke(options)
};
