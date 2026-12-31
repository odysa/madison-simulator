import {writeBlocker} from './penumbra.js';
import {random,TAU} from './geo.js';
import {cross,plus,shade,unit} from './mesh.js';
import {common,objVert,material,relief} from './light.js';
import {spanGrade} from './campus-surfaces.js';

// Howard Temin Lakeshore Path at Willow Creek. Local x is east and z is
// south. The OSM span is 10.6 m. Its walkable apron extends beyond both
// ends. Survey returns put the rail centre lines at z = ±3.36 m and
// the caps about 1.06 m above the deck. See tests/roadside-references.md.
const sides=[-1,1],up=[0,1,0],rail=3.36;
const cast=0x94846e,cap=0x847765,base=0xb9b3a7,pale=0xccc7bb;

// Mix exposed aggregate, bright flecks of lichen, vertical rain traces and
// horizontal formwork lines at physical scales. The repair patches and
// the plinth are much lighter than the weathered stone above.
const fragment=common+relief+`
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
float roughLine(float y,float tag){
  vec2 p=vec2(floor(y),tag);
  return mix(hash12(p),hash12(p+vec2(1.,0.)),fract(y))-.5;
}
void main(){
  vec3 n=normalize(vN),base=vColor;
  float id=floor(vTile+.5);
  vec3 q=vP-vec3(-1736.4,1.35,-101.8);
  q.y-=q.x*(.00562-.000395*q.x);
  if(id>=40.){
    vec4 leaf=tex(id,vUv);
    if(leaf.a<.36)discard;
    vec3 blade=leaf.rgb/max(.36,leaf.a);
    // Tile 60 supplies a pointed leaf including its midrib. The individual
    // leaflets of the creeper turn carmine and vermilion in October.
    if(id==60.)base*=.257+.987*blade.g;
    else base*=blade;
    n=normalize(n+vec3(0.,.19,0.));
    if(id!=60.&&id>=48.)base*=.87;
    float sh=visibility(vP,n);
    vec3 c=litAt(base,n,sh,vP);
    c+=base*(.13+.29*sh*max(0.,-dot(n,sun)));
    gl_FragColor=vec4(fogged(c,vP),1.);
    return;
  }
  if(id<9.){
    vec3 a=abs(n);
    vec2 st=a.y>.712?q.xz:a.x>a.z?q.zy:q.xy;
    vec2 dust=vec2(dot(st,vec2(1.24,.63)),dot(st,vec2(-.63,1.24)));
    float grit=tex(3.,dust*1.12).g-.342;
    float speck=tex(45.,st*1.83).g-.426;
    float patina=tex(31.,st*.618).r-.591;
    float pores=tex(37.,st*1.07).g-.622;
    float h=grit*.67+pores*.58+speck*.62;
    if(id==6.){
      // Light, granular paving with shaded, leaf-stained gutters.
      float edge=smoothstep(2.29,2.94,abs(q.z)+patina*.38);
      base*=1.+.97*grit+.57*speck+.36*pores+.155*patina;
      base*=mix(vec3(1.),vec3(.72,.65,.57),edge);
      base*=1.-.36*smoothstep(2.76,2.91,abs(q.z));
      // Hairline transverse fissures, filtered to avoid a dashed line at
      // glancing angles. The two approaches have different wearing courses.
      float tag=q.x<0.?51.:37.;
      float bend=.082*roughLine(q.z*2.7,tag)+.04*roughLine(q.z*11.,tag)+.021*roughLine(q.z*41.,tag);
      float seam=abs(abs(q.x)-5.911-bend-.076*q.z);
      float px=clamp(fwidth(q.x),.002,.1);
      base*=1.-.59*(1.-smoothstep(.002,.01+px,seam))*min(1.,.023/px);
      float ramp=smoothstep(5.92,7.21,abs(q.x)+.16*patina+.163*speck);
      base*=mix(vec3(1.),q.x<0.?vec3(1.,.94,.82):vec3(.561,.559,.591),ramp);
    }else if(id==8.){
      base*=.83+.29*pores+.57*patina+.32*grit;
    }else{
      float old=step(id,2.5);
      float run=tex(31.,st*vec2(3.4,.163)).g;
      float lines=tex(31.,st*vec2(.402,13.8)).r-.591;
      float stain=smoothstep(.044,.37,patina*.69+(.58-run)*.87);
      float lime=smoothstep(.159,.241,speck+pores*.735+patina*.33+grit*.365);
      float pits=smoothstep(.124,.305,-grit+speck*.68);
      float blotch=.952+.486*patina+.62*pores-.237*stain;
      if(id==3.||id==4.){
        blotch+=.59*lines+.372*grit;
        blotch-=.122*(1.-smoothstep(.09,.37,q.y));
        if(id==4.)blotch-=.19*stain+.21*(.59-run);
      }else{
        blotch+=1.25*grit+.97*speck-.25*pits+.05*lines;
        if(id==1.)blotch-=.144*smoothstep(.72,.866,q.y);
      }
      if(id==7.)blotch*=.59+.40*smoothstep(-1.3,-.23,q.y);
      if(id==5.)blotch*=.76+.23*smoothstep(.33,.47,q.y);
      base*=blotch;
      base=mix(base,vec3(.817,.795,.705),lime*(.211+.682*old));
      h+=.31*lime-.55*pits;
    }
    n=surfaceNormal(vP,n,h,(id==6.?.00136:.00208)*(1.-smoothstep(5.,19.,distance(vP,cameraPosition))));
  }
  vec3 c=litAt(base,n,visibility(vP,n),vP);
  gl_FragColor=vec4(fogged(c,vP),1.);
}`;
export function teminMaterial(solid){
  const main=material(solid.uniforms,objVert,fragment);
  const depth=material(solid.uniforms,objVert,writeBlocker+`
    precision highp sampler2DArray;
    uniform sampler2DArray palette;
    varying float vTile;
    varying vec2 vUv;
    void main(){
      if(vTile>=40. && texture(palette,vec3(vUv,vTile)).a<.39)discard;
      gl_FragColor=blockerDepth(0.);
    }`);
  return {main,depth};
}

