// Fit the existing 2 m survey once, before it goes to terrain workers.
// The two routes around Hasler cross a steep bank. Follow the plan of
// each paved approach, interpolating between landing heights in metres.
// Keep the ground below the covered slab rather than filling in the lab.
const approaches=[
  [[-286,-31,2.16],[-280,-28.5,2.32],[-270,-30.6,2.48],[-261,-34.6,2.59],[-257,-36.1,2.69]],
  [[-225,-34,2.69],[-222,-33.8,2.62],[-211,-33.2,2.10],[-204,-33.5,1.79],
    [-198,-37.5,1.53],[-185,-37,1.26],[-159,-36.2,1.15],[-141,-34.1,1.15],
    [-130,-32.8,1.12],[-120,-31.3,.96],[-116,-30.7,.86]],
  [[-280,-28.5,2.32],[-269,-22.5,2.91],[-259,-15.7,3.58],[-239,-13.6,3.66],
    [-227,-12.2,3.48],[-222,-14.5,3.33],[-219,-17.6,3.19],[-217,-22.5,2.91],
    [-212.5,-26,2.62],[-206,-27.4,2.35],[-197,-26.9,2.07],[-198,-37.5,1.53]]
];
export function gradeTemin(w){
  const [west,north]=w.bounds;
  const at=(x,z)=>((z-north)*w.cols+x-west)/2;
  const samples=new Map();
  for(const path of approaches)for(let i=1;i<path.length;i++){
    const [x,z,h]=path[i-1],[u,v,k]=path[i];
    const dx=u-x,dz=v-z;
    for(let a=Math.floor((Math.min(x,u)-5)/2)*2;a<=Math.max(x,u)+5;a+=2){
      for(let b=Math.floor((Math.min(z,v)-5)/2)*2;b<=Math.max(z,v)+5;b+=2){
        const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/(dx*dx+dz*dz)));
        const d=Math.hypot(a-x-t*dx,b-z-t*dz);
        if(d>=5)continue;
        const index=at(a,b);
        if(d<(samples.get(index)?.d??Infinity))samples.set(index,{d,y:h+t*(k-h)})
      }
    }
  }
  for(const [index,{d,y}] of samples){
    const raw=w.elevation[index];
    if(raw<=0)continue;
    w.elevation[index]=Math.round(raw+(100*y-raw)*Math.min(1,(5-d)/2))
  }
  // Meet the 91.2 cm Alumni Park paving at the east end of the quay.
  // Keep the Goodspeed pier apron at z=2 clear of the boards.
  for(let z=4;z<=10;z+=2)for(let x=144;x<=150;x+=2){
    const i=at(x,z);
    w.elevation[i]=Math.round(91+(w.elevation[i]-91)*(x-144)/8)
  }
}
