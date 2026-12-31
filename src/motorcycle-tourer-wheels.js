// Wheels, fender and the broad cast arm that holds the front wheel of the red
// touring motorcycle.
import {solid,block,rod,sweep,spun,loft,paint,plastic,metal,steel,rubber,amber,disc,tread,dial} from './motorcycle-shape.js';
import {skin,hull,thin,flop,face,both,candy,silver,dark} from './motorcycle-tourer-kit.js';
import {tourer} from './motorcycle-tourer.js';
import {TAU} from './geo.js';

// Tire outline: share of the half width and of the radius. The shader of the
// tire reads the share of the radius from uv.
const section={
  front:[[-.74,.768],[-.95,.822],[-1,.880],[-.91,.937],[-.56,.981],[0,1]],
  rear:[[-.80,.698],[-.97,.775],[-1,.860],[-.93,.925],[-.60,.978],[0,1]]};
function tire(m,{y,z,r,w},half,level){
  const line=level>1?half:thin(half,level?[0,2,3,5]:[0,2,5]),all=[...line,...line.slice(0,-1).reverse().map(([a,b])=>[-a,b])];
  const first=m.tile.length;
  spun(m,0,y,z,1,all.map(([a,b])=>[a*w,b*r]),[14,20,38][level],0x1f1f20,tread);
  for(let i=first;i<m.tile.length;i++)m.uv[2*i+1]/=r
}
export function wheel(m,hub,front,level=2){
  const {y,z}=hub,R=front?.244:.218,W=front?.050:.080,n=[14,20,38][level],fine=level>1;
  tire(m,hub,section[front?'front':'rear'],level);
  // A bright turned edge, then a dark step down to the spokes.
  const half=fine?[[W+.004,R+.006,1.06],[W+.004,R-.007,1.06],[W+.004,R-.007,.70],[.32*W,R-.027,.44]]:[[W+.004,R+.005,1],[.32*W,R-.027,.54]];
  spun(m,0,y,z,1,[...half,...half.map(([a,b,t])=>[-a,b,t]).reverse()],n,0xa8a7a4,metal);
  // Ten spokes in five close pairs that spread toward the rim.
  const at=(q,t,x)=>[x,y+q*Math.cos(t),z+q*Math.sin(t)],deep=front?.024:.034;
  const ring=(q,t,h,k)=>(fine?[[-k,-h*.5],[0,-h],[k,-h*.5],[k,h*.5],[0,h],[-k,h*.5]]:[[-k,-h*.8],[k,-h*.8],[k,h*.8],[-k,h*.8]]).map(([x,e])=>at(q,t+e/q,x));
  for(let i=0;i<10;i++){
    const a=(Math.floor(i/2)+.5)*TAU/5+(i%2?1:-1)*.166+(front?.10:.32);
    if(!level){if(i%2===0)loft(m,[ring(.05,a+.166,.026,deep*.8),ring(R-.02,a+.166,.050,deep*.6)],0x7c7c7a,metal,{caps:false});continue}
    const rows=[ring(.050,a,.0150,deep),ring(.125,a,.0125,deep*.84),ring(R-.056,a,.0170,deep*.72),ring(R-.020,a,.0440,deep*.64)];
    loft(m,fine?rows:thin(rows,[0,3]),0x737371,metal,{caps:false,crease:.7})
  }
  if(level)spun(m,0,y,z,1,[[-.074,.012],[-.072,.032],[-.030,.058],[.030,.058],[.072,.032],[.074,.012]].filter((_,i)=>fine||i%5),fine?14:6,0x6e6f6f,metal);
  const rotor=(x,outer,inner,s)=>{
    const k=[10,16,32][level];
    spun(m,x,y,z,s,[[.0025,outer],[.0025,inner]],k,0xeceeee,disc);
    if(!level)return;
    if(fine)spun(m,x,y,z,-s,[[.0025,outer],[.0025,inner]],20,0xeceeee,disc);
    // Open star that carries the disc, with a button at every point.
    const teeth=fine?10:5,out=x+s*.0045;
    // Dark behind it, so that its arms stand out.
    if(fine)spun(m,x,y,z,s,[[.0005,inner+.002],[.0005,.045]],20,0x26272a,plastic);
    for(let i=0;i<teeth;i++){
      const a=(i+.5)*TAU/teeth,q=TAU/teeth;
      face(m,[at(.050,a-.34*q,out),at(inner+.007,a-.13*q,out),at(inner+.007,a+.13*q,out),at(.050,a+.34*q,out)],[s,0,0],0x9da0a0,metal);
      if(fine)face(m,Array.from({length:6},(_,i)=>{const [X,Y,Z]=at(inner+.003,a,x+s*.0065);return [X,Y+.0085*Math.sin(i*TAU/6),Z+.0085*Math.cos(i*TAU/6)]}),[s,0,0],0x86898a,steel)
    }
  };
  if(front)both(s=>rotor(s*.084,.160,.105,s));
  else rotor(-.104,.158,.100,-1)
}

