// Stamped steel, rolled rims and continuous bent steel supports.
import * as T from 'three';
import {Batch,rgb,shade,cross,unit} from './mesh.js';
import {PI,TAU} from './geo.js';

const rod=(m,a,b,c,r=.014,n=5)=>m.tube(a,b,r,r,c,n);
function strip(m,x,y,z,X,Y,Z,w,c){
  m.quad([x-w,y,z-w],[x+w,y,z+w],[X+w,Y,Z+w],[X-w,Y,Z-w],c)
}
function bend(m,points,c,r=.014,segments=5){
  // Interpolated normals through the bends keep the enamel highlight
  // continuous along the curved arms and base.
  const start=m.tile.length,co=rgb(c);
  let side=[1,0,0];
  for(let i=0;i<points.length;i++){
    const p=points[i],a=i?points[i-1]:p,b=i+1<points.length?points[i+1]:p;
    const tangent=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
    if(!i&&Math.abs(tangent[0])>.8)side=[0,0,1];
    const up=unit(cross(tangent,side));
    side=cross(up,tangent);
    for(let j=0;j<segments;j++){
      const u=Math.cos(j*TAU/segments),v=Math.sin(j*TAU/segments);
      const n=[side[0]*u+up[0]*v,side[1]*u+up[1]*v,side[2]*u+up[2]*v];
      m.v([p[0]+r*n[0],p[1]+r*n[1],p[2]+r*n[2]],n,co,0,0,0);
      if(i){
        const k=start+i*segments+j,l=start+i*segments+(j+1)%segments;
        m.idx.push(k-segments,l-segments,l,k-segments,l,k)
      }
    }
  }
}
function disk(m,y,r,c,n){
  const start=m.tile.length;
  for(let i=0;i<n;i++){
    const a=i*TAU/n;
    m.v([r*Math.cos(a),y,r*Math.sin(a)],[0,1,0],rgb(c),0,0,0);
    if(i>=2)m.idx.push(start,start+i,start+i-1)
  }
}
function stamp(m,color,seat,near,wire=false){
  const size=seat?.209:.219;
  const id=wire?32:seat?31:30;
  const p=(u,v,h)=>seat?[u,.465+h,-v]:[u,.776+v,-.24-v*.192+h];
  const normal=(u,v)=>seat?[-u*.609,1,v*.61]:[-u*1.38,.194-v*1.05,.971];
  const co=rgb(color);
  if(!near){
    m.quad(p(-size,-size,0),p(size,-size,0),p(size,size,0),p(-size,size,0),co,id,1,1,0,0,normal(0,0));
    return
  }
  // Bend the pressed dish. A matching cutout shader also punches the rays
  // into the shadows cast by the seat and the back.
  const count=24,start=m.tile.length;
  for(let j=0;j<2;j++)for(let i=0;i<count;i++){
    const a=i*TAU/count,r=size*(j?1.019:.329);
    const u=r*Math.cos(a),v=r*Math.sin(a),index=start+i;
    m.v(p(u,v,j?0:seat?-.008:-.016),normal(u,v),co,.5+u/(2*size),.5+v/(2*size),id);
    if(j){
      const next=start+(i+1)%count;
      m.idx.push(index,index+count,next+count,index,next+count,next)
    }else if(i>=2)m.idx.push(start,index-1,index)
  }
}

