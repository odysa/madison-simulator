import {Surface as S,Part,bead,turn,rim,strand,surface,grain,mix,tau} from './snack-geometry.js';
import {citrus,herb,strawberry,chunk,cup,scoop} from './snack-garnish.js';
import {grip} from './snack-hand.js';
import {rgb} from './mesh.js';

const {cos,sin,sqrt}=Math;
const pours={
  amber:0xd06a0d,brown:0x7d300d,gold:0xe79215,pilsner:0xedaa27,farmhouse:0xd4821e,
  flight:0xe7a133,strawberry:0xe35d4a,cola:0x542313,'cold-brew':0x482519,lemon:0xffdf72,rose:0xea8b94,float:0x78411f
};
const brews={drip:0x351807,espresso:0x562206,tea:0x944110,cider:0xc66e18,
  chai:0xbb7347,cappuccino:0xaf6036,latte:0x99501d,pumpkin:0xb75b17};

function teaBag(m,r,y){
  const points=[[0,y-6,.717*r,.326],[-4,y+1.8,r-.53,.331],
    [-5.4,y+.17,r+2.31,.382],[-7.6,y-6.418,r+2.661,.362],
    [-11.614,y-31.773,r-1.742,.362]];
  strand(m,points,0xffeba7,S.linen,5);
  m.place([-12.713,y-38.86,r-2.1],[.064,-.199,.191],()=>{
    chunk(m,[0,0,0],[8.58,9.617,.44],0x17432f,S.paper,12,.008,.203);
    strand(m,[[-2.467,6.12,.464,.42],[2.436,6.12,.465,.423]],0xded8c8,S.steel,5);
    herb(m,[-1.526,-4.812,.817],9.471,[-1.571,0,-.611],0xf8d381)
  })
}

function porcelain(m){
  // Thrown red stoneware, with a white glazed interior and an unglazed foot.
  turn(m,0,0,[[-45.241,.032,.462],[-45.137,28.517,.684],
    [-44.971,30.781,.759],[-43.428,31.267,.931],[-41.398,31.466,.841],
    [-39.417,34.316,.937],[-35.667,38.473,.989],[-30.794,41.972],
    [-24.12,44.618],[-16.331,46.441],[-8.279,47.511],
    [17.511,49.978],[35.337,51.331],[42.516,51.418]],
    0xb31f1b,S.enamel,56);
  turn(m,0,0,[[42.491,51.426],[43.661,51.072],[44.382,50.176],
    [44.269,49.261],[43.744,48.462],[42.177,48.121],[24.317,46.313],
    [3.117,44.148],[-18.474,41.772],[-30.619,38.611,.872],[-34.517,33.392,.798],[-36.437,.042,.641]],
    0xfff8e7,S.enamel,56);
  rim(m,0,-44.11,0,30.27,.839,0xe7d4b9,S.paper,42,6);
  // Enter the wall nearly perpendicular so the ear stops inside the
  // stoneware even when a last sip exposes its white interior.
  const ear=[[49.557,27.811,0,9.174],[54.128,28.573,0,9.313],[60.361,32.423,0,8.484],
    [68.773,34.771,0,8.196],[76.13,32.419,0,8.043],[81.642,27.41,0,7.972],
    [84.372,18.433,0,8.011],[84.716,9.711,0,8.117],[83.816,.128,0,8.361],
    [81.116,-12.781,0,8.271],[77.517,-19.717,0,8.216],[69.472,-25.278,0,8.341],
    [59.074,-27.281,0,8.772],[49.397,-25.773,0,8.413],[44.278,-23.741,0,8.617]];
  strand(m,ear,0xb72519,S.enamel,13)
}

