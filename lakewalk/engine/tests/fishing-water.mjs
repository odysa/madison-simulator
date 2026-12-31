import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {swim} from '../src/waterfront.js';
import {Lake} from '../src/lake.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {Player} from '../src/player.js';
import {Fishing} from '../src/fishing.js';
import {FishingLine} from '../src/fishing-sim.js';
import {castLane,openLane,throwDistance,linePoint,runWidth,bankStop,atRod,fishingDepth} from '../src/fishing-water.js';
import {lakeDepth} from '../src/mendota-depth.js';
import {lures} from '../src/fishing-catch.js';

const asset=f=>gunzipSync(readFileSync(new URL('../public/world/'+f+'.gz',import.meta.url)));
const h=asset('height');
const w=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
new Terrace(scene,w,light);
new Street(scene,w,light);
const s={mode:'walk'},player=new Player(w,s,{step(){}},()=>{});
const picker=Object.create(Fishing.prototype);
let lake,lanes=0,probes=0,jumps=0;
function season(summer){
  lake?.dispose();w.setPiers(summer);
  lake=new Lake(scene,w,light);w.moorings=lake.moored;w.sailFleet=lake.fleet;
  lake.update(12,{position:{x:0,z:0}});
  picker.game={world:w,state:s,lake}
}
function verify(lane){
  assert(lane);
  assert(lane.start>=2&&lane.end<=62&&lane.end-lane.start>6);
  lanes++;
  for(let d=lane.start;d<=lane.end;d+=.29){
    const {x,z}=linePoint(lane,d);
    assert(!w.collideWater(x,z,.42),'the line crossed a blocked cell');
    const water=lakeDepth(w,x,z);
    assert(water>0);
    if(lane.span){
      const down=fishingDepth(lane,d,water);
      const lip=lane.edge-.73;
      const y=lane.ground+1.26;
      const atDeck=y-(y+down)*(lip-1.94)/(d-1.94);
      assert(atDeck>lane.ground,'line cleared the edge before dipping into the water')
    }
    probes++;
  }
  for(let d=lane.start;d<lane.end;d+=1.43)for(const side of [-2.7,2.7]){
    const width=runWidth(w,lane,d,side);
    const {x,z}=linePoint(lane,d,width);
    assert(!w.collideWater(x,z,.43),'the fish could hit an obstacle');
    if(Math.abs(width)>.41&&d>lane.end-5){
      for(let t=lane.start;t<d;t+=.43){
        const p=linePoint(lane,t,width*t/d);
        assert(!w.collideWater(p.x,p.z,.19),'a taut line crossed a pier')
      }
    }
  }
  for(const lure of lures)for(const power of [0,.45,1]){
    const d=throwDistance(lane,lure,power);
    assert(d>lane.start+5&&d<lane.end)
  }
}
for(const summer of [false,true]){
  season(summer);
  for(const pin of PLACES){
    s.mode='walk';player.relocate(pin);
    const options=picker.spots();
    assert(options.some(o=>o.mode==='kayak'));
    assert(options.some(o=>o.id==='steps')&&options.some(o=>o.id==='mendota'));
    for(const spot of options){
      s.mode=spot.mode;player.relocate(spot);
      assert(!((s.mode==='kayak')?w.collideWater(s.x,s.z,.82):w.collide(s.x,s.z,.35)));
      assert(openLane(w,s),pin.id+' to '+spot.name);jumps++
    }
    s.mode='walk';player.relocate(pin);
    if(!atRod(w,s))continue;
    const spot=bankStop(w,s);
    if(spot){
      assert(!w.collide(spot.x,spot.z,.34));
      verify(openLane(w,{...spot,mode:'walk'}))
    }
    const lane=openLane(w,s);
    if(['mendota','steps','boathouse'].includes(pin.id))verify(lane);
    for(const mode of ['bike','recumbent','sail'])assert.equal(openLane(w,{...s,mode}),null);
    if(pin.id==='terrace')assert(!lane,'do not cast over a terrace table');
    s.mode='kayak';player.relocate(pin);
    verify(openLane(w,s));
    for(let yaw=0;yaw<360;yaw+=15){
      const valid=castLane(w,s,yaw);
      if(valid)verify(valid)
    }
  }
}
const [x,z]=swim.point(0,19),[x2,z2]=swim.point(0,22);
const yaw=Math.atan2(x2-x,z-z2)/RAD;
assert.equal(openLane(w,{mode:'walk',x,z,yaw}),null,'keep off the swim platform');
const [a,b]=swim.point(-9,15);
assert.equal(castLane(w,{mode:'kayak',x:a,z:b,yaw}),null,'do not cross the buoy line');
season(false);
const line=new FishingLine(w);
const kayak={mode:'kayak',x:a,z:b,yaw};
line.ready(castLane(w,kayak));line.press();line.release();
assert.equal(line.phase,'flight');
season(true);
assert.equal(line.recheck(kayak),false);
assert.equal(line.phase,'ready');
assert.equal(line.lane,null);
s.mode='walk';player.relocate(PLACES.find(p=>p.id==='mendota'));
line.ready(openLane(w,s));line.press();line.release();
const crossing=linePoint(line.lane,16);
line.tick(.02,[{boat:{position:crossing},L:7}]);
assert.equal(line.phase,'ready');
assert.match(line.hint,/Boat/);
assert(castLane(w,s,line.lane.yaw,[{boat:{position:linePoint(line.lane,26)},L:7}]).end<22);
console.log('Verified',jumps,'spot choices,',lanes,'cast lanes and',probes,'water samples across both dock seasons.');
