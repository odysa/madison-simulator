// Inventory does its own accounting. The view must be safe across
// stowing, switching, photos, a late texture decode and teardown.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {Snack} from '../src/snack.js';

const requests=[];
async function waitForArt(n){
  const start=performance.now();
  while(requests.length<n&&performance.now()-start<5000)
    await new Promise(resolve=>setTimeout(resolve,1));
  assert.equal(requests.length,n)
}
class Art{
  decode(){
    return new Promise((resolve,reject)=>requests.push({url:this.src,resolve,reject}))
  }
}
function disposal(object){
  let n=0;object.addEventListener('dispose',()=>n++);
  return ()=>n
}
const swatch=new T.Texture(),fabric=disposal(swatch);
const player={speed:.27,distance:.643,state:{pitch:-7}};
const game={
  settings:{reduce:false},player,software:true,
  kayak:{mat:{uniforms:{swatch:{value:swatch}}}},
  optics:{u:{exposure:{value:1.1}}},
  light:{sun:new T.Vector3(.34,.91,.16).normalize(),u:{
    time:{value:14},shadows:{value:Symbol('outdoor')},outsideMap:{value:Symbol('far')}
  }}
};
const camera=new T.PerspectiveCamera(53,16/9,.04,5000);
camera.position.set(30,5,29);camera.rotation.y=.259;camera.updateMatrixWorld(true);
const eye=camera.matrixWorld.clone();
const original={target:Symbol('frame'),face:3,lod:1};
let frame={...original},shadows=0,draws=0,depths=0,fail='';
const renderer={
  isWebGLRenderer:true,autoClear:true,
  getRenderTarget:()=>frame.target,getActiveCubeFace:()=>frame.face,
  getActiveMipmapLevel:()=>frame.lod,
  setRenderTarget(target,face=0,lod=0){frame={target,face,lod}},
  clearDepth(){depths++},
  render(scene,lens){
    assert.equal(this.autoClear,false);
    if(lens.isOrthographicCamera){
      shadows++;assert(scene.isMesh);
      assert.equal(scene.material.colorWrite,false);
      assert.equal(frame.target.width,256);
      if(fail==='caster')throw Error('caster')
    }else{
      draws++;assert(scene.isScene&&lens.isPerspectiveCamera);
      assert.deepEqual(frame,original);
      if(fail==='meal')throw Error('meal')
    }
  }
};
const snack=new Snack(game);
const render=(dt=0,options={})=>snack.render(renderer,camera,dt,options);
const photo={save:true,seated:true,indoor:false};
const hidden={visible:false};
function stable(){
  assert.deepEqual(frame,original);assert.equal(renderer.autoClear,true);
  assert(eye.equals(camera.matrixWorld));
  assert.deepEqual(player,{speed:.27,distance:.643,state:{pitch:-7}})
}
function finish(){
  for(let i=0;i<96&&snack.busy;i++)render(1/30);
  assert(!snack.busy);stable()
}

