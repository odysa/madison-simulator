// Surveyed local metres and packed attributes from terrace-wells.js,
// terrace-botany-stone.js and quay.js. The tree well tint is a vector of
// two radii and an age, never a colour. The tile indices are local too.
import {cameraPosition,cameraViewMatrix,float,mix,normalWorldGeometry,positionWorld,
  sampler,texture,uv,vec2,vec3,wgslFn} from 'three/tsl';
import {SurfaceLighting,surfaceLight} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {reflectionSky} from './game-lake.js';
import {reliefNormal,scannedRelief} from './game-relief.js';
import {live} from './campus-uniforms.js';
const axis=normalWorldGeometry;
function pair(map){
  const tex=texture(map.value);
  return [tex,sampler(tex)]
}
function maps(u){
  return [...pair(u.palette),...pair(u.closeTex?.value?u.closeTex:u.palette),...pair(u.reliefMap?.value?u.reliefMap:u.palette)]
}
const inputs=`
    palette:texture_2d_array<f32>,tiles:sampler,scan:texture_2d_array<f32>,filters:sampler,
    relief:texture_2d_array<f32>,surface:sampler`;
const common=`
fn quayHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=vec3f(dot(a,a.yzx+33.33));
  return fract((a.x+a.y)*a.z);
}
fn quayFinish(base:vec3f,n:vec3f,rough:f32,cavity:f32,gloss:f32,wet:f32)->mat4x4f{
  return mat4x4f(vec4f(base,0.),vec4f(n,0.),vec4f(rough,cavity,gloss,wet),vec4f(0.));
}`;

// Keep direct visibility on the original casting, even as near detail
// turns individual facets away from the light.
function finish(m,u,data,reflection){
  const channels=data.toVar(),base=channels.element(0).rgb,n=channels.element(1).xyz,f=channels.element(2);
  m.normalNode=n.transformDirection(cameraViewMatrix);
  m.roughnessNode=f.x;
  m.aoNode=f.y;
  m.setupLightingModel=()=>new SurfaceLighting(u,axis,(color,shade)=>{
    let result=surfaceLight(u,color,n,shade,f.x,f.y,f.z);
    if(reflection)result=reflection(result,n,shade,f.w);
    return fogged(u,result,n)
  });
  return base
}

