// node tests/motorcycle-sport.mjs
// What makes the lime sport motorcycle recognisable, beside what motorcycle.mjs
// asks of every motorcycle: its outline, face and parts, its dash and its gears.
import assert from 'node:assert/strict';
import * as T from 'three';
import {joints,Shape,brake,disc,lamp,paint,shellPaint,plastic,metal,mirror,steel} from '../src/motorcycle-shape.js';
import {mirrors,nose,screen,display} from '../src/motorcycle-sport-front.js';
import {machine} from '../src/motorcycle-sport-body.js';
import {sport} from '../src/motorcycle-sport.js';
import {Engine} from '../src/motorcycle-engine.js';
import {drawn} from './motorcycle-dash-ink.mjs';

const V=T.Vector3,{size,grips}=sport,near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,`${what}: ${a}, not ${b}`);
near(size.length,2.045,.001,'length');near(size.body,.74,.001,'width over the bar ends');near(size.wheelbase,1.4,.001,'wheelbase');
near(sport.cornering,6.7,1e-9,'speed round a street corner');near(sport.half,.4,1e-9,'half the width that others keep off');

// ---- The mirrors: angular glass on straight arms that stand on the fairing
{
  const built=(make,level)=>{const m=new Shape();make(m,level);return {m,at:i=>new V(...m.pos.slice(3*i,3*i+3)),ids:m.tile.map((_,i)=>i)}};
  const sheet=built(screen,2),shapes=[];
  for(const level of [0,1,2,3]){
    const {m,at:p,ids}=built(mirrors,level),skin=built(nose,Math.min(level,2)),spot=new V();
    near(Math.max(...ids.map(i=>p(i).x)),.467,.004,'half the width over the mirrors');
    for(const s of [1,-1]){
      const where=(s>0?'left':'right')+' mirror at level '+level,glass=ids.filter(i=>m.tile[i]===mirror&&s*p(i).x>0),n=glass.length;
      // One flat face. u runs from left to right and v from bottom to top, as the rider sees it.
      const face=new T.Plane().setFromCoplanarPoints(...[0,.33,.66].map(k=>p(glass[Math.floor(k*n)])));
      assert(glass.every(i=>Math.abs(face.distanceToPoint(p(i)))<1e-5),where+' is not flat');
      assert(glass.every(i=>new V(...m.ns.slice(3*i,3*i+3)).z<-.85),where+' does not face the rider');
      const u=i=>m.uv[2*i],v=i=>m.uv[2*i+1],by=(f,g)=>glass.reduce((a,b)=>f(g(b),g(a))?b:a);
      for(const f of [u,v]){near(Math.min(...glass.map(f)),0,1e-6,where+' picture');near(Math.max(...glass.map(f)),1,1e-6,where+' picture')}
      const [west,east,low,high]=[by((a,b)=>a<b,u),by((a,b)=>a>b,u),by((a,b)=>a<b,v),by((a,b)=>a>b,v)];
      assert(p(west).x>p(east).x+.12&&p(high).y>p(low).y+.07,where+' shows a picture the wrong way round');
      // Angular: five straight edges make up most of the outline.
      const right=p(east).sub(p(west)).setComponent(1,0).normalize(),flat=glass.map(i=>[p(i).dot(right),p(i).y]);
      const edges=flat.map((a,i)=>{const b=flat[(i+1)%n];return Math.hypot(b[0]-a[0],b[1]-a[1])}),round=edges.reduce((a,b)=>a+b);
      const long=edges.sort((a,b)=>b-a).slice(0,5).reduce((a,b)=>a+b)/round;
      assert(long>.62,`${where} is not angular: ${long}`);
      // Tall outside, a blunt point at the arm.
      const height=(from,to)=>{const h=glass.filter(i=>{const k=s>0?u(i):1-u(i);return k>=from&&k<=to}).map(i=>p(i).y);return Math.max(...h)-Math.min(...h)};
      assert(height(.90,1)<.45*height(0,.6),where+' is not pointed at its arm');
      const box=new T.Box3().setFromPoints(glass.map(p)),same=(shapes[s+1]??=box);
      assert(box.min.distanceTo(same.min)<.006&&box.max.distanceTo(same.max)<.006,where+' has another shape');
      // The arm ends inside the shell, so that no open end shows from the front.
      const arm=ids.filter(i=>m.tile[i]===metal&&s*p(i).x>0),reach=Math.max(...arm.map(i=>s*p(i).x)),around=[];
      for(let i=0;i<m.idx.length;i+=3)if(m.tile[m.idx[i]]!==metal)around.push([0,1,2].map(k=>p(m.idx[i+k])));
      for(const i of arm.filter(i=>s*p(i).x>reach-.012))for(const way of [[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]]){
        const sight=new T.Ray(p(i),new V(...way));
        assert(around.some(t=>sight.intersectTriangle(...t,false,spot)),where+' has an open end on its arm')
      }
      // Its foot goes into the fairing right beside the screen, ahead of the bars.
      const mine=ids.filter(i=>s*p(i).x>0),foot=mine.reduce((a,b)=>p(b).y<p(a).y?b:a),base=p(foot),ray=new T.Ray(new V(),new V(0,-1,0));
      let top=-1;
      for(const wide of [-.008,0,.008])for(let i=0;i<skin.m.idx.length;i+=3)if((ray.origin.set(base.x+wide,1.2,base.z),ray).intersectTriangle(...[0,1,2].map(k=>skin.at(skin.m.idx[i+k])),false,spot))top=Math.max(top,spot.y);
      assert(top>base.y+.002&&top<base.y+.045,`${where} stands ${base.y-top} m above the fairing`);
      const beside=Math.max(...sheet.ids.map(sheet.at).filter(q=>Math.abs(q.z-base.z)<.02).map(q=>q.x));
      assert(s*base.x>beside-.02&&s*base.x<beside+.04&&base.z>grips[0][2]+.25,where+' does not stand beside the screen')
    }
  }
  // Turning the bars leaves them where they are.
  const {tile,joint}=machine(2).attributes;
  for(let i=0;i<tile.count;i++)if(tile.getX(i)===mirror)assert.equal(joint.getX(i),joints.body)
}

