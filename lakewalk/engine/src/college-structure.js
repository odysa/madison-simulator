import {C,mat,half,pi,fixture,sides} from './college-frame.js';
import {height as H,central,west,east} from './college-plan.js';

// Strip lighting follows the ceiling grid, independently of the rooms'
// carpet boundaries. At the café the strips break into shorter troffers.
function alarm(m,x,z,a){
  m.side(x,z,a,()=>{
    m.box(0,2.163,.122,.132,.187,.06,0x983930,mat.gloss);
    m.box(0,2.171,.167,.081,.108,.048,C.sheet,mat.poly);
    for(const y of [2.157,2.17,2.183])
      m.box(0,y,.194,.068,.006,.009,C.satin,mat.nickel)
  })
}
function detector(m,x,z){
  m.cyl(x,H-.013,z,.095,.025,0xb9b7b0,mat.poly,10);
  m.cyl(x,H-.029,z,.061,.016,C.frame,mat.rubber,10);
  m.cyl(x,H-.049,z,.058,.028,C.sheet,mat.poly,10);
  m.cyl(x+.033,H-.066,z,.006,.006,0xb6412a,mat.bulb,5)
}
function lights(m,l,n,r,s,cafe,shift=0){
  const step=fixture/3;
  for(let x=step*(Math.ceil((l+.38)/step)+.5)+shift;x<r-.53;x+=4*step){
    const interval=cafe?3:4;
    for(let z=step*Math.ceil((n+.47)/step);z+.846<s;z+=interval*step){
      const d=Math.min(interval-1,Math.floor((s-z-.12)/step))*step;
      if(d<.829)continue;
      const v=z+d*.5,w=cafe?.584:.313;
      m.box(x,H-.014,v,w+.032,.027,d,0xada79d,mat.paint,16);
      m.box(x,H-.026,v,w,.026,d-.027,0xe4dfcf,mat.paint,16);
      m.quad([x-w*.48,H-.041,v-d*.484],[x+w*.48,H-.041,v-d*.484],
        [x+w*.48,H-.041,v+d*.484],[x-w*.48,H-.041,v+d*.484],0xfffcf3,mat.panel);
      m.lamp(x,H-.051,v,(cafe?1.524:1.32)*d,0xfff9f0,cafe?.47:.588,2,7.53)
    }
  }
}