const iron=wgslFn(`
fn treeGrate(pos:vec3f,n:vec3f,eye:vec3f,p:vec2f,sizes:vec3f,${inputs})->mat4x4f{
  let q=abs(p);
  let root=sizes.x;
  let halfWidth=sizes.y;
  let edge=halfWidth-max(q.x,q.y);
  let px=max(.00045,.42*length(fwidth(p)));
  let r=length(p);
  let closeBy=1.-smoothstep(8.,26.,length(pos-eye));
  let mapUV=pos.xz*1.28;
  let soil=textureSample(scan,filters,mapUV,4);
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  let mapX=dpdx(mapUV);
  let mapY=dpdy(mapUV);
  let grain=textureSample(palette,tiles,pos.xz*1.961+pos.y*.458,31).rgb;
  let rust=smoothstep(.17,.86,grain.r*.64+soil.a*.38+sizes.z*.34);
  let patina=mix(vec3f(.267,.245,.212),vec3f(.514,.328,.217),rust);
  var albedo=patina*(.724+.536*grain.g);
  var fine=grain.g*.42+soil.a*.247;

  let cut=r-root;
  let corner=length(q-vec2f(halfWidth-.074));
  let rim=abs(edge-.032)-.004;
  let joint=min(q.x,q.y)-.0036;
  let seam=min(rim,min(abs(cut-.026)-.003,joint));
  let angle=atan2(p.y,p.x+.00001);
  let spoke=(abs(fract(angle*12.732395)-.5)*.07854)*r;
  let row=abs(cut-(halfWidth-root)*.5);
  let opening=max(.051-cut,max(.067-edge,max(.018-row,.076-corner)));
  let slot=length(max(vec2f(spoke,opening),vec2f(0.)))-.0107;
  let detail=1.-smoothstep(.008,.033,px);
  let vent=mix(.233*filled(opening,px),filled(slot,px),detail);
  let join=filled(seam,px)*detail;
  let bevel=filled(abs(slot)-.005,px)*detail;
  let bolt=filled(corner-.017,px);
  let socket=filled(corner-.025,px)-bolt;
  let wear=bevel*.57+filled(abs(cut-.012)-.007,px)*.423+bolt*.76;
  let shadow=max(max(vent,join),max(socket,filled(edge-.013,px)));
  albedo=mix(albedo,vec3f(.526,.479,.403),wear);
  albedo=mix(albedo,vec3f(.083,.062,.045),shadow);
  fine+=.121*wear-.612*shadow;

  let dirt=filled(cut,px);
  let ao=(.614+.386*smoothstep(.306,root,r))*(.536+.464*smoothstep(0.,.059,-cut));
  albedo=mix(albedo,soil.rgb*vec3f(.868,.761,.656)*ao,dirt);
  // The iron uses its own bevels and AO. Keep the dirt sample on the
  // antialiased transition and every exposed soil pixel.
  var pebble=vec4f(.5,.5,0.,0.);
  if(dirt>0.){pebble=textureSampleGrad(relief,surface,mapUV,20,mapX,mapY);}
  let cavity=mix(.93*(1.-shadow*.697),.39+.524*pebble.a,dirt);
  let rough=mix(.591+rust*.247-.217*wear,.96,dirt);
  let gloss=mix(.721*(1.-shadow),.162,dirt);
  var bump=n;
  if(dirt*closeBy>0.){bump=tangentMap(n,dx,dy,mapX,mapY,pebble.rg,dirt*closeBy*.926);}
  let raisedN=raised(bump,dx,dy,mix(fine,soil.a,dirt),.0078*closeBy);
  return quayFinish(albedo,raisedN,rough,cavity,gloss,0.);
}
fn filled(d:f32,px:f32)->f32{
  return 1.-smoothstep(-px,px,d);
}
${common}
${reliefNormal}`);
export function treeWell(m,u,sizes){
  return finish(m,u,iron(positionWorld,axis,cameraPosition,uv(),sizes,...maps(u)))
}

const stone=wgslFn(`
fn gardenStone(pos:vec3f,n:vec3f,eye:vec3f,st:vec2f,id:f32,tint:vec3f,${inputs})->mat4x4f{
  let detail=1.-smoothstep(6.,24.,distance(eye,pos));
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  if(id==5.){
    let brush=textureSample(palette,tiles,pos.zy*vec2f(.86,5.73)+pos.x,45).g;
    return quayFinish(tint*(.853+.188*brush),n,.341,.927,.884,0.);
  }
  if(id==4.){
    let at=mat2x2f(.91,-.34,.34,.91)*pos.xz*1.411;
    let bark=textureSample(scan,filters,at,4);
    let small=textureSample(scan,filters,at*1.588+.139,4);
    let mulch=tint*mix(bark.rgb,small.rgb,.287)*vec3f(.956,.909,.846)*(.532+.753*bark.a);
    let pebble=textureSample(relief,surface,at,20);
    let bump=tangentMap(n,dx,dy,dpdx(at),dpdy(at),pebble.rg,detail*1.17);
    return quayFinish(mulch,bump,.92,.683,.317,0.);
  }
  if(id<1.){return quayFinish(tint,n,.826,.938,.317,0.);}
  let coping=id==1.;
  let run=vec2f(dot(pos.xz,vec2f(n.z,-n.x)),pos.y);
  let at=select(run,pos.xz,abs(n.y)>.53)*select(.708,1.012,coping);
  let block=textureSample(scan,filters,at,5);
  var fitted=textureSample(relief,surface,at,21);
  let dust=textureSample(palette,tiles,at*2.418,37).g;
  let fleck=textureSample(palette,tiles,at*1.747+.352,2).g;
  let grit=block.a-.612;
  var mineral=mix(block.rgb,vec3f(.634,.621,.556),.124);
  mineral*=.914+(dust-.59)*.353+(fleck-.62)*.405+clamp(grit,-.23,.23)*.774;
  let bumped=tangentMap(n,dx,dy,dpdx(at),dpdy(at),fitted.xy,detail*select(1.23,1.47,coping));
  let grain=raised(n,dx,dy,dust+.212*fleck,.00141*detail);
  var normal=normalize(bumped+clamp(grain-n,vec3f(-.316),vec3f(.316)));
  var cavity=.938f;
  if(id==2.){
    let blockUV=st+vec2f(1.068*fract(.5*floor(st.y)),0.);
    let seam=.0026*(fleck-.63);
    let edge=abs(fract(blockUV+.5+seam)-.5);
    let px=min(vec2f(.273),fwidth(st)*.596);
    let joint=1.-smoothstep(-px,px+vec2f(.0057,.029),edge);
    let mortar=max(joint.x,joint.y);
    let stain=textureSample(palette,tiles,run*vec2f(.731,.208),11).g;
    mineral*=.941+.151*quayHash(floor(blockUV))+.146*(stain-.41)-.349*mortar;
    cavity*=1.-.33*mortar;
    let lip=1.-smoothstep(0.,.418,-st.y);
    mineral*=1.-lip*(.214+.256*stain);
  }else if(coping){
    let quartz=textureSample(palette,tiles,mat2x2f(.618,.292,-.292,.618)*at+.281,45).g;
    let cut=quartz+.612*(fleck-.714)+.941*grit+.166*(dust-.592);
    let pocket=1.-smoothstep(.213,.442,cut);
    let silicate=mix(vec3f(.461,.476,.49),vec3f(1.03,1.024,1.016),1.-pocket);
    mineral=mix(mineral,vec3f(.658,.647,.636),.485)*silicate;
    let fractured=raised(normal,dx,dy,quartz-.246*pocket,.00437*detail);
    normal=normalize(normal+clamp(fractured-normal,vec3f(-.372),vec3f(.372)));
    cavity*=1.-.411*pocket;
    fitted.b+=.158*pocket;
  }
  return quayFinish(tint*mineral,normal,fitted.b,cavity*(.593+.426*fitted.a),.317,0.);
}
${common}
${reliefNormal}`);

