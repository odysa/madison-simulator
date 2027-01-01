/** Short turf follows the surveyed ground on the same diagonal as the
 * drawn terrain. Lit tips fold back into the scanned lawn before the next
 * 4 m cell leaves the visible neighbourhood. */
import * as T from 'three';
import {isShore} from './waterfront.js';
import {common,material} from './light.js';
import {addFescue,fescueMap} from './fescue.js';
import {sodHeight,lawnEdges} from './lawn-ground.js';
import {colorGrass} from './grass-field.js';
import {nativeMeadow} from './meadow-kernel.js';
import {random,inPolygon,TAU,clamp} from './geo.js';
import {Batch,unit,shade} from './mesh.js';

const vertex=sodHeight+`
uniform float time,highQuality;
uniform vec4 climate;
attribute vec3 tint;
attribute float tile;
varying vec3 blade;
varying float shape;
varying vec3 vP,vColor,vN;
varying float tip,life;
void main(){
  // Cull whole swatches together. The camera may be almost one metre
  // from the last streaming centre before another cell becomes available.
  vec3 center=instanceMatrix[3].xyz;
  float strip=step(.5,tile);
  float reach=6.27+highQuality*1.54+strip*1.17;
  float d=distance(center,cameraPosition);
  bool extended=tile<-.5;
  life=extended?1.-smoothstep(50.,59.,d):1.-smoothstep(reach*.393,reach,d);
  if(life<(extended?.001:.063)){gl_Position=vec4(0.,0.,2.,1.);return;}
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  shape=tile;
  blade.xy=vec2(uv.x,(.054+.887*uv.y+4.-tile)*.25);
  float foot=mix(-.012,-.026,strip);
  float phase=1.78*time+p.x*1.62+p.z*2.28;
  float air=sin(phase)+.36*sin(phase*2.613);
  if(extended){
    // Long-range roots are already fitted to the ground triangle. The
    // short turf's height atlas covers only the immediate neighbourhood.
    p=mix(center,p,life);
    if(tile> -1.5)p.y=mix(p.y,center.y,.58*climate.z);
    tip=clamp(position.y,0.,1.);
    p.xz+=vec2(.014,.008)*air*tip*tip*life*instanceMatrix[1].y;
    vN=normalize(mat3(instanceMatrix)*normal+vec3(0.,.27,0.));
    if(tile> -1.5){
      vec3 up=normalize(cross(instanceMatrix[2].xyz,instanceMatrix[0].xyz));
      vN=normalize(mix(vN,up,.54+.39*smoothstep(3.,14.,d)));
    }
    vColor=tint*instanceColor;blade.z=0.;vP=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    return;
  }
  // Deep snow buries the shoots.
  float growth=life*instanceMatrix[1].y*(1.-.93*smoothstep(.25,.8,climate.z));
  p.xz+=vec2(.009,.004)*air*uv.y*uv.y*growth;
  float ground=groundY(p.xz);
  blade.z=foot+(position.y-foot)*growth*smoothstep(.21,.59,ground);
  p.y=ground+blade.z;
  // Use the actual terrain normal for sky and sun. Multiplying by the
  // shear matrix alone would tilt a stem without responding to the hill.
  vec3 axis=normalize(cross(instanceMatrix[2].xyz,instanceMatrix[0].xyz));
  vec2 lean=(instanceMatrix[0].xz*normal.x+instanceMatrix[2].xz*normal.z);
  axis.xz+=lean*(.57*life);
  vN=normalize(axis);
  vP=p;tip=uv.y;vColor=tint*instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const fragment=common+`