// Rectangular floor union. Register each transition once and keep ceiling
// texture coordinates continuous at the joins. No depth bias is needed.
function slab(m,l,n,r,s,c,f){
  m.flat((l+r)*.5,0,(n+s)*.5,r-l,s-n,c,f);
  m.quad([l,H,n],[r,H,n],[r,H,s],[l,H,s],C.sheet,mat.drop,[l,n,r-l,s-n])
}
function duct(m,x,z){
  m.box(x,H-.016,z,.594,.031,.594,0xa4a09b,mat.poly,16);
  for(let i=0;i<4;i++)
    m.box(x,H-.038-.012*i,z,.486-.115*i,.021,.486-.115*i,0x9b9992+i*0x070707,mat.paint,16)
}
function surface(m,zone,list){
  m.section(zone,'Finishes · '+zone);
  for(let i=0;i<list.length;i++){
    const [l,n,r,s]=list[i];
    if(zone==='east'&&!i){
      slab(m,l,n,r,s,0xb3947c,mat.cafe)
    }else if(zone==='east'&&i===1){
      slab(m,l,n,r,15.78,0xb3947c,mat.cafe);
      slab(m,l,15.78,r,22.91,0x706971,mat.carpet);
      slab(m,l,22.91,r,s,0x655e65,mat.carpet)
    }else if(zone==='east'){
      // Follow the 45-degree vending return with an exact cut line.
      const u=l+s-n;
      m.quad([u,0,s],[r,0,s],[r,0,n],[l,0,n],0xcbb693,mat.quarry,[u,-s,r,-s,r,-n,l,-n]);
      m.quad([l,H,n],[r,H,n],[r,H,s],[u,H,s],C.sheet,mat.drop,[l,n,r,n,r,s,u,s])
    }else if(zone==='west'){
      if(i===1)slab(m,l,n,r,s,0xd2bb92,mat.quarry);
      else slab(m,l,n,r,s,i?0x64656c:0x67616a,mat.carpet)
    }else if(i===2){
      slab(m,l,n,r,15.06,0x495565,mat.carpet);
      slab(m,l,15.06,r,s,0xd1bb98,mat.quarry)
    }else if([3,4,5].includes(i)){
      slab(m,l,n,r,s,0x495565,mat.carpet)
    }else if(!i){
      slab(m,l,n,r,s,0x68625f,mat.rubber)
    }else slab(m,l,n,r,s,0xd1bb98,mat.quarry)
  }
  m.target.slabEnd=m.target.vertices;
  if(zone==='center'){
    lights(m,-4.75,23.24,4.75,32.5,true);
    lights(m,-9.71,10.22,9.94,22.96,false);
    lights(m,-5.08,.39,14.94,10.13,false);
    lights(m,-19.51,17.47,-9.71,20.98,false);
    lights(m,9.94,17.48,19.64,20.91,false);
    lights(m,-14.06,20.62,-9.74,22.98,false);
    lights(m,9.94,20.68,15,22.98,false);
    for(const [x,z] of [[-.305,5.791],[7.01,5.791],[2.133,18.59],[-5.182,11.88],[11.23,18.59]])duct(m,x,z)
  }
  if(zone==='east'){
    lights(m,19.64,.4,31,15.66,true);
    lights(m,31,4.51,41.59,15.66,true);
    lights(m,19.62,16,41.58,41.16,false);
    lights(m,28.85,41.05,41.49,50.19,true);
    for(const z of [5.79,13.097,17.982,25.297,32.612,37.487])
      for(const x of [23.471,30.785,38.1])duct(m,x,z);
    // Beam over the lowered service run.
    m.box(23.57,H-.242,7.96,.289,.484,14.934,0xd0c8bc,mat.paint,16)
  }
  if(zone==='west'){
    lights(m,-33.2,.39,-19.67,16.51,false);
    lights(m,-42.41,16.46,-24.27,33.45,false);
    lights(m,-24.22,16.91,-19.68,20.88,false);
    lights(m,-46.71,23.36,-42.4,40.57,false);
    lights(m,-42.41,33.46,-33.08,62.48,false);
    lights(m,-46.72,51.9,-42.45,59.11,false);
    for(const [x,z] of [[-31.39,5.79],[-24.08,5.79],[-31.39,13.097],[-26.51,21.646],[-41.149,28.96],[-41.149,37.48],[-41.149,54.57]])duct(m,x,z)
  }
}

// Builders working in the local X direction have their front toward +Z.
// Closed walls overlap slightly at right-angle joints. A recessed base and
// continuous head reveal make the running masonry legible from an aisle.
function wall(m,x,z,X,Z,finish=mat.block,c=C.wall){
  // Only solid, orthogonal, full-height partitions can hide an entire
  // gallery. Record the centreline with room for the reveals at each end.
  if(x===X||z===Z){
    const cross=x===X,a=cross?z:x,b=cross?Z:X;
    if(Math.abs(a-b)>.32)m.screens.push({
      cross,at:cross?x:z,lo:Math.min(a,b)+.07,hi:Math.max(a,b)-.07
    })
  }
  m.along(x,z,X,Z,w=>{
    m.box(0,H*.5,0,w+.017,H,.183,c,finish,48);
    m.box(0,.065,0,w+.019,.127,.208,C.band,mat.rubber,32);
    m.box(0,H-.051,0,w+.019,.053,.194,0xd8d2c4,mat.paint,16);
    m.block(0,0,w+.02,.208)
  })
}
function trim(m,x,y,z,w,h,c=C.frame){
  m.box(x,y,z,w,h,.104,c,mat.gloss)
}
function jamb(m,x,h=2.34,c=C.frame){trim(m,x,h*.5,0,.079,h,c)}

