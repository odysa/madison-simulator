// The camera behind the visitor on a flat lawn with one wall and one post.
import assert from 'node:assert/strict';
import * as T from 'three';
import {ThirdPerson} from '../src/third-person.js';
import {Sailing} from '../src/sailing.js';

const EYE=1.71,FRAME=1/60;
const world={ground:()=>0,floor(x,z){return this.ground(x,z)},collide(x,z,r,y){return this.hit?.(x,z,y)??null}};
// Far from the campus bridges, which have collision rules of their own.
const state={x:3000,z:3000,yaw:0,pitch:0,foot:0,mode:'walk'},player={eye:EYE,chair:null};
const game={world,state,player,settings:{thirdPerson:true},drone:{flying:false},fishing:{busy:false},interior:null};
const camera=new T.PerspectiveCamera(),view=new ThirdPerson(game);
const place=(changes={},frames=1)=>{
  Object.assign(state,changes);
  let moved=false;
  for(let i=0;i<frames;i++){camera.position.set(state.x,player.eye,state.z);moved=view.place(camera,FRAME)||moved}
  return moved
};
const behind=()=>camera.position.z-state.z;

for(const mode of ['walk','bike','recumbent','kayak']){
  view.active=false;
  assert(place({mode}),mode+' cuts to the new view');
  assert(view.active&&behind()>3&&camera.position.y>EYE,mode+' from behind and above');
  assert(!place(),'and then holds it');
  const head=new T.Vector3(state.x,EYE,state.z).project(camera);
  assert(Math.abs(head.x)<1e-6&&Math.abs(head.y)<.6&&head.z<1,mode+' visitor in the picture')
}
place({mode:'walk'});
for(const yaw of [0,90,215]){
  place({yaw});
  const ahead=camera.getWorldDirection(new T.Vector3()),turn=yaw*Math.PI/180;
  const offset=new T.Vector3(state.x-camera.position.x,0,state.z-camera.position.z).normalize();
  assert(Math.abs(offset.x-Math.sin(turn))<1e-6&&Math.abs(offset.z+Math.cos(turn))<1e-6,'stands behind the heading');
  assert(ahead.x*offset.x+ahead.z*offset.z>.9)
}
state.yaw=0;
for(const pitch of [-76,-40,0,30,78]){
  place({pitch});
  assert(camera.position.y>.3,'above the ground looking '+pitch)
}
state.pitch=0;
// A rising bank lifts the camera instead of swallowing it.
world.ground=(x,z)=>Math.max(0,(z-state.z)*.6);
place();
assert(camera.position.y>=world.floor(camera.position.x,camera.position.z)+.3);
world.ground=()=>0;

// Walls pull the camera in at once. Without room it returns to the eyes.
place({},60);
const open=behind();
let wall=2.4;
world.hit=(x,z)=>z-state.z>wall?'building':null;
assert(!place()&&behind()<wall,'in front of the wall');
wall=.6;
assert(place()&&!view.active&&behind()===0,'first person in a tight spot');
wall=1.1;
assert(!place()&&!view.active,'no flicker at the edge');
world.hit=null;
assert(place()&&view.active);
wall=1.6;world.hit=(x,z)=>z-state.z>wall?'building':null;place();world.hit=null;
const near=behind();
place();
assert(behind()>near&&behind()<open-.5,'eases back out');
place({},240);
assert(Math.abs(behind()-open)<.01);
// A tree at the far end only takes its own spot. One halfway changes nothing.
world.hit=(x,z)=>Math.abs(z-state.z-2)<.3?'tree':null;
place({},60);
assert(Math.abs(behind()-open)<.01,'a post on the way is ignored');
world.hit=(x,z)=>z-state.z>open-.3?'tree':null;
place();
assert(behind()<open-.3&&behind()>open-.8);
world.hit=()=>'lake';
place({},240);
assert(Math.abs(behind()-open)<.01,'open water is no obstacle');
world.hit=null;

game.interior={floor:0,blocked:()=>false};
place({pitch:-60});
assert(camera.position.y<=2.25,'below the ceiling');
game.interior=null;state.pitch=0;
for(const [part,key,on] of [['drone','flying',true],['fishing','busy',true],['settings','thirdPerson',false]]){
  const was=game[part][key];
  place();game[part][key]=on;
  assert(place()&&!view.active&&behind()===0,part+' keeps its own view');
  game[part][key]=was
}
place({mode:'sail'});
assert(!view.active,'sailing has its own chase view');
assert.equal(new Sailing({state,world}).preferChase,false);
console.log('Third-person view: every mode, walls, posts, banks, ceilings and hand-overs passed');
