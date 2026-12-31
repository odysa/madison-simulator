// node tests/v10-grass-field.mjs. No WebGL or DOM required.
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {Campus,random} from '../src/geo.js';
import {meadow} from '../src/meadow.js';
import {LawnGround} from '../src/lawn-ground.js';
import {Landscape} from '../src/landscape.js';
import {grassField,colorGrass} from '../src/grass-field.js';

const field=grassField(),{width:n,height,data}=field.image;
assert.equal(grassField(),field);
assert.equal(n,height);
assert(data.byteLength<=65536&&Number.isInteger(Math.log2(n)));
assert.equal(field.wrapS,T.RepeatWrapping);
assert.equal(field.wrapT,T.RepeatWrapping);
assert.equal(field.minFilter,T.LinearMipmapLinearFilter);
assert.equal(field.magFilter,T.LinearFilter);
assert(field.generateMipmaps&&field.anisotropy>=2);
const repeat=await import('../src/grass-field.js?fresh');
assert.deepEqual(repeat.grassField().image.data,data);

// Adjacent values should differ by more in progressively finer bands.
// Edges wrapped around a tile must look much like the interior. A bright
// regular lattice shows up in the variance of projected row/column means.
const detail=[];
for(let c=0;c<4;c++){
  const row=new Float64Array(n),col=new Float64Array(n);
  let sum=0,squares=0,wrap=0,change=0;
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const k=4*(z*n+x)+c,v=data[k]-127.5;
    row[z]+=v/n;col[x]+=v/n;
    sum+=v;squares+=v*v;
    const dx=Math.abs(data[k]-data[x?k-4:k+4*(n-1)]);
    const dz=Math.abs(data[k]-data[z?k-4*n:k+4*n*(n-1)]);
    if(!x)wrap+=dx;
    if(!z)wrap+=dz;
    change+=dx+dz;
  }
  const sigma=Math.sqrt(squares)/n;
  assert(Math.abs(sum)/(n*n)<.18&&sigma>34&&sigma<42);
  assert(Math.abs(wrap*n/change-1)<.32);
  const share=axis=>axis.reduce((v,s)=>v+s*s,0)*n/squares;
  assert(Math.max(share(row),share(col))<[.22,.12,.08,.05][c]);
  const step=change/(2*n*n);
  if(c)assert(step>detail[c-1]*1.4);
  detail.push(step)
}

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2),load('backdrop'));
w.texturedShore=true;
const material=new T.MeshBasicMaterial();
const make=(x,z,q)=>meadow(w,material,x,z,4,q,random(6719*x+15373*z+1544));
assert.equal(colorGrass(null),null);
let roots=0,patches=0;
for(let q=0;q<3;q++){
  const reference=make(-228,196,q),g=reference.geometry;
  const positions=g.attributes.position.array.slice(),indices=g.index.array.slice();
  const initial=g.attributes.tint.array.slice();
  colorGrass(reference);
  const tinted=g.attributes.tint.array.slice();
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){
    if(uv.getY(i)===0)assert(tinted[3*i]<initial[3*i]);
    if(uv.getY(i)===1)assert(tinted[3*i]>initial[3*i]);
  }
  reference.dispose();
  for(const [x,z] of [[-226,198],[-697,-100.7],[-728,-92]]){
    const landscape=Object.assign(Object.create(Landscape.prototype),{
      cells:new Map(),turf:material,scene:new T.Scene(),w,grade:new LawnGround(),light:{},q,
      px:x-1.2,pz:z,plantX:x,plantZ:z
    });
    landscape.update(x,z,q);
    assert(landscape.scene.children.length>=8);
    let green=0,blue=0,count=0;
    for(const [key,m] of landscape.cells){
      if(!m)continue;
      const [u,v]=key.split('-2-')[1].split('_').map(k=>4*Number(k));
      const original=make(u,v,q);
      assert.equal(m.geometry,g);
      assert.equal(m.material,material);
      assert.equal(m.count,original.count);
      assert.deepEqual(m.instanceMatrix.array,original.instanceMatrix.array);
      const tint=m.instanceColor.array;
      for(let i=0;i<3*m.count;i++){
        const scale=tint[i]/original.instanceColor.array[i];
        assert(scale>.54&&scale<1.72);
        if(i%3===1)green+=scale;
        if(i%3===2)blue+=scale;
      }
      count+=m.count;
      colorGrass(original);
      assert.deepEqual(tint,original.instanceColor.array);
      // Culling and then looking back restores colour with the right roots.
      m.userData.patch.apply({sees:X=>X>u+2});
      m.userData.patch.apply(null);
      assert.deepEqual(m.instanceMatrix.array,original.instanceMatrix.array);
      assert.deepEqual(tint,original.instanceColor.array);
      m.dispose();original.dispose();patches++
    }
    assert(green/count<.97&&blue/count>1.04);
    roots+=count
  }
  assert.deepEqual(g.index.array,indices);
  assert.deepEqual(g.attributes.position.array,positions);
  assert.deepEqual(g.attributes.tint.array,tinted);
}
assert(roots>12000&&patches>160);

// Straddle 128 m terrain boundaries in both directions, including west
// of the origin. Identical vegetation should not change tint on crossing
// the line. Low ground is less prone to drying under the same growth mask.
const prototype=make(-228,196,1);
const samples=new T.InstancedMesh(prototype.geometry,material,3*400);
const transform=new T.Matrix4(),white=new T.Color(1,1,1);
for(let i=0;i<400;i++){
  const x=((i%17)-10)*128+(i&1?0:(i*.223)%97);
  const z=((i%11)-8)*128+(i&1?2.6*Math.sin(i):0);
  for(const [k,offset,y] of [[0,-.001,24],[1,.001,24],[2,.001,1]]){
    samples.setMatrixAt(3*i+k,transform.makeTranslation(x+offset,y,z+offset));
    samples.setColorAt(3*i+k,white)
  }
}
colorGrass(samples);
const colors=samples.instanceColor.array;
let seam=0,cooler=0;
for(let i=0;i<colors.length;i+=9){
  for(let c=0;c<3;c++)seam=Math.max(seam,Math.abs(colors[i+c]-colors[i+c+3]));
  const dry=colors[i+3]/colors[i+4]-colors[i+6]/colors[i+7];
  assert(dry>-.00001);
  if(dry>.0001)cooler++
}
assert(seam<.025&&cooler>220);
prototype.dispose();samples.dispose();material.dispose();
console.log({detail:detail.map(v=>+v.toFixed(2)),roots,patches,seam:+seam.toFixed(4),bytes:data.byteLength});
console.log('Grass map, roots, swatch shading and colour after culling passed.');
