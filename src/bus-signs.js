// The route signs of the buses, drawn here with no font or art from outside.
// All buses share one sheet of 16 strips: 15 signs that change with the trips
// in sight, and the digits of the bus numbers.
import * as T from 'three';

export const STRIPS=15;
const WIDE=512,HIGH=64,FACE=448,amber='#ffab35';
/** What the front sign of a trip shows. The City's texts of A1 and D2 begin
 *  with the same digit as the label, the lamps show it only once. */
export function coachFace({label,text}){
  const [,digit]=label.match(/^[A-Z](\d)$/)??[];
  if(digit&&text.startsWith(digit+'-'))text=text.slice(2);
  const [to,via]=text.split(' VIA ');
  return {label,lines:via?[to,'VIA '+via]:[to],red:/^A\d?$/.test(label)}
}
const font=n=>`bold ${n}px "Arial Narrow",Arial,sans-serif`;
function strip(c,x,y,{label,lines,red}){
  c.save();c.translate(x,y);
  c.fillStyle='#08090a';c.fillRect(0,0,WIDE,HIGH);
  c.textBaseline='middle';c.textAlign='center';
  const ink=red?'#f7f8ff':amber,write=(s,x,y,size,max)=>{
    c.font=font(size);c.fillText(s,x,y,max)
  };
  if(red){c.fillStyle='#c5161d';c.fillRect(4,4,84,56)}
  c.fillStyle=ink;write(label,46,35,56,76);
  if(lines.length>1){
    write(lines[0],270,20,37,340);write(lines[1],270,48,24,340)
  }else write(lines[0],270,35,52,340);
  // At the rear only the letter or number, always amber. That sign is not
  // square, so its lettering is drawn narrow here.
  c.fillStyle=amber;c.translate(FACE+32,35);c.scale(.58,1);
  write(label,0,0,60,96);c.restore();
  // Rows of lamps. They melt away with distance.
  c.fillStyle='rgba(4,5,6,.28)';
  for(let i=0;i<HIGH;i+=4)c.fillRect(x,y+i,WIDE,1);
  for(let i=0;i<WIDE;i+=4)c.fillRect(x+i,y,1,HIGH)
}
export class SignSheet{
  constructor(){
    this.keys=Array(STRIPS).fill(null);this.used=Array(STRIPS).fill(-1);
    this.uniform={value:null};this.now=0;
    if(typeof document==='undefined')return;
    const image=document.createElement('canvas');
    image.width=2*WIDE;image.height=8*HIGH;
    const c=this.ink=image.getContext('2d');
    c.fillStyle='#000';c.fillRect(0,0,image.width,image.height);
    c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';
    c.font=font(60);
    for(let i=0;i<10;i++)c.fillText(i,WIDE+16+32*i,7*HIGH+35,30);
    const map=this.uniform.value=new T.CanvasTexture(image);
    map.anisotropy=8
  }
  /** A new picture begins: signs not asked for from now on may go. */
  tick(){this.now++}
  /** The strip with this sign, or -1 for a dark sign. */
  strip(sign){
    if(!sign?.text)return -1;
    const key=sign.label+'|'+sign.text;
    let i=this.keys.indexOf(key);
    if(i<0){
      // Take the strip that was out of sight for the longest time.
      i=this.used.indexOf(Math.min(...this.used));
      if(this.used[i]===this.now)return -1;
      this.keys[i]=key;
      if(this.ink){
        strip(this.ink,WIDE*(i>>3),HIGH*(i&7),coachFace(sign));
        this.uniform.value.needsUpdate=true
      }
    }
    this.used[i]=this.now;return i
  }
  dispose(){this.uniform.value?.dispose()}
}
// Reads the sheet. kind 0: the whole sign, 1: only its label, 2: the number
// of the bus, with uv.x from 0 to 4 for its four digits.
export const signPixels=`
vec3 lettering(vec2 uv,float strip,float number,float kind){
  vec2 dx=dFdx(uv),dy=dFdy(uv),from,size;
  if(kind<1.5){
    if(strip<0.)return vec3(.03,.033,.036);
    size=vec2(kind<.5?.4375:.0625,.125);
    from=vec2(.5*floor(strip/8.+.001),.875-.125*floor(mod(strip+.001,8.)));
    if(kind>.5)from.x+=.4375;
  }else{
    float i=clamp(floor(uv.x),0.,3.);
    size=vec2(.03125,.125);uv.x-=i;
    from=vec2(.5+.03125*mod(floor(number/pow(10.,3.-i)+.001),10.),0.);
  }
  return textureGrad(signs,from+uv*size,dx*size,dy*size).rgb;
}`;
