import {random,PI,TAU} from './geo.js';
import {origin,floor,angle} from './college-plan.js';
import {storey} from './college-upper-plan.js';

// Exterior details immediately across the glass. Only the surfaces visible
// from this floor are needed. All local dimensions use the interior datum.
const limestone=0xc9b99d,steel=0x8c8c84,frame=0x453f3e,glass=0x8f9aa1;
function place(b,x=0,z=0,a=0){
  const c=Math.cos(angle),s=Math.sin(angle);
  return b.at(origin.x+c*x-s*z,floor,origin.z+s*x+c*z,angle+a)
}
function reveal(b,x,z,a,w,n,y,lift=0){
  const c=Math.cos(angle),s=Math.sin(angle);
  b.at(origin.x+c*x-s*z,floor+lift,origin.z+s*x+c*z,angle+a);
  b.box(0,y-.147,-.469,w+.4,.211,1.306,limestone,202);
  b.box(0,y-.031,-.503,w+.17,.044,1.162,0x9c8f77,203);
  b.box(0,y-.036,-1.086,w+.22,.081,.074,0x90887a,209);
  b.box(0,3.549,-.392,w+.387,.762,1.081,limestone,202);
  b.box(0,3.184,-.909,w+.211,.046,.091,0x706861,209);
  for(let j=0;j<=n;j++){
    const u=w*(j/n-.5);
    b.box(u,1.579,-.424,.474,3.229,1.158,limestone,202);
    b.box(u,1.579,-1.051,.471,3.218,.111,0xab9a81,202)
  }
}
// The same surrounds one storey up, for visitors on the second floor.
export function upperReveals(b){
  for(const [x,z,a,w] of [
    [-38.11,.39,0,8.62],[-29.2,.39,0,9.2],[-22.125,.39,0,4.95],
    [-46.2,8.355,-PI*.5,7.69],[-46.2,28.075,-PI*.5,9.45],[-46.2,36.66,-PI*.5,7.72],
    [-42.42,21.725,-PI*.5,3.25],[-42.42,42.8,-PI*.5,3.2],[-42.42,49.6,-PI*.5,1.2],
    [.465,.39,0,29.01],[41.58,27.55,PI*.5,8.9],[41.58,37.02,PI*.5,8.04]
  ])reveal(b,x,z,a,w,1,.7,storey);
  // Flanks of the two bays, seen from the windows between them.
  place(b);
  for(const z of [12.42,23.13,40.74])b.box(-44.35,storey+1.6,z,3.86,4.4,.28,limestone,202);
  b.at()
}
function sill(b){
  reveal(b,4.96,.39,0,20.02,2,.716);
  reveal(b,-26.43,.39,0,13.56,1,.716);
  reveal(b,25.31,.39,0,11.38,1,.716);
  reveal(b,41.58,22.775,PI*.5,36.53,4,.815);
  reveal(b,-46.72,31.935,-PI*.5,17.17,2,.932);
  reveal(b,-42.42,46.195,-PI*.5,11.35,1,.899);
  reveal(b,-46.72,55.565,-PI*.5,7.39,1,.916);
  reveal(b,-37.745,62.46,PI,9.35,1,.716);
  place(b);
  b.box(-44.68,1.571,40.91,4.698,4.37,.529,limestone,202);
  b.box(-44.68,1.531,51.54,4.698,4.61,.549,limestone,202);
  b.box(-44.689,3.811,46.206,4.893,1.167,11.386,limestone,202);
  b.box(31.471,1.637,2.608,.483,4.667,4.63,limestone,202);
  b.at()
}

