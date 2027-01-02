// Drawing helpers and surfaces shared by all motorcycles, seen from outside
// (motorcycle.js) and from the seat (motorcycle-cockpit.js). Metres, origin on
// the ground midway between the axles, +z forward, +y up, +x the rider's left,
// the same axes as room-vehicles.js. The measures of each motorcycle are in a
// file of its own, see motorcycle-sport.js.
import * as T from 'three';
import {Batch,rgb,shade,vec,plus,unit,cross} from './mesh.js';
import {TAU,clamp} from './geo.js';
export {gripRadius} from './motorcycle-frame.js';

// Moving groups. The vertex shader has one transform for each of them. front is only the wheel,
// steer is all that turns with the bars.
export const joints={body:0,front:1,rear:2,head:3,steer:4};
// Surface numbers read by the shaders. chrome is a mirror when its tint is
// bright, brushed when it is grayer. steel is dull bare metal. A brake lamp
// with a light tint has clear glass with a red core. A bright disc has fewer
// and smaller holes than a gray one.
export const paint=1,plastic=2,metal=3,rubber=4,steel=5,lamp=6,brake=7,amber=8,vinyl=9,fins=10,
  disc=11,plate=12,chain=13,shellPaint=14,mirror=15,clear=16,visor=17,tread=18,crown=19,rim=20,chrome=21;
