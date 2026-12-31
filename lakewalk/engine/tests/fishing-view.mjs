// Camera, wrist, line, mesh and network checks without a GL context.
import assert from 'node:assert/strict';
import * as T from 'three';
import {Fishing} from '../src/fishing.js';
import {AnglerLog,fish,lures} from '../src/fishing-catch.js';
import {FishingLine,liftTime,releaseTime} from '../src/fishing-sim.js';
import {TackleSound} from '../src/fishing-audio.js';
import {FishingView} from '../src/fishing-view.js';
import {risen,scoop} from '../src/fishing-rod.js';
import {netNeck,netAxis,netGripDistance} from '../src/fishing-gear.js';
import {castLane} from '../src/fishing-water.js';
import {sample,pose,validSample} from '../src/room-wire.js';
import {Player} from '../src/player.js';

const world={waterways:{contains:()=>true,shore:{get:()=>[]}},
  collideWater:()=>null,deck:()=>.86,floor:()=>.86};
const state={x:147.8,z:-36.8,foot:.86,yaw:245,pitch:-7,mode:'walk'};
const camera=new T.PerspectiveCamera(),player=new Player(world,state);
const game={world,player,camera,state,canvas:{},settings:{reduce:false},
  scene:new T.Scene(),light:{u:{time:{value:0}}}};
const display=new FishingView(game),rod=display.rod;
const line=new FishingLine(world,{log:new AnglerLog(null),random:()=>.26,
  notify:(type,f)=>display.event(type,f,false)});
const angler=Object.assign(Object.create(Fishing.prototype),{game,display,line});
const point=new T.Vector3(),edge=new T.Vector3();
const near=(a,b,t=1e-5)=>assert(Math.abs(a-b)<t,a+' vs '+b);
const completed=new Set();
let frames=0;

function checkBody(geometry){
  if(completed.has(geometry.uuid))return;
  completed.add(geometry.uuid);
  const {attributes:a,index}=geometry;
  for(const attr of Object.values(a)){
    assert.equal(attr.count,a.position.count);
    assert(attr.array.every(Number.isFinite))
  }
  assert(index.array.every(x=>x<a.position.count));
  if(a.normal)for(let i=0;i<a.normal.count;i++){
    near(point.fromBufferAttribute(a.normal,i).length(),1,.002)
  }
}
const shoulder=[];
const attrs=rod.rod.geometry.attributes;
for(let i=0;i<attrs.position.count;i++){
  if(attrs.position.getZ(i)<.59)continue;
  const local=new T.Vector3().fromBufferAttribute(attrs.position,i);
  const left=local.x<0;
  local.x+=left?.29:-.29;
  shoulder.push({local,joint:left?1:3,hand:left?4:5})
}
assert(shoulder.length>0);
function present(){
  frames++;
  player.camera(camera,game.settings.reduce);
  const marker=display.prepare(game,line);
  if(marker)assert(marker.toArray().every(Number.isFinite));
  assert(rod.hands.every(v=>v.toArray().every(Number.isFinite)));
  if(display.line.mesh.visible){
    const points=display.line.points;
    near(points.at(-1).distanceTo(rod.lureEye),0);
    for(let i=0;i<rod.rings.length;i++)near(points[i].distanceTo(rod.rings[i]),0)
  }
  for(const {joint,hand,local} of shoulder){
    edge.copy(local).applyMatrix4(rod.joints[joint]).applyMatrix4(rod.rig[hand]);
    if(edge.z>=-display.camera.near)continue;
    edge.applyMatrix4(display.camera.projectionMatrix);
    assert(Math.max(Math.abs(edge.x),Math.abs(edge.y))>=1,
      'uncovered sleeve edge at '+camera.aspect+', '+line.phase)
  }
  if(rod.net.visible){
    const slide=rod.paint.uniforms.shaftTravel.value;
    assert(slide>=0);
    point.set(...netNeck).addScaledVector(edge.set(...netAxis),netGripDistance+slide)
      .applyMatrix4(rod.shaft);
    near(point.distanceTo(rod.crank),0);
    assert(rod.shaftPose.angleTo(rod.net.quaternion)<Math.PI*.38)
  }
  const wake=display.wake;
  checkBody(wake.mesh.geometry);
  if(wake.axis.w>0){
    const m=display.catch.model;
    assert(m.visible&&wake.mesh.visible&&m.parent===display.group);
    near(point.copy(wake.center).distanceTo(m.position),0);
    near(edge.copy(wake.axis).length(),m.scale.x*.407)
  }
  const wire=sample(frames,state,player,null,0,false,false,angler.pose());
  assert(validSample(wire),wire);
  const peer=pose(wire).fishing;
  if(line.phase==='retrieve'||line.hooked){
    line.point(point);
    near(point.y,peer.dy,.0051);
    near(point.x,peer.dx+state.x,.0051);near(point.z,peer.dz+state.z,.0051)
  }
  display.draw({autoClear:true,clearDepth(){},render(scene){
    scene.traverseVisible(o=>{if(o.isMesh)checkBody(o.geometry)})
  }});
  assert(!display.group.visible)
}
// Mirror the large motions from the fish vertex shader. The tail and
// snout curl up over the lip of the net, nearest to the lens.
function flex(v,m){
  const x=v.x+.5,q=Math.min(1,Math.max(0,(x-.19)/.81));
  const tail=q*q*(3-2*q),beat=m.x-4.7*x,bend=m.y*tail;
  v.z+=bend*Math.sin(beat)+m.w*(.026*tail+.186*(2*Math.abs(v.x))**3.37);
  v.y+=bend*.24*Math.cos(beat-.56);
  v.x-=bend*bend*1.86;
  return v
}
function size(width,height){
  Object.assign(game.canvas,{width,height});
  camera.aspect=width/height
}

