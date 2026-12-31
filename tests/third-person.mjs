// The camera behind the visitor on a flat lawn with one wall and one post.
import assert from 'node:assert/strict';
import * as T from 'three';
import {ThirdPerson} from '../src/third-person.js';
import {Sailing} from '../src/sailing.js';
import {BIKES} from '../src/motorcycle-garage.js';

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

// The motorcycle, from behind and all the way round. It waits for the shapes of the one that was chosen.
{
  let ready=false;const cars=[],asked=[],sees=p=>{const q=p.project(camera);return Math.abs(q.x)<.97&&Math.abs(q.y)<.97&&q.z<1};
  game.pilot={rider:{ready:bike=>{asked.push(bike.id);return ready}}};
  for(const bike of BIKES)for(const aspect of [16/9,.46,2.2]){
    const {wheels,size}=bike;ready=false;player.ride={bike,look:0,nearby:{cars}};player.eye=bike.eye.y;view.active=false;
    camera.fov=aspect<.9?82:69;camera.aspect=aspect;camera.updateProjectionMatrix();
    assert(!place({mode:'moto',bike:bike.id,pitch:-4})&&!view.active&&asked.at(-1)===bike.id&&!player.ride.outside,'rides on in the seat until it is there');
    ready=true;assert(place()&&view.active&&player.ride.outside&&behind()>3&&camera.position.y>bike.eye.y,bike.id+' from behind and above');
    const from=new T.Vector3();let last=null;
    for(let look=0;look<=360;look+=3){
      player.ride.look=(look+540)%360-180;place();assert(view.active,'back to the seat at '+look);
      const what=`${bike.id} at ${look} degrees, ${aspect.toFixed(2)} wide`,on=(x,y,z)=>new T.Vector3(3000-x,y,3000-z);
      if(last)assert(camera.position.distanceTo(last)<.45,what+' jumps');last=camera.position.clone();
      assert(Math.hypot(camera.position.x-3000,camera.position.z-3000)>Math.max(...[wheels.front,wheels.rear].map(w=>Math.abs(w.z)+w.r))*.9,what+' is too close');
      for(const w of [wheels.front,wheels.rear])for(const e of [-.9,.9])assert(sees(on(0,w.y,w.z+e*w.r)),what+' a wheel is cut off');
      assert(sees(on(0,bike.eye.y+.12,bike.eye.z)),what+' the head is cut off')
    }
    for(const pitch of [-60,-20,10,20]){player.ride.look=90;place({pitch});assert(view.active&&camera.position.y>.3,'above the road looking '+pitch)}
    // Lower from the side than from behind, to look at the engine and not down on it.
    player.ride.look=90;place({pitch:-4});assert(camera.position.y<1.3,'looks down on the '+bike.id+' from '+camera.position.y);
    player.ride.look=0
  }
  camera.aspect=16/9;camera.updateProjectionMatrix();
  // The wheel of the mouse, between two limits.
  place({},300);const usual=behind();for(let i=0;i<40;i++)view.scale(.9);place({},200);const close=behind();
  for(let i=0;i<60;i++)view.scale(1.1);place({},400);const wide=behind();
  assert(close>1.5&&close<usual*.75&&wide>usual*1.5&&wide<9,`${close}, ${usual}, ${wide}`);
  // Close up and from any side, the switch to the seat and back works too.
  view.zoom=close/usual;for(let i=0;i<20;i++)view.scale(.9);
  for(const look of [0,90,180]){
    player.ride.look=look;place({},200);game.settings.thirdPerson=false;place();assert(!view.active);
    game.settings.thirdPerson=true;place({},3);assert(view.active,'stays in the seat, close up at '+look)
  }
  player.ride.look=0;view.zoom=1;place({},400);
  // Through a bend it swings a little after the motorcycle, and is straight behind it again soon.
  const turned=()=>(camera.rotation.y*180/Math.PI+state.yaw+540)%360-180;let most=0;
  for(let i=0;i<90;i++){state.yaw+=.6;place();most=Math.max(most,Math.abs(turned()))}
  assert(most>4&&most<17.1,'swings by '+most);place({},180);assert(Math.abs(turned())<.1);state.yaw=0;place({},180);
  // Never inside a car or a bus. It rises in time and comes down again.
  for(const [half,width,top] of [[2.23,.954,1.6],[2.86,1,2.5],[6.12,1.27,3.2]]){
    const v={x:3000,z:3020,y:0,dx:0,dz:-1,half,width};cars.push(v);let last=null,over=0;
    for(;v.z>2980;v.z-=.15){
      place();const {x,y,z}=camera.position;assert(view.active);
      if(Math.abs(x-v.x)<width+.2&&Math.abs(z-v.z)<half+.2){over++;assert(y>top+.1,`inside a car at ${y} m`)}
      if(last!==null)assert(Math.abs(y-last)<.32,'jumps by '+(y-last));last=y
    }
    assert(over>20);cars.length=0
  }
  // A wall takes the room behind. Then the rider is back in the seat.
  world.hit=(x,z)=>z-state.z>1?'building':null;assert(place()&&!view.active&&!player.ride.outside);world.hit=null;assert(place()&&view.active);
  game.drone.flying=true;assert(place()&&!view.active&&!player.ride.outside);game.drone.flying=false;player.eye=EYE;state.yaw=0
}
place({mode:'sail'});
assert(!view.active,'sailing has its own chase view');
assert.equal(new Sailing({state,world}).preferChase,false);
console.log('Third-person view: every mode, walls, posts, banks, ceilings and hand-overs passed');
