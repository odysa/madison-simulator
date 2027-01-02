// Winter-only Lake Mendota installations: the iconic UW-Madison Pail & Shovel
// Lady Liberty rising from the frozen lake ice (sculpted GLB with a warmly lit
// night torch) and the Memorial Union Winter Carnival / Frozen Assets plaza.
import * as T from 'three';
import {Batch} from './mesh.js';
import {PI,TAU,clamp} from './geo.js';
import {common,material} from './light.js';
import {buntingPennant} from './flag-cloth.js';
import {asset,imageFromBlob} from './game-assets.js';
import {
  WINTER_LIBERTY,WINTER_CARNIVAL_CENTER,WINTER_LAKE_LIGHTS,
  TENTS,FIRE_PITS,POSTS,RINK,KITE_SPECS,registerWinterCollisions
} from './winter-lake-site.js';
export {WINTER_LIBERTY,WINTER_CARNIVAL_CENTER,WINTER_LAKE_LIGHTS,registerWinterCollisions};

const GLB_MAGIC=0x46546c67;
const CHUNK_JSON=0x4e4f534a;
const CHUNK_BIN=0x004e4942;
const COMPONENT_ARRAYS={
  5120:Int8Array,
  5121:Uint8Array,
  5122:Int16Array,
  5123:Uint16Array,
  5125:Uint32Array,
  5126:Float32Array
};
const TYPE_COUNTS={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};

/**
 * Decode the static two-primitive glTF 2.0 Lady Liberty GLB (patina body +
 * sculpted golden torch flame + shared embedded WebP albedo). Works in both
 * browsers and pure-Node tests without bundling GLTFLoader.
 */
export function parseLibertyGLB(buffer){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.byteLength<28||view.getUint32(0,true)!==GLB_MAGIC||view.getUint32(4,true)!==2){
    throw new Error('Invalid Lady Liberty GLB header')
  }
  const jsonLen=view.getUint32(12,true);
  if(view.getUint32(16,true)!==CHUNK_JSON)throw new Error('Missing Lady Liberty JSON chunk');
  const gltf=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+jsonLen)));
  const binHeader=20+jsonLen;
  if(view.getUint32(binHeader+4,true)!==CHUNK_BIN)throw new Error('Missing Lady Liberty BIN chunk');
  const binStart=bytes.byteOffset+binHeader+8;
  const binBuf=bytes.buffer;

  const accessor=idx=>{
    const acc=gltf.accessors[idx];
    const bv=gltf.bufferViews[acc.bufferView];
    const Ctor=COMPONENT_ARRAYS[acc.componentType];
    const size=TYPE_COUNTS[acc.type];
    const byteOffset=binStart+(bv.byteOffset||0)+(acc.byteOffset||0);
    const slice=new Ctor(binBuf,byteOffset,acc.count*size);
    return {array:new Ctor(slice),size,normalized:!!acc.normalized}
  };
  const buildGeometry=(prim,name)=>{
    const g=new T.BufferGeometry();
    for(const [gltfAttr,threeAttr] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv']]){
      if(prim.attributes[gltfAttr]==null)continue;
      const {array,size,normalized}=accessor(prim.attributes[gltfAttr]);
      g.setAttribute(threeAttr,new T.BufferAttribute(array,size,normalized))
    }
    if(prim.indices!=null){
      const idxAcc=accessor(prim.indices);
      g.setIndex(new T.BufferAttribute(idxAcc.array,1))
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    g.name=name;
    return g
  };

  const prims=gltf.meshes?.[0]?.primitives||[];
  if(!prims.length)throw new Error('Lady Liberty GLB contains no primitives');
  let bodyPrim=prims[0],flamePrim=prims[1]||null;
  for(const p of prims){
    const matName=gltf.materials?.[p.material]?.name||'';
    if(/flame/i.test(matName))flamePrim=p;
    else if(/patina|body/i.test(matName))bodyPrim=p
  }

  const img=gltf.images?.[0];
  let imageSlice=null;
  if(img&&img.bufferView!=null){
    const bv=gltf.bufferViews[img.bufferView];
    const start=binHeader+8+(bv.byteOffset||0);
    imageSlice={
      bytes:bytes.slice(start,start+bv.byteLength),
      mimeType:img.mimeType||'image/webp'
    }
  }
  return {
    bodyGeometry:buildGeometry(bodyPrim,'Lady Liberty statue'),
    flameGeometry:flamePrim?buildGeometry(flamePrim,'Lady Liberty sculpted flame'):null,
    imageSlice,
    byteLength:bytes.byteLength
  }
}

