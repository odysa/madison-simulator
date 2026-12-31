import * as T from 'three';
import {TAU,clamp,random} from './geo.js';

function tiled(data,n,format){
  const map=new T.DataTexture(data,n,n,format);
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.anisotropy=2;map.needsUpdate=true;
  return map
}

// A periodic layer of lake sediment. Smooth interpolation across wrapped
// cells lets submerged bars and patches of darker fines cross the seam.
function sediment(n,rnd){
  const field=new Float32Array(n*n);
  for(const [count,amount] of [[4,.53],[11,.36],[29,.21],[73,.12]]){
    const sample=Float32Array.from({length:count*count},()=>amount*(rnd()-.5));
    const weights=new Float32Array(n),cell=new Uint16Array(n);
    for(let i=0;i<n;i++){
      const pos=i*count/n,a=pos|0,b=pos-a;
      cell[i]=a;weights[i]=b*b*(3-2*b)
    }
    for(let j=0;j<n;j++){
      const k=cell[j],f=weights[j],s=k*count,t=(k+1)%count*count;
      for(let i=0;i<n;i++){
        const u=cell[i],v=u===count-1?0:u+1,g=weights[i];
        field[j*n+i]+=((1-g)*sample[s+u]+g*sample[s+v])*(1-f)+((1-g)*sample[t+u]+g*sample[t+v])*f
      }
    }
  }
  return field
}

// Wisconsin DNR WBIC 805400 describes a mixed sand, gravel, rock and muck
// bottom. Use that mix to model the appearance of the nearshore shelf.
// 3.14 metres to a tile. R is wet reflectance, G mineral warmth and BA store
// the two horizontal components of the bed normal for either time of day.
export function gravel(compact=false,bytes){
  if(bytes)return tiled(bytes,compact?256:512,T.RGBAFormat);
  const n=compact?256:512,mask=n-1,rnd=random(805400),silt=sediment(n,rnd);
  const data=new Uint8ClampedArray(n*n*4),relief=new Float32Array(n*n);
  for(let k=0;k<silt.length;k++){
    const noise=rnd()*4294967296;
    data[k*4]=114+silt[k]*122+((noise&255)+(noise>>8&255)-255)*.247;
    data[k*4+1]=150+silt[k]*94+(noise>>16&255)*.169;
    relief[k]=(noise>>24)*.00152
  }
  // Embed irregular pebbles in the finer matrix. Flat fragments overlap
  // the smaller grains and leave a narrow dark contact at their edges.
  const grains=compact?8900:17000;
  for(let j=0;j<grains+500;j++){
    const x=rnd()*n,y=rnd()*n,bar=silt[(y|0)*n+(x|0)];
    if(rnd()>.65+bar*1.88)continue;
    const r=j<grains ? .73+(compact?1.93:3.96)*rnd()**3 : (4.38+13*rnd()**2.47)*(n/512);
    const narrow=.48+rnd()*.49,angle=TAU*rnd(),c=Math.cos(angle),s=Math.sin(angle);
    const a=(rnd()-.5)*.55,b=(rnd()-.5)*.54;
    const rise=r*(.27+rnd()*.36),L=Math.ceil(r*1.28+.5);
    const scale=1/r,ecc=scale/narrow;
    const value=55+rnd()*130+bar*63,heat=36+194*rnd();
    for(let v=-L;v<=L;v++)for(let u=-L;u<=L;u++){
      const X=(x|0)+u,Y=(y|0)+v,dx=X+.5-x,dy=Y+.5-y;
      const i=(dx*c+dy*s)*scale,l=(dy*c-dx*s)*ecc;
      const u2=i*i,v2=l*l;
      if(u2+v2>2.34)continue;
      const d=u2*(1+a*l+.068*u2)+v2*(1+b*i+.068*v2);
      if(d>=1.63)continue;
      const k=(Y&mask)*n+(X&mask),p=k*4;
      if(d>=1){
        if(relief[k]<rise*.6)data[p]*=.685+(d-1)*.5;
        continue
      }
      const h=rise*Math.sqrt(1-d);
      if(h<relief[k])continue;
      data[p]=value*(1.035-.28*d*d)+19*(rnd()-.5)+14*silt[k];
      data[p+1]=heat;relief[k]=h
    }
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=y*n+x;
    const u=relief[y*n+((x-1)&mask)]-relief[y*n+((x+1)&mask)];
    const v=relief[((y-1)&mask)*n+x]-relief[((y+1)&mask)*n+x];
    const gain=127.5/Math.sqrt(4+u*u+v*v);
    data[k*4+2]=127.5+gain*u;data[k*4+3]=127.5+gain*v
  }
  return tiled(new Uint8Array(data.buffer),n,T.RGBAFormat)
}

