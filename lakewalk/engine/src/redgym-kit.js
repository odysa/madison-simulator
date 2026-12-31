// Share the Union's chart packing and compact construction buffers. The
// armory has a different room grid, two walkable decks and its own finishes.
import {Workshop,shade,unit,added,crossed} from './rathskeller-frame.js';
import {Circulation,floor,pose} from './redgym-plan.js';

export {shade,unit,added,crossed};
export const pi=Math.PI,tau=pi*2,signs=[-1,1];
export const M={
  plaster:0,oak:1,oakY:2,nickel:3,brick:4,wash:5,carpet:6,hide:7,stone:8,
  brass:9,paint:10,panel:11,walnut:12,planks:13,paper:14,sill:15,
  iron:16,enamel:17,steel:18,wood:19,art:20,window:21,glass:22,
  tube:23,shade:24,red:25,exit:26,pixels:27,maple:28,walnutY:29,rivet:30,
  mat:31,fabric:32,rubber:33,truss:34,fin:35,reeding:36,pottery:37,bond:38,board:39,clock:40
};
export const C={
  chalk:0xe1ded1,white:0xf9f7eb,lime:0xe7ddc2,brick:0xe9cd9f,clay:0xba7159,
  floor:0xc8804b,stair:0xb07447,rail:0x6c3f2a,baluster:0x77462b,panel:0x835033,
  oak:0x965c36,honey:0xbe864c,red:0x8d393a,iron:0x2c3035,black:0x1f2024,
  bronze:0x875a32,nickel:0xa7a59c,steel:0xc9c8c0,brass:0xd4a055,bevel:0xeed3a2,
  arch:0x32485a,edge:0x3e576b,girder:0x5d675e,deck:0x90968a,paper:0xfbfbf0,
  pin:0x91877f,glass:0xb7c9d2,cork:0xb7a184,sill:0xc6b69b,shade:0x656055
};
export const hash=(id,k=1)=>{
  const n=Math.sin(id*47.219+k*151.7)*17292.3814;
  return n-Math.floor(n)
};

export class Armory extends Workshop{
  constructor(bake=false){
    super(bake);
    this.stage=new Circulation();
    this.translucent=[];
    this.slopes=[];
    // In the tall drill hall most samples are seen at a distance. Retain
    // the higher densities at walking height, on stairs and under chairs.
    this.density=[13,15,14,9,9,12,26,15,13,9,8,11,14,5,10,14,7,10,8,24,
      12,0,0,0,0,0,0,0,19,15,6,23,12,9,7,12,9,10,16,14,12]
  }
  seat(h,table,room='msc'){
    const [x,y,z]=this.origin;
    this.seats.push({...pose(x,z,this.a*180/pi,0,floor+y+h),tableY:floor+y+table,room})
  }
  pane(x,y,z,w,h,c=C.glass){
    this.translucent.push([...this.point(x,y,z),this.a,w,h,c])
  }
  meshBack(a,b,c,d){
    this.slopes.push([this.point(...a),this.point(...b),this.point(...c),this.point(...d),0x24252a])
  }
  transom(a,b,h,k,c){
    this.slopes.push([this.point(...a),this.point(...b),
      this.point(b[0],k,b[2]),this.point(a[0],h,a[2]),c])
  }
  end(){
    if(this.translucent.length||this.slopes.length){
      this.batch('Glass');
      for(const [x,y,z,a,w,h,c]of this.translucent){
        this.at(x,y,z,a,()=>this.face(0,0,0,w,h,c,M.glass))
      }
      for(const [a,b,c,d,col]of this.slopes)this.quad(a,b,c,d,col,M.glass);
      this.slopes.length=this.translucent.length=0
    }
    return super.end()
  }
}

// An elongated rectangular section in any plane. The depth axis follows
// 'side'. Avoid coincident end caps where it is welded to other members.
export function beam(m,a,b,width,depth,c,mat,side=[0,0,1],caps=false){
  const axis=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
  const up=unit(crossed(side,axis)),front=crossed(axis,up);
  const point=(p,h,d)=>added(added(p,up,width*h*.5),front,depth*d*.5);
  const p=point(a,-1,1),q=point(b,-1,1),r=point(b,1,1),s=point(a,1,1);
  const P=point(a,-1,-1),Q=point(b,-1,-1),R=point(b,1,-1),S=point(a,1,-1);
  m.quad(p,q,r,s,c,mat);
  m.quad(Q,P,S,R,c,mat);
  m.quad(s,r,R,S,c,mat);
  m.quad(P,Q,q,p,c,mat);
  if(caps){m.quad(P,p,s,S,c,mat);m.quad(q,Q,R,r,c,mat)}
}

