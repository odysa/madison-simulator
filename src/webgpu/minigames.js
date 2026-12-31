// Table games and first-person overlays target the canvas in display space.
// Sailing and regatta markers join the campus scene in linear space.
import {netAxis,netNeck} from '../fishing-gear.js';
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
  if(u.dome&&u.late){
    const m=make(),ray=positionGeometry.normalize();
    m.positionNode=positionGeometry.mul(cameraFar.mul(.8)).add(cameraPosition);
    m.colorNode=mix(vec3(.92,.938,.985),vec3(.315,.545,.801),ray.y.smoothstep(0,.45));
    if(u.dome.value){
      const late=live(u.late),v=ray;
      const x=mix(float(.247748),float(-.0781684),late).add(atan(v.x,v.z.negate()).mul(.1591549));
      const y=atan(v.y.max(0).mul(mix(float(1.469),float(.7159),late)),v.xz.length()).mul(.63661977);
      const photo=texture(u.dome.value,vec2(x,y)).rgb;
      const adjusted=photo.mul(mix(vec3(1),vec3(.879,1.014,1.058),photo.r.smoothstep(.54,.89).oneMinus()));
      m.colorNode=mix(adjusted,m.colorNode,.16).mul(mix(vec3(1),vec3(1.126,1,.864),late.mul(v.y.smoothstep(.1,.83).oneMinus())))
    }
    return m
  }
  if(u.markings&&u.hideMap&&u.frontRows){
    const m=make(),light=n.dot(live(u.sun)).max(0);
    if(mesh.geometry.attributes.tintRGB){
      const k=attribute('finish','float'),tint=attribute('tintRGB','vec3');
      const people=texture(u.frontRows.value,st);
      m.maskNode=k.lessThan(5.5).or(people.a.greaterThan(.65));
      m.colorNode=k.greaterThan(5.5).select(people.rgb,
        k.sub(1).abs().lessThan(.5).select(texture(u.crowd.value,st).rgb.mul(tint),
        k.sub(2).abs().lessThan(.5).select(texture(u.board.value,st).rgb,tint.mul(light.mul(.346).add(.675)))))
    }else if(src.fragmentShader.includes('lineShade')){
      const f=p.xz;
      const base=texture(u.noiseMap.value,f.add(7).mul(.017)).rgb.sub(.5);
      const mid=texture(u.noiseMap.value,f.mul(.0024)).rgb.sub(.5);
      const fine=texture(u.noiseMap.value,f.mul(vec2(.39,.161))).rgb.sub(.5);
      const grain=base.dot(vec3(.067,.031,.05)).add(mid.b.mul(.106)).add(mid.g.mul(.079)).add(fine.dot(vec3(.143,.173,.114)));
      const strip=f.y.div(4.572).add(base.x.mul(.015)).add(mid.y.mul(.009)).mul(Math.PI).sin().mul(.5).add(.5);
      const grass=vec3(.276,.424,.19).add(strip.smoothstep(.36,.69).mul(.032)).add(mid.r.mul(vec3(.041,.05,.037)));
      const line=texture(u.markings.value,vec2(f.x.div(64).add(.5),f.y.add(8).div(128).oneMinus()));
      const red=mix(grass,vec3(.674,.064,.117),line.r.sub(line.g).max(0));
      const ball=live(u.ball);
      const contact=f.sub(ball.xz).div(vec2(.105,.092)).length().smoothstep(.01,2.22).oneMinus().mul(ball.y.smoothstep(.12,.6).oneMinus());
      m.colorNode=mix(red,vec3(.923,.914,.829),line.g).add(grain.mul(line.g.mul(.47).oneMinus())).mul(contact.mul(.695).oneMinus())
    }else{
      const fs=src.fragmentShader;
      const paint=fs.includes('hideMap')?texture(u.hideMap.value,st).rgb:fs.includes('.891,.082')?vec3(1,.891,.082):
        fs.includes('.744,.088')?vec3(.744,.088,.143):vec3(.977,.911,.782);
      m.colorNode=paint.mul(light.mul(.29).add(.778))
    }
    return m
  }
}
