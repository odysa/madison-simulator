import * as T from 'three';
import {clamp,RAD} from './geo.js';
import {clothSwatch} from './cockpit-fabric.js';
import {apparentWind,lakeWind} from './sailing-rules.js';
import {boatMotion} from './sailing-view.js';
import {pinY,pinZ,rudderZ,rudderAngle} from './sailing-forms.js';
import {boardGeometry,boardAngle,pivotY,pivotZ,Sounding} from './sailing-board.js';
import {dryWell,hullGeometry} from './sailing-hull.js';
import {mast,boomGeometry,rudderGeometry} from './sailing-rig.js';
import {sailPrint,Mainsail} from './sailing-cloth.js';
import {Controls,Cordage} from './sailing-cordage.js';
import {SailingCrew} from './sailing-crew.js';
import {marineMaterials,visitorWash} from './sailing-material.js';

// Reuse every rigid part and both texture maps across all boats in a
// session. Keep a single lower-tessellation version for other sailors.
const cache=new WeakMap();
function acquire(light,remote){
  let kit=cache.get(light);
  if(!kit){
    kit={users:0,seal:dryWell(),print:sailPrint(light.compact),swatch:clothSwatch(),parts:[]};
    cache.set(light,kit)
  }
  const slot=remote?1:0;
  kit.parts[slot]??={board:boardGeometry(remote),hull:hullGeometry(remote,mast),boom:boomGeometry(remote),rudder:rudderGeometry(remote)};
  kit.users++;
  return kit
}
function release(light,kit){
  if(--kit.users>0)return;
  for(const pieces of kit.parts)if(pieces)for(const g of Object.values(pieces))g.dispose();
  kit.seal.material.dispose();kit.seal.geometry.dispose();
  kit.print?.dispose();kit.swatch.dispose();
  kit.wash?.dispose();
  cache.delete(light)
}
const signed=(x,r=1)=>Number.isFinite(x)?clamp(x,-r,r):0;

export class SailingBoat{
  constructor(scene,light,{remote=false,visitor='f09',number=null}={}){
    this.remote=remote;
    this.number=Number.isInteger(number)&&number>=10&&number<=99?number:null;
    this.light=light;
    this.kit=acquire(light,remote);
    const parts=this.kit.parts[remote?1:0];
    const root=this.root=new T.Group();
    root.visible=false;
    scene.add(root);
    this.controls=new Controls();
    this.lines=new Cordage(remote);
    this.fabric=new Mainsail(remote);
    const {shell,cloth,u}=this.paint=marineMaterials(light,this.kit);
    u.onSheet.value=this.controls.collection;
    u.onTiller.value=this.controls.handle;
    const fit=(name,part,material=shell)=>{
      const m=new T.Mesh(part,material);
      m.name=name;root.add(m);
      return m
    };
    this.seal=fit('Cockpit water mask',this.kit.seal.geometry,this.kit.seal.material);
    this.seal.renderOrder=44;
    if(remote){
      this.wash=visitorWash(u,this.kit);
      root.add(this.wash)
    }
    this.hull=fit('Twelve-foot hull and standing rig',parts.hull);
    this.boom=fit('Boom and sheet blocks',parts.boom);
    this.boom.position.set(0,pinY,pinZ);
    this.board=fit('Swinging centerboard',parts.board);
    this.board.position.set(0,pivotY,pivotZ);
    this.rudder=fit('Tiller and rudder',parts.rudder);
    this.rudder.position.z=rudderZ;
    fit('Lines and tiller extension',this.lines.geometry);
    fit('Mainsail and telltales',this.fabric.geometry,cloth);
    this.setVisitor(visitor);
    this.air={};this.wind={};this.motion={};this.pose={}
  }
  setVisitor(id){
    if(this.id===id&&this.crew)return;
    this.id=id;
    // Tie each default number to the same character on all clients.
    // A caller may choose a session-specific number in a larger fleet.
    const numeral=/^[fm]\d\d$/.test(id)?(id[0]==='m'?30:18)+Number(id.slice(1)):27;
    const n=this.number??(numeral<100?numeral:27);
    this.paint.u.sailNo.value.set(Math.floor(n/10),n%10);
    this.root.name=(this.remote?'Visiting dinghy':'Mendota')+' · '+n;
    this.crew?.dispose();
    this.crew=new SailingCrew(this.root,this.light,this.paint.shell,id,this.remote);
    this.paint.u.shoes.value=this.crew.shoes||new T.Vector4(4,4,4,4)
  }
  // State is on the same meter grid and compass as the map. A remote
  // caller only needs {x,z,yaw,speed}, player.sail.pose() and seconds.
  sync(state,input,time=0,options={}){
    if(!this.kit)return;
    const {x,z}=state;
    if(!Number.isFinite(x+z)){this.root.visible=false;return}
    const {root,paint:{u},pose,controls}=this;
    const yaw=(Number.isFinite(state.yaw)?state.yaw:0)*RAD;
    const speed=clamp(state.speed||state.forward||0,0,5.5);
    const t=options.still?0:time;
    pose.boom=signed(input?.boom,1.55);
    pose.heel=signed(input?.heel,.38);
    pose.rudder=signed(input?.rudder);
    pose.load=Math.max(0,signed(input?.load));
    pose.crew=signed(input?.crew);
    const air=options.air||apparentWind(lakeWind(x,z,time,this.wind),yaw,speed,state.side||0,1,this.air);
    const m=boatMotion({speed},pose,time,options.still,this.motion);
    root.position.set(x,m.heave,z);
    root.rotation.set(m.pitch,-yaw,m.roll,'YXZ');
    root.visible=true;
    root.updateWorldMatrix(true,false);
    this.boom.rotation.y=pose.boom;
    // A remote rig needs no extra packet fields for the centerboard.
    let extension=input?.board;
    if(!Number.isFinite(extension)){
      const gauge=this.gauge??=new Sounding();
      const dt=time-this.lastSounding;
      gauge.update(this.light.world,x,z,dt>0&&dt<.74?dt:0);
      extension=gauge.extension;
      this.lastSounding=time
    }
    this.board.rotation.x=boardAngle(extension);
    this.rudder.rotation.y=rudderAngle(pose.rudder);
    controls.place(pose,!!options.piloting);
    this.fabric.update(pose,air,t);
    this.lines.update(pose,controls);
    if(this.wash){
      this.wash.visible=!(options.distance>68);
      this.wash.material.uniforms.wash.value.set(t,clamp(speed/3.82),m.roll)
    }
    this.crew.far=this.remote&&options.distance>24;
    this.crew.update(pose,controls,t,!this.remote&&!!options.helm,options.piloting);
    u.toHull.value.copy(root.matrixWorld).invert();
    u.trim.value.set(Math.sin(pose.boom),Math.cos(pose.boom),pose.crew,pose.load)
  }
  dispose(){
    if(!this.kit)return;
    this.root.removeFromParent();
    this.crew.dispose();
    // Each boat owns a water-mask mesh. The seal geometry and material
    // live until the last boat sharing this kit has gone.
    this.seal.dispose();
    this.root.clear();
    this.fabric.geometry.dispose();
    this.lines.geometry.dispose();
    this.wash?.material.dispose();
    this.paint.cloth.dispose();
    this.paint.shell.dispose();
    release(this.light,this.kit);
    this.kit=null
  }
}
