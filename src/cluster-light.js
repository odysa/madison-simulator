import * as T from 'three';
import {selectLights} from './emitter-kernel.js';
import {nativeKernels} from './walk-bridge.js';

// WebGL2: build conservative lists without reading the depth buffer back
// to the CPU. The gather shader chooses a slice from actual visible depth.
// One 8-bit ID per slot, zero terminates a list. No per-pixel linked lists.
const X=16,Y=12,Z=12,slots=48,limit=192;
const {smoothstep,clamp}=T.MathUtils;
export const slice=z=>clamp(Math.floor(2*Math.log2(Math.max(3,z)/3)),0,Z-1);
const frac=x=>x-Math.floor(x);
function texture(data,w,h,format,type){
  const t=new T.DataTexture(data,w,h,format,type);
  t.needsUpdate=true;
  return t
}
// Bound each logarithmic frustum cell with a view-space box. Rebuild
// one-dimensional slopes only on a projection change (including jitter).
// Reject a sphere only when it cannot reach any point inside the box.
const nearEdge=Array.from({length:Z},(_,k)=>k===0?0:3*2**(k/2));
const farEdge=nearEdge.slice(1).concat(122);
function axisBounds(slopes,size,scale,offset){
  for(let i=0;i<=size;i++)slopes[i]=(2*i/size-1+offset)/scale
}
function gap(value,lo,hi,a,b){
  return Math.max(0,lo*(lo<0?b:a)-value,value-hi*(hi<0?a:b))
}
export class ClusterLight{
  constructor(){
    this.ids=new Uint8Array(X*Y*Z*slots);
    this.counts=new Uint8Array(X*Y*Z);
    this.values=new Float32Array(limit*12);
    this.uniforms={
      bins:{value:texture(this.ids,X*slots/4,Y*Z,T.RGBAIntegerFormat,T.UnsignedByteType)},
      emitters:{value:texture(this.values,3,limit,T.RGBAFormat,T.FloatType)},
      clusterCount:{value:0}
    };
    this.sx=new Float64Array(X+1);this.sy=new Float64Array(Y+1);
    this.center=new T.Vector3();this.list=[];
  }
  update(game,cam,w,h,deviceBins=false,wasm){
    const {uniforms:u,ids,counts,list,values,center}=this;
    this.candidates=this.rejected=this.count=this.overflow=this.max=0;u.clusterCount.value=0;
    const night=game?.light.u.twilight?.value??game?.light.u.climate.value.y;
    if(!night||!game.q)return;
    list.length=0;
    if(deviceBins){
      if(wasm===undefined)wasm=nativeKernels('emitters');
      const count=selectLights(wasm,this,game,cam,w,h,night);
      if(count!==undefined){this.count=count;return}
    }
    const e=cam.position,p=cam.projectionMatrix.elements;
    const {sx,sy}=this;
    if(!deviceBins){axisBounds(sx,X,p[0],p[8]);axisBounds(sy,Y,p[5],p[9])}
    const tile=(v,n)=>clamp(Math.floor((.5+.5*v)*n),0,n-1);
    const add=(s,street)=>{
      const dx=s.x-e.x,dz=s.z-e.z;
      const range=street?108:58;
      if(Math.abs(dx)>range||Math.abs(dz)>range)return;
      const dist2=dx*dx+dz*dz+(s.y-e.y)**2;
      if(dist2>range*range)return;
      const d=Math.sqrt(dist2);
      let gain;
      if(street)gain=(1-s.weight)*night;
      else{
        // Tall floors still show the lit room. Only windows low enough
        // to illuminate the pavement need an exterior spill volume.
        const ground=s.floor??=game.world.altitude(s.x,s.z);
        if(s.y-ground>5.5||s.y-ground<.2)return;
        const onset=s.store?.09:.18+.57*frac(17.37*s.seed);
        gain=smoothstep(night,onset,onset+.19);
      }
      gain*=1-smoothstep(d,range-16,range);
      if(gain<.001)return;
      // A window projects a short lobe into the street, never through
      // the back wall. Enclose its complete support in a sphere.
      const r=street?12:6;
      center.set(s.x,s.y,s.z).applyMatrix4(cam.matrixWorldInverse);
      const z=-center.z;
      if(z+r<=cam.near)return;
      const a=Math.max(cam.near,z-r),b=z+r;
      const lower=(x,f)=>f*(x-r)/(x<r?a:b);
      const upper=(x,f)=>f*(x+r)/(x>-r?a:b);
      const l=lower(center.x,p[0])-p[8],right=upper(center.x,p[0])-p[8];
      const bottom=lower(center.y,p[5])-p[9],top=upper(center.y,p[5])-p[9];
      if(l>=1||right<=-1||bottom>=1||top<=-1)return;
      // Visible footprint of the effective, high-energy part in pixels.
      const area=w*h*.25*(Math.min(1,right)-Math.max(-1,l))*(Math.min(1,top)-Math.max(-1,bottom));
      const core=street?5:Math.min(3,s.width*s.h);
      const pixels=Math.min(area,core*.25*w*h*p[0]*p[5]/(a*a));
      gain*=smoothstep(pixels,12,72);
      if(gain<.001)return;
      list.push({s,street,gain,d,x:center.x,y:center.y,z,r2:r*r+.001,l:tile(l,X),r:tile(right,X),b:tile(bottom,Y),t:tile(top,Y),a:slice(a),end:slice(b)})
    };
    for(const group of game.stream?.apertures?.values()||[])for(const s of group)add(s,false);
    for(const s of game.lampProxies?.lamps||[])add(s,true);
    // pathLights already handles the nearest entries in this sorted list
    // with shadowing. A second unshadowed lobe would fill in the shadows.
    const still=game.nightLights?.still;
    if(still)for(let i=deviceBins?(game.light.u.lampCount?.value??0):0;i<still.length;i++){
      const [x,y,z,,,gain]=still[i];
      add({x,y,z,weight:1-gain},true)
    }
    if(!list.length)return;
    list.sort((a,b)=>a.d-b.d);
    if(!deviceBins){ids.fill(0);counts.fill(0)}
    for(const {s,street,gain,x,y,z,r2,l,r,b,t,a,end} of list){
      if(this.count===limit)break;
      const offset=this.count*12,id=++this.count;
      values.set([s.x,s.y,s.z,gain,s.nx||0,s.nz||0,s.width||0,s.h||0,
        s.top||0,street?s.spot?2:1:0,0,0],offset);
      if(deviceBins)continue;
      this.candidates+=(r-l+1)*(t-b+1)*(end-a+1);
      for(let k=a;k<=end;k++){
        const lo=nearEdge[k],hi=farEdge[k],dz=Math.max(lo-z,z-hi,0);
        for(let j=b;j<=t;j++){
          const dy=gap(y,sy[j],sy[j+1],lo,hi);
          const remaining=r2-dy*dy-dz*dz;
          if(remaining<0){this.rejected+=r-l+1;continue}
          for(let i=l;i<=r;i++){
            const dx=gap(x,sx[i],sx[i+1],lo,hi);
            if(dx*dx>remaining){this.rejected++;continue}
            const cell=(k*Y+j)*X+i;
            if(counts[cell]===slots){this.overflow++;continue}
            ids[cell*slots+counts[cell]++]=id;
            this.max=Math.max(this.max,counts[cell])
          }
        }
      }
    }
    if(deviceBins)return;
    u.clusterCount.value=this.count;
    u.emitters.value.needsUpdate=u.bins.value.needsUpdate=true
  }
}