// ---- The shape of the real machine: heights and parts measured in its photos
{
  const close=machine(2),far=machine(0),corner=[new V(),new V(),new V()],hit=new V();
  // What is met first from a place outside in a direction: surface, color, point.
  const seen=(from,way,{index:ix,attributes:{position:p,tile,tint}}=close)=>{
    const ray=new T.Ray(new V(...from),new V(...way));let least=9,found;
    for(let i=0;i<ix.count;i+=3){
      corner.forEach((c,k)=>c.fromBufferAttribute(p,ix.getX(i+k)));
      if(!ray.intersectTriangle(...corner,ix===close.index,hit)||hit.distanceTo(ray.origin)>=least)continue;
      const a=ix.getX(i);least=hit.distanceTo(ray.origin);found={id:tile.getX(a),x:hit.x,y:hit.y,z:hit.z,green:tint.getY(a)>1.5*Math.max(tint.getX(a),tint.getZ(a))}
    }
    return found
  };
  for(const [z,y,what] of [[.07,.998,'top of the tank'],[-.30,.786,'low seat'],[-.60,.951,'high rear seat'],[-.78,.963,'tip of the tail']])near(seen([.002,2,z],[0,-1,0]).y,y,.012,what);
  const beak=seen([.002,.80,3],[0,0,-1]);
  assert(beak.id===paint&&beak.green&&beak.z>.84,'a painted beak stands between the lamps');
  for(const s of [1,-1]){
    for(const [x,y] of [[.07,.765],[.14,.785]])assert.equal(seen([s*x,y,3],[0,0,-1]).id,lamp,'two slanting lamps');
    const side=(z,y,mesh)=>seen([s*2,y,z],[-s,0,0],mesh);
    for(const [z,y,what] of [[.45,.62,'side fairing'],[.30,.28,'point at the belly'],[0,.90,'tank'],[-.60,.86,'tail'],[.68,.50,'mudguard leg']])assert(side(z,y).id===paint&&side(z,y).green,'green '+what);
    for(const [z,y,what] of [[.12,.75,'upper panel'],[.10,.22,'belly pan'],[-.12,.45,'engine']])assert(!side(z,y).green,'dark '+what);
    // The paint runs on from the nose to the arch over the vent.
    for(const [z,y] of [[.544,.746],[.5665,.757],[.589,.767]])near(2*side(z,y).x*s,(side(z+.003,y+.006).x+side(z-.003,y-.006).x)*s,.0016,'no groove in the side paint');
    for(const [z,y] of [[.200,.610],[.190,.600],[.180,.590]])assert(side(z,y).id!==shellPaint,'nothing gray in the vent');
    // The opening in the mudguard: a point in front, 18 mm high behind.
    for(const [z,y] of [[.706,.577],[.690,.573],[.680,.585],[.660,.585],[.660,.572],[.652,.579]])assert.equal(side(z,y).id,plastic,'a dark opening in the mudguard at '+z);
    for(const [z,y,what] of [[-.20,.650,'above the side cover'],[-.25,.660,'above the side cover'],[.18,.38,'past the engine'],[.20,.34,'past the engine'],[.02,.56,'past the engine']])assert(side(z,y)?.x*s>0,'no hole '+what);
    assert(side(.165,.840,far),'no sky under the tank from afar');
    // Where the parts meet: one closed line under the tank, a whole reflector beside the fork.
    for(const z of [.10,.075,.045,.015,-.020,-.040,-.070])assert.equal(side(z,(z>.06?.7878+(z-.06)*.3517:z>-.05?.7668+z*.352:.7492+(z+.05)*.3475)-.0012).id,plastic,'an open line under the tank at '+z);
    for(let k=0;k<16;k++)assert.equal(side(.688+.0245*Math.cos(k*Math.PI/8),.438+.0245*Math.sin(k*Math.PI/8)).id,shellPaint,'the fork covers the reflector');
    // The two dark panels behind the shoulder touch, near and far.
    for(const mesh of [close,machine(1)])for(let k=1;k<20;k++)for(const [[a,b],[c,d]] of [[[.200,.797],[.330,.760]],[[.330,.760],[.362,.7403]]])for(const up of [-.0004,.0004,.0011]){
      const t=k/20,met=side(a+(c-a)*t,b+(d-b)*t+up,mesh);
      assert(met?.id===shellPaint&&met.x*s>.18,`a gap between the dark panels at ${a+(c-a)*t}`)
    }
    // Reflectors: a red face with a black rim, on both sides and at the back.
    const back=(x,y)=>seen([s*x,y,-3],[0,0,1]);
    for(const [face,rim] of [[side(-.957,.674),[[-.987,.674],[-.927,.674],[-.957,.693],[-.957,.655]].map(p=>side(...p))],[back(.01,.7305),[[.029,.7305],[.01,.743],[.01,.718]].map(p=>back(...p))]])
      assert(face.id===brake&&rim.every(q=>q.id===plastic),'a red reflector in a black cup');
    // The lower end of the mirror's foot stays inside the panel.
    const m=new Shape();mirrors(m,2);
    const foot=new V(s*.165,.957,.630),up=new V(0,.81,.58).normalize(),deep=p=>p.clone().sub(foot).dot(up);
    const rim=m.tile.map((_,i)=>new V(...m.pos.slice(3*i,3*i+3))).filter(p=>{const r=p.clone().sub(foot).addScaledVector(up,-deep(p)).length();return deep(p)<-.03&&r>.0102&&r<.0135});
    assert(rim.length>7,'the mirror stands on a round foot');
    for(const [x,y,z] of [[2,.9,.6],[1.6,1,1.8],[.6,1,2.4],[1.8,.6,1.2],[1.2,1.5,1.2]])for(const p of rim){
      const from=new V(s*x,y,z),met=seen(from.toArray(),p.clone().sub(from).normalize().toArray());
      assert(new V(met.x,met.y,met.z).distanceTo(from)<p.distanceTo(from)-.0005,'the end of a mirror foot shows from '+[x,y,z])
    }
  }
}

