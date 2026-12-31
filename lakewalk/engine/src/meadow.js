import {turfFade} from './grass-field.js';
import {contactShader} from './ground-contact.js';
/** Short turf follows the surveyed ground on the same diagonal as the
 * drawn terrain. Lit tips fold back into the scanned lawn before the next
 * 4 m cell leaves the visible neighbourhood. */
import {physicallyBased} from './surface.js';
import * as T from 'three';
import {common,material} from './light.js';
import {addFescue,fescueMap} from './fescue.js';
import {sodHeight,lawnEdges} from './lawn-ground.js';
import {random,inPolygon,TAU,clamp} from './geo.js';
import {Batch,unit,shade} from './mesh.js';

const vertex=sodHeight+turfFade+`
uniform float time,highQuality;
uniform vec3 plantWind;
uniform vec2 precipitation;
attribute vec3 tint;
attribute float tile;
varying vec3 blade;
varying float shape;
varying vec3 vP,vColor,vN;
varying float tip,life;
varying vec3 bed;
void main(){
  // Cull whole swatches together. The camera may be almost one metre
  // from the last streaming centre before another cell becomes available.
  vec3 center=instanceMatrix[3].xyz;
  float strip=step(.5,tile);
  float stagger=.84+.16*fract(dot(center.xz,vec2(.718,.413)));
  float d=distance(center,cameraPosition);
  // The outer mesh population contracts into the soil / inner garden
  // foliage after 50 m. Both positions and irradiance blend continuously.
  bool extended=tile<-.5;
  life=extended?1.-smoothstep(50.,59.,d):turfLife(d/stagger,highQuality,strip);
  if(life<(extended?.001:.063)){gl_Position=vec4(0.,0.,2.,1.);return;}
  vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
  shape=tile;
  bed=instanceColor*vec3(.414,.483,.234);
  blade.xy=vec2(uv.x,(.054+.887*uv.y+4.-tile)*.25);
  float foot=mix(-.012,-.026,strip);
  float phase=1.78*time+p.x*1.62+p.z*2.28;
  float air=sin(phase)+.36*sin(phase*2.613);
  float growth=life*instanceMatrix[1].y;
  vec2 bend=plantWind.xy*(.006+.009*air)*uv.y*uv.y*growth;
  p.xz+=bend;
  if(extended){
    // Collapse to the individual root. Preserve the tangent plane baked
    // into instanceMatrix beyond the range of the local height cache.
    p=mix(center,p,life);
    if(tile> -1.5)p.y=mix(p.y,center.y,.58*precipitation.y);
    tip=clamp(position.y,0.,1.);
    p.xz+=plantWind.xy*(.014+.017*air)*tip*tip*growth;
    vN=normalize(mat3(instanceMatrix)*normal+vec3(0.,.27,0.));
    if(tile> -1.5){
      // The wide tuft transform exaggerates the lean of a 1 cm blade.
      // Converge to the terrain normal as coverage falls below a pixel.
      vec3 up=normalize(cross(instanceMatrix[2].xyz,instanceMatrix[0].xyz));
      vN=normalize(mix(vN,up,.54+.39*smoothstep(3.,14.,d)));
    }
    vColor=tint*instanceColor;
    vP=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    return;
  }
  float ground=groundY(p.xz);
  blade.z=foot+(position.y-foot)*growth*smoothstep(.21,.59,ground);
  blade.z*=1.-.84*precipitation.y;
  p.y=ground+blade.z;
  // Use the actual terrain normal for sky and sun. Multiplying by the
  // shear matrix alone would tilt a stem without responding to the hill.
  vec3 axis=normalize(cross(instanceMatrix[2].xyz,instanceMatrix[0].xyz));
  vec2 lean=(instanceMatrix[0].xz*normal.x+instanceMatrix[2].xz*normal.z);
  axis.xz+=lean*(.57*life)+3.*bend;
  vN=normalize(axis);
  vP=p;tip=uv.y;vColor=tint*instanceColor;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const fragment=common+contactShader+physicallyBased+`
uniform sampler2D tufts;
varying vec3 blade;
varying float shape;
varying vec3 vP,vColor,vN;
varying float tip,life;
varying vec3 bed;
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
  // Align grass blades and shrub cutouts before applying light.
  base=rooted(leafPigment(base),vP,shape< -1.5?.24:.068,.56*(1.-smoothstep(.06,.62,tip)));
  // The buried root darkening and AO on the vertex tint used to
  // survive even as the tuft flattened. Match the turf reflectance
  // before the tips slip below the terrain. Shrubs retain their colour.
  float flatten=shape<-.5?0.:1.-.77*smoothstep(.12,1.,life);
  if(shape<-.5&&shape> -1.5)
    flatten=.25+.63*smoothstep(2.,15.,distance(cameraPosition,vP));
  base=mix(base,bed,flatten);
  // Compress the short lawn into the snow layer. Higher stems remain
  // visible, carrying frost mostly on their upward-facing surfaces.
  float cover=precipitation.y*(shape< -1.5?.46*smoothstep(-.1,.94,vN.y):.89-.14*tip);
  base=mix(base*(1.-.09*precipitation.x),vec3(.828,.871,.932),cover);
  vec3 v=normalize(cameraPosition-vP);
  vec3 n=normalize(mix(vN,vec3(0.,1.,0.),.82*cover));
  float beam=keyStrength();
  float sh=visibility(vP,n)*beam;
  float late=lowSun(),nl=max(0.,dot(n,sun));
  float transmission=max(0.,-dot(v,sun));
  // The same diffuse irradiance and probe as the lawn's daylight()
  // shading. The much smaller blades need no glossy environment term.
  float up=sat(.5+.5*n.y);
  vec3 sky=mix(vec3(.102,.105,.115),vec3(.346,.407,.513),up*up);
  sky*=mix(vec3(1.),vec3(.809,.818,.879),late);
  vec3 sunLux=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late);
  vec3 ambient=sky*indirectLight(vP,n)*.941+vec3(.055,.038,.022)*nl*beam;
  float apex=smoothstep(.139,.888,tip);
  float inner=mix(.895,1.064,apex);
  vec3 color=displayRGB(sceneLinear(base)*(ambient+sunLux*nl*sh)*mix(.99,inner,life));
  // Warm transmitted light is confined to the free ends, so grass at
  // the foot of a maple darkens all the way to its leaf-covered roots.
  float through=sh*transmission*transmission*apex*life*(1.-flatten);
  if(shape<-.5){
    // Limit high frequency contrast as the leaves become subpixel.
    float detail=1.-smoothstep(18.,55.,distance(vP,cameraPosition));
    color=mix(color*.91+base*.09,color,detail);
    through*=.84+.24*detail;
  }
  color+=base*vec3(.264,.232,.109)*through*(1.-.5*nl);
  gl_FragColor=vec4(distanceFog(lampSurface(color,base,n,vP,.86,.08),vP),.208);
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
const transform=new T.Matrix4(),tint=new T.Color();
export function meadow(w,material,X,Z,size,q,r){
  const count=[9,12,14][q],stride=size/count;
  const woods=w.areasGrid.get(X,Z).filter(o=>o[0]===6);
  const bounds=lawnEdges(w,X,Z,size),g=swatch(q);
  let field=null,live=0;
  for(let i=0;i<count;i++)for(let j=0;j<count;j++){
    const x=X+(i+.5+(r()-.5)*.667)*stride,z=Z+(j+.5+(r()-.5)*.667)*stride;
    const room=bounds.space(x,z);
    if(room<.098||!w.onLawn(x,z))continue;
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
