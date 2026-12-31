// The motorcycle seen from outside.
//   const shop=new Motorcycles(light,bike,await bike.load());   // bike from motorcycle-garage.js
//   const machine=shop.create();
//   scene.add(machine.root);         // origin on the road between the wheels
//   machine.detail(2);               // 2 close by, 1 across the street, 0 far
//   machine.pose(travel,{steer,dive,stop}); // metres ridden, turns the wheels. The bars in radians, positive
//                                    // to the left, how far the nose dips, and the brake light from 0 to 1
// dispose() both when done.
import * as T from 'three';
import {machineFinish} from './motorcycle-surface.js';
import {about,joints,steering} from './motorcycle-shape.js';
import {TAU} from './geo.js';

const spin=new T.Quaternion(),X=new T.Vector3(1,0,0),hub=new T.Vector3();

export class Motorcycle{
  constructor(shop,level){
    this.shop=shop;this.level=-1;
    this.moves=Array.from({length:Object.keys(joints).length},()=>new T.Matrix4());
    const {front,rear}=shop.bike.wheels;
    // The stripe is painted like the enamel, as its number says.
    this.uniforms={stop:{value:0},moves:{value:this.moves},axles:{value:new T.Vector4(front.y,front.z,rear.y,rear.z)},dye:{value:new T.Color(shop.bike.helmet.color)},stripe:{value:new T.Color().setHex(shop.bike.helmet.stripe,T.LinearSRGBColorSpace)}};
    this.finish=machineFinish(shop.light,this.uniforms,shop.model);
    for(const surface of this.finish)surface.userData.motorcycle=shop.bike.id;
    this.root=new T.Group();this.root.name='Motorcycle';
    this.solid=new T.Mesh(undefined,this.finish[0]);
    this.glass=new T.Mesh(undefined,this.finish[1]);
    // The clear screen comes last, over people and the rest of the bike.
    this.glass.renderOrder=12;
    this.root.add(this.solid,this.glass);this.detail(level);this.pose()
  }
  detail(level){
    if(this.level===level)return;
    this.level=level;[this.solid.geometry,this.glass.geometry]=this.shop.parts(level);
    this.glass.visible=level>0&&!!this.shop.model.glazing
  }
  pose(travel=0,{steer=0,dive=0,stop=0}={}){
    const {moves,shop:{bike}}=this,bars=moves[joints.steer];
    for(const [name,{y,z,r}] of Object.entries(bike.wheels))
      about(moves[joints[name]],hub.set(0,y,z),spin.setFromAxisAngle(X,travel/r%TAU));
    steering(bars,steer,bike);moves[joints.front].premultiply(bars);
    // The wheels stay on the road, all that is above their springs dips.
    bars.premultiply(moves[joints.body].makeRotationX(dive));
    this.uniforms.stop.value=stop
  }
  dispose(){this.root.removeFromParent();for(const m of this.finish)m.dispose()}
}
// All copies of one motorcycle share three sets of geometry, built on first use.
// Without a windscreen the clear part stays empty.
export class Motorcycles{
  levels=[];helmet=null;
  constructor(light,bike,model){Object.assign(this,{light,bike,model})}
  parts(level){return this.levels[level]??=[this.model.machine(level),this.model.glazing?.(level)??new T.BufferGeometry()]}
  create(level=0){return new Motorcycle(this,level)}
  dispose(){for(const set of [...this.levels,this.helmet])for(const g of set??[])g.dispose();this.levels=[];this.helmet=null}
}