function gateLeaf(m,w,a){
  m.side(0,0,a,()=>{
    const d=w*.5,s=.029;
    for(const u of [s,w-s])m.box(u,1.145,0,.058,2.292,.056,C.frame,mat.gloss);
    for(const [v,h] of [[.1,.2],[1.002,.111],[2.252,.082]])m.box(d,v,0,w-.113,h,.059,C.frame,mat.gloss);
    m.pane(d,1.155,0,w-.112,2.13);
    for(const k of sides){
      m.box(w-.152,1.025,k*.066,.029,.312,.035,0xb5aaa0,mat.nickel);
      for(const y of [.878,1.173])m.box(w-.152,y,k*.037,.026,.025,.07,C.steel,mat.nickel)
    }
  })
}

// Two sets of eight glazed doors. A pair by the centre is already swung
// open in the inner set. No animation or input is needed at these leaves.
function vestibule(m,z,outside){
  m.side(0,z,0,()=>{
    const W=9.5,step=W/8;
    for(let i=0;i<=8;i++){
      const x=(i-4)*step;
      if(outside||i!==4)jamb(m,x,H);
      else m.box(x,(2.324+H)*.5,0,.079,H-2.324,.101,C.frame,mat.gloss)
    }
    for(let j=0;j<8;j++){
      const x=(j-3.5)*step;
      if(!outside&&(j===3||j===4)){
        const s=j===3?1:-1;
        m.side(x-s*(step*.5-.049),0,s===1?0:pi,()=>gateLeaf(m,step-.061,s*half))
      }else{
        const co=C.frame;
        for(const k of sides)m.box(x+k*(step*.5-.071),1.146,0,.071,2.292,.104,co,mat.gloss);
        for(const [v,h] of [[.104,.208],[1.013,.116],[2.243,.098]])trim(m,x,v,0,step-.184,h);
        m.pane(x,1.14,0,step-.186,2.282,outside);
        const u=x+(j%2?-.33:.33);
        for(const s of sides){
          m.box(u,1.077,s*.107,.028,.339,.027,0xbfb8b0,mat.nickel);
          for(const y of [.92,1.229])m.box(u,y,s*.071,.024,.024,.084,C.steel,mat.nickel)
        }
        if(j===5)m.side(x,0,pi,()=>m.ink('access',0,1.478,.019,.205,.205,mat.marker))
      }
      m.pane(x,2.784,0,step-.076,.914,outside)
    }
    trim(m,0,2.331,0,W,.081);trim(m,0,H-.048,0,W,.082)
  })
}

function exitSign(m,x,z,a){
  m.side(x,z,a,()=>{
    m.box(0,H-.196,0,.439,.239,.09,0x9a9080,mat.poly);
    m.ink('exit',0,H-.196,.047,.41,.218,mat.lit);
    m.side(0,0,pi,()=>m.ink('exit',0,H-.196,.047,.41,.218,mat.lit));
    m.box(0,H-.043,0,.039,.087,.054,C.steel,mat.nickel)
  })
}

// Main study room and collection portals. The number is visible on the
// hall side transom. Slim borrowed lights remain clear around the opening.
function entrance(m,x,z,X,Z,name,width){
  m.along(x,z,X,Z,w=>{
    const end=w*.5,halfOpen=width*.5;
    const a=end-halfOpen;
    for(const s of sides){
      jamb(m,s*(end-.039),H);
      jamb(m,s*halfOpen,2.43);
      if(a>.11)m.pane(s*(end+halfOpen)*.5,1.196,0,a-.072,2.404)
    }
    trim(m,0,2.419,0,w,.088);
    trim(m,0,H-.048,0,w,.094);
    if(w>1){
      m.pane(0,2.805,0,w-.121,.697);
      m.ink(name,0,2.731,.014,Math.min(1.5,w-.15),.299,mat.marker)
    }
    exitSign(m,end-.432,.572,half)
  })
}

