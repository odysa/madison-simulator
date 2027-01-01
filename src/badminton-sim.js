// The match: serving, footwork, swings, calls and points. The near player
// stands at z>0. Runs without a screen, at a fixed 240 steps a second.
import {Score} from './badminton-score.js';
import {COURT,CORK,LINE,FLOOR,STEP,RAD,SERVES,clamp,mix,gauss,netTop,advance,classify,fiddly,plan}
  from './badminton-flight.js';
import {HUMAN,SWING,HOLD,EARLY,SWEET,TOP,LEAP,strain,canHit} from './badminton-reach.js';
import {LEVELS,anticipate,decide,think} from './badminton-opponent.js';

const serves=new Set(Object.values(SERVES));
// Seconds of holding turned into power. A quick tap stays soft.
export const charge=held=>clamp((held-.08)/HOLD);
const recovery={net:2.65,short:3.05,drop:3.3,block:3.2,smash:3.5,drive:3.6,kill:3,push:3.7};

export class Match{
  // mode: cpu, pair, practice or watch. Players run by themselves with auto.
  constructor({target=15,level='medium',mode='cpu',auto=true,seed=1,server=0,feed='high'}={}){
    Object.assign(this,{mode,level,feed});
    this.seed=seed>>>0;
    this.random=()=>{
      let t=this.seed=this.seed+0x6D2B79F5|0;
      t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);
      return ((t^t>>>14)>>>0)/4294967296
    };
    this.players=[0,1].map(i=>({
      i,side:i?-1:1,cpu:mode==='watch'||mode!=='pair'&&i===1,skill:LEVELS[level],auto,
      x:0,z:0,vx:0,vz:0,input:{x:0,z:0},
      load:null,hit:null,swing:null,plan:null,lock:0,split:-9,
      habit:0,depth:0,lane:0,streak:0,repeat:0,used:{high:0,soft:0,hard:0}
    }));
    this.b={x:0,y:1,z:0,vx:0,vy:0,vz:0,age:0};
    this.score=new Score(target,server);
    this.time=this.rest=this.ticks=0;
    this.serveUp()
  }
  // The same players start again from love all.
  restart(){
    this.score=new Score(this.score.target,this.score.server);this.serveUp()
  }
  emit(type,data={}){this.onEvent?.(type,data)}
  // Each player's right-hand court, so the two always stand diagonally.
  spot(p){
    const x=p.side*(this.score.right?1:-1);
    return p.i===this.score.server?{x:x*.55,z:p.side*2.5}:{x:x*1.05,z:p.side*3.9}
  }
  serveUp(){
    this.b.down=this.b.netted=false;
    for(const p of this.players)Object.assign(p,this.spot(p),
      {vx:0,vz:0,load:null,hit:null,plan:null,swing:null,lock:0});
    this.phase='serve';this.clock=0;this.wait=1+this.random()*.6;
    this.served=this.last=null;this.turn=this.score.server;
    this.strokes=0;this.dead=false;this.path=[];
    this.hold();this.emit('serve')
  }
  // Law 9.1.6 keeps the whole shuttle under 1.15 m at the serve.
  hold(){
    const p=this.players[this.score.server];
    Object.assign(this.b,{x:p.x+p.side*.1,y:1.02,z:p.z-p.side*.44,vx:0,vy:0,vz:0,age:0})
  }

  // Hold to draw the racket back, let go to swing. aim gives x across and d
  // in depth, each -1 to 1. Without one, aimOf(i) answers at contact.
  down(i,kind){
    const p=this.players[i];
    if(this.phase==='serve'){
      if(i===this.score.server&&!this.served&&this.clock>.3)p.load={kind,at:this.time}
    }else if(this.phase==='rally'&&p.lock<=0&&!p.hit)p.load={kind,at:this.time}
  }
  up(i,kind,aim=null){
    const p=this.players[i],{load}=p;
    if(!load||kind&&load.kind!==kind)return;
    p.load=null;
    const power=charge(this.time-load.at);
    if(this.phase!=='serve')return this.release(p,load.kind,power,aim);
    const tc=this.time+SWING+.05;
    this.served={kind:load.kind,aim,tc};
    p.swing={t0:this.time,tc,type:SERVES[load.kind],C:{...this.b},power}
  }
  tap(i,kind,aim=null){this.down(i,kind);this.up(i,kind,aim)}
  release(p,kind,power,aim,forced=false,leap=this.leaping(p,kind,power)){
    if(this.phase!=='rally'||p.lock>0)return;
    const tc=this.time+SWING,c=this.at(tc)||this.b;
    p.hit={kind,power,aim,forced,at:this.time,tc,leap};
    p.swing={t0:this.time,tc,type:classify(kind,c.y,Math.abs(c.z)),C:{x:c.x,y:c.y,z:c.z},power,leap};
    // Settle the moment of contact now. The swing then runs once, straight
    // through, even when the button came up early.
    this.waitFor(p,p.hit,leap?LEAP:TOP)
  }
  leaping(p,kind,power){
    return kind==='hard'&&power>.3&&!!p.plan?.leap&&this.time+SWING<p.plan.leap.t+.12
  }
  // The predicted shuttle at time t.
  at(t){
    const a=this.path;
    if(!a.length)return null;
    const i=clamp(Math.ceil((t-a[0].t)/(3*STEP)),1,a.length-1),q=a[i-1],w=a[i];
    if(!w)return q;
    const f=clamp((t-q.t)/Math.max(1e-6,w.t-q.t));
    return {t,x:mix(q.x,w.x,f),y:mix(q.y,w.y,f),z:mix(q.z,w.z,f)}
  }
  serve(kind,aim){
    const p=this.players[this.score.server],box=Math.sign(-p.x)||1;
    const t=clamp(.5+.5*clamp(aim.x,-1,1)*box);
    // The server soon runs off, so keep the diagonal box for the call.
    this.box=box;this.phase='rally';this.served=null;
    this.strike(p,SERVES[kind],{box:box*mix(.4,2.1,t),d:aim.d||0},
      p.cpu?clamp(p.skill.quality+.08):.95,{service:true})
  }
  // How awkward this shuttle is to play softly.
  fuss(kind,c){
    if(serves.has(kind))return 0;
    const d=Math.abs(c.z);
    return fiddly(classify(kind,c.y,d),c.y,this.shot?.type==='net'&&d<1.6)
  }
  strike(p,kind,aim,quality,{service=false,power=.5,sweet=false,float=0}={}){
    const b=this.b,s=plan(kind,b,p.side,aim,clamp(quality),this.random,{
      power,float,tricky:this.fuss(kind,b)*(sweet?.45:1),
      weak:(p.cpu&&this.level==='easy'?.84:1)*(sweet?1.05:1)
    });
    Object.assign(b,{vx:s.vx,vy:s.vy,vz:s.vz,age:0});
    this.service=service;
    this.last=p.i;this.turn=1-p.i;this.strokes++;this.struck=this.time;
    p.lock=.2+strain(p,b,.6);p.hit=p.load=p.plan=null;
    p.habit=mix(p.habit,Math.sign(b.vx)*(Math.abs(b.vx)>1?1:0),.2);
    this.forecast();
    const {land}=this;
    if(!service)this.remember(p,kind,land);
    this.shot={by:p.i,type:s.type,speed:s.speed,elev:s.elev/RAD,quality,power,sweet,
      contact:{x:b.x,y:b.y,z:b.z},time:land.t,apex:land.apex,x:land.x,z:land.z};
    const r=this.players[this.turn];
    r.plan=r.hit=null;r.split=this.time+.02;
    r.think=this.time+(r.cpu?
      r.skill.react*(.85+.3*this.random())*(r.sees&&kind==='hard'?.5:1):HUMAN.react);
    r.sees=false;
    this.emit('hit',this.shot)
  }
  // Only shots already played. The computer may learn from these.
  remember(p,kind,land){
    const lane=Math.abs(land.x)<.85?0:Math.sign(land.x),deep=Math.abs(land.z);
    p.streak=p.lane===lane?p.streak+1:1;p.lane=lane;
    p.repeat=p.lastKind===kind?p.repeat+1:1;p.lastKind=kind;
    p.depth=mix(p.depth,deep<2.8?-1:deep>4.9?1:0,.22);
    for(const k in p.used)p.used[k]=mix(p.used[k],+(k===kind),.22)
  }
  // A stroke settles the whole flight. The computer, automatic footwork,
  // animation and landing ring all read this one forecast.
  forecast(){
    const b={...this.b},path=[];
    let t=0,apex=b.y,hit=null;
    for(let i=0;i<2400;i++){
      const n=this.fly(b);
      t+=STEP;
      if(n&&n!=='floor')hit=n;
      if(b.y>apex)apex=b.y;
      if(i%3===0||n==='floor')path.push({t:this.time+t,x:b.x,y:b.y,z:b.z});
      if(n==='floor')break
    }
    this.path=path;this.land={x:b.x,z:b.z,t,apex,hit,at:this.time+t}
  }
  // One step. Net and floor calls use where the path crosses each plane. A
  // smash covers 20 cm in a step, too far to judge by where the step ends.
  fly(b){
    const {x,y,z}=b;
    advance(b);
    if(!b.netted&&z!==0&&Math.sign(z)!==Math.sign(b.z)){
      const f=z/(z-b.z),cx=x+(b.x-x)*f,cy=y+(b.y-y)*f,top=netTop(cx);
      if(Math.abs(cx)>COURT.double+.02)return 'post';
      if(cy<top-.008){
        b.netted=true;b.x=cx;b.y=cy;b.z=-Math.sign(b.vz)*.04;
        b.vz*=-.05;b.vx*=.1;b.vy=Math.min(0,b.vy*.15);
        return 'net'
      }
      if(cy<top+.026){
        b.vz*=.42;b.vx*=.6;b.vy=Math.abs(b.vy)*.15+.75;
        return 'tape'
      }
    }
    if(b.y>FLOOR)return null;
    const f=clamp((y-FLOOR)/Math.max(1e-9,y-b.y));
    b.x=x+(b.x-x)*f;b.z=z+(b.z-z)*f;b.y=FLOOR;
    return 'floor'
  }
  isIn(x,z,box){
    const deep=Math.abs(z);
    if(Math.abs(x)>COURT.single+CORK||deep>COURT.back+CORK)return false;
    // Both service courts own the center line.
    return !box||deep>=COURT.short-CORK&&x*box>=-LINE/2-CORK
  }

  // Seconds to run this far from the current speed. Turning round costs time.
  sprint(p,dx,dz,max,accel){
    const d=Math.hypot(dx,dz);
    if(d<.01)return 0;
    const v=(p.vx*dx+p.vz*dz)/d,go=Math.max(0,v),turn=v<0?-v/accel*1.5:0;
    const ramp=(max-go)/accel,covered=(go+max)/2*ramp;
    return turn+(d<covered?(-go+Math.sqrt(go**2+2*accel*d))/accel:ramp+(d-covered)/max)
  }
  // Where to stand and when to hit, high first and then early. leap is a
  // point on the same arc that a jump can reach sooner.
  intercept(p,path,now,{speed,accel,lunge=1},delay=0){
    let best=null;
    for(const s of path){
      if(s.z*p.side<.12||s.y>TOP-.08||s.y<.22)continue;
      const x=s.x-p.side*.25,z=s.z+p.side*(s.y>1.7?.3:.55);
      const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
      // Get right under a high shuttle. Lunge or stretch for the others.
      const slack=s.y>1.7?.2:(s.y>.9?1.1:1.2)*lunge,k=Math.max(0,1-slack/(d||1));
      const spare=s.t-now-delay-this.sprint(p,dx*k,dz*k,speed,accel);
      const value=(spare>0?4:spare*9)+1.5*Math.min(s.y,2.4)-1.1*(s.t-now);
      if(!best||value>best.value)
        best={x,z:Math.max(.35,z*p.side)*p.side,y:s.y,t:s.t,spare,value,sx:s.x,sz:s.z}
    }
    if(best?.y>2.1)for(const s of path){
      if(s.t<best.t&&s.y<LEAP-.05&&s.y>TOP&&Math.hypot(s.x-best.sx,s.z-best.sz)<.7&&s.z*p.side>.5){
        best.leap={t:s.t,y:s.y,x:s.x,z:s.z};break
      }
    }
    return best
  }
  // When this player should make contact, sooner while loading a jump smash.
  due(p){
    const t=p.plan,l=p.load;
    if(!t)return null;
    const go=t.leap&&(p.hit?p.hit.leap:l?.kind==='hard'&&(p.cpu?p.jumping:this.time-l.at>.08));
    return go&&this.time<t.leap.t+.05?t.leap.t:t.t
  }
  push(p,vx,vz,accel,h){
    const slow=p.lock>0?.35:1,ax=vx*slow-p.vx,az=vz*slow-p.vz;
    const brake=p.vx*ax+p.vz*az<0?1.5:1,k=Math.min(1,accel*brake*h/(Math.hypot(ax,az)||1));
    p.vx+=ax*k;p.vz+=az*k;
    p.x=clamp(p.x+p.vx*h,-3.8,3.8);
    p.z=p.side*clamp((p.z+p.vz*h)*p.side,.4,7.8)
  }
  steer(p,tx,tz,max,accel,h){
    const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz),v=Math.min(max,Math.sqrt(1.7*accel*d));
    this.push(p,d>.02?dx/d*v:0,d>.02?dz/d*v:0,accel,h)
  }
  // Recover toward the shuttle, forward after a net shot and back after a lift.
  base(p){
    if(!this.shot||!this.land)return {x:0,z:p.side*3.75};
    const spot={x:.17*this.land.x,z:recovery[this.shot.type]||4.05};
    if(p.cpu)anticipate(this,p,spot);
    spot.z*=p.side;
    return spot
  }
  move(p,h){
    p.lock=Math.max(0,p.lock-h);
    if(this.phase==='serve'||this.phase==='over')return this.push(p,0,0,12,h);
    if(this.phase==='point'){
      if(this.clock<.75||this.score.winner!==null)return this.push(p,0,0,7,h);
      const {x,z}=this.spot(p);
      return this.steer(p,x,z,3.1,8,h)
    }
    const mine=this.turn===p.i&&!this.dead,k=p.cpu?p.skill:HUMAN;
    if(mine&&!p.plan&&this.time>=p.think){
      p.plan=this.intercept(p,this.path,this.time,k);
      if(p.cpu&&p.plan)decide(this,p)
    }
    if(!p.cpu&&!p.auto){
      const {x,z}=p.input,n=Math.hypot(x,z),full=Math.max(1,n),slow=p.load?.8:1;
      if(n>.12&&!p.hit)return this.push(p,x/full*k.speed*slow,z/full*k.speed*slow,k.accel,h);
      // Let go near the right spot and the last step is free.
      const t=mine&&p.plan;
      if(t&&Math.hypot(t.x-p.x,t.z-p.z)<.9)return this.steer(p,t.x,t.z,2.4,k.accel,h);
      return this.push(p,0,0,k.accel,h)
    }
    // Slow down for the split step until the shot is readable.
    if(mine&&!p.plan)return this.push(p,p.vx*.6,p.vz*.6,k.accel*.6,h);
    const t=mine&&!p.plan.skip?p.plan:this.base(p);
    this.steer(p,t.x,t.z,mine?k.speed:k.speed*.82,k.accel,h)
  }
  // An early swing waits for the first moment the racket can meet the
  // shuttle. Rehearse the footwork along the forecast to find it.
  waitFor(p,hit,top){
    if(!this.path.length)return false;
    const q={...p},k=p.cpu?p.skill:HUMAN,a=p.plan,end=Math.min(hit.at+SWING+EARLY,this.land.at);
    for(let t=this.time+STEP;t<=end;t+=STEP){
      q.lock=Math.max(0,q.lock-STEP);
      if(a&&(p.cpu||p.auto))this.steer(q,a.x,a.z,k.speed,k.accel,STEP);
      else if(a&&Math.hypot(a.x-q.x,a.z-q.z)<.9)this.steer(q,a.x,a.z,2.4,k.accel,STEP);
      else this.push(q,0,0,k.accel,STEP);
      if(t<hit.tc-1e-9)continue;
      const b=this.at(t);
      if(!b||!canHit(q,b,top))continue;
      hit.tc=p.swing.tc=t;p.swing.C={x:b.x,y:b.y,z:b.z};
      p.swing.type=classify(hit.kind,b.y,Math.abs(b.z));
      return true
    }
    return false
  }
  contact(p){
    const {hit}=p;
    if(!hit||this.time<hit.tc)return;
    const top=hit.leap?LEAP:TOP;
    if(!canHit(p,this.b,top)){
      if(this.waitFor(p,hit,top))return;
      p.hit=null;p.lock=.3;this.emit('miss',{x:p.x,by:p.i});return
    }
    const pace=clamp((Math.hypot(this.b.vx,this.b.vy,this.b.vz)-11)*.012,0,.22);
    let quality,sweet=false,float=0;
    this.word='';
    if(p.cpu){
      // Long rallies wear the computer down, or clears would never end.
      const tired=this.mode==='practice'?0:clamp((this.strokes-p.skill.stamina)*.011,0,.42);
      const late=clamp(-(p.plan?.spare??0)*1.6,0,.35);
      quality=clamp(p.skill.quality+gauss(this.random)*p.skill.spread-late-strain(p,this.b,.6)-tired-
        pace*(1.35-p.skill.quality),.15,1)
    }else{
      const t=p.plan,best=t?hit.leap&&t.leap?t.leap.t:t.t:this.time;
      const error=hit.at+SWING-best,off=Math.abs(error);
      const s=strain(p,this.b,.9),tired=clamp((this.strokes-24)*.006,0,.2);
      sweet=off<=SWEET&&s<.1;
      quality=clamp((sweet?1:.96)-clamp((off-SWEET)*(error<0?1.5:1.1),0,.42)-s-
        clamp(Math.hypot(p.vx,p.vz)/4.7)*.06-pace*.35-tired,.25,1);
      if(hit.forced){
        // Holding on too long leaves no time to use the wrist.
        const cost=this.mode==='cpu'?{easy:.16,medium:.34,hard:.4}[this.level]:.15;
        sweet=false;quality=Math.max(.2,quality-cost);
        hit.power*=1-cost*1.6;p.swing.power=hit.power;
        if(hit.kind==='soft')float=cost*.75
      }
      this.word=hit.forced?'late':sweet?'clean':s>.14?'stretch':off<.12?'':error<0?'early':'late'
    }
    const aim=hit.aim||this.aimOf?.(p.i)||{x:0,d:0};
    this.strike(p,hit.kind,aim,quality,{power:hit.power,sweet,float})
  }

  step(seconds){
    this.rest+=Math.min(.25,Math.max(0,seconds||0));
    while(this.rest>=STEP-1e-10){this.rest-=STEP;this.tick()}
  }
  tick(){
    const {b}=this;
    this.time+=STEP;this.clock+=STEP;this.ticks++;
    for(const p of this.players)this.move(p,STEP);
    if(this.phase==='serve')return this.serving();
    if(this.phase==='point'&&this.clock>1.7&&!this.pause&&this.settled())return this.next();
    if(this.phase==='over'||b.down)return;
    const n=this.fly(b);
    if(n==='tape'){
      this.forecast();this.emit('tape',{x:b.x});this.players[this.turn].plan=null
    }else if(n==='net'||n==='post'){
      this.dead=n;
      if(n==='net')this.emit('net',{x:b.x,speed:Math.hypot(b.vx,b.vz)})
    }else if(n==='floor')return this.ground();
    if(this.phase!=='rally'||this.dead)return;
    const p=this.players[this.turn],{load}=p;
    if(p.cpu)think(this,p);
    else if(load&&p.plan&&this.time>this.due(p)-SWING+.07){
      // Still holding: swing while the shuttle is in reach, but late.
      p.load=null;this.release(p,load.kind,charge(this.time-load.at),null,true)
    }
    this.contact(p)
  }
  serving(){
    this.hold();
    const p=this.players[this.score.server];
    if(p.cpu&&!this.served&&this.clock>this.wait){
      const r=this.random(),kind=this.mode==='practice'?this.feed:r<.55?'soft':r<.88?'high':'hard';
      p.load={kind,at:this.time};
      this.up(p.i,kind,{x:this.random()*2-1,d:this.random()-.5})
    }
    const {served}=this;
    if(served&&this.time>=served.tc)this.serve(served.kind,served.aim||this.aimOf?.(p.i)||{x:0,d:0})
  }
  // Both players walk to their next spots before the serve.
  settled(){
    return this.clock>3.6||this.score.winner!==null||this.players.every(p=>{
      const s=this.spot(p);
      return Math.hypot(s.x-p.x,s.z-p.z)<.05
    })
  }
  next(){
    if(this.score.winner===null)this.serveUp();
    else this.phase='over'
  }
  ground(){
    const {b}=this;
    b.down=true;
    this.emit('floor',{x:b.x,z:b.z,speed:Math.hypot(b.vx,b.vy,b.vz)});
    if(this.phase!=='rally')return;
    const own=b.z*this.players[this.last].side>0;
    const good=!this.dead&&!own&&this.isIn(b.x,b.z,this.service?this.box:0);
    const winner=good?this.last:1-this.last;
    this.end(winner,this.dead==='post'?'wide':this.dead||own?'net':good?this.strokes===1?'ace':'floor':
      this.service?'service':'out')
  }
  end(winner,why){
    this.phase='point';this.clock=0;
    for(const p of this.players)p.load=p.hit=null;
    let ends=false;
    if(this.mode==='practice')this.score.server=1;
    else ends=this.score.add(winner);
    this.result={winner,why,ends,strokes:this.strokes,x:this.b.x,z:this.b.z,shot:this.shot};
    this.emit('point',this.result)
  }
}
