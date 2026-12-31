// Consecutive tastes, foreground gating and cancellation without opening
// an audio device. Exercise the same frame path as the live overlay.
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {Snack} from '../src/snack.js';
import {snackFor} from '../src/snack-menu.js';

const page=Object.assign(new EventTarget(),{
  hidden:false,visibilityState:'visible',focused:true,hasFocus(){return this.focused}
});
const win=new EventTarget();
const events=[],active=new Set(),sounds=new Set();
const meter={samplePeak:0,maxRms:0,bytes:0};
const mixer={};
const ctx={
  state:'running',
  createBuffer(channels,n,sampleRate){
    assert.equal(channels,1);assert(sampleRate>=22050&&n/sampleRate<=.22);
    const data=new Float32Array(n);
    meter.bytes+=data.byteLength;
    return {data,getChannelData:k=>{assert.equal(k,0);return data}}
  },
  createGain(){
    return {gain:{value:1},connect(out){assert.equal(out,mixer);this.connected=true},
      disconnect(){assert(this.connected);this.connected=false}}
  },
  createBufferSource(){
    return {playbackRate:{value:1},connect(out){this.output=out},
      start(when=0){
        assert.equal(when,0,'delayed playback can leak across a pause');
        assert(this.output.connected);assert(!active.size,'overlapping sound');
        const data=this.buffer.data;
        assert(data.every(Number.isFinite));
        let power=0,peak=0;
        for(const x of data){
          const v=x*this.output.gain.value;
          power+=v*v;peak=Math.max(peak,Math.abs(v))
        }
        const rms=Math.sqrt(power/data.length);
        assert(peak>.012&&peak<.085);
        assert(rms>.001&&rms<.024,'gain '+rms);
        assert(Math.abs(data.at(-1))<.005);
        meter.samplePeak=Math.max(meter.samplePeak,peak);meter.maxRms=Math.max(meter.maxRms,rms);
        assert(this.playbackRate.value>.89&&this.playbackRate.value<1.11);
        events.push({key:view.key,t:view.rig.age/view.rig.duration});
        active.add(this);sounds.add(this.buffer)
      },
      stop(){assert(active.has(this));this.stopped=true},
      disconnect(){assert(active.delete(this));this.disconnected=true}
    }
  }
};
const audio={ctx,mix:mixer,enabled:true,zone:'game'};
const game={audio,settings:{reduce:false},light:{u:{}},player:{state:{pitch:-5}}};
const eye=new T.PerspectiveCamera(66,1.818,.1,6000);
const view=new Snack(game);
view.hold('canes/box');
const saved=new Map();
for(const [key,value] of Object.entries({document:page,
  addEventListener:win.addEventListener.bind(win),
  removeEventListener:win.removeEventListener.bind(win)})){
  saved.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{value,configurable:true})
}
let expected=null,frames=0,drawn=0;
const renderer={
  autoClear:true,clearDepth(){assert.equal(this.autoClear,false)},
  render(scene,lens){
    assert.equal(lens,view.rig.camera);
    assert.equal(scene.children[0].name,'Held '+expected);
    assert.equal(scene.children[0].geometry,view.model.opaque);
    drawn++
  }
};
function frame(dt=1/60,o={}){
  frames++;
  expected=view.key;
  const old=drawn;
  const rendered=view.render(renderer,eye,dt,o);
  assert.equal(drawn-old,+rendered);assert(renderer.autoClear);
  if(!view.active||o.visible===false)assert(!rendered);
  return rendered
}
function finish(step=1/45){
  for(let i=0;i<144&&view.busy;i++)frame(step);
  assert(!view.busy);assert(!active.size)
}
function cue(key='stiftskeller/tap'){
  view.clear();assert(view.hold(key));frame(0);
  assert(view.taste());
  for(let i=0;i<92&&!active.size;i++)frame();
  assert.equal(active.size,1);
  return [...active][0]
}
function silence(){
  assert.equal(active.size,0);
  const before=events.length;
  finish();assert.equal(events.length,before,'sound replayed after a context switch')
}
try{
  for(const key of ['canes/box','stiftskeller/tap','ians/mac','peets/havana',
    'globe/chicken','rathskeller/soup','daily-scoop/turtle','colectivo/espresso']){
    assert(view.hold(key));frame(0);
    const {portions}=snackFor(key);
    for(let i=portions;i>0;i--){
      assert.equal(view.rig.remaining,i);
      const before=events.length;
      assert(view.taste());assert(!view.taste());
      finish();
      const current=events.slice(before);
      assert(current.length>=1&&current.length<=2);
      for(const e of current){
        assert.equal(e.key,key);
        assert(e.t>=.32&&e.t<=.767,'cue slipped out of contact: '+e.t)
      }
      if(i>1)assert.equal(view.key,key)
    }
    assert.equal(view.active,false);assert.equal(view.key,null);
    assert(!frame());assert(!view.taste())
  }
  assert.equal(sounds.size,4,'reuse one buffer per contact sound');
  assert(meter.bytes<88000);
  for(const setting of [
    {audio:{enabled:false}},{audio:{zone:'title'}},{audio:{zone:'pause'}},
    {page:{hidden:true}},{page:{visibilityState:'hidden'}},{page:{focused:false}},{context:{state:'suspended'}}
  ]){
    Object.assign(audio,setting.audio);Object.assign(page,setting.page);Object.assign(ctx,setting.context);
    assert(view.hold('canes/box'));assert(view.taste());silence();view.clear();
    Object.assign(audio,{enabled:true,zone:'game'});
    Object.assign(page,{focused:true,visibilityState:'visible',hidden:false});
    ctx.state='running'
  }
  for(const scene of [{visible:false},{photo:true},{save:true},{indoor:true}]){
    const source=cue('canes/box');
    frame(.07,scene);assert(source.stopped&&source.disconnected);
    silence()
  }
  let source=cue();
  page.hidden=true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert(source.stopped&&source.disconnected);page.hidden=false;silence();
  for(const name of ['blur','pagehide']){
    source=cue();win.dispatchEvent(new Event(name));
    assert(source.stopped&&source.disconnected);silence()
  }
  source=cue();audio.enabled=false;frame();assert(source.stopped);audio.enabled=true;silence();
  source=cue();view.quiet();assert(source.stopped);silence();
  source=cue();view.hold('globe/chicken');
  assert(source.stopped&&source.disconnected);assert(frame());silence();
  source=cue();source.onended();assert(!source.stopped&&source.disconnected);silence();
  source=cue();view.clear();assert(source.stopped&&!frame());silence();
  game.settings.reduce=true;
  view.hold('canes/box');assert(view.taste());finish();
  assert(view.active&&view.rig.remaining===3);
  game.settings.reduce=false;
  view.clear();view.hold('canes/box');
  const n=events.length;
  view.taste();finish(.48);assert.equal(events.length-n,2);
  source=cue();view.dispose();assert(source.stopped&&source.disconnected&&!frame());
  console.log(JSON.stringify({frames,drawn,cues:events.length,buffers:sounds.size,...meter}))
}finally{
  view.dispose();
  for(const [key,descriptor] of saved){
    if(descriptor)Object.defineProperty(globalThis,key,descriptor);
    else delete globalThis[key]
  }
}
