// Floor, wall and roof textures for the badminton hall, drawn on open.
// Lamp pools and corner shade are painted in, so the room needs few lights.
import * as T from 'three';
import {HALL,columns,crossColumns} from './badminton-plan.js';

const {north:N,south:S,east:E,west:W,top:H,deck:D}=HALL;
// Phones and software renderers draw every texture at half the size.
let detail=1;
export const setDetail=k=>{detail=k};
export function canvas(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  return c
}
const scaled=(w,h,draw)=>canvas(Math.round(w*detail),Math.round(h*detail),draw);
export function texture(image,srgb=true){
  const t=new T.CanvasTexture(image);
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=detail<1?4:16;
  return t
}
// The hall looks the same on every visit.
let seed=7;
const random=()=>(seed=seed*16807%2147483647)/2147483647;
export const restart=()=>{seed=7};

const shade='64,53,51';
export function wash(c,x,y,w,h,stops,vertical=true){
  const a=c.createLinearGradient(x,y,x+(vertical?0:w),y+(vertical?h:0));
  stops.forEach(([t,v])=>a.addColorStop(t,typeof v==='string'?v:`rgba(${shade},${v})`));
  c.fillStyle=a;c.fillRect(x,y,w,h)
}
function pool(c,x,y,rx,ry,color,alpha){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const a=c.createRadialGradient(0,0,0,0,0,1);
  a.addColorStop(0,`rgba(${color},${alpha})`);a.addColorStop(1,`rgba(${color},0)`);
  c.fillStyle=a;c.fillRect(-1,-1,2,2);c.restore()
}
// Maple strips. The board that crosses the edge of the tile repeats on the
// other side with its grain, so the seams never line up across the room.
export function planks(){
  const size=2048*detail,rows=72,c=canvas(size,size,g=>{
    const h=size/rows;
    for(let r=0;r<rows;r++){
      let x=-random()*510;
      const widths=Array.from({length:4+Math.floor(random()*3)},()=>.45+random()*1.2);
      const scale=size/widths.reduce((a,b)=>a+b,0);
      for(const width of widths){
        const len=width*scale,tone=65+random()*10-(random()<.09?6:0),hue=33+random()*5;
        const grain=random(),paint=`hsl(${hue} ${55+random()*13}% ${tone}%)`;
        for(const start of x<0?[x,x+size]:[x]){
          g.save();g.translate(start,r*h);
          g.fillStyle=paint;g.fillRect(0,0,len+1,h+1);
          g.beginPath();g.rect(0,0,len,h);g.clip();
          for(let k=0;k<19;k++){
            const y=(k+.5+.53*Math.sin(k*47+grain*50))*h/19,bend=(grain-.5)*18+3*Math.cos(k+grain*4);
            g.lineWidth=k%4?.56:1.3;
            g.strokeStyle=k%3?'rgba(111,54,16,.085)':'rgba(255,245,212,.16)';
            g.beginPath();g.moveTo(0,y);
            g.bezierCurveTo(len*.34,y+bend,len*.72,y-bend*(.2+k/14),len,y+(grain-.5)*3);g.stroke()
          }
          g.fillStyle='rgba(78,44,26,.46)';g.fillRect(0,0,1.25,h);
          g.fillStyle='rgba(255,242,194,.42)';g.fillRect(1.25,0,1,h);g.restore()
        }
        x+=len
      }
      g.fillStyle='rgba(89,46,18,.33)';g.fillRect(0,r*h,size,1);
      g.fillStyle='rgba(255,246,218,.28)';g.fillRect(0,r*h+1,size,.85)
    }
    for(let i=0;i<530;i++){
      const x=random()*size,y=random()*size;
      g.beginPath();g.arc(x,y,30+120*random(),i,i+.1+random()*.55);
      g.strokeStyle=i%3?'rgba(255,253,242,.17)':'rgba(76,39,17,.09)';g.lineWidth=i%6?.65:2.4;g.stroke()
    }
  });
  const t=texture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
// Lamp pools, dark edges and the contact shade under benches and posts.
export function floorLight(){
  return texture(scaled(512,512,(c,w,h)=>{
    c.setTransform(w/(S-N),0,0,-h/(W-E),-N*w/(S-N),W*h/(W-E));
    c.fillStyle='#ececec';c.fillRect(N,E,S-N,W-E);
    for(let x=N+3;x<S;x+=5.4)for(let z=E+3;z<W;z+=4.7)pool(c,x,z,3.75,3.6,'255,255,255',.84);
    for(const d of [-1,1]){
      const stops=[[0,.85],[.1,.49],[.4,.14],[1,0]];
      wash(c,d>0?N:S,E,d*1.9,W-E,stops,false);
      wash(c,N,d>0?E:W,S-N,d*2.15,stops)
    }
    for(const x of [-4.3,.9,5.6]){
      pool(c,x,E+.64,1.7,1,'0,0,0',.48);
      for(const s of [-1,1])pool(c,x+s*.85,E+.62,.27,.35,'0,0,0',.86)
    }
    for(const [x,z] of [[-4.9,1.05],[-3.7,.6],[1.5,1],[5.2,1.05]])pool(c,x,E+z,.51,.29,'0,0,0',.95);
    for(const s of [-1,1])pool(c,s*3.24,0,.46,.57,'0,0,0',.56)
  }),false)
}
export function wallMap(side){
  const along=side==='south'||side==='north',east=side==='east',lo=along?E:N,span=along?W-E:S-N,h=east?3.9:H;
  return texture(scaled(2048,east?256:512,(c,w,ht)=>{
    c.setTransform(w/span,0,0,-ht/h,-lo*w/span,ht);
    wash(c,lo,0,span,h,[[0,'#b19a8b'],[.19,'#e1d6cd'],[.48,'#e6e1dc'],[.72,'#d9dce0'],[1,'#b5b5b5']]);
    for(let x=lo;x<lo+span;x+=2.44){
      c.fillStyle=`rgba(140,130,118,${random()*.055})`;c.fillRect(x,0,2.44,h);
      c.fillStyle='rgba(91,79,72,.33)';c.fillRect(x,0,.023,h);
      c.fillStyle='rgba(255,254,246,.78)';c.fillRect(x+.023,0,.021,h)
    }
    for(let y=.61;y<h;y+=.203){
      c.fillStyle='rgba(94,85,80,.08)';c.fillRect(lo,y,span,.012);
      c.fillStyle='rgba(255,255,255,.34)';c.fillRect(lo,y+.012,span,.012)
    }
    if(east){
      wash(c,N,2.55,span,1.35,[[0,0],[.62,.14],[1,.46]]);
      for(let x=N+1.45;x<S;x+=2.75)pool(c,x,2.96,1.45,1.8,'255,249,236',.69)
    }else{
      const step=along?4.7:5.4;
      for(let x=lo+3;x<lo+span;x+=step){
        pool(c,x,4.15,step*.63,3.6,'255,254,248',.52);
        pool(c,x,7.8,step*.65,2.3,'249,251,255',.72)
      }
      wash(c,lo,4.43,span,.87,[[0,0],[.65,.09],[1,.36]]);
      wash(c,lo,H-.85,span,.85,[[0,0],[1,.32]]);
      for(const x of along?columns:crossColumns){
        wash(c,x-1.1,0,2.2,h,[[0,0],[.24,.09],[.37,.34],[.63,.32],[.79,.08],[1,0]],false)
      }
    }
    for(const s of [1,-1])wash(c,s>0?lo:lo+span,0,s*1.45,h,[[0,.39],[.3,.16],[1,0]],false);
    wash(c,lo,.45,span,.35,[[0,.42],[.3,.09],[1,0]]);
    const contact=(x,y,a,b,blur)=>{
      c.shadowColor='rgba(52,38,30,.64)';c.shadowOffsetY=blur*.48;c.shadowBlur=blur;
      c.fillStyle='#837873';c.fillRect(x-a/2,y,a,b);c.shadowColor='transparent';c.shadowOffsetY=0
    };
    if(along)for(const z of [0,16.6]){
      if(side==='south')contact(z,2.19,6.57,2.13,9);
      contact(z,.08,6.58,2.07,16)
    }
    if(side==='south')contact(-6.9,2.94,2.96,1.32,14);
    if(east)for(const x of [N+2.2,S-2.2])contact(x,0,1.94,2.21,10)
  }))
}
export function roofMap(spots){
  const span=W-E+5,lo=(E+W)/2-2-span/2;
  return texture(scaled(1024,1024,(c,w,h)=>{
    c.setTransform(w/(S-N+1),0,0,-h/span,-(N-.5)*w/(S-N+1),h+lo*h/span);
    c.fillStyle='#c0c1c2';c.fillRect(N-1,lo,S-N+2,span);
    for(let x=N-.5;x<S+1;x+=.24){
      c.fillStyle='#a7a8a9';c.fillRect(x,lo,.044,span);
      c.fillStyle='#d6d6d5';c.fillRect(x+.044,lo,.043,span)
    }
    for(const [x,z] of spots)pool(c,x,z,3.35,3.12,'255,254,247',.8);
    for(let z=E+1.2;z<W;z+=3.73)wash(c,N,z-.48,S-N,.96,[[0,0],[.5,.31],[1,0]]);
    for(let x=N+2;x<S;x+=2.9)wash(c,x-.25,lo,.5,span,[[0,0],[.5,.32],[1,0]],false);
    wash(c,-12.7,lo,2.6,span,[[0,0],[.5,.46],[1,0]],false)
  }))
}
// Wooden kickboard around the room.
export const kickboard=()=>texture(canvas(512,64,(c,w,h)=>{
  for(let i=0;i<w;i+=16){
    c.fillStyle=`hsl(31,48%,${40+random()*9}%)`;c.fillRect(i,0,16,h);
    for(let j=0;j<5;j++){c.fillStyle='rgba(66,35,12,.12)';c.fillRect(i+random()*16,0,1,h)}
    c.fillStyle='rgba(74,33,16,.37)';c.fillRect(i,0,1,h)
  }
  wash(c,0,0,w,h,[[0,.55],[.14,0],[.71,0],[1,.44]])
}));
// Gray wall pads under the court signs.
export const padding=()=>texture(canvas(128,384,(c,w,h)=>{
  wash(c,0,0,w,h,[[0,'#343336'],[.015,'#625f63'],[.045,'#838086'],[.12,'#76747a'],[.78,'#706e74'],
    [.96,'#656469'],[1,'#464347']],false);
  wash(c,0,0,w,h,[[0,'#a3a0a4'],[.02,0],[.61,.03],[.95,.26],[1,.65]]);
  for(let i=0;i<620;i++){c.fillStyle='rgba(28,21,27,.09)';c.fillRect(random()*w,random()*h,1,2)}
}));
// The red edge of the fourth-floor track.
export const trackEdge=()=>texture(canvas(1536,48,(c,w,h)=>{
  wash(c,0,0,w,h,[[0,'#ae2230'],[.21,'#b8222d'],[.94,'#981824'],[1,'#68131b']]);
  for(let x=90;x<w;x+=117){
    c.fillStyle='rgba(52,4,9,.39)';c.fillRect(x,0,1,h);
    c.fillStyle='rgba(251,140,123,.26)';c.fillRect(x+1,0,1,h)
  }
}));
// Doors and windows behind the track.
export const trackWall=()=>texture(canvas(1024,160,(c,w,h)=>{
  wash(c,0,0,w,h,[[0,'#9a9894'],[.29,'#d4d4d1'],[.67,'#c7c6c4'],[1,'#888382']]);
  for(let x=1;x<S-N;x+=2.4){
    const a=(x-.45)*w/(S-N),b=1.7*w/(S-N);
    c.fillStyle='#7b7c81';c.fillRect(a-2,48,b+4,82);
    wash(c,a,50,b,78,[[0,'#474c54'],[.6,'#646971'],[1,'#7e8183']]);
    c.fillStyle='#b3b5b4';c.fillRect(a+b*.5,50,2,78);c.fillRect(a,73,b,1.5)
  }
}));
export const exitSign=()=>texture(canvas(128,64,(c,w,h)=>{
  c.fillStyle='#eee8dc';c.fillRect(0,0,w,h);c.fillStyle='#ed2416';
  c.font='bold 47px Arial';c.fillText('EXIT',9,49)
}));
// Rooftops outside the high windows.
export const skyline=()=>texture(canvas(1536,144,(c,w,h)=>{
  wash(c,0,0,w,h,[[0,'#9ac5e8'],[.62,'#e1eef7'],[1,'#fffafa']]);
  for(let i=0;i<2;i++)for(let x=-20;x<w;){
    const b=(i?12:21)+random()*(i?44:61),l=49+random()*134;
    c.fillStyle=i?'#bacad5':'#cedce7';c.fillRect(x,h-b,l,b);
    c.fillStyle='#eff2f2';c.fillRect(x,h-b,l,2);
    if(random()>.35)c.fillRect(x+8,h-b-5,23,5);
    c.fillStyle=i?'#87a6bf':'#abc3d7';
    for(let y=h-b+6;y<h;y+=12)for(let a=x+4;a<x+l-7;a+=9)c.fillRect(a,y,6,7);
    c.fillStyle='rgba(240,242,242,.45)';c.fillRect(x,h-b,8,b);x+=l+7+random()*48
  }
}));
// Court numbers only. The real signs also carry names.
export function courtSign(n){
  return canvas(1056,344,(c,w,h)=>{
    c.fillStyle='#9a9ca3';c.fillRect(0,0,w,h);c.fillStyle='#b3202c';c.beginPath();
    c.moveTo(0,46);c.lineTo(640,46);c.lineTo(540,h-46);c.lineTo(0,h-46);c.fill();
    c.fillStyle='#f4f2ec';c.font='700 92px "DM Sans Variable",Arial,sans-serif';
    c.textBaseline='middle';c.fillText('COURT',66,h/2+4);
    c.fillStyle='#b3202c';c.font='800 330px "DM Sans Variable",Arial,sans-serif';
    c.fillText(String(n),690,h/2+18);
    wash(c,0,0,w,h,[[0,.22],[.17,0],[.86,0],[1,.24]]);
    for(let x=230;x<w;x+=340)pool(c,x,78,195,200,'255,250,244',.2)
  })
}
