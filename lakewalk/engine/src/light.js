import {skipLetterDepth} from './shadow-proxy.js';
import {rippleMap} from './rain-ripples.js';
import {coverUniforms} from './rain-cover.js';
import {contactUniforms,contactShader} from './ground-contact.js';
import {exteriorPalette} from './outdoor-materials.js';
import {enableFade} from './lod-fade.js';
import {transfer} from './highlights.js';
import * as T from 'three';
import {drawCascades,shadowUniforms,cascadeShader,shadowLayout} from './cascades.js';
import {windUniforms} from './wind.js';
import {clothVertex,clothFragment} from './flag.js';
import {atmosphereShader,atmosphereUniforms} from './atmosphere.js';
import {physicallyBased} from './surface.js';
import {closeSurface} from './closeup.js';
import {loadLighting,radiance} from './irradiance.js';
import {DistantShadow} from './distant-shadow.js';
import {clamp,unpack} from './geo.js';
import {webp} from './game-assets.js';
import {closeSide} from './atlas-pixels.js';
import {loadSheets} from './texture-loader.js';

export async function getImage(path,compact=false){
  return webp((compact?'art/compact/':'art/')+path+'.webp')
}
function layers(bytes,width,depth){
  const t=new T.DataArrayTexture(bytes,width,width,depth);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=4;t.generateMipmaps=true;t.needsUpdate=true;
  return t
}
function surfaceLayers(side,{relief,close},highClose){
  const maps={reliefMap:layers(relief,side,24),closeTex:layers(close,closeSide(side,highClose),8)};
  // These immutable arrays are never sampled on the CPU. Drop the staging
  // reference only after WebGL consumes it. The plant generator still
  // reads the separate 76-layer palette. Context loss reloads all assets.
  for(const map of Object.values(maps))map.onUpdate=texture=>{
    texture.image.data=null;
    texture.onUpdate=null
  };
  return maps
}
export async function loadPalette(compact=false,afternoon=false,worker=null,colorsOnly=false,highClose=false){
  const side=compact?256:512;
  const [sheets,sky]=await Promise.all([
    loadSheets(compact,worker,colorsOnly?'colors':'all',highClose),getImage(afternoon?'afternoon':'daylight',compact)
  ]);
  const palette=layers(sheets.pixels,side,76);
  const skies=new T.Texture(sky);skies.wrapS=T.RepeatWrapping;skies.needsUpdate=true;
  palette.userData={compact,afternoon,skies,threaded:sheets.threaded};
  if(!colorsOnly)Object.assign(palette.userData,surfaceLayers(side,sheets,highClose));
  return palette
}
export async function loadDetails(compact,worker,highClose=false){
  return surfaceLayers(compact?256:512,await loadSheets(compact,worker,'details',highClose),highClose)
}

