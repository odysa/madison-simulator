// Optional CPU occlusion for the primary WebGPU campus pass. Coverage is
// accumulated from opaque walls in draws already accepted this frame. No
// previous projection, GPU readback, scene mutation or changed draw order.
import {Box3,DoubleSide,LessEqualDepth,Matrix4,Object3D,WebGPUCoordinateSystem} from 'three/webgpu';

const W=128,H=72,identity=new Matrix4(),blockName=/^b-?\d+_-?\d+$/;
const noBefore=Object3D.prototype.onBeforeRender,noAfter=Object3D.prototype.onAfterRender;
function eligible(o,g,m,scene){
  if(!o.isMesh||o.count!==1||o.occlusionTest||o.isInstancedMesh||o.isSkinnedMesh||o.isBatchedMesh||
    !(m.name==='Distant masonry'||m.name==='Distant landmarks'||m.name==='Stone, joinery and reflected trees')||
    !m.isShaderMaterial||g.isInstancedBufferGeometry||!m.vertexShader.includes('vOpening')||
    o.onBeforeRender!==noBefore||o.onAfterRender!==noAfter||!o.matrixWorld.equals(identity)||
    !g.index||g.indirect||g.index.count!==g.index.array.length||g.groups.length||
    g.drawRange.start!==0||g.drawRange.count!==Infinity||
    !g.attributes.tile||g.morphAttributes.position||m.wireframe||m.transparent||!m.visible||
    m.side!==DoubleSide||m.polygonOffset||m.alphaToCoverage||m.alphaTest>0||m.opacity!==1||
    m.stencilWrite||m.clippingPlanes?.length||!m.depthWrite||!m.depthTest||!m.colorWrite||
    m.depthFunc!==LessEqualDepth||Array.isArray(o.material))return false;
  const p=o.parent;
  const root=p===scene?o:p;
  // Only the known building shaders, not detached mirror or depth proxies.
  return root?.parent===scene&&blockName.test(root.name)
}

// game-masonry.js: only surfaces with guaranteed full coverage. Exclude
// every glazed bay, letter, relief, picket, sampled alpha, flag or prop.
// A shop's actual opening is never replaced with its footprint.
function opaque(t){
  return Number.isInteger(t)&&(t===0||t>=-11&&t<=-2||t>=-41&&t<=-30||t===-48||t===-49||t===-54)
}

function survey(g){
  const {position,tile}=g.attributes,index=g.index;
  const v=position.array,t=tile.array,ids=index.array;
  const box=g.boundingBox||new Box3().setFromBufferAttribute(position);
  const walls=[];
  let animated=false;
  for(let i=0;i<index.count;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2],d=ids[i+5];
    if(Math.abs(t[a]-21)<.2||Math.abs(t[b]-21)<.2||Math.abs(t[c]-21)<.2)animated=true;
    // Batch.quad writes (a,b,c),(a,c,d). Require both triangles and
    // matching, vertical end edges. Arbitrary triangles remain holes.
    if(i+5>=index.count||ids[i+3]!==a||ids[i+4]!==c||!opaque(t[a])||
      t[a]!==t[b]||t[a]!==t[c]||t[a]!==t[d])continue;
    const j=3*a,k=3*b,l=3*c,h=3*d;
    const x=v[j],z=v[j+2],X=v[k],Z=v[k+2],bottom=v[j+1],top=v[l+1];
    if(Math.abs(top-bottom)<1.75||(X-x)**2+(Z-z)**2<2.72||
      x!==v[h]||z!==v[h+2]||X!==v[l]||Z!==v[l+2]||bottom!==v[k+1]||top!==v[h+1])continue;
    walls.push(x,z,X,Z,bottom,top);
    i+=3
  }
  return {position,tile,index,pv:position.version,tv:tile.version,iv:index.version,box,animated,
    walls:new Float32Array(walls)}
}

