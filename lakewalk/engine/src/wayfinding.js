import * as T from 'three';
import { RAD, clamp, dist, random } from './geo.js';
import { Batch } from './mesh.js';
import { material, common, objVert } from './light.js';

// Curated curb positions beside named intersections in the local road data.
// Each blade's angle follows its own street, including skewed junctions.
// These are modeled installations. The road survey gives no post locations.
const corners=[
  [-53.8,87,'Observatory Dr',1.4,'N Park St',90.9],
  [-54.4,121.3,'Langdon St',.6,'N Park St',91],
  [-59.3,304.3,'Lathrop Dr',1.8,'N Park St',95.2],
  [-58.7,404.3,'University Ave',1.3,'N Park St',90.5],
  [-58.5,537.7,'W Johnson St',.4,'N Park St',98.5],
  [-82.2,675.1,'W Dayton St',1.1,'N Park St',95.3],
  [212,126.6,'Langdon St',1.3,'N Lake St',90],
  [218.2,228.9,'State St',4,'N Lake St',92.6],
  [77.8,231.8,'State St',-4.4,'East Campus Mall',91.3],
  [199.1,411.6,'University Ave',-1.1,'N Lake St',87],
  [200.6,557.9,'W Johnson St',0,'N Lake St',95.3],
  [-191.6,416.8,'University Ave',1.5,'N Brooks St',90.5],
  [-339.2,413.9,'University Ave',1.5,'N Mills St',90],
  [-328.3,532.4,'W Johnson St',1.1,'N Mills St',89],
  [-484.1,104.8,'Observatory Dr',21.8,'N Charter St',108],
  [-501.6,207.7,'Linden Dr',.5,'N Charter St',90],
  [-483.5,412.2,'University Ave',.4,'N Charter St',50.2],
  [-471.8,528.5,'W Johnson St',-1.1,'N Charter St',90.5],
  [-462.7,667.5,'W Dayton St',1.2,'N Charter St',88.6],
  [-595.4,411.3,'University Ave',1.3,'N Orchard St',89.5],
  [-595.2,517.5,'W Johnson St',14.4,'N Orchard St',90],
  [-597.2,655.6,'W Dayton St',1.3,'N Orchard St',90],
  [-729.3,652.6,'W Dayton St',4.8,'N Randall Ave',90.7],
  [-725.1,409.1,'University Ave',.9,'N Randall Ave',90],
  [-735.4,525.2,'Engineering Dr',19.1,'N Randall Ave',93.7],
  [-1137.4,749.5,'Hoyt St',5.4,'N Breese Ter',91.7],
  [-1138,922.2,'Chadbourne Ave',0,'N Breese Ter',90],
  [-1136.7,398.4,'University Ave',5.3,'N Breese Ter',91.1],
  [-1053.5,410.4,'University Ave',1,'Engineering Dr',90.7],
  [-785,213.3,'Linden Dr',-.8,'Lorch St',90.9],
  [-852.8,210.8,'Linden Dr',3.1,'Henry Mall',91.1],
  [-1033.1,198.7,'Linden Dr',-2.3,'Babcock Dr',90.7],
  [-1039,68.1,'Observatory Dr',2.2,'Babcock Dr',90],
  [-1027.6,-46.4,'Tripp Cir',.8,'Babcock Dr',90.7],
  [-1301.5,65,'Observatory Dr',.6,'Elm Dr',90],
  [-1499.1,52.4,'Observatory Dr',1.1,'Willow Dr',89.3],
  [-1387.2,170.6,'Linden Dr',1.4,'Farm Pl',90.7],
];

// The Langdon approach already has its mapped stop sign in Street.
// OSM node 450716051 is an all-way stop. Complete the two Park approaches.
const trafficSigns=[
  [-56,222.7,1,'Crossing',-1],
  [-45.3,230.1,1,'Crossing',1],
  [-44.95,137.68,1,'Northbound stop'],
  [-54.2,111.2,181,'Southbound stop'],
];

