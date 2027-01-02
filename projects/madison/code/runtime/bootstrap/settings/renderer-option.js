// Only these spellings may be shared or restored from a bookmark.
// An invalid or ambiguous request follows normal device selection.
/**
 * @param {URL} url
 * @param {(url: URL) => void} replace
 * @returns {'webgpu'|'webgl2'|null}
 */
export function rendererOption(url,replace){
  const values=url.searchParams.getAll('renderer');
  if(!values.length)return null;
  if(values.length===1&&(values[0]==='webgpu'||values[0]==='webgl2'))return values[0];
  url.searchParams.delete('renderer');
  replace(url);
  return null
}
