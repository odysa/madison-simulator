import * as T from 'three';
import {Batch,rgb,shade,unit} from './mesh.js';
import {PI,TAU,clamp,dist,mix} from './geo.js';
import {material} from './light.js';

const ivory=0xfffaf0,charcoal=0x273038,green=0x0d5142;
const sides=[-1,1];

// Birds face local +z. Cross sections are [z, center height, half width,
// half height, flank color, optional dorsal color].
function plumage(m,sections,n){
  for(let i=0;i<sections.length;i++){
    const [z,y,w,h,side,top=side]=sections[i];
    const A=sections[Math.max(0,i-1)],B=sections[Math.min(i+1,sections.length-1)];
    const inv=1/(B[0]-A[0]);
    for(let j=0;j<=n;j++){
      const t=j/n*TAU,s=Math.sin(t),c=Math.cos(t);
      const tint=rgb(side).map((k,l)=>mix(k,rgb(top)[l],clamp(s*2-.26)));
      const slope=-inv*((B[2]-A[2])*c*c+(B[1]-A[1]+(B[3]-A[3])*s)*s*w/h);
      m.v([w*c,y+h*s,z],unit([c,s*w/h,slope]),tint,j/n,i,0);
      if(i&&j){const k=m.tile.length-1;m.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)}
    }
  }
}
function model(m,cut,part){
  const g=m.geometry(),tag=new Float32Array(m.tile.length);
  tag.fill(part,cut);
  g.setAttribute('joint',new T.BufferAttribute(tag,1));return g
}
function mallard(hen,near){
  const m=new Batch(),n=near?14:7;
  const flank=hen?0xb9915a:0xc3c0af,back=hen?0x72502e:0x645b4c;
  const chest=hen?0xb58652:0x783e29,crown=hen?0x775032:0x143e37;
  const cheek=hen?0xc99e69:green,bill=hen?0xd47b31:0xf1bd31;
  plumage(m,[
    [-.302,.114,.001,.001,back],[-.229,.08,.063,.028,ivory,charcoal],
    [-.175,.046,.088,.069,hen?back:charcoal,back],[-.091,.038,.106,.088,flank,back],
    [.019,.038,.105,.094,flank,back],[.102,.052,.092,.092,chest,chest],
    [.181,.059,.065,.068,chest],[.205,.06,.037,.039,chest],[.214,.066,.001,.001,chest]
  ],n);
  for(const s of sides){
    const P=(x,y,z)=>[s*x,y,z];
    // Folded scapular feathers, pale bars and iridescent blue speculum.
    const cover=hen?0x986e40:0x7f796b;
    m.quad(P(.011,.12,-.098),P(.074,.096,-.124),P(.085,.097,.023),P(.014,.136,.055),cover,0,1,1,0,0,[s*.37,.91,0]);
    m.quad(P(.026,.119,-.172),P(.067,.094,-.21),P(.094,.092,-.107),P(.056,.119,-.092),
      0x344392,0,1,1,0,0,[s*.62,.77,-.12]);
    if(near){
      m.tube(P(.067,.094,-.21),P(.094,.092,-.105),.005,.003,ivory,4);
      m.tube(P(.026,.119,-.172),P(.067,.094,-.21),.004,.005,ivory,4);
      m.tube(P(.047,.108,-.167),P(.021,.12,-.023),.008,.015,cover,5);
      for(let i=0;i<4;i++){
        const z=-.092+.031*i;
        m.tube(P(.071,.104,z),P(.038,.126,z-.039),.003,.005,shade(cover,i%2?.87:1.17),4)
      }
      if(hen)for(let i=0;i<5;i++){
        const z=-.076+i*.032;
        m.tube(P(.099,.063,z),P(.089,.085,z-.029),.003,.007,shade(back,1.19),4)
      }
    }
  }
  const neck=m.tile.length;
  m.cyl(0,.123,.136,.051,.044,chest,n,.042,0,false);
  m.cyl(0,.149,.136,.044,.01,hen?0x956a42:ivory,n,.043,0,false);
  m.cyl(0,.172,.136,.042,.038,cheek,n,.044);
  const cut=m.tile.length;
  plumage(m,[
    [.095,.209,.001,.001,cheek],[.12,.205,.043,.043,cheek,crown],
    [.166,.21,.053,.056,cheek,crown],[.197,.209,.049,.052,cheek,crown],
    [.218,.205,.034,.038,cheek,crown],[.231,.196,.001,.001,cheek]
  ],n);
  plumage(m,[
    [.209,.194,.021,.016,bill],[.237,.192,.026,.011,bill],
    [.28,.185,.025,.008,bill],[.295,.185,.008,.004,0x4e4029]
  ],near?8:5);
  if(near)for(const s of sides){
    if(hen){
      m.tube([s*.046,.206,.12],[s*.047,.214,.192],.007,.005,0x58351f,5);
      m.tube([s*.043,.224,.12],[s*.045,.228,.197],.006,.004,0xebcc9a,5)
    }
    m.oval(s*.049,.214,.183,.0047,.008,.007,0x201a13,6,3);
    m.oval(s*.052,.216,.186,.0019,.0023,.0022,0xf8e6ba,4,2);
    m.tube([s*.024,.188,.231],[s*.025,.183,.281],.0016,.001,0x70542e,3)
  }
  const g=model(m,cut,1);
  g.getAttribute('joint').array.fill(.25,neck,cut);
  return g
}
function gull(near){
  const m=new Batch(),grey=0xbcc5cd;
  plumage(m,[
    [-.227,.005,.009,.008,ivory],[-.119,.001,.041,.038,ivory,grey],
    [-.014,0,.06,.062,ivory,grey],[.077,.002,.051,.053,ivory,grey],
    [.137,.012,.034,.038,ivory],[.188,.031,.04,.043,ivory],[.22,.025,.016,.019,ivory]
  ],near?8:5);
  m.tube([0,.024,.209],[0,.018,.263],.013,.006,0xf6bf47,5);
  for(const s of sides){
    m.quad([0,.026,-.092],[s*.046,.017,-.107],[s*.086,.019,-.24],[0,.017,-.257],ivory,0,1,1,0,0,[0,-.85,-.16]);
    if(near){
      m.oval(s*.033,.041,.196,.005,.005,.005,0x322c24,5,3);
      m.tube([s*.018,-.035,-.047],[s*.024,-.027,-.154],.006,.004,0xc28733,4)
    }
  }
  if(near)m.tube([0,.019,.249],[0,.018,.255],.009,.008,charcoal,6);
  const cut=m.tile.length;
  // Shoulder, elbow, carpal joint, outer primaries. The flight feathers
  // narrow towards the swept-back tip and overlap at their roots.
  const ribs=[[.032,.072,-.103],[.144,.094,-.121],[.235,.111,-.089],[.297,.123,-.063],
    [.357,.109,-.067],[.409,.078,-.073],[.461,.034,-.089],[.49,.001,-.109],
    [.54,-.045,-.123],[.583,-.098,-.14],[.626,-.156,-.159]];
  for(const s of sides){
    const edge=(i,t)=>{
      const [x,a,b]=ribs[i];
      return [s*x,.026+.015*Math.sin(t*PI),mix(a,b,t)]
    };
    for(let i=0;i<ribs.length-1;i++){
      const n=[0,.83,.11];
      const outer=i>=7;
      m.quad(edge(i,0),edge(i+1,0),edge(i+1,.81),edge(i,.81),outer?charcoal:grey,0,1,1,0,0,n);
      m.quad(edge(i,.81),edge(i+1,.81),edge(i+1,1),edge(i,1),outer?0x242c35:ivory,0,1,1,0,0,n);
      if(near&&i>1&&i<ribs.length-2){
        m.tri(edge(i,.94),edge(i+1,.94),[s*(ribs[i+1][0]-.018),.025,ribs[i+1][2]-.012],outer?charcoal:ivory)
      }
    }
    m.tri(edge(9,.17),edge(9,.82),[s*.592,.033,-.111],ivory)
  }
  return model(m,cut,2)
}

