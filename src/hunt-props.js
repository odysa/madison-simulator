import {Mesh} from 'three';
import {RAD} from './geo.js';
import {Batch} from './mesh.js';
import {chair} from './terrace-seats.js';
import {lamp,planter} from './mall-furniture.js';

// Keep the normal campus dimensions, shaders and silhouette, including
// the perforations in a sunburst chair and the fall blooms on State Street.
function shape(kind){
  const m=new Batch();
  if(kind===1)chair(m,0xffba06,0,true);
  else if(kind===2)lamp(m,0);
  else planter(m,{x:312},0);
  return m.geometry()
}

export class HuntProps{
  constructor(game){
    this.game=game;
    this.geometry=new Map();
    this.models=new Map()
  }
  show(id,kind,{x,y,z,yaw}){
    if(kind!==1&&kind!==2&&kind!==3)return;
    const {game,models,geometry}=this;
    let mesh=models.get(id);
    if(!mesh||mesh.userData.kind!==kind){
      if(!geometry.has(kind))geometry.set(kind,shape(kind));
      const material=kind===1?game.terrace.paint:game.life.street.surface;
      if(!mesh){
        mesh=new Mesh(geometry.get(kind),material);
        mesh.name='Prop hunt';mesh.userData.shared=true;
        models.set(id,mesh);
        game.scene.add(mesh)
      }else{
        mesh.geometry=geometry.get(kind);
        mesh.material=material
      }
      mesh.userData.kind=kind;
      mesh.userData.moved=game.time;
      mesh.userData.depth=kind===1?game.terrace.depth:null;
      game.force=true
    }
    // The campus shadow map is cached. Remove a moving prop from that
    // pass until it settles instead of rebuilding the whole map per step.
    const angle=(180-yaw)*RAD;
    const moving=mesh.position.x!==x||mesh.position.y!==y||mesh.position.z!==z||
      (kind!==3&&mesh.rotation.y!==angle);
    if(moving)mesh.userData.moved=game.time;
    const settled=game.time-mesh.userData.moved>.25;
    if(settled!==mesh.layers.isEnabled(1)){
      mesh.layers.toggle(1);
      game.force=true
    }
    mesh.position.set(x,y,z);
    if(kind!==3)mesh.rotation.y=angle;
    return mesh
  }
  prune(visible){
    for(const [id,mesh] of this.models){
      if(visible.has(id))continue;
      mesh.removeFromParent();mesh.dispose();
      this.models.delete(id);
      if(mesh.layers.isEnabled(1))this.game.force=true
    }
  }
  dispose(){
    this.prune(new Set());
    for(const g of this.geometry.values())g.dispose();
    this.geometry.clear()
  }
}
