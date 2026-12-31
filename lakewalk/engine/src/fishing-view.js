import * as T from 'three';
import {RodRig} from './fishing-rod.js';
import {CatchModel} from './fishing-fish.js';
import {Filament,FishingWake} from './fishing-effects.js';

// Lake disturbances and a breaching fish obey world depth. The tackle
// uses the actual field of view and its own, high-precision depth pass.
export class FishingView{
  constructor(game){
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(64,1,.031,94);
    this.group=new T.Group();this.group.name='Fishing on Lake Mendota';
    this.group.visible=false;game.scene.add(this.group);
    this.rod=new RodRig(this.scene,game.light,game.kayak?.mat.uniforms.swatch?.value);
    this.line=new Filament(this.scene,this.rod);
    this.catch=new CatchModel(this.group,this.rod,game.light);
    this.wake=new FishingWake(this.group,game.light,this.catch);
    this.anchor=new T.Vector3()
  }
  hide(){
    this.group.visible=false;this.wake.clear()
  }
  event(event,f,reduced){
    this.wake.event(event,f,reduced)
  }
  prepare(game,f,portrait=false,zoom=1){
    const {settings:{reduce},camera,canvas}=game;
    const cam=this.camera;
    if(cam.aspect!==camera.aspect||cam.fov!==camera.fov){
      cam.fov=camera.fov;cam.aspect=camera.aspect;cam.updateProjectionMatrix()
    }
    this.rod.update(f,camera,reduce,portrait?Infinity:globalThis.innerHeight||canvas.height,zoom);
    this.line.update(f,canvas.width,canvas.height,reduce);
    this.catch.update(f,reduce);
    this.wake.update(f,canvas.height,reduce);
    this.group.visible=true;
    if(!f.lane||f.inNet||f.phase==='flight'&&f.flight<.087)return;
    // The tip and line lead to a nearby breaching fish. Avoid drawing
    // the range circle over its head while it is above the surface.
    if(f.hooked&&this.catch.model?.visible&&f.distance<14)return;
    const p=f.point(this.anchor);
    if(f.phase!=='flight')p.y=Math.max(.019,p.y);
    return p.project(camera)
  }
  draw(renderer){
    this.group.visible=false;
    const clear=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();renderer.render(this.scene,this.camera);
    renderer.autoClear=clear
  }
}
