// Room geometry already carries the light chart and authored material IDs.
// Return linear radiance to the campus compositor (the GLSL versions output
// directly to an sRGB canvas). Never re-light a baked surface with the sun.
import {MeshBasicNodeMaterial} from 'three/webgpu';
import {asin,atan,attribute,cameraPosition,float,fwidth,mix,normalWorldGeometry,
  positionGeometry,positionWorld,texture,uniform,uv,vec2,vec3} from 'three/tsl';

const square=x=>x.mul(x);
function film(c){
  const knee=.615;
  return c.max(0).min(knee).add(c.sub(knee).max(0).div(knee-1).exp().oneMinus().mul(1-knee))
}

function chairMask(){
  const tall=uv().x.greaterThanEqual(1.5);
  const s=uv().sub(vec2(tall.select(float(2),float(0)),0));
  const size=tall.select(vec2(.45,.545),vec2(.47,.4));
  const p=s.sub(.5).mul(size),q=p.div(vec2(.0196,.017));
  const aa=fwidth(q),fade=aa.x.max(aa.y).smoothstep(.34,.72);
  const frame=p.abs().sub(size.mul(.5)).add(.045).max(0).length().sub(.045);
  const hole=q.add(vec2(q.y.floor().mod(2).mul(.5),0)).fract().sub(.5).mul(vec2(1,.87)).length();
  const cut=s.y.greaterThan(tall.select(float(.47),float(.2))).and(frame.lessThan(-.016))
    .and(hole.lessThan(fade.oneMinus().mul(.315)));
  return frame.lessThanEqual(0).and(cut.not())
}

// Each room probe atlas has six equirectangular cells.
function probeCell(union,armory,upper){
  const {x,y,z}=positionGeometry;
  const a=vec2(0),b=vec2(1,0),c=vec2(2,0),d=vec2(0,1),e=vec2(1),f=vec2(2,1);
  if(union)return x.greaterThan(14.23).and(z.lessThan(-1.73)).select(z.lessThan(-14.99).select(c,f),
    x.lessThan(-9.02).select(b,z.lessThan(0).select(d,x.greaterThan(8.65).select(e,a))));
  if(armory)return z.lessThan(-7.778).and(y.greaterThan(4.03)).select(
    x.greaterThan(3.38).and(z.greaterThan(-27.828)).and(z.lessThan(-17.96)).select(e,z.greaterThan(-18.056).select(d,f)),
    x.greaterThan(.994).select(b,y.greaterThan(4.693).select(c,a)));
  if(upper)return x.greaterThan(-24.25).and(z.greaterThan(16.43)).select(f,
    x.lessThan(-42.42).select(z.lessThan(12.2).select(e,d),z.greaterThan(19).select(z.greaterThan(34).select(c,b),a)));
  return x.greaterThan(19.54).select(z.lessThan(15.79).select(c,f),
    x.lessThan(-19.56).select(z.lessThan(16.47).select(e,d),z.lessThan(11.811).select(b,a)))
}

function panes(m,u,cell){
  const view=cameraPosition.sub(positionWorld).normalize(),n=normalWorldGeometry;
  const grazing=n.dot(view).abs().clamp(0,1).oneMinus().pow(4);
  const ray=view.negate().reflect(n);
  const basis=uniform(u.basis.value);
  const local=vec3(ray.xz.dot(basis),ray.y,ray.xz.dot(vec2(basis.y.negate(),basis.x)));
  const st=vec2(atan(local.x,local.z),asin(local.y.clamp(-1,1)).mul(2)).div(Math.PI*2).add(.5);
  const coord=st.clamp(.012,.988).add(cell).div(vec2(3,2));
  const probe=texture(u.probes.value,coord).level(1.17).rgb;
  m.colorNode=film(square(probe).mul(8*1.31).add(vec3(.01,.02,.038)));
  m.opacityNode=grazing.mul(.306).add(.133)
}