// Addresses refer to buildings, while the coordinates locate their signs.
const buildings=[
  [36,108.5,1,'Memorial Union','800 Langdon Street'],
  [-64.5,110,90,'Science Hall','550 North Park Street'],
  [-283,219.8,99,'Bascom Hall','500 Lincoln Drive'],
  [100.5,116.8,1,'Red Gym','716 Langdon Street'],
  [108.3,200,91,'Memorial Library','728 State Street'],
  [-403.5,108.5,-3,'Carillon Tower','1160 Observatory Drive'],
  [-706.5,105.5,-7,'Washburn Observatory','1401 Observatory Drive'],
  [-1041,17.3,90,'Allen Centennial Garden','620 Babcock Drive'],
  [-988.5,-154.3,90,'Porter Boathouse','680 Babcock Drive'],
  [-1080,215,-1,'Babcock Hall','1605 Linden Drive'],
  [-629,647.5,1,'Union South','1308 West Dayton Street'],
  [-156.3,427.5,1,'Grainger Hall','975 University Avenue'],
  [96.3,394,2,'Chazen Museum of Art','750 University Avenue'],
  [-238.5,173.32,9,'North Hall','1050 Bascom Mall'],
  [-243.8,219.5,9,'South Hall','1055 Bascom Mall'],
];

