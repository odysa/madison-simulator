import {Surface as S,Part,bead,ease,grain,mix,rim,strand,surface,tau,turn} from './snack-geometry.js';
import {chunk,cup,herb,scoop} from './snack-garnish.js';
import {boat,dip,fry,macaroni} from './snack-sides.js';
import {breaded} from './snack-fryer.js';
import {grip} from './snack-hand.js';
const {sin,cos,sqrt,PI}=Math;

const creamColors={
  vanilla:0xffedcd,strawberry:0xf4b0a3,cocoa:0x713b20,turtle:0xeaa665,
  blast:0xc7806d,orange:0xf5aa59,brownie:0xeec890,double:0xffdcbd,
  fudge:0xeab989,pumpkin:0xe3993f
};

function drizzle(m,p,r,dark=true){
  const colors=dark?[0x512110,0x37120b,0x61250c]:[0xbb560d,0xe78a19,0xb45b16];
  const [x,y,z]=p;
  for(let i=0;i<3;i++){
    const path=[];
    for(let j=0;j<=24;j++){
      const t=(j/24-.5)*2.544,u=(i-1)*.282+.084*sin(8.143*t+i),f=cos(u)*r;
      const w=mix(1.271,2.733,.5+.5*cos(t*13.1))*(r<24?.613:1.);
      path.push([x+f*sin(t),y+.969*f*cos(t),z+r*sin(u),w])
    }
    strand(m,path,colors[i],dark?S.chocolate:S.sauce,6)
  }
}
function whipped(m,p){
  const [x,y,z]=p,path=[];
  for(let i=0;i<=52;i++){
    const t=i/52,a=19.6*t,r=15.743*(1-t)**.816;
    path.push([x+r*cos(a),y+t*29.361,z+r*sin(a),7.428*(1-t**5)+.041])
  }
  strand(m,path,0xffedcf,S.cream,11);
  const a=x+7.462,h=y+22.431,c=z+2.687;
  bead(m,[a,h,c],[9.823,9.011,9.227],0xc6200e,S.fruit,15,8);
  strand(m,[[a,h+6.,c,.884],[a+2.,h+14.,c,.611],[a+7.,h+21.,c-.241,.622],[a+13.,h+26.,c-.677,.424]],
    0x61361a,S.wood,6)
}
function nuts(m,p,r){
  for(let j=0;j<21;j++){
    const a=j*2.399,t=m.random(.113,1.281);
    m.place([p[0]+r*sin(t)*cos(a),p[1]+.937*r*cos(t),p[2]+r*sin(t)*sin(a)],[a,t,1.126],
      ()=>chunk(m,[0,0,0],[1.794,2.13,2.542],j%3?0xc77c36:0xf5bc6e,S.pastry,6))
  }
}

export function cone(m,{flavor}){
  const color=creamColors[flavor];
  turn(m,0,0,[[-77.412,.34,.62],[-72.361,3.116,.879],[-44.9,9.621],[-19.44,15.66],[7.61,22.065],
    [26.172,26.477],[38.711,29.431],[46.245,31.72],
    [47.771,33.173],[49.712,33.633],[50.117,32.72],[50.142,31.14],[48.376,30.671,.91]],
    0xd8933e,S.wafer,48,(p,a)=>{
      p[4]=a*31.;p[5]=p[1];return p
    });
  rim(m,0,47.63,0,32.616,.778,0xeeb15f,S.wafer,42,6);
  const fold=[];
  for(let k=0;k<=25;k++){
    const y=mix(-73.,46.85,k/25),a=2.817-.59*k/25,r=20.424+.23697*y;
    fold.push([r*cos(a),y,r*sin(a),.39+.42*k/25])
  }
  strand(m,fold,0xcc7934,S.wafer,6);
  // A torn rim of ice and two melting rivulets just above the hand.
  for(const [x,end] of [[-21.,32.156],[14.46,39.08]]){
    const path=[];
    for(let i=0;i<=9;i++){
      const y=mix(57.,end,i/9),u=x+.641*sin(.581*i),r=19.91+.256*y;
      path.push([u,y,sqrt(r*r-u*u),i===9?.341:i===8?2.618:2.17])
    }
    strand(m,path,color,S.cream,7)
  }
  // First taste leaves a fresh surface lower in the wafer.
  for(const amount of [1,2])m.when(6+amount,()=>{
    const p=[.415,amount===2?67.47:54.11,-.43],r=amount===2?37.147:32.871;
    scoop(m,p,r,color,flavor==='strawberry'?17:0);
    if(flavor==='turtle'){drizzle(m,p,r);nuts(m,p,r)}
  });
  return {pose:'cone',hand:grip(17.971,.213),center:[0,-18.,0],tip:[.45,99.,11.661]}
}

