// Table games and first-person overlays target the canvas in display space.
// Sailing and regatta markers join the campus scene in linear space.
import {waterGameMaterial} from './minigame-water.js';
import {bagsMaterial} from './bags-materials.js';
import {bowlingMaterial} from './bowling-materials.js';
import {fieldGoalMaterial} from './minigame-field.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {buffer,cameraProjectionMatrix,instanceIndex,instancedDynamicBufferAttribute,
  modelViewMatrix,varying,float,mix,
  positionGeometry,texture,uniform,uv,vec2,vec3,vec4} from 'three/tsl';

const live=u=>uniform(u.value).onRenderUpdate(()=>u.value);
export function minigameMaterial(mesh,src){
  const u=src.uniforms;
  const st=uv();
  const make=()=>new MeshBasicNodeMaterial({transparent:src.transparent,depthTest:src.depthTest,
    depthWrite:src.depthWrite,side:src.side,fog:false});
  const marine=waterGameMaterial(mesh,src);
  if(marine)return marine;
  if(mesh.instanceColor&&src.vertexShader.includes('instanceMatrix[3]')&&src.vertexShader.includes('instanceColor.r')){
    // Both aiming guides are view-facing sprites. The red component encodes
    // a state or opacity, never a color multiplier.
    const m=make();
    const pose=buffer(mesh.instanceMatrix.array,'mat4',mesh.instanceMatrix.count).element(instanceIndex);
    const tip=varying(instancedDynamicBufferAttribute(mesh.instanceColor).r);
    const origin=modelViewMatrix.mul(pose[3]);
    m.vertexNode=cameraProjectionMatrix.mul(origin.add(vec4(positionGeometry.xy.mul(pose[0].x),0,0)));
    const r=st.mul(2).sub(1).length();
    if(src.vertexShader.includes('float tip')){
      const dot=mix(vec3(1,.984,.88),vec3(.31,.165,.09),r.smoothstep(.56,.7));
      const target=mix(vec3(.73,.07,.15),vec3(1,.964,.88),r.smoothstep(.5,.68));
      m.fragmentNode=vec4(tip.greaterThan(1.5).select(vec3(.98,.3,.21),tip.greaterThan(.5).select(target,dot)),
        r.smoothstep(.75,1).oneMinus().mul(.96))
    }else{
      m.fragmentNode=vec4(mix(vec3(1,.982,.856),vec3(.422,.274,.127),r.smoothstep(.46,.72)),
        tip.mul(r.smoothstep(.686,.993).oneMinus()))
    }
    return m
  }
  if(u.wind&&u.clock&&src.vertexShader.includes('float wind,clock')){
    const m=make(),s=st.x,t=live(u.clock).mul(5.8);
    m.positionNode=vec3(live(u.wind).lessThan(0).select(float(-1),float(1)).mul(s).mul(.82),
      positionGeometry.y.mul(s.mul(-.081).add(.141)).sub(s.mul(s).mul(.114)).add(s.mul(.039).mul(t.sub(s.mul(7.65)).cos())),
      s.mul(.094).mul(t.sub(s.mul(8)).sin()));
    m.colorNode=vec3(.987,.221,.094).mul(st.y.mul(.164).add(.837));
    return m
  }
  if(u.windowRect&&u.image&&u.pixel){
    const m=make(),crop=live(u.windowRect);
    const q=crop.xy.add(st.mul(crop.zw)),a=live(u.pixel).mul(q.y.smoothstep(.274,.489).mul(.87).add(.51));
    // Swap-chain copies start at the top, while the crop origin is lower left.
    const tap=coord=>texture(u.image.value,vec2(coord.x,coord.y.oneMinus())).rgb;
    const pair=v=>tap(q.add(v)).add(tap(q.sub(v)));
    m.vertexNode=vec4(positionGeometry.xy,0,1);
    m.colorNode=tap(q).mul(.30).add(pair(a.mul(vec2(.87,.41))).add(pair(a.mul(vec2(.41,-.87)))).mul(.175));
    return m
  }
  if(u.warm&&u.load&&u.count)return bagsMaterial(mesh,src);
  if(u.mirrored)return bowlingMaterial(mesh,src);
  if((u.dome&&u.late)||(u.markings&&u.hideMap&&u.frontRows))return fieldGoalMaterial(mesh,src)
}