// ---- Fender, half rows from its tip back to the fork.
const arc=[
  [[0,.571,1.093],[.045,.569,1.084],[.072,.563,1.060],[.075,.561,1.054],[.078,.557,1.045]],
  [[0,.602,1.052],[.052,.598,1.044],[.082,.580,1.022],[.087,.574,1.014],[.092,.563,1.004]],
  [[0,.640,.998],[.056,.634,.990],[.088,.607,.972],[.100,.594,.962],[.106,.560,.955]],
  [[0,.671,.910],[.058,.665,.905],[.089,.636,.893],[.112,.613,.886],[.119,.512,.918]],
  [[0,.682,.810],[.060,.676,.806],[.090,.646,.800],[.119,.618,.800],[.126,.458,.815]],
  [[0,.675,.720],[.060,.669,.720],[.090,.640,.722],[.123,.611,.724],[.131,.532,.750]],
  [[0,.656,.655],[.060,.650,.657],[.088,.626,.662],[.120,.604,.668],[.130,.577,.690]]];
const leg=[[.663,.655],[.690,.601],[.777,.473],[.845,.372],[.880,.338],[.878,.306],[.852,.292],[.832,.300],[.806,.352],[.727,.434],[.639,.508],[.562,.566],[.568,.606],[.610,.650]];
const brace=[[.800,.360],[.838,.300],[.820,.280],[.742,.262],[.712,.258],[.706,.282],[.768,.306],[.782,.330],[.752,.372],[.770,.388]];
const caliper=[[.679,.400],[.720,.408],[.752,.394],[.748,.330],[.744,.250],[.700,.238],[.682,.250],[.668,.335]];
export function fork(m,level=2){
  const fine=level>1,first=m.tile.length,axle=tourer.wheels.front;
  skin(m,level?arc:thin(arc,[0,2,4,6]),candy,paint,{mid:true,along:fine?2:1,across:1,crease:.69,about:[0,.40,.83]});flop(m,first);
  if(fine)skin(m,arc.map((r,i)=>r.slice(1).map(([x,y,z])=>[x-.007,y-.007,z-(i?.002:.022)])),dark,plastic,{crease:1,about:[.3,.75,.85]});
  // The upper arm of the wheel's holder leans outward toward the top.
  const lean=([x,y,z])=>[x+Math.sign(x)*(y<.52?.010*Math.max(0,(y-.330)/.19):.010-.26*(y-.52)),y,z];
  both(s=>{
    solid(m,fine?leg:thin(leg,level?[0,2,4,6,8,10,12]:[0,3,6,9,12]),s*.094,s*.124,silver,metal,{bevel:fine?.010:0,crease:.45,place:lean});
    const out=y=>s*(.1255+(y<.52?.010*Math.max(0,(y-.330)/.19):.010-.26*(y-.52)));
    face(m,[[.655,.541],[.707,.533],[.805,.397],[.778,.405]].map(([z,y])=>[out(y),y,z]),[s,0,0],0xd08a1c,amber);
    if(!level){block(m,[s*.112,.320,.712],[.040,.155,.075],.05,0x9fa0a0,metal);return}
    if(fine){
      // A dark frame round the reflector and a slot in the fender.
      face(m,[[.645,.549],[.711,.540],[.814,.394],[.776,.396]].map(([z,y])=>[out(y)-s*.0008,y,z]),[s,0,0],0x1a1b1c,plastic);
      solid(m,brace,s*.092,s*.112,silver,metal,{bevel:.004,crease:.45})
    }
    face(m,[[.905,.578],[.880,.579],[.803,.521],[.838,.515]].map(([z,y])=>[s*(.1175+.09*(.58-y)+.05*(.88-z)),y,z]),[s,.1,0],dark,plastic);
    solid(m,caliper,s*.090,s*.132,0xa4a5a5,metal,{bevel:fine?.009:.006,crease:.45});
    dial(m,[s*.118,axle.y,axle.z],[s,0,0],fine?[[.026,-.02],[.026,.010],[.019,.014],[.017,.006],[0,.006]]:[[.024,-.02],[.024,.012],[0,.012]],fine?12:6,0xb4b5b5,metal);
    if(fine){
      for(const y of [.372,.268])dial(m,[s*.132,y,.708],[s,0,0],[[.012,0],[.011,.004],[0,.004]],8,0x7d7f80,metal);
      sweep(m,[[s*.128,.405,.700],[s*.136,.455,.676],[s*.132,.500,.650],[s*.118,.560,.590]],.0055,0x17181a,rubber,8,5);
      dial(m,[s*.114,.622,.700],[s,0,0],[[.007,0],[.006,.004],[0,.004]],6,0xb4b5b5,steel)
    }
  });
  // Joint above the wheel, and the upright that turns it.
  hull(m,[[-.128,.045],[-.060,.062],[.060,.062],[.128,.045]].map(([x,h])=>[[x,.590-h*.5,.640],[x,.590+h,.620],[x,.590+h,.575],[x,.590-h*.5,.560]]),0x9d9e9e,metal,{only:1,crease:.5});
  if(!level)return;
  if(fine)hull(m,[[.600,.600,.070,.045],[.690,.590,.045,.040],[.785,.570,.040,.030]].map(([y,z,w,d])=>[[w,y,z+d],[w,y,z-d],[-w,y,z-d],[-w,y,z+d]]),0x232426,metal,{only:1,crease:.5});
}
// The two pairs of arms behind it. They stay with the frame.
export function arms(m,level=2){
  if(level>1)both(s=>{
    for(const [y,z] of [[.770,.560],[.600,.560]])rod(m,[s*.030,y,z],[s*.125,y+.010,.440],.016,0x3a3b3e,metal,6,.020,false);
    rod(m,[s*.105,.545,.600],[s*.130,.500,.470],.015,0x3a3b3e,metal,6,.015,false)
  })
}
