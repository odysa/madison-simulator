// Shapes, paint and dash of the lime sport motorcycle, loaded when somebody
// gets on: await sport.load(). Every motorcycle has a file like this one with
//   machine(level), glazing(level)   seen from outside, 0 far, 1 across the street, 2 close by
//   fixed(m), steered(m,levers)      seen from the seat: what stands still and what turns with the bars.
//                                    levers.push([first,last,side]) for each lever, side 1 left, -1 right
//   screen(m,level)                  the clear windscreen
//   paint                            GLSL, see motorcycle-sport-paint.js
//   face(c,values,tools), gauge      the dash: what stands still on it, and in GLSL what moves
// A motorcycle without a windscreen leaves glazing and screen out.
import {block,rod,plastic,steel} from './motorcycle-shape.js';
import {tank,nose,clocks,mirrors,handlebars} from './motorcycle-sport-front.js';

export {machine,glazing} from './motorcycle-sport-body.js';
export {screen} from './motorcycle-sport-front.js';
export {paint} from './motorcycle-sport-paint.js';

export function fixed(m){
  tank(m,2);nose(m,2);clocks(m,3);mirrors(m,3);
  // The key, left in its lock.
  block(m,[0,.957,.311],[.007,.030,.026],-.42,0x1a1b1d,plastic,.003);
  rod(m,[0,.940,.317],[0,.951,.313],.0095,0xb9bcbd,steel,12)
}
export const steered=(m,levers)=>handlebars(m,3,levers);

// c is the canvas, q a place on it in pixels from the top left. The shader has
// revs in thousands a minute and pace in mph.
export const gauge=`
vec3 gauge(vec3 c,vec2 q){
  // The rev bar turns red at ten thousand.
  float k=(q.x-62.)/388.*13.;
  float slot=abs(fract(k*3.)-.5)*2.,edge=max(.04,fwidth(k*3.));
  float cell=(1.-smoothstep(.80-edge,.80+edge,slot))*step(0.,k)*step(k,13.);
  cell*=smoothstep(9.,11.,q.y)*(1.-smoothstep(29.,31.,q.y));
  float on=step(floor(k*3.)/3.,revs-.17);
  vec3 cool=mix(vec3(.62,.72,.80),vec3(.95,.70,.26),smoothstep(6.5,9.,k)),hot=vec3(.93,.20,.16);
  vec3 bar=k<9.98?mix(cool*.17,cool,on):mix(hot*.30,hot,on);
  return mix(c,bar,cell);
}`;
// text(words,x,y,size,color,weight,align) and box(x,y,w,h,r,fill,line,thick)
// draw on the canvas of W x H pixels. gear 0 is neutral, limit 0 shows no sign.
export function face(c,{mph,gear,limit,time,trip},{W,H,text,box}){
  c.fillStyle='#0b0d10';c.fillRect(0,0,W,H);
  // Thousands of revs under the bar, red from ten.
  for(let k=0;k<=13;k++){
    const x=62+388*k/13,color=k<10?'#e4e8eb':'#f0564a';
    c.fillStyle=color;c.fillRect(x-1.5,33,3,8);
    text(k,x,60,21,color,600,'center')
  }
  text('GEAR',92,88,19,'#e4e8eb',600,'center');
  text(gear||'N',92,164,98,gear?'#f4f6f7':'#5fd28a',700,'center');
  // Two digits and three stand clear of the sign.
  text(mph,471,186,mph>99?98:146,'#f4f6f7',700,'right');
  text('mph',468,212,26,'#b9c1c8',600,'right');
  // The posted limit as the sign at the roadside, amber when over it.
  if(limit){
    const over=mph>limit+2;
    box(156,70,122,144,13,'#f4f4ef',over?'#f0a63a':'#16181b',over?10:4);
    text('LIMIT',217,103,31,'#16181b',700,'center');
    text(limit,217,195,102,'#16181b',700,'center')
  }
  // Clock, miles since the start and fuel along the foot.
  c.fillStyle='#59616a';c.fillRect(48,221,416,2);
  text(time,50,248,27,'#e4e8eb');
  text('TRIP '+trip.toFixed(1),176,247,21,'#b9c1c8');
  text('E',322,247,18,'#b9c1c8',600,'center');text('F',456,247,18,'#b9c1c8',600,'center');
  for(let k=0;k<6;k++)box(334+18.5*k,232,15,16,2,k<5?'#e4e8eb':'#30363c');
  // Lamps down both sides. Only what is true is lit: neutral, and the brakes' check at a stop.
  const dim='#262b30',arrow=(x,s)=>{
    c.beginPath();for(const [a,b] of [[15,0],[1,-13],[1,-6],[-13,-6],[-13,6],[1,6],[1,13]])c.lineTo(x+s*a,96+b);
    c.closePath();c.fillStyle=dim;c.fill()
  };
  arrow(24,-1);arrow(488,1);
  box(12,127,24,18,9,dim);box(12,163,24,18,5,dim);
  text('N',488,148,28,gear?dim:'#5fd28a',700,'center');
  text('ABS',488,181,17,mph?dim:'#f0a63a',700,'center');
  for(const x of [214,256,298])box(x-9,268,18,12,3,dim);
}