function bicycle(b,co,shift,compact){
  const y=.331,black=0x28282a;
  for(const s of [-1,1]){
    const x=s*.511;
    for(let j=0;j<15;j++){
      const wheel=(k,r)=>[x+r*Math.cos(k*TAU/15),y+r*Math.sin(k*TAU/15),0];
      b.quad(wheel(j,.326),wheel(j+1,.326),wheel(j+1,.282),wheel(j,.282),black,209);
      if(!compact&&j%3===0)b.tube([x,y,0],wheel(j,.284),.005,.005,steel,3)
    }
  }
  const A=[-.511,y,0],B=[-.193,.814,0],C=[-.044,.328,0],D=[.366,.779,0],E=[.511,y,0];
  for(const [a,v] of [[A,B],[B,C],[C,A],[B,D],[C,D],[D,E]])b.tube(a,v,.023,.021,co,5);
  b.tube(B,[-.226,.932,0],.014,.014,steel,5);
  b.box(-.207,.947,0,.213,.044,.111,black,209);
  b.tube(D,[.363,1.06+shift,0],.017,.013,steel,5);
  b.tube([.364,1.055+shift,-.291],[.364,1.055+shift,.291],.022,.022,frame,5)
}

// Simplified copies of the outdoor courtyard fixtures in the same
// locations and orientations, with the vestibule on the near side.
export const racks=[[-6.35,50.89,-.14],[-3.46,51.11,.092],[10.13,47.26,.13],
  [13.04,47.33,-.025],[-5.46,54.65,-.12],[-2.36,54.89,-.09]];
function seating(b){
  place(b,6.57,40.25,PI);
  const iron=0x353839,slats=0xd4ba96;
  for(const x of [-.704,.704]){
    for(const s of [-1,1])b.tube([x,-.06,s*.217],[x,.43,s*.191],.034,.034,iron,5);
    b.box(x,.39,0,.074,.074,.48,iron,209);
    b.tube([x,.292,-.183],[x,.954,-.347],.032,.032,iron,5)
  }
  for(let i=0;i<5;i++){
    b.box(0,.462,.199-.1*i,1.898,.058,.09,slats,209);
    b.box(0,.56+i*.094,-.222-i*.025,1.898,.088,.054,slats,209)
  }
  place(b,8.21,40.18);
  b.cyl(0,.449,0,.274,1.084,0x343a35,10,.315,209);
  b.cyl(0,1.014,0,.344,.105,iron,12,.305,209);
  b.cyl(0,1.071,0,.196,.008,0x171818,12,.196,209)
}
function parking(b,compact){
  seating(b);
  const paint=[0xc4312b,0x174650,0xe5a348,0x333540,0x498478,0x859496,0x536889];
  for(const [i,[x,z,a]] of racks.entries()){
    const r=random(1936414+977*i);
    const count=r()>.42?2:1;
    place(b,x,z,a);
    for(const u of [-.813,0,.813]){
      for(const s of [-1,1]){
        b.cyl(u,.287,.344*s,.024,.658,steel,5);
        b.tube([u,.612,.344*s],[u,.721,.235*s],.024,.023,steel,4)
      }
      b.tube([u,.721,-.235],[u,.721,.235],.024,.024,steel,5)
    }
    for(let j=0;j<count;j++){
      const u=(2*j-1)*.813+.113,v=(r()-.5)*.26;
      const heading=a+(r()-.5)*.095+(r()>.58?PI:0);
      place(b,x+u*Math.cos(a)-v*Math.sin(a),z+v*Math.cos(a)+u*Math.sin(a),heading+PI*.5);
      bicycle(b,paint[Math.floor(r()*paint.length)],.05*Math.sin((i+2*j)*3.73),compact)
    }
  }
  // The more distant row beside Observatory Drive.
  const r=random(731);
  for(let j=0;j<5;j+=compact?2:1){
    place(b,-30.52+j*.709,67.93+r()*.511,1.51+.206*r());
    b.y+=.124;
    bicycle(b,paint[Math.floor(r()*paint.length)],r()*.089,compact)
  }
}