function utility(m,x,z,a,name,w=1.109,fire=false){
  m.side(x,z,a,()=>{
    const h=2.22;
    m.box(0,h*.5,.112,w+.139,h+.065,.073,fire?0x27272a:C.band,mat.gloss);
    if(name==='elevator'){
      for(const s of sides){
        m.box(s*w*.25,h*.5,.16,w*.5-.012,h-.023,.051,0x9d9e9b,mat.nickel);
        m.box(s*(w*.5+.058),h*.5,.147,.106,h+.06,.102,C.steel,mat.nickel)
      }
      m.box(0,2.312,.137,w+.218,.193,.106,0x939696,mat.nickel);
      m.box(0,2.312,.19,.32,.131,.027,C.dark,mat.gloss);
      m.box(0,2.312,.206,.018,.081,.011,0xf5935b,mat.bulb);
      m.box(-w*.5-.214,1.202,.133,.137,.38,.05,0x999995,mat.nickel);
      for(const s of sides){
        m.rod([-w*.5-.214,1.202+s*.084,.161],[-w*.5-.214,1.202+s*.084,.184],.032,C.dark,mat.gloss,10,true)
      }
      m.ink(name,.133,1.633,.19,.381,.158);
      m.block(0,.128,w+.211,.215);
      return
    }
    const c=fire?0x2c3033:0xa58158;
    for(const s of fire?sides:[0]){
      const u=w*s*.25,t=s?w*.5:w;
      m.box(u,h*.5,.15,t-.014,h-.018,.045,c,fire?mat.paint:mat.grain);
      if(fire){
        m.box(u,2.714,.129,t-.004,1.029,.044,0x242426,mat.paint);
        m.box(u,1.62,.176,.167,.557,.017,0x525a60,mat.gloss);
        m.box(u,1.62,.192,.124,.516,.015,0x252629,mat.gloss)
      }
      m.box(u,.138,.176,t-.032,.224,.023,C.steel,mat.nickel);
      const X=s?u:(w*.5-.123);
      if(fire)m.box(X,.992,.212,t*.77,.054,.073,C.sheet,mat.nickel);
      else{
        m.box(X,.996,.202,.101,.198,.046,C.iron,mat.gloss);
        m.box(X-.055,.996,.251,.176,.027,.034,C.satin,mat.nickel)
      }
    }
    if(name)m.ink(name,0,1.56,.176,Math.min(.417,w*.442),.173);
    if(fire)exitSign(m,0,.21,0);
    if(!fire){
      m.box(-w*.5-.255,1.49,.119,.224,.233,.049,C.band,mat.poly);
      m.ink('access',-w*.5-.255,1.49,.146,.187,.191)
    }
    m.block(0,.128,w+.124,.215)
  })
}

function post(m,x,z,coat,r=.462){
  m.post(x,z,r+.018);
  m.cyl(x,H*.5,z,r,H,coat,mat.column,22,false);
  m.cyl(x,.074,z,r+.013,.148,C.band,mat.rubber,18,false);
  m.box(x,.162+H*.46,z+r,.028,H-.2,.033,coat,mat.gloss);
  m.box(x,.334,z+r+.012,.109,.158,.054,C.sheet,mat.poly);
  for(const y of [.305,.36])m.box(x,y,z+r+.048,.057,.019,.017,0x343135,mat.poly)
}

