import * as T from 'three';
import {file} from './game-assets.js';

// Only the ground-floor panes of a particular tenant receive a plate.
// Centre of the glazing in metres, finished floor, service depth. Local U
// follows the face normal so it stays continuous across the door jamb.
export const counters=[
  [102744378,'kitchen',348.1,455,2.89,4.34,1.7,5.5],
  [102744378,'tavern',348,466.24,2.81,4.68,1.7,5.9],
  [102737839,'tavern',350,568,1.47,4.57,20,22],
  [886357869,'tavern',326.15,244.54,4.21,4.31,10,2],
  [425416196,'galley',797.56,209.91,7.33,3.79,1.72,1.54],
  [245018515,'galley',363.27,245.2,4.41,4.02,4.12,1.4]
];
// Library glazing keeps its plain GLASS id for collision and the
// ray pass. Select the eight panes by position in the near shader.
const library=[37749300,'library',-104.405,39.47];
// The Gilman corner is over two loading radii from both bars and
// the nearest galley. Give each side of the shared party wall its
// own image using the two existing sampler slots.
export const displays=[
  [102291497,'cream',568.03,229.92,7.54,1.64,6.74,.28],
  [102291497,'cookies',579.72,229.97,7.53,1.34,3.94,.28],
  [102376949,'outfitter',261.80,243.62,3.59,1.97,13.14,.32]
];
const nearby=[...counters,library,...displays];
const byId=new Map();
for(const [i,item] of counters.entries()){
  const [id]=item;
  if(!byId.has(id))byId.set(id,[]);
  byId.get(id).push({item,tag:(i+1)/16})
}
// Negative fractions keep the service-counter indices stable.
for(const [i,item] of displays.entries()){
  const [id]=item;
  if(!byId.has(id))byId.set(id,[]);
  byId.get(id).push({item,tag:-(i+1)/16})
}

// Like the masonry profiles the variant occupies a fraction of the
// existing float. Rounded material IDs still identify glass in every pass.
// Apply the same tag to all four corners, even on the edge of a shop.
export function markWindows(m,id,start){
  const set=byId.get(id);
  if(!set||m.buildingLod)return;
  if(m.deferWindows)return m.deferWindows((batch,end)=>tagCounters(batch,end,set,start));
  tagCounters(m,m.tile.length,set,start)
}
function tagCounters(m,end,set,start){
  const {pos,tile,ns}=m;
  for(let i=start;i<=end-4;i++){
    const part=tile[i];
    if(part!==-1&&part!==-14)continue;
    const a=i*3;
    if(tile[i+1]!==part||tile[i+2]!==part||tile[i+3]!==part||
      Math.abs(ns[a+1])>.04||Math.abs(pos[a+4]-pos[a+1])>.003||
      Math.abs(pos[a+7]-pos[a+10])>.003||pos[a+7]-pos[a+1]<.21)continue;
    const x=(pos[a]+pos[a+6])/2,y=(pos[a+1]+pos[a+7])/2,z=(pos[a+2]+pos[a+8])/2;
    for(const {item:[,,cx,cz,floor,,rx,rz],tag} of set){
      if(Math.abs(cx-x)>rx||Math.abs(cz-z)>rz||y<floor+.274||y>floor+2.75)continue;
      tile.fill(part+tag,i,i+4);
      break
    }
    i+=3
  }
}

