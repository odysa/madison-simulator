// node tests/architectural-trim.mjs
// Check the street-facing geometry of repeated door leaves and car parks.
// Traces include oblique views, two different setback depths and the
// individual guard walls between the openings.
import assert from 'node:assert/strict';
import * as T from 'three';
import {Batch} from '../src/mesh.js';
import {leafDoor} from '../src/landmark-kit.js';
import {BRONZE,GLASS,ENAMEL,PARKING_BAY} from '../src/landmark-surfaces.js';
import {decks,deckStyles,parking} from '../src/district-parking.js';

const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),ray=new T.Raycaster();
function trace(m,fn){
  const mesh=m.mesh(mat);
  const {tile}=mesh.geometry.attributes;
  fn((x,y,angle=0)=>{
    ray.set(new T.Vector3(x,y,3),new T.Vector3(angle,0,-1).normalize());
    const hit=ray.intersectObject(mesh,false)[0];
    assert(hit,'hole at '+[x,y,angle]);
    return [hit.point.z,tile.getX(hit.face.a)]
  });
  mesh.geometry.dispose()
}
function sample([z,t],depth,tile){
  assert.equal(t,tile);
  assert(Math.abs(z-depth)<.00001,'depth '+[z,depth])
}

for(const n of [1,2,3,4]){
  const m=new Batch();
  m.buildingLod=0;
  leafDoor(m,0,0,0,n,2.4,n);
  trace(m,hit=>{
    for(let j=0;j<n;j++){
      const x=j+.5-n/2;
      sample(hit(x+.18,1.86),.084,GLASS);
      sample(hit(x,1.86),.139,ENAMEL);
      sample(hit(x+.27,2.346),.0685,ENAMEL);
      sample(hit(x+.17,2.4*.558),.15,ENAMEL);
      sample(hit(x+(j%2?-1:1)*.429,1.024),.1995,BRONZE);
      sample(hit(x-.249,.05),.274,BRONZE);
      // Look across the edge of the pull between its front and the door.
      const side=j%2?-1:1,u=x+side*.429;
      sample(hit(u+side*(.02+2.9*.31),1.024,-side*.31),.1,BRONZE)
    }
  });
  assert.equal(m.idx.length/3,14+46*n)
}

const ring=[-8,-12,8,-12,8,0,-8,0];
let openings=0;
for(const [id,[lot,h,n]] of Object.entries(decks)){
  if(lot===63)continue;
  const style=deckStyles[lot];
  for(const lod of [0,1,2]){
    const m=new Batch();
    parking(m,[+id,'','',0,0,0,[ring]],{altitude:()=>0},lod);
    const d=lod?.002:.451;
    trace(m,hit=>{
      for(let j=0;j<n;j++){
        const level=h/n*j;
        for(const angle of [-.078,0,.078]){
          const x=3.2;
          sample(hit(x,level+.564,angle),0,j?style.spandrelTile:style.baseTile);
          sample(hit(x,level+1.42,angle),-d,PARKING_BAY);
          sample(hit(x,level+h/n-.62,angle),-d,PARKING_BAY);
          sample(hit(x,level+h/n+.31,angle),0,style.spandrelTile);
          openings++
        }
      }
    });
    if(lod)assert.equal(m.idx.length/3,4*(4+2*n)+2)
  }
}
console.log({openings})
