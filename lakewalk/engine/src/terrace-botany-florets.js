// Four small, reusable patterns for the ray florets of a garden mum. Each
// pattern records illumination inside the whorl, pigment towards the throat,
// a height field for fine relief, and coverage. The cup of the flower and
// the arrangement of its leaves and stem are separate three-dimensional mesh.
import * as T from 'three';
import {TAU,clamp,random} from './geo.js';

const size=128,area=size*size,half=size*.5;
function flower(data,layer){
  const r=random(38771+413*layer),depth=new Float32Array(area);
  const base=area*layer;
  // Mature decorative, fine quill, pompon, and just-opening flowers have
  // different counts and proportions. Draw the broad outer rays first.
  const shape=[
    [[21,20,18,14,10,8],.162,.11],
    [[29,27,24,22,19,17,13,9],.101,.095],
    [[26,26,22,21,16,14,11],.135,.059],
    [[20,18,15,12,9],.112,.125]
  ][layer];
  const [rows,width,eye]=shape;
  let spin=r()*TAU;
  for(let j=0;j<rows.length;j++){
    const f=j/rows.length;
    const count=rows[j],reach=(.883-.644*f)*half;
    spin+=2.39996+.37*r();
    for(let i=0;i<count;i++){
      const a=spin+TAU*(i+.56*r())/count;
      const c=Math.cos(a),s=Math.sin(a);
      const length=reach*(.867+.209*r());
      const root=length*(.27-.23*f);
      const bend=(r()-.5)*width*length;
      const spread=width*length*(.804+.428*r());
      const h=.116+.729*f+r()*.056;
      const light=.719+.289*r(),curl=.079+.113*r(),age=.038+.246*r();
      const x0=half+c*root,x1=half+c*length,y0=half+s*root,y1=half+s*length;
      const extra=Math.ceil(Math.abs(bend)+spread)+1;
      const left=Math.max(0,Math.floor(Math.min(x0,x1))-extra),right=Math.min(size,Math.ceil(Math.max(x0,x1))+extra);
      const bottom=Math.max(0,Math.floor(Math.min(y0,y1))-extra),top=Math.min(size,Math.ceil(Math.max(y0,y1))+extra);
      for(let y=bottom;y<top;y++)for(let x=left;x<right;x++){
        const u=x+.5-half,v=y+.5-half;
        const t=(u*c+v*s-root)/(length-root);
        if(t<0||t>=1)continue;
        const lateral=v*c-u*s-bend*t*(1.-t)*3.84;
        const round=Math.min(1.,Math.sqrt((1.-t)*5.143));
        const w=lateral/(spread*(.24+.76*Math.sqrt(t))*round);
        if(Math.abs(w)>1.)continue;
        const k=x+y*size;
        const vein=.053*Math.cos(w*10.33+t*.463);
        const rise=h+curl*(w*w*.292+.73*t)+vein*.249;
        if(depth[k]>rise)continue;
        depth[k]=rise;
        const o=4*(k+base);
        const edge=.068*w*w+.064*w;
        data[o]=255*clamp(light*(.562+.426*Math.sqrt(t)+edge+vein+.052*r()));
        data[o+1]=255*clamp(age+.235*(1.-t)+.094*f);
        data[o+2]=255*clamp(rise);
        data[o+3]=255
      }
    }
  }
  // Irregular central disk with several dozen much smaller florets.
  for(let j=0;j<59;j++){
    const a=j*2.39996,radius=Math.sqrt(j/59.)*eye*half;
    const X=half+radius*Math.cos(a),Y=half+radius*Math.sin(a);
    const s=1.04+.98*r();
    for(let y=Math.floor(Y-s);y<=Math.ceil(Y+s);y++)for(let x=Math.floor(X-s);x<=Math.ceil(X+s);x++){
      const f=((x+.5-X)**2+(y+.5-Y)**2)/(s*s);
      if(f>1.)continue;
      const k=x+size*y,o=4*(base+k);
      depth[k]=.75-.065*f;
      data[o]=255*clamp(.653+.292*r()-.228*f);
      data[o+1]=251;data[o+2]=255*depth[k];data[o+3]=255
    }
  }
  // Where one ray passes over another it casts a thin line of shade.
  for(let k=size+1;k<area-size-1;k++){
    const h=depth[k];
    if(h===0)continue;
    const gap=Math.max(depth[k-1],depth[k+1],depth[k-size],depth[k+size])-h;
    const o=(base+k)*4;
    data[o]*=1.-.292*clamp((gap-.029)*6.6)
  }
}

export function rayFlorets(){
  const bytes=new Uint8Array(4*area*4);
  for(let j=0;j<4;j++)flower(bytes,j);
  const t=new T.DataArrayTexture(bytes,size,size,4);
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.needsUpdate=true;
  return t
}
