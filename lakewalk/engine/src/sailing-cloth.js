import * as T from 'three';
import {clamp} from './geo.js';
import {bend,idealSheet} from './sailing-rules.js';
import {headY,pinY,pinZ,boomRise,sides} from './sailing-forms.js';
import {pole} from './sailing-rig.js';
import {sheer,width} from './sailing-hull.js';

// Flat panel layout in metres. Integrating the roach adds about 0.4 m²
// to the basic triangle. Face markings sit on separate runs of sailcloth.
export const fabricW=3.08,fabricH=4.48;
const xPad=.048,yPad=.078;
const y0=pinY+.087,luff=headY-y0,foot=2.894;
const chord=v=>(1-v)*(foot+.552*v)+.034*v;
const shape=(u,v)=>{
  const x=u*chord(v),low=1-v;
  const y=v*luff+boomRise*x-.038*4*u*(1-u)*low**6;
  return [x,y]
};

// One small, original drawing carries panel joins, patches, sail numbers
// and the boat name. Red holds cloth density. Green and blue carry ink
// from the two sides, staggered so the far letters show through in sun.
export function sailPrint(compact=false){
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas'),scale=compact?152:256;
  const W=c.width=Math.round(scale*fabricW),H=c.height=Math.round(scale*fabricH);
  const pen=c.getContext('2d',{alpha:false});
  pen.setTransform(W/fabricW,0,0,-H/fabricH,xPad*W/fabricW,H-yPad*H/fabricH);
  pen.fillStyle='#f00000';
  pen.fillRect(-.2,-.2,fabricW+.4,fabricH+.4);
  const red=n=>'rgb('+n+',0,0)';
  const path=(coords,w,k,dash=[])=>{
    pen.beginPath();
    for(const [x,y] of coords)pen.lineTo(x,y);
    pen.lineCap='butt';pen.lineJoin='round';pen.lineWidth=w;
    pen.strokeStyle=red(k);pen.setLineDash(dash);pen.stroke()
  };
  const joint=(line,weight=1)=>{
    path(line,.018*weight,202);
    path(line,.009*weight,219);
    path(line,.005*weight,155,[.01,.007])
  };
  // Slight tension forks radiating from the three attachment points.
  // Long, shallow creases should remain legible in raking light.
  const crease=(x,y,angle,length,w,strength)=>{
    pen.save();pen.translate(x,y);pen.rotate(angle);
    const r=pen.createLinearGradient(0,-w,0,w);
    for(const [t,k] of [[0,233],[.29,184],[.52,218],[.63,255],[1,238]])r.addColorStop(t,red(k));
    pen.globalAlpha=strength;pen.fillStyle=r;pen.beginPath();
    pen.moveTo(0,-.1*w);pen.quadraticCurveTo(.23*length,-1.44*w,length,-.4*w);
    pen.quadraticCurveTo(.29*length,1.41*w,0,.1*w);pen.fill();
    pen.restore()
  };
  const corner=(x,y,r,start,end,steps)=>{
    for(let j=0;j<13;j++){
      const f=j/12,t=start+(end-start)*(f+.03*Math.sin(8*j));
      crease(x,y,t,r*(1.62+1.05*Math.sin(2.45*j)),.013+.0017*j,.33+.119*Math.cos(3.14*j))
    }
    for(let i=0;i<steps;i++){
      const R=r*(1-.77*i/(steps-1));
      pen.beginPath();pen.arc(x,y,R,0,2*Math.PI);
      pen.fillStyle=red(216-i*22);pen.fill();
      pen.lineWidth=.0058;pen.strokeStyle=red(144-i*13);pen.setLineDash([.012,.005]);pen.stroke()
    }
  };
  for(let i=0;i<16;i++){
    const v=i/16;
    crease(.012,v*luff,.196+.207*Math.sin(11*i),(.375+.179*Math.sin(5.34*i))*chord(v),
      .024+.011*Math.cos(i*3.7),.352)
  }
  joint([[0,.033],[.279,.147],shape(1,.181)]);
  joint([[0,.111],[.257,.341],shape(1,.354)]);
  for(let j=1;j<=6;j++){
    const y=.112+.608*j;
    joint([[0,y],[1.121,y+.466],[2.718,y+1.136]])
  }
  corner(.038,.038,.324,.243,1.55,4);
  corner(...shape(.998,0),.512,2.23,3.42,5);
  corner(...shape(.21,.998),.36,4.56,5.47,3);
  // Three batten pockets end in circular doubler patches.
  for(const [v,size] of [[.202,.671],[.546,.583],[.822,.386]]){
    const [x,y]=shape(1,v),a=x-size,b=y-.43*size;
    pen.beginPath();pen.arc(a,b,.078,0,2*Math.PI);
    pen.fillStyle=red(189);pen.fill();
    const rail=[[a,b],[x+.03,y+.013]];
    path(rail,.071,152);path(rail,.046,209);path(rail,.029,83);
    path([[a-.023,b+.029],[a+.018,b-.029]],.008,92)
  }
  for(const edge of [
    v=>shape(.001,v),v=>shape(.999,v),v=>shape(v,0)
  ]){
    const line=Array.from({length:29},(_,i)=>edge(i/28));
    path(line,.078,141);
    path(line,.065,193);
    path(line,.052,118,[.009,.006]);
    path(line,.044,180);
    path(line,.014,104)
  }
  // An original stitched patch low on the luff. Use the density
  // channel only, so it silhouettes against the sun on both tacks.
  pen.save();
  pen.translate(.448,.516);pen.rotate(.106);
  pen.fillStyle=red(29);pen.fillRect(-.076,-.079,.152,.158);
  pen.lineWidth=.003;pen.strokeStyle=red(144);
  pen.setLineDash([.006,.006]);pen.strokeRect(-.071,-.074,.142,.148);
  pen.setLineDash([]);pen.beginPath();pen.arc(0,.011,.041,0,2*Math.PI);
  pen.lineWidth=.008;pen.strokeStyle=red(197);pen.stroke();
  pen.fillStyle=red(211);pen.fillRect(-.043,-.051,.086,.005);
  pen.restore();
  // Paint both sides of the fleet lettering. Keep a gap between the two
  // runs so each reads separately when sunlight comes through the cloth.
  pen.globalCompositeOperation='lighter';
  function marks(x,y,h,reverse){
    pen.save();pen.translate(x,y);pen.scale(reverse?-h:h,h);
    pen.strokeStyle=reverse?'#0000fa':'#00fa00';pen.setLineDash([]);
    pen.lineWidth=.158;pen.lineJoin='miter';pen.lineCap='square';
    pen.beginPath();
    pen.moveTo(-.982,.919);pen.lineTo(-.982,.341);
    pen.bezierCurveTo(-.982,-.019,-.405,-.019,-.405,.341);
    pen.lineTo(-.405,.919);
    pen.moveTo(-.086,.919);pen.lineTo(.107,.091);
    pen.lineTo(.251,.091);pen.lineTo(.448,.762);
    pen.lineTo(.643,.091);pen.lineTo(.778,.091);pen.lineTo(.98,.919);
    pen.stroke();pen.restore()
  }
  marks(.521,2.682,.298,false);
  marks(.501,3.074,.296,true);

  // Small stencil bank in the unused corner above the leech. The two
  // ink channels carry five original digits each. Every visitor's boat
  // can carry its own sail number without another texture or draw.
  const figures=[
    'M-24 50 C-24 105 24 105 24 50 C24 -5 -24 -5 -24 50 Z',
    'M-19 71 L5 90 L5 9 M-14 9 L24 9',
    'M-23 73 C-17 102 24 97 24 71 C24 47 -12 33 -23 9 L25 9',
    'M-23 78 C-13 100 23 93 22 72 Q21 51 -3 51 C32 52 31 9 0 9 Q-17 9 -24 24',
    'M13 9 L13 91 L7 91 L-25 33 L25 33',
    'M21 90 L-16 90 L-20 54 C8 72 31 50 22 24 Q10 -4 -19 17',
    'M18 86 C-8 106 -31 64 -22 28 C-15 -7 28 7 23 36 C19 60 -17 59 -22 33',
    'M-21 91 L24 91 L-12 9',
    'M0 51 C-31 51 -29 92 0 92 C29 92 31 51 0 51 C-35 51 -32 8 0 8 C32 8 35 51 0 51 Z',
    'M-15 12 C14 -4 27 35 22 68 C17 99 -18 100 -23 73 C-28 45 10 33 23 64'
  ];
  for(let i=0;i<figures.length;i++){
    pen.save();pen.translate(1.559+.311*(i%5),2.983);pen.scale(.00358,.00358);
    pen.strokeStyle=i<5?'#00fa00':'#0000fa';pen.setLineDash([]);
    pen.lineWidth=15.68;pen.lineJoin='round';pen.lineCap='square';
    pen.stroke(new Path2D(figures[i]));pen.restore()
  }
  // Spare cloth above the leech is the hull's hand-lettered nameplate.
  pen.setTransform(1,0,0,1,0,0);
  pen.font='italic bold '+Math.round(.073*H)+'px Georgia,serif';
  pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle='#00fe00';
  pen.fillText('Mendota',.806*W,.138*H,.333*W);
  const print=new T.CanvasTexture(c);
  print.name='Dinghy cloth and varnish lettering';
  print.anisotropy=compact?1:3;
  return print
}

