import {writeBlocker} from './penumbra.js';
/** Measured shore crossings, layered dry grasses, ferns and litter.
 * Scanned natural objects keep close surfaces recognizable. One small
 * instanced bucket per LOD/shape replaces per-stone draw calls. */
import * as T from 'three';
import {clamp,closest,random,TAU,inPolygon,unpack} from './geo.js';
import {nearMarinaRim} from './marina-grade.js';
import {isShore} from './waterfront.js';
import {material,common,getImage,cutoutMaterial} from './light.js';
import {nativeKernels} from './walk-bridge.js';
import {premultiply} from './specimen-kernel.js';
import {atlasAlpha,atlasKernel,atlasTiles} from './atlas-kernel.js';
import {physicallyBased} from './surface.js';

const vertex=`
uniform float time;
uniform vec2 woodReach;
attribute float source;
varying vec3 vP,vN,vColor;
varying vec2 st;
varying float id,level;
void main(){
  id=source;st=uv;level=position.y;
  float instScale=length(instanceMatrix[0].xyz);
  float cap=id<2.5?woodReach.x:(abs(id-6.)<.5?woodReach.y+5.:min(woodReach.y,9.+instScale*22.));
  float instDist=length(instanceMatrix[3].xz-cameraPosition.xz);
  // Smoothly grow ground plants & stones out of the lawn over the outer 5.5 m
  // of their draw range so vegetation never pops into view in a single frame.
  float grow=smoothstep(cap,max(3.,cap-5.5),instDist);
  vec3 local=position*grow;
  vec3 p=(instanceMatrix*vec4(local,1.)).xyz;
  if((id>=3.&&id<6.)||id>6.5){
    float lean=sin(p.x*.93+p.z*.79+time*1.461)+.54*sin(p.z*1.83-time*2.637);
    p.x+=.043*lean*level*level*grow;
    p.z+=.027*lean*level*grow;
  }
  vP=p;
  mat3 basis=mat3(instanceMatrix);
  vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
  vN=normalize(basis*(normal/scale2));
  vColor=instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const shade=common+physicallyBased+`