let cachedGLBBytes=null;
function fetchLibertyBytes(){
  if(!cachedGLBBytes){
    cachedGLBBytes=asset('art/lady-liberty.glb').catch(err=>{
      cachedGLBBytes=null;
      throw err
    })
  }
  return cachedGLBBytes
}

// Dual WebGL 2 + WebGPU lit textured statue shader:
// WebGPU classifies uniforms.map as kind 13 (detailSheet binding 5) with full
// sun shadows, sky hemisphere, local torch light and atmospheric fog; WebGL 2
// runs matching campus lighting via common's visibility/litAt/fogged.
const libertyVertex=common+`
varying vec3 vP,vN;varying vec2 vUv;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vP=p.xyz;
  vN=normalize(mat3(modelMatrix)*normal);
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const libertyFragment=common+`
uniform sampler2D map;
varying vec3 vP,vN;varying vec2 vUv;
void main(){
  vec4 tex=texture2D(map,vUv);
  if(tex.a<.4)discard;
  vec3 n=normalize(vN);
  if(!gl_FrontFacing)n=-n;
  float sh=visibility(vP,n);
  gl_FragColor=vec4(fogged(litAt(tex.rgb,n,sh,vP),vP),1.);
}`;

function libertyBodyMaterial(light,map){
  const m=material({...light.u,map:{value:map}},libertyVertex,libertyFragment);
  m.side=T.DoubleSide;
  return m
}

function lowSnowApron(m,cx,cz,rx,rz,seed){
  // Subtle low wind-packed snow skirt hugging the ice contact line (no bulbous mounds).
  m.oval(cx,.015,cz,rx,0.08,rz,0xe6eff6,14,3);
  for(let i=0;i<7;i++){
    const a=i*TAU/7+seed;
    const dx=Math.cos(a)*rx*.82,dz=Math.sin(a)*rz*.82;
    const w=.48+.24*Math.abs(Math.sin(i*1.9+seed));
    const h=.06+.045*Math.abs(Math.cos(i*2.3+seed));
    m.oval(cx+dx,h*.35,cz+dz,w,h,w*.8,i%3===0?0xd2e3ee:0xeaf1f7,7,3)
  }
}

function welcomeSignTexture(){
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');
  c.width=1024;c.height=512;
  const g=c.getContext('2d');
  g.fillStyle='#f4efe3';g.fillRect(0,0,1024,512);
  g.strokeStyle='#a81622';g.lineWidth=18;g.strokeRect(18,18,988,476);
  g.fillStyle='#b81722';g.fillRect(28,28,968,162);
  g.fillStyle='#f7f3e8';g.textAlign='center';g.textBaseline='middle';
  g.font='800 72px sans-serif';
  g.fillText('UW WINTER CARNIVAL',512,110);
  g.fillStyle='#1f3246';
  g.font='700 58px sans-serif';
  g.fillText('FROZEN LAKE MENDOTA',512,272);
  g.fillStyle='#4a6178';
  g.font='600 36px sans-serif';
  g.fillText('LADY LIBERTY  ·  KITES ON MENDOTA  ·  POND HOCKEY',512,374);
  g.fillStyle='#b81722';
  g.font='700 30px sans-serif';
  g.fillText('MEMORIAL UNION TERRACE  ·  MADISON, WI',512,442);
  const tex=new T.CanvasTexture(c);
  tex.anisotropy=4;
  return tex
}

function buildFireTongues(mat){
  // Multi-tongued irregular campfire cluster instead of a single smooth cone.
  const b=new Batch();
  const tongues=[
    [0,0,0,.22,.92,.04,-.02],
    [.18,.02,.10,.15,.68,.07,.05],
    [-.17,.02,.11,.14,.64,-.06,.04],
    [.05,.02,-.18,.15,.72,.03,-.06],
    [-.12,.02,-.14,.13,.56,-.05,-.04]
  ];
  for(const [x,y,z,r,h,tx,tz] of tongues){
    b.tube([x,y,z],[x+tx,y+h,z+tz],r,.018,0xffffff,6,0,0,true)
  }
  return new T.Mesh(b.geometry(),mat)
}

function buildCarnival(solidBatch,fireMat){
  const timber=0x7c5b3e,cedar=0x9c724c,iron=0x2c3035,steel=0xb9bec2,snow=0xe6eef5;
  const badgerRed=0xc01924,cream=0xf3eee4,gold=0xe6b132,skyBlue=0x3d7fb8;

  // Subtle low wind-blown snow aprons right at Lady Liberty's emerging contact bases.
  const lc=Math.cos(WINTER_LIBERTY.yaw),ls=Math.sin(WINTER_LIBERTY.yaw);
  const libPt=(lx,lz)=>[WINTER_LIBERTY.x+lx*lc+lz*ls,WINTER_LIBERTY.z-lx*ls+lz*lc];
  const [hx,hz]=libPt(2.35,-.30);
  const [ax,az]=libPt(-2.70,-.52);
  lowSnowApron(solidBatch,hx,hz,3.4,2.4,.5);
  lowSnowApron(solidBatch,ax,az,1.7,1.3,2.1);

  // 1. Festival warming canopy tents & hot-cocoa booths.
  for(const t of TENTS){
    solidBatch.at(t.x,0,t.z,t.rot);
    const half=1.72,eave=2.36,peak=3.42;
    for(const sx of [-half,half])for(const sz of [-half,half]){
      solidBatch.cyl(sx,eave*.5,sz,.042,eave,steel,6);
      solidBatch.box(sx,.11,sz,.28,.22,.28,0x373c42)
    }
    const corners=[[-half,eave,-half],[half,eave,-half],[half,eave,half],[-half,eave,half]];
    const apex=[0,peak,0];
    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[(i+1)%4];
      solidBatch.tri(a,b,apex,i%2?t.trim:t.canopy);
      solidBatch.quad([a[0],eave-.34,a[2]],[b[0],eave-.34,b[2]],b,a,t.canopy)
    }
    solidBatch.box(0,.84,.72,2.45,.07,.76,cedar);
    solidBatch.box(0,.42,.72,2.32,.78,.68,t.trim);
    for(const cx of [-.68,.58]){
      solidBatch.cyl(cx,1.08,.72,.13,.42,steel,8);
      solidBatch.cyl(cx,1.31,.72,.14,.05,iron,8)
    }
    for(const cx of [-.12,.14,.32])solidBatch.cyl(cx,.95,.82,.045,.14,badgerRed,6);
    solidBatch.at()
  }

  // 2. Flanking festival posts & overhead bunting strings (leaving central Lady Liberty view open!).
  for(const [px,pz] of POSTS){
    solidBatch.cyl(px,1.82,pz,.09,3.64,timber,8);
    solidBatch.oval(px,.08,pz,.34,.14,.34,snow,8,3);
    solidBatch.oval(px,3.66,pz,.12,.14,.12,0xfff2d2,8,4)
  }
  const buntingRuns=[
    [POSTS[0],POSTS[1]],[POSTS[1],POSTS[2]],[POSTS[2],POSTS[3]],
    [POSTS[4],POSTS[5]],[POSTS[5],POSTS[6]],[POSTS[6],POSTS[7]]
  ];
  const flagColors=[badgerRed,cream,gold,skyBlue];
  for(const [ri,[[ax0,az0],[bx0,bz0]]] of buntingRuns.entries()){
    const segs=12;
    const len=Math.hypot(bx0-ax0,bz0-az0);
    const ux=(bx0-ax0)/len,uz=(bz0-az0)/len;
    let prev=[ax0,3.52,az0];
    for(let i=1;i<=segs;i++){
      const f=i/segs;
      const cur=[ax0+(bx0-ax0)*f,3.52-.54*4*f*(1-f),az0+(bz0-az0)*f];
      solidBatch.tube(prev,cur,.012,.012,iron,4);
      if(i<segs){
        const mid=[(prev[0]+cur[0])*.5,(prev[1]+cur[1])*.5,(prev[2]+cur[2])*.5];
        const tip=[mid[0]+uz*.06,mid[1]-.40,mid[2]-ux*.06];
        buntingPennant(solidBatch,prev,cur,tip,flagColors[(i+ri)%flagColors.length],2,4)
      }
      prev=cur
    }
  }

  // 3. Welcome sign frame flanking the Lakeside Steps entrance.
  solidBatch.at(35.8,0,-7.4,.34);
  for(const sx of [-1.18,1.18])solidBatch.cyl(sx,1.08,0,.065,2.16,timber,7);
  solidBatch.box(0,1.46,0,2.52,1.26,.09,timber);
  solidBatch.at();

  // 4. Two warming fire pits with cedar benches & multi-tongued animated flames.
  const fireFlames=[];
  for(const pit of FIRE_PITS){
    solidBatch.at(pit.x,0,pit.z,pit.yaw);
    solidBatch.cyl(0,.04,0,1.18,.08,0x6e553d,12);
    solidBatch.cyl(0,.28,0,.78,.28,iron,14,.58);
    solidBatch.cyl(0,.44,0,.84,.06,0x3c4147,14,.80);
    for(let k=0;k<5;k++){
      const a=k*TAU/5+.2;
      solidBatch.tube([Math.cos(a)*.46,.42,Math.sin(a)*.46],[-Math.cos(a)*.12,.70,-Math.sin(a)*.12],.07,.055,k%2?0x6d4b31:0xcdc5b8,5)
    }
    for(const a of [-1.25,0,1.25]){
      const ang=PI+a;
      solidBatch.at(pit.x+Math.sin(ang)*2.55,0,pit.z+Math.cos(ang)*2.55,pit.yaw+ang+PI);
      solidBatch.box(0,.46,0,1.76,.08,.44,cedar);
      for(const lx of [-.68,.68])solidBatch.box(lx,.22,0,.12,.44,.38,timber);
      solidBatch.at()
    }
    const g=new T.Group();
    g.position.set(pit.x,.48,pit.z);
    const embers=new T.Mesh(new T.CylinderGeometry(.50,.56,.10,12),fireMat.embers);
    const outer=buildFireTongues(fireMat.outer);
    const inner=buildFireTongues(fireMat.inner);
    inner.scale.set(.62,.68,.62);
    inner.rotation.y=.8;
    g.add(embers,outer,inner);
    fireFlames.push({g,outer,inner,phase:pit.x*.37});
    solidBatch.at()
  }

  // 5. Cleared skating & pond-hockey rink (snow berms + two red hockey goals + benches).
  const segs=36;
  for(let i=0;i<segs;i++){
    const a0=i*TAU/segs,a1=(i+1)*TAU/segs,am=(a0+a1)*.5;
    if(Math.abs(am-PI*.5)<.22||Math.abs(am-PI)<.24)continue;
    const x0=RINK.x+Math.cos(a0)*RINK.rx,z0=RINK.z+Math.sin(a0)*RINK.rz;
    const x1=RINK.x+Math.cos(a1)*RINK.rx,z1=RINK.z+Math.sin(a1)*RINK.rz;
    solidBatch.tube([x0,.16,z0],[x1,.16,z1],.42,.42,snow,6)
  }
  for(const side of [-1,1]){
    const gx=RINK.x+side*8.4;
    solidBatch.at(gx,0,RINK.z,side>0?-PI/2:PI/2);
    const hw=.92,h=1.18,d=.64;
    solidBatch.tube([-hw,0,0],[-hw,h,0],.038,.038,badgerRed,6);
    solidBatch.tube([hw,0,0],[hw,h,0],.038,.038,badgerRed,6);
    solidBatch.tube([-hw,h,0],[hw,h,0],.038,.038,badgerRed,6);
    solidBatch.tube([-hw,0,0],[-hw,0,-d],.034,.034,badgerRed,5);
    solidBatch.tube([hw,0,0],[hw,0,-d],.034,.034,badgerRed,5);
    solidBatch.tube([-hw,0,-d],[hw,0,-d],.034,.034,badgerRed,5);
    solidBatch.tube([-hw,h,0],[-hw*.82,h*.84,-d*.78],.028,.028,badgerRed,5);
    solidBatch.tube([hw,h,0],[hw*.82,h*.84,-d*.78],.028,.028,badgerRed,5);
    solidBatch.tube([-hw*.82,h*.84,-d*.78],[hw*.82,h*.84,-d*.78],.028,.028,badgerRed,5);
    for(let k=1;k<6;k++){
      const u=-hw+k*2*hw/6;
      solidBatch.tube([u,h,0],[u*.82,h*.84,-d*.78],.012,.012,cream,4);
      solidBatch.tube([u*.82,h*.84,-d*.78],[u,0,-d],.012,.012,cream,4)
    }
    solidBatch.at()
  }
  for(const bx of [RINK.x-3.2,RINK.x+3.2]){
    solidBatch.at(bx,0,RINK.z+RINK.rz+1.15,0);
    solidBatch.box(0,.46,0,2.2,.08,.44,cedar);
    for(const lx of [-.86,.86])solidBatch.box(lx,.22,0,.12,.44,.38,timber);
    solidBatch.at()
  }
  return fireFlames
}

function buildKites(group,light){
  const kites=[];
  const stringGeo=new T.CylinderGeometry(.009,.009,1,4);
  stringGeo.translate(0,.5,0);
  const stringMat=new T.MeshBasicMaterial({color:0x54606e,transparent:true,opacity:.48});
  const up=new T.Vector3(0,1,0);
  for(const spec of KITE_SPECS){
    const anchor=new T.Vector3(spec.ax,.08,spec.az);
    const kite=new T.Group();
    const b=new Batch();
    if(spec.shape==='diamond'){
      b.tri([0,0,0],[1.05,.55,0],[0,1.55,.08],spec.color);
      b.tri([0,0,0],[0,1.55,.08],[-1.05,.55,0],spec.accent);
      b.tri([0,0,0],[1.05,.55,0],[0,-1.15,.06],spec.accent);
      b.tri([0,0,0],[0,-1.15,.06],[-1.05,.55,0],spec.color);
      for(let k=1;k<=4;k++){
        const y=-1.15-k*.72,x=Math.sin(k*1.3)*.22;
        b.box(x,y,.04,.34,.12,.04,k%2?spec.color:spec.accent)
      }
      b.tube([0,-1.15,.04],[0,-4.1,.04],.014,.014,0xebe7df,4)
    }else{
      b.tri([0,1.35,.06],[1.65,-.65,0],[0,-.35,.14],spec.color);
      b.tri([0,1.35,.06],[0,-.35,.14],[-1.65,-.65,0],spec.color);
      b.tri([0,1.35,.07],[.72,-.48,.05],[-.72,-.48,.05],spec.accent);
      for(const s of [-1,1])b.tube([s*1.25,-.58,0],[s*1.4,-3.1,0],.032,.018,spec.accent,4)
    }
    const mesh=b.mesh(light.solid,false);
    mesh.name='Winter festival kite';
    kite.add(mesh);
    kite.position.set(spec.ax+spec.dx,spec.h,spec.az+spec.dz);
    kite.rotation.set(-.52,.35,0,'YXZ');
    group.add(kite);

    const stake=new Batch();
    stake.cyl(spec.ax,.22,spec.az,.04,.44,0x7c5b3e,5);
    const tether=new T.Mesh(stringGeo,stringMat);
    tether.name='Kite tether';
    tether.position.copy(anchor);
    const dir=kite.position.clone().sub(anchor);
    tether.scale.set(1,dir.length(),1);
    tether.quaternion.setFromUnitVectors(up,dir.normalize());
    group.add(stake.mesh(light.solid,false),tether);
    kites.push({kite,tether,anchor,spec})
  }
  return {kites,stringGeo,stringMat}
}

const _up=new T.Vector3(0,1,0),_dir=new T.Vector3();

export class WinterLake{
  constructor(scene,world,light){
    this.world=world;
    this.light=light;
    this.disposed=false;
    this.libertyLoaded=false;
    this.libertyLoading=null;
    this.libertyTex=null;
    this.libertyFlameMat=null;
    this.group=new T.Group();
    this.group.name='Winter Lake Mendota Carnival';
    this.group.visible=!!world.lakeFrozen;
    scene.add(this.group);

    // Root container for the sculpted Lady Liberty GLB emerging from frozen Lake Mendota.
    this.libertyGroup=new T.Group();
    this.libertyGroup.name='Lady Liberty on Lake Mendota';
    this.libertyGroup.position.set(WINTER_LIBERTY.x,0,WINTER_LIBERTY.z);
    this.libertyGroup.rotation.y=WINTER_LIBERTY.yaw;
    this.group.add(this.libertyGroup);

    // Night-only subtle animated flame aura perched at the sculpted torch tip
    // (hidden in bright daylight so the sculpted burnished-gold flame shines cleanly).
    this.auraMat=new T.MeshBasicMaterial({
      color:0xffb83c,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide
    });
    const auraBatch=new Batch();
    const licks=[
      [0,0,0,.38,1.55,.08,-.05],
      [.22,.10,.14,.24,1.15,.12,.08],
      [-.24,.08,.12,.25,1.22,-.10,.06],
      [.06,.12,-.22,.22,1.10,.04,-.10]
    ];
    for(const [x,y,z,r,h,tx,tz] of licks){
      auraBatch.tube([x,y,z],[x+tx,y+h,z+tz],r,.02,0xffffff,6,0,0,true)
    }
    this.flameAura=new T.Mesh(auraBatch.geometry(),this.auraMat);
    this.flameAura.name='Lady Liberty torch night flame aura';
    this.flameAura.position.set(-5.03,6.72,-.80);
    this.flameAura.visible=false;
    this.libertyGroup.add(this.flameAura);

    this.fireMat={
      embers:new T.MeshStandardMaterial({
        color:0x2b1005,emissive:0xd9420e,emissiveIntensity:.95,
        roughness:.85,metalness:0
      }),
      outer:new T.MeshStandardMaterial({
        color:0x3d1806,emissive:0xff6a14,emissiveIntensity:1.15,
        roughness:.4,metalness:0,side:T.DoubleSide
      }),
      inner:new T.MeshStandardMaterial({
        color:0x55360a,emissive:0xffdf70,emissiveIntensity:1.5,
        roughness:.3,metalness:0,side:T.DoubleSide
      })
    };

    const solid=new Batch();
    this.fires=buildCarnival(solid,this.fireMat);
    const carnival=solid.mesh(light.solid,true);
    carnival.name='Winter Carnival plaza';
    this.group.add(carnival);
    for(const f of this.fires)this.group.add(f.g);

    // Welcome sign canvas aligned flush with the timber backing board (Batch.at rotates -angle).
    const signTex=welcomeSignTexture();
    if(signTex){
      this.signTex=signTex;
      this.signMat=new T.MeshStandardMaterial({
        color:0x202020,map:signTex,emissiveMap:signTex,emissive:0xffffff,emissiveIntensity:.78,
        roughness:.7,metalness:0,side:T.DoubleSide
      });
      const signGeo=new T.PlaneGeometry(2.38,1.14);
      const signBoard=new T.Group();
      signBoard.position.set(35.8,1.46,-7.4);
      signBoard.rotation.y=-.34;
      const front=new T.Mesh(signGeo,this.signMat);front.position.z=.052;front.name='Winter Carnival sign';
      const back=new T.Mesh(signGeo,this.signMat);back.position.z=-.052;back.rotation.y=PI;back.name='Winter Carnival sign back';
      signBoard.add(front,back);
      this.group.add(signBoard)
    }

    const built=buildKites(this.group,light);
    this.kites=built.kites;
    this.kiteShared=[built.stringGeo,built.stringMat];

    if(this.group.visible)this.ensureLiberty()
  }
  ensureLiberty(){
    if(this.libertyLoaded||this.libertyLoading||this.disposed)return this.libertyLoading;
    if(typeof fetch!=='function'||typeof document==='undefined')return null;
    this.libertyLoading=(async()=>{
      const bytes=await fetchLibertyBytes();
      if(this.disposed)return;
      const parsed=parseLibertyGLB(bytes);
      let tex=null;
      if(parsed.imageSlice){
        const img=await imageFromBlob(new Blob([parsed.imageSlice.bytes],{type:parsed.imageSlice.mimeType}));
        if(this.disposed){
          parsed.bodyGeometry.dispose();
          parsed.flameGeometry?.dispose();
          return
        }
        tex=new T.Texture(img);
        tex.flipY=false;
        tex.magFilter=T.LinearFilter;
        tex.minFilter=T.LinearMipmapLinearFilter;
        tex.anisotropy=4;
        tex.needsUpdate=true;
        this.libertyTex=tex
      }
      const bodyMat=libertyBodyMaterial(this.light,tex);
      const bodyMesh=new T.Mesh(parsed.bodyGeometry,bodyMat);
      bodyMesh.name='Lady Liberty statue';
      bodyMesh.castShadow=true;
      bodyMesh.receiveShadow=true;
      this.libertyGroup.add(bodyMesh);

      if(parsed.flameGeometry){
        this.libertyFlameMat=new T.MeshStandardMaterial({
          color:0x4f3e1e,
          map:tex,
          emissiveMap:tex,
          emissive:new T.Color(0xffe09a),
          emissiveIntensity:.76,
          roughness:.32,
          metalness:.12,
          side:T.DoubleSide
        });
        const flameMesh=new T.Mesh(parsed.flameGeometry,this.libertyFlameMat);
        flameMesh.name='Lady Liberty torch flame';
        flameMesh.castShadow=true;
        this.libertyGroup.add(flameMesh)
      }
      this.libertyLoaded=true
    })().catch(err=>{
      this.libertyLoading=null;
      console.warn('Lady Liberty GLB load failed:',err)
    });
    return this.libertyLoading
  }
  setVisible(frozen){
    this.group.visible=!!frozen;
    if(frozen)this.ensureLiberty()
  }
  update(time,camera,night=0){
    const active=!!this.world.lakeFrozen;
    this.group.visible=active;
    if(!active)return;
    if(!this.libertyLoaded&&!this.libertyLoading)this.ensureLiberty();

    // Burnished gold sculpted flame by day; blazing flickering golden-amber torch at dusk & night.
    const duskGlow=clamp(night*1.25+(this.light?.u?.dusk?.value?.z??0)*.55);
    const flicker=1+.12*Math.sin(time*7.3)+.06*Math.sin(time*13.7)+.03*Math.cos(time*19.1);
    if(this.libertyFlameMat){
      this.libertyFlameMat.emissive.setRGB(1,.88-duskGlow*.22,.60-duskGlow*.42);
      this.libertyFlameMat.emissiveIntensity=(.76+duskGlow*3.2)*(1-duskGlow*.16+duskGlow*.16*flicker)
    }
    const showAura=duskGlow>.05;
    this.flameAura.visible=showAura;
    if(showAura){
      this.auraMat.opacity=clamp(duskGlow*.34*flicker,0,.46);
      this.flameAura.scale.set(
        1+.06*Math.sin(time*8.7),
        .85+duskGlow*.30+.10*Math.sin(time*9.4),
        1+.06*Math.cos(time*7.9)
      );
      this.flameAura.rotation.z=.08*Math.sin(time*6.1)
    }
    if(this.signMat)this.signMat.emissiveIntensity=.78-.42*night;

    const firePower=1.0+duskGlow*1.6;
    this.fireMat.embers.emissiveIntensity=(.85+duskGlow*1.2)*flicker;
    this.fireMat.outer.emissiveIntensity=firePower*flicker;
    this.fireMat.inner.emissiveIntensity=(firePower*1.32)*flicker;
    for(const f of this.fires){
      const p=time*7.8+f.phase;
      f.outer.scale.set(1+.08*Math.sin(p),1+.14*Math.cos(p*1.3),1+.08*Math.cos(p));
      f.inner.scale.set(.62+.06*Math.cos(p*1.5),.68+.12*Math.sin(p*1.7),.62+.06*Math.sin(p*1.2))
    }

    for(const {kite,tether,anchor,spec} of this.kites){
      const p=time*.92+spec.phase;
      const kx=spec.ax+spec.dx+Math.sin(p)*.95+Math.cos(p*.53)*.45;
      const ky=spec.h+Math.sin(p*1.37)*.55;
      const kz=spec.az+spec.dz+Math.cos(p*.77)*.65;
      kite.position.set(kx,ky,kz);
      kite.rotation.z=.18*Math.sin(p*1.15);
      kite.rotation.y=.35+.14*Math.cos(p*.7);
      _dir.set(kx-anchor.x,ky-anchor.y,kz-anchor.z);
      const len=_dir.length();
      tether.scale.set(1,len,1);
      if(len>.001)tether.quaternion.setFromUnitVectors(_up,_dir.divideScalar(len))
    }
  }
  dispose(){
    this.disposed=true;
    this.group.removeFromParent();
    this.signTex?.dispose();
    this.libertyTex?.dispose();
    for(const r of this.kiteShared||[])r.dispose?.();
    this.group.traverse(o=>{
      o.geometry?.dispose?.();
      if(o.material&&o.material!==this.light.solid)o.material.dispose?.()
    });
    this.group.clear()
  }
}