export function chair(m,c,lod,arms){
  const near=lod===0,far=lod===2,wire=c===0x343533;
  const rounded=shade(c,1.079);
  for(const j of [-1,1]){
    if(far){
      strip(m,j*.183,0,-.176,j*.127,.685,-.225,.015,c);
      strip(m,j*.195,0,.176,j*.128,.455,.13,.015,c);
      continue
    }
    for(const s of [-1,1]){
      const top=[j*.132,.454,s*.127],bottom=[j*.182,.017,s*.176];
      rod(m,bottom,top,c,.013,near?6:4);
      if(near)rod(m,[bottom[0],.006,bottom[2]],[bottom[0],.032,bottom[2]],shade(c,.746),.016,6)
    }
    rod(m,[j*.128,.447,-.138],[j*.172,.677,-.219],rounded,.013,near?6:4);
    if(arms){
      const line=[[.128,.449,.127],[.191,.447,.128],[.237,.462,.129],[.262,.492,.129],
        [.273,.529,.129],[.273,.656,.129],[.264,.687,.111],[.246,.706,.082],
        [.236,.707,.029],[.221,.704,-.161],[.215,.708,-.213],[.194,.714,-.231]];
      if(near)bend(m,line.map(([u,v,d])=>[u*j,v,d]),c,.013,5);
      else for(const [i,k] of [[0,3],[3,6],[6,11]])rod(m,[j*line[i][0],...line[i].slice(1)],[j*line[k][0],...line[k].slice(1)],c,.013,4)
    }
  }
  if(!far){
    if(near){
      m.ring(0,.017,0,.252,.0125,c,22,4,'xz');
      m.ring(0,.461,0,.2061,.011,rounded,27,4,'xz');
      for(const j of [-1,1])rod(m,[-.144,.448,.127*j],[.144,.448,.127*j],c,.011);
      const start=m.tile.length;
      m.ring(0,.776,-.24,.214,.01,rounded,31,5,'xy');
      for(let i=start;i<m.tile.length;i++){
        const dz=(m.pos[3*i+1]-m.y-.776)*.192;
        m.pos[3*i]+=m.sin*dz;m.pos[3*i+2]-=m.cos*dz
      }
    }else{
      for(let i=0;i<12;i++){
        const p=(k,r)=>[Math.cos(k*PI/6)*r,.016,Math.sin(k*PI/6)*r];
        m.quad(p(i,.266),p(i+1,.266),p(i+1,.24),p(i,.24),c)
      }
    }
    stamp(m,c,true,near,wire)
  }else disk(m,.463,.212,c,8);
  stamp(m,rounded,false,near,wire)
}
function autumnLeaf(m,x,z,tile,angle,r){
  const p=(u,v,h)=>[x+r*(u*Math.cos(angle)+v*Math.sin(angle)),.769+h,z+r*(u*Math.sin(angle)-v*Math.cos(angle))];
  const a=p(0,-1,0),b=p(0,1,.006),tint=0xf7e8cc;
  m.quad(p(-1,-1,.006),a,b,p(-1,1,.019),tint,tile,.5,1);
  m.quad(a,p(1,-1,.012),p(1,1,.022),b,tint,tile,.5,1,.5)
}

function tableFrame(m,co,lod){
  const near=lod===0,far=lod===2;
  if(far){
    disk(m,.76,.531,co,13);
    m.cyl(0,.38,0,.051,.764,shade(co,.788),4,.051,0,false)
  }else{
    m.cyl(0,.748,0,.526,.031,co,near?33:17);
    for(let j=0;j<4;j++){
      const a=j*PI*.5+.146,u=Math.cos(a),v=Math.sin(a);
      const line=[[.421,.019],[.224,.019],[.151,.03],[.081,.069],[.047,.112],
        [.036,.169],[.036,.583],[.056,.646],[.096,.694],[.149,.718],[.339,.728]];
      const points=line.map(([r,y])=>[u*r,y,r*v]);
      if(near)bend(m,points,co,.0213,7);
      else for(let [a,b] of [[0,4],[4,6],[6,10]])rod(m,points[a],points[b],co,.022,4)
    }
    m.cyl(0,.384,0,.052,.242,shade(co,.906),8,.052,0,false);
    if(near){
      m.ring(0,.749,0,.527,.0155,shade(co,1.071),36,5,'xz');
      m.ring(0,.019,0,.416,.018,co,28,5,'xz');
      m.ring(0,.765,0,.02,.006,shade(co,.683),13,4,'xz');
      disk(m,.766,.019,0x292721,14);
      for(const v of [.31,.46])rod(m,[.056,v,0],[.059,v,0],0xa29166,.006,6);
    }
  }
}