export class CampusOcclusion{
  constructor(){
    this.cache=new WeakMap();
    this.depth=new Float32Array(W*H);
    this.xy=new Float64Array(8);
    this.edges=new Float64Array(12);
    this.vp=new Matrix4()
  }
  begin(scene,camera,width,height){
    this.end();
    this.tested=this.rejected=this.clipped=this.walls=this.rasterCells=this.probes=0;
    if(!camera.isPerspectiveCamera||camera.isArrayCamera||camera.reversedDepth||
      camera.userData.campusSun||camera.userData.campusWarmup||scene.overrideMaterial||
      camera.coordinateSystem!==WebGPUCoordinateSystem||camera.near<.06||camera.near>=1||camera.far<180||
      !(width>=W&&height>=H))return;
    const p=camera.projectionMatrix.elements;
    if(p[3]!==0||p[7]!==0||p[11]!==-1||p[15]!==0||p[2]!==0||p[6]!==0)return;
    this.scene=scene;this.camera=camera;
    // One full-resolution pixel or more on BOTH silhouette and target.
    this.guard=Math.max(.15,W/width,H/height);
    this.budget=36000;
    this.pending=true
  }
  end(){this.scene=this.camera=null}
  reject(object,scene,camera,g,source){
    if(camera!==this.camera||scene!==this.scene||scene.overrideMaterial||
      !eligible(object,g,source,scene))return false;
    if(this.pending){
      // The renderer has updated matrixWorld. Include this exposure's TAA
      // jitter and clear every cell before accepting a single occluder.
      this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      this.depth.fill(Infinity);
      this.pending=false
    }
    let r=this.cache.get(g);
    const {position,tile}=g.attributes;
    // Mutable meshes can outlive cached bounds. Leave them to Three.
    if(r&&(r.position!==position||r.tile!==tile||r.index!==g.index||
      r.pv!==position.version||r.tv!==tile.version||r.iv!==g.index.version))return false;
    if(!r){
      // Bound cold work per exposure. Uninspected geometry draws normally.
      if(g.index.count>this.budget||!position||position.itemSize!==3||position.isInterleavedBufferAttribute||
        tile.itemSize!==1||tile.isInterleavedBufferAttribute||tile.normalized||position.normalized)return false;
      this.budget-=g.index.count;
      this.cache.set(g,r=survey(g))
    }
    this.tested++;
    if(!r.animated&&this.hidden(r.box)){this.rejected++;return true}
    if(r.walls.length&&r.box.distanceToPoint(camera.position)<86){
      for(let i=0;i<r.walls.length;i+=6)this.cover(r.walls,i)
    }
    return false
  }
  cover(w,i){
    const m=this.vp.elements,xy=this.xy,edges=this.edges;
    // Trim an entire end of a wall at once. Pick the more restrictive
    // intersection at its top or bottom, leaving a strict subset of the
    // original rectangle even for tilted cameras looking up or down.
    const X=w[i],Z=w[i+1],dx=w[i+2]-X,dz=w[i+3]-Z;
    const start=m[3]*X+m[11]*Z+m[15]+Math.min(m[7]*w[i+4],m[7]*w[i+5]);
    const distance=m[3]*dx+m[11]*dz;
    if(start<=1.25&&start+distance<=1.25)return;
    const lo=start>1.25?0:(1.25-start)/distance,hi=start+distance>1.25?1:(1.25-start)/distance;
    let a=W,b=H,c=0,d=0,far=0;
    for(let k=0;k<4;k++){
      const t=k===1||k===2?hi:lo,x=X+t*dx,z=Z+t*dz,y=w[i+(k<2?4:5)];
      const dist=m[3]*x+m[7]*y+m[11]*z+m[15];
      if(!(dist>1&&dist<145))return;
      far=Math.max(far,dist);
      const u=W*.5*(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/dist);
      const v=H*.5*(1+(m[1]*x+m[5]*y+m[9]*z+m[13])/dist);
      xy[2*k]=u;xy[2*k+1]=v;
      a=Math.min(a,u);b=Math.min(b,v);c=Math.max(c,u);d=Math.max(d,v)
    }
    a=Math.max(0,Math.ceil(a));b=Math.max(0,Math.ceil(b));
    c=Math.min(W,Math.floor(c));d=Math.min(H,Math.floor(d));
    if(a>=c||b>=d)return;
    const sign=Math.sign((xy[2]-xy[0])*(xy[5]-xy[1])-(xy[3]-xy[1])*(xy[4]-xy[0]));
    if(!sign)return;
    for(let k=0;k<4;k++){
      const j=2*k,l=(j+2)%8;
      const A=sign*(xy[j+1]-xy[l+1]),B=sign*(xy[l]-xy[j]);
      edges[k*3]=A;edges[k*3+1]=B;
      // Minimum signed distance over the four corners of an expanded
      // cell. A single sample, even at its centre, would over-cover edges.
      edges[k*3+2]=-A*xy[j]-B*xy[j+1]-(.5+this.guard)*(Math.abs(A)+Math.abs(B))
    }
    this.walls++;this.rasterCells+=(c-a)*(d-b);
    for(let y=b;y<d;y++){
      const v=y+.5;
      for(let x=a;x<c;x++){
        const u=x+.5;
        if(edges[0]*u+edges[1]*v+edges[2]>0&&edges[3]*u+edges[4]*v+edges[5]>0&&
          edges[6]*u+edges[7]*v+edges[8]>0&&edges[9]*u+edges[10]*v+edges[11]>0){
          const at=y*W+x;
          this.depth[at]=Math.min(this.depth[at],far)
        }
      }
    }
  }
  hidden({min,max}){
    const m=this.vp.elements;
    let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity,near=Infinity;
    for(let k=0;k<8;k++){
      const x=k&1?max.x:min.x,y=k&2?max.y:min.y,z=k&4?max.z:min.z;
      const dist=m[3]*x+m[7]*y+m[11]*z+m[15];
      if(!(dist>1))return false;
      near=Math.min(near,dist);
      const u=W*.5*(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/dist);
      const v=H*.5*(1+(m[1]*x+m[5]*y+m[9]*z+m[13])/dist);
      a=Math.min(a,u);b=Math.min(b,v);c=Math.max(c,u);d=Math.max(d,v)
    }
    a=Math.max(0,Math.floor(a-this.guard));b=Math.max(0,Math.floor(b-this.guard));
    c=Math.min(W,Math.ceil(c+this.guard));d=Math.min(H,Math.ceil(d+this.guard));
    if(a>=c||b>=d){this.clipped++;return true}
    if(!(near>15&&this.walls))return false;
    for(let y=b;y<d;y++)for(let x=a;x<c;x++){
      this.probes++;
      // At the furthest occluding wall, half a metre of separation exceeds
      // the depth quantisation error of a 24-bit target at near=0.06 m.
      if(!(this.depth[y*W+x]+.5<near))return false
    }
    return true
  }
}