for(const mode of ['walk','kayak']){
  state.mode=mode;state.foot=mode==='kayak'?0:.86;
  player.eye=mode==='kayak'?.86:2.57;
  const lane={...castLane(world,state),start:5.35};
  size(mode==='walk'?1280:390,800);
  const shaft=new T.Vector3();
  const boat={paddle:{visible:true},effort:.83,mat:{uniforms:{shaft:{value:shaft}}}};
  // The fish switches between a world draw and a camera-space draw
  // when it enters or leaves the net. The world transform must agree.
  for(const phase of ['lifting','release']){
    line.ready(lane);
    line.phase=phase;line.fish={species:fish[3],mm:388};
    line.distance=lane.start;line.depth=.038;line.velocity=.8;
    let a=0,b=phase==='lifting'?liftTime:releaseTime;
    for(let i=0;i<24;i++){
      line.age=(a+b)*.5;
      if((risen(line)<scoop)===(phase==='lifting'))a=line.age;
      else b=line.age
    }
    const poses=[a-.0001,b+.0001].map(t=>{
      line.age=t;present();
      const mesh=display.catch.model;
      mesh.updateWorldMatrix(true,false);
      const matrix=mesh.matrixWorld.clone();
      if(mesh.parent===rod.net)matrix.premultiply(rod.eye);
      return {inNet:mesh.parent===rod.net,matrix}
    });
    assert.notEqual(poses[0].inNet,poses[1].inNet);
    for(let j=0;j<16;j++)near(poses[0].matrix.elements[j],poses[1].matrix.elements[j],.003)
  }
  // A reflected strip follows the long axis of a breaching fish. It
  // disappears once the fish is below water or has entered the hoop.
  line.ready(lane);line.phase='strike';
  line.fish={species:fish[5],mm:835};line.distance=3.5;
  const previous=display.catch.info;
  present();assert.equal(display.catch.info,previous);
  line.phase='fight';
  line.depth=-.31;line.crest=.804;present();
  near(display.wake.axis.w,.835);
  line.depth=1.26;present();
  near(display.wake.axis.w,0);
  line.ready(lane);
  angler.paddle(boat);
  assert(!boat.paddle.visible&&boat.effort===0&&shaft.y<-2);
  for(const lure of lures){
    line.select(lure.id);present();
    line.press();line.tick(.037);present();
    const tip=rod.tip.clone();
    line.release();present();near(rod.tip.distanceTo(tip),0,.009);
    while(line.phase==='flight'){line.tick(.083);present()}
    assert.equal(rod.lure.visible,line.floating);
    assert(display.wake.mesh.visible);
    line.recall()
  }
  line.select('blade');line.press();line.release();
  const seen=new Set();
  for(let i=0;i<2800&&!line.aiming;i++){
    if(line.phase==='retrieve')line.press();
    if(line.phase==='strike'&&line.age>.37){line.release();line.press()}
    if(line.hooked){
      if(line.tension>.786)line.release();
      if(line.tension<.538)line.press()
    }
    if(line.phase==='landed')line.press();
    line.tick(1/32);
    present();seen.add(line.phase)
  }
  for(const phase of ['strike','fight','lifting','landed','release','ready'])assert(seen.has(phase),phase);
  assert.equal(rod.net.visible,false);
  display.hide();line.leave();assert.equal(angler.pose(),undefined);
  angler.paddle(boat);assert(boat.paddle.visible)
}

