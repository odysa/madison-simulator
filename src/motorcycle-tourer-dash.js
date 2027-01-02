// The wide dash of the red touring motorcycle: a silver frame with six corners,
// speedometer on the left, rev counter on the right and a color screen between
// them, with a small blue display in each lower corner. The frame, the rings and
// their ticks are shapes. face() paints what stands still on one canvas and
// gauge() turns the needles.
import {plastic,metal,steel,visor} from './motorcycle-shape.js';
import {skin,thin,face as flat,dark} from './motorcycle-tourer-kit.js';
import {tourer} from './motorcycle-tourer.js';

// The face leans back. [x,y] on it, x to the rider's right, and a height above it.
const tilt=y=>.431+.37*(y-1.144),on=([x,y],d=0)=>[-x,y+.35*d,tilt(y)-d];
// The clocks and what they count: degrees clockwise from straight down for 0 and for one step.
const clock={x:.1155,y:1.1435,r:.050,speed:[0,1.58],revs:[148,15]};
const frame=[[0,1.232],[.135,1.220],[.248,1.137],[.259,1.097],[.120,1.062],[.064,1.099],[0,1.099]];
const inner=[[0,1.2205],[.131,1.2095],[.228,1.1300],[.2375,1.1075],[.125,1.0865],[.0745,1.1110],[0,1.1110]];
// Both halves, from the top in the middle over the rider's left.
const round=a=>[a[0],...a.slice(1,-1).map(([x,y])=>[-x,y]),a.at(-1),...a.slice(1,-1).reverse()];
// Three parts of the face and the places of their pictures on the canvas: from the
// upper left corner of each, meters and pixels.
const px=1590,rows=px*1.0662;                       // the face is longer than it is high
const panes={
  screen:{x:-.078,y:1.2030,w:.156,h:.0915,at:[0,0],scale:[2897,3126]},
  left:{x:-.2395,y:1.2145,w:.161,h:.1282,at:[0,292],scale:[px,rows]},
  right:{x:.0785,y:1.2145,w:.161,h:.1282,at:[256,292],scale:[px,rows]}};
const place=({x,y,at:[a,b],scale:[u,v]},[X,Y])=>[a+(X-x)*u,b+(y-Y)*v];
const hubs=[place(panes.left,[-clock.x,clock.y]),place(panes.right,[clock.x,clock.y])];

