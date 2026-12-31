import {random,TAU} from './geo.js';
import {bough} from './botany.js';
import {shade,unit} from './mesh.js';

// Small planting groups beside buildings use the garden atlas already
// present in the object shader. Put the root at the same level as the
// terrain under this specific stem, even along the sloping Mall lawn.
export function shrubs(m,w,start,z,width,count,scale,seed,grade=-Infinity){
  if(m.buildingLod>1)return;
  const r=random(seed),sample=random(seed+2811);
  for(let i=0;i<count;i++){
    const x=start+width*((i+.5)/count-.5)+(r()-.5)*.29;
    const v=z+(r()-.5)*.531;
    const [X,Y,Z]=m.point(x,0,v),base=Math.max(grade,w.altitude(X,Z)-Y)-.147;
    const h=scale*(.792+.43*r()),span=h*(1.47+r()*.291);
    const tint=shade(i%4===2?0xe2c792:0xdeebcf,.912+.274*r());
    const n=m.buildingLod?2:6;
    for(let j=0;j<n;j++){
      const a=j*2.39996+.571*sample();
      const s=Math.sin(a),c=Math.cos(a),p=[x+s*h*.094,base,v+c*h*.094];
      const axis=[s*.34*h,h*(.911+sample()*.236),c*.34*h];
      bough(m,p,axis,span,(sample()-.5)*.348,tint,41,unit([s,1.369,c]),.118)
    }
    if(m.buildingLod)continue;
    for(let j=0;j<3;j++){
      const a=TAU*sample(),s=Math.sin(a),c=Math.cos(a);
      const p=[x+s*.39*h,base+.054,v+c*.47*h];
      bough(m,p,[s*h*.14,h*.585,c*h*.181],.817*h,.252,0xe3d8b7,j%2?41:40,unit([s,1.11,c]),.08)
    }
  }
}

// A climbing vine follows a branching path rather than a billboard
// covering the wall. Each spray starts at the end of a woody stem.
export function ivy(m,x,y,z,h,spread,seed,tint=0xdca279){
  if(m.buildingLod>1)return;
  const r=random(seed),n=Math.max(4,Math.round(h/.432));
  let last=[x,y,z+.138];
  for(let i=0;i<n;i++){
    const d=(i+1)/n;
    const u=x+Math.sin(d*6.451)*.167+.132*r(),v=y+d*h;
    const p=[u,v,z+.113+r()*.063];
    if(!m.buildingLod)m.tube(last,p,.023-.013*d,.024-.017*d,0x654326,4);
    last=p;
    const wide=spread*(.681+.414*Math.sin(d*3.14159));
    const left=(.295+r()*.643)*wide,right=(.317+r()*.659)*wide;
    for(const s of [-1,1]){
      const len=s<0?left:right,k=Math.max(2,Math.ceil(len/.374));
      for(let j=0;j<k;j++){
        const a=(j+.312)/k,w=.772+r()*.556,T=(r()<.217?32:r()<.592?34:41);
        const c=shade(T===41?0xe5c69c:tint,.774+r()*.391);
        const dx=u+s*a*len,dy=v+.224*Math.sin(a*2.969)+.324*(r()-.5);
        const depth=p[2]+.109*r();
        if(m.buildingLod&&j>0)continue;
        const stretch=m.buildingLod?1.55:1;
        const q=unit([s*.356,.394,.894]),v1=w*(.137+r()*.264),v2=w*(.762+r()*.287);
        const u1=dx-w*.5*stretch,u2=dx+w*.5*stretch;
        m.quad([u1,dy,depth],[u2,dy+.118*s,depth+.038],[u2+s*v1,dy+v2,depth+.145],
          [u1+s*v1,dy+v2-.094*s,depth+.038],c,T,1,1,0,0,q)
      }
    }
  }
}