export const clusterShader=`
uniform highp usampler2D bins;
uniform highp sampler2D emitters;
uniform int clusterCount;
vec3 clustered(vec3 p,vec3 n){
  if(clusterCount==0||p.z< -122.)return vec3(0.);
  vec3 world=(eyeWorld*vec4(p,1.)).xyz;
  vec3 normal=mat3(eyeWorld)*n;
  int sliceZ=clamp(int(2.*log2(max(3.,-p.z)/3.)),0,${Z-1});
  ivec2 block=ivec2(st*vec2(${X},${Y}));
  ivec2 addr=ivec2(block.x*${slots/4},block.y+sliceZ*${Y});
  float power=0.;
  uvec4 ids=uvec4(0);
  for(int i=0;i<${slots};i++){
    if((i&3)==0)ids=texelFetch(bins,addr+ivec2(i/4,0),0);
    int index=int(ids[i&3])-1;
    if(index<0)break;
    vec4 origin=texelFetch(emitters,ivec2(0,index),0);
    vec3 d=world-origin.xyz;
    float r2=dot(d,d);
    if(r2>=144.)continue;
    vec2 type=texelFetch(emitters,ivec2(2,index),0).xy;
    if(type.y>.5){
      // Distant street pools already cover horizontal ground. Add only
      // the missing vertical response, yielding to the live shadow pass.
      float cosL=max(0.,dot(normal,-d)*inversesqrt(max(.001,r2)));
      float cone=type.y>1.5?smoothstep(.37,.60,-d.y*inversesqrt(max(.001,r2))):1.;
      float fall=1.-r2/144.;
      power+=origin.w*cone*cosL*fall*fall*(1.-smoothstep(.18,.8,normal.y))*min(1.,32./(r2+6.));
    }else if(r2<36.){
      vec4 frame=texelFetch(emitters,ivec2(1,index),0);
      float z=dot(frame.xy,d.xz);
      if(z<=.04)continue;
      // Project a finite strip through the uncovered part of the sash.
      // The penumbra grows with distance from the plane of the window.
      float t=1.6/(1.6+z);
      vec2 q=vec2(dot(vec2(frame.y,-frame.x),d.xz)*t,mix(type.x,world.y,t)-origin.y+.5*frame.w);
      vec2 margin=.5*frame.zw-abs(q);
      vec2 pen=.043+(1.-t)*vec2(min(.94,.31*frame.z),.19);
      vec2 visible=smoothstep(-pen,pen,margin);
      vec3 toLight=vec3(-d.x-1.6*frame.x,type.x-world.y,-d.z-1.6*frame.y);
      float cosL=max(0.,dot(normal,normalize(toLight)));
      float fall=1.-r2/36.;
      power+=origin.w*cosL*visible.x*visible.y*fall*fall*min(1.,17./dot(toLight,toLight));
    }
  }
  if(power<=0.)return vec3(0.);
  vec3 albedo=clamp(texture2D(colorBuffer,st).rgb*4.,.09,.95);
  return vec3(.85,.44,.16)*albedo*min(power,1.45);
}
`;
