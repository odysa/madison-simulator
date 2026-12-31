// The flat six of the red touring motorcycle with its covers and pipes, the
// silver frame plates, pegs and pedals. The right cylinders sit 28 mm further
// forward than the left ones.
import {solid,block,rod,sweep,plastic,metal,steel,rubber,lamp,chrome,dial} from './motorcycle-shape.js';
import {skin,hull,thin,face,both,silver,polished,strip,coal,dark} from './motorcycle-tourer-kit.js';
import {tourer} from './motorcycle-tourer.js';
import {TAU} from './geo.js';

const ahead=s=>s>0?0:.028;
const bolt=(m,s,x,y,z,r,color=0x9a9c9e,out=.004)=>dial(m,[s*x,y,z],[s,0,0],[[r,0],[r*.85,out],[0,out]],6,color,steel);
// The black cover over three cylinders: z, half-widths and heights of a ring.
const barrel=[[.100,.336,.392,.468],[.128,.340,.370,.488],[.300,.358,.368,.491],[.440,.358,.368,.491],[.490,.350,.332,.480],[.540,.338,.302,.462],[.558,.326,.306,.452]];
// Rows of the lower cover from its upper edge down, from the rear round to the front.
const pan=[
  [[.352,.373,.118],[.356,.373,.250],[.357,.373,.360],[.355,.372,.444],[.350,.352,.466],[.334,.320,.512],[.290,.318,.528],[.150,.312,.538]],
  [[.348,.350,.112],[.352,.350,.250],[.353,.350,.360],[.350,.344,.460],[.345,.325,.485],[.334,.296,.520],[.280,.285,.538],[.140,.264,.546]],
  [[.330,.300,.128],[.336,.300,.250],[.338,.300,.360],[.336,.298,.470],[.332,.292,.500],[.322,.276,.516],[.265,.262,.533],[.125,.238,.542]],
  [[.314,.287,.142],[.318,.274,.216],[.312,.258,.290],[.300,.244,.350],[.300,.244,.440],[.290,.240,.508],[.235,.224,.524],[.105,.208,.533]],
  [[.262,.262,.274],[.256,.252,.306],[.236,.232,.352],[.220,.215,.384],[.222,.215,.440],[.222,.210,.506],[.180,.190,.518],[.085,.180,.527]],
  [[.180,.222,.380],[.176,.206,.390],[.166,.184,.402],[.156,.160,.418],[.152,.152,.450],[.148,.151,.507],[.120,.151,.514],[.065,.150,.521]]];