function dairy(m,item){
  const f=item.flavor,c=creamColors[f],brownie=f==='brownie',bits=['orange','blast'].includes(f)?29:0;
  const special=brownie||f==='fudge'||f==='turtle';
  scoop(m,[0,-1.777,1.127],37.411,special?0x703811:c,7);
  m.when(2,()=>scoop(m,[-20.42,16.1,-1.317],31.321,
    special?0xffe4bb:f==='double'?0x7d4623:c,bits));
  m.when(3,()=>{
    const p=[19.713,18.732,2.118],r=29.837;
    scoop(m,p,r,c,bits);
    if(f==='pumpkin'||f==='turtle')drizzle(m,p,r,false);
    if(special){
      drizzle(m,p,r,true);
      if(f==='turtle')nuts(m,p,r);
      else for(let i=0;i<6;i++){
        const a=i*1.04;
        m.place([cos(a)*34.87,31.416,sin(a)*24.517],[a,.717,a*.174],
          ()=>chunk(m,[0,0,0],[7.497,8.261,7.643],0x4d1e0b,S.chocolate,6,.171,.442))
      }
    }
  });
  if(special)m.when(4,()=>whipped(m,[.174,43.216,1.66]))
}

// A spun, closed-over Momo. Pleats gather at the spiral crown and taper
// out across the filled lower half instead of continuing to the bottom.
function dumpling(m,p,r,rotation,vegetarian,dipped=false){
  m.place(p,rotation,()=>{
    const steps=[[.013,-.694],[.604,-.69],[.872,-.532],[.975,-.229],[.991,.047],
      [.896,.268],[.693,.464],[.56,.608],[.381,.744],[.297,.81],[.047,.716]];
    const skin=(u,v,i)=>{
      const a=tau*u-.834*v*v;
      const roll=cos(11*a+9*v*v),lip=ease(.24,.91,v);
      const fold=.142*lip*(roll-.225*cos(22*a+18*v*v));
      const width=r*steps[i][0]*(1.+fold);
      return [width*cos(a),r*(steps[i][1]+.072*fold),width*sin(a),.944+.111*lip*roll+.061*sin(a)]
    };
    surface(m,steps.length-1,44,vegetarian?0xe5bc76:0xf8cc84,S.pastry,skin);
    if(dipped){
      // A dab of chile oil adheres to the actual spiral ridges on one side.
      const patch=(u,v)=>{
        const s=.176+.263*u+.004*sin(4.11*v);
        const t=2.91+v*(2.46+.441*cos(11.27*u)+.197*sin(17.18*u))+.246*sin(5.62*u);
        const i=Math.floor(t),a=skin(s,i/10,i),b=skin(s,(i+1)/10,i+1);
        const thickness=.014+.026*sin(PI*v)*sin(PI*u)+.012*grain(u*4.77,v*11.,.411);
        const x=mix(a[0],b[0],t-i),z=mix(a[2],b[2],t-i);
        return [x*(1.+thickness),mix(a[1],b[1],t-i)+thickness*r*.634,
          z*(1.+thickness),.9+5.*thickness]
      };
      surface(m,6,19,0xb72f0b,S.sauce,patch,false);
      for(let i=0;i<13;i++){
        const [x,y,z]=patch(m.random(.071,.941),m.random(.1,.83));
        bead(m,[x,y+.14,z],[.76,.491,.473],i%3?0xdb5623:0xf6c870,S.seed,5,3)
      }
    }
    for(let j=0;j<7;j++){
      const a=2.399*j,t=r*m.random(.16,.5),x=t*cos(a),z=t*sin(a);
      m.place([x,r*.684,z],[a,1.11,a*.472],()=>{
        chunk(m,[0,0,0],[1.43,.961,2.131],j%2?0x56822d:0x99260b,S.leaf,6)
      })
    }
  })
}
function pasta(m,flavor){
  const noodle=flavor==='noodles';
  turn(m,0,0,[[-8.771,.01],[1.461,51.28],[13.861,54.117],[20.936,33.211],[21.118,.01]],
    noodle?0x9e4312:0xe9941a,S.cheese,28);
  for(let j=0;j<(noodle?24:27);j++){
    const a=j*2.399,r=sqrt(m.random(.014,.914))*51.427;
    const x=r*cos(a),z=r*sin(a),y=26.14-r*r*.0034;
    m.when(1+(j%3),()=>{
      if(noodle){
        const path=[],w=m.random(11.21,20.36),angle=m.random(.34,.731);
        const thick=m.random(1.611,2.373);
        for(let k=0;k<=18;k++){
          const q=k*angle+a;
          const px=x*.674+w*cos(q)+2.2*sin(q*2.+a);
          const pz=z*.724+13.26*sin(q)+2.45*cos(1.84*q);
          const height=24.56-.0034*(px*px+pz*pz)+2.17*sin(1.78*q)+1.79*(j%3);
          path.push([px,height,pz,thick])
        }
        strand(m,path,m.pick([0xcc7522,0xe69e43,0xfac360,0xde9a4b]),S.pasta,6)
      }else macaroni(m,[x,y,z],[.336*sin(a),a,.072*cos(a)],1.041);
      if(j%3===2){
        const meat=flavor==='pork'?0x8b390e:0xc56311;
        m.place([x-5.33,y+4.681,z+1.386],[0,a,.267],
          ()=>chunk(m,[0,0,0],[7.873,4.261,5.167],meat,S.barbecue,7,.184,.632))
      }
    });
    if(j%3===0){
      const h=23.371-r*r*.0022+.641*cos(3.*a);
      herb(m,[x*.82,h,z*.741],9.831,[.241,a,.19])
    }
  }
}
function soup(m){
  turn(m,0,0,[[9.321,53.411],[12.317,55.633],[11.766,51.216],[11.611,21.374],[11.821,.041]],
    0xcb5b23,S.broth,37);
  const swirl=[];
  for(let k=0;k<=42;k++){
    const a=k*.294,r=33.841-k*.69;
    swirl.push([r*cos(a),11.874,r*sin(a),1.442-.025*k])
  }
  strand(m,swirl,0xf7c582,S.sauce,5);
  for(let k=0;k<7;k++){
    const r=k*4.731,a=k*2.399;
    m.place([r*cos(a),13.511,r*sin(a)],[.821,a,.231],
      ()=>chunk(m,[0,0,0],[5.466,3.681,4.841],0xac581a,S.bread,7))
  }
  herb(m,[-7,15.773,1.627],19.067,[.19,-.617,.217])
}

