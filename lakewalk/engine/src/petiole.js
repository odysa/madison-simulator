// Pixel centre of solid stem tissue at the cut end of each specimen in
// the 512 px herbarium. UV +v points from the petiole to the leaf tip.
// Keep the natural crooked petioles. The intersection with the branch is
// rarely exactly halfway along the lower edge of the source photograph.
export const petioles=[
  [247.5,18.5],[181.5,22.5],[162.5,17.5],[240.5,25.5],
  [258.5,16.5],[254.5,16.5],[258.5,16.5],[258.5,15.5],
  [256.5,15.5],[253.5,15.5],[256.5,20.5],[255.5,20.5],[256.5,20.5]
].map(([x,y])=>[x/512,y/512]);
export function insertion(tile){return petioles[Math.floor(tile)-48]}