// ---- The front brakes: bright rings on an open black carrier, a slotted ring in the middle
{
  const {index:ix,attributes:{position:p,tile,tint,joint}}=machine(2),{y,z}=sport.wheels.front,corner=[new V(),new V(),new V()],hit=new V();
  for(const s of [1,-1]){
    // What turns with the wheel within 12 mm of the disc and stands in the way of a look through it.
    const close=[];
    for(let i=0;i<ix.count;i+=3){const v=[0,1,2].map(k=>ix.getX(i+k));if(v.every(a=>joint.getX(a)===joints.front&&Math.abs(s*p.getX(a)-.069)<.012&&Math.hypot(p.getY(a)-y,p.getZ(a)-z)<.152))close.push(v)}
    const met=(r,a)=>{
      const ray=new T.Ray(new V(s,y+r*Math.sin(a),z+r*Math.cos(a)),new V(-s,0,0));let far=9,found=null;
      for(const v of close){corner.forEach((c,k)=>c.fromBufferAttribute(p,v[k]));if(ray.intersectTriangle(...corner,false,hit)&&hit.distanceTo(ray.origin)<far){far=hit.distanceTo(ray.origin);found={id:tile.getX(v[0]),light:tint.getY(v[0])}}}
      return found
    };
    const round=r=>Array.from({length:180},(_,i)=>met(r,(i+.5)*Math.PI/90)),share=(r,f)=>round(r).filter(f).length/180;
    assert(round(.125).every(h=>h?.id===disc&&h.light>.7),'a bright ring to brake on');
    assert(round(.088).every(h=>h&&(h.light<.2||h.id===steel)),'a black ring holds the buttons');
    for(const [r,what] of [[.104,'between the disc and its carrier'],[.066,'between the arms of the carrier']]){const open=share(r,h=>!h);assert(open>.4&&open<.9,`${open} open ${what}`)}
    assert(round(.045).every(h=>h&&h.light<.2)&&share(.045,h=>h.id===disc)>.4,'the ring of the speed sensor')
  }
}