function coffee(m,flavor){
  const mug=flavor==='cappuccino'||flavor==='latte';
  const small=flavor==='espresso',r0=mug?41.561:small?20.36:27.517,r1=mug?48.249:small?30.46:42.118;
  const bottom=mug?-22.15:small?-33.8:-59.37,top=mug?44.21:small?36.91:63.184;
  const slope=(r1-r0)/(top-bottom),radius=y=>r0+(y-bottom)*slope;
  const level=top-(mug?6.511:small?7.89:12.36),r=radius(level)-(mug?.14:1.);
  const milky=['latte','cappuccino','chai','pumpkin'].includes(flavor);
  const espresso=flavor==='espresso',hotTea=flavor==='tea',cider=flavor==='cider';
  const band=hotTea?0x375b46:cider?0xaf3a0d:flavor==='latte'?0x1a524c:0xb01b1d;
  if(mug)porcelain(m);else cup(m,{bottom,r0,top,r1,band,tint:0xfff8e8});
  const gripY=small?-8.381:-5;
  if(!small&&!mug){
    // A crimped cardboard sleeve, separate cut ends and a folded overlap.
    const from=-40.127,to=20.713;
    const rows=[[from,radius(from)+.31,.723],[from+.44,radius(from)+1.785,.841],
      [from+1.12,radius(from)+2.137],[to-.73,radius(to)+2.01],
      [to,radius(to)+1.91,.956],[to+.024,radius(to)+.039,.724]];
    turn(m,0,0,rows,0xc69157,S.kraft,72,(p,a)=>{
      p[4]=a*36.;p[5]=p[1];return p
    });
    surface(m,2,8,0xac743f,S.kraft,(u,v)=>{
      const h=mix(from+.6,to-.331,v),a=2.592+u*.241+.026*v,r=radius(h)+2.583;
      return [r*cos(a),h,r*sin(a),.942,a*36.,h]
    },false);
    for(const h of [from+1.26,to-.66])rim(m,0,h,0,radius(h)+1.652,.488,0xd3a467,S.paper)
  }
  // Surface rings carry normalized artwork coordinates. The raised
  // meniscus and a broken crema rim stay against the inside of the cup.
  m.using(Part.float,()=>{
    const cuts=[[level-1.441,r+.14,.584],[level+.577,r+.027,.744],
      [level+.718,r-.476,.986],[level+.337,r-1.497],[level+.119,r-2.741],
      [level,r*.816],[level,r*.549],[level+.038,r*.311],[level,.021]];
    turn(m,0,0,cuts,brews[flavor],milky||espresso?S.crema:S.coffee,64,p=>{
      p[4]=p[0]/r;p[5]=p[2]/r;
      p[1]+=.133*grain(.212*p[0],.175*p[2],.017*p[1]);
      return p
    });
    for(let i=0;i<(milky?43:56);i++){
      const a=m.pick([.103,1.416,3.816,4.119,5.261])+m.random(-.202,.321);
      const q=r-m.random(1.061,milky?4.131:2.431),w=m.random(.239,.942);
      bead(m,[q*cos(a),level+.243,q*sin(a)],[w,w*.43,w],
        milky?0xf1d6a9:espresso?0xe0a15a:0xab743e,S.bubble,5,3)
    }
  });
  if(hotTea)teaBag(m,r1,top);
  return {pose:mug?'mug':'cup',hand:mug?{...grip(9.12),support:'ear'}:grip(radius(gripY)+(small?.061:2.143),slope),
    center:mug?[81.42,4.161,0]:[0,gripY,0],liquid:[bottom+5.128,level,r,slope],lip:[top,r1],
    variant:espresso?1:flavor==='cappuccino'?2:flavor==='pumpkin'?3:flavor==='chai'?4:5,
    steam:small?.611:1,small}
}

function tumbler(m,{floor,lip,radius,cup}){
  const r0=radius(floor),r1=radius(lip),tone=cup?0xeff6ff:0xe4f2f3;
  // One outer sheet, a doubled edge on the rolled lip, and the heavy
  // refracting foot are all drawn after the liquid and fingers.
  turn(m,0,0,[[floor,r0-.517,.95],[floor+2.,radius(floor+2.)],
    [lip-.713,r1-.046],[lip,r1],[lip-.061,r1-1.229],[lip-2.,r1-1.466]],
    tone,S.glass,56,(p,a)=>{
      p[4]=a*37.;p[5]=p[1];return p
    });
  rim(m,0,lip-.251,0,r1,cup?1.411:.991,0xf6fcfc,S.glass,60,8);
  rim(m,0,floor+.942,0,r0-.418,1.223,0xe3efea,S.glass,52,7);
  if(cup){
    for(let j=0;j<4;j++){
      const y=floor+14.27+j*3.941;
      rim(m,0,y,0,radius(y),.497,0xe1eef1,S.glass,48,5)
    }
    rim(m,0,lip-6.777,0,radius(lip-6.777),.564,tone,S.glass,48,5)
  }else{
    turn(m,0,0,[[floor,r0-.917],[floor+.441,r0],[floor+4.941,r0+.123],
      [floor+6.491,r0-3.471],[floor+6.881,.021]],0xcbdbcb,S.glass,48)
  }
  // A handful of large beads break the silhouette. Most condensation
  // stays in the small relief map and costs no extra vertices.
  for(let j=0;j<43;j++){
    const a=m.random(.114,3.477),y=m.random(floor+11.,lip-9.216);
    const r=radius(y)+.251,d=m.random(.467,1.328);
    bead(m,[r*cos(a),y,r*sin(a)],[d,1.311*d,d],0xf4faff,S.bead,6,4)
  }
}