// Approximate weak focusing from the existing cross-wind slope field.
// Parallel rays refract through the wave, spreading at troughs and bunching
// at crests. Store the inverse area change once rather than taking extra
// wave samples per fragment. The second channel holds a broader silt field.
export function convergence(slopes,bytes){
  if(bytes)return tiled(bytes,slopes.image.width,T.RGFormat);
  const {data,width:n}=slopes.image,patch=sediment(n,random(3741)),mask=n-1;
  const result=new Uint8ClampedArray(n*n*2);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*2,a=(y*n+((x-1)&mask))*2,b=(y*n+((x+1)&mask))*2;
    const c=(((y-1)&mask)*n+x)*2,d=(((y+1)&mask)*n+x)*2;
    const sx=(data[b]-data[a])*.0047,sz=(data[d+1]-data[c+1])*.0047;
    const cross=(data[d]-data[c])*(data[b+1]-data[a+1])*.0047*.0047;
    // An incoming vertical ray bends against the horizontal component
    // of the upward normal. Positive divergence thus concentrates light.
    const area=clamp((1-sx)*(1-sz)-cross,.46,2.4);
    result[i]=113/area;
    result[i+1]=127.5+379*patch[i>>1]
  }
  return tiled(new Uint8Array(result.buffer),n,T.RGFormat)
}

// Project the sightline through the air/water interface. Light entering the
// lake from the sun is bent separately, so a ripple focuses on the lakebed
// in a fixed place even if the observer walks around it. The same moving
// cross-wind field drives the normal and the soft ribbons of brighter light.
export const shallowWater=`
uniform sampler2D lakeBed;
uniform sampler2D focusField;
vec3 lakeShelf(vec2 q,vec3 view,vec3 normal,float depth,float shade,
               vec2 windUV,mat2 turn,float detail,vec2 dx,vec2 dz){
  vec3 ray=refract(-view,normal,.7502);
  vec2 bottom=q+ray.xz*(depth/max(.49,-ray.y));
  vec3 source=vec3(.7502*sun.x,sqrt(.4372+.5628*sun.y*sun.y),.7502*sun.z);
  vec2 entry=bottom+source.xz*(depth/source.y);
  vec2 lens=windUV+.132*(turn*(entry-q));
  float light=textureGrad(focusField,lens,.132*(turn*dx),.132*(turn*dz)).r-.50;
  float deposit=textureGrad(focusField,bottom*.067,dx*.067,dz*.067).g-.55;
  vec2 uv=bottom*(1./3.14)+vec2(.075,-.043)*deposit;
  vec4 gravel=textureGrad(lakeBed,uv,dx*.416,dz*.416);
  vec2 slope=gravel.ba*2.-1.;
  vec3 tilt=vec3(slope.x,sqrt(max(.01,1.-dot(slope,slope))),slope.y);
  float diffuse=max(0.,dot(tilt,source));
  float reveal=1.-smoothstep(.47,1.89,depth);
  float focus=1.+light*shade*(.135+.192*sun.y)*reveal;
  float tone=gravel.r*(.595+.513*diffuse)*focus;
  vec3 mineral=mix(vec3(.85,.953,.931),vec3(1.126,.91,.523),gravel.g);
  // Darker deposits absorb the warm end of the spectrum first.
  vec3 tint=vec3(.946,.984,.955)+vec3(.32,.19,.116)*deposit;
  vec3 bed=tone*mineral*tint*(.853+.147*shade);
  return mix(vec3(.401,.382,.288),bed,detail);
}
`;