// Keep one slot for bars or cookies and the other for the nearest
// other display. Two blocks overlap while prefetching. The outfitter
// and the galley are 100 m apart, so fade them out before the midpoint.
// WebGL 2 guarantees just 16 fragment texture units for the entire facade.
export const plates={kitchen:1,galley:2,library:3,cream:4,outfitter:5};
export const frontages=[[49.87,49.51,4.26],[355,245,4.56],[562,230,7.78],[199,245,3.46],[619.5,250,7.45]];
const radius=86;
export function counterMaps(light){
  if(light.counterMaps)return light.counterMaps;
  const maps={};
  for(const name of ['tavern','cookies','frontages',...Object.keys(plates)]){
    const t=new T.Texture();
    t.name='Street window · '+name;
    t.wrapS=T.MirroredRepeatWrapping;
    t.anisotropy=2;
    maps[name+'Map']={value:t};
    maps[name+'Ready']={value:0}
  }
  maps.sideMap={value:maps.tavernMap.value};
  maps.bayMap={value:maps.kitchenMap.value};
  maps.bayPlate={value:0};
  maps.bakery={value:0};
  return light.counterMaps=maps
}
function loadWindow(maps,name){
  const t=maps[name+'Map'].value;
  if(t.userData.loading)return t.userData.loading;
  const ready=maps[name+'Ready'];
  t.userData.loading=(async()=>{
    try{
      const img=new Image();
      img.decoding='async';
      img.src=await file('art/windows/'+name+'.webp');
      await img.decode();
      t.image=img;t.needsUpdate=true;
      ready.value=1
    }catch{
      // Keep the procedural interior if an optional render is missing.
      ready.value=-1
    }
  })();
  return t.userData.loading
}
export function visitWindows(light,x,z){
  if(typeof Image==='undefined')return;
  const maps=counterMaps(light);
  // The compact V22 frontage atlas is only used by the native outdoor
  // material. GL has no spare texture slot and uses procedural rooms.
  if(light.renderer?.isNativeGPU&&maps.frontagesReady.value===0&&
    frontages.some(([cx,cz])=>(cx-x)**2+(cz-z)**2<115**2))loadWindow(maps,'frontages');
  maps.sideMap.value=maps.tavernMap.value;
  maps.bakery.value=maps.bayPlate.value=0;
  let best=Infinity;
  for(const [,name,cx,cz] of nearby){
    const d=(cx-x)**2+(cz-z)**2;
    if(d>radius**2)continue;
    // Bind at visit time, never on decode. A late image from an earlier
    // visit updates its own texture without replacing the current plate.
    if(name==='cookies'){
      maps.sideMap.value=maps.cookiesMap.value;
      maps.bakery.value=1
    }else if(name!=='tavern'&&d<best){
      best=d;
      maps.bayMap.value=maps[name+'Map'].value;
      maps.bayPlate.value=plates[name]
    }
    if(maps[name+'Ready'].value===0)loadWindow(maps,name)
  }
}
const shopOrigin=([,,x,z,y])=>'vec3('+[x,y,z].map(a=>a.toFixed(3)).join(',')+')';
const lookup=counters.map(([,name,x,z,y,d],i)=>
  '  '+(i?'else ':'')+'if(k<'+(i+1.5)+') {center=vec3('+[x,y,z].map(a=>a.toFixed(3)).join(',')+');depth='+d.toFixed(3)+';bar='+(name==='tavern')+';galley='+(name==='galley')+';}'
).join('\n');