export const lime=0x6ed24b,slate=0x4b4a4e;
export const black=0x222326,bright=0xb9bcbd,pipe=0x86735a;

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const flip=p=>[-p[0],p[1],p[2]];
export const curve=(a,b,c,d,t)=>a.map((_,i)=>.5*(2*b[i]+(c[i]-a[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t*t
  +(3*b[i]-a[i]-3*c[i]+d[i])*t*t*t));

export class Shape extends Batch{
  joints=[];
  // Everything drawn by make() moves with one joint.
  on(joint,make){
    const from=this.tile.length;make(this);
    this.joints.push([from,this.tile.length,joint]);return this
  }
  // Tints, surfaces and joints fit in bytes. Positions keep full precision.
  build(){
    const g=this.geometry(),n=this.tile.length,joint=new Uint8Array(n),tint=new Uint8Array(3*n),{col}=this;
    for(let i=0;i<3*n;i++)tint[i]=Math.round(clamp(col[i])*255);
    for(const [a,b,k] of this.joints)joint.fill(k,a,b);
    g.setAttribute('tint',new T.BufferAttribute(tint,3,true));
    g.setAttribute('tile',new T.BufferAttribute(new Uint8Array(this.tile),1));
    g.setAttribute('joint',new T.BufferAttribute(joint,1));
    return g
  }
}

// Links need to know how far along the chain they are: u is that in metres, v goes
// from -.5 to .5 across. A chain is either a long box or a flat arc round a sprocket.
function along(points){
  const mid=points.reduce((s,p)=>plus(s,p,1/points.length),[0,0,0]),a=points[0],c=points.at(-1);
  if(points.every(p=>Math.abs(p[0]-a[0])<1e-6)&&points.length>8){
    // The centre of the circle through three points of the arc, all on one of its edges.
    const [p,q,r]=[a,points[(points.length>>2)*2],points[points.length-2]].map(([,y,z])=>[z,y]);
    const [ax,ay,bx,by]=[q[0]-p[0],q[1]-p[1],r[0]-p[0],r[1]-p[1]],d=2*(ax*by-ay*bx),s=ax*ax+ay*ay,t=bx*bx+by*by;
    const z=p[0]+(by*s-ay*t)/d,y=p[1]+(ax*t-bx*s)/d,far=points.map(o=>Math.hypot(o[2]-z,o[1]-y)),low=Math.min(...far),high=Math.max(...far);
    // Counted from behind, where a chain lies on its sprocket.
    return (o,i)=>[Math.atan2(o[1]-y,z-o[2])*(low+high)/2,(far[i]-low)/(high-low)-.5]
  }
  const far=vec(mid,c),way=unit(points.reduce((s,p)=>plus(s,vec(mid,p),Math.sign(dot(vec(mid,p),far))),[0,0,0])),up=[0,way[2],-way[1]];
  const high=Math.max(...points.map(p=>Math.abs(dot(vec(mid,p),up))));
  return p=>{const w=vec(mid,p);return [dot(w,way),dot(w,up)/high/2]}
}
// Corners are shared by index. Faces that meet at less than the crease angle
// share a normal, so panels stay smooth while their edges stay crisp.
export function shell(m,points,faces,color,id,{crease=.62,tone,uv=id===chain?along(points):undefined,about}={}){
  const area=faces.map(f=>{
    const n=[0,0,0];
    f.forEach((a,i)=>{
      const p=points[a],q=points[f[(i+1)%f.length]];
      n[0]+=(p[1]-q[1])*(p[2]+q[2]);n[1]+=(p[2]-q[2])*(p[0]+q[0]);n[2]+=(p[0]-q[0])*(p[1]+q[1])
    });
    return n
  });
  // `about` is a point behind the panels. Turn every face away from it.
  if(about)faces=faces.map((f,k)=>{
    if(dot(area[k],vec(about,points[f[0]]))>=0)return f;
    area[k]=area[k].map(v=>-v);return [...f].reverse()
  });
  // Runs for every corner of every face while somebody waits for the machine, so
  // it adds up numbers instead of lists.
  const facing=area.map(unit),around=points.map(()=>[]),limit=Math.cos(crease),made=points.map(()=>[]),dye=rgb(color);
  faces.forEach((f,k)=>{for(const i of f)around[i].push(k)});
  faces.forEach((f,k)=>{
    const [p,q,r]=area[k],[a,b,c]=facing[k];
    if(p*p+q*q+r*r<1e-20)return;
    const ids=f.map(i=>{
      let x=0,y=0,z=0;
      for(const j of around[i]){
        const g=facing[j];
        if(g[0]*a+g[1]*b+g[2]*c>limit){const n=area[j];x+=n[0];y+=n[1];z+=n[2]}
      }
      const l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;
      // One corner for all faces that see almost the same normal here.
      const X=Math.round(x*60),Y=Math.round(y*60),Z=Math.round(z*60),own=made[i];
      for(const o of own)if(o[0]===X&&o[1]===Y&&o[2]===Z)return o[3];
      const at=m.tile.length,[u,v]=uv?uv(points[i],i):[points[i][2],points[i][1]];
      own.push([X,Y,Z,at]);
      m.v(points[i],[x,y,z],tone?dye.map(c=>c*tone(points[i],i)):dye,u,v,id);
      return at
    });
    for(let i=2;i<ids.length;i++)m.idx.push(ids[0],ids[i-1],ids[i])
  })
}
// A narrow bevel between matching outlines, leaving the glass and its UVs alone.
export function trimBand(m,inner,outer,about,color,id){
  const n=inner.length;
  shell(m,[...inner,...outer],inner.map((_,i)=>[i,(i+1)%n,n+(i+1)%n,n+i]),color,id,{about})
}
// Closed rings of points joined into one body, with flat ends.
export function loft(m,rings,color,id,{crease=.5,caps=true,tone,uv}={}){
  const n=rings[0].length,points=rings.flat(),faces=[];
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
    const k=(j+1)%n,a=(i-1)*n,b=i*n;faces.push([a+j,a+k,b+k,b+j])
  }
  if(caps)for(const i of [0,rings.length-1]){
    const f=Array.from({length:n},(_,j)=>i*n+j);faces.push(i?f:f.reverse())
  }
  const mid=r=>r.reduce((s,p)=>plus(s,p,1/r.length),[0,0,0]),[a,b,,d]=faces[0].map(i=>points[i]);
  const way=dot(cross(vec(a,b),vec(a,d)),vec(mid(rings[0]),mid([a,b])));
  shell(m,points,way<0?faces.map(f=>[...f].reverse()):faces,color,id,{crease,tone,uv})
}
// A flat outline in [z,y] given thickness from x0 to x1, with a small bevel
// on the outer edge. `place` can turn the finished part into another position.
export function solid(m,outline,x0,x1,color,id,{bevel=0,crease=.4,tone,place=p=>p}={}){
  const area=outline.reduce((a,p,i)=>{const q=outline[(i+1)%outline.length];return a+p[0]*q[1]-q[0]*p[1]},0);
  const ring=area>0?outline:[...outline].reverse(),n=ring.length,s=Math.sign(x1-x0);
  const edge=(p,q)=>{const a=q[0]-p[0],b=q[1]-p[1],l=Math.hypot(a,b);return [b/l,-a/l]};
  const small=bevel?ring.map((p,i)=>{
    const a=edge(ring[(i+n-1)%n],p),b=edge(p,ring[(i+1)%n]),k=bevel/Math.max(.35,1+a[0]*b[0]+a[1]*b[1]);
    return [p[0]-(a[0]+b[0])*k,p[1]-(a[1]+b[1])*k]
  }):ring;
  const layers=[[ring,x0],...(bevel?[[ring,x1-s*bevel]]:[]),[small,x1]];
  const points=layers.flatMap(([r,x])=>r.map(([z,y])=>[x,y,z])),faces=[];
  const flat=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[]).map(f=>{
    const [a,b,c]=f.map(i=>ring[i]);
    return (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>0?f:[...f].reverse()
  });
  const top=(layers.length-1)*n,turn=f=>s>0?[...f].reverse():f;
  // Every face looks out of the plate, the ones round its rim too.
  for(const f of flat)faces.push(turn(f).map(i=>i+top),[...turn(f)].reverse());
  for(let k=0;k<top;k+=n)for(let i=0;i<n;i++){const j=(i+1)%n;faces.push(s>0?[k+i,k+i+n,k+j+n,k+j]:[k+j,k+j+n,k+i+n,k+i])}
  shell(m,points.map(place),faces,color,id,{crease,tone})
}
// The same part on both sides of the bike.
export function both(make){for(const s of [1,-1])make(s)}
// A box tilted about the axle direction, with cut edges when `cut` is given.
export function block(m,[x,y,z],[w,h,d],tilt,color,id,cut=0){
  const c=Math.cos(tilt),k=Math.sin(tilt),at=(a,b,e)=>[x+a,y+b*c-e*k,z+b*k+e*c];
  const ring=(a,i)=>(cut?[[-1,1-i],[-1+i,1],[1-i,1],[1,1-i],[1,-1+i],[1-i,-1],[-1+i,-1],[-1,-1+i]]:[[-1,1],[1,1],[1,-1],[-1,-1]])
    .map(([p,q])=>at(a,q*h/2,p*d/2));
  if(!cut)return loft(m,[ring(-w/2,0),ring(w/2,0)],color,id);
  const u=2*cut/Math.min(h,d);
  const inner=a=>ring(a,u).map((p,i)=>{const mid=at(a,0,0),r=1-1.6*cut/Math.max(h,d);return mid.map((v,j)=>v+(p[j]-v)*r)});
  loft(m,[inner(-w/2),ring(-w/2+cut,u),ring(w/2-cut,u),inner(w/2)],color,id)
}

// A few rows of control points become a smooth panel. Rows run from front to
// back, columns from the top (or the rider's right) down to the left.
// A list instead of one number divides each step between two columns on its own.
export function net(rows,across=1,along=1){
  const dense=(p,cuts)=>{
    const out=[];
    for(let i=0;i+1<p.length;i++)for(let j=0,k=cuts[i]??cuts;j<k;j++)
      out.push(k>1?curve(p[Math.max(0,i-1)],p[i],p[i+1],p[Math.min(p.length-1,i+2)],j/k):p[i]);
    out.push(p.at(-1));return out
  };
  const wide=rows.map(r=>dense(r,across)),n=wide[0].length;
  const cols=Array.from({length:n},(_,j)=>dense(wide.map(r=>r[j]),along));
  const points=[],faces=[],long=cols[0].length;
  for(let i=0;i<long;i++)for(let j=0;j<n;j++){
    points.push(cols[j][i]);
    if(i&&j){const k=i*n+j;faces.push([k-n-1,k-n,k,k-1])}
  }
  return [points,faces]
}
// More points along a line, for edges that should look round.
export const flow=(line,n=3)=>line.flatMap((p,i)=>i+1<line.length?Array.from({length:n},(_,k)=>
  k?curve(line[Math.max(0,i-1)],p,line[i+1],line[Math.min(line.length-1,i+2)],k/n):p):[p]);
// Mirror half a cross-section that starts on the centre line.
export const whole=rows=>rows.map(r=>[...r.slice(1).reverse().map(flip),...r]);

// Depth of a side panel: a thin plate bent through [z,y,x] points.
// A fourth value lets the plate miss a point a little, for an even curve.
export function bend(marks){
  const n=marks.length,N=n+3,U=(a,b)=>{const r=a*a+b*b;return r?r*Math.log(r):0};
  const A=marks.map(([z,y,x,ease=0],i)=>[...marks.map(([a,b],j)=>U(z-a,y-b)+(i===j?ease:0)),1,z,y,x]);
  for(const f of [()=>1,p=>p[0],p=>p[1]])A.push([...marks.map(f),0,0,0,0]);
  for(let i=0;i<N;i++){
    let k=i;
    for(let j=i+1;j<N;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;
    [A[i],A[k]]=[A[k],A[i]];
    for(let j=0;j<N;j++)if(j!==i){
      const f=A[j][i]/A[i][i];
      if(f)for(let c=i;c<=N;c++)A[j][c]-=f*A[i][c]
    }
  }
  const w=A.map((r,i)=>r[N]/r[i]);
  return (z,y)=>{
    let s=w[n]+w[n+1]*z+w[n+2]*y;
    for(let i=0;i<n;i++)s+=w[i]*U(z-marks[i][0],y-marks[i][1]);
    return s
  }
}
const inside=(ring,u,v)=>{
  let odd=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if(b>v!==d>v&&u<(c-a)*(v-b)/(d-b)+a)odd=!odd
  }
  return odd
};
// Triangulate an outline with holes. Points are added inside it so that the
// panel can bend. Bowyer-Watson; the outlines here have at most 250 points.
export function mesh2(rings,step){
  const pts=rings.flat(),edge=pts.length;
  const [lo,hi]=[Math.min,Math.max].map(f=>[0,1].map(k=>f(...pts.map(p=>p[k]))));
  const filled=(u,v)=>inside(rings[0],u,v)&&!rings.slice(1).some(r=>inside(r,u,v));
  for(let j=1,v=lo[1]+step*.8;v<hi[1];v+=step*.87,j++)for(let u=lo[0]+step*(j%2?.3:.8);u<hi[0];u+=step){
    // A slight stagger keeps four points off one circle.
    const p=[u+.013*step*Math.sin(j*7+u*91),v+.011*step*Math.cos(j*3+u*57)];
    if(filled(...p)&&pts.slice(0,edge).every(q=>Math.hypot(q[0]-p[0],q[1]-p[1])>step*.52))pts.push(p)
  }
  const n=pts.length,all=[...pts,[-40,-37],[41,-39],[1,43]];
  const round=(a,b,c)=>{
    const [x,y]=all[a],bx=all[b][0]-x,by=all[b][1]-y,cx=all[c][0]-x,cy=all[c][1]-y,d=2*(bx*cy-by*cx);
    const s=bx*bx+by*by,t=cx*cx+cy*cy,u=(cy*s-by*t)/d,v=(bx*t-cx*s)/d;
    return {a,b,c,x:x+u,y:y+v,r:u*u+v*v}
  };
  let tris=[round(n,n+1,n+2)];
  for(let i=0;i<n;i++){
    const [x,y]=all[i],rim=new Map(),keep=[];
    for(const t of tris){
      if((x-t.x)**2+(y-t.y)**2>=t.r){keep.push(t);continue}
      for(const [a,b] of [[t.a,t.b],[t.b,t.c],[t.c,t.a]])if(!rim.delete(b+'_'+a))rim.set(a+'_'+b,[a,b])
    }
    tris=keep;for(const [a,b] of rim.values())tris.push(round(a,b,i))
  }
  const faces=tris.filter(({a,b,c})=>a<n&&b<n&&c<n&&
    filled((all[a][0]+all[b][0]+all[c][0])/3,(all[a][1]+all[b][1]+all[c][1])/3)).map(({a,b,c})=>[a,b,c]);
  return {pts,faces}
}
// Leave out the points of a line that lie closer to it than `by`.
const slim=(line,by)=>{
  const [a,b]=[line[0],line.at(-1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);let far=by,k=0;
  line.forEach((p,i)=>{
    const d=l?Math.abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/l:Math.hypot(p[0]-a[0],p[1]-a[1]);
    if(i&&i<line.length-1&&d>far){far=d;k=i}
  });
  return k?[...slim(line.slice(0,k+1),by),...slim(line.slice(k),by).slice(1)]:[a,b]
};
// A ring of [z,y] points for one level of detail. Points with a third value
// lie on a seam with the next panel. seam[i] tells it for the edge after point i.
function trim(ring,by,step){
  const n=ring.length,next=i=>(i+1)%n,sewn=i=>!!(ring[i][2]&&ring[next(i)][2]),ends=[];
  for(let i=0;i<n;i++)if(sewn(i)!==sewn((i+n-1)%n))ends.push(i);
  if(!ends.length)ends.push(0,ring.reduce((k,p,i)=>Math.hypot(p[0]-ring[0][0],p[1]-ring[0][1])>Math.hypot(ring[k][0]-ring[0][0],ring[k][1]-ring[0][1])?i:k,0));
  const pts=[],seam=[];
  ends.forEach((a,k)=>{
    const run=[ring[a]],same=sewn(a);for(let i=a;i!==ends[(k+1)%ends.length];)run.push(ring[i=next(i)]);
    slim(run,by).forEach((p,i,line)=>{
      if(!i)return;
      const o=line[i-1],cut=Math.max(1,Math.round(Math.hypot(p[0]-o[0],p[1]-o[1])/step));
      for(let j=0;j<cut;j++){pts.push([o[0]+(p[0]-o[0])*j/cut,o[1]+(p[1]-o[1])*j/cut]);seam.push(same)}
    })
  });
  return {pts,seam}
}
const signed=ring=>ring.reduce((a,p,i)=>{const q=ring[(i+1)%ring.length];return a+p[0]*q[1]-q[0]*p[1]},0);
// One panel on each side of the bike, cut out of a smooth depth x=depth(z,y).
// Its normals come from that depth, so highlights run evenly whatever the
// triangles. Close by, edges are rounded by `round` and fold inward by `fold`.
// A `flat` one needs no points inside.
export function sheet(m,outline,depth,level,color,id,{holes=[],step=.06,round=.004,fold=.012,only=0,uv,dark=.8,flat=false}={}){
  const by=[.012,.004,.0004][level],rings=[outline,...holes].map((ring,k)=>trim(signed(ring)>0===!k?ring:[...ring].reverse(),by,level>1?step:9));
  if(level<2)round=fold=0;
  // Where the edge faces, and how far the flat part keeps away from it.
  const edges=rings.map(({pts,seam})=>pts.map((p,i)=>{
    const n=pts.length,way=[(i+n-1)%n,i].filter(k=>!seam[k]).map(k=>{const a=pts[k],b=pts[(k+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[1]-a[1])/l,(a[0]-b[0])/l]});
    const [u,v]=way.length?way.reduce(([a,b],[c,d])=>[a+c,b+d],[0,0]):[0,0],l=Math.hypot(u,v)||1,k=way.length>1?round/Math.max(.45,l/2):0;
    return {out:[u/l,v/l],flat:[p[0]-u/l*k,p[1]-v/l*k],free:way.length>0}
  }));
  const cut=edges.map(e=>e.map(p=>p.flat)),{pts,faces}=level>1&&!flat?mesh2(cut,step):{pts:cut.flat(),
    faces:T.ShapeUtils.triangulateShape(...[cut[0],cut.slice(1)].map((r,i)=>i?r.map(h=>h.map(p=>new T.Vector2(...p))):r.map(p=>new T.Vector2(...p))))};
  const h=.0015,dye=rgb(color),shadow=shade(color,dark);
  for(const s of only?[only]:[1,-1]){
    const first=m.tile.length,add=([z,y],down,[a,b]=[0,0],flat=1,tint=dye)=>{
      const x=depth(z,y),n=unit([flat,b-flat*(depth(z,y+h)-depth(z,y-h))/2/h,a-flat*(depth(z+h,y)-depth(z-h,y))/2/h]);
      const p=[s*(x-down),y,z];m.v(p,[s*n[0],n[1],n[2]],tint,...(uv?uv(p):[z,y]),id)
    };
    // Slivers at a sharp corner can turn over. Their normals tell the right side.
    const at=i=>m.pos.slice(3*i,3*i+3),face=(a,b,c)=>{
      if(s>0)[a,c]=[c,a];
      const n=cross(vec(at(a),at(b)),vec(at(a),at(c))),way=[a,b,c].reduce((t,i)=>t+dot(n,m.ns.slice(3*i,3*i+3)),0);
      if(way>=0)m.idx.push(a,b,c);else m.idx.push(c,b,a)
    };
    for(const p of pts)add(p,0);
    for(const f of faces){const [a,b,c]=f.map(i=>pts[i]);face(...(((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>0?f:[...f].reverse()).map(i=>first+i)))}
    let start=first;
    for(let k=0;k<rings.length;k++){
      const {pts:ring,seam}=rings[k],n=ring.length;
      let top=i=>start+i;
      const strip=(a,b)=>ring.forEach((_,i)=>{const j=(i+1)%n;if(!seam[i]){face(a(i),b(i),b(j));face(a(i),b(j),a(j))}});
      if(round){
        const rim=m.tile.length;ring.forEach((p,i)=>add(p,edges[k][i].free?round*.4:0,edges[k][i].out));
        strip(top,i=>rim+i);top=i=>rim+i
      }
      if(fold){
        const rim=m.tile.length;
        // Without a rounded edge the fold needs corners of its own.
        if(!round)ring.forEach((p,i)=>add(p,0,edges[k][i].out,.05,shadow));
        const low=m.tile.length;ring.forEach((p,i)=>add(p,fold,edges[k][i].out,.05,shadow));
        strip(round?top:i=>rim+i,i=>low+i)
      }
      start+=n
    }
  }
}

export const rod=(m,a,b,r,color,id=metal,n=8,r2=r,caps=true)=>m.tube(a,b,r,r2,color,n,id,1,caps);
// One seamless tube along a bent path.
export function sweep(m,path,r,color,id=metal,steps=8,n=8){
  const line=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),first=m.tile.length,dye=rgb(color);
  let top=[0,1,0];
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=line.getPoint(t).toArray(),axis=line.getTangent(t).toArray();
    if(!i&&Math.abs(axis[1])>.95)top=[0,0,1];
    const side=unit(cross(axis,top));top=unit(cross(side,axis));
    const radius=typeof r==='function'?r(t):r;
    for(let j=0;j<=n;j++){
      const a=TAU*j/n,normal=plus(side.map(v=>v*Math.sin(a)),top,Math.cos(a));
      m.v(plus(p,normal,radius),normal,dye,j/n,t,id);
      if(i&&j){const k=first+i*(n+1)+j;m.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)}
    }
  }
}
// A profile of [offset along x, radius, tone, surface] spun about an axle.
// A point given twice makes a crisp edge.
export function spun(m,x,y,z,s,profile,n,color,id){
  const points=[],faces=[],k=profile.length;
  for(let i=0;i<=n;i++)for(const [d,r] of profile){
    const a=TAU*i/n;points.push([x+s*d,y+r*Math.sin(a),z+r*Math.cos(a)])
  }
  const dye=rgb(color),first=m.tile.length;
  for(let i=0;i<=n;i++)for(let j=0;j<k;j++){
    const [,r,tone=1,own=id]=profile[j],a=TAU*i/n;
    const p=profile[Math.max(0,j-1)],q=profile[Math.min(k-1,j+1)];
    const dx=q[0]-p[0],dr=q[1]-p[1],l=Math.hypot(dx,dr)||1;
    m.v(points[i*k+j],[s*-dr/l,dx/l*Math.sin(a),dx/l*Math.cos(a)],dye.map(c=>c*tone),i/n,r,own);
    if(i&&j&&(profile[j-1][0]!==profile[j][0]||profile[j-1][1]!==r)){
      const v=first+i*k+j;
      if(s>0)m.idx.push(v-k-1,v-k,v,v-k-1,v,v-1);
      else m.idx.push(v-k-1,v,v-k,v-k-1,v-1,v)
    }
  }
}
// A round part about any direction: rows are [radius, height].
export function dial(m,at,axis,rows,n,color,id,crease=.5){
  const up=new T.Vector3(...axis).normalize(),x=new T.Vector3(1,0,0);
  // Across the machine, x itself cannot tell which way is round.
  if(Math.abs(up.x)>.9)x.set(0,0,1);
  const z=x.clone().cross(up).normalize();x.copy(up).cross(z);
  const points=[],faces=[],lift=(a,h,p,q)=>new T.Vector3(...at).addScaledVector(up,h).addScaledVector(x,p).addScaledVector(z,q).toArray();
  for(const [r,h] of rows)for(let i=0;i<n;i++){const a=i*TAU/n;points.push(lift(a,h,r*Math.cos(a),r*Math.sin(a)))}
  for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){const b=(i+1)%n;faces.push([(j-1)*n+i,(j-1)*n+b,...(rows[j][0]?[j*n+b]:[]),j*n+i])}
  shell(m,points,faces,color,id,{crease,about:lift(0,-.2,0,0)})
}
// Only the head of a bolt, facing outward.
export const bolt=(m,s,x,y,z,r,color=0xa9acae,id=steel,n=6,out=1)=>shell(m,Array.from({length:n},(_,i)=>[s*x,y+r*Math.sin(i*TAU/n),z+r*Math.cos(i*TAU/n)]),[Array.from({length:n},(_,i)=>i)],color,id,{about:[s*(x-out),y,z]});

