// @ts-check
// Keep builders lazy. Each visit owns the model returned by its builder.
/** @satisfies {Record<string, import('./resources/contracts').SceneBuilder>} */
export const scenes={
  union:async options=>(await import('./rathskeller.js')).createRathskeller(options),
  college:async options=>(await import('./college-visit.js')).createCollege(options),
  redgym:async options=>(await import('./redgym.js')).createRedGym(options),
  fugu:async options=>(await import('./fugu.js')).createFugu(options),
  bookstore:async options=>(await import('./bookstore.js')).createBookstore(options),
  nick:async options=>(await import('./nick-room.js')).createNick(options),
  bakke:async options=>(await import('./bakke-room.js')).createBakke(options)
};
