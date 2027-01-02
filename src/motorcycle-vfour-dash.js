// The dash of the red four-cylinder motorcycle: a wide sheet of black glass
// under a low hood, the picture on it, and what moves in that picture. The
// layout follows the real one, with the speed where a race would show the lap.
import {shell,net,whole,loft,block,dial,plastic,visor,steel} from './motorcycle-shape.js';
import {TAU,RAD} from './geo.js';

// It faces the rider: its centre, its upward direction and half its size.
const display={at:[0,.980,.5475],up:[0,Math.cos(30*RAD),Math.sin(30*RAD)],w:.0905,h:.041};
export function clocks(m,level=2){
  const {at:[,y,z],up:[,c,k],w,h}=display,on=(x,v,d=0)=>[x,y+c*v+k*d,z+k*v-c*d],fine=level>1,close=level>2;
  // Outline with round corners, `more` larger than the glass.
  const steps=close?4:fine?2:1,round=(more,d,r=.007+more)=>[[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([a,b],q)=>
    Array.from({length:steps},(_,i)=>{
      const t=(q+(steps>1?i/(steps-1):.5))*TAU/4,cut=steps>1?r:0;
      return on(a*(w+more-cut)+cut*Math.cos(t),b*(h+more-cut)+cut*Math.sin(t),d)
    }));
  if(!level)return block(m,on(0,0,-.012),[2*w+.014,2*h+.014,.024],Math.atan2(k,c),0x131416,plastic);
  loft(m,[round(.004,-.024),...(fine?[round(.0065,-.018),round(.0065,-.0015)]:[]),round(.005,.0005)],0x131416,plastic,{crease:.6});
  if(close){
    // Brushed chamfer outside the rubber seal, clear of the active display.
    const n=4*steps,strip=Array.from({length:n},(_,i)=>[i,(i+1)%n,n+(i+1)%n,n+i]);
    const edge=(a,b,color,id)=>shell(m,[...a,...b],strip,color,id,{about:on(0,0,-.1)});
    edge(round(.005,.0005),round(.0035,.002),0x686c70,steel);
    edge(round(.0035,.002),round(0,.001),0x202125,plastic)
  }
  shell(m,round(0,.0010),[Array.from({length:4*steps},(_,i)=>i)],0x9fc4d4,visor,{about:on(0,0,-.1),
    uv:([x,p,q])=>[.5-x/w/2,.5+((p-y)*c+(q-z)*k)/h/2]});
  // A low wide arch over it that falls away toward the nose.
  shell(m,...net(whole([
    [[0,1.0205,.5725],[.044,1.0205,.5725],[.084,1.0195,.5720],[.0985,1.0110,.5665]],
    ...(fine?[[[0,1.0210,.600],[.040,1.0195,.595],[.075,1.0145,.584],[.0960,1.0060,.571]]]:[]),
    [[0,1.007,.642],[.040,.994,.650],[.072,.973,.656],[.094,.952,.648]]]),fine?2:1,close?2:1),0x1a1b1d,plastic,{crease:1,about:[0,.93,.57]});
  // The eye that dims the picture at night.
  if(close)dial(m,[0,1.0212,.588],[0,1,-.02],[[.0072,-.002],[.0072,.0008],[.0052,.0012],[0,.0012]],14,0x5c5f62,steel)
}

// Where a number of thousands stands on the rev band: close together up to
// nine, wide above, as on the real one. The gear stands in a ring.
const start=26,near=17,wide=28,nine=start+9*near,ring=[352,122];
const at=k=>k<9?start+k*near:nine+(k-9)*wide;
// c is the canvas, q a place on it in pixels from the top left. The shader has
// revs in thousands a minute and pace in mph.
export const gauge=`
vec3 gauge(vec3 c,vec2 q){
  // The band fills from the left. It climbs a little at first and is red from sixteen and a half.
  float k=q.x<${nine}.?(q.x-${start}.)/${near}.:9.+(q.x-${nine}.)/${wide}.;
  float rise=9.*pow(clamp(1.-k/9.,0.,1.),1.5),y=q.y-rise,e=max(1.,fwidth(q.y));
  float bar=smoothstep(33.-e,33.+e,y)*(1.-smoothstep(49.-e,49.+e,y))*step(0.,k)*step(k,17.4);
  vec3 cool=mix(vec3(.88,.90,.92),vec3(.96,.62,.16),smoothstep(12.,15.,k)),hot=vec3(.93,.16,.12);
  vec3 lit=k<16.5?cool:hot,rest=k<16.5?vec3(.115,.125,.135):hot*.32;
  float fine=.75+.25*step(.16,fract(k*2.));
  c=mix(c,mix(rest,lit,step(k,revs))*fine,bar);
  // The ring round the gear lights up with the speed, once round at 200 mph.
  vec2 d=q-vec2(${ring});float r=length(d),turn=fract(atan(d.x,-d.y)/6.2832+.5);
  float ring=1.-smoothstep(3.-.5*e,3.+e,abs(r-55.));
  return mix(c,mix(vec3(.36,.045,.04),vec3(1.,.20,.15),step(turn,pace/200.)),ring);
}`;
// text(words,x,y,size,color,weight,align) and box(x,y,w,h,r,fill,line,thick)
// draw on the canvas of W x H pixels. gear 0 is neutral, limit 0 shows no sign.
export function face(c,{mph,gear,limit,time,trip},{W,H,text,box}){
  const white='#f3f5f6',gray='#aab1b7',dim='#4a5056';
  c.fillStyle='#07080a';c.fillRect(0,0,W,H);
  // Slanted numbers over the band.
  for(const k of [1,3,5,7,...Array.from({length:9},(_,i)=>i+9)]){
    const x=at(k),y=26+(k<9?9*(1-k/9)**1.5:0);
    c.save();c.transform(1,0,-.2,1,.2*y,0);
    text(k,x,y,k<9?15:21,k>16?'#f0453a':white,700,'center');c.restore()
  }
  text(mph,218,164,mph>99?112:136,white,700,'right');
  text('mph',218,190,23,gray,600,'right');
  // The posted limit as the sign at the roadside, amber when over it.
  if(limit){
    const over=mph>limit+2;
    box(228,74,60,80,8,'#f4f4ef',over?'#f0a63a':'#16181b',over?7:3);
    text('LIMIT',258,93,18,'#16181b',700,'center');
    text(limit,258,142,48,'#16181b',700,'center')
  }
  // The gear in its ring, green in neutral. The foot of the ring is red.
  c.beginPath();c.arc(...ring,53,.22*Math.PI,.78*Math.PI);c.closePath();c.fillStyle='#b3201a';c.fill();
  text(gear||'N',ring[0],144,76,gear?white:'#62d63c',700,'center');
  text('ROAD',ring[0],170,15,white,700,'center');
  // Rider aids with their levels down the right side.
  [['TC','#f0962e',2],['SC','#3fae49',1],['WC','#e6c52f',2],['EB','#3b9fd8',2],['ABS','#8b9197',2]].forEach(([name,color,level],i)=>{
    const y=12+37*i;
    box(424,y,46,32,4,'#15181b');text(name,447,y+16,15,white,600,'center');box(430,y+20,34,8,2,color);
    text(level,490,y+27,31,white,700,'center')
  });
  // Clock, miles since the start and the lamps along the foot.
  c.fillStyle='#2a2f34';c.fillRect(20,199,472,2);
  text(time,22,223,24,white);
  text('TRIP '+trip.toFixed(1),110,222,20,gray);
  text('ABS',262,222,17,mph?dim:'#f0a63a',700,'center');
  text('N',300,222,20,gear?dim:'#62d63c',700,'center');
  // A headlamp, always lit, and the fuel.
  c.fillStyle='#62d63c';c.beginPath();c.arc(334,215,7,-Math.PI/2,Math.PI/2);c.fill();
  for(let k=0;k<3;k++)c.fillRect(318,209.5+4.5*k,12,2);
  text('E',372,222,17,gray,600,'center');text('F',488,222,17,gray,600,'center');
  for(let k=0;k<7;k++)box(384+13.5*k,207,11,15,2,k<6?white:dim)
}
