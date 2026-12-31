// Instanced planting. The visible flowers and the shadow proxy share a
// rosette layout. Switching between them never changes the mapped bed,
// shadow footprint or positions of the surrounding chairs.
import * as T from 'three';
import {common,relief,material,cutoutMaterial} from './light.js';
import {writeBlocker} from './penumbra.js';
import {Batch,shade} from './mesh.js';
import {chrysanthemum,switchgrass} from './terrace-botany-plants.js';
import {rayFlorets} from './terrace-botany-florets.js';

const plantVertex=`
attribute vec3 tint;
attribute float tile;
uniform float time;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
void main(){
  vec3 p=position,n=normal;
  float bend=0.;
  vColor=tint;
  #ifdef USE_INSTANCING
    mat3 m=mat3(instanceMatrix);
    vec3 scale2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    n=m*(normal/max(scale2,vec3(.0001)));
    #ifdef USE_INSTANCING_COLOR
      if(abs(tile+2.)<.1||tile==6.||(tile>71.5&&tile<73.5))vColor*=instanceColor;
      bend=.014;
    #else
      // Only the individual, foreground blades use a plain instance.
      // Retract the fine tips into the permanent tussock at the cutoff.
      float d=distance(cameraPosition.xz,instanceMatrix[3].xz);
      p*=1.-smoothstep(5.96,8.83,d);
      bend=.036;
    #endif
    // Displace every joined point as a function of its height above
    // its own root. This keeps the flower and stalk connected.
    bend*=max(0.,p.y)*m[1].y;
    p=(instanceMatrix*vec4(p,1.)).xyz;
  #else
    if(tile==2.)bend=.011*uv.y*uv.y;
  #endif
  if(bend>.0){
    float phase=p.x*.77+time*1.51+p.z*.51;
    float sway=sin(phase)+.62*cos(p.z*1.41+time*1.89);
    p.xz+=vec2(.894,.447)*sway*bend;
  }
  vec4 world=modelMatrix*vec4(p,1.);
  vP=world.xyz;vN=mat3(modelMatrix)*n;
  vTile=tile;vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

// Keep flower centres and pigments through the three nearest meshes.
// The fraction after the integer layer selects one of four ray patterns.
const atlas=`
uniform sampler2DArray florets;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
vec4 foliage(float tile,vec2 st){
  if(tile==72.||tile==73.){
    vec4 rays=texture(florets,vec3(st,(vTile-tile)*16.));
    if(tile==73.)rays*=1.-smoothstep(.384,.501,length(st-.5));
    return rays;
  }
  return tex(tile,st);
}`;
const gardenFragment=common+relief+atlas+`
void main(){
  float id=floor(vTile+.5);
  vec3 n=normalize(vN);
  vec3 v=normalize(cameraPosition-vP);
  float d=length(cameraPosition-vP);
  float fine=1.-smoothstep(2.8,7.6,d);
  float opacity=1.;
  vec3 albedo=vColor;
  float vein=0.,gloss=0.,transmission=.045;
  if(id>=40.){
    vec4 stamp=foliage(id,vUv);
    opacity=maskEdge(stamp.a,id==72.?.346:.351);
    if(opacity<.014)discard;
    vec3 natural=stamp.rgb/max(.147,stamp.a);
    if(id==72.||id==73.){
      float center=smoothstep(.467,.93,natural.g);
      float ivory=smoothstep(.563,.849,vColor.b);
      vec3 petal=mix(vColor,vec3(1.,.679,.239),center*(.36+.59*ivory));
      petal*=1.-natural.g*vec3(.034,.252,.357)*(1.-.836*ivory);
      albedo=petal*(.128+natural.r*.94);
      vein=natural.b*.001135;
      gloss=.116;transmission=.087;
    }else if(id>=48.&&id<=60.){
      albedo=natural*vColor;
      vein=natural.g*.0012;gloss=.048;transmission=.027;
    }else{
      float root=smoothstep(.016,.862,vUv.y);
      albedo*=natural*(.512+.633*root);
      gloss=.047;transmission=.092*root;
    }
  }else if(id==6.){
    // Distant crowns are only a few pixels wide, including the gaps.
    vec4 bloom=tex(73.,vUv);
    albedo=vec3(.137,.191,.069)*(1.-bloom.a)+albedo*bloom.rgb*.824;
  }else if(id==5.){
    // Project dark foliage on three axes. A polar UV map would stretch
    // all the leaves into rays directly beneath the topmost flowers.
    vec3 weights=n*n;
    weights*=weights;
    weights/=dot(weights,vec3(1.));
    vec3 p=vP*1.533;
    vec4 green=tex(41.,p.yz)*weights.x+tex(41.,p.xz)*weights.y+tex(41.,p.xy)*weights.z;
    albedo*=green.rgb+vec3(.231,.314,.126)*(1.-green.a);
    albedo*=1.17;
    vein=green.g*.0014;
    gloss=.038;
  }else if(id==4.||id==1.){
    // The blue-green brassica leaves have a white midrib and pale,
    // oblique veins. The short leaflets on the mums are a darker green.
    float s=abs(vUv.x-.5);
    float f=sat(vUv.y);
    float lines=abs(fract((f-.623*s+s*s*.41)*6.42)-.5);
    float rib=1.-smoothstep(.005,.052,s);
    float branches=1.-smoothstep(.016,.104,lines);
    float detail=id==4.?1.:.41;
    float bones=(.298*rib+.136*branches*(1.-s))*fine*detail;
    albedo=mix(albedo,vec3(.94,.926,.762),bones);
    float surface=tex(41.,vP.xz*vec2(3.83,4.17)+vP.y*.974).g;
    albedo*=.844+.44*surface;
    float tooth=.032*sin(f*62.+sin(f*17.))+.057*(lines-.5);
    opacity=maskEdge(.494+tooth-s,.021);
    if(opacity<.012)discard;
    vein=bones*.00063+surface*.00047;gloss=.075;transmission=.094;
  }else if(id==2.||id==3.){
    float fiber=1.-smoothstep(.045,.167,abs(vUv.x-.5));
    albedo*=1.+.179*fiber*fine;
    if(id==3.)albedo*=1.11;
    gloss=.057;transmission=.221;
  }
  // Frost leaves the beds standing but brown.
  albedo=mix(albedo,vec3(.52,.41,.29)*(.35+.75*dot(albedo,vec3(.33,.52,.15))),.88*foliageYear.x);
  // A little of the sky and sun comes through the paper-thin petals.
  // Use fragment derivatives only at arm's reach, where a single bloom
  // can cover more than a thousand pixels.
  if(fine>.001&&vein>0.){
    vec3 relief=surfaceNormal(vP,n,vein,fine);
    n=normalize(n+clamp(relief-n,vec3(-.451),vec3(.451)));
  }
  float sh=visibility(vP,n);
  vec3 color=litAt(albedo,n,sh,vP);
  if(id==72.||id==73.)color+=.067*albedo*(1.-sh);
  float wrap=sat(dot(-n,sun));
  vec3 light=mix(vec3(1.,.949,.769),vec3(1.,.769,.519),lowSun());
  color+=albedo*(.064+transmission*(.246+sh*wrap)*light);
  if(fine>0.&&gloss>0.){
    vec3 h=normalize(sun+v);
    float spec=pow(sat(dot(n,h)),26.);
    color+=light*spec*gloss*sh*fine;
  }
  gl_FragColor=vec4(fogged(color,vP),opacity);
}`;
const gardenDepth=common+writeBlocker+atlas+`
void main(){
  float tile=floor(vTile+.5);
  if(tile>=40.&&foliage(tile,vUv).a<.409)discard;
  gl_FragColor=blockerDepth(0.);
}`;

// The game also runs on engines without Float16Array. In modern engines
// only the metre-space position needs 32-bit components. Fractional floret
// IDs in sixteenths and integer layer indices remain exactly representable.
export function packGardenGeometry(g){
  if(typeof Float16Array!=='undefined'){
    for(const name of ['normal','tint','uv','tile']){
      const a=g.attributes[name];
      g.setAttribute(name,new T.Float16BufferAttribute(a.array,a.itemSize))
    }
  }
  return g
}

function placement(list,x,y,z,width,height,depth,angle,tint=null){
  const pose=new T.Matrix4().makeRotationY(angle);
  pose.scale(new T.Vector3(width,height,depth)).setPosition(x,y,z);
  const color=tint?new T.Color(...tint):null;
  list.push({x,z,pose,color,lod:-1})
}
function populate(mesh,list,lod){
  let k=0;
  for(const row of list){
    if(lod!=null&&row.lod!==lod)continue;
    mesh.setMatrixAt(k,row.pose);
    if(row.color)mesh.setColorAt(k,row.color);
    k++
  }
  mesh.visible=k!==0;
  mesh.count=k;
  if(k===0)return;
  mesh.instanceMatrix.needsUpdate=true;
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  mesh.computeBoundingSphere()
}

export class Planting{
  constructor(){
    this.boughs=new Batch();
    this.mums=[];
    this.grasses=[];
  }
  flower(x,y,z,radius,height,angle,tone,r){
    const m=shade(tone,.977+.099*r());
    placement(this.mums,x,y,z,radius,height,radius*(.871+.102*r()),angle,m)
  }
  grass(x,y,z,width,height,angle){
    placement(this.grasses,x,y,z,width,height,width,angle)
  }
  *grow(group,light){
    const {mums,grasses,boughs}=this;
    const uniforms={...light.u,florets:{value:rayFlorets()}};
    const paint=cutoutMaterial(uniforms,plantVertex,gardenFragment);
    const depth=material(uniforms,plantVertex,gardenDepth);
    const base=boughs.mesh(paint);
    packGardenGeometry(base.geometry);
    this.boughs=null;
    base.name='Terrace foliage and ground cover';base.userData.depth=depth;
    group.add(base);
    const instances=(name,g,n)=>{
      const mesh=new T.InstancedMesh(g,paint,n);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.name=name;
      group.add(mesh);
      return mesh
    };
    const crowns=[];
    for(let lod=0;lod<4;lod++){
      yield;
      crowns.push(instances('Garden mums '+lod,packGardenGeometry(chrysanthemum(lod)),mums.length))
    }
    const blades=instances('Switchgrass blades',packGardenGeometry(switchgrass()),grasses.length);
    // A solar texel is wider than a petal. Reuse the compact crown for
    // this entire pass so a change in visible detail needs no shadow update.
    const shadow=instances('Terrace mum shadows',crowns[3].geometry,mums.length);
    shadow.layers.set(1);
    shadow.userData.depth=depth;
    populate(shadow,mums);
    let lastX=Infinity,lastZ=Infinity,mode=-1;
    const update=(x,z)=>{
      const quality=light.software?0:(light.u.highQuality?.value??1);
      if(Math.abs(x-lastX)+Math.abs(z-lastZ)<.088&&mode===quality)return;
      lastX=x;lastZ=z;mode=quality;
      const near=quality===0?2.73:quality===1?3.17:3.66;
      const middle=quality===0?7.86:quality===1?9.97:11.86;
      const distant=quality===0?18:quality===1?23:26;
      let changed=false;
      for(const row of mums){
        const d=(row.x-x)**2+(row.z-z)**2;
        const lod=d<(near+(row.lod===0?.265:0))**2?0:
          d<(middle+(row.lod===1?.492:0))**2?1:
          d<(distant+(row.lod===2?.852:0))**2?2:3;
        if(lod!==row.lod){row.lod=lod;changed=true}
      }
      if(changed)for(let lod=0;lod<crowns.length;lod++)populate(crowns[lod],mums,lod);
      changed=false;
      for(const row of grasses){
        const lod=(row.x-x)**2+(row.z-z)**2<9.03**2?0:1;
        if(lod!==row.lod){row.lod=lod;changed=true}
      }
      if(changed)populate(blades,grasses,0)
    };
    update(41.15,30.75);
    return update
  }
}