// Rectangular moulding with a stepped or splayed edge. Each pair in the
// profile gives the height of a course and the overhang on each face.
function block(m,x,z,w,d,profile,color,kind,continuous=false){
  const section=([h,over])=>{
    const a=w*.5+(continuous?0:over),b=d*.5+over;
    return [[x-a,h,z+b],[x+a,h,z+b],[x+a,h,z-b],[x-a,h,z-b]];
  };
  let previous=section(profile[0]);
  for(let i=1;i<profile.length;i++){
    const current=section(profile[i]);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      m.quad(previous[j],previous[k],current[k],current[j],color,kind);
    }
    previous=current;
  }
  m.quad(...previous,color,kind);
}
function masonry(m,o){
  const edge=3.81;
  for(let i=0;i<22;i++){
    const a=o.l*(i/11-1),b=o.l*((i+1)/11-1);
    const w=x=>edge-Math.max(0,Math.abs(x)-5.27)*.362;
    m.quad([a,0,w(a)],[b,0,w(b)],[b,0,-w(b)],[a,0,-w(a)],0xbab4a9,6);
    // Shallow segmental opening over the channel.
    const spring=x=>-.462-.0567*x*x;
    const h=Math.max(-1.76,spring(a)),k=Math.max(-1.76,spring(b));
    m.quad([a,h,-w(a)],[b,k,-w(b)],[b,k,w(b)],[a,h,w(a)],0x625c52,7);
    for(const s of sides){
      const A=w(a)*s,B=w(b)*s;
      m.quad([a,h,A],[b,k,B],[b,0,B],[a,0,A],0x928877,7,1,1,0,0,[0,0,s]);
      m.quad([a,h,A+s*.022],[b,k,B+s*.022],[b,k+.178,B+s*.022],[a,h+.178,A+s*.022],
        0xb5ab97,7,1,1,0,0,[0,0,s]);
    }
  }
  for(const s of sides){
    // A low end curb continues to the edge of the paved apron.
    m.box(0,.051,s*3.34,10.66,.145,.95,base,3,0,true);
    m.box(0,.22,s*rail,9.91,.208,.561,base,3,0,true);
    m.box(0,.328,s*rail,9.91,.038,.583,pale,3,0,true);
    m.box(0,-.169,s*edge,10.7,.146,.157,0x9d9585,7);
    for(const end of sides){
      const x=end*5.328,u=end*7.073,z=s*2.865;
      m.quad([x,0,z],[u,0,z],[u,.022,z],[x,.123,z],base,3,1,1,0,0,[0,0,-s]);
      m.quad([x,.123,z],[u,.022,z],[u,.022,z+s*.31],[x,.123,z+s*.943],base,3,1,1,0,0,up);
    }
    m.box(4.969*s,-1.317,0,.759,1.738,7.6,0x898070,7);
  }
}

