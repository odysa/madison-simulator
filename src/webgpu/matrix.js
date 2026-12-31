// Capture only. Each pose gets every variant in rotated order. The second
// block reverses the order to balance position and adjacent variant effects.
export async function measureMatrix(samples,measure){
  const modes=['all','ez','pbr','ao','grade'],rows=[];
  for(let i=-2;i<samples;i++){
    const first=(i+modes.length)%modes.length;
    const order=modes.slice(first).concat(modes.slice(0,first));
    if(i%10>=5)order.reverse();
    for(const off of order){
      const frame=await measure(i,off);
      if(i>=0)rows.push({i,off,...frame})
    }
  }
  return rows
}