export function planter(m,u,id,base){
  const data=stone(positionWorld,axis,cameraPosition,uv(),id,base,...maps(u));
  return finish(m,u,data,(lit,n,shade)=>{
    const view=cameraPosition.sub(positionWorld).normalize(),env=view.negate().reflect(n);
    const sky=reflectionSky(u,env.add(vec3(0,.0001,0)).normalize());
    const reflection=mix(vec3(.489,.411,.308),sky,env.y.smoothstep(-.47,.268));
    const weight=view.dot(n).abs().oneMinus().max(0).pow(5).mul(.294).add(.231);
    const glint=env.dot(live(u.sun)).max(0).pow(72).mul(shade);
    // Materialize the common finish before the steel-only branch so
    // visibility, snow and irradiance do not expand into both branches.
    const paint=lit.toVar();
    const steel=mix(paint,reflection,weight).add(vec3(.49,.443,.314).mul(glint));
    return id.equal(5).select(steel,paint)
  })
}

const paving=wgslFn(`
fn shorePaving(pos:vec3f,n:vec3f,eye:vec3f,st:vec2f,id:f32,tint:vec3f,settings:vec2f,${inputs})->mat4x4f{
  let p=pos.xz;
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  let d=length(eye-pos);
  let face=id==1.||id==4.;
  let tile=select(dot(p,vec2f(.98116,.19318)),p.y,id==4.&&abs(n.z)<.0001);
  let ripple=textureSample(palette,tiles,p*.159+pos.y*.077,31).r-.5;
  var color=vec3f(0.);
  var value=1.f;
  var grain=0.f;
  var wet=0.f;
  var matUV=vec2f(0.);
  let castUV=p/1.469;
  var slabUV=castUV;
  if(id==3.){
    let grid=mat2x2f(.99982,-.018,.018,.99982)*p/1.817;
    matUV=grid;
    let sand=textureSample(palette,tiles,grid,37).rgb;
    let slab=closeHit(scan,filters,5,castUV,dpdx(castUV),dpdy(castUV),dx,dy,n,normalize(eye-pos),d,.0032,settings);
    slabUV=slab[1].xy;
    let fine=mix(textureSample(palette,tiles,p*.726,2).rgb,slab[0].rgb,.841);
    let j=slabJoint(grid,.0037);
    let grout=slabJoint(grid,.0118);
    color=mix(vec3f(.73,.718,.663),mix(sand,fine,.483),.885)*vec3f(1.047,1.039,1.021);
    grain=-j*.42-grout*.24;
    value=(.962+.068*quayHash(floor(grid))+.08*ripple)*(1.-.32*j-.082*grout);
  }else{
    let at=select(p*.514,vec2f(tile*.475,pos.y*.61),face);
    let worn=textureSample(palette,tiles,at+.019*ripple,37).rgb;
    matUV=at*.87+.181;
    let rough=textureSample(palette,tiles,matUV,5).rgb;
    let fine=textureSample(palette,tiles,at*.469,10).rgb;
    let shore=id<=2.;
    color=mix(worn,mix(rough,fine,.53),select(.33,.52,shore));
    color*=select(vec3f(1.048,1.044,1.028),vec3f(.918,.913,.893),shore);
    grain=worn.g+rough.r*.62;
    let crest=min(st.x,1.-st.x);
    let edge=smoothstep(.0007,.0037+fwidth(st.x)*.53,crest);
    let cavity=smoothstep(-.015,.072,st.y);
    value=(.68+.32*edge)*(.84+.16*cavity);
    if(!face){value*=.821+.179*smoothstep(0.,.148,1.-st.y);}
    if(shore){
      let wetLine=.238+(.38-color.g)*.427+.133*ripple;
      wet=1.-smoothstep(wetLine-.198,wetLine+.125,pos.y);
      let stain=(1.-smoothstep(.45,.675,color.g+.18*ripple))*.57+.08;
      color=mix(color,vec3f(.31,.305,.29)*(.731+grain*.418),stain*select(.43,.82,face));
      color=mix(color,color*vec3f(.571,.694,.487),wet);
      let lichen=smoothstep(.52,.785,grain*.617+ripple*.99)*(.15+.65*wet);
      color=mix(color,vec3f(.264,.337,.094),lichen);
    }
  }
  let nearStone=1.-smoothstep(8.,31.,d);
  var micro=textureSample(relief,surface,matUV,select(5,0,id==3.));
  let gloss=mix(.481,.977,wet);
  var rough=mix(min(.86,micro.b),.313,wet);
  var bump=tangentMap(n,dx,dy,dpdx(matUV),dpdy(matUV),micro.xy,nearStone*select(.65,.934,id==3.));
  if(id==3.&&nearStone>0.){
    let detail=textureSampleGrad(relief,surface,slabUV,21,dpdx(castUV),dpdy(castUV));
    bump=tangentMap(bump,dx,dy,dpdx(castUV),dpdy(castUV),detail.xy,nearStone*.839);
    rough=mix(rough,detail.b,.674*nearStone);
    micro.a=mix(micro.a,detail.a,.681*nearStone);
  }
  let normal=raised(bump,dx,dy,grain,nearStone*.0098);
  return quayFinish(color*value*tint,normal,rough,.421+micro.a*.579,gloss,wet);
}
fn slabJoint(grid:vec2f,width:f32)->f32{
  let span=fwidth(grid)*.63+.0001;
  let coverage=1.-smoothstep(width-span,width+span,abs(fract(grid-.5)-.5));
  return max(coverage.x,coverage.y);
}
${common}
${scannedRelief}`);

export function granite(m,u,id,base){
  const settings=vec2(live(u.highQuality),u.microContrast?live(u.microContrast):float(1));
  const data=paving(positionWorld,axis,cameraPosition,uv(),id,base,settings,...maps(u));
  return finish(m,u,data,(lit,n,shade,wet)=>{
    const view=cameraPosition.sub(positionWorld).normalize(),ray=view.negate().reflect(n);
    const fresnel=view.dot(n).saturate().oneMinus().pow(4);
    const sky=reflectionSky(u,ray).mul(fresnel).mul(wet.mul(.185).add(.019));
    const glint=ray.dot(live(u.sun)).saturate().pow(43).mul(shade).mul(wet.mul(.23).add(.034));
    return lit.add(sky).add(vec3(1,.88,.704).mul(glint))
  })
}
