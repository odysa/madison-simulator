import * as T from 'three';
import {Batch} from './mesh.js';
import {dist} from './geo.js';
import {upperBlocked,upperExit,upperLevel,upperSpan} from './overpasses.js';
import {common,material,objVert} from './light.js';

// North Park Street pedestrian bridge, between Bascom Mall and Humanities.
// OSM way 368785298 supplies the axis. The median class-17 deck returns
// from the Dane County 2017 lidar sit 0.58 m south of this mapped line.
// u increases toward Humanities, v is positive toward University Avenue.
const theta=Math.atan2(7.30,50.09),C=Math.cos(theta),S=Math.sin(theta);
const X=-78.59-.58*S,Z=247.29+.58*C;
const along=(x,z)=>(x-X)*C+(z-Z)*S;
const across=(x,z)=>(z-Z)*C-(x-X)*S;
const span=50.68,inner=1.59,outer=2.155;
const nearby=(x,z)=>x>-82&&x<-26&&z>243&&z<260;

// Least-squares fit to the clear walkway. The measured crown is just
// above 11 m relative to Mendota and the roadway here is near 6 m.
function level(u){
  return 9.6249+u*(.1414415+u*(-.005094134+u*(.0000900651-u*.0000007867242)));
}
export function bridgeDeck(x,z){
  if(!nearby(x,z))return upperLevel(x,z);
  const u=along(x,z);
  return u>=0&&u<=span&&Math.abs(across(x,z))<inner?level(u):null;
}
export function bridgeFloor(x,z,ground,lastFloor=ground){
  const top=bridgeDeck(x,z);
  if(top===null||Math.abs(lastFloor-top)>.51)return ground;
  return Math.max(ground,top);
}
// The road below a point of a vehicle. A car that the player has driven knows its own height, `foot`,
// and may stand on an overpass. Keep wheel and shadow samples that step past a railing on the deck
// rather than letting them drop to the street below.
export function roadUnder(world,v,x,z){
  const ground=world.altitude(x,z);
  const {foot}=v;
  if(foot===undefined)return ground;
  const top=bridgeDeck(x,z);
  if(top!==null&&Math.abs(foot-top)<=.51)return Math.max(ground,top);
  const deck=bridgeDeck(v.x,v.z);
  if(deck===null||Math.abs(foot-deck)>.51)return ground;
  const u=nearby(v.x,v.z)?along(x,z):NaN;
  const rail=u>=0&&u<=span?level(u):upperSpan(v.x,v.z,x,z);
  if(rail!==null&&Math.abs(foot-rail)<=.51)return Math.max(ground,rail);
  return foot-ground>.51?foot:ground;
}
// The east end terminates at second-floor doors. A visitor standing on
// the span must return to Bascom Hill to rejoin the outdoor walking paths.
// Extend the exit slightly onto the hill to give bicycles room to turn.
export function bridgeExit(state,target=state.target){
  const {x,z,foot}=state;
  if(!nearby(x,z))return upperExit(state,target);
  const top=bridgeDeck(x,z);
  if(top===null||!(Math.abs(foot-top)<=.51))return null;
  return {x:-86.4,z:246.4};
}
export function bridgeBlocked(x,z,r,lastFloor){
  if(!nearby(x,z))return upperBlocked(x,z,r,lastFloor);
  const u=along(x,z),v=Math.abs(across(x,z));
  if(u<.06-r||u>span+r||v>outer+r)return false;
  if(Math.abs(lastFloor-level(u))<=.51){
    // Keep a few centimeters of clearance from the door pulls.
    return v>inner-r||x> -29.64-.022*(z-255.08)-r;
  }
  // Ground-level passage stays open over both sidewalks and the street.
  // Block the low approach and the feet of the sloping abutments.
  return u<17.62+r||u>37.99-r&&u<45.96+r;
}

export class ParkBridge {
  constructor(scene,world,light){
    this.scene=scene;this.world=world;this.light=light;
    this.active=false;
  }
  update(x,z,q=1){
    const active=dist(x,z,-53.6,251.5)<([145,210,260][q]||210)+(this.active?12:0);
    if(active===this.active)return false;
    if(active&&!this.mesh){
      this.mesh=makeBridge(this.world,this.light);
      this.scene.add(this.mesh);
    }
    this.mesh.visible=active;
    this.active=active;
    return true;
  }
}

