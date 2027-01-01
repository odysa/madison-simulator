// A sign at each of the 152 real stops: the blue plate with the routes that
// stop there, or the dark panel of a Rapid station with its name. All of
// them are one mesh with one sheet of lettering, drawn here.
import * as T from 'three';
import {common,material} from './light.js';
import {Batch} from './mesh.js';
import {roomForSign} from './street.js';
import {HALF} from './bus-chassis.js';

export const ROUTES='A B C D E F J O R 28 38 65 80 81 82 84'.split(' ');
const rapid={A:'#cd2230',B:'#5fa81e',F:'#1573b9'},blue='#0c4c94',night='#1d2226';
const W=1024,H=768,steel=0x9da3a4;
const rank=r=>ROUTES.indexOf(r);
/** The routes of a stop in the order of the plate. */
export const routesAt=stop=>[...stop.routes].sort((a,b)=>rank(a)-rank(b));
export const isRapid=stop=>stop.calls.some(({line,n})=>line.stops[n].kind==='rapid');

// Where each piece of lettering is on the sheet: x, y, width, height.
const names=['East Campus','Orchard','Shorewood','State Street','University Bay'];
const spot={blank:[0,240,128,120],head:[128,240,448,120],back:[576,240,256,120],
  stop:[0,364,170,88],blue:[540,380,40,40],stopDark:[874,640,140,62]};
ROUTES.forEach((r,i)=>spot[r]=[i%8*128,(i>>3)*120,128,120]);
names.forEach((s,i)=>spot[s]=[i%3*340,512+(i/3|0)*128,340,128]);
Object.keys(rapid).forEach((r,i)=>spot['Rapid '+r]=[684+62*i,640,62,62]);
for(let i=0;i<10;i++){spot[i]=[180+34*i,364,34,88];spot['dark '+i]=[680+34*i,704,34,64]}
function sheet(){
  if(typeof document==='undefined')return null;
  const image=document.createElement('canvas');image.width=W;image.height=H;
  const c=image.getContext('2d');
  const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const write=(s,key,size,y=.53,x=.5,width=.86)=>{
    const [X,Y,w,h]=spot[key];c.fillStyle='#fff';
    c.font=`bold ${size}px "Arial Narrow",Arial,sans-serif`;
    c.fillText(s,X+w*x,Y+h*y,w*width)
  };
  c.textAlign='center';c.textBaseline='middle';
  fill(blue,0,0,W,500);fill(night,0,500,W,H-500);
  c.strokeStyle='#e9eef2';c.lineWidth=3;
  for(const r of [...ROUTES,'blank']){const [x,y,w,h]=spot[r];c.strokeRect(x,y,w,h)}
  for(const r of ROUTES)write(r,r,r.length>1?80:92);
  // On the back the post runs between the two words.
  write('BUS','back',46,.53,.22,.36);write('STOP','back',46,.53,.78,.38);
  write('STOP','stop',58,.5);
  for(let i=0;i<10;i++){write(i,i,58,.5);write(i,'dark '+i,50,.5)}
  write('STOP','stopDark',46);
  for(const s of names){
    const lines=s.toUpperCase().split(' ');
    lines.forEach((t,i)=>write(t,s,56,lines.length>1?.27+.48*i:.5))
  }
  for(const r in rapid){fill(rapid[r],...spot['Rapid '+r]);write(r,'Rapid '+r,48)}
  // The front of a bus.
  const [x,y,w]=spot.head,X=x+w/2;
  fill('#fff',X-43,y+16,86,80);fill('#fff',X-34,y+94,16,14);fill('#fff',X+18,y+94,16,14);
  fill(blue,X-34,y+34,68,30);fill(blue,X-24,y+22,48,6);
  fill(blue,X-34,y+76,12,9);fill(blue,X+22,y+76,12,9);
  const map=new T.CanvasTexture(image);map.anisotropy=8;return map
}

/** Where the sign of a stop stands: beside the front bumper of a bus with
 *  open doors, off the road and clear of the mirrors, facing the bus that
 *  comes. On a narrow walk it stands closer to other things. */
function placeSign(w,tiles,stop){
  const {line,n,s}=stop.calls[0],{left}=line.stops[n],side=left?-1:1;
  const wide=isRapid(stop),from=HALF+(wide?1.1:.75);
  const nose=s+line.kind.front+(wide?-1:.3),p={},q={},ahead={};
  const clear=(x,z,s)=>{
    for(let i=-12;i<=6;i+=2){
      line.at(s+i,q);if(Math.hypot(q.x-x,q.z-z)<from-.05)return false
    }
    return w.altitude(x,z)>.35
  };
  const rules=[1.9,.7].map(space=>(x,z)=>roomForSign(w,tiles,x,z,ahead.x,ahead.z,space));
  // Beyond the ground of the visitors, and at last on a walk.
  rules.push((x,z)=>w.collide(x,z)==='boundary'&&!w.roadway(x,z),
    (x,z)=>!w.collide(x,z,.3)&&w.roadway(x,z)?.[0]>3);
  for(const fits of rules)for(const back of [0,.6,1.2,2,3,4,-.8,-1.6,5,6,-2.4,8]){
    line.at(nose-back,p);line.at(nose-back-22,ahead);
    for(let d=from;d<9;d+=.25){
      const x=p.x-p.dz*d*side,z=p.z+p.dx*d*side;
      if(clear(x,z,nose-back)&&fits(x,z))return {x,z,dx:p.dx,dz:p.dz}
    }
  }
  line.at(nose,p);
  return {x:p.x-p.dz*from*side,z:p.z+p.dx*from*side,dx:p.dx,dz:p.dz}
}