const sideStay=(sign,height)=>{
  const z=-1.262,x=width(z)*.86*sign;
  const y=sheer(z)+.008+.154,h=headY-.569,t=(height-y)/(h-y);
  return [x*.972*(1-t)+.036*sign*t,height,(z+.006)*(1-t)+pole(h)*t]
};

// Cloth and ribbon triangles share the same indexed stream. Accumulate
// area-weighted normals directly into its dynamic buffer. This avoids
// allocating temporary vectors or rebinding attributes for every sail.
function surfaceNormals(g){
  const i=g.index.array,p=g.attributes.position.array,n=g.attributes.normal.array;
  n.fill(0);
  for(let j=0;j<i.length;j+=3){
    const a=3*i[j],b=3*i[j+1],c=3*i[j+2];
    const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2];
    const u=p[a]-p[b],v=p[a+1]-p[b+1],w=p[a+2]-p[b+2];
    const X=y*w-z*v,Y=z*u-x*w,Z=x*v-y*u;
    n[a]+=X;n[a+1]+=Y;n[a+2]+=Z;
    n[b]+=X;n[b+1]+=Y;n[b+2]+=Z;
    n[c]+=X;n[c+1]+=Y;n[c+2]+=Z
  }
  for(let j=0;j<n.length;j+=3){
    const x=n[j],y=n[j+1],z=n[j+2];
    const f=1/(Math.sqrt(x*x+y*y+z*z)||1);
    n[j]=x*f;n[j+1]=y*f;n[j+2]=z*f
  }
  g.attributes.normal.needsUpdate=true
}

