import {Workshop,len} from './rathskeller-frame.js';
import {floor,pose,PublicFloor} from './college-plan.js';
import {printUV,printTone} from './college-prints.js';

// Finish numbers double as the offline light transfer flags. The dry
// surfaces use metre UVs. Book jackets and wayfinding have separate sheets.
export const mat={
  paint:0,ash:1,grain:2,plush:3,carpet:4,quarry:5,block:6,vinyl:7,
  rubber:8,nickel:9,poly:10,drop:11,speckle:12,canvas:13,ink:14,spine:15,
  laminate:16,gloss:17,brick:18,stack:19,serge:20,
  pane:21,inner:22,bulb:23,panel:24,screen:25,lit:26,marker:27,
  cafe:28,cloth:29,shade:30,porcelain:31,page:32,shadeCloth:33,cover:34,
  cap:35,trunk:36,desk:37,vent:38,frond:39,kraft:40,column:41
};
export const C={
  wall:0xb6a38b,band:0x353b3f,grout:0x9b968e,frame:0x33363b,
  sheet:0xc2c1b9,ink:0x29282b,wood:0xd59e56,honey:0xdda865,
  top:0xc1945b,post:0x344b5b,red:0x833844,navy:0x254778,iron:0x393637,
  ivory:0xf2eadb,satin:0xb6b9b9,dark:0x29242a,steel:0x8a8a85
};
export const half=Math.PI*.5,pi=Math.PI,turn=2*pi,sides=[-1,1];
export const fixture=1.8288; // three 2 ft acoustic ceiling tiles
export const radii=[10,9,8,9,21,22,10,10,7,5,6,5,11,9,11,3,11,9,10,4,9,0,0,0,0,0,0,0,23,9,9,10,6,9,9,8,5,16,6,4,9,10];
function shape(x,z,w,d,r,steps){
  const a=w*.5,b=d*.5,ring=[];
  for(let k=0;k<4;k++)for(let j=0;j<=steps;j++){
    const t=(k+j/steps)*half,X=x+(k<2?a-r:r-a),Z=z+(!k||k===3?b-r:r-b);
    const u=Math.sin(t),v=Math.cos(t);
    ring.push([X+r*u,Z+r*v,u,v])
  }
  return ring
}

export class Library extends Workshop{
  constructor(bake=false){
    super(bake);
    this.stage=new PublicFloor();
    this.guestPairs=[];
    this.cups=[];
    this.screens=[];
    this.panes=[];
    this.density=radii
  }
  // One page can be safely culled as soon as the only door to its
  // gallery disappears. Make small batches around individual shelf bays.
  section(id,name){
    this.batch(name);
    this.target.zone=id;
    this.target.glass=false
  }
  pane(x,y,z,w,h,outer=false){
    const [u,v,t]=this.point(x,y,z);
    this.panes.push({u,v,t,w,h,a:this.a,zone:this.target.zone,outer});
    if(v-h*.5<1.93&&v+h*.5>.09)this.block(x,z,w,.057)
  }
  finish(){
    const windows=this.panes;
    this.panes=[];
    for(const zone of new Set(windows.map(p=>p.zone))){
      this.section(zone,'Glazing · '+zone);
      this.target.glass=true;
      for(const {u,v,t,w,h,a,outer,zone:id} of windows){
        if(id!==zone)continue;
        this.at(u,v,t,a,()=>this.face(0,0,0,w,h,0xeaf5fc,outer?mat.pane:mat.inner))
      }
    }
    return this.end()
  }
  seat(h,tableY,room){
    const [x,y,z]=this.origin;
    this.seats.push({...pose(x,z,this.a*180/pi),y:floor+y+h,tableY:floor+y+tableY,room})
  }
  ink(name,x,y,z,w,h,coat=mat.ink,c=printTone[name]){
    const uv=printUV(name);
    this.face(x,y,z,w,h,c,coat,uv);
    // Transom lettering is visible from both rooms. Print on the two
    // faces of one opaque transfer, with separate reading directions.
    if(coat===mat.marker)this.side(x,z-.004,pi,()=>this.face(0,y,0,w,h,c,coat,uv))
  }
  card(name,x,y,z,w,d,coat=mat.ink,c=printTone[name]){
    this.flat(x,y,z,w,d,c,coat,printUV(name))
  }
  // An oblong, turned edge. Flat tops keep continuous table grain whilst
  // rolled upholstery and plastic mouldings have rounded, smooth corners.
  oblong(x,y,z,w,h,d,r,c,f=mat.paint,n=2,bevel=0,cap=true){
    const l=y-h*.5,t=y+h*.5,ring=shape(x,z,w,d,Math.min(r,w*.496,d*.496),n);
    const edge=(p,l,t=0)=>[p[0]-p[2]*t,l,p[1]-p[3]*t];
    for(let i=0;i<ring.length;i++){
      const p=ring[i],q=ring[(i+1)%ring.length],a=edge(p,l),b=edge(q,l),A=edge(p,t-bevel),B=edge(q,t-bevel);
      const P=[p[2],0,p[3]],Q=[q[2],0,q[3]];
      this.quad(a,b,B,A,c,f,[0,l,len(a,b),h-bevel],[P,Q,Q,P]);
      if(bevel){
        const u=edge(p,t,bevel),v=edge(q,t,bevel);
        const uN=[.34*p[2],.94,.34*p[3]],vN=[.34*q[2],.94,.34*q[3]];
        this.quad(A,B,v,u,c,f,undefined,[P,Q,vN,uN])
      }
      if(cap){
        const u=edge(p,t,bevel),v=edge(q,t,bevel);
        this.tri([x,t,z],u,v,c,f,[x,-z,u[0],-u[2],v[0],-v[2]])
      }
    }
  }
  // Extended bearing in the local XY plane. The front can carry a
  // printed graphic facing an approaching visitor.
  pitch(x,y,z,w,h,d,tilt,c,f=mat.poly,art=null,finish=mat.ink){
    const X=w*.5,Y=h*.5,Z=d*.5,g=Math.cos(tilt),s=Math.sin(tilt);
    const v=(u,l,t)=>[x+u,y+l*g-t*s,z+t*g+l*s];
    const p=v(-X,-Y,Z),q=v(X,-Y,Z),r=v(X,Y,Z),t=v(-X,Y,Z);
    const P=v(-X,-Y,-Z),Q=v(X,-Y,-Z),R=v(X,Y,-Z),T=v(-X,Y,-Z);
    if(f===mat.vent){
      // Preserve a normalised coordinate along the visible monitor back.
      this.quad(p,q,r,t,c,f,[0,0,1,1]);
      f=mat.poly
    }else this.quad(p,q,r,t,c,f);
    this.quad(Q,P,T,R,c,f);
    this.quad(P,p,t,T,c,f);this.quad(q,Q,R,r,c,f);
    this.quad(t,r,R,T,c,f);this.quad(P,Q,q,p,c,f);
    if(art){
      const u=X-.011,l=Y-.011,o=Z+.002;
      this.quad(v(-u,-l,o),v(u,-l,o),v(u,l,o),v(-u,l,o),printTone[art],finish,printUV(art))
    }
  }
}