// A continuous surface of revolution keeps the vase-shaped balusters
// smooth, including the narrow neck and both rings. Their feet are square.
const turning=[
  [.398,.086],[.413,.098],[.431,.093],[.449,.067],[.469,.061],
  [.493,.081],[.545,.093],[.576,.088],[.632,.055],[.699,.038],
  [.726,.045],[.739,.059],[.761,.052],[.778,.084],[.817,.091],
];
function baluster(m,x,z,color,fine){
  const n=fine?6:5;
  const profile=fine?turning:[turning[0],turning[4],turning[6],turning[9],turning[13],turning[14]];
  m.box(x,.368,z,.184,.072,.184,color,5,0,true);
  m.box(x,.829,z,.178,.047,.178,color,5);
  const start=m.tile.length;
  for(let j=0;j<profile.length;j++){
    const [h,r]=profile[j];
    const [a,b]=profile[Math.max(0,j-1)],[c,d]=profile[Math.min(profile.length-1,j+1)];
    const slope=(b-d)/(c-a);
    for(let i=0;i<n;i++){
      const C=Math.cos(i*TAU/n),S=Math.sin(i*TAU/n);
      const k=m.tile.length;
      m.v([x+r*C,h,z+r*S],unit([C,slope,S]),color,i/n,h,5);
      if(j){
        const t=start+n*j+(i+1)%n;
        m.idx.push(k-n,k,t,t,t-n,k-n);
      }
    }
  }
}
function pedestal(m,x,z,side){
  // Pale concrete repairs have a visible break beneath the original pier.
  block(m,x,z,.91,.71,[[.115,.06],[.301,.06],[.342,.026],[.47,.026],[.493,0]],pale,4);
  m.box(x,.674,z,.91,.365,.71,cast,1);
  // Shallow recessed panels in the path-facing side of each terminal.
  const face=z-side*.355;
  for(const s of sides){
    m.box(x+s*.416,.67,face,.079,.372,.039,cast,1);
    m.box(x,.669+s*.15,face,.77,.059,.039,cast,1);
  }
  block(m,x,z,.908,.713,[[.855,0],[.906,.057],[.921,.057],[.932,.093],
    [1.022,.093],[1.037,.076],[1.045,.012],[1.107,.012],[1.12,-.005]],cap,2);
}
function parapet(m,fine){
  for(const side of sides){
    const z=rail*side;
    for(const end of sides)pedestal(m,end*4.843,z,side);
    const positions=[-4.388,-2.217,0,2.217,4.388];
    for(const x of positions.slice(1,-1)){
      const w=x===0?.406:.355;
      m.box(x,.593,z,w,.527,.423,0x867e70,1);
    }
    // Central north plaque. Its inscription is indistinct in the photos.
    if(side<0){
      const f=z+.223;
      m.box(0,.597,f,.331,.452,.031,0x6f5e42,8);
      for(const s of sides){
        m.box(s*.158,.597,f+.016,.013,.448,.009,0xb6a079,8);
        m.box(0,.597+s*.217,f+.016,.316,.013,.009,0xb6a079,8);
        for(const t of sides)m.tube([s*.135,.597+t*.192,f+.014],[s*.135,.597+t*.192,f+.026],.009,.008,0xad9776,6,8,1,true);
      }
    }
    for(let i=0;i<4;i++){
      const a=positions[i],b=positions[i+1],x=(a+b)*.5;
      const start=a+(i===0?.125:i===2?.33:.305);
      const end=b-(i===3?.125:i===1?.33:.305);
      for(let j=0;j<7;j++){
        const u=start+j*(end-start)/6;
        baluster(m,u,z,shade(0xae9f88,.953+.059*Math.sin(3*u+side)),fine);
      }
      block(m,x,z,b-a-.007,.354,[[.85,0],[.897,.041],[.911,.041],[.917,.072],
        [1.016,.072],[1.029,.056]],cap,2,true);
      if(i>0)m.box(a,.964,z,.009,.12,.474,0xcecbc0,3);
    }
  }
}