uniform sampler2D tufts;
varying vec3 blade;
varying float shape;
varying vec3 vP,vColor,vN;
varying float tip,life;
void main(){
  vec3 base=vColor;
  if(shape>.5){
    vec4 swatch=texture2D(tufts,blade.xy);
    // Buried fragments need no shadow search or diffuse probe.
    if(blade.z<-.003||swatch.a<.533+.061*life)discard;
    vec3 fiber=swatch.rgb/swatch.a;
    // Subpixel blades converge toward the albedo of the sod, keeping
    // fine tips from flashing as mip levels change on a moving bike.
    base*=mix(vec3(.366,.468,.193),fiber,smoothstep(.288,.741,swatch.a));
  }
  base=mix(seasonTurf(base),vec3(.86,.89,.93),smoothstep(.35,.85,climate.z));
  vec3 v=normalize(cameraPosition-vP);
  vec3 n=normalize(vN);
  float sh=visibility(vP,n);
  float late=lowSun(),nl=max(0.,dot(n,sun));
  float transmission=max(0.,-dot(v,sun));
  // The same diffuse irradiance and probe as the lawn's daylight()
  // shading. The much smaller blades need no glossy environment term.
  vec3 sky=vec3(.347,.416,.539)*mix(vec3(1.),vec3(.809,.818,.879),late);
  vec3 sunLux=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late);
  vec3 ambient=sky*indirectLight(vP,n)*.941+vec3(.055,.038,.022)*nl;
  float apex=smoothstep(.139,.888,tip);
  float inner=mix(1.02,1.134,apex);
  vec3 color=base*sqrt(ambient+sunLux*nl*sh)*mix(1.184,inner*1.105,life);
  // Warm transmitted light is confined to the free ends, so grass at
  // the foot of a maple darkens all the way to its leaf-covered roots.
  color+=vec3(.058,.057,.023)*sh*transmission*transmission*(.6+.92*apex)*life;
  gl_FragColor=vec4(climateLit(color,vP),.208);
}`;
export function meadowMaterial(light,ground){
  return material({...light.u,...ground.uniforms,tufts:{value:fescueMap()}},vertex,fragment)
}
const prototypes=[];
function swatch(q){
  if(prototypes[q])return prototypes[q];
  const b=new Batch(),r=random(9146);
  const n=[11,17,23][q],bent=[2,5,8][q];
  for(let i=0;i<n;i++){
    const a=i*2.3999632;
    const radius=.237*Math.sqrt((i+.21+r()*.7)/n);
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
    const phi=TAU*r(),u=Math.cos(phi),v=Math.sin(phi);
    const h=.054+.057*r(),w=.0028+.0031*r();
    const lean=h*(.185+.643*r()),wilt=h*(r()-.57)*.48;
    const normal=unit([-v*.481,.862,u*.481]);
    const index=b.tile.length;
    const pale=r()>.865;
    const color=shade(pale?0x9c8d48:0x688836,.851+r()*.261);
    function point(t,s,co){
      const away=lean*t*t;
      const l=w*(1.-.38*t)*s+wilt*t;
      b.v([x+u*l+v*away,t*h-.012,z+v*l-u*away],normal,shade(color,co),.5+s*.5,t,0)
    }
    point(0,-1,.978);point(0,1,.971);
    if(i<bent){
      point(.558,-1,.923);point(.558,1,.955);point(1,0,1.026);
      b.idx.push(index,index+1,index+2,index+2,index+1,index+3,index+2,index+3,index+4)
    }else{
      point(1,0,1.019);b.idx.push(index,index+1,index+2)
    }
  }
  addFescue(b,q);
  const g=b.geometry();
  let radius=0;
  for(let i=0;i<b.pos.length;i+=3)radius=Math.max(radius,Math.hypot(b.pos[i],b.pos[i+2]));
  g.userData.radius=radius;
  return prototypes[q]=g
}
export function grassPatch(w,material,x,z,q,wasm,tint){
  const seed=6719*x+15373*z+1544;
  if(wasm){
    const field=nativeMeadow(wasm,w,material,x,z,[9,12,14][q],swatch(q),seed);
    if(field!==undefined)return field
  }
  return colorGrass(meadow(w,material,x,z,4,q,random(seed)),tint)
}

const transform=new T.Matrix4(),tint=new T.Color();
export function meadow(w,material,X,Z,size,q,r){
  const count=[9,12,14][q],stride=size/count;
  // isShore narrows monotonically to the east. If the four corners
  // are on the apron, no shoot can pass onLawn. Each cell owns its seed.
  if(isShore(X,Z)&&isShore(X+size,Z)&&isShore(X,Z+size)&&isShore(X+size,Z+size))return null;
  const woods=w.areasGrid.get(X,Z).filter(o=>o[0]===6);
  const bounds=lawnEdges(w,X,Z,size),g=swatch(q);
  let field=null,live=0;
  for(let i=0;i<count;i++)for(let j=0;j<count;j++){
    const x=X+(i+.5+(r()-.5)*.667)*stride,z=Z+(j+.5+(r()-.5)*.667)*stride;
    const room=bounds.space(x,z,.098);
    // lawnEdges accounts for every nearby road with at least .061 m
    // of shoulder, already more than the .06 m center-point test.
    if(room<.098||!w.onLawn(x,z,true))continue;
    const y=w.altitude(x,z);
    // Leave the rubble and exposed sand at the water's edge bare.
    if(y<.679)continue;
    const wooded=woods.some(o=>inPolygon(o[1],x,z));
    // Along Temin the open slope and wooded lakeside meet on a gradual
    // gradient of soil moisture and shade. Deep interior woods have more
    // leaf litter and fewer isolated shoots than either verge.
    const shore=x< -37&&z<48?clamp((3.94-y)*.51):0;
    const temin=clamp((-x-193)*.028)*clamp((x+1028)*.019)*clamp((65-z)*.018);
    const shade=bounds.cover(x,z);
    const litter=wooded?clamp(.132+shade*2.46):0;
    if(wooded&&r()<(.684-.64*temin)*(.946+.148*litter))continue;
    const du=(w.altitude(x+.31,z)-w.altitude(x-.31,z))/.62;
    const dv=(w.altitude(x,z+.31)-w.altitude(x,z-.31))/.62;
    if(Math.abs(du)+Math.abs(dv)>1.19)continue;
    if(!field){
      field=new T.InstancedMesh(g,material,count*count);
      field.userData.shared=true;field.userData.dispose=()=>field.dispose();
      field.name='Lawn'
    }
    const spread=(1.042+r()*.213)*stride/.347;
    const scale=Math.min(spread,(room-.026)/g.userData.radius);
    const angle=r()*TAU,c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
    const growth=.763+.289*r()+shore*(.088+.217*r())+litter*.104;
    const length=growth*(.717+.283*scale/spread);
    transform.set(c,0,-s,x,du*c+dv*s,length,-du*s+dv*c,y,s,0,c,z,0,0,0,1);
    // Grass next to leaf litter reads warmer; overcast ground beneath a
    // canopy receives the same contact shade as the underlying scan.
    const brightness=(.902+r()*.155)*(1-shade*.318)*(1-shore*.027);
    tint.setRGB(.921+r()*.129+litter*.12,
      .937+r()*.092-litter*.143-shore*.042,.952+shore*.034+litter*.095);
    tint.multiplyScalar(brightness);
    field.setMatrixAt(live,transform);field.setColorAt(live,tint);
    live++
  }
  if(field){field.count=live;field.computeBoundingSphere()}
  return field
}
