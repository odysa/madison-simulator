// Table games and first-person overlays target the canvas in display space.
// Sailing and regatta markers join the campus scene in linear space.
import {netAxis,netNeck} from '../fishing-gear.js';
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {atan,attribute,buffer,cameraProjectionMatrix,instanceIndex,instancedDynamicBufferAttribute,
  modelViewMatrix,modelWorldMatrix,uniformArray,varying,cameraPosition,cameraFar,float,mix,
  normalWorldGeometry,positionGeometry,positionWorld,texture,uniform,uv,vec2,vec3,vec4} from 'three/tsl';

const live=u=>uniform(u.value).onRenderUpdate(()=>u.value);
export function waterGameMaterial(mesh,src){
  const u=src.uniforms;
  const p=positionWorld,n=normalWorldGeometry,st=uv();
  const make=()=>new MeshBasicNodeMaterial({transparent:src.transparent,depthTest:src.depthTest,
    depthWrite:src.depthWrite,side:src.side,fog:false});
  if(u.rig&&u.curve&&u.shaftTravel&&u.bail){
    const m=make(),joint=attribute('joint','float'),tile=attribute('tile','float');
    const rig=uniformArray(u.rig.value,'mat4'),arms=uniformArray(u.joints.value,'mat4');
    const dressed=live(u.dressed).greaterThan(.5);
    const model=positionGeometry;
    const id=model.x.lessThan(0).select(float(0),float(2)).toInt();
    const origin=vec3(model.x.sign().mul(.29),0,0);
    const local=model.sub(origin);
    const rest=vec3(local.xy,local.z.add(dressed.select(local.z.sub(.008).max(0).mul(.7),float(0))));
    const elbow=rest.z.smoothstep(.207,.348);
    const a=arms.element(id),b=arms.element(id.add(1));
    const sleeve=mix(a.mul(vec4(rest,1)).xyz,b.mul(vec4(rest,1)).xyz,elbow);
    const cuff=a[3].xyz.add(vec3(rest.x,rest.y.mul(.913).sub(rest.z.mul(.408)),rest.y.mul(.408).add(rest.z.mul(.913))));
    const fit=mix(cuff,sleeve,rest.z.smoothstep(.006,dressed.select(float(.036),float(.104))));
    const v=tile.sub(10.5).abs().lessThan(1).select(fit,model);
    const curve=live(u.curve),t=v.z.negate().sub(.154).div(1.68).saturate();
    const slope=curve.mul(t).mul(t.mul(1.89).add(.74)).div(1.68);
    const bend=curve.mul(t.mul(t)).mul(t.mul(.63).add(.37));
    const forward=curve.dot(curve).mul(.432).mul(t.mul(t).mul(t)).add(slope.dot(v.xy));
    const flexed=joint.lessThan(.5).and(v.z.lessThan(-.154)).select(v.add(vec3(bend,forward)),v);
    const posed=rig.element(joint.round().clamp(0,5).toInt()).mul(vec4(flexed,1)).xyz;
    const axis=vec3(...netAxis);
    const travel=live(u.shaftTravel).mul(v.sub(vec3(...netNeck)).dot(axis).smoothstep(.008,.023));
    const shaft=live(u.shaft).mul(vec4(v.add(axis.mul(travel)),1)).xyz;
    const bail=live(u.bail).mul(vec4(v,1)).xyz;
    const mounted=joint.lessThan(5.5).select(posed,modelWorldMatrix.mul(vec4(v,1)).xyz);
    const at=joint.greaterThan(7.5).select(bail,joint.greaterThan(6.5).select(shaft,mounted));
    m.vertexNode=cameraProjectionMatrix.mul(vec4(at,1));
    m.fragmentNode=vec4(attribute('tint','vec3').mul(attribute('normal','vec3').y.mul(.22).add(.86)),1);
    m.vertexNode=dressed.and(tile.equal(10)).select(vec4(2,2,2,1),m.vertexNode);
    return m
  }
  if(u.eyePose&&u.screenSize&&mesh.geometry.attributes.signSide){
    const m=make(),size=live(u.screenSize),side=attribute('signSide','float');
    const project=v=>cameraProjectionMatrix.mul(vec4(v,1));
    const a=project(attribute('before','vec3')),b=project(attribute('after','vec3'));
    const v=project(positionGeometry);
    const d=b.xy.div(b.w.max(.02)).sub(a.xy.div(a.w.max(.02))).mul(size);
    const axis=d.div(d.length().max(.001));
    const breadth=mix(float(1.12),float(.807),positionGeometry.z.negate().smoothstep(.74,5));
    const shift=vec2(axis.y.negate(),axis.x).mul(breadth.mul(2).mul(side).mul(v.w)).div(size);
    m.vertexNode=vec4(v.xy.add(shift),v.zw);
    const glint=varying(axis.dot(vec2(.32,.13)).add(.54));
    const height=varying(live(u.eyePose).mul(vec4(positionGeometry,1)).y);
    const line=side.abs().smoothstep(.096,.99).oneMinus().mul(height.smoothstep(-.008,.023));
    const far=varying(positionGeometry.z.negate().smoothstep(1.2,9));
    const tint=mix(vec3(.159,.207,.205),vec3(.945,.986,.919),side.add(glint).sub(.49).smoothstep(-.37,.43));
    m.fragmentNode=vec4(tint,line.mul(far.mul(-.27).add(.79)));
    return m
  }
  if(u.markTime&&u.numbers&&u.finishGate){
    const m=make(),flag=attribute('pennant','vec4'),tile=attribute('tile','float');
    const end=flag.x.greaterThanEqual(live(u.finishGate));
    const t=st.x.mul(end.select(float(1),st.y.mul(2).sub(1).abs().mul(.26).add(.74)));
    const pose=buffer(mesh.instanceMatrix.array,'mat4',mesh.instanceMatrix.count).element(instanceIndex);
    const phase=pose[3].xz.dot(vec2(.047,.131)).sub(live(u.markTime).mul(8.53));
    const along=vec2(flag.w.sin(),flag.w.cos()),across=vec2(along.y.negate(),along.x);
    const a=vec2(7.82,13.56).mul(t).add(vec2(phase,phase.mul(1.31))).add(vec2(-.751,1.233).mul(st.y));
    const wave=a.sin().dot(vec2(.112,.04));
    const xz=along.mul(t.mul(mix(float(.043),float(1.536),flag.z)).add(.019)).add(across.mul(flag.z.mul(t).mul(wave)));
    const y=positionGeometry.y.sub(t.mul(flag.z.oneMinus().mul(.267).add(.076).add(phase.add(t.mul(2.23)).sin().mul(.024))));
    m.positionNode=pose.mul(vec4(tile.greaterThan(2.5).select(vec3(xz.x,y,xz.y),positionGeometry),1)).xyz;
    const navy=vec3(.043,.093,.165),paper=vec3(1,.98,.903);
    const checks=st.mul(vec2(6,4)).floor();
    const finish=mix(navy,paper,checks.x.add(checks.y).mod(2));
    const red=mix(vec3(.896,.099,.165),paper,st.x.smoothstep(.18,.2).sub(st.x.smoothstep(.39,.41)));
    const local=varying(positionGeometry);
    const panel=vec2(st.x.sub(.14).div(.72),local.y.sub(.328).div(.907));
    const page=vec2(flag.x.mod(4),flag.x.mul(.25).floor().oneMinus());
    const glyph=texture(u.numbers.value,panel.clamp(.019,.981).add(page).mul(vec2(.25,.5))).rgb;
    const ink=panel.sub(.5).abs().max(0);
    const side=flag.y.lessThan(0).select(vec3(1,.301,.043),vec3(1,.664,.032));
    const shell=ink.x.max(ink.y).lessThan(.5).select(glyph,side);
    const fabric=end.select(finish,red);
    m.colorNode=tile.lessThan(.5).select(shell,tile.greaterThan(2.5).select(fabric,attribute('tint','vec3'))).pow(2.2);
    return m
  }
  if(u.markTime&&mesh.name==='Mendota Cup waterline'){
    const m=make(),offset=varying(positionGeometry.xz);
    const t=live(u.markTime).add(p.xz.sub(offset).dot(vec2(.081,.407)));
    const ripple=offset.dot(vec2(6.3,9.7)).sub(t.mul(4.3)).sin().add(offset.dot(vec2(19,-8)).add(t.mul(5.1)).sin().mul(.53));
    const d=offset.length().add(ripple.mul(.021));
    const rim=d.sub(.734).abs().smoothstep(0,.067).oneMinus().mul(.32).mul(ripple.smoothstep(-1,.73));
    m.colorNode=mix(vec3(.041,.141,.174),vec3(.79,.864,.874),rim.mul(3.1)).pow(2.2);
    m.maskNode=cameraPosition.y.greaterThanEqual(0);
    m.opacityNode=d.smoothstep(.678,1.14).oneMinus().mul(.43);
    return m
  }
  if(u.sailPrint&&u.sailNo&&src.fragmentShader.includes('uniform vec2 sailNo')){
    const m=make(),panel=texture(u.sailPrint.value,st);
    const sun=n.dot(live(u.sun)).abs(),weave=texture(u.swatch.value,st.mul(vec2(3.08,4.48)).mul(19.74)).g.sub(.465);
    const base=vec3(.674,.694,.738).add(vec3(.462,.431,.371).mul(sun)).mul(panel.r.mul(.853).add(.189).add(weave.mul(.135)));
    const ink=panel.g.add(panel.b.mul(.39)).saturate();
    const flag=st.y.sub(1).abs().lessThan(.4).select(vec3(.067,.692,.374),vec3(.889,.134,.054));
    m.colorNode=st.x.lessThan(-.5).select(flag,mix(base,base.mul(vec3(.086,.106,.14)),ink)).pow(2.2);
    return m
  }
  return null
}