const reds=[0xa41530,0xd6192d,0xaa0f24,0xf42e25,0xcb1121,0xf94e31,0xc5012b,0x860e25];
const greens=[0x889e28,0x668128,0x91a641,0x7b892a];
const pick=(values,r)=>values[Math.floor(r()*values.length)];
function leaf(m,a,axis,normal,w,color,tile){
  const across=unit(cross(axis,normal));
  const b=plus(a,axis),k=w*.5;
  m.quad(plus(a,across,-k),plus(a,across,k),plus(b,across,k),plus(b,across,-k),
    color,tile,1,1,0,0,normal);
}
function spray(m,r,stem,face,scale,green){
  // Five leaflets radiate from one petiole. Outer leaflets stay smaller.
  const tangent=unit(cross(face,[1,0,0]));
  const pivot=r()*2.76-1.38;
  for(let j=-2;j<=2;j++){
    const a=j*.785+pivot+(r()-.5)*.28;
    const t=plus([Math.sin(a),0,0],tangent,Math.cos(a)*(face[1]>.8?1:-1));
    const size=(.088+.057*r())*scale*(1-.148*Math.abs(j));
    const dir=unit(plus(t,face,.113+r()*.574));
    const axis=dir.map(v=>v*size);
    const n=unit(plus(plus(face,up,.133+r()*.532),unit(cross(dir,face)),r()-.5));
    const co=pick(green?greens:reds,r);
    leaf(m,r()>.5?stem:plus(stem,axis,-.036),axis,n,size*(.43+.235*r()),co,60);
  }
}
function creeper(m,fine){
  const r=random(74112);
  // Climbing wood hugs each step of the northwest end cap before
  // trailing across the coping and down through the open balustrade.
  const growth=[
    [-5.284,-5.187,-5.277],[-5.339,-5.13,-4.921],[-5.212,-5.092,-4.832],
    [-5.028,-4.819,-4.633],[-4.814,-4.767,-4.468],[-4.666,-4.508,-4.647],
  ];
  for(const [root,bend,x] of growth){
    const lift=.477+r()*.269;
    const path=[
      [root,.009,-2.833],[root+.026,.145,-2.851],
      [(root+bend)*.5,.217+r()*.116,-2.943],[bend,.398+r()*.067,-2.951],
      [(bend+x)*.5,lift,-2.963],[x+r()*.134-.066,.825+r()*.05,-2.937],
      [x,.921,-2.891],[x+.073*r(),1.036,-2.9],
      [x+.058*r(),1.056,-2.974],[x,1.126,-2.98],
      [x+r()*.114,1.132,-3.049-r()*.11],[x-.089*r(),1.13,-3.347],
      [x+r()*.064,1.135,-3.473-r()*.168],[x,1.051,-3.838],
      [x+.116*r(),.938,-3.856],[x+.191*r(),.744,-3.851],
    ];
    for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j];
      const f=1-j/path.length;
      m.tube(a,b,.0016+.003*f,.00143+.003*f,0x824632,3,9);
      if(j<4||r()<(j===4?.28:j===5?.68:.481))continue;
      const face=j<=8?[0,0,1]:j<=12?up:[0,0,-1];
      const t=.12+r()*.88;
      const p=a.map((v,k)=>v+(b[k]-v)*t);
      const end=[p[0]+(r()-.5)*.144,p[1]+.013+r()*.039,p[2]+.027*face[2]];
      m.tube(p,end,.0022,.0016,0x94382b,3,9);
      spray(m,r,end,face,.624+.561*r(),false);
    }
  }
  // Wrap one tip over the edge of the pier onto the adjacent coping.
  let p=[-4.625,1.14,-3.138];
  for(const q of [[-4.39,1.146,-3.179],[-4.342,1.06,-3.155],[-4.221,1.047,-3.12],
    [-4.128,.992,-3.085],[-4.051,.882,-3.095],[-3.944,.824,-3.117]]){
    m.tube(p,q,.004,.003,0x8f382d,3,9);
    spray(m,r,q,[0,0,1],.87,false);p=q;
  }
  if(!fine)return;
  for(let i=0;i<16;i++){
    const x=-5.55+r()*1.32,z=-2.67-.166*r(),p=[x,.01,z];
    const y=.045+r()*.231,q=[x+.114*(r()-.5),y,z+.08*(r()-.5)];
    m.tube(p,q,.004,.002,0x76612f,3,9);
    spray(m,r,q,up,.7+r()*.31,true);
  }
}

