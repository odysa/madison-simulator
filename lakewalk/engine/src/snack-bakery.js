import {Surface as S,bead,ease,flake,grain,mix,rim,strand,surface,tau,turn} from './snack-geometry.js';
import {rgb} from './mesh.js';
import {chunk,herb} from './snack-garnish.js';
import {wrap} from './snack-sides.js';
import {breaded} from './snack-fryer.js';
import {grip} from './snack-hand.js';

const {cos,sin,sqrt,pow,max,abs}=Math;

function bread(m,upper,topped){
  const profile=upper?
    [[22.82,.04,.476],[22.83,48.91,.627],[23.146,53.49,.861],
      [24.93,55.116,1.072],[28.94,55.983,1.11],[34.67,54.477,1.041],
      [41.725,51.562,1.022],[48.774,46.044,.993],[53.96,37.916,.976],
      [57.344,26.638,.919],[59.726,13.441,.882],[60.122,.041,.89]]:
    [[-49.21,.064,.537],[-49.017,41.641,.827],[-47.812,47.917,.957],
      [-42.728,52.674,1.044],[-37.561,54.457,1.047],[-31.042,55.206],
      [-29.414,54.417,.912],[-29.471,46.134,.715],[-29.621,.074,.417]];
  turn(m,0,0,profile,0xd5852f,S.bun,44,(p,a)=>{
    const f=grain(p[0]*.051,p[1]*.147,p[2]*.053);
    p[0]+=1.946*f;p[2]+=.822*f;p[1]+=1.426*f;
    p[3]=(p[3]??1)*(1.+.062*f);
    p[4]=p[0];p[5]=p[2];return p
  });
  if(!topped||!upper)return;
  for(let i=0;i<97;i++){
    const d=m.random(.047,1.),a=2.399*i;
    const r=d*46.413;
    const x=r*cos(a),z=r*sin(a);
    const h=60.149-7.172*d*d-4.474*d**5;
    const y=h+1.36*grain(x*.051,h*.147,z*.053);
    const size=m.random(.917,1.657);
    m.place([x,y+.132,z],[.538*d*sin(a),1.721*i,-.538*d*cos(a)],
      ()=>bead(m,[0,0,0],[size,.467,.66],m.pick([0xf4d89b,0xf6db97,0xffe6ae]),S.seed,6,4))
  }
}

function bagel(m,y,top){
  const bend=(u,v)=>{
    const a=tau*u,b=tau*v;
    const r=34.4+18.228*cos(b);
    const f=.92*sin(5*a)+.662*cos(7*a)+.731*cos(13*a+2*b);
    return [(r+.824*f)*cos(a),y+15.41*sin(b)+f,(r+.832*f)*sin(a),.954+.086*sin(b),a*35.,b*16.]
  };
  surface(m,16,42,0xcd7f2c,S.bread,bend);
  if(top)for(let i=0;i<231;i++){
    const u=i*.381966,v=m.random(.053,.447),[x,h,z]=bend(u,v);
    const n=[cos(tau*u)*cos(tau*v),sin(tau*v),sin(tau*u)*cos(tau*v)];
    const w=m.random(.619,1.362);
    flake(m,[x,h,z],n,w,w*.59,.578,i*3.417,m.pick([0xf1d189,0x34211b,0x301b0d,0xe0bc86,0xa7540d]),S.seed)
  }
}

function patty(m){
  const points=[[-21.771,.01,.57],[-21.213,42.611,.672],[-20.916,50.337,.816],
    [-17.314,53.146,.989],[-14.271,54.992,.956],[-8.441,54.638],
    [-5.046,53.342],[-1.841,52.21,.883],[.117,48.913,.673],[.411,.04,.713]];
  turn(m,0,0,points,0x824320,S.patty,52,(p,a)=>{
    const h=grain(p[0]*.383,p[1]*.183,p[2]*.371);
    p[0]+=2.13*h;p[1]+=2.392*h;p[2]+=1.926*h;
    p[3]*=1.+.213*h;p[4]=a*54.;p[5]=p[1];
    return p
  });
  for(let i=0;i<123;i++){
    const a=m.random(0,3.88),h=m.random(-18.,-4.),r=m.random(.761,2.419);
    flake(m,[53.96*cos(a),h,53.746*sin(a)],[cos(a),0,sin(a)],r,.761*r,m.random(.873,1.936),a*27.,
      m.pick([0x65240d,0x7a3216,0x974c22,0x512110]),S.patty)
  }
}

