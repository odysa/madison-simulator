import {Batch} from './mesh.js';
import {driveGrade} from './geo.js';

export function drive(scene,w,light){
  const {east,west,road,top}=driveGrade;
  const b=new Batch(),metal=0x38413c,brick=0xbcb6a9,steel=0x939288;
  const rod=(A,B,r=.027,c=metal)=>b.tube(A,B,r,r,c,6);
  for(let i=0;i<2;i++){
    const x=i?east:west,s=i?1:-1;
    for(let j=0;j<18;j++){
      const z=j*2+80,y=top(i,z),yn=top(i,z+2);
      const q=(a,h,d)=>[x+s*a,(d?yn:y)+h,z+d];
      b.quad([x,road(z)-.18,z],[x,road(z+2)-.18,z+2],q(0,.08,2),q(0,.08,0),brick,9,.86,(yn-road(z)+.15)/2);
      b.quad(q(0,.063,2),q(0,.063,0),q(i?.6:1.4,.015,0),q(i?.6:1.4,.015,2),0xddd5cc,10,2,.44);
      b.quad(q(-.058,.082,0),q(-.058,.082,2),q(-.058,.219,2),q(-.058,.219,0),brick,10,1,.08);
      b.quad(q(-.058,.219,0),q(-.058,.219,2),q(.367,.219,2),q(.367,.219,0),0xe9dfd1,10,1,.218);
      if(j<16){
        rod(q(.15,.14,0),q(.15,1.21,0),.048);
        for(let h of [.45,.85,1.185])rod(q(.15,h,0),q(.15,h,2),h>1?.041:.026);
        if(j===15)rod(q(.15,.153,2),q(.15,1.21,2),.048)
      }
      if(j===17)b.box(x+s*.148,2.863,116,.387,.234,.11,brick);
    }
  }
  // Inset roll-up door with weather strip and corner protectors.
  b.box(97.4,2.224,79.644,8.747,4.23,.77,0xf4dfcc,9,2.335);
  b.box(97.4,1.808,80.11,6.49,3.43,.37,0x3b3832);
  for(let i=0;i<18;i++)b.box(97.4,.372+i*.168,80.305,6.23,.154,.025,0x6f7476);
  for(let x of [93.78,101.05])b.cyl(x,.86,81.117,.097,1.286,0xe4b12e,9);
  for(let z=80;z<116;z+=2){
    b.quad([west,road(z)+.025,z],[west,road(z+2)+.025,z+2],[east,road(z+2)+.025,z+2],[east,road(z)+.025,z],0xd3ccbf,3,2,.5);
  }
  for(let x of [93.57,101.25])rod([x,3.86,79.726],[x,5.424,79.726],.047);
  for(let y of [4.621,4.995,5.411])rod([93.57,y,79.726],[101.25,y,79.726],.032);
  const m=b.mesh(light.solid);m.name='Alumni Park service entrance';scene.add(m)
}