// ---- Its dash: big numbers, revs in thousands along the top, the limit as a sign
{
  const calm=await drawn(sport,{mph:24,gear:3,limit:25,time:'9:41'}),fast=await drawn(sport,{mph:31,gear:4,limit:25,time:'9:41'}),idle=await drawn(sport,{mph:0,gear:0,limit:0,time:'9:41'});
  for(const t of ['24','mph','3','LIMIT','25','9:41','10','12'])assert(calm.words.includes(t),'the dash does not show '+t);
  assert.equal(fast.lines.length,calm.lines.length);assert(!calm.lines.includes('#f0a63a')&&fast.lines.includes('#f0a63a'),'amber when over the limit');
  assert(idle.words.includes('N')&&!idle.words.includes('LIMIT'));
  assert(display.w>.06&&2*display.w<size.body/4)
}
// ---- Its gears: third at 25 mph, fifth at 45, as with a real one in town
{
  const e=new Engine(sport),mph=.44704,ups=[];let v=0,last=0;
  const step=(to,rate,ride)=>{for(let t=0;t<12;t+=1/60){
    v+=Math.max(-rate/60,Math.min(rate/60,to-v));e.update({speed:v,...ride()},1/60);
    assert(e.rpm>1100);if(e.gear!==last)ups.push(last=e.gear)
  }};
  step(25*mph,3,()=>({throttle:v<25*mph-.2?1:.56}));
  assert.deepEqual(ups,[1,2,3]);near(e.rpm,25*mph*sport.perMeter[3],20,'revs in third');
  step(45*mph,6.5,()=>({throttle:1}));assert.deepEqual(ups,[1,2,3,4,5])
}
console.log('The lime sport motorcycle: outline, dash and gears')