// Each quadrant has a different topping. The last is also on the fork.
const riceCuts={
  'four-roast':[[0xcd5741,0x982415],[0xc28656,0x833417],[0xe8ad83,0xc47028],[0xf6cf97,0xba5322]],
  clay:[[0xc75c42,0x982415],[0x79953c,0xa6bf57],[0xc27341,0x9b4525],[0xcb6043,0x983014]],
  salt:Array(4).fill([0xf6dcad,0xf1c46c]),
  eggplant:[[0xa45c3a,0x793a24],[0xd6b07e,0x532945],[0xcca868,0x683358],[0xbc754f,0x813823]],
  breakfast:[[0x8eaf45,0xc3d66b],[0x55312a,0x382621],[0xefba4d,0xffcd53],[0xffda67,0xffec93]]
};
function riceBowl(m,cuts){
  turn(m,0,0,[[2,49],[16,54],[21,39],[22,.04]],0xfff3d6,S.inside,32);
  cuts.forEach(([flesh,skin],i)=>m.when(4-i,()=>{
    m.place([0,0,0],[0,i*PI/2,0],()=>{
      for(let j=-1;j<=1;j++)m.place([j*10,25,29-Math.abs(j)*2],[0,.2*j,.21],()=>{
        chunk(m,[0,0,0],[5,5,13],flesh,S.meat,8);
        chunk(m,[0,5,0],[5,1.8,13],skin,S.barbecue,8)
      });
      for(let j=0;j<10;j++)bead(m,[m.pick([-1,1])*(17+j%4),21,11+j*2],[1.1,.9,2],0xfff9e1,S.seed,5,3);
      herb(m,[0,33,21],8,[0,i,.1])
    })
  }))
}