// Color is authored in display space. Ambient sky fill, direct sun, distance
// haze and the warm highlights are kept consistent across all world surfaces.
export const common=radiance+transfer+exteriorPalette+`
precision highp sampler2DArray;
precision highp sampler2DShadow;
uniform sampler2DArray palette;
uniform sampler2D skyDome;
uniform mat4 sunVP,outsideVP;
uniform sampler2DShadow outsideMap;
uniform float farPixel;
uniform sampler2DShadow shadows;
uniform vec3 sun;
uniform vec2 texel;
uniform float time;
uniform float shadeOn;
uniform float haze;
${atmosphereShader}
uniform float highQuality;
vec4 tex(float id,vec2 uv){return texture(palette,vec3(uv,id));}
float hash12(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float sat(float v){return clamp(v,0.,1.);}
float lowSun(){return 1.-smoothstep(.275637,.601815,sun.y);}
// The same moving sky as the lake, cached once for all outdoor surfaces.
// Mips approximate broader reflection lobes. No second solar disk.
uniform sampler2D reflectionSky;
vec3 filteredSky(vec3 ray,float lod){
  vec2 uv=vec2(.5+atan(ray.x,-ray.z)*.1591549431,asin(clamp(ray.y,0.,1.))*.63661977);
  return textureLod(reflectionSky,uv,lod).rgb;
}
vec3 skybox(vec3 ray){return filteredSky(ray,.32);}
vec3 distanceFog(vec3 c,vec3 pos){
  vec3 ray=pos-cameraPosition;
  float d=max(0.,length(ray)-7.);
  float sunSide=pow(max(0.,dot(normalize(ray),sun)),5.);
  vec3 sky=mix(vec3(.805,.867,.918),vec3(1.,.92,.77),sunSide*.72);
  sky=mix(sky,mix(vec3(.746,.779,.801),vec3(.988,.782,.579),.25+.75*sunSide),lowSun());
  return mix(c,airTint(sky),sat(1.-exp(-d*haze)));
}

vec3 fogged(vec3 c,vec3 pos){return distanceFog(afterDark(c,pos),pos);}
${cascadeShader}
float keyStrength(){
  return (smoothstep(.0,.15,celestialDir.y)+.14*smoothstep(.0,.23,-celestialDir.y))*(1.-.58*cloudCover)
    *(1.-.82*smoothstep(.23,1.,precipitation.x+precipitation.y));
}
vec3 lit(vec3 col,vec3 n,float sh){
  float face=dot(n,sun);
  vec3 fill=mix(vec3(.505,.554,.64),vec3(.481,.518,.578),lowSun())*(.91+.131*n.y+.061*face);
  vec3 direct=mix(vec3(.68,.59,.475),vec3(.795,.589,.354),lowSun())*pow(max(0.,face),.683)*sh*keyStrength();
  return col*(fill+direct);
}
vec3 litAt(vec3 col,vec3 n,float sh,vec3 p){
  float face=dot(n,sun);
  vec3 fill=mix(vec3(.505,.554,.64),vec3(.481,.518,.578),lowSun())*(.91+.131*n.y+.061*face);
  vec3 direct=mix(vec3(.68,.59,.475),vec3(.795,.589,.354),lowSun())*pow(max(0.,face),.683)*sh*keyStrength();
  return col*(fill*sqrt(indirectLight(p,n))+direct);
}
`;
export const relief=`// Surface gradient from the texture height signal in real-world units.
vec3 surfaceNormal(vec3 pos,vec3 n,float h,float strength){
  vec3 dx=dFdx(pos),dy=dFdy(pos);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float determinant=dot(a,dx);
  vec3 displacement=(dFdx(h)*a+dFdy(h)*b)*strength*sign(determinant);
  return normalize(n-displacement/max(abs(determinant),.000001));
}
`;
export const objVert=`
attribute vec3 tint;
attribute float tile;
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
uniform float time;
${clothVertex}
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vTile=tile;
  vec3 flagN=mat3(modelMatrix)*normal;
  if(tile==21.)flutterFlag(p.xyz,flagN);
  vUv=uv;vP=p.xyz;vN=flagN;
  vColor=tint;gl_Position=projectionMatrix*viewMatrix*p;
}`;
const objFrag=common+physicallyBased+closeSurface+relief+clothFragment+`
#ifdef ROOT_CONTACT
${contactShader}
#endif
varying vec3 vP,vN,vColor;
varying vec2 vUv;
varying float vTile;
void main(){
  float id=floor(vTile+.5);
  vec3 n=normalize(vN),base=vColor;
  if(id==21.){gl_FragColor=vec4(wovenFlag(vP,n,vUv),1.);return;}
  float glossy=0.;
  float roughLayer=-1.,strength=.864,gloss=.454,barkMix=0.;
  vec2 matUV=vUv;
  if(id>=100.){
    // Repeat a continuous masonry surface behind individually inset bays.
    float style=mod(id-100.,4.);
    float wall=floor((id-100.)/4.);
    vec2 m=vec2(dot(vP.xz,vec2(n.z,-n.x)),vP.y);
    vec2 uv=vUv;
    vec2 wallUV=m/(wall==7.?1.04:3.3);
    vec3 masonry=tex(wall,wallUV).rgb;
    roughLayer=wall;
    matUV=wallUV;
    if(wall==7.)masonry=mix(masonry,tex(39.,wallUV).rgb,.21);
    if(wall==7.)masonry=masonry*vec3(.906,.862,.841)+.023;
    if(wall==8.||wall==9.)masonry=mix(masonry,tex(46.,wallUV*1.36).rgb,wall==8.?.59:.78);
    masonry*=.917+.146*tex(31.,wallUV*.15).g;
    base*=masonry;
    vec4 win=tex(16.+style,uv);
    vec2 f=fract(uv);
    float r=hash12(floor(uv)+floor(n.xz*6.));
    vec3 view=normalize(cameraPosition-vP);
    vec3 ref=reflect(-view,n);
    vec2 rv=vec2(dot(ref.xz,vec2(n.z,-n.x)),ref.y);
    vec3 glass=win.rgb;
    float panes=(1.-smoothstep(.38,.64,glass.g))*smoothstep(.08,.18,glass.g);
    float tree=tex(31.,rv*.44+.05*uv).r;
    vec3 sky=mix(vec3(.221,.194,.124),skybox(ref)*.82,smoothstep(-.27,.33,rv.y+tree*.59-.434));
    float fres=1.-clamp(abs(dot(view,n)),0.,1.);
    glass=mix(glass*(.82+.31*r),sky,panes*(.18+.39*fres));
    if(r>.91 && f.y>.33 && f.y<.73)glass=mix(glass,vec3(.95,.76,.48),panes*.26);
    glossy=win.a*panes;strength*=1.-win.a;
    base=mix(base,glass,win.a);
    base*=.9+.1*smoothstep(0.,.21,uv.y);
  }else if(id>0.){
    vec4 tile=tex(id,vUv);
    if(id<=15.){
      roughLayer=id;
      if(id==7.){
        matUV=vUv*1.31;
        tile.rgb=mix(tex(7.,matUV).rgb,tex(39.,matUV).rgb,.237);
      }
      if(id==8.||id==9.||id==15.)strength=.624;
      if(id==11.){
        float variant=vTile>11.15?1.:0.;
        vec3 second=tex(11.,mat2(2.88,.11,-.13,2.44)*vUv).rgb;
        tile.rgb=matchScan(tile.rgb,vec3(.408,.333,.255),mapleBark,1.,.72);
        tile.rgb*=.828+second*.515;
        barkMix=vTile>11.05?1.-smoothstep(12.,highQuality>1.5?50.:27.,length(cameraPosition-vP)):0.;
        strength=mix(1.31,.977,barkMix);
        gloss=mix(.246,.278,barkMix);
        if(barkMix>0.){
          vec4 bark=closeSample(variant,matUV,vP,n,variant<.5?.017:.014);
          vec3 mean=mix(vec3(.463,.412,.341),vec3(.471,.424,.373),variant);
          vec3 closeBark=matchScan(bark.rgb,mean,mapleBark,.83,.69);
          tile.rgb=mix(tile.rgb,closeBark*(.87+.214*bark.a),barkMix);
          roughLayer=16.+variant;
        }
      }
      if(id==12.){strength=.78;gloss=.862;}
    }
    if(id==7.)tile.rgb*=vec3(.935,.828,.798);
    if(id==3.)tile.rgb=mix(tile.rgb,tex(45.,vUv*1.62).rgb,.39);
    if(id==8.||id==9.)tile.rgb=mix(tile.rgb,tex(46.,vUv*1.1).rgb,id==8.?.547:.66);
    if(id==12.)tile.rgb=mix(tile.rgb,tex(44.,vUv).rgb*vec3(1.073,.987,.89),.79);
    if(id==15.)tile.rgb=mix(tile.rgb,tex(46.,vUv*.89).rgb,.71);
    if(id==10.)tile.rgb*=.68+tex(37.,vUv*1.12).rgb*.463;
    if(tile.a<.4)discard;
    if(id==27.||id==30.||id>=48.)tile.rgb/=max(.4,tile.a);
    if(id==27.)tile.rgb*=1.15;
    if(id>=48.)tile.rgb*=.946;
    base*=tile.rgb;
    if(id==11.)base*=.809+.265*smoothstep(.02,.42,vUv.y);
  }
  #ifdef ROOT_CONTACT
  if(id==11.||id==0.||id==12.)
    base=rooted(base,vP,id==11.?.41:.145,id==11.?.34:.22);
  #endif
  float shadow=visibility(vP,n);
  vec3 result=litAt(base,n,shadow,vP);
  float rough=.82;
  vec3 materialNormal=n;
  if(roughLayer>=0.&&roughLayer<24.){
    vec4 data=properties(roughLayer,matUV);
    if(barkMix>0.&&barkMix<1.)data=mix(properties(11.,vUv),data,barkMix);
    rough=id==11.?clamp(.79+.36*(data.b-.82),.67,.92):data.b;
    float amount=1.-smoothstep(13.,84.,distance(cameraPosition,vP));
    materialNormal=texturedNormal(vP,n,matUV,data.xy,strength*amount);
    result=daylight(base,materialNormal,vP,shadow,rough,.4+.6*data.a,gloss);
  }
  else if(id>=48.&&id<=60.){
    vec3 vein=surfaceNormal(vP,n,dot(base,vec3(.3,.56,.14)),.00185);
    materialNormal=vein;rough=.631;gloss=.216;
    result=daylight(base,vein,vP,shadow,rough,.925,gloss);
  }
  result=mix(result,base,.52*glossy);
  gl_FragColor=vec4(distanceFog(lampSurface(result,base,materialNormal,vP,rough,gloss),vP),1.);
}`;

