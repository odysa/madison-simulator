// 1210 West Dayton. The roof outline spans the Orchard Street entry.
export const csId=153660099,entryStart=28.4,entryDepth=3.9;
export function prepareComputerSciences(w){
  const b=w.buildings.find(b=>b[0]===csId);
  if(!b||b[6][0].length!==26)return;
  const p=b[6][0],dx=p[24]-p[0],dz=p[25]-p[1],len=Math.hypot(dx,dz);
  const point=(u,d)=>[p[0]+(dx*u+dz*d)/len,p[1]+(dz*u-dx*d)/len];
  b.groundRings=[[...p.slice(0,24),...point(len,entryDepth),...point(entryStart,entryDepth),...point(entryStart,0)]];
  w.areas.push([1,[[-599,587,-589,587,-585,592,-585,607,-598,610]]],
    [1,[[-548,633,-536,633,-536,650,-548,650]]]);
  // Keep the concrete forecourts clear. Preserve tree ids and canopy seeds.
  for(const t of w.trees){
    if(t[0]===-595&&t[1]===598)t.splice(0,2,-595.8,584.9);
    if(t[0]===-538&&t[1]===636)t.splice(0,2,-532,649.5)
  }
}