const textureW=2048,textureH=1024;
const steel=0xb8b9af,bronze=0x51483e;
function enamel(ctx,width,height,top,bottom) {
  const coat=ctx.createLinearGradient(0,0,0,height);
  coat.addColorStop(0,top); coat.addColorStop(1,bottom);
  ctx.fillStyle=coat;
  ctx.fillRect(0,0,width,height);
}
function wear(ctx,width,height,rng) {
  // Rain marks, tiny dings and accumulated grime at the bottom lip.
  for(let i=0;i<width;i++){
    ctx.fillStyle=rng()<.5?'#fffcec0a':'#251c120c';
    ctx.fillRect(rng()*width,rng()*height,.4+rng()*1.45,.7+rng()**5*height*.42);
  }
  enamel(ctx,width,height,'#271f1800','#2b1d1212');
  ctx.fillStyle='#fffdec44';ctx.fillRect(0,0,width,1.1);
  ctx.fillStyle='#17150c4c';ctx.fillRect(0,height-1.3,width,1.3);
  for(const x of [11,width-11]){
    const y=height*.5;
    for(const [color,r,offset] of [['#15160da0',2.55,1],['#cdc8b7',2,0],['#74736b',1.13,.4]]){
      ctx.beginPath();ctx.arc(x,y+offset,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
    }
  }
}
function streetFace(ctx,label,rng) {
  const parts=label.split(' '),prefix=parts[0].length===1?parts.shift():'';
  const suffix=parts.pop();
  const words=[[prefix,32],[parts.join(' '),43],[suffix,31]].filter(([text])=>text);
  let span=0;
  for(const word of words) {
    ctx.font=`bold ${word[1]}px Arial,sans-serif`;
    word[2]=ctx.measureText(word[0]).width;
    span+=word[2]+12;
  }
  span-=12;
  const w=clamp(span*.86+48,221,438);
  ctx.scale(392/w,1);
  ctx.beginPath();ctx.roundRect(0,0,w,60,5.5);ctx.clip();
  enamel(ctx,w,60,'#0d805d','#01654a');
  ctx.beginPath();ctx.roundRect(3,3,w-6,54,4);ctx.strokeStyle='#deeadd';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#fdfcf0';
  ctx.save();ctx.translate(24,0);ctx.scale((w-48)/span,1);
  let left=0;
  for(const [word,size,advance] of words) {
    ctx.font=`bold ${size}px Arial,sans-serif`;
    ctx.fillText(word,left,44);
    left+=advance+12;
  }
  ctx.restore();
  wear(ctx,w,60,rng);
  return w*.29/60;
}
function campusFace(ctx,label,address,rng) {
  enamel(ctx,392,144,'#ae1e32','#881629');
  ctx.fillStyle='#6f1327';ctx.fillRect(0,0,392,43);
  // Small enamel crest, ivory lettering and a single divider.
  ctx.beginPath();ctx.moveTo(15,5);ctx.lineTo(43,5);ctx.lineTo(43,37);
  ctx.lineTo(29,32);ctx.lineTo(15,37);ctx.closePath();
  ctx.fillStyle='#bd1c31';ctx.fill();ctx.strokeStyle='#f8dfb5';ctx.stroke();
  ctx.fillStyle='#fff9e8';ctx.font='bold 22px Georgia,serif';ctx.fillText('W',18,27,22);
  ctx.font='bold 17px Georgia,serif';
  ctx.fillText('UNIVERSITY OF WISCONSIN–MADISON',53,28,323);
  ctx.fillStyle='#e3c6a5';ctx.fillRect(0,42,392,1.25);
  ctx.fillStyle='#fffdf3';ctx.font='bold 41px Arial,sans-serif';
  ctx.fillText(label,23,92,346);
  ctx.font='22px Arial,sans-serif';
  ctx.fillText(address,24,125,345);
  wear(ctx,392,144,rng);
}


// The Library Mall crossing has paired fluorescent pedestrian diamonds,
// each with an arrow pointing down toward the pavement. Based on the view
// from the bridge in UW Communications' 2024 first day of class photo.
function trafficFaces(ctx,entries,rng) {
  const board=(name,x,width,height,draw)=>{
    const y=388;
    ctx.save();
    ctx.translate(x,y);
    ctx.beginPath();ctx.rect(0,0,width,height);ctx.clip();
    draw(width,height);
    wear(ctx,width,height,rng);
    ctx.restore();
    entries.set(name,{u:x/textureW,v:1-(y+height)/textureH,w:width/textureW,h:height/textureH});
  };
  const polygon=points=>{
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    ctx.closePath();
  };
  const frame=(x,y,w,h,r,color,stroke)=>{
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);
    ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.stroke();
  };
  const ink='#292812';
  board('Crossing',8,140,140,(w,h)=>{
    enamel(ctx,w,h,'#fff52b','#ffe803');
    polygon([[70,5],[135,70],[70,135],[5,70]]);
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.lineWidth=3.6;ctx.strokeStyle=ink;ctx.stroke();
    ctx.fillStyle=ink;ctx.beginPath();ctx.arc(68,39,8.2,0,2*Math.PI);ctx.fill();
    polygon([[65,49],[76,49],[86,56],[90,76],[84,77],[80,61],[75,59],[75,75],
      [84,101],[77,103],[66,81],[58,88],[48,104],[41,100],[50,82],[59,72],
      [60,62],[51,69],[42,70],[41,65],[50,62]]);
    ctx.fill();
  });
  board('Toward crossing',168,210,104,(w,h)=>{
    enamel(ctx,w,h,'#ffef20','#ffe702');
    frame(5,5,w-10,h-10,8,ink,5);
    // MUTCD-style diagonal arrow with a single broad triangular head.
    polygon([[117,12],[136,31],[102,65],[121,84],[63,84],[63,26],[82,46]]);
    ctx.fillStyle=ink;ctx.fill();
  });
  board('Stop',396,140,140,(w,h)=>{
    enamel(ctx,w,h,'#d82a27','#b91821');
    polygon([[43,5],[97,5],[135,43],[135,97],[97,135],[43,135],[5,97],[5,43]]);
    ctx.lineWidth=5;ctx.strokeStyle='#fffaf4';ctx.stroke();
    ctx.fillStyle='#fffaf4';ctx.font='bold 47px Arial,sans-serif';ctx.textAlign='center';
    ctx.fillText('STOP',70,87,110);
  });
  board('All way',552,254,87,(w,h)=>{
    enamel(ctx,w,h,'#cf251f','#af151e');
    frame(4,4,w-8,h-8,8,'#fff9f2',4);
    ctx.fillStyle='#fff9f2';ctx.font='bold 49px Arial,sans-serif';ctx.textAlign='center';
    ctx.fillText('ALL WAY',127,61,198);
  });
}