// A yarn on each face follows the sail's curved skin. Sample the actual two triangles of its moving panel. A light
// stand-off lets the near color stay visible as the cloth changes draft.
function yarn(sail,r,air,boom,loose,t){
  const {across:x,up:y,position:p}=sail;
  const {side,base,steps,attachment,length,span}=r;
  const row=x+1,v0=Math.floor(attachment/row)/y,u0=attachment%row/x;
  const start=chord(v0)*u0;
  const windward=side===air.tack;
  // An undertrimmed sail lifts the windward yarn first. Pull it too
  // tight and the leeward yarn begins to tumble in separated flow.
  const trim=Math.abs(boom)-idealSheet(air.angle);
  const stall=bend(.049,.224,windward?trim:-trim);
  const upset=Math.max(.37*loose,stall,1-bend(.45,.71,Math.abs(air.trueAngle??air.angle)));
  const lift=(windward?.601:-.253)*stall-.069-.123*loose;
  const flutter=.008+.039*upset;
  const phase=t*(10.73+1.56*side)+base;
  const X=p.getX(attachment),Y=p.getY(attachment),Z=p.getZ(attachment);
  p.setXYZ(base,X,Y-span*.5,Z);p.setXYZ(base+1,X,Y+span*.5,Z);
  for(let j=1;j<=steps;j++){
    const f=j/steps,k=base+2*j;
    const wave=Math.sin(phase-5.7*f)+.345*Math.cos(1.33*phase-8.4*f);
    const rise=f*(length*lift+flutter*wave);
    const run=f*length*(1-.444*lift*lift-.16*upset);
    const v=clamp(v0+(rise-run*boomRise)/luff,0,.999);
    const u=clamp((start+run)/chord(v),0,.999);
    const i=Math.floor(x*u),h=Math.floor(y*v),a=h*row+i,b=a+1,c=b+row,d=c-1;
    const du=u*x-i,dv=v*y-h,wa=1-Math.max(du,dv),wc=Math.min(du,dv);
    const wb=du-wc,wd=dv-wc;
    const X=wa*p.getX(a)+wb*p.getX(b)+wc*p.getX(c)+wd*p.getX(d);
    const Y=wa*p.getY(a)+wb*p.getY(b)+wc*p.getY(c)+wd*p.getY(d);
    const Z=wa*p.getZ(a)+wb*p.getZ(b)+wc*p.getZ(c)+wd*p.getZ(d);
    const dx=p.getX(b)-p.getX(a),dz=p.getZ(b)-p.getZ(a);
    const gap=side*(.003+f*(.011+flutter*(.87+.61*Math.cos(phase-7*f))));
    const amount=gap/Math.sqrt(dx*dx+dz*dz);
    const half=.5*span*(1-.194*f);
    p.setXYZ(k,X+dz*amount,Y-half,Z-dx*amount);
    p.setXYZ(k+1,X+dz*amount,Y+half,Z-dx*amount)
  }
}

