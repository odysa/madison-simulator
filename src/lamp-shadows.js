import * as T from 'three';

// One column per light, one row per face. A down-facing spotlight needs
// only row zero. Mapping follows the right/up axes of the cameras below.
export const faces=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const near=.52,far=12.1,spotTan=2.6;
export function lampShadowUniforms(){
  return {lampAtlas:{value:null},lampLayout:{value:new T.Vector3()},
    lampSlot:{value:Array.from({length:8},()=>new T.Vector3(-1,0,1))}}
}
export function lampCamera(spot,face,position,cam=new T.PerspectiveCamera()){
  const [x,y,z]=faces[spot?3:face];
  cam.layers.set(1);cam.near=near;cam.far=far;
  cam.fov=spot?2*Math.atan(spotTan)*180/Math.PI:90;
  cam.position.copy(position);
  cam.up.set(0,y?0:1,y?1:0);
  cam.lookAt(position.x+x,position.y+y,position.z+z);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  return cam
}
export class LampAtlas{
  constructor(compact){
    this.compact=compact;this.side=compact?96:128;
    this.count=compact?4:8;
    this.slots=Array.from({length:this.count},()=>({key:null,time:-Infinity}));
    this.camera=new T.PerspectiveCamera();
    this.camera.layers.set(1);
    this.draws=0;this.passes=0
  }
  allocate(){
    const w=this.side*this.count,h=this.side*6;
    const depth=new T.DepthTexture(w,h,T.UnsignedIntType);
    depth.minFilter=depth.magFilter=T.LinearFilter;depth.compareFunction=T.LessEqualCompare;
    this.target=new T.WebGLRenderTarget(w,h,{depthTexture:depth,format:T.RedFormat,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    this.target.scissorTest=true;
  }
  update(light,scene,time){
    const {u,renderer:r}=light;
    this.passes=this.draws=0;
    u.lampAtlas.value=this.target?.depthTexture||u.shadows.value;
    const active=Math.min(u.lampCount.value,this.count,u.highQuality.value===2?8:2);
    for(const entry of u.lampSlot.value)entry.x=-1;
    if(!active||u.highQuality.value===0||u.twilight.value<.015)return;
    if(!this.target)this.allocate();
    const {side,count,slots,target,camera}=this;
    u.lampAtlas.value=target.depthTexture;
    u.lampLayout.value.set(1/count,1/6,1/side);
    // Stable identity through resorting. An unrendered light never samples
    // the previous occupant. Refresh at most one complete lamp per frame.
    const keys=u.pathLights.value.slice(0,active).map((p,i)=>[p.x,p.y,p.z,u.lampSlot.value[i].y].join('/'));
    // Fade shadow contrast at the slot boundary too. Without this,
    // two similarly distant lamps trade a full shadow in one frame.
    const eye=light.lampEye;
    const range=p=>Math.hypot(p.x-eye.x,p.z-eye.z);
    const boundary=eye&&active<u.lampCount.value?range(u.pathLights.value[active]):65;
    let next=-1,priority=0;
    for(let i=0;i<active;i++){
      const index=slots.findIndex(s=>s.key===keys[i]);
      u.lampSlot.value[i].x=index;
      if(eye)u.lampSlot.value[i].z=1-T.MathUtils.smoothstep(
        range(u.pathLights.value[i]),Math.max(0,boundary-8),boundary);
      const age=index<0?Infinity:Math.abs(time-slots[index].time);
      const score=index<0?1e6-i:slots[index].face?1e5:age/((this.compact?.36:.23)+.35*i);
      if(score>=1&&score>priority){next=i;priority=score}
    }
    if(next<0)return;
    const entry=u.lampSlot.value[next],spot=entry.y>0;
    const column=entry.x>=0?entry.x:slots.findIndex(s=>!keys.includes(s.key));
    const prev=r.getRenderTarget(),auto=r.autoClear,materials=[],offsets=new Map();
    const before=r.info.render.calls;
    r.autoClear=false;
    try{
      scene.traverseVisible(o=>{
        if(!o.isMesh||!camera.layers.test(o.layers))return;
        materials.push([o,o.material]);o.material=o.userData.depth||light.depth;
        // Slope-scaled caster offset covers the hardware PCF footprint on
        // grazing surfaces. Restore shared depth materials before the sun.
        const m=o.material;
        if(!offsets.has(m)){
          offsets.set(m,[m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits]);
          m.polygonOffset=true;m.polygonOffsetFactor=1.28;m.polygonOffsetUnits=2
        }
      });
      // New occupants need all faces before first use. On phones, refresh
      // two faces at a time while the other four retain their valid depth.
      const cached=slots[column].key===keys[next];
      const first=cached?(slots[column].face||0):0;
      const last=spot?1:this.compact&&cached?Math.min(6,first+2):6;
      for(let face=first;face<last;face++){
        lampCamera(spot,face,u.pathLights.value[next],camera);
        target.viewport.set(column*side,face*side,side,side);
        target.scissor.copy(target.viewport);
        r.setRenderTarget(target);r.clear();r.render(scene,camera);
        this.passes++
      }
      const done=spot||last===6;
      slots[column]={key:keys[next],time:done?time:slots[column].time,face:done?0:last};entry.x=column;
      this.draws=r.info.render.calls-before
    }finally{
      for(const [m,values] of offsets)[m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits]=values;
      for(const [o,m] of materials)o.material=m;
      r.autoClear=auto;r.setRenderTarget(prev)
    }
  }
}
export const lampShadowShader=`
uniform highp sampler2DShadow lampAtlas;
uniform vec3 lampLayout;
uniform vec3 lampSlot[8];
float localVisibility(int i,vec3 delta,float nl){
  vec3 slot=lampSlot[i];
  vec3 p=-delta,b=abs(p);
  float row=0.,z;
  vec2 q;
  float cone=1.;
  if(slot.y>.5){
    z=-p.y;
    cone=smoothstep(.37,.60,z*inversesqrt(max(.0001,dot(p,p))));
    if(cone<=0.)return 0.;
    q=vec2(-p.x,p.z)/${spotTan};
  }else if(b.x>=b.y&&b.x>=b.z){
    z=b.x;q=vec2(sign(p.x)*p.z,p.y);row=p.x>0.?0.:1.;
  }else if(b.y>=b.z){
    z=b.y;q=vec2(sign(p.y)*p.x,p.z);row=p.y>0.?2.:3.;
  }else{
    z=b.z;q=vec2(-sign(p.z)*p.x,p.y);row=p.z>0.?4.:5.;
  }
  if(slot.x<0.||z<=${near})return cone;
  float texelWorld=2.*z*lampLayout.z*(slot.y>.5?${spotTan}:1.);
  float bias=.018+texelWorld*(.23+.85*(1.-clamp(nl,0.,1.)));
  float ref=(${far}/(${far}-${near}))*(1.-${near}/max(.01,z-bias));
  // Restrict the entire hardware PCF footprint to the current tile.
  vec2 uv=clamp(q*(.5/z)+.5,vec2(.55*lampLayout.z),vec2(1.-.55*lampLayout.z));
  float lit=texture(lampAtlas,vec3((vec2(slot.x,row)+uv)*lampLayout.xy,ref));
  return cone*mix(1.,mix(.09,1.,lit),slot.z);
}
`;