function stair(b,x,z,a,y){
  place(b,x,z,a);
  const w=2.139,h=2.161,d=3.873;
  for(let j=0;j<13;j++){
    const t=(j+.5)/13;
    b.box(0,y+h*t-.128,-d*t,w,.411,d/13+.017,0x8b8375,202)
  }
  const l=w*.5;
  for(const s of [-1,1]){
    const u=s*l;
    b.quad([u,y-.419,0],[u,y+h-.419,-d],[u,y+h+.671,-d],[u,y+.671,0],limestone,202);
    b.tube([u,y+.687,.022],[u,y+h+.687,-d],.081,.081,limestone,6);
    b.tube([u,y+.997,.19],[u,y+h+.997,-d-.19],.031,.031,frame,5);
    for(let i=0;i<4;i++){
      const t=i/3;
      b.cyl(u,y+t*h+.824,-t*d,.024,.35,frame,5)
    }
  }
  b.quad([-l,y-.417,0],[l,y-.417,0],[l,y+h-.417,-d],[-l,y+h-.417,-d],0x938875,202)
}

// The wings enclose an open courtyard. Each bay reads as successive
// dark window bands recessed behind the pale projecting concrete beams.
function wing(b,x,z,a,length,height){
  place(b,x,z,a);
  b.box(0,height*.5,-.221,length,height,.432,0xb7ab96,202);
  const beams=Math.max(1,Math.round(length/6.62)),pitch=length/beams;
  for(let k=0;4.16*k+3.957<height;k++){
    const y=4.16*k;
    for(let i=0;i<beams;i++){
      const x=(i+.5-beams*.5)*pitch;
      b.panel(x,y+1.926,.036,pitch-.327,3.391,glass,205,6,1);
      b.box(x-pitch*.5,y+2.076,.184,.414,4.149,.409,limestone,202)
    }
    const face=Math.min(.883,height-y-3.497);
    b.box(0,y+3.497+face*.5,.419,length+.192,face,.916,limestone,202);
    b.box(0,y+3.533,.918,length+.053,.063,.141,0x9b9386,209)
  }
  b.box(0,height-.391,.883,length+.173,.782,.331,limestone,202)
}