// The tire of a wheel, closed inside at the radius of its rim. The shader finds
// the tread by the share of the tire's radius, so any size will do.
export function tire(m,{y,z,r,w},level,inner){
  const from=m.tile.length,n=[14,24,44][level];
  const line=[[-.8,.735],[-.98,.82],[-.99,.89],[-.80,.955],[-.42,.992],[0,1],[.42,.992],[.80,.955],[.99,.89],[.98,.82],[.8,.735]];
  spun(m,0,y,z,1,(level>1?line:line.filter((_,i)=>level?i!==1&&i!==4&&i!==6&&i!==9:[0,2,5,8,10].includes(i))).map(([d,k])=>[d*w,k<.75?inner:k*r]),n,0x232325,tread);
  for(let i=from;i<m.tile.length;i++)m.uv[2*i+1]/=r
}
// A brake disc on side s of a wheel with a dark carrier, or with one of your own close by:
// carrier(at,face) gets a point from radius, angle and distance, and the plane of the disc.
export function rotor(m,{y,z},x,outer,inner,s,level,color=0xc9cbca,carrier=null){
  const at=(q,t,x)=>[x,y+q*Math.cos(t),z+q*Math.sin(t)],k=[8,16,44][level],from=m.tile.length;
  spun(m,x,y,z,s,[[.0025,outer],[.0025,inner]],k,color,disc);
  if(level>1)spun(m,x,y,z,-s,[[.0025,outer],[.0025,inner]],k,color,disc);
  // Every other corner of the rim lies further in, which makes it wavy.
  if(level>1)for(let i=from;i<m.tile.length;i+=2)if((i-from)%(2*k+2)%4)for(const [j,c] of [[1,y],[2,z]])m.pos[3*i+j]=c+(m.pos[3*i+j]-c)*.955;
  if(level>1&&carrier)return carrier(at,x);
  if(level)for(let i=0;i<(level>1?5:3);i++){
    // A slim gap runs round the carrier. Bright buttons bridge it.
    const wide=TAU/(level>1?5:3),a=i*wide,cuts=level>1?4:3,arc=[[inner-.010,-.002],[inner-.017,.003],[.036,.003]].slice(level>1?0:1);
    shell(m,...net(Array.from({length:cuts+1},(_,j)=>arc.map(([q,d])=>at(q,a+j*wide/cuts,x+s*d)))),0x1c1d20,metal,{about:[x-s,y,z]});
    if(level>1)for(const j of [.25,.75])bolt(m,1,x+s*.0045,...at(inner-.004,a+j*wide,0).slice(1),.0085,bright,steel,6,s)
  }
}

// A turn about a line through p, and the turn of the bars about the steering
// head, which leans back by the rake. Positive angles steer to the left.
const post=new T.Vector3(),foot=new T.Vector3(),turn=new T.Quaternion();
export const about=(m,p,q)=>m.makeRotationFromQuaternion(q).setPosition(p.clone().sub(p.clone().applyQuaternion(q)));
export const steering=(m,angle,{size:{rake,lock},stem})=>
  about(m,foot.set(0,.3,stem(.3)),turn.setFromAxisAngle(post.set(0,Math.cos(rake),-Math.sin(rake)),clamp(angle,-lock,lock)));
