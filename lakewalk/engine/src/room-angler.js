import * as T from 'three';
import {Batch} from './mesh.js';
import {guides,tip,crankRadius,reelY} from './fishing-gear.js';
import {clamp} from './geo.js';

// Mirrored into the visitor's frame. Local +Z points along the blank,
// +X is the winding hand. Use the same guides and spool as the first
// person rod, with fewer facets and no separate draw for the reel.
const V=T.Vector3;
const black=0x222425,ash=0x474c4d,gold=0xdda95d,silver=0xc3c7ca;
function tackle(){
  const m=new Batch();
  function tube(y,a,b,r,s,color,caps=false){
    m.tube([0,y,a],[0,y,b],r,s,color,9,0,1,caps)
  }
  tube(0,-.318,-.293,.017,.019,black,true);
  tube(0,-.293,-.287,.019,.019,gold);
  tube(0,-.287,-.096,.019,.0155,0xc69357);
  tube(0,-.096,.084,.017,.017,ash,true);
  tube(0,.084,.146,.017,.012,0xddba88);
  tube(0,.146,.151,.012,.012,gold,true);
  const y=reelY;
  m.tube([0,0,.014],[0,y,-.015],.008,.014,ash,7);
  m.oval(0,y,.003,.031,.035,.053,black,9,6);
  tube(y,.018,.061,.022,.037,ash,true);
  tube(y,.061,.072,.037,.036,gold,true);
  tube(y,.072,.12,.031,.031,0x9aab88);
  tube(y,.12,.127,.036,.035,gold,true);
  tube(y,.127,.139,.022,.017,black,true);
  m.ring(0,y,.097,.041,.0026,silver,14,5,'xy',0,Math.PI);
  for(const j of [-1,1])m.tube([j*.021,y,.027],[j*.041,y,.097],.006,.004,black,6);
  m.tube([-.035,y,.006],[.065,y,.006],.01,.008,silver,7,0,1,true);
  // Keep the crank contiguous within the same dynamic position buffer.
  const crank=m.tile.length,r=crankRadius;
  m.tube([.062,y,.006],[.087,y+r,.006],.0058,.0049,silver,7);
  m.tube([.086,y+r,.006],[.112,y+r,.006],.007,.009,gold,7);
  m.tube([.11,y+r,.006],[.194,y+r,.006],.016,.018,black,8,0,1,true);
  const blank=m.tile.length;
  let z=.146;
  const radius=d=>.0087-.0058*d/tip;
  for(const [d,h,r] of guides){
    const mid=(z+d)*.5;
    tube(0,z,mid,radius(z),radius(mid),0x213938);
    tube(0,mid,d,radius(mid),radius(d),0x243e41);
    const rr=radius(d)+.0015;
    tube(0,d-.027,d-.01,rr,rr,0x813726);
    tube(0,d-.01,d-.005,rr,rr,gold);
    m.ring(0,-h,d,r+.001,.0019,silver,9,4);
    for(const j of [-1,1])m.tube([0,0,d-.024],[j*r,-h,d],.0017,.0014,ash,4);
    z=d
  }
  return {geometry:m.geometry(),crank,blank}
}
function flex(v,x,y,z,bend){
  const t=Math.max(0,(z-.149)/(tip-.149));
  return v.set(x,y-bend*t*t,z-.396*bend*bend*t*t*t)
}

export class Angler{
  constructor(game){
    const {geometry,crank,blank}=tackle();
    this.rod=new T.Mesh(geometry,game.light.solid);
    this.rod.name='Spinning rod';
    this.crank=crank;this.blank=blank;
    this.rest=geometry.attributes.position.array.slice();
    this.position=geometry.attributes.position.setUsage(T.DynamicDrawUsage);
    this.turn=0;this.tension=-1;
    this.axis=new T.Euler(0,0,0,'YXZ');
    this.hold=new V();this.knob=new V();this.tip=new V();
    const g=new T.BufferGeometry();
    this.points=new T.BufferAttribute(new Float32Array((22+guides.length)*3),3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.points);
    this.line=new T.Line(g,new T.LineBasicMaterial({color:0xe3e4ce,transparent:true,opacity:.58,depthWrite:false}));
    this.line.frustumCulled=false;
    game.scene.add(this.rod,this.line)
  }
  visible(v){this.rod.visible=this.line.visible=v}
  update(actor,s,dt,hand){
    const f=s.fishing,water=s.mode==='kayak';
    const pitch=f.pitch*Math.PI/180;
    const grip=this.hold.set(-.14,(water?.619:1.137)+.178*Math.max(0,Math.sin(pitch)),water?.345:.343);
    const q=this.rod.quaternion.setFromEuler(this.axis.set(-pitch,-.042,0));
    const v=new V();
    hand(actor,-1,v.set(-.026,.004,-.059).applyQuaternion(q).add(grip),.24);
    const last=this.turn;
    if(!s.paused)this.turn+=Math.min(dt,.075)*8.63*clamp((f.tension-.14)*4.5);
    const c=Math.cos(this.turn),a=Math.sin(this.turn);
    const knob=this.knob.set(.148,reelY+crankRadius*c,.006+crankRadius*a);
    knob.applyQuaternion(q).add(grip);
    hand(actor,1,v.copy(knob).add(new V(.033,.018,-.058)),-.42);
    actor.mesh.updateMatrix();
    this.rod.position.copy(grip).applyMatrix4(actor.mesh.matrix);
    q.premultiply(actor.mesh.quaternion);
    const bend=.014+.392*f.tension*f.tension;
    const {rest,position}=this;
    if(last!==this.turn){
      for(let i=this.crank;i<this.blank;i++){
        const y=rest[3*i+1]-reelY,z=rest[3*i+2]-.006;
        position.setXYZ(i,rest[3*i],reelY+c*y-a*z,.006+a*y+c*z)
      }
    }
    if(this.tension!==f.tension){
      for(let i=this.blank;i<position.count;i++){
        flex(v,rest[3*i],rest[3*i+1],rest[3*i+2],bend);
        position.setXYZ(i,v.x,v.y,v.z)
      }
    }
    if(last!==this.turn||this.tension!==f.tension)position.needsUpdate=true;
    this.tension=f.tension;
    const {points,tip}=this;
    let i=0;
    const thread=(height,z)=>{
      flex(tip,0,-height,z,bend).applyQuaternion(q).add(this.rod.position);
      points.setXYZ(i++,tip.x,tip.y,tip.z)
    };
    thread(-reelY-.024,.125);
    for(const [d,h] of guides)thread(h,d);
    const end=new V(s.x+f.dx,f.dy,s.z+f.dz);
    const droop=Math.min(.94,tip.distanceTo(end)*.038)*(1-f.tension);
    const start=i-1;
    for(;i<points.count;i++){
      const t=(i-start)/(points.count-1-start);
      v.lerpVectors(tip,end,t);
      points.setXYZ(i,v.x,v.y-droop*4*t*(1-t),v.z)
    }
    points.needsUpdate=true;
    this.visible(true)
  }
  dispose(){
    this.rod.removeFromParent();this.line.removeFromParent();
    this.rod.geometry.dispose();this.line.geometry.dispose();this.line.material.dispose()
  }
}