// Hand-lettered relief based on UW Communications photos 22163 and 104624.
// Alpha carries the recessed letter silhouettes, with a fine light catch
// on the lower cuts. The aggregate remains visible through the lettering.
function inscription(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=192;
  const ctx=canvas.getContext('2d');
  const line='UNIVERSITY OF WISCONSIN – MADISON';
  ctx.textAlign='center';ctx.textBaseline='alphabetic';
  let total=0;
  const weight=[...line].map(c=>c===' '? .64 : c==='I'? .83 : c==='M'||c==='W'?1.15:1);
  for(const v of weight)total+=v;
  ctx.save();ctx.translate(0,95);ctx.scale(1,1.29);
  ctx.font='51px Georgia,serif';
  let x=24;
  for(let i=0;i<line.length;i++){
    const width=weight[i]*2000/total;
    const a=x+width*.5;
    ctx.fillStyle='#fff2d4';ctx.fillText(line[i],a+.65,2);
    ctx.fillStyle='#40362e';ctx.fillText(line[i],a-.5,-1.05);
    ctx.fillStyle='#a18c70';ctx.fillText(line[i],a,0);
    x+=width;
  }
  ctx.restore();
  ctx.fillStyle='#fff5d8';ctx.font='bold 45px Georgia,serif';
  ctx.fillText('George L. Mosse Humanities Building',1024,176,1250);
  const t=new T.CanvasTexture(canvas);
  t.anisotropy=4;return t;
}
const surface=common+`
uniform sampler2D inscription;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
void main(){
  vec3 n=normalize(vN),col=vColor;
  vec3 view=normalize(cameraPosition-vP);
  vec2 field=vec2(vP.x*.99+vP.z*.144,vP.z*.99-vP.x*.144);
  vec2 p=vec2(field.x+.32*field.y,mix(vP.y,field.y,abs(n.y)));
  float specular=.0;
  if(vTile<2.5){
    // Poured concrete has mineral flecks, pinholes and vertical staining.
    vec3 stone=tex(37.,p*.57).rgb;
    float grain=tex(37.,vec2(.842*p.x+.539*p.y,.842*p.y-.539*p.x)*1.37).g;
    float rain=tex(31.,vec2(p.x*.238,p.y*.039)).r;
    float spot=1.-smoothstep(.28,.38,grain+stone.r*.08);
    col*=mix(vec3(.8),stone,.55)*vec3(1.018,1.046,1.064);
    col*=.762+grain*.29+rain*.206-.312*spot;
    if(vTile>1.5){
      if(vUv.x>=0.&&vUv.x<=1.){
        vec4 name=texture2D(inscription,vec2(vUv.x,.335+.65*vUv.y));
        col=mix(col,col*name.rgb,name.a);
      }
      col*=.85+.15*smoothstep(.0,.18,vUv.y);
    }
  }else if(vTile<3.5){
    vec3 ref=reflect(-view,n);
    col=mix(col,skybox(ref)*vec3(.449,.524,.587),.57+.18*ref.y);
    col+=.076*tex(31.,p*.24).rgb;
  }else if(vTile<4.5){
    vec4 sign=texture2D(inscription,vec2(.165+.67*vUv.x,.32*vUv.y));
    col=mix(col,sign.rgb,sign.a);
  }else{
    col*=.844+.25*tex(37.,p*1.58).rgb;
    specular=.12*pow(max(0.,dot(sun,reflect(-view,n))),37.);
  }
  vec3 color=lit(col,n,visibility(vP,n))+specular;
  gl_FragColor=vec4(fogged(color,vP),1.);
}`;

const metal=0x677078,foot=0x40484b,cap=0x8a9090;
const bright=[1.075,1.083,1.113],stone=0xe0dfda;
const sides=[-1,1];
const vertex=(u,h,v)=>[u,level(u)+h,v];
function spanSection(m,a,b,side){
  const v=(u,y,z)=>vertex(u,y,z*side);
  const edge=(r,h,s,k,color,type=1)=>{
    const dy=k-h,dz=s-r,slope=(level(b)-level(a))/(b-a);
    const x=-dz*slope,length=Math.hypot(x,dz,dy);
    const normal=[x/length,dz/length,-side*dy/length];
    const u=.5+side*(a-27.5)/24.7;
    m.quad(v(a,h,r),v(b,h,r),v(b,k,s),v(a,k,s),color,type,
      side*(b-a)/24.7,type===2?-1:1,u,type===2?1:0,normal);
  };
  // Cross section from the deck up to the cap, then under the beam.
  edge(inner,0,inner+.038,.56,0xe9e7e3);
  edge(inner+.038,.56,inner+.091,.672,0xe7dfcc);
  edge(inner+.091,.672,outer-.037,.658,0xe4dcc9);
  edge(outer-.037,.658,outer,.628,0xfcfbf1);
  edge(outer,.628,outer,-.287,bright,2);
  edge(outer,-.287,outer-.134,-.364,0xc6bbae);
  edge(outer-.134,-.364,0,-.364,0xb5afa6);
  const u=(a+b)*.5;
  const s=side*1.894;
  const start=m.tile.length;
  m.box(u,0,s,b-a+.002,.049,.055,cap,5);
  // Fit the slender rectangular handrail to the crown of the bridge.
  for(let i=start;i<m.tile.length;i++){
    const f=along(m.pos[i*3],m.pos[i*3+2]);
    m.pos[i*3+1]+=1.067+level(f);
  }
  const y=level(a);
  m.box(a,y+.854,s,.036,.42,.05,metal,5);
  m.box(a,y+.678,s,.098,.029,.104,foot,5,0,true);
}
function deck(m){
  const n=28;
  for(let i=0;i<n;i++){
    const a=i*span/n,b=(i+1)*span/n;
    for(const s of sides)spanSection(m,a,b,s);
    const h=i===0?.042:.014;
    m.quad(vertex(a,0,inner),vertex(a+h,0,inner),vertex(a+h,0,-inner),vertex(a,0,-inner),0x686056,1);
    m.quad(vertex(a+h,0,inner),vertex(b,0,inner),vertex(b,0,-inner),vertex(a+h,0,-inner),0xe0dcd3,1);
  }
  for(const side of sides){
    m.quad(vertex(0,-.31,side*inner),vertex(0,-.31,side*outer),
      vertex(0,.66,side*outer),vertex(0,.66,side*inner),stone,1,1,1,0,0,[-1,0,0]);
  }
}

