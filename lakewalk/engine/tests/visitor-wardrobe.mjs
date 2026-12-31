// Check every seam type and both LOD streams without a graphics driver.
// Run after the offline garment build with node tests/visitor-wardrobe.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decodeVisitors} from '../src/visitor-library.js';
import {visitorPack} from '../scripts/visitor-packs.mjs';
import {cut} from '../scripts/visitor-cut.mjs';

const packed=readFileSync(new URL('../public/world/visitors.gz',import.meta.url));
const raw=gunzipSync(packed);
const models=decodeVisitors(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const material=(attr,i)=>attr.region.getX(i)===0?Math.max(0,Math.round(255*attr.mimic.getW(i))-128):0;
const layers=new Set(),knit=new Set(),collars=new Set(),trainers=new Set();
const frames=new Set();
let close=0,far=0,eyes=0,total=0;
for(const {id,joints,geometry,distant} of models.values()){
  const attrs=geometry.attributes;
  const {position:p,jointIds:j,weights,mimic:m,region}=attrs;
  const [ex,ey,ez]=joints.REye;
  const left=[],right=[];
  let jacket=0,skin=0;
  assert.equal(region.getX(0),0,id+' body first');
  assert.equal(m.getZ(0),1,id+' missing fabric mask');
  for(let k=0;k<p.count;k++){
    const level=region.getX(k),kind=material(attrs,k);
    if(level===1){
      const d=Math.hypot(Math.abs(p.getX(k))-Math.abs(ex),p.getY(k)-ey,p.getZ(k)-ez);
      const atlasEye=attrs.uv.getY(k)<.36&&d<.022;
      assert.equal(atlasEye,m.getZ(k)>.99&&m.getW(k)>.99,id+' legacy eye detection')
    }
    if(level===1&&m.getZ(k)>.99&&m.getW(k)>.99){
      assert.equal(m.getX(k)+m.getY(k),0,'Lid weights on the eyeball');
      assert.equal(j.getX(k),2);
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
      const d=Math.hypot(Math.abs(x)-Math.abs(ex),y-ey,z-ez);
      assert(d>.0129&&d<.021,id+' iris pivot offset '+d);
      (x<0?left:right).push(k)
    }
    if(kind){
      assert(kind>0&&kind<=6);
      const bone=j.getX(k);
      assert([1,2,5,10].includes(bone));
      if(bone===5||bone===10){
        assert(p.getY(k)<.12&&p.getY(k)>=0);
        trainers.add(id+'-'+bone)
      }
      assert.equal(weights.getX(k),1,'Attachment sliding between bones');
      layers.add(kind);
      if(bone===2&&kind===1)knit.add(id);
      if(bone===2&&kind===4&&p.getY(k)<ey+.021){
        assert(Math.abs(p.getX(k))<.107,'Wide temples');
        frames.add(id)
      }
      if(kind<=2&&j.getX(k)===1)collars.add(id);
      total++
    }else if(!level){
      assert.equal(m.getZ(k),1,'Update the garment library from source');
      if(m.getX(k)>.8)jacket++;
      if(m.getW(k)>.23)skin++;
      const panel=Math.round(255*m.getY(k));
      if(panel===cut.skin)assert.equal(m.getX(k),0,'Fabric on a hand');
      if(j.getX(k)>=13&&m.getX(k)>0){
        assert([cut.sleeve,cut.shell,cut.thermal].includes(panel));
        assert(p.getY(k)>.962,'A cuff dyed the fingers')
      }
    }
  }
  assert.equal(left.length,right.length);
  assert(left.length>=64&&left.length<92,'Incomplete iris in '+id);
  eyes+=2;
  assert(jacket>220&&skin>320,id+' body mask');
  close+=geometry.index.count/3;far+=distant.index.count/3;
  for(const g of [geometry,distant]){
    const ix=g.index.array;
    for(let k=0;k<ix.length;k+=3){
      const a=ix[k],b=ix[k+1],c=ix[k+2];
      const type=material(attrs,a);
      assert.equal(material(attrs,b),type,id+' material boundary');
      assert.equal(material(attrs,c),type,id+' material boundary');
      if(type&&g===distant)assert(type<=2,'Distant hardware');
      if(!type)continue;
      const x=p.getX(b)-p.getX(a),y=p.getY(b)-p.getY(a),z=p.getZ(b)-p.getZ(a);
      const u=p.getX(c)-p.getX(a),v=p.getY(c)-p.getY(a),w=p.getZ(c)-p.getZ(a);
      assert(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-11,id+' collapsed accessory')
    }
  }
}
assert.equal(eyes,26);
assert.deepEqual([...frames].sort(),['f07','m09']);
assert.deepEqual([...knit].sort(),['f14','m06']);
assert.deepEqual([...collars].sort(),['f05','f07','f09','m07']);
assert.equal(layers.size,6);
assert.deepEqual([...trainers].sort(),['f05-10','f05-5']);
assert(close<=110500&&far<=20576,'Mesh budget');
assert(packed.length<1720000,'Rig archive');
const maps=[false,true].map(compact=>visitorPack(compact).length);
assert(maps[0]<4440000&&maps[1]<1220000,'Atlas size');
console.log({eyes,close,far,addedVertices:total,compressed:packed.length,maps})
