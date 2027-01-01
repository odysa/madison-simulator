// Hamel Music Center, UW 701. Local origin on the NW corner, x along
// the service drive, z toward University. Heights in the campus datum.
// Survey planes and registration notes in tests/hamel.md.
const angle=Math.atan2(1,51.8);
const c=Math.cos(angle),s=Math.sin(angle);
export function musicFrame(m,x=0,z=0,turn=0){
  m.at(138.9+x*c-z*s,0,338.9+z*c+x*s,angle+turn)
}
export const rehearsal=[-3.12,35,10.81,35,14.57,57.48,-3.12,57.48];
export const recital=[37.59,31.66,55.63,31.66,57.76,59.57,35.56,59.57];
const lobby=[0,0,51.81,0,51.92,31.8,44,31.8,42.9,61.25,9.88,61.25,
  9.88,57.48,-.22,35];
const metal=0xa9aeb1,membrane=0x525455;
const pitch=v=>20.67+.1076*v;
const cheek=v=>23.85+.0204*v;

export function walls(m,shape,low,top,co,tile=0){
  for(let i=0,j=shape.length-2;i<shape.length;j=i,i+=2){
    const x=shape[i],z=shape[i+1],u=shape[j],v=shape[j+1];
    const h=typeof top==='number'?top:top(z),k=typeof top==='number'?top:top(v);
    m.quad([x,low,z],[u,low,v],[u,k,v],[x,h,z],co,tile,Math.hypot(u-x,v-z)*.38,(h-low)*.38)
  }
}

// Build the three upper volumes and the two steps toward the glass.
// Use the same pitch and tapered bearing walls in every LOD and shadow.
export function concert(m,close,panels=0){
  const upper=[13,1.52,37,1.52,34.57,40.37,15.5,40.37];
  function slope(shape,f,color,lip=0){
    // Resolve the pitch in the same local frame as the bearing walls.
    const a=Math.atan(f(1)-f(0));
    m.flat([shape],(_,z)=>f(z),color,10,4.25,[0,Math.cos(a),-Math.sin(a)]);
    if(!lip)return;
    for(let i=0,j=shape.length-2;i<shape.length;j=i,i+=2){
      const x=shape[i],z=shape[i+1],X=shape[j],Z=shape[j+1];
      const h=f(z),k=f(Z);
      m.quad([x,h,z],[X,k,Z],[X,lip,Z],[x,lip,z],0xc5c2b8);
      if(!close)continue;
      const d=Math.hypot(x-X,z-Z),a=(Z-z)*.128/d,b=(x-X)*.128/d;
      m.quad([x+a,lip,z+b],[X+a,lip,Z+b],[X-a,lip,Z-b],[x-a,lip,z-b],0xd8d7d1)
    }
  }
  walls(m,upper,14,pitch,metal,panels);
  slope(upper,pitch,membrane);
  if(close){
    // Thin standing seams in the roof membrane and the high drip edge.
    for(const v of [8.5,16.15,23.8,31.45]){
      const l=13+.065*(v-1.52),r=37-.063*(v-1.52);
      m.quad([l,pitch(v)+.02,v+.033],[r,pitch(v)+.02,v+.033],
        [r,pitch(v)+.01,v-.033],[l,pitch(v)+.01,v-.033],0x86817b)
    }
    m.box(25.035,25.089,40.36,19.18,.29,.234,0xcdcdcb)
  }
  const left=[[6.87,4.5],[16.15,4.5],[14.37,17.68],[14.66,24.38],[6.87,24.38]];
  const right=left.map(([x,z])=>[50-x,z]).reverse();
  for(const p of [left.flat(),right.flat()]){
    walls(m,p,14,cheek,0x9c9fa3,panels);
    slope(p,cheek,0x605e5b,24.61)
  }
  const lip=[15.5,40.37,34.57,40.37,34.57,43.2,15.5,43.2];
  const crescent=[15.5,43.2,34.57,43.2];
  const n=close?8:3;
  for(let i=1;i<n;i++){
    const t=i/n;
    crescent.push(34.57-t*19.07,43.2+3.23*4*t*(1-t))
  }
  for(const [outline,h] of [[lip,19.8],[crescent,17.4]]){
    m.flat([outline],h,membrane,10);
    walls(m,outline,14,h+.17,metal,panels)
  }
  if(!close)return;
  // Equipment stand and the light-coloured maintenance pads visible
  // along the diagonal on the south slope in the 2026 county ortho.
  const x=26.01,z=34.31;
  for(const u of [-1.38,1.38]){
    m.box(x+u,25.05,z,.135,1.63,.144,metal);
    m.box(x+u,25.721,z,.14,.129,1.92,metal)
  }
  m.box(x,25.68,z,2.93,.293,1.47,0x565750);
  for(let i=0;i<9;i++){
    const u=27.67+.765*i,v=33.28-1.51*i;
    const P=(a,b)=>[u+.286*a-.35*b,pitch(v+.143*a+.698*b)+.034,v+.143*a+.698*b];
    m.quad(P(-1,1),P(1,1),P(1,-1),P(-1,-1),0xd0c6b7)
  }
}

export function hamelShadow(m){
  musicFrame(m);
  for(const [p,h] of [[lobby,14.83],[rehearsal,15.59],[recital,18.43]]){
    m.flat([p],h,0xffffff);
    walls(m,p,2.45,h,0xffffff)
  }
  m.box(8.17,5.507,59.14,3.412,6.02,3.078,0xffffff,0,0,true);
  concert(m,false);
  m.at()
}