function head(m,y0,y1,radius){
  const r=radius(y1)-.824;
  const cuts=[[y0-2.483,radius(y0)-1.394,.644],[y0-.573,radius(y0)-.679,.753],
    [y0+1.331,radius(y0+1.)-.612,.945],[y1-2.31,r-.153,.982],
    [y1-.668,r],[y1+.13,r-.918],[y1-.151,r-2.112],
    [y1-.457,r*.812],[y1+.431,r*.661],[y1+.481,r*.461],
    [y1+.071,r*.283],[y1+.173,.013]];
  turn(m,0,0,cuts,0xfff5da,S.foam,56,(p,a,i)=>{
    const h=grain(p[0]*.223,p[2]*.212,3.04);
    p[1]+=(i<=2?2.881:1.416)*h;
    if(i<=3){p[4]=a*39;p[5]=p[1]}
    else {p[4]=p[0];p[5]=p[2]}
    return p
  });
  for(let j=0;j<52;j++){
    const a=m.random(0,tau),s=sqrt(m.random(.01,.87)),w=m.random(.397,1.396);
    const x=s*r*cos(a),z=s*r*sin(a),h=grain(.223*x,.212*z,3.04);
    bead(m,[x,y1+.161+1.187*h,z],[w,.468*w,w],m.pick([0xfeefd0,0xfce8c0,0xfff1d9]),S.bubble,6,3)
  }
}

function iced(m,flavor,level,r){
  if(flavor==='float'){
    scoop(m,[-7.126,level+2.392,1.],25.711,0xffedc9);
    return
  }
  if(flavor!=='rose'){
    for(let i=0;i<6;i++){
      const a=i*tau/6+.266,s=.61*r,x=s*cos(a),z=s*sin(a);
      if(i===1&&flavor==='strawberry')continue;
      const w=m.random(7.673,9.218);
      m.place([x,level+m.random(-4.326,.871),z],[m.random(-.471,.711),a+.337,.531],
        ()=>chunk(m,[0,0,0],[w,w*.973,w*1.07],(flavor==='cola'||flavor==='cold-brew')?0xd6b180:0xfdf9cc,S.ice,12))
    }
  }
  if(flavor==='strawberry'){
    strawberry(m,[-3.,level+6.027,15.731],10.418,[.317,.371,-.41]);
    citrus(m,[-8.438,level+2.,-4.041],23.127,[.334,.193,.317]);
  }else if(flavor==='lemon'){
    citrus(m,[-3.381,level+2.76,-7.341],25.138,[.661,-.474,-.03]);
    herb(m,[4.633,level+2.037,1.117],21.776,[.061,-.718,-.337])
  }else if(flavor==='rose'){
    for(let i=0;i<11;i++){
      const a=2.3999*i,t=m.random(3.771,24.971);
      m.place([t*cos(a),level+.174,t*sin(a)],[0,a,0],()=>
        bead(m,[0,0,0],[m.random(1.493,3.229),.677,1.431],i%3?0xc54e6d:0xabc252,S.fruit,6,4))
    }
  }
}

function clearDrink(m,glass,{kind,flavor}){
  const beer=kind==='beer',small=flavor==='flight',cup=kind==='cold'||flavor==='gold';
  const floor=small?-45.611:-72.476,lip=small?48.121:76.215;
  const r0=small?23.53:cup?29.621:30.972,r1=small?32.11:cup?44.631:42.613;
  const slope=(r1-r0)/(lip-floor),radius=y=>r0+slope*(y-floor);
  const base=floor+(cup?4.028:7.361),level=lip-(beer?(small?16.853:23.63):16.114);
  const r=radius(level)-.966,gripY=small?-4.769:-8.716;
  tumbler(glass,{floor,lip,radius,cup});
  const color=pours[flavor];
  const cuts=[[base-.612,.11,.314],[base-.412,radius(base)-3.876,.457],
    [base+.537,radius(base)-1.36,.759],[base+2.624,radius(base+2.624)-.85],
    [mix(base,level,.481),radius(mix(base,level,.481))-.824],
    [level-2.34,r-.139],[level+.63,r],[level+.46,r-.187],[level+.028,r-.96],
    [level,r*.419],[level,.021]];
  turn(m,0,0,cuts,color,beer?S.ale:S.drink,56,(p,a,i)=>{
    if(i<8){p[4]=a*38.;p[5]=p[1]}
    else{p[4]=p[0];p[5]=p[2]}
    return p
  });
  const start=m.pos.length;
  m.using(Part.float,()=>{
    if(beer)head(m,level,lip-(small?4.11:5.417),radius);
    else iced(m,flavor,level,r)
  });
  // Let actual ice cubes, fruit and the scoop settle on the bottom
  // before the final sip. Foam is light enough to follow the surface.
  let draft=0;
  if(!beer)for(let j=start+1;j<m.pos.length;j+=3)draft=Math.max(draft,level-m.pos[j]*1000+.47);
  return {pose:'cup',draft,hand:grip(radius(gripY),slope),center:[0,gripY,0],
    lip:[lip,r1],liquid:[base,level,r,slope],variant:flavor==='rose'?1:flavor==='float'?2:0,
    foam:beer?lip-level-5.:0,wash:rgb(color),small}
}

export function pour(m,glass,item){
  return item.kind==='coffee'?coffee(m,item.flavor):clearDrink(m,glass,item)
}