export function clocks(m,level=2){
  const fine=level>1,close=level>2,put=(ring,d)=>round(ring).map(p=>on(p,d));
  const grow=(ring,k)=>ring.map(([x,y],i)=>{const [u,v]=frame[i],[a,b]=inner[i];return [x+(u-a)*k,y+(v-b)*k]});
  if(level){
    // A broad satin band with a bright edge on each side.
    const band=(rows,color,id=metal)=>skin(m,rows.map(r=>[...r,r[0]]),color,id,{only:1,crease:.35,about:[0,1.15,9]});
    if(close){
      band([put(frame,-.006),put(frame,.0050),put(grow(frame,-.16),.0080)],0xdcdcda);
      band([put(grow(frame,-.16),.0080),put(grow(inner,.20),.0050)],0xaeafae);
      band([put(grow(inner,.20),.0050),put(inner,.0020)],0xd2d3d2);
      band([put(inner,.0020),put(inner,-.0130)],0x2a2b2d,plastic)
    }else band([put(frame,-.004),put(frame,.006),put(inner,.004),put(inner,-.006)],0xb9b9b7);
    if(close){
      flat(m,put(inner,-.0125),[0,.35,-1],0x0d0e10,plastic);
      const pane=(p,ring,d)=>flat(m,ring.map(q=>on(q,d)),[0,.35,-1],0x101216,visor,([x,y,z])=>{
        const [u,v]=place(p,[-x,y-.35*d]);return [u/tourer.dash[0],1-v/tourer.dash[1]]
      });
      const {x,y,w,h}=panes.screen;
      pane(panes.screen,[[x,y],[x+w,y],[x+w,y-h],[x,y-h]],-.0085);
      for(const [p,s] of [[panes.left,-1],[panes.right,1]])
        pane(p,[[.0788,1.2139],[.131,1.2095],[.228,1.1300],[.2375,1.1075],[.125,1.0865],[.0788,1.1089]].map(([a,b])=>[s*a,b]),-.0115)
    }else flat(m,put(inner,-.004),[0,.35,-1],0x101216,visor,([x,y])=>[.5-x/.476,(y-1.080)/.134]);
    // Each ring is open toward the screen.
    if(fine)for(const s of [-1,1]){
      const n=close?30:18,open=.70,X=s*clock.x,at=(a,r,d)=>on([X+r*Math.sin(a)*s,clock.y-.938*r*Math.cos(a)],d);
      const from=open-Math.PI*1.5,to=Math.PI/2-open;
      const arc=Array.from({length:n+1},(_,i)=>{const a=from+(to-from)*i/n;return close?[at(-a,.0510,-.0115),at(-a,.0502,-.0055),at(-a,.0445,-.0070),at(-a,.0438,-.0115)]:[at(-a,.0505,-.002),at(-a,.0480,.004),at(-a,.0445,-.001)]});
      skin(m,arc,0xcfd1d2,steel,{only:1,crease:1,about:[-X,1.144,.60]});
      if(!close)continue;
      // A dark inner bevel separates the applied indices from the painted face.
      skin(m,arc.map((row,i)=>{
        const a=from+(to-from)*i/n;
        return [row[2],at(-a,.0438,-.0075),row[3]]
      }),0x3a3d42,metal,{only:1,crease:.5,about:[-X,1.144,.60]});
      // Ticks stand on it, white, red from six thousand.
      const [zero,step]=(s<0?clock.speed:clock.revs).map(v=>v*Math.PI/180),many=s<0?14:9;
      for(let i=0;i<many;i++){
        const a=zero+step*i*(s<0?10:1),dir=[-Math.sin(a),-Math.cos(a)],side=[-dir[1],dir[0]];
        const p=(r,w,d)=>on([X+dir[0]*r+side[0]*w,clock.y+.938*(dir[1]*r+side[1]*w)],d);
        if(i+1<many){
          const mid=a+step*(s<0?5:.5);
          const tick=(r,w)=>on([X-r*Math.sin(mid)+w*Math.cos(mid),clock.y-.938*(r*Math.cos(mid)+w*Math.sin(mid))],-.0054);
          flat(m,[tick(.046,-.0007),tick(.046,.0007),tick(.049,.0007),tick(.049,-.0007)],[0,.35,-1],s>0&&i>=5?0xd23a30:0xe7e9eb,plastic)
        }
        flat(m,[p(.0425,-.0009,-.0050),p(.0425,.0009,-.0050),p(.0495,.0012,-.0050),p(.0495,-.0012,-.0050)],[0,.35,-1],s>0&&i>5?0xd23a30:0xf2f3f3,plastic)
      }
    }
  }
  // Black body behind and under it, down to the fairing.
  const box=[
    [[0,1.246,.414],[.140,1.232,.410],[.263,1.140,.408],[.272,1.094,.402],[.126,1.054,.386],[0,1.090,.396]],
    [[0,1.244,.440],[.140,1.230,.436],[.266,1.136,.430],[.274,1.090,.424],[.128,1.046,.410],[0,1.080,.420]]];
  skin(m,box,0x1d1e20,plastic,{mid:true,crease:.5,about:[0,1.15,.6]});
  const under=[[[0,1.092,.400],[.128,1.056,.388],[.200,1.072,.394],[.274,1.092,.404],[.296,1.040,.470]],[[0,1.02,.440],[.130,1.00,.430],[.205,1.01,.432],[.272,1.00,.436],[.290,.985,.455]],[[0,.93,.46],[.130,.93,.450],[.200,.93,.440],[.240,.935,.440],[.290,.970,.460]]];
  skin(m,level?under:thin(under,[0,2]),0x18191b,plastic,{mid:true,crease:.8,about:[0,1,.8]});
  const floor=[...(fine?[[.268,.93,.64],[.29,.93,.47]]:[[.30,.93,.56]]),[.26,.915,.24],[.234,.885,.13]];
  flat(m,[...floor,...floor.map(([x,y,z])=>[-x,y,z]).reverse()],[0,1,0],dark,plastic);
  // The end wall under the front edge of the middle.
  const wall=fine?[[.214,.860,.127],[.203,.922,.121],[.128,.960,.126],[.075,.976,.127]]:[[.205,.860,.120],[.128,.958,.124]];
  flat(m,[...wall,...wall.map(([x,y,z])=>[-x,y,z]).reverse()],[0,0,1],dark,plastic)
}

