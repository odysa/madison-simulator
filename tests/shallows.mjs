// Run with node tests/shallows.mjs. No DOM, WebGL or external assets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,clamp,random,TAU,closest} from '../src/geo.js';
import {waterline} from '../src/waterfront.js';
import {Weather} from '../src/weather.js';
import {gravel,convergence} from '../src/shallows.js';
import {rings} from '../src/ripples.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2),load('backdrop'));
const steps=waterline(45.2)+.2;
const poses=[[45.2,steps],[45.2,2.49],[143.77,-4],[144.64,-37],[147.8,-36.8],[-681,-104]];
const before=poses.map(([x,z])=>[w.floor(x,z),w.collide(x,z)]);
const light={u:{sun:{value:new T.Vector3(.65,.6,.46)},highQuality:{value:1}},plants:{uniforms:{trees:{value:null}}}};
const scene=new T.Scene(),weather=new Weather(scene,w,light);
const {water,leaves,waterUniforms:u}=weather;
assert.deepEqual(poses.map(([x,z])=>[w.floor(x,z),w.collide(x,z)]),before);
assert.equal(w.summerPiers,false);
assert.equal(water.children.length,1);
assert.equal(leaves.mesh.parent,water);
assert.equal(leaves.mesh.material.uniforms.sun,u.sun);
assert(leaves.mesh.renderOrder>water.renderOrder);
assert(!leaves.mesh.layers.isEnabled(1));
assert.doesNotMatch(water.material.fragmentShader,/tex\((37|45)\./);
assert.match(water.material.fragmentShader,/refract\(-view/);

const bed=u.lakeBed.value,focus=u.focusField.value;
assert.deepEqual(gravel().image.data,bed.image.data);
const compact=gravel(true);
assert.equal(compact.image.width,256);
assert.equal(compact.image.data.byteLength,bed.image.data.byteLength/4);
assert.deepEqual(convergence(u.slopes.value).image.data,focus.image.data);
for(const t of [bed,focus]){
  assert(t.isDataTexture);
  assert.equal(t.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(t.wrapS,T.RepeatWrapping);
  assert.equal(t.wrapT,T.RepeatWrapping);
  assert(t.generateMipmaps)
}
assert.equal(bed.format,T.RGBAFormat);
assert.equal(focus.format,T.RGFormat);
// Radiance should concentrate where adjacent refracted rays converge.
const rows=focus.image.width,S=u.slopes.value.image.data;
let concentration=0;
for(let z=1;z<rows-1;z++)for(let x=1;x<rows-1;x++){
  const k=(z*rows+x)*2;
  const flux=S[k+2]-S[k-2]+S[k+2*rows+1]-S[k-2*rows+1];
  concentration+=flux*(focus.image.data[k]-127.5)
}
assert(concentration>0);
assert(bed.image.data.byteLength+focus.image.data.byteLength<1.25e6);
const {data,width:n}=bed.image;
assert.equal(n,bed.image.height);
// Seam changes must be comparable to the gradients within the tile.
let difference=0,edge=0,top=0,low=0;
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(y*n+x),r=data[i];
  if(r>156)top++;
  if(r<63)low++;
  const nx=data[i+2]/127.5-1,nz=data[i+3]/127.5-1;
  assert(nx*nx+nz*nz<1.016);
  const dx=Math.abs(r-data[4*(y*n+(x+1)%n)]),dz=Math.abs(r-data[4*(((y+1)%n)*n+x)]);
  difference+=dx+dz;
  if(x===n-1)edge+=dx;
  if(y===n-1)edge+=dz
}
assert(top>n*n*.018&&low>n*n*.018);
assert(edge*n/difference>.57&&edge*n/difference<1.41);
const all=new Set(Array.from(leaves.grid.cells.values()).flat());
assert(all.size>100&&all.size<9000);
assert(leaves.pos.count<=128*9);
for(const season of [false,true]){
  w.setPiers(season);
  for(const a of all){
    assert(a.width>=.075&&a.width<=.17);
    assert(a.tile>=48&&a.tile<=60&&a.tile!==51);
    assert(w.altitude(a.x,a.z)<-.12);
    if(!season)for(let i=0;i<12;i++){
      const angle=i*TAU/12;
      assert(w.altitude(a.x+.173*Math.cos(angle),a.z+.173*Math.sin(angle))<-.016)
    }
    assert.equal(w.deck(a.x,a.z),0);
    for(const dock of w.piersGrid.get(a.x,a.z))assert(closest(dock[0],a.x,a.z,true).dist>=.42)
  }
}
w.setPiers(false);
for(const [x,z] of [[82,178],[-327,189],[45,-550]]){
  leaves.update(x,z,10);
  assert.equal(leaves.mesh.visible,false);
  assert.equal(leaves.mesh.geometry.drawRange.count,0)
}

// Independent reference implementation. Intersect the vertical ray with
// each indexed water triangle, without using the radial cell lookup.
const {position:surface}=water.geometry.attributes,ix=water.geometry.index.array;
const level=leaves.level,heights=new Float64Array(surface.count);
function reference(x,z,time){
  for(let i=0;i<heights.length;i++){
    const dx=surface.getX(i),dz=surface.getZ(i);
    const X=x+dx,Z=z+dz,w=clamp((Math.hypot(dx,dz)-5.1)/8.7);
    const wave=.0081*Math.sin(1.33*X+2.04*Z-time*4.89)
      +.0043*Math.sin(-1.91*X+1.1*Z-time*4.65)+.0029*Math.sin(-1.76*X-2.84*Z-time*5.72);
    heights[i]=wave*(1-w*w*(3-2*w))
  }
}
function renderedY(x,z){
  for(let k=0;k<ix.length;k+=3){
    const a=ix[k],b=ix[k+1],c=ix[k+2];
    const X=surface.getX(a),Z=surface.getZ(a),u=surface.getX(b)-X,v=surface.getZ(b)-Z;
    const dx=surface.getX(c)-X,dz=surface.getZ(c)-Z;
    const det=u*dz-v*dx,f=((x-X)*dz-(z-Z)*dx)/det,g=((z-Z)*u-(x-X)*v)/det;
    if(f>=-1e-7&&g>=-1e-7&&f+g<=1.0000001)
      return heights[a]*(1-f-g)+heights[b]*f+heights[c]*g
  }
  assert.fail('uncovered surface')
}
let samples=0,vertices=0,maxError=0;
const rnd=random(90548);
for(const [x,z] of poses)for(const time of [0,12.037,550.43]){
  leaves.update(x,z,time);
  reference(x,z,time);
  const orbit=new T.Vector2();
  level.orbit(x,z,orbit);
  assert(Math.hypot(x-orbit.x,z-orbit.y)<.0154);
  const count=leaves.mesh.geometry.drawRange.count/24;
  assert(Number.isInteger(count)&&count>0&&count<55);
  for(let i=0;i<count*9;i++){
    const dx=leaves.pos.getX(i),dz=leaves.pos.getZ(i);
    const contact=leaves.pos.getY(i)-renderedY(dx,dz);
    assert(contact>.0011&&contact<.0047,'floating leaf detached or submerged');
    if(i%9===4)assert(Math.abs(contact-.00123)<.000003);
    vertices++
  }
  for(let k=0;k<35;k++){
    const angle=k<12?k*TAU/rings.segments:rnd()*TAU;
    const radius=k<12?k*rings.step:rnd()*9.96;
    const dx=Math.cos(angle)*radius,dz=Math.sin(angle)*radius;
    const err=Math.abs(level.at(x+dx,z+dz)-renderedY(dx,dz));
    maxError=Math.max(maxError,err);
    assert(err<.000002);
    samples++
  }
}

// The no-mirror preset must keep near leaves in contact too. A reflected
// scene must omit all of them, including after an unforced camera move.
const camera=new T.PerspectiveCamera(64,1.6,.065,11200);
camera.position.set(45.2,1.928,steps);camera.lookAt(45.2,0,steps-1);camera.updateMatrixWorld();
const renderer={draws:0,getRenderTarget:()=>null,setRenderTarget(){},render(){
  this.draws++;
  assert.equal(leaves.mesh.parent.visible,false);
  assert.equal(light.u.highQuality.value,1,'Keep Balanced detail in the mirror')
}};
weather.reflect(renderer,scene,camera,12,0,true);
assert.equal(renderer.draws,0);assert(leaves.mesh.visible);
const still=leaves.pos.array.slice();
weather.reflect(renderer,scene,camera,12,1,true);
assert.equal(renderer.draws,1);assert(water.visible);assert.deepEqual(leaves.pos.array,still);
assert.equal(light.u.highQuality.value,1);
camera.position.x+=.04;
weather.reflect(renderer,scene,camera,12.032,1);
assert.equal(renderer.draws,1);assert.notDeepEqual(leaves.pos.array,still);
console.log('Mendota shelf and leaf contact passed',{samples,vertices,maxError,anchors:all.size,
  capacity:leaves.pos.count/9,bedBytes:data.byteLength,focusBytes:focus.image.data.byteLength});
