import {weatherSurface} from './weather-surface.js';
import {closeSurface} from './closeup.js';
import {physicallyBased} from './surface.js';
import {Batch,shade,unit} from './mesh.js';
import {random,PI} from './geo.js';
import {waterline,deckLevel,topOfStairs,lowerStart,lowerFlight,seats,stepRun,
  flights,center,stageRadius,arc,west,sideStairs} from './waterfront.js';
import {common,relief,material,objVert} from './light.js';

// Lake-facing stone darkens where it is regularly wet. Give the cut blocks
// independent end joints, beveled nosing and a narrow shadow at the rear.
const paving=common+relief+physicallyBased+closeSurface+weatherSurface+`
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
float crack(float x,float w){
  float span=fwidth(x)*.63+.0001;
  return 1.-smoothstep(w-span,w+span,abs(fract(x-.5)-.5));
}
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vP);
  vec2 p=vP.xz;
  float id=floor(vTile+.5);
  float tile=dot(p,vec2(.98116,.19318));
  float ripple=tex(31.,p*.159+vP.y*.077).r-.5;
  float value=1.;
  vec3 col;
  float grain=0.,wet=0.;
  vec2 matUV=vec2(0.),castUV=p/1.469;
  vec2 slabUV=castUV;
  bool face=id==1.||id==4.;
  if(id==3.){
    vec2 grid=mat2(.99982,-.018,.018,.99982)*p/1.817;
    vec3 sand=tex(37.,grid).rgb;
    matUV=grid;
    vec3 fine=tex(2.,p*.726).rgb;
    vec4 slab=closeSample(5.,slabUV,vP,N,.0032);
    fine=mix(fine,slab.rgb,.841);
    float j=max(crack(grid.x,.0037),crack(grid.y,.0037));
    float grout=max(crack(grid.x,.0118),crack(grid.y,.0118));
    col=mix(vec3(.73,.718,.663),mix(sand,fine,.483),.885)*vec3(1.047,1.039,1.021);
    // Evaluate cavities and roughness from the scan at the displaced
    // position. Colour variation is not a height map. Differentiating
    // fine aggregate at high magnification used to leave 2 px speckles.
    grain=-j*.42-grout*.24;
    value=(.962+.068*hash12(floor(grid))+.08*ripple)*(1.-.32*j-.082*grout);
  }else{
    vec2 uv=face?vec2(tile*.475,vP.y*.61):p*.514;
    vec3 worn=tex(37.,uv+.019*ripple).rgb;
    matUV=uv*.87+.181;
    vec3 rough=tex(5.,uv*.87+.181).rgb;
    vec3 fine=tex(10.,uv*.469).rgb;
    bool shore=id<=2.;
    col=mix(worn,mix(rough,fine,.53),shore?.52:.33);
    col*=shore?vec3(.918,.913,.893):vec3(1.048,1.044,1.028);
    grain=worn.g+rough.r*.62;
    float crest=min(vUv.x,1.-vUv.x);
    float edge=smoothstep(.0007,.0037+fwidth(vUv.x)*.53,crest);
    float cavity=smoothstep(-.015,.072,vUv.y);
    value=(.68+.32*edge)*(.84+.16*cavity);
    if(!face)value*=.821+.179*smoothstep(.0,.148,1.-vUv.y);
    if(shore){
      float wetLine=.238+(.38-col.g)*.427+.133*ripple;
      wet=1.-smoothstep(wetLine-.198,wetLine+.125,vP.y);
      float stain=(1.-smoothstep(.45,.675,col.g+.18*ripple))*.57+.08;
      col=mix(col,vec3(.31,.305,.29)*(.731+grain*.418),stain*(face?.82:.43));
      col=mix(col,col*vec3(.571,.694,.487),wet);
      float lichen=smoothstep(.52,.785,grain*.617+ripple*.99)*(.15+.65*wet);
      col=mix(col,vec3(.264,.337,.094),lichen);
    }
  }
  if(id==3.)col=matchScan(col,vec3(.714,.681,.617),castConcrete,.87,.65);
  col*=value*vColor;
  float d=length(cameraPosition-vP);
  float sh=visibility(vP,N);
  float nearStone=1.-smoothstep(8.,31.,d);
  vec4 micro=properties(id==3.?0.:5.,matUV);
  float gloss=mix(.481,.977,wet);
  float rough=mix(min(.86,micro.b),.313,wet);
  N=texturedNormal(vP,N,matUV,micro.xy,nearStone*(id==3.?.934:.65));
  if(id==3.&&nearStone>.0){
    vec4 grainProperties=textureGrad(reliefMap,vec3(slabUV,21.),dFdx(castUV),dFdy(castUV));
    N=texturedNormal(vP,N,castUV,grainProperties.xy,nearStone*1.21);
    rough=mix(rough,grainProperties.b,.674*nearStone);
    micro.a=mix(micro.a,grainProperties.a,.681*nearStone);
  }
  if(id==3.)rough=castRoughness(rough);
  N=surfaceNormal(vP,N,grain,nearStone*.0098);
  surfaceWeather(vP,p,normalize(vN),1.,0.,max(0.,-grain),ripple,col,N,rough,gloss);
  vec3 result=daylight(col,N,vP,sh,rough,.421+micro.a*.579,gloss);
  vec3 reflected=reflect(-V,N);
  float fres=pow(1.-sat(dot(V,N)),4.);
  result+=fres*(.019+wet*.185)*skybox(reflected);
  result+=vec3(1.,.88,.704)*pow(sat(dot(reflected,sun)),43.)*sh*(.034+wet*.23);
  gl_FragColor=vec4(distanceFog(distantPool(lampSurface(result,col,N,vP,rough,gloss),col,vP,N.y),vP),1.);
}`;

