// Geometry of a big building, from the same plan data the visitor walks on.
// One mesh for every zone and finish. Large faces are split into a grid, so
// light can live in the vertices. Runs in Node too, where scripts/venue-bake.mjs
// needs the same vertices in the same order: no canvas and no random numbers.
import {Color} from 'three';
import {FINISHES,SHEET} from './venue-finish.js';
import {VenuePlan,bounds,covers,spans} from './venue-plan.js';

const RAD=Math.PI/180,STEP=.95,none=[];
// Cuts along one side: required marks, a finer grid beside them, then the rest.
// corners keeps the finer grid to both ends, where a wall meets another.
export function cuts(from,to,marks=none,step=STEP,fine=[.11,.42],corners=false){
  const list=[from,to,...marks.filter(m=>m>from+.02&&m<to-.02)].sort((a,b)=>a-b).filter((m,i,a)=>!i||m-a[i-1]>.02);
  const out=[];
  for(let i=0;i<list.length-1;i++){
    const a=list[i],b=list[i+1],room=b-a;
    const near=room>2.2?fine:room>1?fine.slice(0,1):none;
    const inner=[a,...corners&&i?none:near.map(f=>a+f),...corners&&i<list.length-2?none:near.map(f=>b-f).reverse(),b];
    for(let j=0;j<inner.length-1;j++){
      const n=Math.max(1,Math.ceil((inner[j+1]-inner[j])/step-.15));
      for(let k=0;k<n;k++)out.push(inner[j]+(inner[j+1]-inner[j])*k/n)
    }
  }
  out.push(list.at(-1));
  return out
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
const along=(p,a,s,b,t)=>[p[0]+a[0]*s+b[0]*t,p[1]+a[1]*s+b[1]*t,p[2]+a[2]*s+b[2]*t];

// A building module exports its plan and, if it has special pieces, furnish(b).
export function assemble({plan,furnish}){
  const walk=new VenuePlan(plan),b=new VenueBuilder(plan,walk).shell();
  furnish?.(b,walk);
  return b.end()
}

export class VenueBuilder{
  constructor(plan,walk){
    this.plan=plan;this.walk=walk;this.parts=new Map();this.signs=[];this.zone='room';this.glow=0;this.up=0;
    this.colors=new Map();this.shelf={x:0,y:0,h:0}
  }
  // Special pieces give heights above the floor of their level.
  in(zone,level=0){this.zone=zone||'room';this.up=this.plan.levels[level].y;return this}
  // The plan counts from the ground floor, which may lie above the lowest level.
  at(zone){this.zone=zone||'room';this.up=0;return this}
  rgb(paint){
    if(paint==null)return [1,1,1];
    if(!this.colors.has(paint)){const c=new Color(paint);this.colors.set(paint,[c.r,c.g,c.b])}
    return this.colors.get(paint)
  }
  part(mat){
    const k=this.zone+'|'+mat;
    if(!this.parts.has(k))this.parts.set(k,{zone:this.zone,mat,xyz:[],norm:[],uv:[],paint:[],glow:[],idx:[]});
    return this.parts.get(k)
  }
  vertex(p,[x,y,z],n,u,v,c){
    p.xyz.push(x,y+this.up,z);p.norm.push(...n);p.uv.push(u,v);p.paint.push(...c);p.glow.push(this.glow);
    return p.xyz.length/3-1
  }
  // A finish name, or null for plain paint. The paint tints the finish.
  // Cells for which skip(s,t) is true stay open.
  face(mat,paint,p,a,b,us,vs,{skip,uv}={}){
    const part=this.part(mat||'paint'),n=unit(cross(a,b)),c=this.rgb(paint),f=FINISHES[mat],ids=new Map();
    const id=(i,j)=>{
      const k=i*vs.length+j;
      if(!ids.has(k)){
        const [s,t]=[us[i],vs[j]];
        ids.set(k,this.vertex(part,along(p,a,s,b,t),n,...uv?uv(s,t):f?[s/f.size[0],t/f.size[1]]:[0,0],c))
      }
      return ids.get(k)
    };
    for(let i=0;i<us.length-1;i++)for(let j=0;j<vs.length-1;j++){
      if(skip?.((us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2))continue;
      const q=[id(i,j),id(i+1,j),id(i+1,j+1),id(i,j+1)];
      // Turn the diagonal every other cell, so light fades evenly.
      if((i+j)%2)part.idx.push(q[0],q[1],q[2],q[0],q[2],q[3]);
      else part.idx.push(q[0],q[1],q[3],q[1],q[2],q[3])
    }
  }
  // {mat,paint} over the whole box. Small boxes have one cell on each side, long
  // thin ones may ask for cells of a given length.
  box(paint,x,y,z,w,h,d,{turn=0,mat,sides='news+-',tilt=0,cell}={}){
    const c=Math.cos(turn*RAD),s=Math.sin(turn*RAD),k=Math.cos(tilt*RAD),l=Math.sin(tilt*RAD);
    const X=[c*k,l,s*k],Y=[-c*l,k,-s*l],Z=[-s,0,c],o=[x,y,z];
    const put=(side,n,a,b,p,q,r)=>{
      if(!sides.includes(side))return;
      const at=along(along(o,n,p/2,a,-q/2),b,-r/2,b,0);
      // Bars and beams have no room for shadows at their edges.
      const split=(l,other)=>cell?cuts(0,l,none,cell,none):l<=1.3?[0,l]:other<.35?cuts(0,l,none,2.2,none):cuts(0,l);
      this.face(mat,paint,at,a,b,split(q,r),split(r,q))
    };
    const neg=v=>v.map(i=>-i);
    put('s',Z,X,Y,d,w,h);put('n',neg(Z),neg(X),Y,d,w,h);
    put('e',X,neg(Z),Y,w,d,h);put('w',neg(X),Z,Y,w,d,h);
    put('+',Y,X,neg(Z),h,w,d);put('-',neg(Y),X,Z,h,w,d)
  }
  // A round bar between two points, or a tapered one.
  rod(paint,a,b,r,{n=6,r2=r,caps=false,long=1.4}={}){
    const d=unit(b.map((x,i)=>x-a[i])),length=Math.hypot(...b.map((x,i)=>x-a[i]));
    const u=unit(cross(d,Math.abs(d[1])<.9?[0,1,0]:[1,0,0])),v=cross(d,u),part=this.part('paint'),c=this.rgb(paint);
    const rows=Math.max(1,Math.ceil(length/long)),first=part.xyz.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<n;i++){
      const q=i/n*2*Math.PI,m=along([0,0,0],u,Math.cos(q),v,Math.sin(q)),t=j/rows,R=r+(r2-r)*t;
      this.vertex(part,along(along(a,d,length*t,m,R),m,0,m,0),m,0,0,c)
    }
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const k=first+j*n+i,l=first+j*n+(i+1)%n;part.idx.push(k,l,k+n,l,l+n,k+n)
    }
    if(caps)for(const [p,s,R] of [[a,-1,r],[b,1,r2]]){
      const m=d.map(x=>x*s),o=this.vertex(part,p,m,0,0,c);
      for(let i=0;i<=n;i++){
        const q=i/n*2*Math.PI;
        this.vertex(part,along(p,u,Math.cos(q)*R,v,Math.sin(q)*R),m,0,0,c);
        if(i)part.idx.push(o,...s>0?[o+i,o+i+1]:[o+i+1,o+i])
      }
    }
  }
  // A flat polygon with openings at height y. Axis-aligned edges become grid
  // lines, slanted ones are cut from their cells.
  // step is the size of a cell, for a large or far surface that needs fewer.
  sheet(mat,paint,{poly,holes=none,y,step},up=true,marks=[none,none]){
    const part=this.part(mat||'paint'),c=this.rgb(paint),f=FINISHES[mat],[a,b,e,d]=bounds(poly);
    const lines=[[...marks[0]],[...marks[1]]],slant=[];
    for(const ring of [poly,...holes])ring.forEach((p,i)=>{
      const q=ring[(i+1)%ring.length];
      if(Math.abs(p[0]-q[0])<1e-4)lines[0].push(p[0]);
      else if(Math.abs(p[1]-q[1])<1e-4)lines[1].push(p[1]);
      else slant.push([p,q])
    });
    const edge=step?none:undefined,us=cuts(a,e,lines[0],step,edge),vs=cuts(b,d,lines[1],step,edge),ids=new Map(),n=[0,up?1:-1,0];
    const id=([u,v])=>{
      const k=Math.round(u*2000)+'/'+Math.round(v*2000);
      if(!ids.has(k)){
        ids.set(k,this.vertex(part,[u,y,v],n,f?u/f.size[0]:0,f?v/f.size[1]:0,c))
      }
      return ids.get(k)
    };
    const shape={poly,holes},tri=(p,q,r)=>part.idx.push(p,...up?[r,q]:[q,r]);
    for(let i=0;i<us.length-1;i++)for(let j=0;j<vs.length-1;j++){
      const [l,m,r,s]=[us[i],vs[j],us[i+1],vs[j+1]];
      const cut=slant.some(([p,q])=>Math.max(p[0],q[0])>l&&Math.min(p[0],q[0])<r&&Math.max(p[1],q[1])>m&&Math.min(p[1],q[1])<s);
      if(!cut){
        if(!covers(shape,(l+r)/2,(m+s)/2))continue;
        const q=[id([l,m]),id([r,m]),id([r,s]),id([l,s])];
        if((i+j)%2){tri(q[0],q[1],q[2]);tri(q[0],q[2],q[3])}
        else{tri(q[0],q[1],q[3]);tri(q[1],q[2],q[3])}
        continue
      }
      this.strips([poly,...holes],shape,[l,m,r,s],(...k)=>{const t=k.map(id);if(new Set(t).size>2)tri(...t)})
    }
  }
  // A cell with slanted edges in it: upright strips without a corner
  // inside, each cut where an edge crosses it.
  strips(rings,shape,[l,m,r,s],tri){
    const edges=rings.flatMap(ring=>ring.map((p,i)=>[p,ring[(i+1)%ring.length]])).filter(([p,q])=>Math.abs(p[0]-q[0])>1e-6);
    const at=([p,q],x)=>p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]),xs=[l,r];
    for(const [p,q] of edges)for(const x of [p[0],...[m,s].map(y=>p[0]+(q[0]-p[0])*(y-p[1])/(q[1]-p[1]))])
      if(x>l&&x<r&&x>=Math.min(p[0],q[0])&&x<=Math.max(p[0],q[0]))xs.push(x);
    xs.sort((a,b)=>a-b);
    for(let i=1;i<xs.length;i++){
      const [a,b]=[xs[i-1],xs[i]],x=(a+b)/2,hold=y=>Math.min(s,Math.max(m,y));
      if(b-a<1e-5)continue;
      const cut=edges.filter(([p,q])=>Math.min(p[0],q[0])<x&&Math.max(p[0],q[0])>x).map(e=>[at(e,x),hold(at(e,a)),hold(at(e,b))])
        .filter(([y])=>y>m&&y<s).sort((a,b)=>a[0]-b[0]);
      const list=[[m,m,m],...cut,[s,s,s]];
      for(let j=1;j<list.length;j++){
        const [p,q]=[list[j-1],list[j]];
        if(q[0]-p[0]<1e-5||!covers(shape,x,(p[0]+q[0])/2))continue;
        tri([a,p[1]],[b,p[2]],[b,q[2]]);tri([a,p[1]],[b,q[2]],[a,q[1]])
      }
    }
  }
  // Painted lines lie a few millimeters above the floor.
  // down faces the floor, for a strip of light under a ceiling.
  line(paint,points,w,y,{mat,closed,down}={}){
    const part=this.part(mat||'paint'),c=this.rgb(paint),n=points.length,up=[0,down?-1:1,0];
    const list=[];
    for(let i=0;i<n-(closed?0:1);i++){
      const [p,q]=[points[i],points[(i+1)%n]],l=Math.hypot(q[0]-p[0],q[1]-p[1]),k=Math.max(1,Math.round(l/1.2));
      for(let j=0;j<k;j++)list.push([p[0]+(q[0]-p[0])*j/k,p[1]+(q[1]-p[1])*j/k])
    }
    if(!closed)list.push(points[n-1]);
    const m=list.length,first=part.xyz.length/3;
    const side=(i,j)=>{const p=list[i],q=list[j],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return [-(q[1]-p[1])/l,(q[0]-p[0])/l]};
    list.forEach((p,i)=>{
      const a=closed||i?side((i+m-1)%m,i):side(0,1),b=closed||i<m-1?side(i,(i+1)%m):a;
      const t=[a[0]+b[0],a[1]+b[1]],g=w/Math.max(.5,(t[0]*t[0]+t[1]*t[1])/2);
      const s=!closed&&(i===0||i===m-1)?w/2*(i?1:-1):0;
      for(const k of [-1,1])this.vertex(part,[p[0]+t[0]*g/2*k+(s?a[1]*s:0),y,p[1]+t[1]*g/2*k-(s?a[0]*s:0)],up,0,0,c)
    });
    for(let i=0;i<m-(closed?0:1);i++){
      const a=first+2*i,b=first+2*((i+1)%m),k=down?1:0;part.idx.push(a+k,a+1-k,b+k,b+k,a+1-k,b+1-k)
    }
  }
  // Crisp lettering. All signs of a building share one picture. Options go to
  // drawSigns: text, sub, bg, fg, font, draw(c,w,h). yaw is where it faces.
  sign(x,y,z,w,h,yaw,options){
    const k=Math.min(options.px||300,1000/w),pw=Math.ceil(w*k),ph=Math.ceil(h*k),s=this.shelf;
    // Equal signs, such as those of restrooms, share one place on the sheet.
    const name=options.draw?null:JSON.stringify([options,pw,ph]);
    let at=this.signs.find(q=>name&&q.name===name)?.at;
    if(!at){
      if(s.x+pw+8>SHEET){s.x=0;s.y+=s.h+8;s.h=0}
      at=[s.x+4,s.y+4,pw,ph];
      s.x+=pw+8;s.h=Math.max(s.h,ph);
      if(s.y+ph+8>SHEET)throw Error('The sign sheet is full.');
      this.signs.push({...options,name,at})
    }
    const r=yaw*RAD,a=[-Math.cos(r),0,-Math.sin(r)],p=along([x,y-h/2,z],a,-w/2,a,0);
    this.face('signs',null,p,a,[0,1,0],w>1.3?cuts(0,w):[0,w],[0,h],
      {uv:(u,v)=>[(at[0]+pw*u/w)/SHEET,1-(at[1]+ph*(1-v/h))/SHEET]})
  }

  // Everything in the plan. Special pieces come from the building itself.
  shell(){
    const {plan}=this,top=p=>this.walk.height(p);
    for(const f of plan.floors){
      const y=top(f),inner=this.marks(f);
      this.at(f.zone).sheet(f.finish,f.paint,{...f,y},true,inner);
      if(f.ceiling){
        const c=f.ceiling;
        this.sheet(c.finish,c.paint??(c.finish?null:0xf2f1ec),{poly:f.poly,holes:c.holes??f.holes,y:y+c.h,step:c.step},false,inner)
      }
      // The cut edge of the slab around an opening. f.bare lists the middle of
      // edges to leave out, where the opening runs up to a wall of glass.
      const edge=(p,q)=>!f.bare?.some(([u,v])=>Math.hypot((p[0]+q[0])/2-u,(p[1]+q[1])/2-v)<.3);
      for(const ring of f.holes||none)this.fascia(ring,y,f.slab??.4,f.edge??0xeeece6,false,edge)
    }
    for(const c of plan.ceilings||none)this.at(c.zone).sheet(c.finish,c.paint??(c.finish?null:0xf2f1ec),{...c,y:top(c)},false);
    for(const w of plan.walls||none)this.wall(w);
    for(const r of plan.rails||none)this.rail(r.path.map(([x,z])=>[x,top(r),z]),r);
    for(const c of plan.columns||none){
      const y=top(c),h=c.h??this.walk.rise(c.level);
      this.at(c.zone);
      if(c.r)this.rod(c.paint??0xf0efeb,[c.u,y,c.v],[c.u,y+h,c.v],c.r,{n:18,long:1.1});
      else this.box(c.paint??0xf0efeb,c.u,y+h/2,c.v,c.w,h,c.d,{turn:c.turn,sides:'news'})
    }
    for(const s of plan.stairs||none)this.stair(s);
    for(const l of plan.lamps||none)this.lamp(l,top(l));
    return this
  }
  // Walls that stand on a floor darken it along both of their sides.
  marks(f){
    const lines=[[],[]];
    for(const w of this.plan.walls||none)if((w.level||0)===(f.level||0))for(const {a,b} of spans(w)){
      const axis=Math.abs(a[0]-b[0])<1e-4?0:Math.abs(a[1]-b[1])<1e-4?1:2,t=(w.t??.2)/2+.02;
      const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      if(axis<2&&covers(f,mid[0]+.01,mid[1]+.01))lines[axis].push(a[axis]-t,a[axis]+t)
    }
    return lines
  }
  fascia(ring,y,h,paint,out=false,keep){
    const turn=ring.reduce((s,p,i)=>{const q=ring[(i+1)%ring.length];return s+p[0]*q[1]-q[0]*p[1]},0)>0!==out;
    ring.forEach((p,i)=>{
      let q=ring[(i+1)%ring.length];
      if(keep&&!keep(p,q))return;
      if(!turn)[p,q]=[q,p];
      const l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=[(q[0]-p[0])/l,0,(q[1]-p[1])/l];
      this.face(null,paint,[p[0],y-h,p[1]],a,[0,1,0],cuts(0,l),[0,h])
    })
  }
  wall(w){
    const y=this.walk.height(w),h=w.h??this.walk.rise(w.level),t=w.t??.2,up=[0,1,0],all=spans(w);
    // Miter the corners of a path: each side is longer or shorter than the axis.
    const bend=(i,end)=>{
      const j=w.closed?(i+(end?1:all.length-1))%all.length:i+(end?1:-1),o=all[j];
      if(!o)return 0;
      const [p,q]=end?[all[i].d,o.d]:[o.d,all[i].d],s=p[0]*q[1]-p[1]*q[0],c=p[0]*q[0]+p[1]*q[1];
      return Math.abs(s)<.01?0:t/2*s/(1+c)
    };
    all.forEach(({a,d,length:l,open},i)=>{
      const D=[d[0],0,d[1]],from=bend(i,false),to=bend(i,true);
      const edges=open.flatMap(o=>[o.at-o.w/2,o.at+o.w/2]),rows=open.flatMap(o=>[o.y0||0,o.y1??h]);
      const skip=(s,v)=>open.some(o=>Math.abs(s-o.at)<o.w/2&&v>(o.y0||0)&&v<(o.y1??h));
      // The left of the path is the front, the right is the back.
      for(const back of [false,true]){
        // front:false or back:false leaves a side out that nobody sees.
        if((back?w.back:w.front)===false)continue;
        const s=back&&w.back?{base:w.base,...w.back}:w,k=back?1:-1,O=[a[0]-d[1]*t/2*k,y,a[1]+d[0]*t/2*k];
        // Each side runs left to right for whoever looks at it.
        const A=D.map(x=>x*k),grow=[back?from:-from,back?l-to:l+to],flip=x=>back?x:l-x;
        const start=along(O,D,back?0:l,up,0),us=cuts(Math.min(...grow.map(flip)),Math.max(...grow.map(flip)),edges.map(flip),w.step,[.11,.42],true);
        this.at(s.zone||w.zone);
        const bands=[...s.bands||none,{y0:0,y1:h}];
        const levels=[...new Set([0,h,...(s.bands||none).flatMap(b=>[b.y0,b.y1])])].sort((p,q)=>p-q);
        for(let j=0;j<levels.length-1;j++){
          const mid=(levels[j]+levels[j+1])/2,band=bands.find(b=>mid>b.y0&&mid<b.y1);
          const look=band.paint!=null||band.finish?band:s;
          this.face(look.finish,look.paint??(look.finish?null:0xf3f1ec),start,A,up,us,
            cuts(levels[j],levels[j+1],rows,w.step,[.11,.42],true),{skip:(u,v)=>skip(flip(u),v)})
        }
        if(s.base!==false&&!w.y)for(const [p,q] of solid(l,open.filter(o=>!o.y0)))
          this.box(s.base??0x3b3e44,...along(along(O,D,(p+q)/2,[-d[1]*k,0,d[0]*k],.008),up,.05,up,0),q-p,.1,.016,
            {turn:Math.atan2(d[1],d[0])/RAD,sides:back?'s+':'n+'})
      }
      this.at(w.zone);
      // Ceilings and slabs end at the middle of a wall. A wall that hangs over an
      // opening closes the rest from below.
      if(w.y||w.under){
        const N=[-d[1],0,d[0]];
        this.face(null,w.paint??0xf3f1ec,along([a[0],y+.004,a[1]],N,-t/2,N,0),D,N,cuts(0,l,none,w.step),[0,t])
      }
      for(const o of open)this.opening(o,{a,D,y,t,h,w});
      if(w.cap)this.box(w.cap,...along([a[0],y+h+.02,a[1]],D,l/2,D,0),l+t,.04,t+.04,{turn:Math.atan2(d[1],d[0])/RAD})
    })
  }
  opening(o,{a,D,y,t,h,w}){
    const low=o.y0||0,high=o.y1??h,up=[0,1,0],turn=Math.atan2(D[2],D[0])/RAD,trim=o.trim??0xdedcd6;
    const at=(s,v)=>along([a[0],y,a[1]],D,s,up,v),l=o.at-o.w/2,r=o.at+o.w/2,N=[-D[2],0,D[0]];
    // Lining of the cut through the wall. Where two walls of one side each meet
    // back to back, one of them draws it.
    if(o.lining!==false){
      for(const [s,k] of [[l,1],[r,-1]])
        this.face(null,trim,along(at(s,low),N,k*t/2,N,0),N.map(x=>-x*k),up,[0,t],cuts(0,high-low,none,2.2,none));
      if(high<h-.01)this.face(null,trim,along(at(l,high),N,-t/2,N,0),D,N,cuts(0,o.w,none,2.2,none),[0,t]);
      if(low>0)this.face(null,trim,along(at(l,low),N,-t/2,N,0),N,D,[0,t],cuts(0,o.w,none,2.2,none))
    }
    if(!o.kind)return;
    const frame=o.frame??(w.frame??0x33373d),bar=(s,v,p,q,sides)=>this.box(frame,...at(s,v),p,q,.1,{turn,sides,cell:2.8});
    const door=o.kind==='door',f=door?.09:.06,n=Math.max(1,Math.round(o.w/(o.mull??(door?1.1:1.6))));
    for(let i=0;i<=n;i++)bar(l+f/2+(o.w-f)*i/n,(low+high)/2,f,high-low,'news');
    for(const v of [low+f/2,high-f/2,...(o.bars||none)])bar(o.at,v,o.w,f,'ns+-');
    if(door)for(let i=0;i<n;i++)for(const k of [-1,1])
      this.box(0xc9ccd0,...along(at(l+(i+.5)*o.w/n,1.03),N,k*.085,N,0),o.w/n-.3,.05,.03,{turn});
    this.pane(at(l,low),D,up,o.w,high-low,o.tint)
  }
  pane(p,a,b,w,h,tint=0xa9c4cc){this.face('glass',tint,p,a,b,cuts(0,w,none,2,none),cuts(0,h,none,2,none))}
  // Along 3D points, so the same rail climbs a stair.
  // kind solid is a white wall of hand height. gap is the space between bars.
  rail(path,{kind='glass',h=1.07,zone,paint=0x3a3e45,top=0xc4935a,post=1.5,gap=.115}={}){
    if(zone)this.at(zone);
    for(let i=0;i<path.length-1;i++){
      const [p,q]=[path[i],path[i+1]],flat=Math.hypot(q[0]-p[0],q[2]-p[2]),n=Math.max(1,Math.round(flat/post));
      const at=(t,v)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t+v,p[2]+(q[2]-p[2])*t];
      if(kind==='solid'){
        const l=Math.hypot(flat,q[1]-p[1]),a=q.map((x,k)=>(x-p[k])/l),n=[-(q[2]-p[2])/flat*.07,(q[0]-p[0])/flat*.07];
        for(const k of [-1,1])
          this.face(null,0xf3f1ec,[...(k>0?p:q)].map((x,i)=>x+[n[0]*k,-.35,n[1]*k][i]),a.map(x=>x*k),[0,1,0],cuts(0,l),cuts(0,h+.35));
        this.face(null,0xf3f1ec,[p[0]+n[0],p[1]+h,p[2]+n[1]],a,[-n[0]/.07,0,-n[1]/.07],cuts(0,l),[0,.14]);
        for(const [e,k,end] of [[p,1,!i],[q,-1,i===path.length-2]])if(end)
          this.face(null,0xf3f1ec,[e[0]-n[0]*k,e[1]-.35,e[2]-n[1]*k],[n[0]*k/.07,0,n[1]*k/.07],[0,1,0],[0,.14],[0,h+.35]);
        continue
      }
      this.rod(top,at(0,h),at(1,h),.032,{n:8});
      for(let j=i?1:0;j<=n;j++)this.rod(paint,at(j/n,-.06),at(j/n,h-.02),.019,{n:5});
      if(kind==='bars'){
        this.rod(paint,at(0,.09),at(1,.09),.014,{n:5});
        const m=Math.round(flat/gap);
        for(let j=1;j<m;j++)this.bar(paint,at(j/m,.09),at(j/m,h-.02),[(q[0]-p[0])/flat*.008,(q[2]-p[2])/flat*.008])
      }else{
        const a=[(q[0]-p[0])/flat,(q[1]-p[1])/flat,(q[2]-p[2])/flat];
        this.pane(at(0,.1),a,[0,1,0],flat,h-.19)
      }
    }
  }
  // One flat bar of a rail, seen from both sides: four vertices.
  bar(paint,a,b,[x,z]){
    const part=this.part('paint'),c=this.rgb(paint),n=unit([-z,0,x]),first=part.xyz.length/3;
    for(const p of [a,b])for(const k of [-1,1])this.vertex(part,[p[0]+x*k,p[1],p[2]+z*k],n,0,0,c);
    part.idx.push(first,first+1,first+3,first,first+3,first+2,first,first+3,first+1,first,first+2,first+3)
  }
  // rail is 'glass', 'bars', 'solid', false, or 1 or -1 for one side. look holds
  // more options for the rails, such as paint and gap.
  stair({runs,landings=none,w=1.8,zone,rail='glass',kind=rail===1||rail===-1?'glass':rail,paint=0xd8d5cd,finish,sides=0xf1f0ec,nose=0x4a4d52,ramp,top,look}){
    const rails={kind,zone,h:1,top,...look};
    this.at(zone);
    for(const {a,b,y0,y1} of runs){
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/length,(b[1]-a[1])/length],turn=Math.atan2(d[1],d[0])/RAD;
      const n=Math.max(2,Math.round((y1-y0)/.165)),go=length/(n-1),up=(y1-y0)/n;
      const at=(s,v,t=0)=>[a[0]+d[0]*s-d[1]*t,v,a[1]+d[1]*s+d[0]*t];
      const long=Math.hypot(length,y1-y0),A=[d[0]*length/long,(y1-y0)/long,d[1]*length/long],B=[-d[1],0,d[0]];
      if(ramp)this.face(finish,paint,at(0,y0,w/2),A,B.map(x=>-x),cuts(0,long),cuts(0,w));
      else for(let i=0;i<n;i++){
        const y=y0+(i+1)*up,s=i*go;
        this.box(sides,...at(s+.012,y-up/2-.02),.024,up-.04,w,{turn,sides:'w'});
        if(i===n-1)continue;
        this.box(paint,...at(s+go/2-.012,y-.022),go+.025,.044,w,{turn,mat:finish,sides:'nsw+'});
        this.box(nose,...at(s+.008,y+.001),.045,.004,w-.04,{turn,sides:'+'})
      }
      // Stringers and the slanted underside.
      const tilt=Math.atan2(y1-y0,length)/RAD;
      if(ramp!=='floor'){
        for(const k of [-1,1])this.box(sides,...at(length/2,(y0+y1)/2-.06,k*(w/2+.02)),long,.34,.05,{turn,tilt});
        this.face(null,sides,at(0,y0-.2,-w/2),A,B,cuts(0,long),cuts(0,w))
      }
      if(rail)for(const k of rail===1||rail===-1?[rail]:[-1,1])this.rail([at(0,y0+.04,k*(w/2+.03)),at(length,y1+.04,k*(w/2+.03))],rails)
    }
    for(const l of landings){
      this.sheet(finish,paint,l);
      this.sheet(null,sides,{...l,y:l.y-.25},false);
      this.fascia(l.poly,l.y,.25,sides,true);
      if(rail&&l.rail!==false)this.landing(l,runs,w,rails)
    }
  }
  // A rail on every side of a landing that no flight meets.
  landing({poly,y},runs,w,rails){
    poly.forEach((p,i)=>{
      const q=poly[(i+1)%poly.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]),d=[(q[0]-p[0])/l,(q[1]-p[1])/l];
      const gaps=runs.flatMap(r=>[r.a,r.b]).filter(e=>Math.abs((e[0]-p[0])*d[1]-(e[1]-p[1])*d[0])<.05)
        .map(e=>(e[0]-p[0])*d[0]+(e[1]-p[1])*d[1]).filter(s=>s>0&&s<l).map(at=>({at,w}));
      for(const [s,t] of solid(l,gaps))if(t-s>.3)
        this.rail([[p[0]+d[0]*s,y,p[1]+d[1]*s],[p[0]+d[0]*t,y,p[1]+d[1]*t]],rails)
    })
  }
  // kind: panel in a ceiling, a round disc of diameter w, line or bay on a rod,
  // or hidden for a baked light source tucked inside a custom 3D fixture.
  lamp({u,v,w=.6,d=1.2,kind='panel',zone,up=.8,tint=0xfff4e4,bright=3.2,drop},y){
    if(kind==='hidden')return;
    this.at(zone);
    if(kind==='disc')return this.disc([u,y,v],w/2,tint,bright,drop);
    const case_=kind==='bay'?.16:.08,paint=0xb9bcc0;
    // Nobody sees the case of a lamp that is flush with the ceiling.
    if(kind!=='panel')this.box(paint,u,y+case_/2+.004,v,w+.05,case_,d+.05,{sides:'news+',cell:3});
    this.glow=bright;
    this.face(null,tint,[u-w/2,y,v-d/2],[1,0,0],[0,0,1],[0,w],[0,d]);
    this.glow=0;
    if(kind==='line'||kind==='bay')for(const k of d>w*2?[-.4,.4]:[0])
      this.rod(0x8d9196,[u,y+case_,v+k*d],[u,y+case_+up,v+k*d],.008,{n:3})
  }

  // A round lamp in a ceiling. With drop it is a can on a rod of that length.
  disc([x,y,z],r,tint,bright,drop){
    const n=r>1?32:10,part=this.part('paint'),c=this.rgb(tint);
    this.rod(0xf1f1ee,[x,y-.004,z],[x,y+(drop?r*1.1:.03),z],r+.03,{n});
    this.glow=bright;
    const first=part.xyz.length/3;
    for(let i=0;i<n;i++)this.vertex(part,[x+r*Math.cos(i/n*2*Math.PI),y,z+r*Math.sin(i/n*2*Math.PI)],[0,-1,0],0,0,c);
    for(let i=1;i<n-1;i++)part.idx.push(first,first+i,first+i+1);
    this.glow=0;
    if(drop)this.rod(0x8d9196,[x,y+r,z],[x,y+drop,z],.012,{n:3})
  }

  // Freeze the arrays. The hash tells the baked light whether it still fits.
  end(){
    const list=[...this.parts.values()].sort((a,b)=>a.zone+a.mat<b.zone+b.mat?-1:1);
    let hash=2166136261,vertices=0,triangles=0;
    for(const p of list){
      p.xyz=new Float32Array(p.xyz);p.norm=new Float32Array(p.norm);p.uv=new Float32Array(p.uv);
      p.paint=new Float32Array(p.paint);p.glow=new Float32Array(p.glow);
      const count=p.count=p.glow.length;
      p.idx=count>65535?new Uint32Array(p.idx):new Uint16Array(p.idx);
      vertices+=count;triangles+=p.idx.length/3;
      // Centimeters survive the last digits that engines round differently.
      for(const x of p.xyz)hash=Math.imul(hash^Math.round(x*100+.0137),16777619);
      hash=Math.imul(hash^p.idx.length,16777619)
    }
    return {plan:this.plan,walk:this.walk,parts:list,signs:this.signs,vertices,triangles,hash:hash>>>0}
  }
}
// The stretches of a side that no opening interrupts.
function solid(length,open){
  const out=[];
  let at=0;
  for(const o of [...open].sort((a,b)=>a.at-b.at)){
    if(o.at-o.w/2-at>.02)out.push([at,o.at-o.w/2]);
    at=o.at+o.w/2
  }
  if(length-at>.02)out.push([at,length]);
  return out
}