globalThis.Image=Art;
globalThis.MENDOTA_FILES={'art/snack/pantry.webp':'data:image/webp,inline'};
try{
  assert.equal(snack.active,false);
  assert.equal(snack.key,null);assert(!snack.taste());
  assert(!render()&&!snack.hold('book-store/tee')&&!snack.hold('canes/box',0));
  assert.equal(requests.length,0);
  assert(snack.hold({key:'stiftskeller/tap'}));
  await waitForArt(1);
  assert(requests[0].url.startsWith('blob:'));
  const coat=snack.paint,interim=disposal(coat.u.pantry.value);
  assert.equal(coat.u.swatch.value,swatch);
  assert.equal(coat.u.time,game.light.u.time);
  assert.equal(coat.u.joints.value,snack.rig.arms.joints);
  const glass=snack.model;
  const clear=disposal(glass.clear),ale=disposal(glass.opaque);
  assert.equal(snack.scene.children.length,2);
  assert.equal(snack.scene.children[1].material.depthWrite,false);
  assert.equal(snack.hold('stiftskeller/tap',4),true);
  assert.equal(snack.model,glass);
  assert(!render(.47,hidden));assert.equal(shadows+draws+depths,0);
  assert(render(0,photo));assert(render(.4,photo));
  assert.equal(shadows,1,'cached still shadow');
  assert.equal(draws,2);assert.equal(depths,3);
  assert.equal(snack.rig.life,0);
  const target=disposal(coat.shadow.map);
  const pose=snack.rig.poses[0].clone();
  requests[0].resolve();
  assert(await snack.ready);assert.equal(interim(),1);
  assert.equal(coat.u.pantry.value.image.src,requests[0].url);
  const art=disposal(coat.u.pantry.value);
  assert(render(.2,{photo:true,seated:true}));
  assert.equal(shadows,1);assert(pose.equals(snack.rig.poses[0]));
  assert(render(.2,{photo:true,seated:true,indoor:true}));
  assert.equal(shadows,2);assert.equal(coat.u.inside.value,1);
  assert.equal(coat.u.shadows.value,coat.u.snackMap.value);
  assert.equal(coat.u.outsideMap.value,coat.u.snackMap.value);
  assert.notEqual(coat.u.shadows.value,game.light.u.shadows.value);
  assert.equal(coat.u.meter.value,1);
  game.light.afternoon=true;
  assert(render(.1,{}));assert.equal(coat.u.late.value,1);
  assert.equal(coat.u.shadows.value,game.light.u.shadows.value);
  assert.equal(coat.u.outsideMap.value,game.light.u.outsideMap.value);
  assert.equal(coat.u.meter.value,1.1);
  assert(snack.taste());assert(snack.busy);assert(!snack.taste());
  assert(!render(.48,hidden));assert.equal(snack.rig.age,0);
  assert(render(.38));const age=snack.rig.age;
  assert(render(.29,photo));assert.equal(snack.rig.age,age);
  assert(pose.equals(snack.rig.poses[0]));
  finish();assert(snack.active);assert.equal(snack.rig.remaining,3);
  assert.equal(coat.u.drained.value,.25);
  assert(snack.hold('stiftskeller/tap',2));assert.equal(snack.rig.remaining,2);
  assert(snack.taste());assert(snack.hold('canes/box'));
  assert.equal(snack.key,'canes/box');assert(!snack.busy);
  assert.equal(clear(),1);assert.equal(ale(),1);assert.equal(target(),1);
  assert.equal(coat.shadow,null);assert.equal(coat.u.snackMap.value,null);
  assert.equal(coat,snack.paint);
  const crumb=disposal(snack.effect.mesh.geometry),crumbPaint=disposal(snack.effect.mesh.material);
  assert(snack.taste());
  let crumbs=false,empty=false;
  for(let i=0;i<81&&snack.busy;i++){
    render(1/32);crumbs||=snack.effect.mesh.visible;empty||=!snack.rig.loaded
  }
  assert(crumbs&&empty&&snack.rig.loaded);assert.equal(snack.rig.remaining,3);
  assert(snack.taste(true));finish();assert(!snack.active);
  assert.equal(crumb(),1);assert.equal(crumbPaint(),1);
  assert(snack.hold('peets/havana'));
  assert(render());assert(snack.effect.mesh.visible);
  game.settings.reduce=true;
  assert(render());assert(!snack.effect.mesh.visible);
  assert(snack.taste());assert(snack.rig.duration<.5);
  const still=snack.rig.poses[0].clone();
  for(let i=0;i<23;i++){render(.015);assert(still.equals(snack.rig.poses[0]))}
  finish();assert(snack.active);assert.equal(snack.rig.remaining,2);
  game.settings.reduce=false;
  fail='caster';assert.throws(()=>render(.06),/caster/);stable();
  fail='meal';assert.throws(()=>render(.06),/meal/);stable();fail='';
  renderer.autoClear=false;
  assert(render());assert.equal(renderer.autoClear,false);renderer.autoClear=true;
  assert(snack.hold('colectivo/espresso',123));assert.equal(snack.rig.remaining,1);
  assert(snack.taste());finish();assert(!snack.active);
  assert(snack.hold('ians/mac'));
  assert.equal(snack.hold('book-store/tee'),false);assert(!snack.active);
  assert(snack.hold('canes/three'));const oldRoot=snack.scene;
  assert(!snack.hold('unknown'));
  assert.equal(requests.length,1);assert.equal(oldRoot.children.length,0);
  assert.equal(snack.scene,null);
  const materials=[coat.paint,coat.glass,coat.depth].map(disposal);
  snack.clear();snack.dispose();snack.dispose();
  assert.equal(art(),1);assert.equal(fabric(),0);
  assert(materials.every(get=>get()===1));assert(!render());
  const late=new Snack({...game,kayak:null});
  late.hold('peets/havana');await waitForArt(2);
  const ready=late.ready,grown=disposal(late.paint.ownSwatch);
  const atlas=disposal(late.paint.u.pantry.value);
  late.dispose();assert.equal(grown(),1);assert.equal(atlas(),1);
  requests[1].resolve();assert.equal(await ready,false);assert.equal(atlas(),1);
  const fallback=new Snack(game);
  fallback.hold('stiftskeller/tap');await waitForArt(3);
  requests[2].reject(Error('offline'));
  assert.equal(await fallback.ready,false);
  assert(fallback.paint.u.pantry.value.isDataTexture);
  assert(fallback.render(renderer,camera,0));
  fallback.dispose();stable();
  // A portable game passes both files by data URL. Resolve while the
  // second item is already active, then change orders without reloading.
  const baked=readFileSync(new URL('../public/art/snack/contact.gz',import.meta.url));
  globalThis.MENDOTA_FILES['art/snack/contact.gz']='data:application/gzip;base64,'+baked.toString('base64');
  globalThis.document={};
  const packed=new Snack(game);
  packed.hold('globe/chicken');
  const oldFood=packed.model.opaque.attributes.enclosure;
  const pending=packed.ready;
  packed.hold('dottys/wings');
  await waitForArt(4);
  requests[3].resolve();
  assert(await pending);assert.equal(pending,packed.ready);
  assert.equal(oldFood.version,0);
  assert(packed.model.opaque.attributes.enclosure.version>0);
  assert(packed.hold('canes/box'));
  assert(packed.model.opaque.attributes.enclosure.array.some(k=>k>0));
  assert.equal(requests.length,4);
  packed.dispose();stable();
  console.log(JSON.stringify({draws,shadows,depths,loads:requests.length,lateDecode:true}))
}finally{
  delete globalThis.document;
  delete globalThis.Image;
  delete globalThis.MENDOTA_FILES;
  snack.dispose();swatch.dispose()
}