export function engine(m,level=2){
  const fine=level>1;
  // Dark middle of the machine, from the front wheel to the rear one.
  hull(m,[[-.43,.30,.60,.150],[-.20,.20,.62,.180],[.12,.170,.62,.195],[.30,.165,.64,.200],[.44,.165,.64,.190],[.500,.20,.56,.120]].map(([z,b,t,x])=>[[x,b+.03,z],[x,t,z],[-x,t,z],[-x,b+.03,z],[-x*.7,b,z],[x*.7,b,z]]),0x131416,plastic,{only:1});
  both(s=>{
    const d=ahead(s),f=r=>r.map(p=>p.map(([x,y,z])=>[s*x,y,z]));
    const rings=(fine?barrel:thin(barrel,level?[0,1,5,6]:[1,6])).map(([z,x,b,t])=>[[.180,b,z],[x-.014,b,z],[x,b+.022,z],[x,t-.050,z],[x-.030,t-.004,z],[x-.060,t,z],[.180,t,z]]);
    hull(m,f(rings),coal,plastic,{only:1,crease:.4});
    // Front face with the round lamp and two slots.
    const nose=(x,y,z=.5595)=>[s*x,y,z];
    if(level){
      dial(m,nose(.250,.394,.556),[s*.05,.02,1],fine?[[.041,-.004],[.041,.007],[.034,.010],[.031,.004]]:[[.041,0],[.036,.008]],fine?16:8,0x1a1b1d,plastic);
      const n=fine?16:8,ring=Array.from({length:n},(_,i)=>nose(.250+.031*Math.cos(TAU*i/n),.394+.031*Math.sin(TAU*i/n),.5605));
      face(m,ring,[0,0,1],0xffffff,lamp,([x,y])=>[.5+(x*s-.250)/.062,.5+(y-.394)/.062])
    }
    if(fine)face(m,[nose(.196,.340),nose(.300,.340),nose(.290,.326),nose(.206,.326)],[0,0,1],0x08090a,plastic);
    // Bright strip along its shoulder with three sunk bolts.
    const bar=[[.124,.500],[.132,.505],[.300,.505],[.418,.505],[.440,.500]].map(([z,t],i)=>{const k=i%4?0:.006;return [[.296,.480,z],[.300,t-k,z],[.328,t-k,z],[.352,t-.026-k,z],[.3615,.447+k,z],[.340,.440+k,z]]});
    hull(m,f(fine?bar:thin(bar,[0,4])),strip,chrome,{only:1,crease:.45});
    if(level)for(const z of [.170,.250,.332]){
      const at=(u,v,w=0)=>[s*(.3405+.0245*u+w*.72),.4905-.024*u+w*.68,z+d+v];
      face(m,[at(-.50,-.013,.0015),at(-.42,.013,.0015),at(.42,.0145,.0015),at(.95,.004,.0015),at(.95,-.004,.0015),at(.42,-.0145,.0015)],[s,1,0],0x55575a,metal);
      if(fine)dial(m,at(-.05,0,.001),[s*.72,.68,0],[[.0085,0],[.0078,.0045],[.0045,.0050],[0,.0022]],8,polished,steel)
    }
    // Painted lower cover and its dark pad.
    skin(m,f(fine?pan:thin(pan,[0,2,3,5]).map(r=>thin(r,[0,2,3,5,7]))),silver,metal,{only:1,crease:.34,about:[s*.10,.36,.30]});
    if(level){
      const [a,b,t]=s>0?[.255,.410,.340]:[.289,.444,.335],y=t-.013;
      hull(m,f([[[a+.012,t],[b-.014,t],[b,y],[b-.012,.276],[a+.012,.276],[a,y]].map(([z,v])=>[.326+(v>.3?.014:0),v,z]),[[a+.014,t-.004],[b-.016,t-.004],[b-.004,y],[b-.016,.280],[a+.016,.280],[a+.004,y]].map(([z,v])=>[.374,v,z]),[[a+.024,t-.010],[b-.026,t-.010],[b-.014,y-.004],[b-.026,.288],[a+.026,.288],[a+.014,y-.004]].map(([z,v])=>[.384,v,z])]),0x232426,plastic,{only:1,crease:.45});
    }
    // Silver head cover above it: three ribs like a V with bolts between them.
    const z0=.150+d,z1=.374+d;
    hull(m,f((level?[[z0,.012],[z0+.014,0],[z1-.030,0],[z1,.018]]:[[z0,.004],[z1,.008]]).map(([z,k])=>[[.200,.500,z],[.200,.569-k,z],[.292,.569-k,z],[.318-k,.548-k,z],[.310-k,.505,z]])),level?0x6f7173:0x8f9193,metal,{only:1,crease:.45});
    if(!level)return;
    hull(m,f([z0-.002,z1-.020].map(z=>[[.215,.566,z],[.215,.573,z],[.300,.573,z],[.320,.557,z],[.317,.549,z]])),strip,chrome,{only:1,crease:.45});
    for(let i=0;i<3;i++){
      const z=.170+.081*i+d;
      hull(m,f((fine?[[.560,.031,.282,.329],[.538,.021,.285,.333],[.503,.010,.285,.327]]:[[.560,.031,.282,.329],[.503,.010,.285,.327]]).map(([y,w,a,b])=>[[a,y,z-w],[b,y,z-w*.72],[b,y,z+w*.72],[a,y,z+w]])),strip,chrome,{only:1,crease:.5});
      if(fine&&i<2)bolt(m,s,.311,.520,z+.040,.0095,0xb9bcbe)
    }
  });
  if(!level)return;
  // Gearbox and clutch behind the cylinders, black castings.
  both(s=>{
    const b=0x2c2d30;
    dial(m,[s*.165,.415,-.045],[s,0,0],fine?[[.118,0],[.110,.018],[.078,.022],[.072,.014],[.044,.014],[.038,.026],[0,.026]]:[[.118,0],[.100,.022],[0,.022]],fine?12:7,b,metal);
    if(!fine)return;
    block(m,[s*.182,.318,.050],[.040,.060,.090],0,b,metal,.008);
    rod(m,[s*.180,.505,-.14],[s*.180,.500,.105],.028,0x3a3b3f,plastic,7);
    block(m,[s*.196,.446,.040],[.022,.050,.060],0,0x3c3e42,plastic,.006);
    block(m,[s*.186,.265,-.06],[.03,.045,.110],0,b,metal,.008);
    rod(m,[s*.188,.375,.085],[s*.188,.375,-.03],.020,0x4a4c50,metal,7)
  })
}
// ---- Three pipes on each side run under a shield into a long six-sided muffler.
const lines=[[[.199,.262],[.181,.227],[.151,.206],[.110,.194],[.030,.192]],[[.285,.256],[.269,.217],[.233,.191],[.181,.176],[.030,.174]],[[.356,.236],[.323,.194],[.276,.172],[.217,.160],[.030,.158]]];
const shield=[[.062,.151,.193,.262],[0,.150,.211,.266],[-.150,.151,.212,.272],[-.230,.166,.224,.284],[-.300,.188,.273,.300],[-.360,.206,.311,.314],[-.420,.222,.333,.324],[-.526,.243,.344,.331],[-.622,.247,.345,.333]];
export function exhaust(m,level=2){
  const fine=level>1;
  both(s=>{
    const d=ahead(s)-.028;
    if(level)lines.forEach((l,i)=>sweep(m,l.map(([z,y],k)=>[s*(k?.246-.004*i:.225),y,z+(k<4?d:0)]),fine?.0200:.0195,polished,chrome,fine?5:3,fine?6:4));
    const ring=([z,b,t,x])=>{const h=t-b;return [[x-.10,t-.12*h,z],[x-.055,t,z],[x-.012,t-.08*h,z],[x,t-.30*h,z],[x-.002,b+.30*h,z],[x-.026,b,z],[x-.10,b+.05*h,z]].map(([a,y,c])=>[s*a,y,c])};
    hull(m,(fine?shield:thin(shield,level?[0,2,4,6,8]:[0,3,5,8])).map(ring),polished,chrome,{only:1,along:fine?2:1,crease:.62});
    // Dark filling between the pipes and the middle, so the road stays hidden.
    if(level)hull(m,thin(shield,fine?[1,2,4,5,6]:[1,4,6]).map(([z,b,t,x])=>[[s*.12,b+.03,z],[s*.12,t+.02,z],[s*(x-.07),t-.03,z],[s*(x-.07),b+.03,z]]),dark,plastic,{only:1});
    // Mufflers end in a slanted mouth.
    const six=[[.158,.362],[.292,.365],[.3265,.349],[.3325,.332],[.286,.249],[.164,.249]],far=y=>-1.176-(y-.249)*.80;
    const end=(k,dz)=>six.map(([x,y])=>{const X=.247+(x-.247)*k,Y=.309+(y-.309)*k;return [s*X,Y,far(Y)+dz]});
    const tube=z=>six.map(([x,y])=>[s*x,y,z]);
    hull(m,[tube(-.600),end(1,.035)],0xcccecf,chrome,{only:1,crease:.45,caps:false});
    hull(m,fine?[end(1,.040),end(1.03,.030),end(1.02,.002),end(.90,.002)]:[end(1.02,.035),end(1.02,.004),end(.78,.004)],0xcccecf,chrome,{only:1,crease:.45,caps:false});
    if(fine)hull(m,[end(.90,.002),end(.66,.040)],0x5d5f61,chrome,{only:1,caps:false});
    face(m,end(.80,.038),[0,0,-1],0x0b0b0c,plastic);
    if(fine)for(const x of [.206,.258])dial(m,[s*x,.314,far(.314)+.036],[0,0,-1],[[.019,0],[.019,.012],[.015,.0125]],8,0x2b2b2d,metal)
  })
}