// All architectural trim below faces +z. Call inside m.at or m.side to
// turn it onto any wall. A half-round, recessed border has a front lip,
// a curved soffit and an optional outer return.
export function ring(m,x,y,z,r,w,depth,c,f,n=20,a=0,b=pi,back=false){
  const point=(rad,d,t)=>[x+rad*Math.cos(t),y+rad*Math.sin(t),d];
  const R=r+w;
  for(let i=0;i<n;i++){
    const t=a+(b-a)*i/n,u=a+(b-a)*(i+1)/n;
    const p=point(r,z,t),q=point(R,z,t),v=point(R,z,u),h=point(r,z,u);
    m.quad(p,q,v,h,c,f,[0,t*r,w,(u-t)*r]);
    if(depth<=0)continue;
    const P=point(r,z-depth,t),Q=point(R,z-depth,t),V=point(R,z-depth,u),H=point(r,z-depth,u);
    m.quad(P,p,h,H,c,f,[t*r,0,(u-t)*r,depth]);
    if(back){
      m.quad(q,Q,V,v,c,f,[t*R,0,(u-t)*R,depth]);
      m.quad(Q,P,H,V,c,f)
    }
  }
}
export function archField(m,x,y,z,r,top,c,f,count=20){
  for(let i=0;i<count;i++){
    const a=pi*i/count,b=pi*(i+1)/count;
    const l=x+r*Math.cos(b),u=y+r*Math.sin(b),q=x+r*Math.cos(a),v=y+r*Math.sin(a);
    m.quad([l,u,z],[q,v,z],[q,top,z],[l,top,z],c,f,[l,u,q,v,q,top,l,top])
  }
}
export function fan(m,x,y,z,r,c,f,n=20){
  const p=[x,y,z];
  for(let i=0;i<n;i++){
    const a=pi*i/n,b=pi*(i+1)/n;
    const u=x+r*Math.cos(a),v=y+r*Math.sin(a),w=x+r*Math.cos(b),h=y+r*Math.sin(b);
    m.tri(p,[u,v,z],[w,h,z],c,f,[x,y,u,v,w,h])
  }
}
export function frame(m,x,y,z,w,h,b,d,c=C.oak,horizontal=M.oak,vertical=M.oakY){
  for(const s of signs){
    m.box(x+s*(w-b)*.5,y,z,b,h,d,c,vertical,2);
    m.box(x,y+s*(h-b)*.5,z,w-2*b,b,d,c,horizontal,2)
  }
}
// Recessed rectangular rail-and-stile panels.
export function field(m,x,y,z,w,h,c=C.oak){
  m.face(x,y,z,w,h,c,M.oakY);
  frame(m,x,y,z+.013,w,h,.037,.033,shade(c,1.09));
  frame(m,x,y,z+.006,w-.071,h-.071,.016,.019,shade(c,.82))
}
export function nail(m,x,y,z,r=.013,c=C.brass,f=M.brass,count=6){
  m.tube([x,y,z-.002],[x,y,z+r*.79],r,r*.75,c,f,count,true)
}
export function hinge(m,x,y,z,c=C.brass){
  m.cyl(x,y,z,.013,.16,c,M.brass,6);
  for(const s of signs)m.cyl(x,y+s*.071,z,.016,.017,c,M.brass,6)
}
// Side edge, soft bevel and top. Omitting the invisible underside reduces
// the number of light-map islands on thin treads, shelves and table tops.
export function cap(m,x,y,z,w,d,h,c,f=M.oak,b=.008,bottom=false,edge=c){
  const l=x-w*.5,r=x+w*.5,n=z-d*.5,s=z+d*.5;
  const q=[[l,s],[r,s],[r,n],[l,n]];
  const t=[[l+b,s-b],[r-b,s-b],[r-b,n+b],[l+b,n+b]];
  for(let i=0;i<4;i++){
    const [a,j]=q[i],[u,k]=q[(i+1)%4];
    const p=[a,y-b,j],v=[u,y-b,k];
    m.quad([a,y-h,j],[u,y-h,k],v,p,edge,f);
    m.quad(p,v,[t[(i+1)%4][0],y,t[(i+1)%4][1]],[t[i][0],y,t[i][1]],shade(c,1.06),f)
  }
  m.flat(x,y,z,w-2*b,d-2*b,c,f);
  if(bottom)m.quad([l,y-h,n],[r,y-h,n],[r,y-h,s],[l,y-h,s],edge,f)
}
