// Table games and first-person overlays target the canvas in display space.
// Sailing and regatta markers join the campus scene in linear space.
import {waterGameMaterial} from './minigame-water.js';
import {fieldGoalMaterial} from './minigame-field.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {atan,attribute,buffer,cameraProjectionMatrix,instanceIndex,instancedDynamicBufferAttribute,
  modelViewMatrix,modelWorldMatrix,uniformArray,varying,cameraPosition,cameraFar,float,mix,
  normalWorldGeometry,positionGeometry,positionWorld,texture,uniform,uv,vec2,vec3,vec4} from 'three/tsl';

const live=u=>uniform(u.value).onRenderUpdate(()=>u.value);
export function minigameMaterial(mesh,src){
  const u=src.uniforms;
  const p=positionWorld,n=normalWorldGeometry,st=uv();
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
  if(u.warm&&u.load&&u.count&&!src.defines.WALK_UP){
    const m=make();
    const light=n.dot(live(u.sun)).max(0).mul(.41).add(.59);
    if(u.face){
      const y=p.y.sub(.0762).mul(.1875).sub(p.z.mul(.982265));
      const edge=p.x.abs().negate().add(.3048).min(y.min(y.negate().add(1.2192)));
      const yard=y.sub(.0196).mul(10);
      const lines=yard.add(.5).fract().sub(.5).abs().smoothstep(.025,.05).oneMinus();
      const wood=vec3(.865,.694,.464).add(p.x.mul(264).add(y.mul(8).sin()).sin().mul(.028));
      const paint=mix(vec3(.075,.608,.445),vec3(.763,.083,.137),y.smoothstep(1.117,1.121));
      const marked=mix(paint,vec3(.967,.946,.837),lines.mul(.7));
      m.colorNode=(u.face.value?mix(wood,marked,edge.smoothstep(.015,.02)):wood).mul(light)
    }else if(u.team){
      m.colorNode=mix(vec3(.889,.074,.123),vec3(.042,.336,.483),live(u.team)).mul(light)
    }else{
      m.colorNode=vec3(.046,.041,.037);
      const d=p.xz.add(vec2(0,.599)).abs().sub(vec2(.298,.598));
      m.opacityNode=d.x.max(d.y).smoothstep(-.09,.104).oneMinus().mul(.66)
    }
    return m
  }
  if(u.mirrored){
    const m=make();
    if(u.boards){
      const wood=texture(u.boards.value,vec2(st.x,p.z.mul(.202).add(st.y.mul(.379)))).rgb;
      const reflected=live(u.mirrorProjection).mul(vec4(p,1));
      const q=reflected.xy.div(reflected.w).mul(.5).add(.5);
      const grazing=cameraPosition.sub(p).normalize().y.oneMinus().saturate();
      m.colorNode=mix(wood.mul(.94),texture(u.reflectionMap.value,q).rgb,grazing.pow(3).mul(.46).add(.12))
    }else if(u.signs){
      const finish=attribute('finish','float'),base=attribute('tint','vec3');
      const signs=texture(u.signs.value,st).rgb;
      const place=float(10).pow(finish.negate().sub(.5).floor().max(0));
      const digit=live(u.score).div(place).floor().mod(10);
      const coords=vec2(digit.mul(150).add(4).add(st.x.mul(142)),st.y.mul(184).add(4)).div(vec2(1536,960));
      const ink=texture(u.signs.value,coords).r;
      m.maskNode=finish.greaterThanEqual(-.5).or(ink.greaterThan(.13));
      m.colorNode=finish.lessThan(-.5).select(vec3(.96,.98,1).mul(ink),
        finish.sub(3).abs().lessThan(.5).select(signs,base.mul(n.y.mul(.12).add(.84))))
    }else if(u.flecks){
      const y=positionGeometry.y.add(.145);
      const stripes=y.sub(.229).abs().min(y.sub(.264).abs()).smoothstep(.009,.011).oneMinus();
      const lacquer=src.defines.TEN_PIN?mix(vec3(.988,.981,.957),vec3(.75,.046,.111),stripes):vec3(.77,.048,.135);
      m.colorNode=lacquer.mul(n.y.mul(.24).add(.76))
    }else{
      const x=st.mul(2).sub(1),d=x.dot(x);
      m.colorNode=vec3(.084,.041,.033);
      m.opacityNode=d.mul(-6).exp().mul(.75).add(d.smoothstep(.04,1).oneMinus().mul(.25))
    }
    return m
  }
  if((u.dome&&u.late)||(u.markings&&u.hideMap&&u.frontRows))return fieldGoalMaterial(mesh,src)
}