// ---- Silver plates of the frame, from the tank down to the pegs.
const arch=[[.042,.540],[.024,.566],[-.166,.567],[-.212,.535],[-.320,.420],[-.326,.357],[-.268,.279],[-.233,.248],[-.197,.238],[-.071,.236],[-.043,.255],[-.095,.290],[-.143,.309],[-.204,.385],[-.218,.414],[-.197,.447],[-.114,.516]];
const cap=[[-.214,.452],[-.296,.440],[-.314,.410],[-.317,.360],[-.268,.292],[-.232,.300],[-.205,.340],[-.222,.386],[-.228,.414]];
const seatbox=[[-.640,.350],[-.612,.424],[-.563,.432],[-.445,.470],[-.369,.472],[-.344,.392],[-.352,.342]];
const gusset=[[-.445,.446],[-.545,.440],[-.421,.507],[-.327,.539],[-.246,.540],[-.240,.505],[-.303,.462]];
export function chassis(m,level=2){
  const fine=level>1;
  both(s=>{
    solid(m,fine?arch:thin(arch,level?[0,1,2,4,5,7,9,10,13,15,16]:[1,2,4,5,7,9,13,16]),s*.172,s*.216,silver,metal,{bevel:fine?.009:0,crease:.5});
    solid(m,seatbox,s*.200,s*.292,0x9e9c99,metal,{bevel:fine?.014:0,crease:.5});
    face(m,gusset.map(([z,y])=>[s*(.236+.09*Math.max(0,-.30-z)),y,z]),[s,.2,0],0x26272a,plastic);
    if(level){
      if(fine)solid(m,cap,s*.214,s*.224,0xaaa8a5,metal,{bevel:.004,crease:.5});
      dial(m,[s*.224,.362,-.255],[s,0,0],fine?[[.023,0],[.023,.004],[.018,.006],[.017,.003],[0,.004]]:[[.023,0],[.020,.005],[0,.005]],fine?14:7,0xa5a7a8,metal);
      // Rubber pegs for the rider, black pads for the passenger.
      rod(m,[s*.200,.245,-.05],[s*.355,.250,-.05],.0105,0x8d8f91,metal,fine?7:4,.0105,fine);
      hull(m,tourer.pegs.map(([x,y,z])=>[[s*x,y-.010,z-.026],[s*x,y+.002,z-.0285],[s*x,y+.006,z],[s*x,y+.002,z+.0285],[s*x,y-.010,z+.026]]),0x18191a,rubber,{only:1,crease:.6});
      hull(m,[[[.290,.300,-.550],[.290,.340,-.545],[.290,.345,-.640],[.290,.292,-.640]],[[.345,.288,-.560],[.345,.342,-.552],[.345,.346,-.650],[.345,.286,-.650]],[[.384,.296,-.604],[.384,.338,-.600],[.384,.342,-.644],[.384,.292,-.644]]].map(r=>r.map(([x,y,z])=>[s*x,y,z])),0x1b1c1e,plastic,{only:1,crease:.5})
    }
    if(fine)for(const [z,y] of [[-.300,.424],[-.236,.424],[-.302,.364],[-.232,.312]])bolt(m,s,.223,y,z,.0055,0x8c8e90,.003)
  });
  if(!level)return;
  // Brake pedal on the right, gear pedal on the left, stand.
  sweep(m,[[-.222,.289,-.050],[-.232,.269,.005],[-.240,.250,.047],[-.250,.257,.100]],.0085,silver,metal,fine?6:2,fine?6:4);
  block(m,[-.252,.264,.098],[.034,.008,.042],-.1,silver,metal,fine?.003:0);
  sweep(m,[[.222,.289,-.050],[.240,.250,.047],[.250,.257,.100]],.008,silver,metal,fine?6:2,fine?6:4);
  if(!fine)return;
  rod(m,[.234,.262,.104],[.282,.264,.104],.0095,0x1a1b1c,rubber,7);
  sweep(m,[[.170,.200,-.100],[.184,.178,-.230],[.192,.166,-.360]],.012,0x1d1e20,metal,3,6)
}
