// Metres to the closest cell edge, in the same order as WorldStream.
// Keep High's outer visibility limits, worker scheduling and blend paths.
// Retain the finer mesh for one extra scheduling step on the way out.
export const filmModels={
  b:[176,448],t:[62,168],g:[100,312,576],
  street:[38,110],car:64,bus:96,
  actor:32,hero:36,peer:40,fine:6
};

export function filmLevel(kind,d,lens,previous){
  const rings=filmModels[kind];
  let level=0;
  while(level<rings.length){
    const edge=Math.max(rings[level],lens?.[level]??0);
    if(d<edge+(previous<=level?15:0))break;
    level++
  }
  return level
}