function garage(b,compact){
  place(b);
  b.box(3.907,-.194,48.184,32.227,.37,32.118,0xc1b6a4,200);
  b.box(10.949,-.226,61.504,45.66,.386,15.692,0xbeb5a0,200);

  // The first two lines of returns in the 2017 elevation survey give
  // the projecting gallery and upper eave. The main court, including
  // the space between the wings at z 50–61, remains open to the sky.
  const mid=.812,w=22.037;
  b.box(mid,4.073,35.407,w,.499,5.624,0xaea08b,202);
  b.box(mid,4.827,38.094,w,1.197,.277,limestone,202);
  b.box(mid,5.443,38.094,w,.071,.339,0x978d7b,209);
  b.box(mid,8.428,35.626,w,.544,5.471,0xaea08b,202);
  b.box(mid,8.964,38.181,w+.072,1.337,.349,limestone,202);
  b.box(mid,9.644,38.188,w+.106,.047,.416,0x978d7b,209);
  b.box(mid,16.185,34.108,w,.834,2.205,limestone,202);
  for(const x of [-10.371,-4.776,4.764,11.891]){
    b.cyl(x,4.014,36.581,.393,8.296,limestone,16,.386,202);
    b.cyl(x,8.031,36.581,.404,.046,0x9c907e,14,.404,202);
    b.cyl(x,.047,36.581,.416,.108,0x8f8777,16,.412,202);
    for(const s of [-1,1]){
      const u=x+.274*s,v=x+1.831*s;
      if(v>12.29||v< -10.204)continue;
      b.quad([u,3.041,36.128],[v,3.827,36.128],[v,3.827,37.046],[u,3.041,37.046],limestone,202);
      for(const z of [36.128,37.046]){
        b.tri([u,3.041,z],[v,3.827,z],[u,3.827,z],limestone,202)
      }
    }
  }
  for(const [a,d] of [[-10.388,-4.776],[-4.776,4.764],[4.764,11.891]]){
    const x=(a+d)*.5,span=d-a;
    b.box(x,3.984,32.873,span,1.509,.891,limestone,202);
    b.panel(x,6.386,33.132,span-.12,3.302,glass,205,Math.round(span/1.313),1);
    b.box(x,9.067,32.884,span,1.709,.749,limestone,202);
    b.panel(x,11.351,33.116,span-.13,3.267,glass,205,Math.round(span/1.296),1);
    b.panel(x,14.353,33.124,span-.14,3.203,glass,205,Math.round(span/1.296),1);
    b.box(x,13.096,33.198,span,.923,.829,limestone,202);
    b.box(a+.121,12.451,33.729,.463,7.201,1.687,limestone,202);
    b.box(x,8.059,35.702,.383,.218,5.313,limestone,202);
    for(const j of [-1,1]){
      b.cyl(x+j*span*.241,8.141,36.104,.119,.038,0x595651,8,.119,209);
      b.cyl(x+j*span*.241,8.112,36.104,.094,.026,0xeee5cc,8,.094,212);
      b.cyl(x+j*span*.241,3.815,35.804,.139,.041,frame,8,.139,209);
      b.cyl(x+j*span*.241,3.788,35.804,.101,.017,0xeee5cc,8,.101,212)
    }
  }

  // The taller west wing faces the two stair flights. Opposite it the
  // window wall turns forty-five degrees and steps back at the last bay.
  wing(b,-10.182,47.184,-PI*.5,28.623,28.047);
  wing(b,12.011,38.103,PI*.5,10.535,16.689);
  wing(b,19.339,50.463,PI*.25,21.259,16.691);
  wing(b,30.92,60.436,PI*.25,11.633,16.672);
  place(b,26.857,57.107);
  b.box(0,8.321,0,.467,16.642,1.867,limestone,202);
  stair(b,-8.034,45.752,0,0);
  stair(b,-5.666,41.879,PI,2.161);
  place(b);
  b.box(-6.857,1.979,40.836,4.622,.412,2.129,limestone,202);
  b.box(-6.857,2.456,39.73,4.624,.753,.183,limestone,202);
  b.box(-4.552,2.456,40.912,.159,.753,2.361,limestone,202);
  // The upper landing returns across the foot of the public flight,
  // with its north parapet stopping at the top step. The side door
  // facing the landing is closed. Leave the entire flight below open.
  const high=4.322,low=3.911,left=-10.2,right=-4.59;
  const top=45.752,end=47.269,landing=(top+end)*.5,inner=-6.74;
  b.box((left+right)*.5,(high+low)*.5,landing,right-left,high-low,end-top,limestone,202);
  for(const [a,z] of [[right,end],[inner,top]]){
    const x=(a+left)*.5,width=a-left;
    b.box(x,high+.355,z,width,.71,.156,limestone,202);
    b.box(x,high+1.011,z,width,.058,.066,frame,209);
    for(const s of [-.4,0,.4])b.cyl(x+width*s,high+.846,z,.024,.341,frame,6,.024,209)
  }
  b.box(right,high+.355,landing,.152,.71,end-top,limestone,202);
  b.box(right,high+1.011,landing,.058,.058,end-top,frame,209);
  b.cyl(right,high+.846,landing,.024,.341,frame,6,.024,209);
  place(b,-9.926,landing,-PI*.5);
  b.box(0,high+1.127,.022,1.769,2.274,.213,frame,209);
  b.panel(0,high+1.163,.131,1.613,2.046,glass,205,2,1);
  b.box(0,high+.963,.139,1.617,.083,.046,steel,209);
  parking(b,compact);
  b.at()
}

export function details(b,compact){
  sill(b);
  garage(b,compact)
}