const vertex=`
attribute float joint,tile;
attribute vec4 motion;
attribute vec3 tint;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile,fade;
mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=position,n=normal;
  if(joint>1.5){
    float side=sign(p.x);
    float span=abs(p.x)-.032;
    float a=motion.x,b=motion.y;
    float wrist=smoothstep(.188,.344,span);
    vec2 elbow=spin(a)*vec2(span,0.);
    vec2 tip=spin(a)*vec2(.265,0.)+spin(b)*vec2(span-.265,0.);
    vec2 arm=mix(elbow,tip,wrist);
    float tilt=mix(a,b,wrist);
    arm+=spin(tilt)*vec2(0.,p.y-.026);
    p.xy=vec2(side*(.032+arm.x),.026+arm.y);
    n.xy=spin(side*tilt)*n.xy;
  }else if(joint>.5){
    vec3 neck=vec3(0.,.137,.138);
    p-=neck;p.yz=spin(motion.y)*p.yz;
    p.xz=spin(motion.x)*p.xz;
    p+=neck+vec3(0.,-.057,.026)*motion.z;
    n.yz=spin(motion.y)*n.yz;n.xz=spin(motion.x)*n.xz;
  }else if(joint>.1){
    float reach=smoothstep(.10,.191,p.y)*motion.z;
    p.yz+=vec2(-.076,.099)*reach;
    n.yz=spin(motion.z)*n.yz;
  }
  mat4 matrix=modelMatrix*instanceMatrix;
  vec4 world=matrix*vec4(p,1.);
  vP=world.xyz;vN=mat3(matrix)*n;
  if(joint>1.5&&dot(vN,cameraPosition-vP)<0.)vN=-vN;
  vColor=tint;vUv=uv;vTile=tile;fade=motion.w;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
class Birds{
  constructor(group,g,shader){
    const mesh=this.mesh=new T.InstancedMesh(g,shader,8);
    this.motion=new T.InstancedBufferAttribute(new Float32Array(32),4).setUsage(T.DynamicDrawUsage);
    g.setAttribute('motion',this.motion);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled=false;mesh.count=0;group.add(mesh)
  }
  put(obj,a,b,c,d){
    const i=this.mesh.count++;
    obj.updateMatrix();
    this.mesh.setMatrixAt(i,obj.matrix);this.motion.setXYZW(i,a,b,c,d)
  }
  flush(){
    this.mesh.visible=this.mesh.count>0;
    if(this.mesh.visible)this.motion.needsUpdate=this.mesh.instanceMatrix.needsUpdate=true
  }
}


// Store arc lengths so a bird does not accelerate on the long sides of
// its circuit. The same curve is sampled backwards for each wake.
class Loop{
  constructor(x,z,a,b,angle){
    Object.assign(this,{x,z,a,b,c:Math.cos(angle),s:Math.sin(angle)});
    const arc=this.arc=[0];
    for(let i=1;i<=96;i++){
      const t=TAU*(i-.5)/96;
      arc.push(arc[i-1]+TAU/96*Math.hypot(a*Math.sin(t),b*Math.cos(t)))
    }
    this.length=arc[96]
  }
  station(angle){
    const i=angle/TAU*96,j=Math.floor(i);
    return mix(this.arc[j],this.arc[j+1],i-j)
  }
  at(travel,lane=0){
    const {arc,length,a,b,c,s}=this,d=(travel%length+length)%length;
    let i=0,j=96;
    while(j>i+1){const k=(i+j)>>1;if(d<arc[k])j=k;else i=k}
    const theta=(i+(d-arc[i])/(arc[j]-arc[i]))*TAU/96;
    const C=Math.cos(theta),S=Math.sin(theta),v=Math.hypot(a*S,b*C);
    const dx=(-a*S*c-b*C*s)/v,dz=(-a*S*s+b*C*c)/v;
    return {x:this.x+a*C*c-b*S*s-dz*lane,z:this.z+a*C*s+b*S*c+dx*lane,dx,dz,theta,k:a*b/v**3}
  }
}

class Wakes{
  constructor(group){
    const strips=12,steps=10,n=strips*steps*2;
    const g=this.geometry=new T.BufferGeometry(),idx=[];
    this.p=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    this.flow=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
    for(let i=0;i<n;i+=2){
      if(i%(2*steps))idx.push(i-2,i-1,i,i-1,i+1,i)
    }
    g.setIndex(idx);g.setAttribute('position',this.p);g.setAttribute('flow',this.flow);
    const shader=material({},`
      attribute vec4 flow;varying vec4 w;
      void main(){w=flow;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,`
      varying vec4 w;
      void main(){
        if(cameraPosition.y<0.)discard;
        float u=abs(w.x),v=w.y;
        float wobble=sin(18.*v+3.1*w.z+4.*u)*.009;
        float r=u-.084-.33*v+wobble;
        float d=length(vec2(u*1.52,v*.72));
        float feather=clamp(fwidth(r)*.4,.012,.043);
        float foam=1.-smoothstep(.007,feather+.017,abs(r));
        foam+=.47*(1.-smoothstep(0.,feather+.029,abs(r+.108)));
        float trailing=smoothstep(-.04,.21,v)*(1.-smoothstep(.29,1.65,v));
        float pulse=.78+.22*cos(20.*v+2.*w.z);
        float wave=foam*trailing*pulse;
        wave+=.55*(1.-smoothstep(.003,.026,abs(d-.181)))*(1.-smoothstep(.02,.23,v));
        float dark=.44*(1.-smoothstep(.09,.28,d))+.21*trailing*(1.-smoothstep(.01,.059,abs(r-.027)));
        vec3 foamColor=vec3(.79,.93,1.);
        vec3 col=mix(vec3(.013,.078,.116),foamColor,clamp(1.7*wave,0.,1.));
        gl_FragColor=vec4(col,w.w*max(dark,.47*wave));
      }`,{transparent:true,depthWrite:false,forceSinglePass:true,
        // The lake is one very large plane. Keep its depth interpolation
        // from hiding a wake when the player zooms in from the pier.
        polygonOffset:true,polygonOffsetFactor:-1.5,polygonOffsetUnits:-6});
    this.mesh=new T.Mesh(g,shader);this.mesh.frustumCulled=false;
    this.mesh.name='Mallard ripples';group.add(this.mesh)
  }
  draw(loop,d,lane,phase,fade){
    for(let i=0;i<10;i++){
      const trail=(i-1.6)*.218,r=.276+Math.max(trail,0)*.29;
      const {x,z,dx,dz}=loop.at(d-trail,lane);
      for(const s of sides){
        this.p.setXYZ(this.count,x-dz*r*s,.007,z+dx*r*s);
        this.flow.setXYZW(this.count++,s*r,trail,phase,fade)
      }
    }
  }
  flush(){
    this.mesh.visible=this.count>0;
    this.geometry.setDrawRange(0,this.count/20*54);
    if(this.count)this.p.needsUpdate=this.flow.needsUpdate=true
  }
}