// Exterior window. Deep stone spandrels, fin walls and heater cabinets
// below the glass. The low transom gives a seated view over the lake.
function ribbon(m,x,z,X,Z,layout,y0=.716){
  m.along(x,z,X,Z,w=>{
    const wall=.472;
    const spacing=10.52,panels=layout||Math.max(1,Math.round(w/spacing));
    const step=w/panels,head=3.139;
    m.box(0,y0*.5,.036,w,y0,.419,0xbaac99,mat.block,32);
    m.box(0,y0-.01,.141,w,.063,.391,0x9a8572,mat.speckle);
    m.box(0,H-.046,0,w,.092,.208,0x595453,mat.gloss);
    m.block(0,.099,w,.348);
    for(let j=0;j<panels;j++){
      const p=(j+.5)*step-w*.5;
      const open=step-wall;
      const n=Math.max(2,Math.round(open/1.649));
      for(const s of sides){
        const A=p+s*step*.5;
        if(s<0||j===panels-1){
          m.box(A,H*.5,.079,wall,H,.633,C.wall,mat.block,48);
          m.block(A,.079,wall,.633)
        }
      }
      for(let k=0;k<n;k++){
        const width=open/n,u=p+(k+.5)*width-open*.5;
        m.pane(u,(y0+head)*.5,0,width+.004,head-y0+.008,true);
        if(k)m.box(u-width*.5,(y0+head)*.5,.019,.043,head-y0,.107,C.frame,mat.gloss);
      }
      for(const s of sides)m.box(p+s*(open*.5-.034),(y0+head)*.5,.021,.079,head-y0,.154,C.frame,mat.gloss);
      for(const [y,h] of [[y0+.04,.079],[head-.061,.127],[head-.712,.031]])
        m.box(p,y,.012,open,h,.091,C.frame,mat.gloss);
      m.box(p,2.989,.133,open-.09,.16,.084,0xb5aca0,mat.paint);
      m.box(p,2.901,.148,open-.121,.025,.093,0x887f76,mat.gloss);
      for(const k of [0,1]){
        const x=p+open*.5-.108-k*.027;
        m.box(x,2.155,.151,.004,1.514,.006,0x857a69,mat.poly);
        m.box(x,1.42,.151,.017,.096,.011,C.sheet,mat.poly)
      }
      const heaterWidth=open-.29,units=Math.ceil(heaterWidth/2.145);
      m.box(p,.304,.267,heaterWidth,.571,.211,0x4d4743,mat.paint);
      m.box(p,.588,.291,heaterWidth,.041,.18,C.band,mat.cap);
      for(let i=0;i<units;i++){
        const u=p+(i-(units-1)*.5)*heaterWidth/units;
        m.box(u,.351,.379,heaterWidth/units-.011,.432,.028,0x6f6257,mat.poly)
      }
      m.block(p,.321,heaterWidth,.171)
    }
  })
}

function arch(m){
  m.section('center','College Library · main doors');
  vestibule(m,32.46,true);
  vestibule(m,28.57,false);
  exitSign(m,-.33,28.24,pi);
  for(const s of sides){
    const l=s*4.75,r=s*(s===1?15.04:14.04);
    wall(m,l,22.94,l,32.46);
    wall(m,l,22.94,r,22.94);
    wall(m,r,22.94,r,20.56);
    utility(m,s*11.713,22.94,pi,null,1.933,true);
    post(m,4.72*s,22.73,C.post,.527)
  }
  wall(m,-14.04,20.56,-24.25,20.56);
  utility(m,-20.669,20.56,pi,'elevator',1.485);
  wall(m,-19.65,16.84,-14.04,16.84);
  wall(m,-14.04,16.84,-14.04,17.54);
  wall(m,-14.04,17.54,-9.63,17.54);
  wall(m,-9.63,17.54,-9.63,9.64);
  wall(m,-9.63,9.64,-5.05,9.64);
  wall(m,-5.05,9.64,-5.05,.39);
  wall(m,14.97,.39,14.97,11.81);
  wall(m,14.97,11.81,9.93,11.81);
  wall(m,9.93,11.81,9.93,17.54);
  wall(m,9.93,17.54,15.04,17.54);
  wall(m,15.04,17.54,15.04,17.22);
  wall(m,15.04,17.22,19.62,17.22);
  wall(m,15.04,20.56,19.62,20.56);
  utility(m,-7.686,9.64,0,'office');
  utility(m,-17.5,16.84,0,'restrooms');
  utility(m,17.31,17.22,0,'restrooms');
  utility(m,-12.51,17.54,0,'allGender');
  utility(m,12.47,17.54,0,'allGender');
  alarm(m,10.014,22.94,pi);
  alarm(m,-13.475,22.94,pi);
  alarm(m,14.496,17.54,0);
  alarm(m,14.97,9.05,half);
  detector(m,-1.37,18.6);
  detector(m,5.79,11.886);
  detector(m,.97,25.908);
  ribbon(m,-5.05,.39,14.97,.39,2);
  for(const x of [-4.79,4.74,12.83]){
    if(x<10)post(m,x,14.774,C.post);
    post(m,x,6.95,C.post)
  }
}

