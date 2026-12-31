import * as T from 'three';

// The expensive receiver path ends at 80 m. Even the far side of a
// 12 m light volume must be fully blended out by that point.
export const liveRange=65;
export const sourceRange=500;
const side=320, pitch=2, snap=32;
export function poolUniforms(){
  return {lampPools:{value:null},poolOrigin:{value:new T.Vector2()}}
}
export function lampCenter(o){
  const spot=o.kind==='mall-light',arm=spot?1.1:0;
  return {x:o.x-Math.sin(o.a)*arm,y:o.y+(spot?4.32:4.64),z:o.z+Math.cos(o.a)*arm,spot}
}
export function lampWeight(d,limit){
  return 1-T.MathUtils.smoothstep(d,Math.max(0,limit-14),limit)
}

// One depth-tested billboard per lantern, including lamps beyond the
// furniture mesh stream. Intensity follows dusk independently of slot
// allocation. Only the bulb itself yields to its emissive mesh.
const vertex=`
attribute vec3 center;
attribute vec2 emitter;
varying vec2 q;
varying vec3 gain;
uniform float twilight,haze;
void main(){
  vec4 eye=viewMatrix*vec4(center,1.);
  float d=length(eye.xyz);
  float fade=1.-smoothstep(375.,500.,d);
  // Keep the source visible at subpixel scales without making a nearby
  // glass lantern larger. Offset the quad to the front of the housing.
  float w=max(.206,d*.00185/max(.75,projectionMatrix[1][1]));
  q=position.xy;
  eye.xyz*=1.-min(.35,.272/max(.01,d));
  eye.xy+=q*w*vec2(1.,mix(1.,.72,emitter.y));
  gain=vec3(twilight*fade*exp(-d*haze),1.-emitter.x,emitter.y);
  gl_Position=projectionMatrix*eye;
}`;
const fragment=`
varying vec2 q;
varying vec3 gain;
void main(){
  float r2=dot(q,q);
  float core=exp(-1.35*r2)*gain.y;
  float halo=.139*exp(-.156*r2)+.032*exp(-.051*r2);
  vec3 c=vec3(1.,.783,.491)*core+vec3(1.,.614,.29)*halo;
  gl_FragColor=vec4(c*gain.x*(1.-smoothstep(15.,25.,r2)),1.);
}`;
function glow(u,count){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-5,-5,0,5,-5,0,5,5,0,-5,5,0],3));
  g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('center',new T.InstancedBufferAttribute(new Float32Array(count*3),3));
  g.setAttribute('emitter',new T.InstancedBufferAttribute(new Float32Array(count*2),2).setUsage(T.DynamicDrawUsage));
  const m=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{twilight:u.twilight,haze:u.haze},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true
  }));
  m.name='Lantern glow';m.frustumCulled=false;m.renderOrder=98;
  return m
}

// An immutable kernel in world metres. Its support approximates the
// diffuse term of a 4.6 m fixture. Receivers are real ground meshes,
// so neither trees nor walls can accidentally acquire a glowing decal.
function footprint(lamp,origin){
  const cells=[];
  const cx=(lamp.x-origin.x)/pitch,cz=(lamp.z-origin.y)/pitch;
  const height=lamp.spot?4.32:4.64;
  for(let j=Math.max(0,Math.floor(cz)-5);j<=Math.min(side-1,Math.ceil(cz)+5);j++){
    for(let i=Math.max(0,Math.floor(cx)-5);i<=Math.min(side-1,Math.ceil(cx)+5);i++){
      const r2=((cx-i)**2+(cz-j)**2)*pitch*pitch+height*height;
      if(r2>=144)continue;
      const incidence=height/Math.sqrt(r2);
      const cone=lamp.spot?T.MathUtils.smoothstep(incidence,.37,.60):1;
      const flux=(1-r2/144)**2*Math.min(1,32/(r2+6))*incidence*cone;
      cells.push(i+j*side,flux)
    }
  }
  return cells
}

