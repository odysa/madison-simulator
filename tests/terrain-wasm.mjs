// Verify all four arrival/fallback LODs and their transitions. Special
// waterfront sites retain fitLandings but still exercise the Rust morph.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {terrainGeo} from '../src/ground.js';
import {terrainGeometry,scales,steps,specialTile} from '../src/terrain-geometry.js';
import {localTerrain} from '../src/terrain-sample.js';
import {terrainMorph} from '../src/terrain-lod.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const wasm=nativeKernels('terrain');
let tiles=0,empty=0,handmade=0,morphs=0,calls=0;
const probe={...wasm,morph_ground(...args){calls++;return wasm.morph_ground(...args)}};
const [west,north,east,south]=world.bounds;
const cells=[[256,256],[west,north],[east-128,south-128],[-128,0],[0,0],[-384,128],[768,128],[0,-128],[640,640],[-512,-512]];
if(process.argv.includes('--full')){
  cells.length=0;
  for(let x=west;x<east;x+=128)for(let z=north;z<south;z+=128)cells.push([x,z])
}
const equal=(a,b,label)=>assert(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),label);
for(const [x,z] of cells){
  let last;
  for(const [lod,step] of steps.entries()){
    const a=terrainGeo(world,x,z,step,scales[lod]);
    const packet=localTerrain(wasm,world,x,z,lod);
    const label=[x,z,lod].join('/');
    if(specialTile(world,x,z)){
      assert.equal(packet,undefined);handmade++
    }else{
      assert.notEqual(packet,undefined,label);
      const b=terrainGeometry(packet);
      assert.equal(!!a,!!b,label);
      if(b){
        assert.deepEqual(a.userData,b.userData);
        equal(a.index.array,b.index.array,label+' indices');
        for(const [k,attr] of Object.entries(a.attributes))equal(attr.array,b.attributes[k].array,label+' '+k);
        tiles++
      }else empty++
    }
    if(a&&last){
      terrainMorph(last,a,true,null);
      const attr=last.attributes.heightDelta,js=attr.array.slice(),version=attr.version;
      assert.equal(terrainMorph(last,a,false,probe),-1);
      equal(js,attr.array,label+' morph');
      assert.equal(attr.version,version+1);
      morphs++
    }
    last=a
  }
}
assert.equal(calls,morphs);assert(morphs);
assert.equal(localTerrain({},world,256,256,0),undefined);
assert.equal(localTerrain(wasm,{...world,altitude:()=>0},256,256,0),undefined);
console.log({tiles,empty,handmade,morphs});
