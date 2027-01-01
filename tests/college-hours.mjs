// node tests/college-hours.mjs
// College Library follows the hour outside, and both renderers draw the same
// finishes with the same numbers.
import assert from 'node:assert/strict';
import {Vector3,Vector4,BufferGeometry,Object3D,Texture} from 'three';
import {collegeMaterials} from '../src/college-material.js';
import {collegeKinds,collegeWGSL} from '../src/native-college.js';
import {indoorWGSL} from '../src/native-indoor.js';
import {outlookWGSL} from '../src/native-outlook.js';
import {readFileSync} from 'node:fs';
import {classify} from '../src/native-surface.js';
import {hoursGLSL,hoursWGSL} from '../src/window-hours.js';
import {stairs} from '../src/college-stairs-plan.js';
import {drawBoard,signSize} from '../src/college-upper-signs.js';

const light={afternoon:false,u:{climate:{value:new Vector4()},keyLight:{value:new Vector4()},dusk:{value:new Vector4()},sun:{value:new Vector3(0,1,0)}}};
const model={size:[2048,2048],slices:[],lamps:[],strips:[]},maps=new Proxy({},{get:(_,k)=>k==='then'?undefined:new Texture()});
let first;
for(const upstairs of [false,true]){
  const {solid,pierced,glass,uniforms}=collegeMaterials(model,upstairs?maps:{...Object.fromEntries(['light','sun','probes','matter','prints','volumes'].map(n=>[n,new Texture()]))},true,false,light);
  first??=solid;
  // The very objects that the outdoor scene writes to, so an hour that
  // changes during a visit needs no second path.
  assert.equal(uniforms.climate,light.u.climate);assert.equal(uniforms.keyLight,light.u.keyLight);
  assert.equal(uniforms.dusk,light.u.dusk);assert.equal(uniforms.sundir,light.u.sun);
  for(const m of [solid,pierced,glass].filter(Boolean)){
    for(const name of ['hourPatches','hourAmbient','hourReflection'])assert.match(m.fragmentShader,new RegExp(name+'\\('));
    assert.doesNotMatch(m.fragmentShader,/mix\(da[a-z.]+r,da[a-z.]+g,late\)/,'sun patches must go with the sun');
    const info=classify(m,new BufferGeometry(),new Object3D());
    assert.ok(Object.values(collegeKinds).includes(info.kind),m.name+' has its own shader in WebGPU');
    assert.equal(info.extra[1],uniforms.letters?1:0);assert.equal(info.extra[3],1);
    assert.ok(!info.transparent)
  }
}
// Without an outdoor scene the rooms keep the baked morning.
assert.deepEqual(collegeMaterials(model,maps,true,false).uniforms.climate.value.toArray(),[0,0,0,0]);

// Every finish that WebGL 2 knows, WebGPU knows too.
const body=(text,from,to)=>text.slice(text.indexOf(from),text.indexOf(to,text.indexOf(from)));
const finishes=text=>[...new Set([...text.matchAll(/k==(\d+)/g)].map(m=>+m[1]))].sort((a,b)=>a-b);
const glsl=finishes(body(first.fragmentShader,'Surface coatAt(','\nvec3 raised(')),wgsl=finishes(body(collegeWGSL,'fn coatAt(','\nfn raised('));
assert.ok(glsl.length>25);
assert.deepEqual(glsl.filter(k=>!wgsl.includes(k)),[],'finishes missing in WebGPU');
assert.doesNotMatch(indoorWGSL,/room==2/,'College Library has one WebGPU shader, not two');

// The same constants in the same order, function by function.
const numbers=text=>[...text.replace(/vec[234]f?|f32/g,'').matchAll(/(?<![\w.])\d*\.?\d+/g)].map(m=>+m[0]);
const open=(text,name)=>{const at=text.search(new RegExp('\\b'+name+'\\([^)]*\\)[^{;]*\\{'));assert.ok(at>=0,name);return text.slice(at,text.indexOf('\n}',at))};
for(const name of ['hourPatches','hourAmbient','hourReflection','hourHash','hourPane','hourSurface','hourStars','hourAir']){
  const a=numbers(open(hoursGLSL,name)),b=numbers(open(hoursWGSL,name));
  assert.ok(a.length,name);
  const sorted=v=>v.slice().sort((x,y)=>x-y);
  if(name!=='hourSurface')assert.deepEqual(sorted(b),sorted(a),name)
}
// The low ceiling upstairs, its lamps and its reflections stand at one height.
const drop=+first.fragmentShader.match(/DROP=(\.\d+)/)[1];
assert.equal(+collegeWGSL.match(/fn drop\(\)->f32\{return select\(0\.,([\d.]+)/)[1],drop);
assert.equal(+indoorWGSL.match(/let top=([\d.]+);/)[1],+(3.181-drop).toFixed(3));
// The leaves of the street trees in front of the Media Lab.
const view=readFileSync(new URL('../src/college-outlook.js',import.meta.url),'utf8');
assert.deepEqual(numbers(open(outlookWGSL,'single')),numbers(open(view,'single')));
// At night a wall keeps the light of the lamps, however much sky it saw.
assert.match(open(hoursGLSL,'hourAmbient'),/lamps=max\(/);
// A window elsewhere that has no night light keeps its baked day.
const other=(name,u)=>classify({name,uniforms:u},new BufferGeometry(),new Object3D()).extra[3];
assert.equal(other('Terrace through windows',{late:{value:0}}),0);
assert.equal(other('View along Park Street',{late:{value:0},climate:light.u.climate}),1);
assert.match(hoursWGSL,/fn hourNight\(\)->f32\{return frame\.climate\.w\*obj\.extra\.w;\}/);

// The number above the doors to both stairs downstairs.
for(const {letter} of stairs){
  const text=[],c={fillRect(){},fillText:t=>text.push(t)},canvas={getContext:()=>c};
  drawBoard(canvas,'1200'+letter);
  assert.deepEqual(text,['1200'+letter]);assert.ok(signSize('1200'+letter)[0]<1)
}
console.log('College Library: the hour reaches both renderers, '+glsl.length+' finishes match')
