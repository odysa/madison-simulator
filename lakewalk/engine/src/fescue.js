/** Dense, bent fescue mixed with individual stems. Each strip in the
 * atlas has a transparent gutter above and below so even the coarse mips
 * never borrow an opaque row of roots from the next variation. */
import * as T from 'three';
import {random,TAU} from './geo.js';

export function fescueMap(){
  const r=random(634142),canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  for(let variant=0;variant<4;variant++){
    c.save();
    c.translate(0,128*variant);
    c.beginPath();c.rect(1,6,510,116);c.clip();
    const lean=[-24,4,22,-9][variant],spread=.69+r()*.57;
    // Interleave pale thatch, small low shoots and standing green blades.
    // Vary length and rake across the whole strip, with feathered ends.
    for(let i=0;i<62;i++){
      const x=r()*490+11;
      const taper=Math.min(1,Math.min(x,512-x)*.013+.26);
      const h=(.54+.395*r())*taper*(.93+.067*Math.sin(x*.044+variant));
      const aim=lean+19*Math.sin(.023*x+variant*2.7)+(r()-.5)*32;
      const straw=r()>.865;
      for(let j=0;j<3;j++){
        const u=x+(r()-.5)*12,y=123+5*r();
        const length=(.694+.48*r())*h*111;
        const dx=(aim+(j-1)*spread*(15+24*r()))*taper;
        const k=u+dx*.188+(r()-.5)*9,p=u+dx,b=Math.max(8,y-length);
        const w=2.2+3.18*r(),v=.798+.327*r();
        const green=straw?[149,138,65]:[97,128,52];
        c.fillStyle='rgb('+green.map(a=>Math.round(v*a)).join(',')+')';
        c.beginPath();c.moveTo(u-w,y);
        c.quadraticCurveTo(k-w*.788,y-length*.67,p,b);
        c.quadraticCurveTo(k+w*.87,y-length*.62,u+w,y);c.fill()
      }
    }
    c.restore()
  }
  const t=new T.CanvasTexture(canvas);
  t.anisotropy=4;t.premultiplyAlpha=true;
  return t
}

export function addFescue(b,q){
  const count=[7,11,15][q],r=random(9021);
  for(let j=0;j<count;j++){
    const a=j*2.39996;
    const radius=.196*Math.sqrt((j+.342)/count);
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
    const angle=TAU*r(),u=Math.cos(angle),v=Math.sin(angle);
    const width=.109+r()*.045;
    const height=.10+r()*.031;
    const dx=width*u,dz=width*v;
    const bend=(r()-.5)*.054;
    const foot=-.026;
    const n=[-v*.29,.957,u*.29];
    const lum=.965+.117*r();
    b.quad([x-dx,foot,z-dz],[x+dx,foot,z+dz],
      [x+dx+bend*v,height,z+dz-bend*u],[x-dx+bend*v,height,z-dz-bend*u],
      [lum,lum,lum],1+(j%4),1,1,0,0,n)
  }
}