function labels() {
  const canvas=document.createElement('canvas');
  canvas.width=textureW;canvas.height=textureH;
  const ctx=canvas.getContext('2d'),rng=random(1926);
  const entries=new Map();
  const draw=(i,y,h,name,address)=>{
    const x=address?(i%5)*408+8:(i%6)*340+8,span=address?392:324;
    ctx.save();ctx.translate(x,y);ctx.scale(span/392,1);ctx.beginPath();ctx.rect(0,0,392,h);ctx.clip();
    const width=address ? 2.23 : streetFace(ctx,name,rng);
    if (address) campusFace(ctx,name,address,rng);
    ctx.restore();
    entries.set(name,{u:x/textureW,v:1-(y+h)/textureH,w:span/textureW,h:h/textureH,width});
  };
  const names=[...new Set(corners.flatMap(row=>[row[2],row[4]]))];
  names.forEach((name,i)=>draw(i,8+76*Math.floor(i/6),60,name));
  trafficFaces(ctx,entries,rng);
  buildings.forEach(([,,,name,address],i)=>draw(i,544+160*Math.floor(i/5),144,name,address));
  const texture=new T.CanvasTexture(canvas);
  texture.anisotropy=4;
  return {entries,texture};
}

const fragment=common+`
uniform sampler2D signs;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
void main(){
  vec3 n=normalize(vN),base=vColor;
  float reflected=.06;
  if(vTile>.5) {
    vec4 enamel=texture2D(signs,vUv);
    if(enamel.a<.46)discard;
    base*=enamel.rgb;
    reflected=vTile>2.5?.51:vTile>1.5?.24:.36;
  }else{
    vec2 uv=vec2(vP.x+vP.z,vP.y);
    base*=.87+.2*tex(37.,uv*1.7).rgb;
    base*=.95+.1*tex(31.,uv*.43).r;
  }
  vec3 view=normalize(cameraPosition-vP);
  float rim=1.-max(0.,dot(view,n));
  vec3 color=mix(lit(base,n,visibility(vP,n)),base,reflected);
  color+=vec3(.066,.078,.084)*rim*rim;
  color+=.14*pow(max(0.,dot(sun,reflect(-view,n))),54.);
  gl_FragColor=vec4(fogged(color,vP),1.);
}`;


// The second face reverses vertex order so the text reads from both sides.
function slab(m,face,mid,height,depth,tile,edge) {
  const l=-face.width*.5,r=-l,t=mid+height*.5,b=t-height,d=depth*.5;
  const a=[l,b,d],u=[r,b,d],v=[r,t,d],e=[l,t,d];
  const A=[l,b,-d],U=[r,b,-d],V=[r,t,-d],E=[l,t,-d];
  const paint=[0xffffff,tile,face.w,face.h,face.u,face.v];
  m.quad(a,u,v,e,...paint).quad(U,A,E,V,...paint);
  m.quad(A,a,e,E,edge).quad(u,U,V,v,edge);
  m.quad(e,v,V,E,edge).quad(A,U,u,a,edge);
}
function blades(m,world,entries,[x,z,name,angle,cross,bearing]) {
  m.at(x,world.altitude(x,z),z,angle*RAD);
  m.cyl(0,1.136,0,.038,2.44,steel,7,.035,0,false);
  m.cyl(0,.066,0,.059,.264,0x747a74,7,.052,0,false);
  m.box(0,2.337,0,.152,.07,.071,0x8c918c);
  slab(m,entries.get(name),2.502,.29,.026,1,steel);
  m.box(0,2.678,0,.09,.078,.09,0x919791);
  m.at(x,m.y,z,bearing*RAD);
  slab(m,entries.get(cross),2.854,.29,.026,1,steel);
  world.circle(x,z,.048,'sign');
}
function marker(m,world,entries,[x,z,angle,name]) {
  const board=entries.get(name);
  m.at(x,world.altitude(x,z),z,angle*RAD);
  for (const side of [-1,1]) {
    m.box(side*.846,.264,0,.097,.922,.094,bronze,0,0,true);
  }
  slab(m,board,1.044,.819,.108,2,0x641c24);
  m.box(0,1.466,0,board.width+.038,.029,.141,bronze,0,0,true);
  m.box(0,.616,0,board.width+.019,.039,.124,bronze);
  for (let i=-4;i<=4;i++) {
    const [a,,b]=m.point(i*.248,0,0);
    world.circle(a,b,.133,'sign');
  }
}