function servingBowl(m,item){
  const f=item.flavor;
  cup(m,{bottom:-48.,top:23.671,r0:37.191,r1:59.238,
    tint:item.kind==='cream'?0xfff5d9:0xe1bd88,band:item.kind==='cream'?0x96151a:0x215f52});
  if(item.kind==='cream')dairy(m,item);
  else if(f==='soup')m.using(Part.broth,()=>soup(m));
  else if(f==='momo'||f==='vegetable'){
    turn(m,0,0,[[.681,52.348],[2.283,51.226],[2.384,.042]],
      0xf7e8cc,S.paper,32);
    for(let i=0;i<3;i++)m.when(i+2,()=>{
      const a=i*2.094+.861;
      dumpling(m,[29.241*cos(a),18.847,29.241*sin(a)],22.913,
        [i*.079,a,-.13],f==='vegetable')
    });
    dip(m,0,2.391,1.117,14.113,22.714,'chili')
  }else if(riceCuts[f])riceBowl(m,riceCuts[f]);
  else pasta(m,f);
  return {kind:'bowl',hand:grip(44.921,.247),center:[0,-23.741,0]}
}

function nacho(m,p,yaw){
  m.place(p,[.273,yaw,.14],()=>{
    surface(m,5,5,0xe7b147,S.crisp,(u,v)=>{
      const x=(u-.5)*34.*(1.-.994*v),z=33.*(v-.47);
      return [x,3.282*cos(.242*x)+.096*z,z,.933+.046*grain(x*.3,.147,z*.2)]
    },false);
    strand(m,[[-11.,3.,-7.,1.663],[1.336,4.887,-3.721,3.411],[7.481,3.641,-7.321,2.43]],
      0xff9814,S.cheese,5)
  })
}

