import * as T from 'three';
import {snackFor} from './snack-menu.js';
import {serving} from './snack-model.js';
import {SnackRig} from './snack-rig.js';
import {SnackPaint} from './snack-light.js';
import {SnackEffect} from './snack-effect.js';
import {SnackSound} from './snack-audio.js';

function mesh(name,geometry,paint){
  const object=new T.Mesh(geometry,paint);
  object.name=name;
  // The complete scene lives on the near side of the world camera.
  // Camera-relative skinning moves the mesh outside its bind bounds.
  object.frustumCulled=false;
  return object
}

// Inventory and input stay outside this view. This class does not debit
// the bag or mutate a world pose, so photos and visibility changes are safe.
export class Snack{
  constructor(game){
    this.game=game;this.model=null;
    this.ready=Promise.resolve(false)
  }
  get active(){return !!this.model}
  get key(){return this.model?.info.key??null}
  get busy(){return this.active&&this.rig.busy}
  hold(item,remaining){
    const info=snackFor(item);
    if(!info||remaining!=null&&(!Number.isInteger(remaining)||remaining<1)){
      this.clear();return false
    }
    const count=Math.min(info.portions,remaining??info.portions);
    if(this.key===info.key){
      if(!this.busy&&remaining!=null&&this.rig.remaining!==count){
        this.rig.select(info,this.model.spec,count)
      }
      return true
    }
    this.clear();
    this.scene=new T.Scene();
    this.rig??=new SnackRig();
    this.paint??=new SnackPaint(this.game,this.rig);
    this.ready=this.paint.ready;
    const order=this.model=serving(info);
    this.rig.select(info,order.spec,count);
    this.paint.hold(order);
    this.scene.add(mesh('Held '+info.key,order.opaque,this.paint.paint));
    this.caster=mesh('Meal shadow',order.opaque,this.paint.depth);
    if(order.clear)this.scene.add(mesh('Cold glass',order.clear,this.paint.transparent()));
    if(order.spec.steam||order.spec.crumb){
      this.effect=new SnackEffect();
      this.scene.add(this.effect.mesh)
    }
    return true
  }
  taste(last=false){
    if(!this.active||!this.rig.taste(!!last,!!this.game.settings?.reduce))return false;
    this.sound??=new SnackSound(this.game.audio);
    this.sound.arm(this.rig);
    return true
  }
  quiet(){this.sound?.quiet()}
  clear(){
    this.quiet();this.indoor=undefined;
    if(!this.active)return;
    // Three keeps the draw list keyed by its root. Drop the root too,
    // otherwise its last geometry can linger in CPU memory after stowing.
    this.scene.clear();this.scene=null;
    this.model.dispose();this.model=null;this.caster=null;
    this.effect?.dispose();this.effect=null;
    this.paint.forget()
  }
  render(renderer,camera,dt,options={}){
    if(!this.active)return false;
    if(options.visible===false){this.quiet();return false}
    const {game,rig,paint}=this;
    const frozen=!!(options.photo||options.save),reduced=!!game.settings?.reduce;
    const indoor=!!options.indoor;
    if(frozen||this.indoor!==undefined&&indoor!==this.indoor)this.quiet();
    this.indoor=indoor;
    if(!rig.tick(dt,frozen)){this.clear();return false}
    this.sound?.update(rig);
    rig.pose(camera,game.player,{...options,reduced});
    paint.update(game,camera,rig,indoor,frozen||reduced);
    this.effect?.update(rig,frozen,reduced);
    const restore=renderer.autoClear;
    renderer.autoClear=false;
    try{
      paint.project(renderer,rig,this.caster);
      renderer.clearDepth();
      renderer.render(this.scene,rig.camera)
    }catch(error){
      this.quiet();throw error
    }finally{
      renderer.autoClear=restore
    }
    return true
  }
  dispose(){
    this.clear();this.paint?.dispose();this.paint=null;
    this.scene=null;this.rig=null;this.sound=null;this.ready=Promise.resolve(false)
  }
}