// text(words,x,y,size,color,weight,align) and box(x,y,w,h,r,fill,line,thick)
// draw in pixels of the canvas. gear 0 is neutral, limit 0 shows no sign.
export function face(c,{mph,gear,limit,time,trip},{W,H,text,box}){
  const white='#f3f5f6',pale='#aeb6c4',blue='#1836a4',deep='#0f2478',dim='#26292e';
  const shape=(pane,ring,fill)=>{c.beginPath();for(const p of ring)c.lineTo(...place(pane,p));c.closePath();c.fillStyle=fill;c.fill()};
  c.fillStyle='#0c0d0f';c.fillRect(0,0,W,H);
  // ---- Screen: time on top, the speed, and the posted limit as the sign at the roadside.
  c.fillStyle='#0c1c7b';c.fillRect(0,0,452,286);
  c.fillStyle='#1226a0';c.fillRect(0,150,452,136);
  c.fillStyle='#05070f';c.fillRect(0,0,452,54);
  text(time,226,43,46,white,600,'center');
  for(let k=0;k<4;k++)box(18+13*k,38-8*k,8,8+8*k,1,k<3?white:'#4a5166');
  // Three digits fit beside the sign as well.
  text(mph,limit?256:300,208,mph>99?132:198,white,700,'right');
  text('mph',limit?250:294,262,48,pale,600,'right');
  if(limit){
    const over=mph>limit+2;
    box(292,70,142,200,15,'#f4f4ef',over?'#f0a63a':'#16181b',over?13:5);
    text('LIMIT',363,117,38,'#16181b',700,'center');
    text(limit,363,232,118,'#16181b',700,'center')
  }
  // ---- Both clocks: a gray middle, figures around it.
  hubs.forEach(([x,y],i)=>{
    const disc=(r,fill,a=0,b=7)=>{c.beginPath();c.arc(x,y,r,a,b);c.fillStyle=fill;c.fill()};
    disc(80,'#17191c');disc(37,i?'#2b2e33':'#26282c');
    const [zero,step]=i?clock.revs:clock.speed;
    if(!i)for(let v=0;v<=210;v+=10){ // the small ring in km/h
      const a=(zero+step*v*.62137)*Math.PI/180;c.fillStyle='#3f8f92';c.fillRect(x-Math.sin(a)*40-1,y+Math.cos(a)*40-1,2,2)
    }
    for(let k=0;k<=(i?8:13);k++){
      const v=i?k:10*k,a=(zero+step*v)*Math.PI/180,r=v>99?54:55;
      c.save();c.translate(x-Math.sin(a)*r,y+Math.cos(a)*r);if(v>99)c.scale(.66,1);
      text(v,0,4.4,i?15:12.5,i&&k>5?'#e8564b':white,600,'center');c.restore()
    }
  });
  const [[a,b],[u,v]]=hubs;
  text('mph',a+22,b+27,12,pale,600,'center');
  text('x1000',u,v-39.5,9.5,pale,600,'center');
  // Red from six to eight thousand.
  c.beginPath();c.arc(u,v,66,...[6,8].map(k=>(clock.revs[0]+clock.revs[1]*k+90)*Math.PI/180));c.lineWidth=5;c.strokeStyle='#c4362c';c.stroke();
  // Neutral and the brakes' check light up at a stop.
  text('N',u-22,v-5,19,gear?dim:'#5fd28a',700,'center');
  // ---- Blue display under the rev counter: the gear and the riding mode.
  c.save();c.beginPath();c.rect(u-46,v+10,124,72);c.clip();
  c.beginPath();c.arc(u,v,69,0,7);c.fillStyle=blue;c.fill();c.restore();
  text(gear||'N',u-24,v+49,46,white,700,'center');
  text('TOUR',u+24,v+31,18,white,600,'center');
  // ---- Blue corners: miles since the start and fuel on the left, temperature on the right.
  const corner=[[.2205,1.1105],[.2165,1.1394],[.1680,1.1394],[.1635,1.1215],[.1480,1.0965],[.2080,1.1050]];
  shape(panes.left,corner.map(([x,y])=>[-x,y]),blue);shape(panes.right,corner,blue);
  const [x0,y0]=place(panes.left,[-.2165,1.1394]),[x1]=place(panes.right,[.1680,1.1394]);
  text('TRIP',x0+4,y0+16,13,white,600);
  text(trip.toFixed(1),x0+58,y0+42,27,white,700,'right');
  for(let k=0;k<6;k++){
    const t=k/5,X=x0+70+22*t+6*t*t,Y=y0+7+50*t;
    c.save();c.translate(X,Y);c.rotate(-.42-.35*t);c.fillStyle=k?white:deep;c.fillRect(-6,-3.4,12,6.6);c.restore()
  }
  for(let k=0;k<5;k++)box(x1+13-3.2*k,y0+49-10*k,12,7,1,k<3?white:deep);
  text('C',x1+34,y0+59,12,white,600,'center');text('H',x1+20,y0+7+6,11,'#ff8d80',600,'center');
  // A rider on a saddle: how the springs are set.
  c.fillStyle=white;c.beginPath();c.arc(x1+54,y0+16,6,0,7);c.fill();
  box(x1+48,y0+24,12,17,4,white);box(x1+50,y0+37,20,6,3,white);box(x1+42,y0+46,34,4,2,white);
  // ---- Lamps in the dark corners. Only what is true is lit.
  const arrow=(x,s)=>{c.beginPath();for(const [p,q] of [[13,0],[1,-11],[1,-5],[-11,-5],[-11,5],[1,5],[1,11]])c.lineTo(x+s*p,b-94+q);c.closePath();c.fillStyle=dim;c.fill()};
  arrow(236,-1);arrow(276,1);
  text('ABS',u+84,v-36,14,mph?dim:'#f0a63a',700,'center')
}