// At a pier, the default sightline leaves the final run under the
// controls. A controlled dip should keep the surface visible. Looking
// manually, reduced motion and an anchored kayak must all opt out.
angler.aimKeys=new Set();
for(const [width,height] of [[1280,720],[844,390],[740,375],[568,320],[390,844]]){
  size(width,height);
  for(const input of ['track','yaw','pitch','reduced','kayak']){
    const boat=input==='kayak',manual=input==='yaw'||input==='pitch';
    Object.assign(state,{mode:boat?'kayak':'walk',foot:boat?0:.86,yaw:245,pitch:-7});
    player.eye=boat?.86:2.57;game.settings.reduce=input==='reduced';
    line.ready(castLane(world,state));
    line.press();line.release();angler.followFish(1/30);
    line.phase='fight';line.velocity=2.32;line.depth=0;
    for(let i=0;i<145;i++){
      line.distance=Math.max(3.14,12-i*line.velocity/30);
      if(i===40&&manual)player.turnView(input==='yaw'?4:0,input==='pitch'?1:0);
      const pitch=state.pitch;
      angler.followFish(1/30);
      if(input!=='track'&&(i>=40||!manual))near(state.pitch,pitch);
      assert(Math.abs(pitch-state.pitch)<.81)
    }
    if(input==='track'){
      player.camera(camera,true);
      line.point(point);
      const y=(1-point.project(camera).y)*height*.5;
      assert(y<height-(height<420?108:135),'nearby fish hidden under controls');
      line.phase='lifting';
      for(let i=0;i<116;i++){line.age=i/30;angler.followFish(1/30)}
      near(state.pitch,-7,.025);near(state.yaw,245)
    }
    line.leave()
  }
}
line.ready(castLane(world,state));
let profiles=0,photos=0;
for(const species of fish)for(const mm of [species.min,species.max]){
  line.fish={mm,species:{...species}};line.distance=line.lane.start;line.depth=.05;
  const ext=new T.Box3();
  for(const [width,height] of [[320,800],[390,844],[801,970],[640,320],[844,390],[1024,640],[1920,808]]){
    size(width,height);
    for(const reduce of [true,false]){
      game.settings.reduce=reduce;
      line.phase='lifting';
      for(let i=0;i<10;i++){
        line.age=liftTime*i/10;line.clock+=.121;present()
      }
      line.phase='landed';line.age=1;present();
      const mesh=display.catch.model;
      assert.equal(mesh.parent,rod.net);
      assert.equal(display.catch.u.species.value,fish.indexOf(species));
      mesh.updateWorldMatrix(true,false);
      const p=mesh.geometry.attributes.position;
      ext.makeEmpty();
      for(let i=0;i<p.count;i+=3){
        flex(point.fromBufferAttribute(p,i),display.catch.u.motion.value).applyMatrix4(mesh.matrixWorld);
        ext.expandByPoint(point.applyMatrix4(display.camera.projectionMatrix))
      }
      assert(ext.min.x>-1&&ext.max.x<1&&ext.min.y>-.57&&ext.max.y<.7,
        [width,mm,JSON.stringify(ext)].join(' '));
      if(height<420)assert((1-ext.min.y)*height*.5<height-112,'fish covered by HUD');
      profiles++;
      // With no HUD the catch should fit the uncropped photo, including
      // on short phones. The optical zoom must not push the net away.
      angler.photoCatch=false;
      assert(!angler.prepare(true));
      angler.photoCatch=true;
      const lens=new T.Box3();
      for(const zoom of [1,2,8]){
        player.camera(camera,true,zoom);
        assert(angler.prepare(true,zoom));
        mesh.updateWorldMatrix(true,false);
        ext.makeEmpty();
        for(let i=0;i<p.count;i++){
          flex(point.fromBufferAttribute(p,i),display.catch.u.motion.value).applyMatrix4(mesh.matrixWorld);
          ext.expandByPoint(point.applyMatrix4(display.camera.projectionMatrix))
        }
        if(zoom===1){
          assert(ext.min.x>-1&&ext.max.x<1&&ext.min.y>-.95&&ext.max.y<.95,
            [species.name,width,mm,JSON.stringify(ext)].join(' '));
          lens.copy(ext)
        }else{
          for(const k of ['min','max'])for(const a of ['x','y'])near(ext[k][a],lens[k][a]*zoom)
        }
        assert.equal(line.phase,'landed');
        photos++
      }
      display.hide();
    }
  }
}
// The rod borrows the existing mix. Mute and pause must block new
// transients, including a delayed bail click in the cast sound.
const sounds=[];
const ctx={sampleRate:44100,currentTime:2,state:'running',
  createBuffer(c,n){
    const channel=new Float32Array(n);
    return {getChannelData:()=>channel}
  },
  createGain:()=>({gain:{},connect(){},disconnect(){}}),
  createBufferSource(){return {
    playbackRate:{},connect(node){this.level=node.gain},disconnect(){},
    start(t){
      assert(t>=ctx.currentTime);
      const values=this.buffer.getChannelData(0);
      assert(values.every(Number.isFinite)&&values.some(v=>Math.abs(v)>.005));
      sounds.push(this);this.onended()
    }
  }}
};
const audio={zone:'game',enabled:false,mix:{},ctx};
const effects=new TackleSound(audio);
effects.event('flight',line);audio.enabled=true;audio.zone='pause';
effects.event('flight',line);assert.equal(sounds.length,0);
audio.zone='game';
for(const cue of ['flight','strike','hook','splash'])effects.event(cue,line);
assert.equal(sounds.length,8);
// Even a short pull must turn the mechanism. Over a full retrieve
// the cadence should depend on the spool, independently of frame rate.
for(const rate of [15,30,60]){
  const winding=new TackleSound(audio),from=sounds.length;
  const f={reeling:1.82,spool:0,clock:5,tension:.41};
  for(let i=0;i<rate;i++){
    f.spool+=f.reeling/rate;f.clock+=1/rate;
    winding.update(f);
    if(!i)assert.equal(sounds.length,from+1)
  }
  const grains=sounds.slice(from);
  assert(grains.length>=4&&grains.length<=5);
  for(const t of grains){
    const data=t.buffer.getChannelData(0);
    const peak=data.reduce((m,x)=>Math.max(m,Math.abs(x*t.level.value)),0);
    assert(peak>.03&&peak<.23&&t.playbackRate.value>.8&&t.playbackRate.value<1.2)
  }
  f.reeling=0;f.clock+=1;winding.update(f);
  const count=sounds.length;
  audio.enabled=false;
  f.reeling=1.62;f.clock+=.39;winding.update(f);
  assert.equal(sounds.length,count);
  audio.enabled=true;
  f.hooked=true;f.reeling=0;f.tension=1.036;f.clock+=.1;winding.update(f);
  assert.equal(sounds.length,count+1);
  assert.equal(sounds.at(-1).buffer,winding.cache.drag)
}
console.log('Verified',frames,'poses,',completed.size,'geometries and',profiles,'landing compositions,',photos,'photo framings.');