export function material(uniforms,vertexShader,fragmentShader,more={}){
  return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide,...more})
}
// In the multisampled main pass, convert texture transparency into
// geometric coverage at the edges of leaves. Mirrors, shadows and the
// performance profile keep their original alpha cutoffs.
export function cutoutMaterial(u,v,f){
  const coverage={value:0};
  const shader=`
  uniform float coverageOn;
  float maskEdge(float opacity,float cut){
    if(coverageOn<.5)return step(cut,opacity);
    float w=clamp(fwidth(opacity)*.461,.055,.32);
    return smoothstep(max(.018,cut-w),cut+w,opacity);
  }
  `;
  const m=material({...u,coverageOn:coverage},v,shader+f,{alphaToCoverage:true});
  m.onBeforeRender=renderer=>{
    const enabled=renderer.getRenderTarget()?.samples>1?1:0;
    if(enabled!==coverage.value){
      coverage.value=enabled;m.uniformsNeedUpdate=true
    }
  };
  return m
}
export class Light {
  constructor(renderer,palette,quality,world=null,bounce=null,options=palette.userData){
    this.renderer=renderer;this.compact=!!options.compact;
    this.world=world;this.states=[];
    this.afternoon=!!options.afternoon;
    this.sun=new T.Vector3();this.orient(this.afternoon);
    this.shadowCamera=new T.OrthographicCamera(-36,36,36,-36,1,270);
    this.shadowCamera.layers.set(1);
    const {field,rect}=loadLighting(world,bounce);
    this.u={
      rippleMap:{value:rippleMap()},...coverUniforms(),...contactUniforms(),...shadowUniforms(),...atmosphereUniforms(),...windUniforms(),
      rayReflection:{value:null},rayViewport:{value:new T.Vector4(0,0,0,0)},
      rayAtlas:{value:null},rayMoving:{value:new T.Vector2()},rayHeader:{value:new T.Vector4(0,0,0,0)},
      skyField:field,probeRect:rect,microContrast:{value:1},
      palette:{value:palette},closeTex:{value:options.closeTex},reliefMap:{value:options.reliefMap},reflectionSky:{value:options.skies},skyDome:{value:options.skies},sun:{value:this.sun},time:{value:0},sunVP:{value:new T.Matrix4()},
      shadows:{value:null},texel:{value:new T.Vector2()},shadeOn:{value:1},haze:{value:.00114},highQuality:{value:1}
    };
    this.distant=new DistantShadow(world,this.u);
    this.solid=material(this.u,objVert,objFrag,{defines:{ROOT_CONTACT:1}});
    enableFade(this.solid);
    this.depth=material({},`
      attribute float tile;
      void main(){
        ${skipLetterDepth}
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,`void main(){gl_FragColor=vec4(0.);}`,{colorWrite:false});
    this.depth.defaultAttributeValues.tile=[0];
    this.setQuality(quality);
  }
  // Materials share these wrappers, so geometry can be built while the
  // texture worker is still packing the image arrays.
  install(palette){
    this.u.palette.value=palette;
    this.u.reflectionSky.value=this.u.skyDome.value=palette.userData.skies;
    this.surfaces(palette.userData)
  }
  surfaces({reliefMap,closeTex}){
    if(!reliefMap||!closeTex)return;
    if(this.software){reliefMap.anisotropy=1;closeTex.anisotropy=2}
    this.u.reliefMap.value=reliefMap;
    this.u.closeTex.value=closeTex;
    Object.assign(this.u.palette.value.userData,{reliefMap,closeTex})
  }
  orient(afternoon){
    if(afternoon)this.sun.set(-.86397629,.27563736,.42138939);
    else this.sun.set(.654203,.601815,.458079);
    this.sun.normalize()
  }
  // Swap all three resources together. Geometry, route, actor positions
  // and uniform wrappers stay live while a different environment loads.
  async setAfternoon(afternoon){
    const request=this.pending=(this.pending||0)+1;
    if(afternoon===this.afternoon)return;
    const u=this.u,crowns=this.crowns.uniforms.crowns;
    const prior=[u.skyDome.value,u.skyField.value,crowns.value];
    this.states[+this.afternoon]=prior;
    const slot=+afternoon;
    if(!this.states[slot]){
      const [env,illumination,atlas]=await Promise.all([
        getImage(afternoon?'afternoon':'daylight',this.compact),
        unpack(afternoon?'afternoon':'light'),
        getImage(afternoon?'treeline-late':'treeline',this.compact)
      ]);
      const sky=new T.Texture(env);sky.wrapS=T.RepeatWrapping;
      const trees=new T.Texture(atlas);trees.anisotropy=2;trees.premultiplyAlpha=true;
      this.states[slot]=[sky,loadLighting(this.world,illumination).field.value,trees]
    }
    if(this.pending!==request)return;
    this.afternoon=afternoon;this.orient(afternoon);
    [u.skyDome.value,u.skyField.value,crowns.value]=this.states[slot];
    for(const texture of this.states[slot])texture.needsUpdate=true;
    // Keep decoded images for a return visit but release the inactive
    // GPU copies. The opposite sun also invalidates both shadow maps.
    for(const t of prior)t?.dispose();
    this.last=null
  }
  setQuality(q){
    const {width,height,tiles}=shadowLayout(q,this.renderer.capabilities?.maxTextureSize);
    tiles.forEach((tile,i)=>this.u.cascadeTile.value[i].set(...tile));
    this.target?.dispose();
    const d=new T.DepthTexture(width,height,T.UnsignedIntType);
    d.magFilter=d.minFilter=T.LinearFilter;d.compareFunction=T.LessEqualCompare;
    this.target=new T.WebGLRenderTarget(width,height,{depthTexture:d,format:T.RedFormat,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter});
    this.u.shadows.value=d;this.u.texel.value.set(1/width,1/height);
    this.u.highQuality.value=q;this.u.haze.value=q===0?.000887:.000578;
    this.last=null
  }
  updateShadow(scene,pos,force=false){
    drawCascades(this,scene,pos,force)
  }
}