// Lays a piece of the sheet on a plate that looks along local z.
function piece(m,key,x,y,w,h,z,back=false){
  const [X,Y,a,b]=spot[key],k=back?-1:1;
  m.quad([x-w/2*k,y,z],[x+w/2*k,y,z],[x+w/2*k,y+h,z],[x-w/2*k,y+h,z],0xffffff,1,
    a/W,b/H,X/W,1-(Y+b)/H,[0,0,k])
}
function plate(m,stop){
  const w=.43,z=.036,cell=w/3;
  m.cyl(0,1.36,0,.03,2.72,steel,7);
  piece(m,'head',0,2.595,w,.115,z);
  const routes=routesAt(stop);
  for(let i=0;i<9;i++)
    piece(m,routes[i]??'blank',(i%3-1)*cell,2.46-(i/3|0)*.135,cell,.135,z);
  // STOP 0010 in the middle of the last row, plain paint on both sides.
  const one=.036,word=.174,edge=(w-word-4*one)/2;
  piece(m,'blue',(edge-w)/2,2.1,edge,.09,z);piece(m,'blue',(w-edge)/2,2.1,edge,.09,z);
  piece(m,'stop',edge+(word-w)/2,2.1,word,.09,z);
  [...stop.id].forEach((n,i)=>piece(m,n,edge+word-w/2+one*(i+.5),2.1,one,.09,z));
  m.quad([w/2,2.1,z-.005],[-w/2,2.1,z-.005],[-w/2,2.71,z-.005],[w/2,2.71,z-.005],steel);
  piece(m,'back',0,2.49,.36,.169,z-.017,true)
}
function panel(m,stop){
  m.box(0,1.1,0,.8,2.2,.1,0x1d2226);m.box(0,.04,0,.9,.1,.2,0x565c5e);
  for(const back of [false,true]){
    const k=back?-1:1,z=.062*k,at=(key,x,y,w,h)=>piece(m,key,x*k,y,w,h,z,back);
    at(stop.name,0,1.75,.8,.301);
    const routes=routesAt(stop).filter(r=>rapid[r]);
    routes.forEach((r,i)=>at('Rapid '+r,(i-(routes.length-1)/2)*.2,1.5,.18,.18));
    at('stopDark',-.16,1.3,.23,.102);
    [...stop.id].forEach((n,i)=>at('dark '+n,-.02+.054*i,1.3,.054,.102))
  }
}
const vertex=common+`
attribute vec3 tint;attribute float tile;
varying vec3 vP,vN,ink;varying vec2 vUv;varying float printed;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vP=p.xyz;vN=normal;ink=tint;vUv=uv;printed=tile;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const fragment=common+`
uniform sampler2D plates;
uniform float propFade;
varying vec3 vP,vN,ink;varying vec2 vUv;varying float printed;
void main(){
  if(propFade>0.){
    float reach=1.-smoothstep(propFade-12.,propFade,distance(cameraPosition.xz,vP.xz));
    if(reach<.998&&hash12(floor(gl_FragCoord.xy))>reach)discard;
  }
  vec3 n=normalize(vN),base=printed>.5?texture2D(plates,vUv).rgb:ink;
  vec3 view=normalize(cameraPosition-vP);
  float sh=visibility(vP,n),shine=pow(max(0.,dot(reflect(-view,n),sun)),30.);
  gl_FragColor=vec4(fogged(litAt(base,n,sh,vP)+.12*shine*sh,vP),1.);
}`;

export function stopSignReach(q){return ([110,176,230][q]??176)-9}
export function stopSignMaterial(light,map=null){
  return material({...light.u,plates:{value:map},propFade:{value:0}},vertex,fragment)
}

/** All signs around the visitor. Made once the bus lines have loaded; only
 *  then the poles of the map go. */
export class StopPoles{
  constructor(scene,world,light,street,net){
    Object.assign(this,{scene,world,street,net});
    this.map=sheet();this.key='';
    this.material=stopSignMaterial(light,this.map);
    street.drop('bus_stop')
  }
  /** Puts up the sign of a stop. The card in bus-board.js looks for it. */
  place(stop){
    const at=stop.sign=placeSign(this.world,this.street.tiles,stop);
    at.y=this.world.altitude(at.x,at.z)
  }
  update({position:{x,z}},q=2){
    if(!this.todo&&this.q===q&&Math.hypot(x-this.x,z-this.z)<9)return;
    this.x=x;this.z=z;this.q=q;
    const range=[110,176,230][q]??176,far=o=>Math.hypot(o.x-x,o.z-z);
    this.material.uniforms.propFade.value=stopSignReach(q);
    const list=this.net.stops.filter(o=>o.calls.length&&far(o)<range);
    // one sign in a frame, the nearest first
    const next=list.filter(o=>!o.sign).sort((a,b)=>far(a)-far(b));
    if(next.length)this.place(next[0]);
    this.todo=next.length>1;
    const ready=list.filter(o=>o.sign),key=ready.map(o=>o.i).join();
    if(key===this.key)return;
    this.key=key;this.mesh?.removeFromParent();this.mesh?.geometry.dispose();
    this.mesh=null;if(!ready.length)return;
    const m=new Batch();
    for(const o of ready){
      const p=o.sign;
      m.at(p.x,p.y,p.z,Math.atan2(p.dx,-p.dz));
      (isRapid(o)?panel:plate)(m,o)
    }
    this.mesh=m.mesh(this.material);this.mesh.name='Bus stop signs';
    this.scene.add(this.mesh)
  }
  dispose(){
    this.mesh?.removeFromParent();this.mesh?.geometry.dispose();
    this.material.dispose();this.map?.dispose()
  }
}