const up=[0,1,0];
function horizontal(b,x,X,z,Z,c,C,y,k,kind=3){
  b.quad([x,y,z],[X,y,Z],[X,y,C],[x,y,c],k,kind,1,1,0,0,up)
}
function face(b,x,X,z,Z,lo,hi,k,kind=4,u=0,width=1){
  const h=.011,zn=unit([Z-z,0,x-X]);
  b.quad([x,lo,z],[X,lo,Z],[X,hi-h,Z],[x,hi-h,z],k,kind,width,1,u,0,zn);
  b.quad([x,hi-h,z],[X,hi-h,Z],[X,hi,Z+h],[x,hi,z+h],
    shade(k,1.097),kind,width,1,u,0,unit([zn[0],1.07,zn[2]]));
}
function stair(b,x,X,z,Z,y,top,count,run,k){
  for(let j=0;j<count;j++){
    const lo=y+(top-y)*j/count,hi=y+(top-y)*(j+1)/count;
    const a=z+j*run,c=Z+j*run;
    face(b,x,X,a,c,lo,hi,shade(k,.87));
    horizontal(b,x,X,a+.011,c+.011,a+run,c+run,hi,k,5)
  }
}
function seatWall(b,x,X,z,Z,k){
  let low=-.421;
  for(let i=0;i<3;i++){
    const a=z+i*stepRun,c=Z+i*stepRun;
    face(b,x,X,a,c,low,seats[i],shade(k,.898),1);
    horizontal(b,x,X,a+.011,c+.011,a+stepRun,c+stepRun,seats[i],k,2);
    low=seats[i]
  }
  face(b,x,X,z+3*stepRun,Z+3*stepRun,low,deckLevel,k,1)
}
// Sample the rounded stage lip in angle space. Stop the fine subdivisions
// at the two landings so the straight seating and upper stairs can share
// the same broad stone joints as the rest of the promenade.
const arcSegments=40;
function stageApron(b,x,X){
  const angle=q=>Math.acos((center-q)/stageRadius);
  const start=angle(x),end=angle(X);
  const segment=t=>Math.round(arcSegments*t/PI);
  const left=start===0,right=end===PI;
  const n=segment(end)-segment(start)+(left||right?2:0);
  let a=x,z=arc(x);
  for(let i=1;i<=n;i++){
    // The first few centimetres at either end are almost vertical in
    // plan. Tighten those chords to match the analytic collision curve.
    const t=i/n;
    const fraction=left?t*t:right?t*(2-t):t;
    const c=i===n?X:center-stageRadius*Math.cos(start+(end-start)*fraction);
    const Z=arc(c),front=3*stepRun+.011;
    horizontal(b,a,c,waterline(a)+front,waterline(c)+front,z,Z,deckLevel,0xffffff);
    face(b,a,c,z,Z,deckLevel,topOfStairs,0xd1c6b5,4,(i-1)/n,1/n);
    horizontal(b,a,c,z+.011,Z+.011,flights[0].z,flights[0].z,topOfStairs,0xffffff);
    a=c;z=Z
  }
}
function pavingSection(b,x,X,r){
  const z=waterline(x),Z=waterline(X);
  const stone=shade(0xf8f7f5,.911+.153*r());
  seatWall(b,x,X,z,Z,stone);
  const mid=(x+X)*.5;
  const plaza=mid<64;
  if(mid<west.corner){
    const {north,upper,n,run,landing,top}=west;
    horizontal(b,x,X,z+stepRun*3+.011,Z+stepRun*3+.011,north,north,deckLevel,0xffffff);
    stair(b,x,X,north,north,deckLevel,landing,n,run,stone);
    horizontal(b,x,X,north+n*run,north+n*run,upper,upper,landing,0xffffff);
    stair(b,x,X,upper,upper,landing,top,n,run,stone);
    horizontal(b,x,X,upper+n*run,upper+n*run,40.01,40.01,top,0xffffff);
    return
  }
  const curved=plaza&&Math.abs(mid-center)<stageRadius;
  const white=0xffffff;
  let y=topOfStairs,start=flights[0].z,end=start;
  if(curved)stageApron(b,x,X);
  else{
    const a=plaza?lowerStart(x):10.22,c=plaza?lowerStart(X):10.22;
    horizontal(b,x,X,z+stepRun*3+.011,Z+stepRun*3+.011,a,c,deckLevel,white);
    if(!plaza)return;
    const {n,run}=lowerFlight;
    stair(b,x,X,a,c,deckLevel,topOfStairs,n,run,stone);
    start=a+n*run;end=c+n*run
  }
  if(mid<west.join){
    // The west cross stair runs along X. Cut a genuine opening in the
    // central slab instead of putting another surface on top of it.
    horizontal(b,x,X,start,end,west.sideFirst,west.sideFirst,y,white);
    start=end=west.sideLast
  }
  for(const f of flights){
    if(start<f.z||end<f.z)horizontal(b,x,X,start,end,f.z,f.z,y,white);
    stair(b,x,X,f.z,f.z,y,f.top,f.n,f.run,stone);
    start=end=f.z+f.n*f.run;y=f.top
  }
  horizontal(b,x,X,start,end,40.01,40.01,4.26,white);
}
// The return walls seal the edge of each landing at a change of grade.
function returnWall(b,w,x,z,Z){
  const n=Math.ceil((Z-z)/.12);
  for(let i=0;i<n;i++){
    const a=z+(Z-z)*i/n,c=z+(Z-z)*(i+1)/n;
    const l=w.altitude(x-.008,(a+c)*.5),r=w.altitude(x+.008,(a+c)*.5);
    if(Math.abs(l-r)<.005)continue;
    const lo=Math.min(l,r)-.045,hi=Math.max(l,r);
    b.quad([x,lo,a],[x,lo,c],[x,hi,c],[x,hi,a],0xddd9cc,4,1,1,0,0,[l>r?1:-1,0,0])
  }
}
// At the west end the ground mesh interpolates between 2 m samples at
// x = -24. Querying the smooth path just west of that line misses the
// actual edge. Stitch each tread and its bevel to the rendered lattice.
function westReturn(b,w){
  const {edge:x,north,upper,n,run,landing,top}=west;
  function panel(a,c,y,Y,l,L){
    // Split where the higher side changes so the cheek never folds over.
    const d=y-l,D=Y-L;
    if(d*D<0){
      const t=d/(d-D),z=a+(c-a)*t,h=y+(Y-y)*t;
      panel(a,z,y,h,l,h);
      panel(z,c,h,Y,h,L);
      return
    }
    if(Math.max(Math.abs(d),Math.abs(D))<1e-7)return;
    const low=(y,l)=>Math.min(y,l)-.012;
    b.quad([x,low(y,l),a],[x,low(Y,L),c],[x,Math.max(Y,L),c],[x,Math.max(y,l),a],
      0xddd9cc,4,1,1,0,0,[d+D>0?-1:1,0,0])
  }
  function span(a,c,y,Y){
    for(let z=a;z<c;){
      const s=2*Math.floor(z/2),end=Math.min(s+2,c);
      const h=w.altitude(x,s),slope=(w.altitude(x,s+2)-h)/2;
      const stone=t=>y+(Y-y)*(t-a)/(c-a);
      const bank=t=>h+(t-s)*slope;
      panel(z,end,stone(z),stone(end),bank(z),bank(end));
      z=end
    }
  }
  const start=waterline(x);
  function tread(z,y,end){
    span(z,z+.011,y-.011,y);
    span(z+.011,end,y,y)
  }
  for(let i=0;i<seats.length;i++)tread(start+i*stepRun,seats[i],start+(i+1)*stepRun);
  tread(start+3*stepRun,deckLevel,north);
  for(const [z,base,high,end] of [[north,deckLevel,landing,upper],[upper,landing,top,6]]){
    for(let i=0;i<n;i++)tread(z+i*run,base+(high-base)*(i+1)/n,i+1===n?end:z+(i+1)*run)
  }
}
export function shorePaving(group,w,light){
  const b=new Batch(),r=random(8473);
  const xs=[west.edge,west.corner,west.join,8,center-stageRadius,center+stageRadius,55.7,64,66.4,83.4,95.1,114.5,124.9,140.8,144];
  for(let j=1;j<xs.length;j++){
    const a=xs[j-1],d=xs[j]-a;
    const count=Math.max(1,Math.round(d/(a>=55.7?1.38:2.08)));
    for(let i=0;i<count;i++)pavingSection(b,a+d*i/count,a+d*(i+1)/count,r);
    // Preserve the seed sequence for every block east of the bandstand.
    if(a===center-stageRadius)for(let i=count;i<arcSegments;i++)r()
  }
  returnWall(b,w,64,waterline(64),40);
  returnWall(b,w,144,waterline(144),waterline(144)+9);
  westReturn(b,w);
  returnWall(b,w,west.corner,west.north,40);
  const rails=new Batch();
  westAccess(b,rails,w);
  for(const x of [center-stageRadius,center+stageRadius]){
    returnWall(b,w,x,lowerStart(x),lowerStart(x)+4.5);
    // A crosswise jump through the stage cheek can span several risers.
    for(let z=lowerStart(x)+.04;z<arc(x)+.2;z+=.126)w.circle(x,z,.061,'railing')
  }
  const handrails=rails.mesh(light.solid);
  handrails.name='West landing and cross stair rails';group.add(handrails);
  const shader=material(light.u,objVert,paving);
  const m=b.mesh(shader);m.renderOrder=-30;m.name='Granite seating steps and level promenades';
  group.add(m)
}

