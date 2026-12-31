// Keep the surveyed lawn and alpha-cut foliage tied to the same fields as
// grass-field.js and foliage.js. Input and output colors are display referred.
import {attribute,cameraPosition,cameraProjectionMatrix,dFdx,dFdy,diffuseColor,float,mix,normalWorldGeometry,
  positionLocal,positionWorld,texture,uniform,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {DoubleSide,LightingModel} from 'three/webgpu';
import {probe,campusShadow} from './campus-daylight.js';

const live=w=>uniform(w.value).onRenderUpdate(()=>w.value);

// Thin leaves scatter light differently from masonry. Use the measured vein
// texture and projected twig thickness from leaf-optics.js and foliage.js.
const leafLight=wgslFn(`
fn leafLight(pigment:vec3f,n:vec3f,eye:vec3f,sun:vec3f,sh:f32,properties:vec4f,
             age:f32,tile:f32,d:f32,tip:f32,late:f32,indirect:vec3f)->vec3f{
  if(tile>29.5 && tile<31.5){return pigment;}
  let travel=max(0.,-dot(eye,sun));
  let nl=dot(n,sun);
  let facing=dot(n,eye);
  if(tile<47.5 || tile>=69.5){
    let scatter=travel*travel;
    var sky=vec3f(.541,.603,.713)*(.879+.153*n.y)*sqrt(indirect);
    sky*=mix(vec3f(1.),vec3f(.838,.857,.877),late);
    let sunlit=vec3f(.769,.673,.493)*(.595+.405*nl)*(.162+.838*sh);
    let through=vec3f(.392,.306,.146)*scatter*mix(.29,1.,sh);
    let sheen=max(0.,dot(normalize(eye+sun),n*sign(facing)));
    let silver=.042*pow(max(0.,1.-abs(facing)),3.)*sh;
    var color=pigment*(sky+sunlit+through)+vec3f(.922,.881,.787)*(pow(sheen,22.)*.122*sh+silver);
    color+=vec3f(.126,.079,.031)*scatter*sh;
    if((tile>39. && tile<44.) || tile>73.5){color*=.63+.37*smoothstep(0.,.76,tip);}
    return color/(1.+.75*max(vec3f(0.),color-.788));
  }
  let clearPath=properties.x;
  let transmission=properties.y;
  let roughness=properties.z;
  let reach=properties.w;
  let band=.119+.19*roughness;
  let side=2.*smoothstep(-band,band,facing)-1.;
  let faceY=n.y*side;
  let nv=max(.023,abs(facing));
  let incidence=abs(nl);
  let front=.5*(incidence+nl*side);
  let back=incidence-front;
  let chroma=dot(pigment,vec3f(.316,.594,.09));
  let green=smoothstep(.632,1.121,pigment.g/(.051+pigment.r));
  let amber=smoothstep(.293,.714,pigment.g)*(1.-green);
  var color=mix(vec3f(chroma),pigment,.851+.066*amber);
  color*=vec3f(.992,.944,.917)+green*vec3f(-.129,-.096,.013);
  color*=vec3f(1.+age*.042,.988-age*(.115-.037*green),1.-age*.061);
  color+=vec3f(.008,.012,.019);
  color/=1.+.54*max(vec3f(0.),color-.868);
  let albedo=color*color;
  let aperture=clamp(.48+.42*clearPath+.168*reach,.33,1.);
  let skyFactor=saturate(.341+.246*faceY+.355*abs(n.y));
  var sky=mix(vec3f(.156,.177,.213),vec3f(.297,.348,.459),skyFactor);
  sky*=mix(vec3f(1.),vec3f(.832,.843,.897),late);
  let ambient=sky*indirect*aperture*aperture+vec3f(.048,.037,.017)*(.871-.557*faceY)*aperture;
  let source=mix(vec3f(1.57,1.333,1.012),vec3f(1.929,1.096,.519),late);
  let entry=sh*(.416+.643*clearPath);
  let edge=.083+.061*transmission;
  let diffuse=albedo*(ambient+source*(edge+front*.806)*entry);
  let f2=travel*travel;
  let phase=.702+.421*f2+.819*f2*f2*f2*f2;
  let through=back*(.039+transmission*1.31)*phase;
  let filtered=mix(albedo*color,albedo,.751);
  let transmitted=filtered*vec3f(1.191,1.064,.607)*source*(entry*through)
      +source*albedo*(.059*travel*aperture*transmission);
  let rough=clamp(.279+.426*roughness,.366,.719);
  let a2=rough*rough*rough*rough;
  let h=normalize(eye+sun+vec3f(.000001));
  let nh=saturate(dot(n,h)*sign(nl));
  let fres=.027+.973*pow(1.-saturate(dot(eye,h)),5.);
  let denom=nh*nh*(a2-1.)+1.;
  let distribution=a2/(3.14159265*denom*denom+.00001);
  let smith=.5/max(.00001,incidence*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(incidence*incidence*(1.-a2)+a2));
  let wax=(1.-.532*roughness)*aperture;
  let direct=source*(entry*front*min(.33,distribution*smith*fres*1.927)*wax);
  let reflected=smoothstep(-.22,.91,reflect(-eye,n).y);
  let fresnel=.021+.246*pow(max(0.,1.-nv),5.);
  let sheen=sky*indirect*(.174+.651*reflected)*(wax*fresnel);
  return sqrt(max(vec3f(0.),diffuse+transmitted+direct+sheen))*(1.-.063*smoothstep(32.,105.,d));
}`);

export class LeafLighting extends LightingModel{
  constructor(shade,u,n){super();Object.assign(this,{shade,u,n})}
  direct({lightNode,reflectedLight}){
    if(!lightNode.light.isDirectionalLight)return;
    const shadow=campusShadow(lightNode,this.u,this.n);
    reflectedLight.directDiffuse.addAssign(this.shade(shadow).max(0).pow(2.2))
  }
}

export function leafSurface(m,u,base,hinged=false){
  const tile=attribute('tile','float'),id=tile.round();
  const distant=tile.greaterThan(29.5).and(tile.lessThan(31.5));
  const needle=tile.greaterThan(35.15).and(tile.lessThan(35.4));
  const tree=tile.greaterThan(47.5),spray=tile.greaterThan(60.5).and(tile.lessThan(69.5));
  const raw=texture(u.palette.value,uv()).depth(id.clamp(0,75).toInt());
  const solid=tile.lessThan(.5).or(needle);
  const near=solid.select(vec4(1),raw);
  const p=positionLocal,time=live(u.time),sun=live(u.sun);
  const phase=p.x.mul(.77).add(time.mul(1.51)).add(p.z.mul(.51));
  const sway=phase.sin().add(p.z.mul(1.41).add(time.mul(1.89)).cos().mul(.62));
  const g1=p.xz.dot(vec2(.048,.033)).sub(time.mul(.95)).sin();
  const g2=p.xz.dot(vec2(-.027,.061)).sub(time.mul(.58)).add(1.7).sin();
  const wave=g1.mul(.65).add(g2.mul(.35)).smoothstep(-.55,.85).mul(.58).add(.42);
  const blade=tree.and(tile.lessThan(60.5)),paired=tile.sub(id).greaterThan(.125);
  const wind=hinged?attribute('position','vec3').y.mul(paired.select(float(1),float(1.21))).clamp(0,1):
    blade.and(tile.fract().sub(.125).abs().lessThan(.015)).select(uv().y.sub(.043).max(0).mul(.165),uv().y);
  const shift=vec3(sway.mul(.042).add(wave.mul(.038)),phase.mul(1.59).sin().mul(.016),sway.mul(.029).add(wave.mul(.026)));
  const movement=distant.select(float(0),wind.mul(wave.mul(1.28).add(.52)));
  m.positionNode=p.add(shift.mul(movement));
  const age=varying(p.dot(vec3(.93,.63,1.104)).sin().mul(.701).add(p.dot(vec3(1.22,-1.78,-.63)).cos().mul(.414)));
  const eye=cameraPosition.sub(positionWorld),distance=eye.length();
  const lens=cameraProjectionMatrix.element(1).y.mul(.625).clamp(1,8),apparent=distance.div(lens);
  let sample=near;
  if(u.trees.value){
    const col=uv().x.mul(4),index=col.floor(),sub=vec2(col.fract(),uv().y);
    const cell=vec2(index.mod(2),index.mul(.5).floor().oneMinus());
    const atlas=texture(u.trees.value,cell.add(sub).mul(.5));
    const edge=sub.sub(.5).abs().mul(2);
    const fade=edge.x.max(edge.y).smoothstep(.942,1).oneMinus();
    sample=distant.select(vec4(atlas.rgb,atlas.a.mul(fade)),near)
  }
  const cut=distant.select(float(.33),tree.select(float(.446).sub(apparent.smoothstep(5,56).mul(.212)),float(.42)));
  let shadowAlpha=near.a,transmission=float(.669),thickness=float(.55),roughness=float(.491);
  let normal=normalWorldGeometry;
  if(u.shoots?.value){
    const effect=texture(u.shoots.value,uv()).depth(id.sub(61).clamp(0,8).toInt());
    const sparse=spray.and(tile.mul(4).add(.0625).fract().greaterThan(.3125));
    const projected=spray.and(tile.add(.0625).fract().greaterThan(.078125));
    const detail=projected.select(apparent.smoothstep(33,78).oneMinus(),float(0));
    const aperture=effect.a.mul(.93).add(.07);
    shadowAlpha=sparse.select(near.a.mul(aperture),near.a);
    sample=sample.mul(sparse.select(mix(float(1),aperture,detail),float(1)));
    thickness=mix(thickness,effect.b,detail);
    transmission=mix(transmission,effect.b.mul(.313).add(.461),detail);
    let slope=effect.rg.mul(2).sub(1).mul(detail.mul(1.091));
    if(u.tissue?.value){
      const tissue=texture(u.tissue.value,uv()).depth(id.sub(48).clamp(0,12).toInt());
      const amount=blade.select(apparent.smoothstep(3.4,17).oneMinus(),float(0));
      slope=slope.add(tissue.rg.mul(2).sub(1).mul(amount.mul(.892)));
      transmission=mix(transmission,tissue.b,amount);
      roughness=mix(roughness,tissue.a,amount)
    }
    const x=dFdx(positionWorld),y=dFdy(positionWorld),a=dFdx(uv()),b=dFdy(uv());
    const safe=v=>v.div(v.dot(v).max(1e-17).sqrt());
    const tangent=safe(x.mul(b.y).sub(y.mul(a.y))),across=safe(y.mul(a.x).sub(x.mul(b.x)));
    const incline=tangent.mul(slope.x).add(across.mul(slope.y));
    normal=normal.add(incline.mul(a.x.mul(b.y).sub(a.y.mul(b.x)).sign())).normalize()
  }
  m.shadowSide=DoubleSide;
  m.maskShadowNode=shadowAlpha.greaterThanEqual(tile.greaterThan(60).select(float(.31),float(.48)));
  m.maskNode=sample.a.greaterThanEqual(cut);
  const ramp=mix(vec3(.68,.75,.81),vec3(1.125,1.134,.998),uv().y);
  const reach=hinged?attribute('position','vec3').yz.dot(vec2(.31,.48)).add(.487).clamp(.17,.96):
    spray.select(uv().y.mul(.62).add(.28),float(.72));
  const path=spray.select(thickness,reach.mul(.537).add(.391).clamp(.26,.958));
  const properties=vec4(path,transmission,roughness,reach);
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
  m.setupLightingModel=()=>new LeafLighting(shadow=>leafLight(diffuseColor.rgb.max(0).pow(1/2.2),
    normal,eye.normalize(),sun,shadow.mul(live(u.keyLight).x.oneMinus()),properties,age,tile,distance,uv().y,late,probe(u,normal)),u,normal);
  const pine=mix(vec3(.18,.29,.12),vec3(.34,.50,.18),uv().y);
  return base.mul(needle.select(pine,sample.rgb)).mul(distant.select(ramp,vec3(sample.a.max(.104).reciprocal())))
}

// Grazing-angle profile of turf after the instanced blades recede.
export function lawnProfile(lawn,p,mask,growth,fescue,faded,map){
  const along=p.dot(vec2(.9877,.1564)),across=p.dot(vec2(-.1564,.9877));
  const nap=across.mul(1.82).add(growth.r.mul(.931)).add(along.mul(.186).sin().mul(.057)).sin();
  const resolved=dFdx(across).abs().add(dFdy(across).abs()).smoothstep(.31,1.61).oneMinus();
  const stripe=nap.smoothstep(-.36,.36).sub(.5).mul(.031).mul(faded.mul(.56).oneMinus()).mul(resolved);
  const rough=growth.gba.dot(vec3(.018,.069,.082)).add(fescue.dot(vec4(.064,.148,.197,.238)));
  const grass=lawn.mul(rough.add(stripe).add(1));
  const delta=cameraPosition.sub(positionWorld),d=delta.length(),eye=delta.normalize();
  const pitch=eye.dot(normalWorldGeometry).div(normalWorldGeometry.y.max(.4)).max(.025);
  const width=d.mul(dFdx(eye).length().max(dFdy(eye).length()));
  const amount=d.smoothstep(3.16,6.12).mul(width.smoothstep(.042,.094).oneMinus())
    .mul(mask.r.max(mask.g).max(mask.b).smoothstep(.014,.17).oneMinus()).mul(pitch.smoothstep(.296,.521).oneMinus());
  const axes=v=>vec2(v.dot(vec2(.9483,-.3174)),v.dot(vec2(.3174,.9483)));
  const beam=axes(eye.xz),face=beam.abs(),crown=axes(p.add(eye.xz.mul(float(.029).div(pitch))));
  const stride=vec2(.218,.244),strip=crown.div(stride),row=strip.floor(),t=strip.fract();
  const inv=face.max(.38).reciprocal(),w=face.smoothstep(.38,.81);
  const weight=w.div(w.length().max(.031623)).mul(face.mul(width).div(stride.mul(pitch)).smoothstep(.412,2.482).oneMinus())
    .div(t.mul(t.oneMinus()).mul(2).oneMinus().sqrt());
  const lean=fescue.gr.mul(.107).add(growth.rg.mul(.065));
  const acrossRow=lean.add(stride.mul(beam.yx).mul(beam.sign()).mul(inv));
  const anchor=crown.yx.add(fescue.rg.mul(.056)).add(fescue.ba.mul(.027));
  const shift=vec2(.07237,.03178),rake=vec2(.4578,.1463);
  function fiber(k){
    const lod=width.mul(48).mul(inv[k]).max(1).log2();
    const coord=shift.mul(row[k]).add(rake.mul(anchor[k])),offset=rake.mul(acrossRow[k]);
    const a=texture(map,coord.sub(offset.mul(t[k]))).level(lod).ba;
    const b=texture(map,coord.add(offset.mul(t[k].oneMinus())).add(shift)).level(lod).ba;
    return mix(a,b,t[k]).sub(.5).mul(weight[k])
  }
  const curl=fiber('x').add(fiber('y')).dot(vec2(.149,.474));
  return grass.mul(amount.mul(curl.clamp(-.26,.37)).add(1)).add(vec3(.064,.037,.013).mul(amount).mul(curl.smoothstep(.061,.196)))
}