function cheddar(m,y,angle,color,drop){
  m.place([0,y,0],[0,angle,0],()=>{
    const h=(u,v,offset=0)=>{
      const x=mix(-47.721,47.721,u),z=mix(-47.063,47.063,v),r=Math.hypot(x,z);
      const bend=ease(44.3,69.6,r),t=grain(.093*x,.116*z,y)*1.742;
      const run=.903+.301*grain(x*.161,4.91,z*.117)+.152*cos(.114*x+.313*z);
      return [x*(1-.127*bend),.132+t-drop*bend*run+offset,z*(1-.119*bend),.964+.056*t,x,z]
    };
    surface(m,12,14,color,S.cheese,(u,v)=>h(u,v),false);
    surface(m,12,14,color,S.cheese,(u,v)=>h(u,v,-1.727),false,true);
    // A little runoff gathers where the hot square falters over the patty.
    if(drop>9)for(const [u,v,d] of [[.076,1,6.19],[.957,1,5.17],[0,.896,3.83]]){
      const [x,y,z]=h(u,v,-.773);
      const edge=[0,.261,.624,.819,.956,1.],radius=[1.47,1.61,1.917,1.611,.938,.089];
      strand(m,edge.map((f,i)=>[x*(1.+.049*f),y+.39-f*d,z*(1.+.061*f),radius[i]]),color,S.cheese,7)
    }
    for(const s of [0,1]){
      surface(m,1,14,color,S.cheese,(u,v)=>h(u,s,-1.727*v),false,s===1);
      surface(m,1,12,color,S.cheese,(u,v)=>h(s,u,-1.727*v),false,s===0)
    }
  })
}

function lettuce(m,y){
  for(let i=0;i<9;i++){
    const start=i*tau/9-.119,phase=m.random(0,tau),n=m.random(53.461,61.612);
    const leaf=(u,v)=>{
      const a=start+u*1.031;
      const fold=sin(7.734*u+phase)+.512*cos(27*u+.32*v)+.184*sin(43*u+phase);
      const r=mix(22.,n+fold*3.221,v);
      const h=y+3.718*fold*v-6.18*v**6+1.621*sin(18*v+phase+u);
      return [r*cos(a),h,r*sin(a),.657+.294*v+.122*fold,2*u-1,v]
    };
    surface(m,7,14,m.pick([0x54932d,0x508715,0x71a12b,0x8aaa3a]),S.leaf,leaf,false,true)
  }
}

function tomato(m,y){
  for(const a of [0,2.083,4.176]){
    const r=31.231,p=[24.938*cos(a),y,24.938*sin(a)];
    m.place(p,[.041*sin(a),a,.064*cos(a)],()=>{
      turn(m,0,0,[[-2.468,.07,.591],[-2.31,r-1.818],[-1.612,r-.231],[2.,r],
        [2.427,r-1.134],[2.227,.053,.773]],0xcd2110,S.tomato,19)
    })
  }
}
function onions(m,y){
  for(let k=0;k<4;k++){
    const a=.681+1.571*k;
    m.place([26.573*cos(a),y+cos(a),26.971*sin(a)],[.067,a,-.079],()=>{
      rim(m,0,0,0,27.39,2.071,0x962048,S.onion,21,6,22.893);
      rim(m,0,.473,0,25.94,1.901,0xf2b2ba,S.onion,21,5,21.719)
    })
  }
}

function pickle(m,x,y,z,a){
  m.place([x,y,z],[.161,a,.06],()=>{
    const ripple=(p,t)=>{p[1]+=.721*sin(.851*p[0]+.313*p[2]);return p};
    turn(m,0,0,[[-2.491,.01,.831],[-2.226,15.661],[-1.021,16.411],
      [1.617,16.641],[2.232,15.438],[2.314,13.961]],0x656f16,S.pickle,22,ripple);
    turn(m,0,0,[[2.29,14.771],[2.337,10.89],[2.337,6.762],[2.337,.034]],0xa8ad3a,S.pickle,22,ripple)
  })
}

