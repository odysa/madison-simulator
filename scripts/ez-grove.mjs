// Offline only. From the project root run:
// npm install --prefix /tmp/ez --ignore-scripts @dgreenheck/ez-tree@1.1.0 three@0.188.0
// node scripts/ez-grove.mjs /tmp/ez
// The Three.js import must resolve to the same module as EZ-Tree's.
// Only geometry is baked. Skip loading images in Node and reuse the game atlas.
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const ez=resolve(process.argv[2],'node_modules/@dgreenheck/ez-tree/build/ez-tree.es.js');
const threePath=createRequire(ez).resolve('three').replace(/three\.cjs$/,'three.module.js');
const T=await import(pathToFileURL(threePath));
T.TextureLoader.prototype.load=()=>new T.Texture();
const {Tree,TreePreset}=await import(pathToFileURL(ez));
const chunks=[];
for (const [i,seed] of [35729,45683,83742,87511].entries()){
  const g=new Tree(),o=structuredClone(TreePreset[i<2?'Oak Medium':'Ash Medium']);
  o.seed=seed;
  const b=o.branch;
  b.radius[0]=i<2?1.66:1.89;
  b.gnarliness[0]=.026;
  b.force.strength=.03;
  b.start[1]=.50;b.gnarliness[1]=.09;b.gnarliness[2]=.14;
  b.children={0:6,1:4,2:2};
  b.sections={0:10,1:5,2:3,3:2};
  b.segments={0:9,1:5,2:4,3:3};
  b.angle[1]=52;b.angle[2]=45;b.angle[3]=36;
  b.length[1]=i<2?16:19;
  b.length[2]=10;
  b.length[3]=6;
  b.radius[1]=.7;b.radius[2]=.56;b.radius[3]=.53;
  o.leaves.size=6.6;o.leaves.sizeVariance=.33;o.leaves.count=10;
  o.leaves.billboard='single';
  g.loadFromJson(o);
  // EZ-Tree's first section is a cylinder. Widen only its lowest ring
  // into an uneven root collar and carry the trunk lean through every
  // attached shoot. Use the post-deformation envelope for normalization.
  const wood=g.branchesMesh.geometry.attributes;
  for(let j=0;j<=b.segments[0];j++){
    const theta=j*2*Math.PI/b.segments[0];
    const flare=1.93+.25*Math.cos(4*theta)+.13*Math.sin(3*theta);
    wood.position.setX(j,wood.position.getX(j)*flare);
    wood.position.setZ(j,wood.position.getZ(j)*flare);
    wood.normal.setY(j,.36)
  }
  for(const mesh of [g.branchesMesh,g.leavesMesh]){
    const {position:p}=mesh.geometry.attributes;
    for(let j=0;j<p.count;j++){
      const h=p.getY(j)/b.length[0];
      p.setX(j,p.getX(j)+2.42*Math.min(h,.9));
      p.setZ(j,p.getZ(j)+.85*Math.sin(h*3.8))
    }
  }
  const a=g.leavesMesh.geometry.attributes.position;
  let high=0,radius=0;
  for(let j=0;j<a.count;j++){
    high=Math.max(high,a.getY(j));
    radius=Math.max(radius,Math.hypot(a.getX(j),a.getZ(j)))
  }
  // Lengths normalized independently so each survey record controls height
  // and crown spread. Stored normals account for this nonuniform scale.
  for(const mesh of [g.branchesMesh,g.leavesMesh]){
    const {attributes:{position:p,normal:n,uv},index}=mesh.geometry;
    const data=Buffer.alloc(4+11*p.count+index.count*2);
    data.writeUInt16LE(p.count);
    data.writeUInt16LE(index.count,2);
    const normal=new T.Vector3();
    let off=4;
    for(let j=0;j<p.count;j++){
      data.writeInt16LE(Math.round(p.getX(j)*32767/radius),off);
      data.writeInt16LE(Math.round(p.getY(j)*32767/high),off+2);
      data.writeInt16LE(Math.round(p.getZ(j)*32767/radius),off+4);
      normal.set(n.getX(j)*radius,n.getY(j)*high,n.getZ(j)*radius).normalize();
      data.writeInt8(Math.round(normal.x*127),off+6);
      data.writeInt8(Math.round(normal.y*127),off+7);
      data.writeInt8(Math.round(normal.z*127),off+8);
      data.writeUInt8(Math.round(uv.getX(j)*255),off+9);
      data.writeUInt8(Math.round(uv.getY(j)*255),off+10);
      off+=11
    }
    for(let j=0;j<index.count;j++,off+=2)data.writeUInt16LE(index.getX(j),off);
    chunks.push(data)
  }
}
writeFileSync('src/webgpu/ez-grove.bin.gz',gzipSync(Buffer.concat(chunks),{level:9}))
