import assert from 'node:assert/strict';
import * as T from 'three';
import {Kayak} from '../src/kayak.js';
import {PaddleWake} from '../src/paddle-wake.js';
import {KayakField} from '../src/ray-kayak.js';
import {motionRows,refitPeople} from '../src/ray-people.js';

const time={value:17.3},boat=new Kayak({u:{time}});
const camera=new T.PerspectiveCamera(66,16/9,.065,11200);
const player={state:{mode:'kayak',yaw:0,pitch:-6},forward:4.8,speed:4.8,turn:0,waveTime:0};
boat.raising=1;
camera.position.set(-155,.86,-305);
const field=new KayakField(),wake=new PaddleWake();
const rows=motionRows(2),start=1024;
const data=new Float32Array((rows+1)*1024*4),range=new T.Vector2();
data.fill(33,0,4*start);
const map=new T.DataTexture(data,1024,rows+1,T.RGBAFormat,T.FloatType);
let strokes=0,lower=Infinity,upper=-Infinity;
for(let i=0;i<280;i++){
  time.value+=1/60;
  player.waveTime+=.03;
  player.state.yaw=i*.437;
  camera.position.z-=.05;
  boat.preparePose(camera,player,1/60,false,false);
  const n=wake.next,previous=wake.marks.map(m=>m.clone());
  wake.update(boat,time.value,false);
  if(n!==wake.next)strokes++;
  for(let j=0;j<4;j++)if(j!==n)assert(previous[j].equals(wake.marks[j]),'ripple slid with the boat');
  const extra=field.update(boat);
  const stat=refitPeople(map,range,start,[],0,extra);
  assert(stat.faces>2100&&stat.faces<3600);
  assert.equal(stat.people,0);
  assert.equal(stat.rigid,2);
  assert(0<stat.rows&&stat.rows<=rows);
  let root=range.x;
  for(const part of extra){
    const j=root*4;
    const {output:p,vertices}=part.model;
    for(const i of vertices)for(let k=0;k<3;k++){
      const a=p[i*3+k];
      assert(a>=data[j+k]&&a<=data[j+4+k],'vertex outside moving ray bounds')
    }
    if(part===extra[1]){
      lower=Math.min(lower,data[j+1]);upper=Math.max(upper,data[j+1]);
    }
    root=data[j+3]
  }
  assert.equal(root,range.y);
  map.userData.ready=true
}
assert(strokes>=4&&strokes<=8);
assert(lower<-.01&&upper>.2,'a blade must enter and leave the water');
assert(data.subarray(0,4*start).every(v=>v===33));
assert(data.every(Number.isFinite));
assert(Math.abs(wake.u.boatState.value.y-4.8/6.7)<.00001);
boat.preparePose(camera,player,0,true,false);
wake.update(boat,time.value,false);
assert.equal(wake.u.boatState.value.x,0,'photo mode retained the hull');
assert.deepEqual(field.update(boat),[]);
refitPeople(map,range,start,[],0,[]);
assert.deepEqual(range.toArray(),[0,0]);
console.log('280 poses,',strokes,'distinct strokes, blade range',lower.toFixed(3),upper.toFixed(3),'m. Standalone moving tree and water anchoring pass.')