function bacon(m,y){
  for(let i=0;i<3;i++)m.place([0,y+i*.961,4.44*i],[0,i*.951,.075],()=>{
    surface(m,4,21,0xb44724,S.barbecue,(u,v)=>{
      const x=113.*(u-.5),z=(v-.5)*17.4;
      const h=1.74*sin(25.471*u+.3*v)+2.641*cos(13.512*u)+1.816*cos(v*5.381+u);
      return [x,h,z,v===.25?rgb(0xf8c488):.871+.082*h]
    },false)
  })
}
function pulledPork(m){
  bead(m,[0,-5.,0],[52.,23.234,52.],0x8b3514,S.barbecue,25,10);
  for(let j=0;j<79;j++){
    const a=j*2.394,h=m.random(-18.11,12.41),r=m.random(47.721,54.532),points=[];
    for(let i=0;i<6;i++){
      const t=a+.137*i;
      points.push([r*cos(t),h+1.413*sin(2*i+j),r*sin(t),i===5?.873:m.random(1.711,3.972)])
    }
    strand(m,points,m.pick([0x863a16,0xb44711,0xcc7544,0x712814]),S.barbecue,5)
  }
  for(let i=0;i<37;i++){
    const a=i*2.398;
    m.place([48*cos(a),16.721+2.792*sin(4*i),48*sin(a)],[.337*cos(i),1.481*a,.13*sin(a)],
      ()=>chunk(m,[0,0,0],[11.19,1.653,2.691],i%4?0xe7df9c:0xe88229,S.onion,6,.047,.432))
  }
}

function pressed(m,y,top){
  m.place([0,y,0],[0,-.257,.011],()=>{
    chunk(m,[0,0,0],[55.173,13.942,38.657],0xbd7730,S.bread,32,.061,.264);
    if(!top)return;
    for(let i=0;i<7;i++){
      const k=(i-3)*13.3;
      const pts=[];
      for(let j=0;j<=8;j++){
        const x=k+.914*(j-4),z=(j-4)*8.;
        const h=13.721-1.41*(abs(z)/32.)**6-1.14*(abs(x)/42.)**6;
        pts.push([x,h,z,1.631])
      }
      strand(m,pts,0x633413,S.char,6)
    }
  })
}

export function burger(m,{flavor}){
  const breakfast=flavor==='bagel',toast=flavor==='panini',pork=flavor==='pork';
  const chicken=flavor==='chicken'||flavor==='hot'||toast;
  if(breakfast)bagel(m,-36.284,false);
  else if(toast)pressed(m,-34.421,false);
  else bread(m,false,false);
  if(pork)pulledPork(m);
  else if(breakfast){
    bacon(m,-15.272);
    cheddar(m,-9.711,.672,0xf0a515,6.42);
    bead(m,[0,5.641,0],[50.728,13.348,48.633],0xffecb4,S.cheese,26,8,
      (p,x,y,z)=>{p[1]+=2.537*grain(6*x,y,6*z);return p});
    bacon(m,18.18)
  }else{
    lettuce(m,-24.83);
    tomato(m,-20.33);
    if(chicken){
      for(let i=0;i<3;i++)
        breaded(m,[0,-4.117+(i%2)*4.237,(i-1)*31.671],i===1?114.:96.,
          17.981,16.737,[.088,.06,1.571+.046*(i-1)],flavor==='hot'?'wing':'chicken')
    }else patty(m);
    if(!chicken||toast){
      cheddar(m,toast?12.431:1.641,.272,0xfbe299,9.71);
      if(!toast)cheddar(m,4.346,-.716,0xffa61f,13.273)
    }
    if(flavor==='melt'||flavor==='pub')bacon(m,9.453);
    if(flavor==='wisconsin')for(let i=0;i<8;i++){
      const a=i*tau/8;
      breaded(m,[42.611*cos(a),11.941,42.611*sin(a)],19.167,11.34,10.667,[.27,a,.811],'curd')
    }
    onions(m,12.177);
    for(let i=0;i<5;i++){
      const a=i*tau/5+.32;pickle(m,36.17*cos(a),17.773,37.931*sin(a),a)
    }
  }
  turn(m,0,0,[[15.848,.04,.674],[15.699,46.1],[17.186,51.937],
    [23.189,50.376],[24.1,.073]],toast?0x60902f:0xffedbd,S.sauce,44,(p,a)=>{
    p[1]+=(1.19*sin(6*a)+.994*cos(17*a))*ease(.02,45.,Math.hypot(p[0],p[2]));return p
  });
  if(breakfast)bagel(m,33.441,true);
  else if(toast)pressed(m,33.316,true);
  else bread(m,true,!pork);
  wrap(m,{bottom:-49.711,top:-23.621,r0:52.216,r1:63.32,depth:toast?.884:1.,
    lean:4.283,cut:8.327,green:pork||toast,square:toast?.531:1.});
  return {pose:'bun',hand:grip(55.781,.03,toast?'toast':breakfast?'bagel':'bun'),center:[0,-18.416,0],
    tip:[-12.14,17.266,49.844],crumb:true}
}