function deckWear(m,o){
  const r=random(16129);
  const kinds=[48,49,50,50,50,51,52,53,54,55,56,57,59,59];
  for(let i=0;i<612;i++){
    const side=r()<.5?1:-1;
    const a=TAU*r(),u=Math.cos(a),v=Math.sin(a);
    const drift=i<167;
    const x=drift?-4.968+(r()-.5)*1.47:(r()-.5)*o.l*1.986;
    const z=drift?-2.842+r()**1.7*.302:side*(2.848-(i<579?.52:2.81)*r()**3);
    const h=.005+r()**2*(drift?.024:.012),l=.061+r()*.125;
    const n=unit([.25*(r()-.5),1,.25*(r()-.5)]);
    leaf(m,[x-u*l*.5,h,z-v*l*.5],[u*l,r()*.015,v*l],n,l*.94,
      shade(0xf4e2d2,.766+.394*r()),pick(kinds,r));
  }
}

function fringe(m,o,w,fine){
  if(!w)return;
  // Brambles, yellowing grasses, seed heads and small willows cluster
  // on the four banks, leaving the full pavement and east bench clear.
  for(const s of sides)for(const e of sides){
    const r=random(17360+41*s+293*e);
    for(let i=0;i<(fine?97:39);i++){
      const x=e*(4.9+r()*5.39);
      const edge=Math.max(0,Math.min(1,(Math.abs(x)-5.3)/2));
      const near=3.97-1.32*edge;
      const z=s*(near+r()**1.53*3.31);
      if(e>0&&s<0&&x>8.65&&z< -3)continue;
      const h=w.altitude(o.x+x,o.z+z);
      if(h<.05)continue;
      const y=h-spanGrade(o,x);
      const A=r()*TAU,brush=r()<(z>0?.235:.322);
      const H=Math.min(Math.max(.042,(Math.abs(z)-2.59)/1.14),
        (.234+r()**1.7*1.16)*(brush?1.13:.684)*Math.min(1,Math.abs(z)*.25-.046));
      const kind=brush?41:r()<.52?40:r()<.24?42:43;
      const c=shade(brush?0xc3ca8b:r()<.41?0xd2ba94:0xeedf9f,.782+r()*.41);
      for(const a of [A,A+2.19]){
        const dx=Math.cos(a),dz=Math.sin(a);
        const axis=[dx*.33*H,H,dz*.33*H];
        const n=unit([dx,1.07,dz]);
        leaf(m,[x,y-.151*H,z],axis,n,H*(brush?1.58:1.22),c,kind);
      }
    }
  }
}
export function teminBridge(m,o,w,fine){
  masonry(m,o);
  parapet(m,fine);
  creeper(m,fine);
  fringe(m,o,w,fine);
  if(fine)deckWear(m,o);
}