// Locations lie over open water, with clearances for docks, the seawall,
// boats and the mooring field. The last two columns give starting angle and group size.
// Ducks in Lake Mendota (Wikimedia Commons, panoramio 1–3): uneven
// clusters close to shore. Offset along the arc in metres, not in angle.
const rafts=[[0,-.12],[1.83,.18],[3.04,-.51],[5.6,.28],[6.8,-.24],[9.37,.39]];
const ponds=[
  [21,-9.6,9,2.4,.195,1.87,6],
  [49,-41.4,10,3.4,.17,.68,5],
  [-716,-124,10.5,2.6,.35,1.39,4],
  [-943,-194,8,2.32,0,1.2,4],
  [-1225,-1413,6.8,3.23,-1.24,4.43,4]
];
const flights=[
  // x, z, radii, bearing, altitude, m/s, starting angle, group size.
  [53,-56,52,23,.02,15.2,8.7,2.08,6],
  [84,-22,19,13.5,0,6.7,7.3,2.79,1],
  [-61,-110,49,24,.13,17,9.1,.37,1],
  [-699,-152,49,22,.32,8.4,8.1,2.08,4],
  [-970,-238,59,26,.026,9,8.4,1.89,4],
  [-1198,-1418,29,18,.2,7.5,7.62,1.99,4],
  [-1282,-1489,46,26,-.61,14,9.3,1.7,1]
];