function sausage(m,style){
  const red=style==='red',garden=style==='garden';
  const meat=garden?0x9c522b:red?0x9f3514:0xb6531c;
  for(const s of [-1,1]){
    const q=red?s*8.8:0.,w=red?8.748:15.635;
    bead(m,[q,32.411,9.117],[w,93.682,15.876],meat,S.sausage,21,22,(p,x,y,z,u)=>{
      const d=pow(max(.000001,1.-y*y),.146)/max(.01,sqrt(1-y*y));
      p[0]=q+x*w*d+1.129*sin(y*4.318);p[2]=9.117+z*15.876*d+1.48*cos(y*6.71);
      p[3]=.886+.147*z+.087*grain(x*2,y*5,z);
      p[4]=u*tau*w;p[5]=p[1]; return p
    });
    if(!red)break
  }
  const sauce=[];
  for(let i=0;i<=58;i++){
    const v=i/58,y=mix(-12.,105.172,v);
    const x=9.377*sin(v*(red?32.441:36.465)+1.021)+.877*cos(9*v);
    const t=(y-32.411)/93.682,f=pow(max(.001,1-t*t),.146);
    const across=red?sqrt(x*x+1.84)-8.91:x-1.129*sin(t*4.318);
    const z=sqrt(max(.13,1.-(across/((red?8.748:15.635)*f))**2));
    const h=9.117+15.876*z*f+1.48*cos(t*6.71);
    sauce.push([x,y,h+.81,(i===0||i===58)?.47:1.566+.287*cos(i)])
  }
  strand(m,sauce,0xfec116,S.sauce,7);
  for(let i=0;i<54;i++){
    const x=(i%2?1:-1)*m.random(12.871,17.441);
    m.place([x,m.random(-14.,101.162),m.random(14.991,20.529)],[.607,i,.61],
      ()=>chunk(m,[0,0,0],[2.377,2.581,1.816],i%3?0xf4e6b6:0x699627,S.onion,6))
  }
}

function pocket(m){
  for(let i=0;i<3;i++)breaded(m,[i===0?13.:i===1?-12.:0,62.+13.184*i,2.39*i],
    72.,13.383,12.99,[.144,i*.31,.138*i-.221]);
  for(let k=0;k<8;k++)herb(m,[.7*(k-4),78.+3.*k,-7.417],28.313,
    [-1.241,0,(k-4)*.411],k%2?0x65841a:0x4b7113);
  for(let k=0;k<17;k++){
    m.place([m.random(-19.,19.),m.random(31.,99.),17.611],[.348,k,.274],
      ()=>chunk(m,[0,0,0],[4.411,5.27,3.441],k%2?0xdd482f:0xf8dc9b,k%2?S.tomato:S.onion,8))
  }
  const sauce=[];
  for(let i=0;i<=31;i++){
    const t=i/31;
    sauce.push([12.173*sin(13.47*t),33.+60.*t,21.78+2.133*sin(13.47*t),1.691])
  }
  strand(m,sauce,0xfad896,S.sauce,7)
}

export function brat(m,{flavor}){
  const pita=flavor==='pita';
  bead(m,[0,30.716,-8.161],[26.84,80.441,17.777],0xd79a47,S.bread,22,14);
  for(const s of [-1,1]){
    bead(m,[s*18.774,31.729,-.39],[13.664,78.159,20.197],
      pita?0xe5c180:0xe99c40,S.bread,18,21,(p,x,y,z)=>{
        const d=pow(max(.000001,1.-y*y),.264)/max(.01,sqrt(1-y*y));
        const f=grain(3*x,y*6,z*2.17);
        p[0]=s*18.774+x*13.664*d+1.66*f;p[2]=z*20.041*d+1.211*f;
        p[3]=.951+.128*f+.106*z;return p
      })
  }
  if(pita)pocket(m);
  else sausage(m,flavor);
  wrap(m,{bottom:-64.161,top:pita?57.951:21.872,r0:24.142,r1:36.38,
    cut:pita?39.814:7.186,depth:.921,lean:-5.41,green:flavor==='garden'});
  return {pose:'wrap',hand:grip(30.736,.065),center:[0,-18.614,0],
    tip:[0,122.873,11.382],crumb:true}
}
