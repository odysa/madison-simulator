import {glslPBR} from './pbr.mjs';

// A few scene materials are assembled after the factory returns. Intercept the
// resolved fragment strings on this canvas only. Never alter WebGL prototypes.
export function installGL(gl){
  const locations=new WeakMap();
  const shaderSource=gl.shaderSource.bind(gl),use=gl.useProgram.bind(gl);
  gl.shaderSource=(shader,text)=>{
    if(text.includes('gl_FragColor')&&gl.getShaderParameter(shader,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER){
      text=instrument(text);
    }
    shaderSource(shader,text);
  };
  gl.useProgram=program=>{
    use(program);
    if(!program)return;
    if(!locations.has(program))locations.set(program,gl.getUniformLocation(program,'lmView'));
    const location=locations.get(program);
    if(location){
      const lab=globalThis.__lightLab;
      gl.uniform1i(location,lab.drawing&&lab.component!==17?lab.component:0);
    }
  };
}

const helpers=`
uniform highp int lmView;
highp vec3 lmSignal=vec3(0.);
highp vec3 lmReference=vec3(0.);
highp float lmPlanar=0.;
${glslPBR}
void lmMaterial(vec3 base,vec3 n,float rough,float ao,float vis,vec3 probe,vec3 solar,float nl){
  if(lmView==1)lmSignal=solar*max(0.,nl);
  if(lmView==2)lmSignal=vec3(1.-vis);
  if(lmView==5)lmSignal=vec3(ao);
  if(lmView==11)lmSignal=base;
  if(lmView==12)lmSignal=n*.5+.5;
  if(lmView==13)lmSignal=vec3(rough);
  if(lmView==14)lmSignal=probe;
  if(lmView==16)lmSignal=solar;
  if(lmView==24)lmSignal=lmRange(base,false);
  if(lmView==25)lmSignal=vec3(lmY(base));
  if(lmView==26)lmSignal=vec3(greaterThan(base,vec3(1.00001)));
  if(lmView==60&&dot(lmReference,lmReference)>.01)lmSignal=vec3(min(1.,4.*length(n-lmReference)));
}
float lmTPM(vec3 p,vec2 texel){
  float jacobian=abs(determinant(mat2(dFdx(texel),dFdy(texel))));
  float area=length(cross(dFdx(p),dFdy(p)));
  return area>1e-16?sqrt(jacobian/max(1e-16,area)):0.;
}
vec3 lmDensity(float tpm,float dist,vec2 closeBudget){
  if(tpm<=0.)return vec3(.25);
  vec2 budget=mix(closeBudget,vec2(64.,128.),smoothstep(4.,25.,dist));
  budget=mix(budget,vec2(32.,64.),smoothstep(50.,65.,dist));
  float bias=log2(tpm/clamp(tpm,budget.x,budget.y));
  vec3 ink=bias>0.?vec3(1.,.18,.10):vec3(.10,.36,.99);
  return mix(vec3(.14,.84,.33),ink,clamp(abs(bias),0.,1.));
}
`;
export function instrument(text){
  if(!text.includes('uniform vec3 sun;')||!text.includes('float lowSun()')||text.includes('#define RAY_DEPTH'))return text;
  const main=/void\s+main\s*\(\s*(?:void)?\s*\)/;
  if(!main.test(text)||!text.includes('gl_FragColor='))return text;
  const before=(anchor,code)=>{text=text.replace(anchor,match=>code+'\n'+match)};
  const after=(anchor,code)=>{text=text.replace(anchor,()=>anchor+'\n'+code)};
  before('uniform vec3 sun;',helpers);
  after('float fade=max(distFade,boxFade);',`
  if(lmView==53)lmSignal=mix(vec3(1.,.21,.15),vec3(.22,.9,.43),fade);`);
  after('vec3 result=c*climateTone();',`
  if(lmView==7){vec3 v=climate.y*c*(lampLight(p)+headlights);lmSignal=v*v;}
  if(lmView==10){vec3 v=climate.y*nightGlow;lmSignal=v*v;}`);
  before('return mix(climateLit(c,pos),atmosphere(sky,ray/max(.001,length(ray))),sat(1.-exp(-d*(haze+keyLight.w))));',`
  if(lmView==15){vec3 v=climateLit(c,pos);lmSignal=v*v;}
  if(lmView>=27&&lmView<=29){
    vec3 v=atmosphere(sky,ray/max(.001,length(ray)));
    float weight=sat(1.-exp(-d*(haze+keyLight.w)));
    lmSignal=lmView==28?vec3(weight):v*v*(lmView==29?weight*weight:1.);
  }`);
  for(const [expr,probe] of [['fill','vec3(1.)'],['fill*sqrt(indirectLight(p,n))','indirectLight(p,n)']]){
    before('return col*('+expr+'+direct);',`
  if(lmView!=0){
    vec3 light=mix(vec3(.68,.59,.475),vec3(.795,.589,.354),lowSun())*directPower();
    vec3 transfer=${probe};
    vec3 indirectTerm=fill*sqrt(transfer);
    lmMaterial(col*col,n,1.,1.,sh,transfer,light*light,pow(max(0.,face),1.366));
    if(lmView==3)lmSignal=col*col*direct*direct;
    if(lmView==4)lmSignal=indirectTerm*indirectTerm;
    if(lmView==6)lmSignal=col*col*indirectTerm*indirectTerm;
    ${expr==='fill'?'':'if(lmView==54)lmSignal=vec3(dampness(n));if(lmView==55)lmSignal=vec3(snowOn(n,p));'}
  }`);
  }
  before('return sqrt(max(vec3(0.),diffuse+highlight+env));',`
  if(lmView!=0){
    lmMaterial(albedo,n,r,cavity,shade,diffuseProbe,sunLux*directPower(),nl);
    if(lmView==3)lmSignal=albedo*sunLux*nl*shade*(.9+.10*cavity);
    if(lmView==4)lmSignal=skyIrradiance*diffuseProbe+groundLight;
    if(lmView==6)lmSignal=albedo*ambient;
    if(lmView==8)lmSignal=highlight;
    if(lmView==9)lmSignal=env;
    if(lmView==54)lmSignal=vec3(damp);
    if(lmView==55)lmSignal=vec3(snowOn(n,p));
  }`);
  before('return sqrt(max(vec3(0.),diffuse+transmitted+direct+sheen));',`
  if(lmView!=0){
    lmMaterial(albedo,n,rough,open*open,sh,probe,source*directPower(),incidence);
    if(lmView==3)lmSignal=albedo*source*(edge+front*.806)*entry+transmitted;
    if(lmView==4)lmSignal=sky*probe;
    if(lmView==6)lmSignal=albedo*ambient;
    if(lmView==8)lmSignal=direct;
    if(lmView==9)lmSignal=sheen;
  }`);
  before('vec3 bumped=texturedNormal(vP,N,uvDetail,micro.xy,gain*amount);',`
  if(lmView>=64){
    bool colorMap=lmView==64;
    bool fine=detailId>1.&&nearby*(colorMap?.778:.842)>.5;
    vec2 texels=fine?smoothUV:uvDetail;
    vec2 size=colorMap?(fine?vec2(textureSize(closeTex,0).xy):vec2(textureSize(palette,0).xy)):vec2(textureSize(reliefMap,0).xy);
    lmSignal=lmDensity(lmTPM(vP,texels*size),d,vec2(384.,512.));
  }`);
  before('vec3 result=daylight(base,normal,vP,sh,rough,occ,shine)*ao;','lmReference=N;');
  before('vec3 grit=tex(37.,p*vec2(1.104,1.251)).rgb;',`
  if(lmView==64){
    vec2 scale=brick?vec2(.217,.357):vec2(1.104,1.251);
    lmSignal=lmDensity(lmTPM(vP,p*scale*vec2(textureSize(palette,0).xy)),distance(VIEW_EYE,vP),vec2(384.,512.));
  }`);
  after('vec3 color=base*mix(sqrt(irradiance),vec3(1.),glass*.52);',`
  if(lmView!=0){
    vec3 solar=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late);
    lmMaterial(base*base,n,1.,.94,sh,indirectLight(vP,n),solar*directPower(),nl);
    if(lmView==3)lmSignal=base*base*direct*(bounce+.987*sh);
    if(lmView==4)lmSignal=ambient;
    if(lmView==6)lmSignal=base*base*ambient*.94;
    if(lmView==18)lmSignal=base*base*glass;
    if(lmView==55)lmSignal=vec3(snowOn(n,vP));
    if(lmView==62)lmSignal=vec3(glass);
  }`);
  after('nightGlow=litRoom(seed)*.55;',`
    if(lmView==18&&id!=-15.)lmSignal=pane*pane;
    if(lmView==62&&id!=-15.)lmSignal=vec3(1.);`);
  after('vec3 bumped=texturedNormal(p,n,uv,data.xy,strength*amount);',`
  lmReference=n;
  if(lmView>=64){
    vec2 pixels=lmView==64?vec2(textureSize(palette,0).xy):vec2(textureSize(reliefMap,0).xy);
    lmSignal=lmDensity(lmTPM(p,uv*pixels),d,vec2(128.,256.));
  }`);
  before('vec3 dx=dFdx(pos),dy=dFdy(pos);','lmReference=n;');
  after('base*=tile.rgb;','if(lmView==64)lmSignal=lmDensity(lmTPM(vP,vUv*vec2(textureSize(palette,0).xy)),distance(VIEW_EYE,vP),vec2(128.,256.));');
  for(const expr of ['step(-6.,id)*step(id,-4.)','step(-5.5,id)*step(id,-4.5)']){
    after('float metal='+expr+';','if(lmView==20)lmSignal=vec3(metal);');
  }
  after('if(id!=-15.)field=glassColor(n,V,shape,seed,detail,height,blind);',
    'if(lmView==62&&id!=-15.)lmSignal=vec3(1.-paint.a);if(lmView==18)lmSignal=field*field*shade*shade*(1.-paint.a);');
  after('color=paneBlend(field,litAt(frame,n,frameExposure(vP,n,bar,.88),vP),bar*.973);',`
    if(lmView==62&&id!=-15.)lmSignal=vec3(1.-bar*.973);
    if(lmView==18&&id!=-15.)lmSignal=field*field*(1.-bar*.973);`);
  // The terrace paint adds radiance in display space after daylight().
  // Accumulate the traced/local bake once, then return to linear storage.
  after('vec3 radiance=sky*(.037+.211*fres)*(.72+sh*.28)*lf;',`
    if(lmView==9){
      vec3 extra=mix(sky*(.025+.149*fres)*(.72+sh*.28)*lf,radiance,local);
      vec3 term=sqrt(max(lmSignal,vec3(0.)))+extra;
      lmSignal=term*term;
    }`);
  after('result+=vec3(1.,.939,.841)*sh*(.224*pow(gloss,112.)+.036*pow(gloss,13.));',`
    if(lmView==8){
      vec3 highlight=sqrt(max(lmSignal,vec3(0.)))+vec3(1.,.939,.841)*sh*(.224*pow(gloss,112.)+.036*pow(gloss,13.));
      lmSignal=highlight*highlight;
    }`);
  after('gl_FragColor=vec4(openSky(normalize(ray)),1.);',`
  if(lmView==49)lmSignal=gl_FragColor.rgb*gl_FragColor.rgb;
  if(lmView==50){vec3 v=clearSky(normalize(ray));lmSignal=v*v*(1.-climate.y);}
  if(lmView==52)lmSignal=vec3(mix(smoothstep(0.,.85,climate.x),climate.x*.94,climate.y));`);
  // The ice branch returns before the open-water variables are in scope.
  after('env=mix(env,texture2D(reflection,uv).rgb,usable*hasMirror*(1.-.84*snowMask));',
    'lmPlanar=usable*hasMirror*(1.-.84*snowMask);');
  after('pow(sunAlign,22.)*(.12+.08*(1.-snowMask)));','    vec3 lmIceSpec=color-mix(litSurf,env,fres);');
  before(/gl_FragColor=vec4\(color,\.111\);(?=\s*return;)/,`
    vec3 refl=env*fres;
    vec3 body=litSurf*(1.-fres);
    vec3 tint=atmosphere(distanceTint,-view);
    if(lmView==2)lmSignal=vec3(1.-wet);
    if(lmView==8)lmSignal=lmIceSpec*lmIceSpec;
    if(lmView==9||lmView==56)lmSignal=refl*refl;
    if(lmView==11)lmSignal=surf*surf;
    if(lmView==12)lmSignal=nIce*.5+.5;
    if(lmView==27)lmSignal=tint*tint;
    if(lmView==28)lmSignal=vec3(air);
    if(lmView==29)lmSignal=tint*tint*air*air;
    if(lmView==55)lmSignal=vec3(snowMask);
    if(lmView==57)lmSignal=body*body;
    if(lmView==58)lmSignal=vec3(fres);
    if(lmView==63)lmSignal=vec3(lmPlanar);`);
  after('env=mix(env,texture2D(reflection,uv).rgb,usable*hasMirror);','lmPlanar=usable*hasMirror;');
  before(/gl_FragColor=vec4\(color,\.111\);(?=\s*\})/,`
  float weight=mix(1.,.74+.26*wet/max(.02,directPower()),smoothstep(.02,.3,directPower()));
  vec3 refl=env*fres*weight;
  vec3 body=basin*(1.-fres)*weight;
  vec3 specularTerm=direct*rayTint*(core*mix(4.3,1.47,shoreLate)+veil*mix(.245,.137,shoreLate));
  vec3 whitecaps=direct*foam*(.249+.51*glitter)*crest*(.158+sparkle);
  vec3 tint=atmosphere(distanceTint,-view);
  if(lmView==2)lmSignal=vec3(1.-wet);
  if(lmView==8)lmSignal=specularTerm*specularTerm;
  if(lmView==9||lmView==56)lmSignal=refl*refl;
  if(lmView==12)lmSignal=n*.5+.5;
  if(lmView==27)lmSignal=tint*tint;
  if(lmView==28)lmSignal=vec3(air);
  if(lmView==29)lmSignal=tint*tint*air*air;
  if(lmView==57)lmSignal=body*body;
  if(lmView==58)lmSignal=vec3(fres);
  if(lmView==59)lmSignal=whitecaps*whitecaps;
  if(lmView==63)lmSignal=vec3(lmPlanar);`);
  return text.replace(main,'void lmOriginal()')+`
void main(){
  lmOriginal();
  if(lmView!=0){
    bool raw=lmView==2||lmView==5||lmView==12||lmView==13||lmView==20||lmView==24||lmView==25||lmView==26||lmView==28||
      lmView==51||lmView==52||lmView==53||lmView==54||lmView==55||lmView==58||lmView>=60;
    gl_FragColor.rgb=raw?lmSignal:sqrt(max(vec3(0.),lmSignal));
  }
}
`;
}
