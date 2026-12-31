// Personal fitted eyewear. The clear apertures use the surrounding
// head and real eye reflections. No transparent lens plane, sort pass
// or additional texture. Everything shares the existing head transform.
import {tau,weave} from './visitor-shape.mjs';

const {sin,cos,abs,sign}=Math;
const round=(v,k)=>sign(v)*abs(v)**k;

export function eyewear(m){
  if(m.id!=='f07'&&m.id!=='m09')return;
  const small=m.id==='f07';
  const [eye,level,distance]=m.J.REye;
  const center=abs(eye)+(small?2.18:2.33);
  const span=small?23.64:25.97;
  const height=small?18.76:16.67;
  const radius=small?1.17:1.83;
  const tint=small?0x563d32:0x24262a;
  const plane=(x,y)=>distance+(small?29.49:33.78)+.111*y-.00189*x*x;
  const frame={bone:2,sides:4,kind:weave.trim};
  for(const s of [-1,1]){
    const shape=small?.956:.671;
    const arc=Array.from({length:23},(_,j)=>{
      const angle=tau*j/22;
      const u=round(cos(angle),shape),v=round(sin(angle),shape);
      const x=center+span*u*(1.+.041*v);
      const y=height*v-2.38+.97*u;
      const gauge=radius*(1.+.217*v);
      return [s*x,level+y,plane(x,y),gauge,1.+.123*sin(9*angle+.27)+.121*v]
    });
    m.line(arc,tint,frame);
    const start=center+span*(small?.879:.954);
    const rim=small?63.5:68.5,h=small?73.6:84.;
    const l=small?78.67:89.6;
    const side=[
      [start,7.2,plane(start,7.2)-distance,radius*1.24],
      [rim-1,7.7,small?21.7:24.3,radius*1.32],
      [rim+2.11,7.4,small?17.:18.7,radius*1.18],
      [rim+3.13,7.14,5.3,radius],
      [h-2.22,6.84,-31.1,radius*.88],
      [h+3.14,7.97,-56.1,radius*.92],
      [l,8.91,-73.5,radius*1.18],
      [l,4.42,-84.9,radius*1.26],
      [l-2.8,-11.7,-94.,radius*.92]
    ];
    m.line(side.map(([x,y,z,r])=>[s*x,level+y,distance+z,r]),tint,frame);
    // A small inset pin on the hinge, and pads that touch the nose.
    const hinge=small?21.7:24.3;
    m.line([[s*(rim-2.46),level+7.7,distance+hinge+radius,.823],
      [s*(rim-.643),level+7.7,distance+hinge+radius,.871]],
      0xb6a88d,{...frame,kind:weave.metal});
    const gap=center-span;
    m.line([[s*gap,level-1.41,plane(gap,-1.),radius*.726],
      [s*9.56,level-2.11,distance+(small?23.:27.),1.164],
      [s*9.34,level-6.18,distance+(small?21.:24.71),1.918]],
      small?0x98775c:0x3a3531,frame)
  }
  const join=center-span+1.69;
  const front=plane(0,4.);
  const bridge=[[-join,4.18,-.374],[-5.42,6.18,.387],[0,6.69,.903],
    [5.42,6.18,.387],[join,4.18,-.374]];
  m.line(bridge.map(([x,y,z])=>[x,level+y,front+z,1.103*radius]),tint,frame)
}