function friedBasket(m,item){
  const f=item.flavor,fries=f==='fries',nachos=f==='nachos',tot=f==='tots';
  const side=boat(m,tot||f==='white');
  // Remove pieces from the top first. A layer resting on the liner
  // remains underneath every upper piece until the final pickup.
  if(fries||nachos){
    for(let k=0;k<(fries?20:17);k++){
      const tier=k<9?0:k<(fries?16:14)?1:2;
      const i=tier===0?k:tier===1?k-9:k-(fries?16:14);
      const n=tier===1?2:3;
      const x=(n===2?-30.726:-47.84)+(i%n)*29.136+2.73*cos(k*2.386);
      const z=(1-Math.floor(i/n))*(fries?17.713:14.271)+2.812*sin(1.293*k);
      const y=(fries?-1.638:-1.16)+tier*(fries?8.173:6.916)+1.426*cos(k*1.7);
      m.when(k<7?1:k<(fries?14:12)?2:3,()=>{
        if(fries){
          const len=m.random(39.417,54.184),yaw=m.random(-.548,.451);
          fry(m,[x,y,z],len,[0,yaw,1.562+.182*sin(k+.391)])
        }else nacho(m,[x,y,z],k*1.131)
      })
    }
  }else{
    for(let k=0;k<17;k++){
      const top=k>=10,i=top?k-10:k;
      const x=(top?-47.26:-56.711)+(i%(top?4:5))*21.773+1.549*sin(k);
      const z=(top?1:11.34)-(i>=(top?4:5)?top?15.27:27.19:0)+1.37*cos(k*2.41);
      const y=(top?16.112:1.521)+1.231*sin(k*1.373);
      m.when(k<7?1:k<12?2:3,()=>{
        breaded(m,[x,y,z],tot?24.437:20.321,10.244,9.72,[k*.741,k,k*1.816],tot?'tot':'curd')
      })
    }
  }
  dip(m,57.311,-8.611,11.356,20.316,28.713,fries?'chili':'ranch');
  return side
}
function cutlery(m,fork){
  // A full tang with an oiled wood grip and two exposed rivets.
  turn(m,0,0,[[-61.221,.11],[-60.321,6.347],[-57.312,9.173],[-45.336,9.88],
    [30.172,9.441],[44.217,8.723],[51.144,6.721],[52.41,.02]],0xad672e,S.wood,13);
  for(const h of [-38.,35.491])bead(m,[0,h,9.341],[2.287,2.217,.744],0xc6c5b3,S.steel,8,4);
  strand(m,[[0,47.,0,5.761,3.281],[0,63.,.39,4.46,1.912],[0,80.,-3.711,4.118,1.437],
    [0,88.,-4.217,7.363,1.661],[0,96.,-3.418,11.721,1.361]],0xc8c8be,S.steel,9);
  if(fork){
    for(let k=0;k<4;k++)strand(m,[[2.791*(k-1.5),91.,-3.996,2.983],
      [4.527*(k-1.5),99.,-3.716,1.433],[5.29*(k-1.5),123.171,1.041,.98],
      [5.378*(k-1.5),132.414,2.61,.17]],0xe2ded5,S.steel,6)
  }else{
    surface(m,7,26,0xdee2df,S.steel,(u,v)=>{
      const q=1.001-v,a=tau*u;
      return [18.81*q*cos(a),111.411+24.*q*sin(a),-6.418+8.541*q*q]
    },true,true)
  }
}
function mouthful(m,item){
  const f=item.flavor;
  if(item.kind==='cream'){
    scoop(m,[.33,113.883,11.246],17.61,creamColors[f],f==='orange'||f==='blast'?12:0);
    if(['fudge','turtle','brownie'].includes(f))drizzle(m,[.33,113.883,11.246],17.61)
  }else if(f==='soup'){
    bead(m,[.21,111.47,1.816],[17.336,22.361,2.17],0xd16625,S.broth,17,5);
    herb(m,[-4.681,104.571,4.46],10.914,[-1.476,.166,.24])
  }else if(f==='momo'||f==='vegetable'){
    dumpling(m,[.183,111.867,5.677],25.733,[1.217,.183,-.044],f==='vegetable',true);
  }else if(item.kind==='basket'){
    if(f==='nachos'){
      m.place([.416,109.3,4.174],[1.262,0,.144],()=>{
        nacho(m,[0,0,0],.381);nacho(m,[4.7,4.7,0],-.51)
      })
    }else if(f==='fries'){
      for(let i=0;i<3;i++)fry(m,[(i-1)*7.214,114.468,4.721],51.373+i*4.112,
        [.14,-.214*i,.417*(i-1)],false,4.861)
    }else{
      for(let i=0;i<2;i++)breaded(m,[(i-.5)*7.617,103.183+18.531*i,5.571],27.13,14.112,13.617,
        [.217,i,.471*i+.519],f==='tots'?'tot':'curd')
    }
  }else if(riceCuts[f]){
    const [flesh,skin]=riceCuts[f][3];
    bead(m,[0,110,3],[12,14,5],0xfff3d6,S.inside,9,5);
    chunk(m,[0,111,9],[9,11,4],flesh,S.meat,8);
    chunk(m,[0,111,13],[9,11,1],skin,S.barbecue,8)
  }else if(f==='noodles'){
    // A loose forkful, with the topmost strand trailing over the tines.
    for(let j=0;j<10;j++){
      const line=[],phase=m.random(0,tau),step=m.random(.391,.57);
      const width=m.random(10.1,17.71),depth=m.random(6.31,12.949);
      const thick=m.random(1.673,2.651),h=98.61+2.341*j;
      for(let i=0;i<=24;i++){
        const a=i*step+phase;
        const radius=width*(1.+.086*cos(2.783*a+phase));
        line.push([radius*cos(a)+1.272*sin(a*2.571+phase),
          h+6.13*sin(1.317*a+.46*j)+.326*i,depth*sin(a)+2.914+1.464*cos(2.073*a),thick])
      }
      strand(m,line,m.pick([0xe59535,0xf7ba49,0xda7b1b,0xf1b03e]),S.pasta,6)
    }
    const trailing=[];
    for(let j=0;j<=17;j++){
      const t=j/17;
      trailing.push([-5.-29.417*t+2.117*sin(9.18*t),116.-38.862*t*t+1.91*cos(4.21*t),
        10.647+4.481*sin(5.836*t),1.891-.181*t])
    }
    strand(m,trailing,0xd87317,S.pasta,7);
    m.place([7.31,115.61,13.17],[.411,-.611,.387],()=>
      chunk(m,[0,0,0],[6.17,5.41,5.812],0x994114,S.barbecue,9,.134,.517));
    herb(m,[-7.11,120.1,14.381],12.31,[-1.17,.41,.471],0x539323)
  }else{
    for(let i=0;i<7;i++)macaroni(m,[8.27*sin(i*4),98.+5.571*i,6.467+cos(i)*4.121],
      [i*.176,.312*i,.378*i]);
    m.place([1.,116.,10.171],[.341,-.087,.713],()=>
      chunk(m,[0,0,0],[9.171,8.317,6.467],0x95400f,S.barbecue,10,.227,.662))
  }
}

export function bowl(m,item){
  const fork=item.kind==='basket'||(item.kind!=='cream'&&item.flavor!=='soup');
  let side;
  m.using(Part.side,()=>{side=item.kind==='basket'?friedBasket(m,item):servingBowl(m,item)});
  cutlery(m,fork);
  m.using(Part.mouthful,()=>mouthful(m,item));
  return {pose:'spoon',hand:grip(9.831),center:[0,0,0],side,
    tip:[0,117.447,8.441],crumb:item.kind==='basket',steam:item.flavor==='soup'?.71:0}
}