// Each sign is a thin metal prism. Its actual outline casts the shadow.
// Mirrored arrow faces keep both approaches pointing toward the crossing.
function trafficPlate(m,entries,name,outline,w,h,mid,flip=1,double=false) {
  const {u,v,w:du,h:dv}=entries.get(name);
  const points=outline.map(([x,y])=>[x*w,y*h+mid]);
  const front=.044,back=double?-.044:.025;
  for(const side of [1,-1]){
    const origin=m.tile.length,paint=double||side>0;
    const color=paint?[1,1,1]:[.58,.59,.575];
    for(let i=0;i<points.length;i++){
      const j=side===1?i:points.length-1-i;
      const [x,y]=points[j],[a,b]=outline[j];
      m.v([x,y,side===1?front:back],[0,0,side],color,u+(.5+a*flip)*du,v+(.5+b)*dv,paint?3:0);
      if(i>1)m.idx.push(origin,origin+i-1,origin+i);
    }
  }
  for(let i=0;i<points.length;i++){
    const p=points[i],q=points[(i+1)%points.length];
    m.quad([...p,back],[...q,back],[...q,front],[...p,front],steel);
  }
}
const diamond=[[0,-.5],[.5,0],[0,.5],[-.5,0]];
const octagon=[[-.207,-.5],[.207,-.5],[.5,-.207],[.5,.207],[.207,.5],[-.207,.5],[-.5,.207],[-.5,-.207]];
const plaque=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]];
function traffic(m,world,entries,[x,z,angle,name,flip]){
  m.at(x,world.altitude(x,z),z,angle*RAD);
  m.cyl(0,1.194,0,.033,2.566,0x919998,7,.032,0,false);
  m.cyl(0,.071,0,.054,.259,0x686e6d,7,.052,0,false);
  if(name==='Crossing'){
    trafficPlate(m,entries,name,diamond,1.075,1.075,2.516,1,true);
    trafficPlate(m,entries,'Toward crossing',plaque,.601,.298,1.779,flip,true);
  }else{
    trafficPlate(m,entries,'Stop',octagon,.778,.778,2.35);
    trafficPlate(m,entries,'All way',plaque,.472,.163,1.836);
  }
  world.circle(x,z,.051,'sign');
}

export class Wayfinding {
  constructor(scene,world,light) {
    const {texture,entries}=labels();
    const m=new Batch(),sites=this.sites=[];
    for(const [rows,build] of [[corners,blades],[buildings,marker],[trafficSigns,traffic]]) {
      for(const row of rows) {
        const start=m.idx.length;
        build(m,world,entries,row);
        sites.push({x:row[0],z:row[1],name:build===blades?row[2]+' / '+row[4]:row[3],
          start,count:m.idx.length-start});
      }
    }
    const shader=material({...light.u,signs:{value:texture}},objVert,fragment,{side:T.FrontSide});
    this.mesh=m.mesh(shader);
    this.mesh.name='Madison street signs and campus markers';
    this.mesh.visible=false;
    const index=this.mesh.geometry.index;
    this.indices=index.array.slice();
    index.setUsage(T.DynamicDrawUsage);
    scene.add(this.mesh);
    this.x=Infinity;
    this.z=Infinity;
  }

  // One static vertex buffer, one packed texture and a compact draw list.
  // Budget includes the main view, the shadow pass and lake reflection.
  update(x,z,quality=1) {
    if (quality===this.quality && dist(x,z,this.x,this.z)<8) return false;
    this.x=x;this.z=z;this.quality=quality;
    const range=[97,139,181][quality]??139;
    const nearby=[];
    for(const site of this.sites) {
      site.distance=dist(x,z,site.x,site.z);
      if(site.distance<range) nearby.push(site);
    }
    nearby.sort((a,b)=>a.distance-b.distance);
    let length=0;
    const visible=[];
    for(const site of nearby) {
      if(length+site.count>3*655) break;
      visible.push(site);
      length+=site.count;
    }
    const key=visible.map(site=>site.start).sort((a,b)=>a-b).join(',');
    if(key===this.key)return false;
    this.key=key;
    const g=this.mesh.geometry;
    let start=0;
    for(const site of visible) {
      g.index.array.set(this.indices.subarray(site.start,site.start+site.count),start);
      start+=site.count;
    }
    g.index.needsUpdate=true;
    g.setDrawRange(0,length);
    this.mesh.visible=length>0;
    return true;
  }
}