function eastern(m){
  m.section('east','Open Book · envelope');
  wall(m,19.62,.39,19.62,17.22);
  wall(m,19.62,20.56,19.62,41.04);
  entrance(m,19.62,17.22,19.62,20.56,'room1250',2.74);
  ribbon(m,19.62,.39,31,.39,1);
  wall(m,31,.39,31,4.51);
  wall(m,31,4.51,41.58,4.51);
  ribbon(m,41.58,4.51,41.58,41.04,4,.815);
  wall(m,41.58,41.04,41.58,50.27);
  wall(m,41.58,50.27,28.85,50.27);
  wall(m,28.85,50.27,19.62,41.04);
  wall(m,22.86,41.04,38.76,41.04);
  alarm(m,19.62,16.651,-half);
  alarm(m,19.62,21.009,-half);
  alarm(m,25.556,41.04,pi);
  detector(m,25.181,16.65);
  detector(m,34.461,10.682);
  detector(m,25.18,30.78);
  detector(m,39.10,44.129);
  utility(m,22.07,43.49,-pi*.75,null,1.476,true);
  for(const x of [23.58,32.48,40.249]){
    for(const z of [6.977,14.775,23.11,31.38,39.481]){
      if(x===40.249&&z===6.977)continue;
      post(m,x,z,z<20?0xd1cfc8:0xe2d8c6,(z<20?.431:.413))
    }
  }
}

function western(m){
  m.section('west','Main Collection · envelope');
  ribbon(m,-33.21,.39,-19.65,.39,1);
  wall(m,-19.65,.39,-19.65,16.84);
  wall(m,-33.21,.39,-33.21,16.43);
  utility(m,-33.21,14.61,-half,'instruction',1.667);
  wall(m,-33.21,16.43,-42.42,16.43);
  wall(m,-42.42,16.43,-42.42,23.35);
  wall(m,-42.42,23.35,-46.72,23.35);
  ribbon(m,-46.72,40.52,-46.72,23.35,2,.932);
  wall(m,-46.72,40.52,-42.42,40.52);
  ribbon(m,-42.42,51.87,-42.42,40.52,1,.899);
  wall(m,-42.42,51.87,-46.72,51.87);
  ribbon(m,-46.72,59.26,-46.72,51.87,1,.916);
  wall(m,-46.72,59.26,-42.42,59.26);
  wall(m,-42.42,59.26,-42.42,62.46);
  ribbon(m,-33.07,62.46,-42.42,62.46,1);
  wall(m,-33.07,62.46,-33.07,33.42);
  for(const z of [37.21,47.301,55.119])utility(m,-33.07,z,half,'office');
  wall(m,-33.07,33.42,-24.25,33.42);
  wall(m,-24.25,33.42,-24.25,20.56);
  utility(m,-28.93,33.42,pi,'office');
  entrance(m,-24.25,20.56,-24.25,16.43,'room1191',2.86);
  entrance(m,-24.25,16.43,-19.65,16.43,'room1193',2.84);
  wall(m,-33.21,16.43,-24.25,16.43);
  alarm(m,-33.21,13.101,-half);
  alarm(m,-24.25,21.367,half);
  alarm(m,-33.07,60.21,half);
  detector(m,-29.083,11.886);
  detector(m,-26.51,20.419);
  detector(m,-38.711,33.217);
  detector(m,-37.49,52.117);
  for(const x of [-24.31,-31.76])for(const z of [6.94,14.774])post(m,x,z,C.red,.444);
  for(const x of [-31.76,-40.418])for(const z of [23.118,31.362])post(m,x,z,C.red,.453);
  for(const z of [39.478,47.29,55.13])post(m,-40.418,z,C.red,.453)
}

export const shell=[
  m=>surface(m,'center',central),arch,
  m=>surface(m,'east',east),eastern,
  m=>surface(m,'west',west),western
];