uniform sampler2DArray nature;
varying vec3 vP,vN,vColor;
varying vec2 st;
varying float id,level;
void main(){
  float index=floor(id+.5);
  bool plant=index==3.||index==4.||index==5.||index==7.;
  vec4 albedo=texture(nature,vec3(st,index*2.));
  float alpha=maskEdge(albedo.a,.366);
  if(alpha<.018)discard;
  vec4 micro=texture(nature,vec3(st,index*2.+1.));
  vec3 color=albedo.rgb*vColor;
  if(plant)color=seasonTurf(color);
  vec3 n=normalize(vN);
  if(plant) {
    color/=max(.119,albedo.a);
    n.y=abs(n.y)+.56;
    n=normalize(n);
  }
  float relief=1.-smoothstep(9.,29.,distance(vP,cameraPosition));
  vec3 rough=texturedNormal(vP,n,st,vec2(micro.x,1.-micro.y),relief*(plant?.541:.912));
  float light=visibility(vP,n);
  float grains=micro.z;
  float cavity=.478+.522*micro.a;
  float wet=0.;
  if(plant){
    float blade=index==4.||index==7.?1.:.39;
    cavity*=.476+.524*smoothstep(0.,blade*.68,level);
    grains=max(grains,.71);
  }else{
    wet=1.-smoothstep(.041,.217,vP.y+.077*(color.r-.56)+.036*sin(vP.x*3.41+vP.z*.914));
    grains=mix(grains,.247,wet);
    color*=mix(vec3(1.),vec3(.577,.651,.623),wet);
    cavity*=.614+.386*smoothstep(.05,.319,level);
  }
  vec3 c=daylight(color,rough,vP,light,grains,cavity,plant?.29:.628);
  if(plant)c+=color*light*.121*sat(dot(sun,normalize(vP-cameraPosition)));
  else if(wet>.1){
    vec3 v=normalize(vP-cameraPosition);
    c+=skybox(reflect(v,rough))*wet*.191*(.22+.78*pow(1.-sat(dot(-v,rough)),4.));
  }
  gl_FragColor=vec4(fogged(c,vP),alpha);
}`;
const depth=writeBlocker+`
precision highp sampler2DArray;
uniform sampler2DArray nature;
varying vec2 st;
varying float id;
void main(){
  if(texture(nature,vec3(st,floor(id+.5)*2.)).a<.43)discard;
  gl_FragColor=blockerDepth(0.);
}`;
export function woodlandTexture(image,wasm,transpose=false){
  // Stack one row of the atlas vertically. A single read produces four
  // complete layers without rearranging thousands of small typed arrays.
  const side=image.width/4,bytes=side*side*4;
  const d=new Uint8Array(16*bytes);
  const c=document.createElement('canvas');
  c.width=transpose&&wasm?.page?image.width:side;c.height=4*side;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  let tiled=false;
  if(transpose&&wasm?.page){
    ctx.drawImage(image,0,0);
    const p=ctx.getImageData(0,0,c.width,c.height).data;
    tiled=atlasTiles(p,d,side,4,0,16,true,wasm,true);
    if(!tiled)c.width=side
  }
  if(!tiled)for(let y=0;y<4;y++){
    ctx.clearRect(0,0,side,4*side);
    for(let x=0;x<4;x++)ctx.drawImage(image,x*side,y*side,side,side,0,x*side,side,side);
    const p=ctx.getImageData(0,0,side,4*side).data;
    for(let x=0;x<4;x+=2){
      const layer=p.subarray(x*bytes,(x+1)*bytes);
      if(wasm?.page)atlasAlpha(layer,wasm);
      else premultiply(layer,wasm)
    }
    d.set(p,y*4*bytes)
  }
  const a=new T.DataArrayTexture(d,side,side,16);
  a.wrapS=a.wrapT=T.RepeatWrapping;
  a.minFilter=T.LinearMipmapLinearFilter;a.magFilter=T.LinearFilter;
  a.anisotropy=4;a.generateMipmaps=true;a.needsUpdate=true;
  return a
}
function template([raw,indices],id){
  const n=raw.length/8;
  const position=new Float32Array(n*3),normal=new Float32Array(n*3),uv=new Float32Array(n*2);
  for(let j=0;j<n;j++){
    for(let k=0;k<3;k++){
      position[j*3+k]=raw[j*8+k]/16383;
      normal[j*3+k]=raw[j*8+k+3]/127
    }
    uv[j*2]=raw[j*8+6]/16383;uv[j*2+1]=raw[j*8+7]/16383
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(position,3));
  geo.setAttribute('normal',new T.BufferAttribute(normal,3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  geo.setAttribute('source',new T.BufferAttribute(new Float32Array(n).fill(id),1));
  geo.setIndex(indices);
  geo.computeBoundingSphere();return geo
}
export async function woodlandAssets(compact=false){
  nativeKernels(); // Compile in parallel with the images without delaying startup.
  const [bin,image]=await Promise.all([unpack('woodland','art'),getImage('woodland',compact)]);
  const group=JSON.parse(new TextDecoder().decode(bin));
  const assets=group.concat([group[4]]).map((items,k)=>items.map(({lods,height})=>
    ({height,lods:lods.map(data=>template(data,k))})));
  // The compact sheets fit the scalar arena. For the full sheets, use
  // SIMD on each color layer without transposing or copying the others.
  const api=nativeKernels('woodland');
  return {assets,texture:woodlandTexture(image,api&&(compact?api:atlasKernel()||api))}
}

// Intersect the same pair of triangles as the playable DEM at the waterline.
// The resulting ribbon follows small bays omitted by the simplified ring.
function margin(w,X,Z,size,r,put){
  if(X> -46||Z>178)return;
  function segment(a,b,c){
    const hits=[];
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      if((u[2]>.061)===(v[2]>.061))continue;
      const k=(.061-u[2])/(v[2]-u[2]);
      hits.push([u[0]+k*(v[0]-u[0]),u[1]+k*(v[1]-u[1])])
    }
    if(hits.length<2)return;
    const [p,q]=hits;
    const dx=q[0]-p[0],dz=q[1]-p[1],length=Math.hypot(dx,dz);
    const n=Math.round(length*(1.62+r()*2.13)+r()*.5);
    const angle=Math.atan2(-dz,dx);
    const bank=Math.sin(p[0]*.118+p[1]*.032)+Math.cos(p[0]*.02-p[1]*.078);
    for(let j=0;j<n;j++){
      const t=(j+r())/n;
      const x=p[0]+dx*t,z=p[1]+dz*t;
      if(w.deck(x,z)>.1||r()<.08+.064*bank)continue;
      const scale=.345+Math.pow(r(),1.22)*1.322;
      const d=(r()-.64)*.972;
      const u=x+Math.sin(angle)*d,v=z+Math.cos(angle)*d;
      const h=clamp(w.altitude(u,v),-.194,.349);
      const k=bank>.47?(r()<.66?0:1):r()<.658?1:2;
      put(k,u,h,v,scale,angle+r()*2.86,.269+r()*.314,.92+r()*.414,r);
      if(j===0&&r()>.31){
        const a=r()*TAU,dist=.46+r()*.619;
        const s=x+Math.cos(a)*dist,b=z+Math.sin(a)*dist;
        const y=w.altitude(s,b);
        if(y>-.124&&y<.605)put(2,s,y,b,.21+.518*r(),r()*TAU,.43,.779+r()*.31,r)
      }
    }
  }
  const point=(x,z)=>[x,z,w.survey(x,z)];
  for(let x=X;x<X+size;x+=2)for(let z=Z;z<Z+size;z+=2){
    const a=point(x,z),b=point(x+2,z),c=point(x,z+2),d=point(x+2,z+2);
    if(Math.min(a[2],b[2],c[2],d[2])>.061||Math.max(a[2],b[2],c[2],d[2])<.061)continue;
    segment(a,b,c);segment(b,c,d)
  }
}

const size=12;
function cell(w,X,Z,assets){
  const points=[];
  const trail=X<0&&Z<24?[...w.street.near(X+6,Z+6,10)].filter(r=>r[3]==='Howard Temin Lakeshore Path'):[];
  const r=random(X*5291+Z*73513+22451);
  // Scale the model by its largest dimension, and bury its lowest surface.
  function put(k,x,y,z,scale,angle,sink,brightness,r){
    const variant=Math.floor(assets[k].length*r());
    const asset=assets[k][variant];
    const isPlant=(k>=3&&k<=5)||k===7;
    const sy=scale*(isPlant?1.04+r()*.22:.9+r()*.26);
    const offset=asset.height*sy*sink+.014;
    const m=new T.Matrix4().makeRotationY(angle);
    const twist=isPlant?.147:.319;
    m.multiply(new T.Matrix4().makeRotationX((r()-.5)*twist));
    m.scale(new T.Vector3(scale,sy,scale*(.87+.336*r())));
    // onLawn tests the root only. Reserve the plant's spread along the
    // Temin Path too, keeping its scale and the cell's seeded layout.
    if(k>=3)for(const [,width,,,line] of trail){
      const q=closest(line,x,z),clearance=width*.5+.85*scale;
      if(q.dist>=clearance||!q.dist)continue;
      const dx=(x-q.x)/q.dist,dz=(z-q.z)/q.dist;
      for(const d of [0,1,-1,1.5,-1.5]){
        const u=q.x+dx*clearance-dz*d,v=q.z+dz*clearance+dx*d;
        if(w.deck(u,v)||!w.onLawn(u,v))continue;
        if(trail.some(r=>closest(r[4],u,v).dist<clearance-.01))continue;
        x=u;z=v;y=w.altitude(x,z);
        break
      }
    }
    m.setPosition(x,y-offset,z);
    const tint=new T.Color();
    const yellow=r();
    if(isPlant)tint.setRGB(1.01+yellow*.45,1.11-yellow*.127,.82-.149*yellow);
    else tint.setRGB(.974+yellow*.087,.963+yellow*.071,.912+yellow*.093);
    tint.multiplyScalar(brightness);
    // The raw waterline runs through the permanent dock. Exclude stones
    // at the graded rim after sampling, preserving the cell's random stream.
    if(k<3&&nearMarinaRim(x,z))return;
    points.push({m,k,variant,x,z,scale,tint})
  }
  margin(w,X,Z,size,r,put);
  const covers=w.areasGrid.get(X,Z).filter(a=>a[0]===6);
  const grove=X< -49&&Z<113;
  if(!grove&&!covers.length)return points;
  for(let j=0;j<32;j++){
    const x=X+r()*size,z=Z+r()*size,y=w.altitude(x,z);
    if(isShore(x,z)||y<.194||w.deck(x,z)||!w.onLawn(x,z))continue;
    const woods=covers.some(o=>inPolygon(o[1],x,z));
    const shore=grove&&y<2.1;
    if(!woods&&!shore)continue;
    const rand=r();
    if(woods&&rand<.009&&y>1.5){
      put(6,x,y,z,.57+.34*r(),TAU*r(),.27,.897+.17*r(),r);
      continue
    }
    const cover=rand<.168?3:rand<.38?5:rand<.739?4:7;
    const radius=(cover===3?.76:cover===5?.42:.278)*(.67+.853*r());
    put(cover,x,y,z,radius,r()*TAU,.084,.891+r()*.231,r);
    const n=cover===3?2:2+Math.floor(r()*4);
    for(let m=1;m<n;m++){
      const a=r()*TAU,d=radius*(.46+r()*1.612);
      const u=x+Math.cos(a)*d,v=z+Math.sin(a)*d,h=w.altitude(u,v);
      if(h>.172&&w.onLawn(u,v))put(cover,u,h,v,radius*(.438+.63*r()),a,.11,.758+.26*r(),r)
    }
  }
  return points
}
export class Woodland{
  constructor(scene,world,light,{assets,texture}){
    this.scene=scene;this.world=world;this.assets=assets;
    this.reachUniform={value:new T.Vector2(39,24)};
    const u={...light.u,nature:{value:texture},woodReach:this.reachUniform};
    this.surface=cutoutMaterial(u,vertex,shade);
    this.depth=material(u,vertex,depth);
    this.cells=new Map();this.active=new Map();
    this.x=Infinity;this.z=Infinity;
  }
  update(x,z,q,sync=false){
    if(!sync&&this.q===q&&Math.hypot(this.x-x,this.z-z)<3.37)return false;
    this.x=x;this.z=z;this.q=q;
    const reach=[29,39,51][q],close=[6.5,10.,14.2][q],cover=[16.,24.,30.][q];
    this.reachUniform.value.set(reach,cover);
    const batches=new Map(),seen=new Set();
    for(let i=Math.floor((x-reach)/size);i<=Math.floor((x+reach)/size);i++){
      for(let j=Math.floor((z-reach)/size);j<=Math.floor((z+reach)/size);j++){
        const X=i*size,Z=j*size;
        const d=Math.hypot(x-clamp(x,X,X+size),z-clamp(z,Z,Z+size));
        if(d>reach)continue;
        const key=i+j*8192;
        seen.add(key);
        if(!this.cells.has(key))this.cells.set(key,cell(this.world,X,Z,this.assets));
        for(const point of this.cells.get(key)){
          const {k,variant,scale}=point;
          const distance=Math.hypot(point.x-x,point.z-z);
          const maximum=k<3?reach:k===6?cover+5:Math.min(cover,9.+scale*22);
          // Keep a 4 m CPU spawn margin outside the shader's grow-in cap so
          // the 3.37 m update stride never introduces a plant already mid-size.
          if(distance>maximum+4.)continue;
          const lod=distance<close*(k<3?1.:.864)?0:1;
          const id=k*32+variant*2+lod;
          if(!batches.has(id))batches.set(id,{k,geo:this.assets[k][variant].lods[lod],items:[]});
          batches.get(id).items.push(point)
        }
      }
    }
    for(const key of this.cells.keys())if(!seen.has(key))this.cells.delete(key);
    for(const [key,m] of this.active)if(!batches.has(key))m.visible=false;
    let needs=false;
    for(const [key,{geo,items,k}] of batches){
      let m=this.active.get(key);
      if(!m||items.length>m.instanceMatrix.count){
        if(m){this.scene.remove(m);m.dispose()}
        const capacity=2**Math.ceil(Math.log2(Math.max(8,items.length)));
        m=new T.InstancedMesh(geo,this.surface,capacity);
        m.name=k<3?'Shore stone':'Woodland understorey';
        if(k!==4&&k!==7){
          m.userData.depth=this.depth;m.layers.enable(1)
        }
        this.active.set(key,m);this.scene.add(m)
      }
      m.visible=true;m.count=items.length;
      for(let j=0;j<items.length;j++){
        m.setMatrixAt(j,items[j].m);m.setColorAt(j,items[j].tint)
      }
      m.instanceMatrix.needsUpdate=true;
      m.instanceColor.needsUpdate=true;
      m.computeBoundingSphere();
      if(k<4||k===6)needs=true
    }
    return needs
  }
}
