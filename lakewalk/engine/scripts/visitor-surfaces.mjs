// The full and compact atlases have the same chart layout. Integrate
// relief into the existing tangent/roughness layer, then filter the pair
// down for mobile. No new textures, samplers or downloads are introduced.
import {chart,border,shelter} from './visitor-lightmap.mjs';
import {complexion} from './visitor-complexion.mjs';
import {dye} from './visitor-weave.mjs';
import {clip,mix} from './visitor-shape.mjs';

const {sqrt,max,round,floor}=Math;
const byte=x=>round(clip(x,0,255));

function atlas(panel,fields,color,detail,part){
  const {x,y,z,active,size}=panel;
  const {height,rough,normal,cover}=fields;
  const pad=border(panel,part?6:11);
  const origin=part?1024*1024:0;
  // Use world distance to convert relief in millimetres to slope.
  // Adjacent points can be on two different UV islands. A length check
  // prevents bleeding an arm into a jersey or a mouth into the ear.
  function slope(a,b){
    if(!active[a]||!active[b])return 0;
    const dx=x[b]-x[a],dy=y[b]-y[a],dz=z[b]-z[a];
    const span=dx*dx+dy*dy+dz*dz;
    if(span>400)return 0;
    return (height[b]-height[a])/sqrt(max(part?.83:1.21,span))
  }
  for(let k=0;k<active.length;k++)if(!active[k]&&pad[k]>=0){
    const j=pad[k];
    const q=4*(origin+floor(k/size)*1024+k%size);
    const u=4*(origin+floor(j/size)*1024+j%size);
    color[q]=color[u];color[q+1]=color[u+1];color[q+2]=color[u+2]
  }
  const w=size>>1;
  for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    const k=2*(j*size+i);
    let count=0,du=0,dv=0,old=0,coat=0,grain=0;
    for(let di=0;di<4;di++){
      const q=pad[k+(di&1)+(di>>1)*size];
      if(q<0)continue;
      if(q%size>0&&q%size<size-1)du+=slope(q-1,q+1);
      dv+=slope(q-size,q+size);
      old+=normal[q];
      if(rough[q]>0){grain+=rough[q]*cover[q];coat+=cover[q]}
      count++
    }
    if(!count)continue;
    const start=4*((origin>>2)+j*512+i);
    const previous=old/count;
    const nx=(detail[start]-128)/127*previous-1.11*du/count;
    const ny=(detail[start+1]-128)/127*previous+1.11*dv/count;
    const scale=127/sqrt(1+.73*(nx*nx+ny*ny));
    detail[start]=byte(nx*scale+128);
    detail[start+1]=byte(ny*scale+128);
    if(coat>0)detail[start+2]=byte(mix(detail[start+2],255*grain/coat,coat/count))
  }
}

function halve(map,compact,width,linear){
  const small=width>>1;
  for(let y=0;y<small*1.5;y++){
    const extent=y>=small?small/2:small;
    for(let x=0;x<extent;x++){
      const k=4*(y*2*width+x*2),q=4*(y*small+x);
      for(let d=0;d<3;d++){
        const u=k+d,v=u+width*4;
        const a=map[u],b=map[u+4],c=map[v],h=map[v+4];
        compact[q+d]=round(linear?(a+b+c+h)*.25:.5*sqrt(a*a+b*b+c*c+h*h))
      }
    }
  }
}

export function wardrobeMaps(model,color,detail,compact,small){
  const shade=shelter(model.geometry);
  for(let part=0;part<2;part++){
    const n=1024>>part,area=n*n;
    const panel=chart(model,shade,part,n);
    const fields={height:new Float32Array(area),rough:new Float32Array(area),
      normal:new Float32Array(area),cover:new Float32Array(area)};
    if(part)complexion(model,panel,color,fields);
    else dye(model,panel,color,fields);
    atlas(panel,fields,color,detail,part)
  }
  halve(color,compact,1024,false);
  halve(detail,small,512,true)
}