function tableLeaves(m,x,z){
  const seed=Math.sin(134.47*x+19.697*z);
  if(z>14&&seed<.034)autumnLeaf(m,.242*seed,.158,seed<-.4?48:50,x+z,.073);
  if(z>17&&seed<-.879)autumnLeaf(m,.284,-.056,49,z,.065)
}
const withArms=(x,z,c)=>c!==0x343533&&Math.cos(x*7.283+z*12.14)<-.254;
export function table(m,w,{x,y,z,co,seats},lod){
  m.at(x,y,z);
  tableFrame(m,co,lod);
  if(lod===0)tableLeaves(m,x,z);
  for(const [u,v,a,c] of seats){
    m.at(u,y,v,a);
    chair(m,c,lod,withArms(u,v,c))
  }
  m.at()
}

// Keep a template for each enamel color, frame and detail level. Build a
// new cell by transforming local vertices directly into its final buffers.
class LocalFrame extends Batch{
  // Store local normals directly so only placement applies the rotation.
  v(p,n,k,u,v,material){
    this.pos.push(...p);this.ns.push(...n);this.col.push(...k);
    this.uv.push(u,v);this.tile.push(material)
  }
}
export function seatGeometry(sets,lod,templates){
  const parts=[];
  let count=0,indices=0;
  function add(b,x,y,z,angle=0){
    parts.push({b,x,y,z,angle});
    count+=b.tile.length;indices+=b.idx.length
  }
  function frame(draw,co,arms=false){
    const shape=draw===tableFrame?'table':arms?'armchair':'chair';
    const key=shape+'-'+co+'-'+lod;
    if(!templates.has(key)){
      const m=new LocalFrame();
      draw(m,co,lod,arms);
      // Round positions and normals only after placement, as Batch does.
      templates.set(key,{
        pos:new Float64Array(m.pos),ns:new Float64Array(m.ns),idx:new Uint16Array(m.idx),
        col:new Float32Array(m.col),uv:new Float32Array(m.uv),tile:new Uint8Array(m.tile)
      })
    }
    return templates.get(key)
  }
  for(const {x,y,z,co,seats} of sets){
    add(frame(tableFrame,co),x,y,z);
    if(lod===0){
      const b=new Batch();
      tableLeaves(b,x,z);
      if(b.tile.length)add(b,x,y,z)
    }
    for(const [u,v,a,c] of seats)add(frame(chair,c,lod<2&&withArms(u,v,c)),u,y,v,a)
  }
  const g=new T.BufferGeometry();
  function attribute(name,size){
    const a=new T.Float32BufferAttribute(count*size,size);
    g.setAttribute(name,a);
    return a.array
  }
  const position=attribute('position',3),normal=attribute('normal',3);
  const uv=attribute('uv',2),color=attribute('tint',3),tile=attribute('tile',1);
  const Index=count>65535?T.Uint32BufferAttribute:T.Uint16BufferAttribute;
  const index=new Index(indices,1);
  let start=0,k=0;
  for(const {b,x,y,z,angle} of parts){
    const {pos,ns,idx}=b,cos=Math.cos(angle),sin=Math.sin(angle);
    for(let i=0,j=start*3;i<pos.length;i+=3,j+=3){
      position[j]=x+pos[i]*cos-pos[i+2]*sin;
      position[j+1]=y+pos[i+1];
      position[j+2]=z+pos[i]*sin+pos[i+2]*cos;
      normal[j]=ns[i]*cos-ns[i+2]*sin;
      normal[j+1]=ns[i+1];
      normal[j+2]=ns[i]*sin+ns[i+2]*cos
    }
    uv.set(b.uv,start*2);color.set(b.col,start*3);tile.set(b.tile,start);
    for(let i=0;i<idx.length;i++)index.array[k++]=start+idx[i];
    start+=b.tile.length
  }
  g.setIndex(index);
  g.computeBoundingSphere();
  return g
}