function refresh(game,state,tiles,x,z){
  const u=game.light.u,origin=u.poolOrigin.value;
  state.x=x;state.z=z;state.tiles=tiles;
  origin.set(x-side,z-side);
  state.lamps=[];
  for(const o of tiles.near(x,z,sourceRange+snap)){
    if(o.kind!=='street_lamp'&&o.kind!=='mall-light')continue;
    const p=lampCenter(o);
    if(Math.hypot(p.x-x,p.z-z)>sourceRange+snap)continue;
    state.lamps.push({...p,object:o,cells:footprint(p,origin),weight:-1})
  }
  const count=state.lamps.length;
  if(!state.mesh||state.mesh.geometry.attributes.center.count<count){
    if(state.mesh){
      game.scene.remove(state.mesh);
      state.mesh.geometry.dispose();state.mesh.material.dispose()
    }
    state.mesh=glow(u,Math.max(32,2*count));
    game.scene.add(state.mesh)
  }
  const g=state.mesh.geometry;
  g.instanceCount=count;
  state.lamps.forEach(({x,y,z},i)=>g.attributes.center.setXYZ(i,x,y,z));
  g.attributes.center.needsUpdate=true;
  if(!u.lampPools.value){
    const t=new T.DataTexture(new Uint8Array(side*side),side,side,T.RedFormat);
    t.minFilter=t.magFilter=T.LinearFilter;
    u.lampPools.value=t
  }
  state.dirty=true
}

export function updateLampProxies(game,live){
  const tiles=game.life?.street?.tiles,u=game.light.u;
  if(!u.twilight.value||!tiles||!game.scene){
    if(game.lampProxies?.mesh)game.lampProxies.mesh.visible=false;
    return
  }
  const eye=game.camera.position,x=snap*Math.round(eye.x/snap),z=snap*Math.round(eye.z/snap);
  const state=game.lampProxies??={};
  if(state.x!==x||state.z!==z||state.tiles!==tiles)refresh(game,state,tiles,x,z);
  const {mesh,lamps}=state;
  mesh.visible=lamps.length>0;
  const emitter=mesh.geometry.attributes.emitter;
  // Quantize only the auxiliary texture. The eight actual lights vary
  // continuously. No uploads on a stationary camera or in daylight.
  for(let i=0;i<lamps.length;i++){
    const p=lamps[i],weight=Math.round(128*(live.get(p.object)??0))/128;
    if(weight===p.weight)continue;
    p.weight=weight;emitter.setXY(i,weight,p.spot?1:0);
    state.dirty=true
  }
  if(!state.dirty)return;
  emitter.needsUpdate=true;
  const map=u.lampPools.value,data=map.image.data;
  data.fill(0);
  for(const {cells,weight} of lamps){
    if(weight===1)continue;
    const scale=216*(1-weight);
    for(let j=0;j<cells.length;j+=2){
      const i=cells[j];
      data[i]=Math.min(255,data[i]+Math.round(cells[j+1]*scale))
    }
  }
  map.needsUpdate=true;state.dirty=false
}

// Referenced only from terrain and quay shaders. Keep the 16-sampler
// facade path untouched. Combine in linear light before fog and bloom.
export const poolShader=`
uniform sampler2D lampPools;
uniform vec2 poolOrigin;
vec3 distantPool(vec3 lit,vec3 base,vec3 p,float up){
  if(twilight<=0.||up<.28)return lit;
  float d=distance(cameraPosition,p);
  if(d>=270.)return lit;
  vec2 uv=((p.xz-poolOrigin)*.5+.5)/320.;
  float energy=texture2D(lampPools,uv).r;
  if(energy<.001)return lit;
  energy*=twilight*smoothstep(.28,.87,up)*(1.-smoothstep(190.,270.,d));
  return displayRGB(sceneLinear(lit)+vec3(1.31,.718,.29)*sceneLinear(base)*energy);
}
`;