function finish(u,id,base,union,armory){
  const st=uv();
  const wood=id.equal(1).or(id.equal(2)).or(id.equal(11)).or(id.equal(12)).or(id.equal(30));
  const q=wood.select(st.mul(vec2(.71,1.42)),positionGeometry.xz.mul(1.327));
  const cell=wood.select(vec2(0),id.equal(4).select(vec2(3,0),vec2(1,0)));
  const at=cell.add(.0078125).add(q.fract().mul(.984375)).mul(vec2(.25,.5));
  const sample=texture(u.specimens.value,at).rgb;
  const textured=base.mul(mix(vec3(1),sample.mul(1.68874),wood.select(float(.68),float(.173))));
  const art=texture((u.paintings??u.prints).value,union?st.div(2048):st);
  if(union){
    const floor=mix(vec3(.639,.636,.533),sample,.843).mul(vec3(1.089,1.293,1.308));
    const material=id.equal(4).select(floor,textured);
    const printed=id.equal(20).or(id.equal(27)).or(id.equal(29));
    return mix(material,art.rgb,printed.select(art.a,float(0)))
  }
  const printed=id.equal(14).or(id.equal(27)).or(armory?id.equal(20):id.equal(25).or(id.equal(26)));
  return printed.select(art.rgb,textured)
}

export function indoorMaterial(mesh,src){
  const u=src.uniforms,attrs=mesh.geometry.attributes;
  const union=src.name==='Union interior'||src.name==='Union glass';
  const armory=src.name==='Armory finishes'||src.name==='Armory glass';
  const library=src.name.startsWith('College Library · ');
  if(!(union||armory||library)||!attrs.coat||!attrs.sampleAt||!u.chartScale)return null;
  const m=new MeshBasicNodeMaterial({name:src.name,side:src.side,transparent:src.transparent,
    depthWrite:src.depthWrite,forceSinglePass:true,toneMapped:false,fog:false});
  if(src.transparent){
    panes(m,u,probeCell(union,armory,src.defines?.HCW_UPPER));
    return m
  }
  if(src.defines?.HCW_PIERCED)m.maskNode=chairMask();
  const coat=attribute('coat','vec4'),id=coat.a.mul(255).round();
  const chart=attribute('sampleAt','vec2').add(.5).mul(uniform(u.chartScale.value));
  const ambient=square(texture((u.baked??u.illumination).value,chart).rgb).mul(6.5);
  const daylight=square(texture((u.glazing??u.sunlight).value,chart).rgb);
  const late=uniform(u.late.value).onRenderUpdate(()=>u.late.value);
  const glass=daylight.b.mul(library?2.42:armory?2.727:2.69).clamp(0,1);
  const solar=mix(daylight.r,daylight.g,late);
  const sun=library?mix(vec3(5.48,5.17,4.42),vec3(5.04,3.61,2.04),late):
    armory?mix(vec3(4.78,4.45,3.82),vec3(4.546,3.115,1.847),late):
    mix(vec3(4.83,4.506,3.87),vec3(4.933,3.289,1.767),late);
  const fill=library?mix(vec3(.955,1.008,1.099),vec3(.974,1.019,1.044),glass):
    mix(vec3(.896,1.015,1.216),vec3(.978,1.018,1.091),glass);
  const white=fill.mul(mix(vec3(1),library?vec3(.867,.755,.643):vec3(.794,.704,.58),glass.mul(late)));
  const exposure=library?late.mul(-.075).add(.925):late.mul(-.048).add(.978);
  const light=ambient.mul(white).add(solar.mul(sun)).mul(exposure);
  const base=finish(u,id,coat.rgb,union,armory);
  const pigment=square(base).mul(mix(vec3(1),base,library?.143:.136));
  const emissive=id.greaterThanEqual(23).and(id.lessThanEqual(27));
  const power=id.equal(23).select(float(library?1.81:4.1),id.equal(27).select(float(1.276),float(2.49)));
  m.colorNode=film(emissive.select(square(base).mul(power),pigment.mul(light.max(.011))));
  return m
}
