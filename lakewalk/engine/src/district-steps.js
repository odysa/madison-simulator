import {STAIR,ENAMEL,CUT_STONE} from './landmark-surfaces.js';
import {upper,lower,lateral,henry,gym,farm,farmWidth} from './district-climbs.js';

const iron=0x42413c,top=0xc7b59b,stone=0xc0b39f,risers=0xb1a18b;
export function slope(m,f,x,w,lod){
  if(lod===2){
    const l=x-w/2,r=x+w/2;
    m.quad([l,f.g,f.r],[r,f.g,f.r],[r,f.h,f.l],[l,f.h,f.l],top,STAIR);
    return
  }
  const h=(f.h-f.g)/f.n,d=(f.r-f.l)/f.n;
  // Centre each tread on the continuous player slope. The eye is never
  // more than half a riser from the visible walking surface.
  for(let i=0;i<=f.n;i++){
    const y=f.h-i*h,l=x-w/2,r=x+w/2;
    const a=Math.max(f.l,f.l+d*(i-.5)),b=Math.min(f.r,f.l+d*(i+.5));
    m.quad([l,y,b],[r,y,b],[r,y,a],[l,y,a],top,STAIR,w/1.37,b-a);
    if(i===f.n){
      m.panel(x,y-.171,b,w,.343,risers,STAIR);
    }else{
      m.panel(x,y-h*.5,b,w,h,risers,STAIR);
      if(!lod)m.panel(x,y-.027,b+.006,w,.051,0xd0c3b3,CUT_STONE)
    }
  }
}

function waist(m,x,w,f,delta=.24){
  const l=x-w/2,r=x+w/2;
  const a=f.l,b=f.r,h=f.h+delta,g=f.g+delta;
  m.quad([l,g,b],[r,g,b],[r,h,a],[l,h,a],top,CUT_STONE);
  m.panel(x,g-.816,b,w,1.632,stone,CUT_STONE);
  m.panel(x,h-.816,a,-w,1.632,stone,CUT_STONE);
  m.quad([r,g-1.629,b],[r,h-1.629,a],[r,h,a],[r,g,b],stone,CUT_STONE);
  m.quad([l,h-1.629,a],[l,g-1.629,b],[l,g,b],[l,h,a],stone,CUT_STONE)
}

export function handrail(m,x,f){
  m.tube([x,f.h+.924,f.l],[x,f.g+.924,f.r],.036,.036,iron,6,ENAMEL);
  m.tube([x,f.h+.412,f.l],[x,f.g+.412,f.r],.017,.017,iron,5,ENAMEL);
  for(let i=0;i<=4;i++){
    const y=f.h+(f.g-f.h)*i/4,v=f.l+(f.r-f.l)*i/4;
    m.cyl(x,y+.379,v,.033,1.123,iron,6,.033,ENAMEL,false)
  }
}

function deck(m,u,v,t,w,d,depth=.623){
  m.box(u,t-depth*.5,v,w,depth,d,stone,CUT_STONE,2.843,true)
}

export function agSteps(m,lod){
  m.at(farm.x,0,farm.z,farm.a);
  const d=henry.l+4.041;
  deck(m,0,henry.l-d*.5,henry.h,farmWidth*2,d,2.33);
  slope(m,henry,0,6.494,lod);
  for(const j of [-1,1]){
    const x=j*3.424;
    waist(m,x,.379,henry,.496);
    if(!lod){
      handrail(m,x,henry);
      deck(m,x,henry.r-.086,henry.g+.718,.53,.52,1.157)
    }
  }
  m.at()
}

function guard(m,x,y,v,w){
  m.box(x,y+.927,v,w,.082,.105,iron,ENAMEL);
  m.box(x,y+.168,v,w,.067,.073,iron,ENAMEL);
  const n=Math.round(w/.297);
  for(let j=0;j<=n;j++){
    const u=x+(j/n-.5)*w;
    m.panel(u,y+.545,v,.036,.784,iron,ENAMEL);
    m.panel(u,y+.545,v,-.036,.784,iron,ENAMEL);
    if(j<n){
      const U=u+w/n;
      m.quad([u,y+.156,v+.006],[u+.023,y+.156,v+.006],[U,y+.902,v+.006],[U-.023,y+.902,v+.006],iron)
    }
  }
}

export function lathropSteps(m,lod){
  const frame=()=>m.at(gym.x,0,gym.z,gym.a);
  frame();
  deck(m,0,.84,upper.h,6.378,1.966);
  slope(m,upper,0,6.135,lod);
  deck(m,0,(upper.r+lower.l)/2,upper.g,2*lateral.l,lower.l-upper.r,1.017);

  // The two flights at University Avenue flank a tiered retaining
  // wall. The upper walk opens out onto the two rounded landings.
  deck(m,0,13.337,upper.g+.006,7.635,2.323,3.374);
  deck(m,0,15.499,upper.g-.846,7.583,2.088,2.689);
  deck(m,0,16.698,upper.g-1.738,7.623,.423,1.918);
  if(!lod){
    guard(m,0,upper.g,lower.l-.053,5.995);
    for(let j=0;j<3;j++){
      m.panel(0,upper.g-.234-j*.893,[14.519,16.561,16.929][j],
        7.622,.158,0x948774,CUT_STONE)
    }
  }
  for(let side of [-1,1]){
    frame();
    const x=side*3.107,t=side*5.658;
    deck(m,x,.864,upper.h+.287,.378,1.928);
    waist(m,x,.382,upper,.274);
    deck(m,t,(upper.r+lower.l)/2,lower.h,2.621,lower.l-upper.r);
    slope(m,lower,t,3.387,lod);
    for(const u of [side*3.902,side*7.337]){
      waist(m,u,.293,lower,.226);
      if(!lod)handrail(m,u,lower)
    }
    m.cyl(side*7.384,lower.h-.516,10.017,2.188,1.027,stone,lod===2?6:14,2.188,CUT_STONE);
    deck(m,side*7.174,10.017,lower.h,.599,4.337);
    deck(m,side*5.277,7.965,upper.g+.247,4.729,.352,1.77);
    if(!lod){
      handrail(m,x,upper);
      deck(m,x,7.889,upper.g+.687,.649,.644,1.589);
      m.cyl(x,upper.g+1.536,7.889,.068,1.849,iron,6,.068,ENAMEL);
      m.cyl(x,upper.g+2.438,7.889,.185,.185,iron,7,.238,ENAMEL);
      m.oval(x,upper.g+2.709,7.889,.214,.284,.214,0xf6f2dc,7,5);
      for(let i=0;i<11;i++){
        const a=-Math.PI*.5+i*Math.PI/11,b=a+Math.PI/11;
        const p=t=>[side*(7.354+2.178*Math.cos(t)),lower.h+.719,10.016+2.178*Math.sin(t)];
        m.tube(p(a),p(b),.103,.103,stone,4,CUT_STONE);
        const u=p(a);
        m.cyl(u[0],lower.h+.352,u[2],.049,.724,iron,5,.049,ENAMEL,false)
      }
    }
    const [X,Z]=gym.point(0,10.018);
    m.at(X,0,Z,gym.a-side*Math.PI/2);
    slope(m,lateral,0,4.381,lod)
  }
  m.at()
}
