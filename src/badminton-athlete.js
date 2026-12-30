// Badminton movement for the campus visitor models: split steps, lunges, jumps
// and twelve strokes, solved so the strings meet the shuttle.
import * as T from 'three';
import {clamp,mix} from './badminton-flight.js';
import {GRIP,racket} from './badminton-gear.js';
import {cloth,figure,jointsOf} from './badminton-figure.js';
import {KEYS,NUMS,LOW,OVER,S,L,V,ease,pose,sample,strokes} from './badminton-strokes.js';

const basis=(o,x,y,z)=>new T.Matrix4().makeBasis(x,y,z).setPosition(o);
// A bone from o to its end, with +Z turned to the front.
function limb(o,to,front,out=new T.Matrix4()){
  const y=to.clone().sub(o).normalize(),z=front.clone().addScaledVector(y,-front.dot(y));
  if(z.lengthSq()<1e-6)z.set(0,0,1).addScaledVector(y,-y.z);z.normalize();
  return out.makeBasis(V().crossVectors(y,z),y,z).setPosition(o)
}
// Two bones reach for a target and straighten when it is too far. The pole
// says which way the elbow or knee points. memo keeps the last plane and turns
// it a little each frame, so a straight limb never flips over.
function bend(a,target,l1,l2,pole,memo,k=1,cap=9,dir=9){
  const d=target.clone().sub(a),len=clamp(d.length(),(l1+l2)*.42,l1+l2-.002);d.normalize();
  // Limit how fast the whole limb swings too. Slow motion shows every jump.
  if(memo.d&&dir<1){
    const w=Math.acos(clamp(memo.d.dot(d),-1,1));
    if(w>1e-4){const u=Math.min(1,dir*3.2/w);if(u<1)d.copy(memo.d.clone().lerp(d,u).normalize())}
  }
  memo.d=d.clone();
  const c=(l1*l1-l2*l2+len*len)/(2*len),h=Math.sqrt(Math.max(0,l1*l1-c*c));
  const side=pole.clone().addScaledVector(d,-pole.dot(d)),sure=clamp(side.length()/pole.length()*3-.25);
  if(side.lengthSq()<1e-6)side.set(.01,0,1).addScaledVector(d,-d.z);side.normalize();
  if(memo.side){
    const q=memo.side.clone().addScaledVector(d,-memo.side.dot(d));
    if(q.lengthSq()>1e-4){
      q.normalize();
      side.copy(q.applyAxisAngle(d,clamp(Math.atan2(V().crossVectors(q,side).dot(d),q.dot(side))*k*sure,
        -cap,cap)))
    }
  }
  memo.side=side.clone();
  const mid=a.clone().addScaledVector(d,c).addScaledVector(side,h),end=a.clone().addScaledVector(d,len);
  return {mid,end,side,n:V().crossVectors(d,side)}
}
// A bone hinged about an axis.
function bone(o,to,axis){
  const y=to.clone().sub(o).normalize(),x=axis.clone().addScaledVector(y,-axis.dot(y)).normalize();
  return new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y)).setPosition(o)
}
const euler=new T.Euler();
const wrap=a=>{a%=Math.PI*2;return a>Math.PI?a-Math.PI*2:a<-Math.PI?a+Math.PI*2:a};
const turn=(pitch,yaw,roll)=>new T.Quaternion().setFromEuler(euler.set(pitch,yaw,roll,'YXZ'));
// Procedural footwork and arms over the match. Reads the simulation only.
export class Athlete{
  constructor(asset,geometry,{racketed=true,frame,accent}={}){
    this.asset=asset;const J=this.joints=jointsOf(asset);
    this.root=new T.Group();
    this.mesh=new T.SkinnedMesh(geometry,[cloth(asset,false),cloth(asset,true)]);
    this.mesh.castShadow=true;this.mesh.frustumCulled=false;
    this.bones=Array.from({length:15},()=>{
      const b=new T.Bone();b.matrixAutoUpdate=false;this.mesh.add(b);
      return b
    });
    const fwd=V(0,0,1),up=V(0,1,0),X=V(1,0,0),bind=[];
    this.waist=J.Pelvis.clone().lerp(J.Spine,.55);
    bind[0]=basis(J.Pelvis,X,up,fwd);bind[1]=basis(this.waist,X,up,fwd);bind[2]=basis(J.Head,X,up,fwd);
    this.sides=['R ','L '].map((s,i)=>{
      const g=n=>J[s+n],j=3+5*i,hip=g('Thigh'),knee=g('Calf'),foot=g('Foot'),sh=g('UpperArm'),
        el=g('Forearm'),wr=g('Hand');
      bind[j]=limb(hip,knee,fwd);bind[j+1]=limb(knee,foot,fwd);
      const toe=g('Toe0').clone().sub(foot).setY(0).normalize();
      bind[j+2]=basis(foot,V().crossVectors(up,toe),up,toe);
      bind[j+3]=limb(sh,el,fwd);bind[j+4]=limb(el,wr,fwd);
      const f=g('Finger2').clone().sub(wr).normalize(),t=g('Finger1').clone().sub(g('Finger4'));
      t.addScaledVector(f,-t.dot(f)).normalize();
      const p=i?V().crossVectors(f,t):V().crossVectors(t,f);
      bind[13+i]=basis(wr,p,f,t).clone();
      return {hip:hip.clone().sub(J.Pelvis),shoulder:sh.clone().sub(this.waist),thigh:hip.distanceTo(knee),
        calf:knee.distanceTo(foot),
        upper:sh.distanceTo(el),fore:el.distanceTo(wr),ankle:foot.y,handed:i?-1:1}
    });
    this.head=J.Head.clone().sub(this.waist);this.eye=J.REye.y-J.Head.y;
    this.mesh.bind(new T.Skeleton(this.bones,bind.map(m=>m.clone().invert())),new T.Matrix4());
    this.root.add(this.mesh);
    if(racketed){this.racket=racket(frame,accent);this.racket.matrixAutoUpdate=false;this.root.add(this.racket)}
    this.feet=[0,1].map(()=>({x:0,z:0,y:0,fx:0,fz:0,tx:0,tz:0,t:1,dur:.2,yaw:0,from:0,to:0,toe:0}));
    this.memo=Array.from({length:4},()=>({}));this.acc={x:0,z:0,vx:0,vz:0};
    this.now=pose({});this.look=V(0,1.6,5);this.air=0;this.hipY=.86;this.lean=V();
    this.ready=false;this.sway=Math.random()*9
  }
  // World to local.
  local(x,y,z){
    const c=Math.cos(this.face),s=Math.sin(this.face),dx=x-this.x,dz=z-this.z;
    return V(dx*c-dz*s,y,dx*s+dz*c)
  }
  place(x,z,face){
    this.x=x;this.z=z;this.face=face;this.root.position.set(x,0,z);this.root.rotation.set(0,face,0);
    if(!this.ready){
      this.ready=true;
      for(const [i,f] of this.feet.entries()){
        const h=this.home(i,0,0,0);
        Object.assign(f,{x:h.x,z:h.z,y:0,tx:h.x,tz:h.z,t:1,yaw:face,to:face,from:face})
      }
      this.air=0;this.land=9;this.hy=undefined;this.clip=null;
      Object.assign(this.acc,{x:0,z:0,vx:0,vz:0})
    }
  }
  // Right and forward of the player to world.
  out(right,fwd,yaw=0,x=this.x,z=this.z){
    const a=this.face+yaw,c=Math.cos(a),n=Math.sin(a);
    return {x:x-right*c+fwd*n,z:z+right*n+fwd*c}
  }
  home(i,wide,fore,yaw){return this.out((i?-1:1)*wide,(i?-.05:.07)*fore,yaw)}
  // s: {vx,vz,swing,time,load,ball,split,mood}
  // load is the stroke being prepared: C where it should meet the shuttle, due
  // when, and stand where the player will be by then.
  update(dt,s){
    const t=s.time,A=this.acc,sw=s.swing&&t-s.swing.tc<.5?s.swing:null,ld=sw?null:s.load,
      speed=Math.hypot(s.vx,s.vz),run=clamp((speed-.7)/2.6);
    // Lean into a start and sit back into a stop.
    if(dt>0){
      const k=1-Math.exp(-dt*11);A.x+=((s.vx-A.vx)/dt-A.x)*k;
      A.z+=((s.vz-A.vz)/dt-A.z)*k;A.vx=s.vx;A.vz=s.vz
    }
    const cs=Math.cos(this.face),sn=Math.sin(this.face),fwd=(x,z)=>x*sn+z*cs,right=(x,z)=>-(x*cs-z*sn);
    const vf=fwd(s.vx,s.vz),vr=right(s.vx,s.vz),af=fwd(A.x,A.z),ar=right(A.x,A.z);
    // Waiting or running.
    const stride=clamp((fwd(this.feet[0].x-this.feet[1].x,this.feet[0].z-this.feet[1].z))*1.6,-1,1)*run,
      base=pose({});
    base.yaw=clamp(-vr*.12*(vf<-.6?1.5:.7),-.6,.6)*run;base.hip=mix(.81,.86,run);base.pitch=.24-.06*run;
    base.q=L(.18,mix(1.2,1.12,run),.56-.12*stride);base.left=L(-.3,mix(1.08,1.12,run),.36+.3*stride);
    base.twist=-.1-.16*stride;
    if(speed<.5){
      const w=Math.sin((t+this.sway)*6.1);base.hip+=.012*w;base.q.y+=.014*w;
      base.roll=.018*Math.sin((t+this.sway)*3.05)
    }
    // A swing, or getting ready for one.
    let P=base,rel=9,act=null;
    // Measure contact from where the player will stand at that moment. The
    // backswing and swing then share one target.
    const ahead2=(C,lead,st,w)=>{
      const px=this.x+s.vx*lead*.8,pz=this.z+s.vz*lead*.8,bx=st?mix(st.x,px,w):px,bz=st?mix(st.z,pz,w):pz;
      return this.local(C.x-bx+this.x,C.y,C.z-bz+this.z)
    };
    if(sw){act=sw;rel=t-sw.tc;
      // After contact the follow-through ignores where the player runs.
      if(rel<=0||this.done!==sw){this.kept=ahead2(sw.C,clamp(-rel,0,.2));if(rel>0)this.done=sw}act.c=this.kept}
    else if(ld){
      act=ld;rel=Math.min(-.115,t-ld.due);
      act.c=ahead2(ld.C,clamp(-rel,0,.2),ld.stand,ease((rel+.36)/.2))
    }
    if(act){
      // Pick forehand or backhand in the backswing and keep it.
      if(this.back===undefined||!sw&&rel<-.3)this.back=act.c.x>.02;
      const f=strokes(act.type,act.c,act.power??.6,clamp(-act.c.x*.2,-.2,.2),this.back),
        serve=['short','flick','long'].includes(act.type);
      f[f.length-1][1]=base;P=sample(serve?f:[[Math.min(f[0][0]-.24,-.6),base],...f],rel);this.type=act.type
    }else{this.type=null;this.back=undefined}
    if(s.mood){const u=ease(s.mood.t/.35),d=ease((s.mood.t-1.1)/.5),k=u*(1-d),w=s.mood.win,
      M=w?pose({q:L(.3,1.05,.3),d:L(.1,-.5,.8),left:L(-.3,s.mood.big?S+.52:S+.12,.34),pitch:-.06,hip:.9,
      yaw:.1,twist:.2}):pose({q:L(.26,.86,.2),d:L(-.05,-.75,.6),left:L(-.24,.88,.12),pitch:.3,hip:.88});
      if(!act||rel>.3){
        P={...P};
        for(const n of KEYS)P[n]=P[n].clone().lerp(M[n],k);
        for(const n of NUMS)P[n]=mix(P[n],M[n],k);
        if(!w)this.sulk=k
      }}
    P={...P};
    const loose=act&&rel>-.2&&rel<.2?.35:1;P.pitch+=clamp(af*.019,-.17,.2)*loose;
    P.roll+=clamp(ar*.017,-.17,.17)*loose;
    // Follow with a spring between strokes, and exactly during the swing.
    const direct=sw&&rel>-.135&&rel<.3,W=this.vel||(this.vel={});
    if(dt>0){
      // Spread the remaining gap over the swing. The racket arrives on time
      // without a jump in the hand.
      if(direct&&this.clip!==sw){
        this.clip=sw;this.from=Math.min(rel,-.03);this.gap={};
        for(const n of KEYS)this.gap[n]=this.now[n].clone().sub(P[n]);
        for(const n of NUMS)this.gap[n]=this.now[n]-P[n]
      }
      const owe=direct?1-ease((rel-this.from)/((this.from<-.08?-.04:-.012)-this.from)):0;
      const om=2/(act?.062:.1),x=om*dt,ex=1/(1+x+.48*x*x+.235*x*x*x);
      const step=(cur,to,n)=>{
        const v=W[n]||0;
        if(direct){W[n]=clamp((to-cur)/dt,-12,12);return to}
        const c=cur-to,q=(v+om*c)*dt;W[n]=(v-om*q)*ex;
        return to+(c+q)*ex
      };
      for(const n of KEYS){
        const a=this.now[n].clone();
        for(const x of 'xyz')a[x]=step(a[x],P[n][x]+(owe?this.gap[n][x]*owe:0),n+x);
        this.now[n]=a
      }
      for(const n of NUMS)this.now[n]=step(this.now[n],P[n]+(owe?this.gap[n]*owe:0),n)
    }
    if(direct&&rel>-.03&&rel<.02)for(const n of ['q','d','p'])this.now[n].copy(P[n]);
    const N=this.now,over=act&&OVER.has(act.type),low=act&&(LOW.has(act.type)||act.type==='block'&&
      act.c.y<1.05);
    // Jump under gravity with contact at the peak, after a dip.
    const need=over?clamp((sw?sw.C.y:ld.C.y)-2.36,0,.62):0,T=Math.sqrt(2*need/9.81);
    let want=need>.03?need-.5*9.81*rel*rel:0;
    const hop=t-(s.split??-9);
    if(hop>0&&hop<.24&&!sw)want=Math.max(want,.05*Math.sin(Math.PI*hop/.24));
    const was=this.air;this.air=clamp(Math.max(0,want),this.air-3.1*dt,this.air+4.4*dt);const air=this.air;
    if(was>.12&&air<=.12)this.land=0;this.land=(this.land??9)+dt;
    let dip=0;
    if(need>.1&&rel<-T)dip=.13*ease((rel+T+.26)/.2)*(1-ease((rel+T+.05)/.05));
    if(this.land<.3)dip=Math.max(dip,.13*Math.sin(Math.PI*this.land/.3));
    N.dip=(N.dip||0)+(dip-(N.dip||0))*(1-Math.exp(-dt*24));
    // Feet stay planted until the body has moved far enough.
    const flying=air>.075,hold=mix(.3,.17,run),ahead=speed*hold*.5,swingT=mix(.2,.19,run),
      vx=speed?s.vx/speed:0,vz=speed?s.vz/speed:0;
    const wide=mix(.25,.11+.13*Math.abs(vr)/(speed||1),run),yaw=N.yaw;
    for(const [i,f] of this.feet.entries()){
      const o=this.feet[1-i];
      let h=this.home(i,wide,1,yaw),go=false,dur=swingT,fy=this.face+yaw*(i?.55:.9)+(i?.16:-.2)*(1-run),
        lift=.045+.085*run,near=.12,stab=false;
      const free=speed>1.2?o.t>=1||o.t>.52:o.t>=1;
      if(low&&rel>-Math.max(.17,.3-speed*.026)&&rel<.2){
        // Lunge: the racket foot lands under the shuttle before contact.
        const px=ld?.stand?ld.stand.x:this.x,pz=ld?.stand?ld.stand.z:this.z,C=sw?sw.C:ld.C,dx=C.x-px,
          dz=C.z-pz,d=Math.hypot(dx,dz)||1,reach=clamp(d-.22,.34,.92);
        if(i===0){
          h={x:px+dx/d*reach,z:pz+dz/d*reach};fy=Math.atan2(dx,dz);
          const away=Math.atan2(Math.sin(fy-this.face),Math.cos(fy-this.face));
          fy=this.face+clamp(away,-1.1,.9);dur=clamp(-.03-rel,.12,.24);lift=.09;
          near=.07;stab=true
        }
        else{
          const q=this.out(-.13,-.3);h={x:q.x-dx/d*.1,z:q.z-dz/d*.1};near=.42;
          const ex=f.x-this.x,ez=f.z-this.z,el=Math.hypot(ex,ez);
          if(f.t>=1&&el>.62){
            f.x=this.x+ex/el*.62;f.z=this.z+ez/el*.62;
            f.toe+=(.55-f.toe)*(1-Math.exp(-dt*20))
          }
        }
      }else if(over&&rel>-.55&&rel<.3&&speed<2.6){
        // Overhead: stand side-on, then drive the right foot through.
        const step=rel>-.015;
        if(i===0){
          h=step?this.out(.12,.34,0):this.out(.17,-.3,0);fy=this.face+(step?-.1:-1.15);
          dur=step?.2:.18;near=.09;lift=step?.11:.06
        }
        else{h=this.out(-.13,step?-.08:.15,0);fy=this.face-(step?.05:.35);near=.13}
      }
      if(flying){
        // In the air the legs scissor at contact.
        const x=ease((rel+.07)/.22),q=i===0?this.out(.14,mix(-.36,.24,x)):this.out(-.13,mix(.06,-.3,x)),
          g=1-Math.exp(-dt*15);
        f.x+=(q.x-f.x)*g;f.z+=(q.z-f.z)*g;
        const ty=air*(i===0?1+.25*(1-x):1+.3*x)+(i===0?.16*(1-x):.14*x)*clamp(air*5);
        f.y+=(ty-f.y)*(1-Math.exp(-dt*30));f.yaw+=wrap(fy-f.yaw)*g;f.toe+=(.7-f.toe)*g;
        f.t=1;f.up=true;continue
      }
      if(f.up){
        f.up=false;
        if(f.y>.015){
          Object.assign(f,{fx:f.x,fz:f.z,fy:f.y,tx:f.x,tz:f.z,t:0,dur:clamp(f.y/2.6,.05,.13),from:f.yaw,
            to:f.yaw,drop:true})
        }else f.y=0
      }
      const dx=f.x-h.x,dz=f.z-h.z,err=Math.hypot(dx,dz),behind=-(dx*vx+dz*vz);
      if(f.t>=1){
        const limit=speed>1&&!low?Math.max(.1,ahead):near;
        // Never drag a foot the body has left behind.
        go=(speed>1&&!low?behind>limit||err>limit+.22:err>limit)&&free||err>.62&&(i===0||!low);
        if(go)Object.assign(f,{fx:f.x,fz:f.z,fy:0,t:0,dur,from:f.yaw,to:fy,lift,drop:false})
        else if(Math.abs(wrap(fy-f.yaw))>.5)f.yaw+=wrap(fy-f.yaw)*(1-Math.exp(-dt*7))
      }
      if(f.t<1){
        f.t=Math.min(1,f.t+dt/f.dur);let e=ease(f.t);const left=(1-f.t)*f.dur;
        if(!f.drop){
          const lead=stab?0:ahead+speed*left,x=h.x+vx*lead,z=h.z+vz*lead;
          // The target moved. Step again from here instead of jumping.
          if(f.t>.12&&Math.hypot(x-f.tx,z-f.tz)>.22)Object.assign(f,{fx:f.x,fz:f.z,fy:f.y,t:0,dur:stab?dur:
            Math.max(.13,left),from:f.yaw,lift:f.lift*.6});
          f.tx=x;f.tz=z;f.to=fy;e=ease(f.t)
        }
        f.x=mix(f.fx,f.tx,e);f.z=mix(f.fz,f.tz,e);
        {
          const ex=f.x-this.x,ez=f.z-this.z,el=Math.hypot(ex,ez),R=stab?.84:.72;
          if(el>R){f.x=this.x+ex/el*R;f.z=this.z+ez/el*R;if(!f.drop&&f.t>.6){f.tx=f.x;f.tz=f.z}}
        }
        f.y=mix(f.fy||0,0,e)+(f.drop?0:f.lift*Math.sin(Math.PI*f.t));f.yaw=f.from+wrap(f.to-f.from)*e;
        f.toe=f.drop?f.toe*(1-e):(.75*(1-f.t)-.22*f.t)*Math.sin(Math.PI*Math.min(1,f.t*1.15+.05))*(.4+.6*run);
        if(f.t===1){f.y=0;f.toe=0;this.step?.(speed,i)}
      }else{f.y=0;f.toe*=Math.exp(-dt*20)}
    }
    this.solve(N,dt,s,sw,rel,direct,{low:low&&rel>-.3&&rel<.24?1:0,run,air,dip:N.dip})
  }
  solve(N,dt,s,sw,rel,direct,{low=0,run=0,air=this.air,dip=0}={}){
    const [R,LF]=this.sides,feet=this.feet.map(f=>this.local(f.x,f.y,f.z));
    // Keep the hips between the feet.
    this.sink=(this.sink||0)+(low-(this.sink||0))*(1-Math.exp(-dt*12));
    const w=mix(.26*(1-.6*run),.5,this.sink),
      bob=run*.03*Math.cos(Math.PI*2*(this.feet[0].t<1?this.feet[0].t:this.feet[1].t<1?this.feet[1].t:.5));
    let hip=V((feet[0].x+feet[1].x)*w,N.hip+air-dip-bob,(feet[0].z+feet[1].z)*w);const floor=hip.y-.16;
    const qp=turn(N.pitch*.35,N.yaw,N.roll*.4);
    // Put the strings on the shuttle. The body makes up what the arm lacks.
    const D=N.d.clone().normalize(),p=N.p.clone().addScaledVector(D,-N.p.dot(D)).normalize();
    // Limit how fast the wrist rolls, except around contact.
    if(this.palm&&dt>0&&!(direct&&rel>-.05&&rel<.03)){
      const q=this.palm.clone().addScaledVector(D,-this.palm.dot(D));
      if(q.lengthSq()>1e-4){
        q.normalize();
        const g=Math.atan2(V().crossVectors(q,p).dot(D),q.dot(p));
        p.copy(q.applyAxisAngle(D,clamp(g,-dt*20,dt*20)))
      }
    }
    this.palm=p.clone();
    const a=.62,e=V().crossVectors(p,D),f=D.clone().multiplyScalar(Math.sin(a)).addScaledVector(e,
      Math.cos(a)),th=D.clone().multiplyScalar(Math.cos(a)).addScaledVector(e,-Math.sin(a));
    const wrist=N.q.clone().addScaledVector(D,-GRIP).addScaledVector(f,-.068).addScaledVector(p,-.03);
    let waist,qt,shoulder,extra=V(),moved=0;const blend=ease((rel+.14)/.12)*(1-ease((rel-.05)/.15));
    for(let i=0;i<4;i++){
      hip.y=Math.max(Math.min(floor,hip.y),
        Math.min(hip.y,...feet.map((q,j)=>{const m=this.sides[j],h=m.hip.clone().applyQuaternion(qp),
        dx=q.x-hip.x-h.x,dz=q.z-hip.z-h.z,l=(m.thigh+m.calf)*.985;
        return q.y+m.ankle+.07+Math.sqrt(Math.max(.09,l*l-Math.min(l*l*.9,dx*dx+dz*dz)))-h.y})));
      qt=turn(N.pitch+extra.x,N.yaw+N.twist,N.roll+extra.z);
      waist=hip.clone().add(this.waist.clone().sub(this.joints.Pelvis).applyQuaternion(qp));
      shoulder=waist.clone().add(R.shoulder.clone().applyQuaternion(qt));
      const gap=wrist.clone().sub(shoulder),over=gap.length()-(R.upper+R.fore)*.985;
      if(over<=0||!sw||rel<-.14||rel>.2)break;
      gap.normalize();const push=Math.min(over*.55,.46-moved)*blend;moved+=push;
      hip.x+=gap.x*push;hip.z+=gap.z*push;hip.y+=clamp(gap.y,-1,.35)*over*.5*blend;hip.y=clamp(hip.y,.5,1.7);
      extra.x=clamp(extra.x+gap.z*over*.6*blend,-.5,.6);extra.z=clamp(extra.z-gap.x*over*.6*blend,-.5,.5)
    }
    // Sink into a low shot at 5 m/s at most.
    if(this.hy!==undefined&&dt>0){
      const d=clamp(hip.y-this.hy,-5*dt,5*dt)-(hip.y-this.hy);hip.y+=d;waist.y+=d;
      shoulder.y+=d
    }
    this.hy=hip.y;
    const B=this.bones,set=(i,m)=>{B[i].matrix.copy(m);B[i].matrixWorldNeedsUpdate=true};
    const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1),frame=(o,q)=>new T.Matrix4().compose(o,q,V(1,1,1));
    set(0,frame(hip,qp));set(1,frame(waist,qt));
    // Eyes on the shuttle.
    const neck=waist.clone().add(this.head.clone().applyQuaternion(qt));
    if(s.ball){
      const b=this.local(s.ball.x,s.ball.y,s.ball.z).sub(neck);b.y-=this.eye;
      this.look.lerp(b,1-Math.exp(-dt*12))
    }
    const sulk=s.mood&&!s.mood.win?this.sulk||0:0,ly=this.turnHead(dt)*(1-sulk),
      lp=mix(clamp(-Math.atan2(this.look.y,Math.hypot(this.look.x,this.look.z)),-.85,.5),.55,sulk);
    set(2,frame(neck,turn(lp*.8,mix(ly,N.yaw+N.twist,.2),N.roll*.3)));
    // Legs
    const lk=1-Math.exp(-dt*24);
    for(let i=0;i<2;i++){
      const m=this.sides[i],j=3+5*i,h=hip.clone().add(m.hip.clone().applyQuaternion(qp)),q=feet[i],
        st=this.feet[i];
      const goal=q.clone();goal.y+=m.ankle;
      // Lift the heel as the leg runs out of length.
      const span=goal.distanceTo(h)/(m.thigh+m.calf),raise=clamp((span-.93)*5,0,.5)*(air>.05?0:1);
      st.heel=(st.heel||0)+(raise-(st.heel||0))*lk;
      const tip=clamp(st.toe+st.heel,-.3,1.1);goal.y+=.12*Math.max(0,Math.sin(tip));
      const fy=st.yaw-this.face,kn=V(Math.sin(fy*.7+N.yaw*.3)+(i?.12:-.12),.12,Math.cos(fy*.7+N.yaw*.3)),
        k=bend(h,goal,m.thigh,m.calf,kn,this.memo[i],lk,dt*11);
      set(j,bone(h,k.mid,k.n));set(j+1,bone(k.mid,k.end,k.n));
      const toe=V(Math.sin(fy)*Math.cos(tip),-Math.sin(tip),Math.cos(fy)*Math.cos(tip)),
        sx=V(Math.cos(fy),0,-Math.sin(fy));
      set(j+2,basis(k.end,sx,V().crossVectors(toe,sx),toe))
    }
    // Racket arm
    const snap=direct&&rel<.07,near=direct&&rel>-.03&&rel<.03,ak=1-Math.exp(-dt*(snap?55:26)),
      arm=bend(shoulder,wrist,R.upper,R.fore,N.e,this.memo[2],ak,dt*(near?70:snap?26:15),
      near?9:dt*(snap?13:direct?7:4.6)),na=arm.n.clone().negate();
    set(6,bone(shoulder,arm.mid,na));
    // The forearm takes half the twist of the wrist.
    set(7,this.forearm(arm.mid,arm.end,na,th,this.memo[2],ak,dt*(snap?80:16)));
    if(this.racket){
      const hand=basis(arm.end,p,f,th);set(13,hand);
      const g=arm.end.clone().addScaledVector(f,.068).addScaledVector(p,.03);
      this.racket.matrix.makeBasis(V().crossVectors(D,p),D,p).setPosition(g);
      this.racket.matrixWorldNeedsUpdate=true
    }else set(13,basis(arm.end,p,f,th));
    // Free arm
    const ls=waist.clone().add(LF.shoulder.clone().applyQuaternion(qt)),la=bend(ls,N.left,LF.upper,LF.fore,
      V(.8,-.6,-.35).applyQuaternion(qt),this.memo[3],1-Math.exp(-dt*22),dt*12,dt*5),
      nl=la.n.clone().negate();
    const fa=bone(la.mid,la.end,nl);set(11,bone(ls,la.mid,nl));set(12,fa);set(14,fa.clone().setPosition(la.end))
  }
  // A shuttle passing overhead reverses direction at once. A head cannot.
  turnHead(dt){
    const a=Math.atan2(this.look.x,this.look.z),old=this.ly||0,far=Math.abs(a)>1.9||Math.hypot(this.look.x,
      this.look.z)<.35;
    const to=far&&Math.sign(a)!==Math.sign(old||a)?old:clamp(a,-1.25,1.25);
    return this.ly=old+clamp(to-old,-dt*8,dt*8)
  }
  forearm(a,b,axis,thumb,memo,k,cap){
    const m=bone(a,b,axis),x=V(),y=V(),z=V();m.extractBasis(x,y,z);
    let g=Math.atan2(V().crossVectors(z,thumb).dot(y),z.dot(thumb));const old=memo.twist??g;
    while(g-old>Math.PI)g-=2*Math.PI;
    while(g-old<-Math.PI)g+=2*Math.PI;
    if(Math.abs(g)>4.4)g-=Math.sign(g)*2*Math.PI;
    memo.twist=old+clamp((g-old)*k,-cap,cap);
    const v=clamp(memo.twist,-2.6,2.6)*.5;x.applyAxisAngle(y,v);z.applyAxisAngle(y,v);
    return m.makeBasis(x,y,z).setPosition(a)
  }
  // Someone watching from the side, who claps for a good rally.
  stand(dt,ball,t,clap=0){
    const b=Math.sin(t*1.3+this.sway),c=this.now;
    this.warm=(this.warm||0)+(clap-(this.warm||0))*(1-Math.exp(-dt*6));
    const w=this.warm,beat=.085*Math.abs(Math.sin(t*13+this.sway)),hand=(side,open)=>
      L(side*mix(.29,.035+open,w),mix(.88+.004*b,1.24,w),mix(.06,.34,w));
    const d=L(mix(.06,-.55,w),mix(-.9,.55,w),mix(.42,.62,w)).normalize(),h=hand(1,beat);
    Object.assign(c,pose({q:h.clone().addScaledVector(d,GRIP),d,p:L(-1,0,mix(.1,-.1,w)),e:L(.8,-.5,-.6),
      left:hand(-1,beat),pitch:.03,hip:.945+.003*b,twist:.05*Math.sin(t*.4+this.sway),yaw:0,
      roll:.02*Math.sin(t*.5+this.sway)}));
    for(let i=0;i<2;i++){
      const f=this.feet[i],q=this.out(i?-.15:.15,i?.02:.06);f.y=0;f.t=1;f.x=q.x;f.z=q.z;
      f.yaw=this.face+(i?.2:-.2)
    }
    this.air=0;this.solve(c,dt,{ball},null,9,false)
  }
  // Someone jogging on the track.
  jog(dt,x,z,face,speed){
    this.place(x,z,face);this.phase=(this.phase||this.sway)+dt*speed*2.55;const c=this.phase,N=this.now;
    Object.assign(N,pose({q:L(.24,1.12+.06*Math.sin(c),.3+.22*Math.sin(c)),d:L(-.2,.5,.8),p:L(-1,0,0),
      e:L(.5,-.6,-.8),left:L(-.24,1.12-.06*Math.sin(c),.18-.22*Math.sin(c)),pitch:.12,
      hip:.9+.025*Math.cos(2*c),twist:.14*Math.sin(c)}));
    for(let i=0;i<2;i++){
      const a=c+(i?Math.PI:0),f=this.feet[i],l=.36*Math.cos(a),y=Math.max(0,Math.sin(a))*.24,
        s=Math.sin(face),k=Math.cos(face),lx=i?.09:-.09;
      f.x=x+lx*k-l*s;f.z=z-lx*s-l*k;f.y=y;f.t=1;f.yaw=face;
      f.toe=.75*Math.max(0,Math.sin(a+.5))
    }
    this.air=.02*Math.abs(Math.sin(c));this.solve(N,dt,{ball:null},null,9,false)
  }
  dispose(){
    this.mesh.skeleton.dispose();
    for(const m of this.mesh.material)m.dispose();
    this.racket?.traverse(o=>{
      o.geometry?.dispose();o.material?.dispose()
    });
    this.root.removeFromParent()
  }
}
// One geometry per visitor, shared by everyone who wears it.
export class Roster{
  constructor(visitors){this.visitors=visitors;this.shapes=new Map();this.cast=[]}
  add(id,options){
    const asset=this.visitors.get(id);
    if(!asset)throw Error('Missing visitor '+id);
    if(!this.shapes.has(id))this.shapes.set(id,figure(asset));
    const athlete=new Athlete(asset,this.shapes.get(id),options);
    this.cast.push(athlete);
    return athlete
  }
  dispose(){
    for(const athlete of this.cast)athlete.dispose();
    for(const shape of this.shapes.values())shape.dispose()
  }
}