export class Mainsail{
  constructor(remote){
    const g=this.geometry=new T.BufferGeometry();
    const x=this.across=remote?11:23,y=this.up=remote?17:35;
    const index=[],uv=[];
    this.cut=new Float32Array((x+1)*(y+1));
    for(let j=0;j<=y;j++)for(let i=0;i<=x;i++){
      const [u,v]=shape(i/x,j/y),n=i+j*(x+1);
      uv.push((xPad+u)/fabricW,(yPad+v)/fabricH);
      this.cut[n]=v+y0;
      if(i&&j)index.push(n-x-2,n-x-1,n,n-x-2,n,n-1)
    }
    // The luff yarns, leech telltales, shroud markers and wind pennant
    // are part of this same dynamic mesh. Snap each root to a real vertex.
    this.ribbons=[];
    const ribbon=(length,span,hue,anchor,row,column,side=0)=>{
      const base=uv.length/2,steps=remote?5:9;
      const attachment=Math.round(row*y)*(x+1)+Math.round(column*x);
      this.ribbons.push({length,span,hue,anchor,side,base,steps,attachment});
      for(let j=0;j<=steps;j++){
        const i=base+j*2;
        uv.push(-3+j/steps,hue,-3+j/steps,hue);
        if(j)index.push(i-2,i-1,i,i,i-1,i+1)
      }
    };
    ribbon(.454,.117,2,[0,headY+.174,pole(headY+.066)],0,0);
    ribbon(.243,.018,0,null,.305,1);
    ribbon(.214,.016,0,null,.696,1);
    if(!remote)for(const s of sides){
      const hue=s>0?1:0;
      ribbon(.198,.012,hue,null,.151,.219,s);
      ribbon(.163,.009,hue,null,.578,.194,s);
      ribbon(.17,.012,hue,sideStay(s,1.365),0,0,s)
    }
    this.position=new T.BufferAttribute(new Float32Array(uv.length*1.5),3).setUsage(T.DynamicDrawUsage);
    g.setIndex(index);g.setAttribute('position',this.position);
    g.setAttribute('normal',new T.BufferAttribute(new Float32Array(this.position.array.length),3).setUsage(T.DynamicDrawUsage));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.boundingSphere=new T.Sphere(new T.Vector3(0,2.643,-.566),3.895)
  }
  update(pose,air,t){
    const {across:x,up:y,position:p}=this;
    const {load,boom}=pose;
    const gybe=clamp(boom*9,-1,1);
    const pressure=load*gybe,loose=1-load;
    for(let j=0;j<=y;j++){
      const v=j/y,b=1-v,width=chord(v);
      // Twist the head farther off than the foot. The center of the
      // draft is just forward of 40% chord. Keep the luff on the track.
      const angle=boom+v*(gybe*(.052+.136*load)+.028*loose*Math.sin(7*t+v*12));
      const s=Math.sin(angle),c=Math.cos(angle);
      const draft=width*(.014*gybe+.093*pressure)*(.16+.84*(1-b**8));
      const ripple=(.004+.044*loose)*Math.min(1,v*20)*Math.min(1,b*7);
      const sway=ripple*Math.sin(15.72*t-11.3*v);
      for(let i=0;i<=x;i++){
        const u=i/x,k=j*(x+1)+i,a=u*width;
        const bend=4*u*(1-u)*(1.28-.602*u);
        const fluting=ripple*Math.sin(10.39*t-9.35*u+22.41*v)*(.22+.58*u);
        const d=draft*bend+u*(sway*u+fluting);
        p.setXYZ(k,a*s+d*c,this.cut[k]+sway*.202*u,pinZ+v*.069+a*c-d*s)
      }
    }
    for(const r of this.ribbons){
      const {base,length,span,hue,anchor,side,steps,attachment}=r;
      if(side&&!anchor){yarn(this,r,air,boom,loose,t);continue}
      const a=anchor?-air.angle:Math.atan2(p.getX(attachment)-p.getX(attachment-1),
        p.getZ(attachment)-p.getZ(attachment-1));
      const sin=Math.sin(a),cos=Math.cos(a);
      const X=anchor?anchor[0]:p.getX(attachment),Y=anchor?anchor[1]:p.getY(attachment),Z=anchor?anchor[2]:p.getZ(attachment);
      const flutter=anchor?.013:.014+.044*loose;
      const sag=anchor?.14:.092+.61*loose;
      const phase=t*(12.14+1.42*hue)+base;
      for(let j=0;j<=steps;j++){
        const f=j/steps;
        const curl=flutter*f*(Math.sin(phase-6.05*f)+.44*Math.cos(1.57*phase-9.29*f))+.013*side*f;
        const run=length*f*(1-.38*sag*sag);
        const wx=X+sin*run+cos*curl,wz=Z+cos*run-sin*curl;
        const wy=Y+f*(.86*flutter*Math.cos(1.27*phase-7.2*f)-length*f*sag);
        const half=.5*span*(1-(hue===2?.86:.194)*f),i=base+2*j;
        p.setXYZ(i,wx,wy-half,wz);p.setXYZ(i+1,wx,wy+half,wz)
      }
    }
    p.needsUpdate=true;
    surfaceNormals(this.geometry)
  }
}