// Connect the upper forecourt to the path beside the Brat Stand.
// Handrail posts and the retaining cheeks are also collision geometry.
function westAccess(b,m,w){
  const {corner,join,edge,sideCount:n,sideFirst:A,sideLast:B,top}=west;
  const run=(join-corner)/n;
  for(let j=0;j<n;j++){
    const x=join-j*run,X=x-run,y=sideStairs(x-run*.5);
    const lo=sideStairs(x+.002);
    const k=shade(0xe6e3da,.979+.034*Math.cos(j*7.3));
    for(let i=0;i<4;i++){
      const a=A+(B-A)*i/4,c=A+(B-A)*(i+1)/4;
      b.quad([x,lo,a],[x,lo,c],[x,y-.011,c],[x,y-.011,a],shade(k,.827),4,1,1,0,0,[1,0,0]);
      b.quad([x,y-.011,a],[x,y-.011,c],[x-.011,y,c],[x-.011,y,a],k,4,1,1,0,0,[.707,.707,0]);
      horizontal(b,X,x-.011,a,a,c,c,y,k,5)
    }
    for(const z of [A,B]){
      const dir=z===A?-1:1;
      b.quad([X,topOfStairs-.018,z],[x,topOfStairs-.018,z],[x,y,z],[X,y,z],
        0xddd9cc,4,1,1,0,0,[0,0,dir]);
      horizontal(b,X,x,z-.092,z-.092,z+.092,z+.092,y+.024,0xc9c4b5)
    }
  }
  const tube=(u,v,r=.023)=>m.tube(u,v,r,r,0x797a74,10,0,1,true);
  function rail(a,d,y,Y,continuous=false){
    const dx=d[0]-a[0],dz=d[1]-a[1],L=Math.hypot(dx,dz),count=Math.ceil(L/1.57);
    const pos=(t,h)=>[a[0]+dx*t,y+(Y-y)*t+h,a[1]+dz*t];
    for(const h of [.51,.971])tube(pos(0,h),pos(1,h),h>.9?.026:.017);
    for(let i=0;i<=count;i++){
      const t=i/count,[x,H,z]=pos(t,0);
      tube([x,H-.05,z],pos(t,.97),.026);
      const foot=w.altitude(x,z);
      m.cyl(x,foot+.015,z,.069,.032,0x4d504a,10);
      if(!continuous)w.circle(x,z,.064,'railing')
    }
    if(continuous)for(let i=0;i<=Math.ceil(L/.145);i++){
      const [x,,z]=pos(Math.min(1,i*.145/L),0);
      w.circle(x,z,.068,'wall')
    }
  }
  // Finish the end where the three seating steps meet the older path.
  // The rail stops short of the continuous path at the top.
  const end=waterline(edge);
  rail([edge,end+.08],[edge,end+3*stepRun-.02],seats[0],deckLevel,true);
  const Z1=west.north+west.n*west.run,Z2=west.upper+west.n*west.run;
  for(const x of [edge+.024,-18,corner-.024]){
    rail([x,west.north],[x,Z1],deckLevel,west.landing,true);
    rail([x,Z1],[x,west.upper],west.landing,west.landing,true);
    rail([x,west.upper],[x,Z2],west.landing,top,true);
    if(x>corner-.2)rail([x,Z2],[x,A],top,top,true)
  }
  for(const z of [A+.028,(A+B)*.5,B-.028])rail([join,z],[corner,z],topOfStairs,top,true);
  // Short screen between the back of the side stair and the building.
  for(let z=B;z<18.6;z+=.145)w.circle(corner,z,.063,'wall')
}