// c is the canvas, q a place on it in pixels from the top left. The shader has
// revs in thousands a minute and pace in mph.
const [L,R]=hubs.map(h=>`vec2(${h.map(v=>v.toFixed(2))})`);
export const gauge=`
// A white needle from the hub at p=0. a is clockwise from straight down, e one pixel of the picture.
vec3 ownNeedle(vec3 c,vec2 p,float a,float e){
  vec2 d=vec2(-sin(a),cos(a));
  float t=dot(p,d),s=abs(dot(p,vec2(d.y,-d.x))),r=length(p);
  float body=clamp((mix(3.1,1.9,t/66.)-s)/e+.5,0.,1.)*step(0.,t)*clamp((66.-t)/e+.5,0.,1.);
  c=mix(c*(1.-.45*clamp((7.-s)/7.,0.,1.)*step(0.,t)*step(t,66.)),vec3(.97,.97,.95),body);
  return mix(c,mix(vec3(.035),vec3(.16,.165,.175),clamp((r-8.)/3.,0.,1.)),clamp((12.5-r)/e+.5,0.,1.));
}
vec3 gauge(vec3 c,vec2 q){
  float e=max(1.,.7*(fwidth(q.x)+fwidth(q.y)));
  if(q.y<290.)return c;
  bool right=q.x>256.;
  vec2 p=q-(right?${R}:${L});
  if(dot(p,p)>4900.)return c;
  float a=right?${clock.revs[0].toFixed(1)}+${clock.revs[1].toFixed(1)}*clamp(revs,0.,8.2):${clock.speed[1].toFixed(2)}*clamp(pace,0.,132.);
  return ownNeedle(c,p,radians(a),e);
}`;
