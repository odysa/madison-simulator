// Node-only checks for switching the same actors from midday to afternoon.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Light} from '../src/light.js';
import {Campus,RAD} from '../src/geo.js';
import {Terrace} from '../src/terrace.js';
import {CampusLife} from '../src/life.js';
import {Footprints} from '../src/life-shadows.js';
import {RoadShadows} from '../src/life-traffic-shadow.js';
import {Bicycle} from '../src/bicycle.js';

const scene=new T.Scene(),sun=new T.Vector3();
const light={solid:new T.ShaderMaterial(),sun,u:{sun:{value:sun}},orient:Light.prototype.orient};
light.orient(false);
const day=sun.clone();
const shadows=new Footprints(scene,light),roads=new RoadShadows(scene,light);
const bike=new Bicycle(light);
const eq=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,'expected '+a+' to equal '+b);
const flat={floor:()=>0,altitude:()=>0};
const matrix=y=>new T.Matrix4().makeTranslation(0,y,0);
const matrices={body:matrix(.996),head:matrix(1.55),rear:matrix(.343),front:matrix(.343),base:matrix(0)};
for(const s of ['l','r']){
  matrices[s+'shoe']=matrix(.082);matrices[s+'thigh']=matrix(.9);
  matrices[s+'shin']=matrix(.476);matrices[s+'arm']=matrix(1.45);
  matrices[s+'fore']=matrix(1.077)
}
const actor={mesh:new T.Object3D(),scale:1,matrices};
const entry={x:0,z:0,y:0,dx:1,dz:0,grade:0,d:3,fade:1,ride:false};
const car={x:0,z:0,dx:1,dz:0,bus:true,pitch:0,roll:0,width:1.27,half:6.12};
function capture(w=flat){
  shadows.place(w,entry,actor);shadows.flush();
  roads.place(w,car,1);roads.flush();
  const limbs=shadows.values;
  assert.equal(shadows.g.drawRange.count,shadows.late>.28?360:54);
  assert.equal(roads.geometry.drawRange.count,360);
  for(const a of [limbs,shadows.p.array,roads.position.array,roads.footprint.array]){
    assert.ok(a.every(Number.isFinite))
  }
  return [limbs[6],limbs[7]]
}

const positions=[];
for(const late of [false,true,false]){
  light.orient(late);
  for(const mesh of [bike.bars,scene.getObjectByName('Contact shadows'),shadows.tables.mesh,roads.mesh]){
    assert.equal(mesh.material.uniforms.sun.value,sun)
  }
  const [x,z]=capture();
  eq(x,-1.713*sun.x/sun.y);eq(z,-1.713*sun.z/sun.y);
  eq(roads.footprint.getX(0),sun.z/sun.y);
  eq(roads.footprint.getY(0),-sun.x/sun.y);
  eq(shadows.late,+late);eq(roads.late,+late);
  positions.push([x,z]);
  entry.ride=true;capture();entry.ride=false;
  eq(shadows.values[58],-.341*sun.x/sun.y);
  eq(shadows.values[59],-.341*sun.z/sun.y);
  assert.equal(shadows.values[50],1)
}
assert.deepEqual(positions[0],positions[2]);
assert.ok(positions[0][0]<0&&positions[1][0]>0);
assert.ok(Math.hypot(...positions[1])>2.5*Math.hypot(...positions[0]));
light.orient(true);

// Solve the expected receiving plane independently. Include a nearly
// grazing downhill where a linear extension would exceed the camera far plane.
for(const [east,south] of [[.046,.027],[-.068,.004],[0,-.119],[sun.y/sun.x,0]]){
  const floor=(x,z)=>east*x+south*z;
  entry.grade=east;car.pitch=east;car.roll=-south;
  const [x,z]=capture({floor,altitude:floor});
  const drop=sun.y-east*sun.x-south*sun.z;
  if(drop>.17){
    eq(x,-1.713*sun.x/drop);eq(z,-1.713*sun.z/drop);
    eq(roads.footprint.getX(0),sun.z/drop);
    eq(roads.footprint.getY(0),-sun.x/drop)
  }
  for(const n of shadows.p.array)assert.ok(Math.abs(n)<14,'unbounded shadow')
}
light.orient(false);assert.deepEqual(sun,day);

const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const world=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer));
const camera=new T.PerspectiveCamera(65,1.66,.07,10000);
new Terrace(scene,world,light);
const life=new CampusLife(scene,world,light);
let count=0,guests=0,vehicles=0;
for(const q of [0,1,2])for(const [x,z,yaw] of [[38,6,220],[-61.91,401.6,80],[-236,202,271],[-690,-98,290]]){
  camera.position.set(x,world.floor(x,z)+1.68,z);
  camera.rotation.set(-.17,-yaw*RAD,0,'YXZ');
  for(const late of [false,true,false]){
    light.orient(late);life.update(camera,12,0,q);
    const {people,traffic}=life;
    const actors=[...people.active.values()].filter(a=>a.mesh.visible);
    assert.equal(people.shadows.g.drawRange.count,(late?360:54)*actors.length);
    assert.equal(people.shadows.tables.mesh.material.uniforms.sun.value,sun);
    assert.equal(life.street.surface.uniforms.sun.value,sun);
    for(const a of actors){
      assert.equal(a.mesh.material.uniforms.sun.value,sun);
      if(a.seated)guests++;
      count++
    }
    if(traffic.group.visible){
      for(const v of traffic.flow.units)if(v.mesh?.visible){
        for(const m of v.mesh.material)assert.equal(m.uniforms.sun.value,sun);
        vehicles++
      }
      assert.equal(traffic.shadows.late>0.99,late)
    }
  }
}
assert.ok(count>60&&guests&&vehicles);
console.log({projectedHeads:positions,count,guests,vehicles});