export class Wildlife{
  constructor(scene,world,light){
    this.world=world;
    this.group=new T.Group();this.group.name='Lake Mendota wildlife';scene.add(this.group);
    const fragment=light.solid.fragmentShader.replace('void main(){',`
    varying float fade;
    void main(){if(fade<.999&&hash12(gl_FragCoord.xy)>fade)discard;`);
    const shader=material(light.u,vertex,fragment);
    this.birds=[];
    for(const near of [false,true]){
      for(const g of [mallard(false,near),mallard(true,near),gull(near)]){
        this.birds.push(new Birds(this.group,g,shader))
      }
    }
    this.wakes=new Wakes(this.group);
    this.ducks=ponds.map(([x,z,a,b,rot,angle,count],i)=>{
      const loop=new Loop(x,z,a,b,rot);
      return {loop,raft:rafts.slice(0,count),start:loop.station(angle),speed:.382+.047*(i%3),phase:i*1.78}
    });
    this.gulls=flights.flatMap(([x,z,a,b,rot,h,speed,angle,count],i)=>{
      const loop=new Loop(x,z,a,b,rot);
      // Gulls glide together with staggered wing beats and altitude.
      return Array.from({length:count},(_,j)=>({
        loop,lane:[0,-1.27,1.31,-.53,2.18,-1.53][j],h:h+[0,-1.6,1.8,-.4,2.5,.83][j],speed,phase:i*3.04+j*1.78,
        start:loop.station(angle)-[0,3.82,6.6,8.3,12.51,15.3][j]
      }))
    });
    this.frustum=new T.Frustum();this.vp=new T.Matrix4();this.target=new T.Sphere(new T.Vector3(),.92);
    this.obj=new T.Object3D()
  }
  inView(x,y,z){
    this.target.center.set(x,y,z);
    return this.frustum.intersectsSphere(this.target)
  }
  update(camera,timeSeconds,deltaSeconds,quality=1){
    const {x,z}=camera.position,t=timeSeconds,dt=t-12;
    const {ducks,gulls,birds,wakes,obj,world}=this;
    const duckRange=quality===0?40:62,gullRange=quality===0?99:155;
    for(const b of birds)b.mesh.count=0;
    wakes.count=0;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!world.lakeFrozen)for(const {loop,start,speed,phase,raft} of ducks){
      if(dist(x,z,loop.x,loop.z)>duckRange+loop.a+.51)continue;
      for(let j=0;j<raft.length;j++){
        const phi=phase+j*4.432,i=j%2;
        const travel=start+dt*speed-raft[j][0]+.139*Math.sin(.47*t+phi),lane=raft[j][1];
        const p=loop.at(travel,lane),d=dist(x,z,p.x,p.z);
        if(d>duckRange||!this.inView(p.x,.12,p.z)||world.altitude(p.x,p.z)>-.05||world.deck(p.x,p.z))continue;
        const fade=clamp((duckRange-d)*.09);
        const dip=Math.pow(Math.max(0,Math.cos(t*.283+phi)),118);
        const bob=Math.sin(t*3.11+phi);
        obj.position.set(p.x,.006*bob-.013*dip,p.z);
        obj.rotation.set(.019*bob+.084*dip,Math.atan2(p.dx,p.dz),.024*Math.sin(t*2.01+phi),'YXZ');
        obj.scale.setScalar(i?.943:1.014);
        const near=d<(quality===0?13:21)&&(j<2||d<5);
        const turn=.27*Math.sin(t*1.13+phi)+.12*Math.sin(t*2.79+phi);
        birds[(near?3:0)+i].put(obj,turn*(1-dip),.073*Math.sin(t*1.43+phi)+.96*dip,dip,fade);
        wakes.draw(loop,travel,lane,t+phi,fade)
      }
    }
    for(const {loop,start,speed,phase,h,lane} of gulls){
      if(dist(x,z,loop.x,loop.z)>gullRange+loop.a+Math.abs(lane))continue;
      const p=loop.at(start+dt*speed,lane),d=dist(x,z,p.x,p.z);
      if(d>gullRange)continue;
      const arc=p.theta*2+phase;
      const beat=Math.sin(17.94*t+phase),flap=clamp((Math.sin(t*.828+phase)-.39)*2.32);
      const y=h+1.32*Math.sin(arc)+.64*Math.sin(.31*t+phase)-.026*beat*flap;
      if(!this.inView(p.x,y,p.z)||y<world.floor(p.x,p.z)+1)continue;
      const dy=2.64*Math.cos(arc)*speed/Math.hypot(loop.a*Math.sin(p.theta),loop.b*Math.cos(p.theta))+.198*Math.cos(.31*t+phase);
      const bank=Math.min(.63,Math.atan(speed*speed*p.k/9.81));
      obj.position.set(p.x,y,p.z);
      obj.rotation.set(-Math.atan2(dy,speed),Math.atan2(p.dx,p.dz),bank,'YXZ');
      obj.scale.setScalar(1+.042*Math.sin(phase));
      const a=.188+.043*Math.sin(1.33*t+phase)+.59*beat*flap;
      const b=-.149+.031*Math.cos(.96*t+phase)+.867*Math.sin(17.94*t+phase-.772)*flap;
      birds[d<(quality===0?23:42)?5:2].put(obj,a,b,0,clamp((gullRange-d)*.033))
    }
    for(const b of birds)b.flush();
    wakes.flush()
  }
}
