// A descriptor owns no cache after settlement. Callers own the loaded value.
/**
 * @template T
 * @param {string} path
 * @param {(path: string) => Promise<T>} read
 * @returns {import('./contracts.ts').Resource<T>}
 */
export function register(path,read){
  return {path,load:()=>read(path)}
}

// Only share immutable inputs. Decoders may detach buffers and each scene
// must be able to dispose its own Three.js textures independently.
/**
 * @template T
 * @param {string} path
 * @param {(path: string) => Promise<T>} read
 * @returns {import('./contracts.ts').Resource<T>}
 */
export function shared(path,read){
  /** @type {Promise<T> | undefined} */
  let pending;
  return register(path,()=>pending??=read(path).finally(()=>{pending=undefined}))
}
