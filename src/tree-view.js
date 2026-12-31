// Streaming keeps guard bands around the eye, including shoots for the
// reflected view. Trim only contiguous, wholly hidden ends of a draw. Each
// camera gets its own selection without moving vertices or changing order.
import * as T from 'three';
import {twigRadius} from './leaf-range.js';

const pv=new T.Matrix4(),identity=new T.Matrix4(),frustum=new T.Frustum();
const projected=new T.Matrix4().multiplyScalar(0),view=new T.Matrix4(),box=new T.Box3();
const clearance=.125;
function compatible(mesh,cam){
  return mesh.matrixWorld.equals(identity)&&(cam.coordinateSystem===T.WebGLCoordinateSystem||cam.coordinateSystem===T.WebGPUCoordinateSystem)&&
    !cam.isArrayCamera&&!cam.reversedDepth
}
// Use matrix values because photo jitter can change an existing camera
// in place and the reflection uses an oblique clip plane.
function currentView(cam){
  if(!projected.equals(cam.projectionMatrix)||!view.equals(cam.matrixWorldInverse)){
    projected.copy(cam.projectionMatrix);view.copy(cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(projected,view),cam.coordinateSystem,cam.reversedDepth)
  }
  return frustum
}

// Every shoot's sphere also contains its hinges. A scaled branch
// frame turns this sphere into an ellipsoid. Test its extent
// along each plane normal, with slack for 8.5 cm of sway and 1.6 cm of
// blade flutter. This is conservative even when a fold basis is skewed.
function offscreen(a,i,{center:c,radius},planes){
  const x=a[i+12]+a[i]*c.x+a[i+4]*c.y+a[i+8]*c.z;
  const y=a[i+13]+a[i+1]*c.x+a[i+5]*c.y+a[i+9]*c.z;
  const z=a[i+14]+a[i+2]*c.x+a[i+6]*c.y+a[i+10]*c.z;
  for(const p of planes){
    const n=p.normal,d=n.x*x+n.y*y+n.z*z+p.constant+clearance;
    if(d>=0)continue;
    const u=n.x*a[i]+n.y*a[i+1]+n.z*a[i+2];
    const v=n.x*a[i+4]+n.y*a[i+5]+n.z*a[i+6];
    const w=n.x*a[i+8]+n.y*a[i+9]+n.z*a[i+10];
    if(d*d>radius*radius*(u*u+v*v+w*w))return true
  }
  return false
}
function trimShoots(renderer,scene,cam,g,material){
  if(!compatible(this,cam))return;
  const aperture=currentView(cam),a=this.instanceMatrix.array,eye=cam.matrixWorld.elements;
  // Match the *end* of foliage.js's distance fade, plus 2 cm.
  // The shader itself stops a little sooner, at a weight of .012.
  const q=material.uniforms?.highQuality?.value;
  const zoom=Math.max(1,Math.min(8,cam.projectionMatrix.elements[5]*.625));
  const range=this.userData.shootRange;
  const r=range===0?13+q*3.6:twigRadius(q,zoom,range===2)+1.897;
  const limit=Number.isFinite(r)?(r+.02)**2:Infinity;
  this.userData.fullCount=this.count;
  while(this.count){
    const j=16*(this.count-1);
    const u=a[j+12]-eye[12],v=a[j+13]-eye[13],w=a[j+14]-eye[14];
    if(u*u+v*v+w*w<=limit&&!offscreen(a,j,g.boundingSphere,aperture.planes))break;
    this.count--
  }
}
function restoreShoots(){
  if(this.userData.fullCount!==undefined){
    this.count=this.userData.fullCount;
    this.userData.fullCount=undefined
  }
}
export function trimTips(mesh,tier){
  mesh.userData.shootRange=tier; // 0 individual, 1 paired, 2 short paired
  mesh.onBeforeRender=trimShoots;
  mesh.onAfterRender=restoreShoots
}

// Consecutive triangles mostly belong to one limb. Measure only spans
// reached by the two ends of a draw. The immutable mesh keeps its original
// index, UVs, fold offsets, ray source and district transfer format.
const stride=3*192;
function visible(g,bounds,j,f){
  const b=6*j;
  if(Number.isNaN(bounds[b])){
    const p=g.attributes.position.array,ix=g.index.array;
    const end=Math.min(ix.length,(j+1)*stride);
    // A branch's triangles share neighbouring vertices. Scan this
    // contiguous envelope once rather than testing shared ribs repeatedly.
    let lo=Infinity,hi=0;
    for(let i=j*stride;i<end;i++){
      const v=ix[i];
      if(v<lo)lo=v;if(v>hi)hi=v
    }
    let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
    for(let k=lo*3;k<=hi*3;k+=3){
      const u=p[k],v=p[k+1],w=p[k+2];
      if(u<x)x=u;if(u>X)X=u;if(v<y)y=v;if(v>Y)Y=v;if(w<z)z=w;if(w>Z)Z=w
    }
    bounds[b]=x-clearance;bounds[b+1]=y-clearance;bounds[b+2]=z-clearance;
    bounds[b+3]=X+clearance;bounds[b+4]=Y+clearance;bounds[b+5]=Z+clearance
  }
  box.min.fromArray(bounds,b);box.max.fromArray(bounds,b+3);
  return f.intersectsBox(box)
}
function trimStand(renderer,scene,cam,g){
  if(!compatible(this,cam))return;
  if(g.drawRange.start||g.drawRange.count!==Infinity)return;
  const f=currentView(cam),n=Math.ceil(g.index.count/stride);
  const {center,radius}=g.boundingSphere;
  let inside=true;
  for(const plane of f.planes)if(plane.distanceToPoint(center)<=radius+clearance){inside=false;break}
  if(inside)return;
  const bounds=this.userData.spanBounds??=new Float32Array(n*6).fill(NaN);
  let a=0,b=n;
  while(a<b&&!visible(g,bounds,a,f))a++;
  while(a<b-1&&!visible(g,bounds,b-1,f))b--;
  if(a||b!==n){
    this.userData.shortDraw=true;
    if(a===b)g.setDrawRange(0,0);
    else g.setDrawRange(a*stride,Math.min(b*stride,g.index.count)-a*stride)
  }
}
function restoreStand(renderer,scene,cam,g){
  if(this.userData.shortDraw){
    g.setDrawRange(0,Infinity);
    this.userData.shortDraw=false
  }
}
export function trimTree(mesh){
  if(mesh.geometry.index.count>=stride){
    mesh.onBeforeRender=trimStand;
    mesh.onAfterRender=restoreStand
  }
  return mesh
}