export const counterShader=`
uniform sampler2D sideMap,bayMap;
uniform float cookiesReady,creamReady,outfitterReady,bakery;
uniform float bayPlate;
uniform float tavernReady,kitchenReady,galleyReady,libraryReady;
// View through the two door banks using an unoccupied render of the
// actual vestibule. Intersect a finite box before projecting back onto
// the reference camera. That keeps the floor beneath the panes and
// the side walls fixed when the viewer walks past the door.
vec3 vestibuleGlass(vec3 room,vec3 n,vec3 V){
  vec3 offset=vP-vec3(-104.405,9.47,39.47);
  if(bayPlate!=${plates.library}.||libraryReady<.5||abs(offset.z)>.14||abs(offset.x)>4.778||
    offset.y<.055||offset.y>3.279||n.z<.986)return room;
  vec2 axis=vec2(n.z,-n.x);
  vec2 pos=vec2(dot(offset.xz,axis),offset.y-1.65);
  vec2 slope=-vec2(dot(V.xz,axis),V.y)/max(.128,abs(dot(V,n)));
  vec2 limits=(vec2(4.75,1.611)-sign(slope)*(pos+vec2(0.,.039)))/max(vec2(.0001),abs(slope));
  float depth=clamp(min(limits.x,limits.y),.243,3.58);
  vec2 hit=pos+slope*depth;
  vec2 uv=.5+hit/(max(2.13,depth)*vec2(4.013,1.605));
  vec3 wall=texture2D(bayMap,clamp(uv,.002,.998)).rgb;
  wall=mix(wall,wall*wall,.22)*(.78+.22*smoothstep(.0,.28,1.-uv.y));
  float blend=1.-smoothstep(29.,49.,distance(cameraPosition,vP));
  return mix(room,wall*.74,blend);
}
// Project each level 8.5 m by 3.4 m elevation on a straight plane.
// Warping the depth by height bends the columns when seen obliquely.
vec3 displayWindow(vec3 ordinary,vec3 n,vec3 V,float k){
  bool shirts=k< -2.5,cookies=k< -1.5&&!shirts;
  if(shirts?(outfitterReady<.5||bayPlate!=${plates.outfitter}.):
    cookies?(cookiesReady<.5||bakery<.5):(creamReady<.5||bayPlate!=${plates.cream}.))return ordinary;
  vec3 center=shirts?${shopOrigin(displays[2])}:cookies?${shopOrigin(displays[1])}:${shopOrigin(displays[0])};
  vec2 axis=vec2(n.z,-n.x);
  vec2 pos=vec2(dot(vP.xz-center.xz,axis),vP.y-center.y);
  vec2 slope=-vec2(dot(V.xz,axis),V.y)/max(.153,abs(dot(V,n)));
  float depth=shirts?${displays[2][5]}:cookies?${displays[1][5]}:${displays[0][5]};
  vec2 hit=pos+slope*depth;
  // Three bays facing State. The brick piers hide the transitions
  // between sections. Offset the hangers behind each set of plinths.
  if(shirts){
    float bay=floor((pos.x+4.30)/8.60);
    hit.x=(hit.x-bay*8.60)*(.84+.09*bay)+bay*1.18;
    if(bay>.5)hit.x=-hit.x;
  }else hit.x*=cookies?.988:.782;
  vec2 st=hit/vec2(8.5,3.4)+vec2(.5,0.);
  vec3 picture=cookies?texture2D(sideMap,st).rgb:texture2D(bayMap,st).rgb;
  // Ground bright plates into realistic recessed storefront depth with top-lintel
  // overhang shadow and natural contrast compression.
  picture=mix(picture,picture*picture,shirts?.24:cookies?.18:.32);
  float lintel=smoothstep(.0,.26,1.-clamp(st.y,0.,1.));
  picture*=.76+.24*lintel;
  float ceiling=smoothstep(3.33,3.42,hit.y);
  float floorMix=1.-smoothstep(.0,.12,hit.y);
  picture=mix(picture,vec3(.22,.194,.175),ceiling);
  picture=mix(picture,vec3(.11,.098,.09),floorMix);
  float fade=(1.-smoothstep(24.,shirts?36.:48.,distance(cameraPosition,vP)))*smoothstep(.08,.32,abs(dot(n,V)));
  return mix(ordinary,picture*(shirts?.76:cookies?.78:.70),fade);
}
// Project the view through the window onto a back wall and a closer
// ledge. Cut the view off on the floor and ceiling before hitting that
// wall. The reflection and refraction pass uses the regular bent pane.
vec3 serviceBay(vec3 ordinary,vec3 n,vec3 V,float k){
  vec3 center=vec3(0.);float depth=4.;bool bar=false,galley=false;
${lookup}
  float strength=bar?tavernReady:galley?galleyReady:kitchenReady;
  if(strength<.5||(bar?bakery>.5:bayPlate!=(galley?${plates.galley}.:${plates.kitchen}.)))return ordinary;
  vec2 axis=vec2(n.z,-n.x);
  vec2 pos=vec2(dot(vP.xz-center.xz,axis),vP.y-center.y);
  vec2 slope=-vec2(dot(V.xz,axis),V.y)/max(.142,abs(dot(V,n)));
  vec2 hit=pos+slope*depth;
  vec2 st=hit/vec2(8.5,3.4)+vec2(.5,0.);
  vec3 wall=bar?texture2D(sideMap,st).rgb:texture2D(bayMap,st).rgb;
  wall=mix(wall,wall*wall,bar?.16:.28);
  wall*=.78+.22*smoothstep(.0,.26,1.-clamp(st.y,0.,1.));
  float ceiling=smoothstep(3.36,3.465,hit.y),floorMask=1.-smoothstep(-.05,.046,hit.y);
  vec3 paint=bar?vec3(.165,.102,.061):vec3(.245,.221,.192);
  float distanceToCeiling=(3.4-pos.y)/max(.002,slope.y);
  vec2 grid=vec2(pos.x+distanceToCeiling*slope.x,distanceToCeiling);
  vec2 lamp=abs(fract(grid/vec2(1.47,1.75))-.5);
  paint+=vec3(.86,.714,.468)*(1.-smoothstep(.042,.092,length(lamp)))*ceiling*.82;
  wall=mix(wall,paint,ceiling);
  wall=mix(wall,vec3(.095,.081,.076),floorMask);
  // The sill and die under the counter obscure part of the kitchen on
  // low sight lines. A longer glancing view catches the polished edge.
  float reach=bar?2.44:2.98;
  vec2 front=pos+slope*reach;
  float band=smoothstep(.008,.058,abs(front.y-1.03));
  float desk=1.-smoothstep(1.04,1.081,front.y);
  vec3 timber=mix(vec3(.145,.074,.044),vec3(.072,.047,.034),step(.94,fract(front.x*2.271)));
  wall=mix(wall,mix(vec3(.31,.198,.112),timber,band),desk);
  float fade=1.-smoothstep(22.,46.,distance(cameraPosition,vP));
  return mix(ordinary,wall*(bar?.76:.68),fade);
}
`;
