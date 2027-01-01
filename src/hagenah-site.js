// Library Mall. Red granite surrounds a shallow 30-foot basin.
// https://onwisconsin.uwalumni.com/a-fountain-loved-and-hated/
export const hagenah={x:81.55,z:178.69,y:3.52,apron:5.97,radius:4.88,water:.29,nozzle:.911,tile:-57};

// The raw 2 m survey includes the fountain itself as a metre-high hump.
// Repair the common height samples, including the mesh under the apron.
export function gradeMall(w){
  const [a,b,c,d]=w.bounds,{x,z,y}=hagenah;
  if(a>x-10||b>z-10||c<x+10||d<z+10)return;
  for(let j=Math.floor((z-b-9)/2);j<=(z-b+9)/2;j++){
    for(let i=Math.floor((x-a-9)/2);i<=(x-a+9)/2;i++){
      const radius=Math.hypot(a+2*i-x,b+2*j-z);
      if(radius>=9)continue;
      const t=Math.max(0,(radius-6.8)/2.2),k=j*w.cols+i;
      w.elevation[k]=Math.round(y*100+(w.elevation[k]-y*100)*t*t*(3-2*t))
    }
  }
}
