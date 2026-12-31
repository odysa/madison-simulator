// Multiplayer food and drinks use the real per-portion mesh and state.
// Keep room service independent of the outdoor sky and shadow textures.
import {attribute,cameraPosition,float,mix,modelWorldMatrix,positionGeometry,positionWorld,
  texture,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,linear,litActor,live} from './actor-lighting.js';
import {litAt} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {reflectionHash} from './actor-reflections.js';
import {reflectionSky} from './game-lake.js';

const snack=wgslFn(`
fn snackColor(id:f32,tint:vec3f,local:vec3f,st:vec2f,facing:f32)->vec4f{
  var albedo=tint;
  var gloss=.049;
  let detail=1.-smoothstep(.001,.007,length(fwidth(local)));
  if(id>.5&&id<2.5){
    gloss=.84;
    if(id>1.5){
      albedo=mix(vec3f(.612,.173,.024),tint,smoothstep(.006,.553,st.y));
      albedo+=vec3f(.192,.208,.028)*pow(abs(facing),3.);
      albedo+=vec3f(.12,.19,.137)*smoothstep(.911,1.,st.y);
      let uv=st*vec2f(51.,28.);
      let fleck=1.-smoothstep(.054,.206,length(fract(uv)-.5));
      albedo+=vec3f(.344*detail*fleck*step(.889,windowHash(floor(uv))));
    }
  }else if(id>2.5&&id<4.5){
    let uv=st*vec2f(16.,11.);
    let at=select(uv,vec2f(uv.x+uv.y,uv.x-uv.y),id<3.5);
    let line=1.-smoothstep(vec2f(.28),vec2f(.49),abs(fract(at)-.5));
    let cells=1.-line.x*line.y;
    albedo*=1.+select(-.39,.34,id<3.5)*(cells-.41)*(.28+.72*detail);
  }else if(id>4.5&&id<5.5){
    let s=floor(st*vec2f(21.,7.));
    albedo=mix(albedo,vec3f(.863,.198,.126),fract((s.x+s.y)*.5)*1.78);
  }else if(id>5.5){
    let p=local.xy+vec2f(.58,.85)*local.z;
    let crumb=windowHash(floor(p*577.));
    albedo*=1.+detail*(crumb-.42)*select(.134,.331,id>6.5);
  }
  return vec4f(albedo,gloss);
}`,[reflectionHash]);

export function snackMaterial(src){
  const u=src.uniforms,m=actorSurface(src),id=attribute('tile','float');
  const n=varying(modelWorldMatrix.mul(vec4(attribute('normal','vec3'),0)).xyz).normalize();
  const v=cameraPosition.sub(positionWorld).normalize(),facing=v.dot(n);
  const layer=snack(id,attribute('tint','vec3'),positionGeometry,uv(),facing).toVar();
  const r=v.negate().reflect(n),edge=facing.saturate().oneMinus().pow(3);
  const panes=r.z.abs().pow(19).mul(r.y.smoothstep(-.52,.57).mul(.67).add(.33));
  const glint=r.xz.dot(vec2(-.798,.603)).abs().smoothstep(.947,.997);
  const weight=layer.w.mul(edge.mul(.64).add(panes.mul(.279)).add(glint.mul(.419)));
  const finish=(color,sky,gleam)=>mix(color,sky,weight).add(layer.w.mul(gleam));
  if(src.defines?.ROOM_SERVICE){
    const key=vec3(.47,.83,.32).normalize(),fill=vec3(-.22,.31,-1).normalize();
    const light=vec3(.687,.601,.527).mul(n.y.smoothstep(-.817,.361).mul(.276).add(.724))
      .add(vec3(.427,.344,.266).mul(n.dot(key).max(0))).add(vec3(.273,.311,.357).mul(n.dot(fill).max(0)));
    m.colorNode=linear(finish(layer.rgb.mul(light),vec3(.986,.904,.741),r.dot(key).max(0).pow(21).mul(.41)));
    return m
  }
  const warm=id.sub(2).abs().lessThan(.5).or(id.sub(6).abs().lessThan(.5));
  const shade=sh=>{
    const color=litAt(u,layer.rgb,n,sh,positionWorld,float(0))
      .add(warm.select(layer.rgb.mul(vec3(.146,.102,.063)).mul(sh.oneMinus()),vec3(0)));
    const gleam=sh.mul(.77).mul(r.dot(live(u.sun)).max(0).pow(34));
    return linear(fogged(u,finish(color,reflectionSky(u,r),gleam),n))
  };
  // Shared items occupy only a few screen pixels. room-snack-art.js
  // uses one filtered local comparison and no outer cascade.
  if(u.shadows?.value&&u.sunVP?.value){
    const clip=live(u.sunVP).mul(vec4(positionWorld.add(n.mul(.022)),1));
    const st=clip.xy.mul(vec2(.5,-.5)).add(.5);
    const edge=st.sub(.5).abs(),inside=edge.x.max(edge.y).lessThan(.486);
    const cover=texture(u.shadows.value,st).compare(clip.z.sub(.000321)).onRenderUpdate(()=>u.shadows.value);
    cover.mergeable=false;
    const visible=live(u.shadeOn).greaterThan(.5).and(inside).select(cover,float(1));
    m.colorNode=shade(visible.mul(live(u.keyLight).x.oneMinus()));
    return m
  }
  return litActor(m,u,n,shade)
}