// Triangulate the slanted haunch around a circular opening, including the
// reveal so that the view through it changes naturally as the player moves.
function haunch(m,east){
  const [a,b,c,d,base,x,y,r]=east?[33.35,41.62,44.25,47.4,5.82,41.78,8.76,.61]:
    [8.85,11.8,14.22,20.67,7.57,13.01,9.207,.558];
  const points=[[a,level(a)-.28],[b,base],[c,base],[d,level(d)-.28]];
  for(let u=d-1;u>a;u-=1)points.push([u,level(u)-.28]);
  const hole=Array.from({length:26},(_,i)=>{
    const k=-i*Math.PI*2/26;
    return [x+r*Math.cos(k),y+r*Math.sin(k)];
  });
  const loops=[points,hole],all=points.concat(hole);
  const [outline,inside]=loops.map(arr=>arr.map(([x,y])=>new T.Vector2(x,y)));
  const triangles=T.ShapeUtils.triangulateShape(outline,[inside]);
  const depth=1.917;
  for(const side of sides) {
    const start=m.tile.length;
    for(const [x,y] of all)m.v([x,y,side*depth],[0,0,side],[.89,.867,.832],x,y,1);
    for(const [i,j,k] of triangles)m.idx.push(start+i,start+j,start+k);
  }
  for(const loop of loops){
    for(let i=0;i<loop.length;i++){
      const p=loop[i],q=loop[(i+1)%loop.length];
      if(loop===points&&i>=3)continue;
      m.quad([...p,depth],[...p,-depth],[...q,-depth],[...q,depth],
        loop===points?0xc5bdae:0x9b968d,1);
    }
  }
  m.box((b+c)*.5,base+.198,0,c-b+.42,.51,4.042,0xc3bcb2,1);
  if(!east)for(const side of sides){
    const pt=(u,h)=>[u,h,side*1.73];
    m.quad(pt(0,8.38),pt(12.5,7.61),pt(12.5,level(12.5)-.3),
      pt(0,level(0)-.28),0xbdb5a7,1,1,1,0,0,[0,0,side]);
  }
}

// The campus model ends at the exterior of Mosse Humanities. Give the
// raised eastern landing an entrance at its actual second-storey level.
function landing(m){
  m.at(-28.91,level(50.6),255.08,Math.PI*.5+.022);
  m.box(0,1.681,.049,4.69,3.49,.84,0xa99983,1);
  m.box(0,1.486,.486,3.87,3.11,.082,0x241e1a,5);
  m.box(0,3.347,.511,5.21,.237,1.28,stone,1);
  m.box(0,3.095,.543,4.04,.312,.112,0x4b433a,5);
  m.panel(0,3.098,.604,3.74,.246,0x443931,4);
  for(const side of sides){
    m.box(2.162*side,1.607,.565,.38,3.247,.77,0xe3ded2,1);
    m.box(1.454*side,1.487,.542,.844,2.844,.023,0x343e42,3);
    const a=side*.503;
    m.box(a,1.166,.544,.986,2.314,.063,0x534a3f,5);
    m.box(a,1.316,.58,.812,1.861,.018,0x2e363b,3);
    m.box(a,2.656,.558,.888,.504,.022,0x364448,3);
    m.box(a,1.11,.603,.982,.096,.041,0x7b756a,5);
    m.box(side*.139,1.053,.674,.035,.389,.052,0xb0a795,5);
    for(let h of [.879,1.22])m.box(side*.139,h,.626,.036,.034,.109,0x978c77,5);
  }
}
function makeBridge(world,light){
  const m=new Batch().at(X,0,Z,theta);
  deck(m);
  haunch(m,false);haunch(m,true);
  landing(m);
  const shader=material({...light.u,inscription:{value:inscription()}},objVert,surface);
  const mesh=m.mesh(shader);
  mesh.name='North Park Street pedestrian bridge';
  return mesh;
}
