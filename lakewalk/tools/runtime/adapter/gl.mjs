import {postGL} from './post.mjs';
import {glslPBR} from './pbr.mjs';
// Development-only adapter for V18's Three WebGL path. Insert probes into
// the fully assembled fragment sources so they see the active material's
// exact light terms. Never touch vertex displacement, depth nor discard.
export function instrumentFragment(s){
  if(!s.includes('gl_FragColor')||!s.includes('void main(')||s.includes('lampFieldLow'))return s;
  const head=`
uniform highp int lmView;
${glslPBR}
highp vec3 lmSignal=vec3(0.);
void lmBase(highp vec3 solar,highp vec3 n,highp float nl,highp float vis,highp vec3 base,highp float rough,highp float ao,highp vec3 probe){
  if(lmView==1)lmSignal=solar*max(0.,nl);
  // The atlas may retain the previous daytime shadow when the sun sets.
  if(lmView==2&&any(greaterThan(solar,vec3(0.))))lmSignal=vec3(1.-vis);
  if(lmView==5)lmSignal=vec3(ao);
  if(lmView==11)lmSignal=base;
  if(lmView==24)lmSignal=lmRange(base,false);
  if(lmView==25)lmSignal=vec3(lmY(base));
  if(lmView==26)lmSignal=vec3(greaterThan(base,vec3(1.00001)));
  if(lmView==12)lmSignal=n*.5+.5;
  if(lmView==13)lmSignal=vec3(rough);
  if(lmView==14)lmSignal=probe;
  if(lmView==16)lmSignal=solar;
}
`;
  // #version and #extension must remain the first directives.
  const prefix=s.indexOf('precision ');
  if(prefix<0)return s;
  s=s.slice(0,prefix)+head+s.slice(prefix);
  const before=(needle,probe)=>{s=s.replace(needle,probe+'\n  '+needle)};
  // V18 contact overlays are transparent dark ink, not a change in
  // irradiance, albedo or normals. Keep them in beauty and remove them
  // from the component draw, independent of the blending enum.
  for(const tint of ['.062,.024,.014','.039,.042,.059','.052,.046,.039',
                     '.029,.027,.033','.034,.027,.019','.032,.031,.04'])
    before('gl_FragColor=vec4('+tint+',','if(lmView>0)discard;');
  before('return displayRGB(diffuse+highlight+env*localTransfer);',`
  lmBase(solar,n,nl,shade,albedo,r,cavity,diffuseProbe);
  if(lmView==3)lmSignal=albedo*solar*nl*shade*roughDiffuse(nv,nl,vh,r,fresnel);
  if(lmView==4)lmSignal=skyIrradiance*diffuseProbe;
  if(lmView==6)lmSignal=albedo*ambient*localTransfer;
  if(lmView==8)lmSignal=highlight;
  if(lmView==9)lmSignal=env*localTransfer;`);
  before('return displayRGB(sceneLinear(col)*(fill*probe+direct));',`
  lmBase(solarIrradiance(),n,face,sh,sceneLinear(col),0.,1.,probe);
  if(lmView==3)lmSignal=sceneLinear(col)*direct;
  if(lmView==4)lmSignal=fill*probe;
  if(lmView==6)lmSignal=sceneLinear(col)*fill*probe;`);
  before('vec3 day=ambient*cavity+solarIrradiance()*sh*hardwareBeam',`
  if(lmView!=0){
    vec3 lmProbe=indirectLight(p,n);
    lmBase(solarIrradiance(),n,dot(n,sun),sh,tint,rough,cavity,lmProbe);
    if(lmView==20)lmSignal=vec3(metal);
    if(lmView==24)lmSignal=lmRange(tint,metal>.1);
    if(lmView==3||lmView==8){
      vec3 specOnly=hardwareBeam(n,v,sun,vec3(0.),f0,rough);
      lmSignal=solarIrradiance()*sh*(lmView==3?
        hardwareBeam(n,v,sun,diffuse,f0,rough)-specOnly:specOnly);
    }
    if(lmView==4)lmSignal=fill*lmProbe;
    if(lmView==6)lmSignal=diffuse*fill*lmProbe*cavity;
    if(lmView==9)lmSignal=reflectance*sceneLinear(env)*(1.-.34*rough)*cavity;
  }`);
  before('vec3 day=airTint(displayRGB(energy));',s.includes('vec3 bronzeSurface(')?`
  if(lmView!=0){
    vec3 lmProbe=indirectLight(vP,n);
    lmBase(solarIrradiance(),n,dot(n,sun),sh,albedo,rough,1.,lmProbe);
    if(lmView==20)lmSignal=vec3(exposed);
    if(lmView==24)lmSignal=lmRange(albedo,exposed>.1);
    if(lmView==3||lmView==8){
      vec3 specOnly=bronzeLobe(n,v,sun,a,f0,vec3(0.));
      lmSignal=solarIrradiance()*sh*(lmView==3?
        bronzeLobe(n,v,sun,a,f0,diffuse)-specOnly:specOnly);
    }
    if(lmView==4)lmSignal=skyFill(n.y)*lmProbe;
    if(lmView==6)lmSignal=diffuse*skyFill(n.y)*lmProbe;
    if(lmView==9)lmSignal=fv*ambient*lmProbe;
  }`:'');
  before('return displayRGB(diffuse+transmitted+direct+sheen);',`
  lmBase(source,n,front,sh,albedo,rough,open*open,probe);
  if(lmView==3)lmSignal=albedo*source*(edge+front*.806)*entry+transmitted;
  if(lmView==4)lmSignal=sky*probe;
  if(lmView==6)lmSignal=albedo*ambient;
  if(lmView==8)lmSignal=direct;
  if(lmView==9)lmSignal=sheen;`);
  before('vec3 radiance=sceneLinear(albedo)*light;',s.includes('bool floret=')?`
  lmBase(solarIrradiance(),n,front,sh,sceneLinear(albedo),.72,1.,probe);
  if(lmView==3)lmSignal=sceneLinear(albedo)*key*(.962*front+vec3(.61,.49,.24)*back*through);
  if(lmView==4)lmSignal=fill*probe;
  if(lmView==6)lmSignal=sceneLinear(albedo)*fill*probe;`:'');
  before('radiance+=key*(spec*gloss*fine*front);',
    'if(lmView==8)lmSignal=key*(spec*gloss*fine*front);');
  before('color=displayRGB(sceneLinear(color)+sceneLinear(base)*solar*vec3(.30,.28,.14)*through',`
  if(lmView!=0){
    vec3 lmProbe=indirectLight(vP,n);
    lmBase(solar,n,nl,sh,sceneLinear(base),.86,1.,lmProbe);
    if(lmView==3)lmSignal=sceneLinear(base)*solar*(nl*sh*mix(.99,inner,life)+vec3(.30,.28,.14)*through*(1.-.5*nl));
    if(lmView==4)lmSignal=sky*lmProbe;
    if(lmView==6)lmSignal=sceneLinear(base)*ambient*mix(.99,inner,life);
  }`);
  // Marine fabric replaces the preceding litAt() output. Capture the
  // sail's final seam and ink albedo, and its bilateral illumination.
  before('color=displayRGB(sceneLinear(fabric)*sailLight+.06*solarIrradiance()*rim*sunlit);',`
      if(lmView!=0){
        vec3 clothPigment=sceneLinear(fabric);
        vec3 sailProbe=indirectLight(vP,n);
        lmBase(solarIrradiance(),n,diffuse,sunlit,clothPigment,0.,1.,sailProbe);
        if(lmView==3)lmSignal=.43*clothPigment*solarIrradiance()*diffuse*sunlit;
        if(lmView==4)lmSignal=sailSky*sailProbe;
        if(lmView==6)lmSignal=clothPigment*sailSky*sailProbe;
        if(lmView==8)lmSignal=.06*solarIrradiance()*rim*sunlit;
      }`);
  before('result=displayRGB(max(base*.69,base+delta));',
    'if(lmView==9)lmSignal+=max(base*.69,base+delta)-base;');
  before('vec3 litFar=lampSurface(color,base,n,world,.79,.08);',`
  if(lmView!=0){
    vec3 lmProbe=indirectLight(world,n);
    lmBase(key,n,nl,sunlit,sceneLinear(base),.79,.962*cavity,lmProbe);
    if(lmView==3)lmSignal=sceneLinear(base)*direct;
    if(lmView==4)lmSignal=skyFill(n.y)*lmProbe;
    if(lmView==6)lmSignal=sceneLinear(base)*.962*cavity*fill;
  }`);
  before('color+=skinAlbedo*beam*shift;', 'if(lmView==3)lmSignal+=skinAlbedo*beam*shift;');
  before('litNear=displayRGB(sceneLinear(litNear)+skinAlbedo*skinLampShift', 'if(lmView==7)lmSignal+=skinAlbedo*skinLampShift(n,view,thin);');
  before('vec3 litColor=lampSurface(color,base,n,vP,mix(.79,.31,sat(gloss/90.)),spec);',`
  if(lmView!=0){
    vec3 lmProbe=indirectLight(vP,n);
    lmBase(solarIrradiance(),n,nl,sh,sceneLinear(base),mix(.79,.31,sat(gloss/90.)),sat(ao),lmProbe);
    if(lmView==3)lmSignal=solarIrradiance()*sh*(albedo*nl+.29*soft*fres);
    if(lmView==4)lmSignal=skyFill(n.y)*lmProbe;
    if(lmView==6)lmSignal=albedo*fill*sat(ao);
    if(lmView==8)lmSignal=solarIrradiance()*sh*(.67*glint+strandLobe);
    if(lmView==9)lmSignal=(ambient-albedo*fill)*sat(ao);
  }`);
  for(const [base,local] of [
    ['base','sceneLinear(c)*(lampBounce(p)+twilight*lampIrradiance*lightSum)'],
    ['ambient','twilight*lampIrradiance*energy+bounce'],
    ['ambient','light+pigmentLinear*lampBounce(p)'],
    ['day','twilight*lampIrradiance*lamps+sceneLinear(base)*lampBounce(vP)'],
    ['c','twilight*lampIrradiance*energy+diffuse*lampBounce(p)*cavity'],
    ['lit','lampIrradiance*sceneLinear(base)*energy*(255./(216.*16.))']
  ])before('return displayRGB(sceneLinear('+base+')+'+local+');','if(lmView==7)lmSignal+='+local+';');
  before('return distanceFog(displayRGB(exterior+lamp*farFade),p);',
    'if(lmView==10)lmSignal=lamp*farFade;');
  for(const pane of ['pane,vP,roomGlow','pane,vP,lamp'])
    before('gl_FragColor=vec4(windowWithFog('+pane+'),1.);','if(lmView==24)lmSignal=vec3(.55,.35,.75);');
  before('gl_FragColor=vec4(windowWithFog(pane,vP,roomGlow),1.);',
    'if(lmView==18)lmSignal=sceneLinear(windowWithFog(pane,vP,roomGlow));');
  before('gl_FragColor=vec4(windowWithFog(pane,vP,lamp),1.);',
    'if(lmView==18)lmSignal=sceneLinear(windowWithFog(pane,vP,lamp));');
  before('gl_FragColor=vec4(windowWithFog(color,vP,lamp),1.);',`
  if(lmView!=0){
    vec3 lmProbe=indirectLight(vP,n);
    lmBase(solarIrradiance(),n,nl,sh,sceneLinear(base),0.,1.,lmProbe);
    if(lmView==3)lmSignal=sceneLinear(base)*direct*(bounce+.987*sh)*(1.-glass*.52);
    if(lmView==4)lmSignal=ambient;
    if(lmView==6)lmSignal=sceneLinear(base)*ambient*.94*(1.-glass*.52);
    if(lmView==24&&glass>.01)lmSignal=vec3(.55,.35,.75);
    if(lmView==18)lmSignal=glass*sceneLinear(windowWithFog(color,vP,lamp));
  }`);
  before('gl_FragColor=vec4(distanceFog(displayRGB(glass+twilight*sceneLinear(tungsten)),vP),1.);',
    'if(lmView==10)lmSignal=twilight*sceneLinear(tungsten);');
  before('vec3 ray=pos-cameraPosition;',s.includes('vec3 distanceFog(vec3 c,vec3 pos){')?'if(lmView==15)lmSignal=sceneLinear(c);':'');
  return s.replaceAll('void main(', 'void lmOriginal(')+`
void main(){
  lmOriginal();
  if(lmView<0)discard;
  if(lmView>0){
    highp vec3 x=max(lmSignal,vec3(0.));
    bool raw=lmView==2||lmView==5||lmView==12||lmView==13||lmView==20||lmView==24||lmView==25||lmView==26;
    gl_FragColor.rgb=raw?x:mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,greaterThan(x,vec3(.0031308)));
  }
}
`;
}

// Keep all state inside this development bundle. Every camera draw resets
// the probe selector before a reflection, depth or temporal pass can run.
export function patchGL(source){
  const swap=(needle,repl)=>{
    const bits=source.split(needle);
    if(bits.length!==2)throw Error('V18 GL anchor mismatch: '+needle.slice(0,56));
    source=bits.join(repl)
  };
  swap('e.shaderSource(r,n),e.compileShader(r)','e.shaderSource(r,t===e.FRAGMENT_SHADER?__campusFragment(n):n),e.compileShader(r)');
  swap('ke.useProgram(w.program)&&(k=O=E=!0),',
    'ke.useProgram(w.program)&&(k=O=E=!0),A.setValue(N,"lmView",__campusView&&r.blending===4?-1:__campusView),');
  swap('this.u={...this.clusters.uniforms,','this.u={...this.clusters.uniforms,lmScreen:{value:0},lmGain:{value:1},lmSecond:{value:null},');
  swap('this.image?.dispose(),this.low?.dispose()', 'this.image?.dispose(),this.lmImage?.dispose(),this.lmImage=null,this.low?.dispose()');
  // No projection jitter, history writes or present-pass sharpening in
  // diagnostics. The next beauty frame starts with a clean history.
  swap('this.temporal.start(t,this.image.width,this.image.height,i),',`
    o.lmScreen.value=globalThis.__lightLab.mode|0,o.lmGain.value=o.lmScreen.value===11?1:globalThis.__lightLab.gain,
    o.lmScreen.value?this.temporal.reset():this.temporal.start(t,this.image.width,this.image.height,i),`);
  swap('a.setRenderTarget(this.temporal.buffers?.[0]||null),a.render(this.pass,this.flat),this.temporal.buffers&&',`
    a.setRenderTarget(o.lmScreen.value?null:this.temporal.buffers?.[0]||null),
    a.render(this.pass,this.flat),!o.lmScreen.value&&this.temporal.buffers&&`);
  swap('let u=this.gpu?.active&&i<0&&this.temporal.buffers','let u=!o.lmScreen.value&&this.gpu?.active&&i<0&&this.temporal.buffers');
  swap('this.gpu?.hide(),this.districtView.draw(a,e,t,this.game?.stream)',`
    this.gpu?.hide(),(()=>{
      const id=o.lmScreen.value;
      const split=id===7||id===15;
      try{
        __campusView=split||id===17||id>=30?0:id;
        this.districtView.draw(a,e,t,this.game?.stream);
        // The deferred window estimate needs the original fully shaded
        // albedo proxy, even when displaying just the lamp contribution.
        if(split){
          this.lmImage??=new Nc(this.image.width,this.image.height,{
            samples:this.image.samples,type:this.image.texture.type,minFilter:xo,magFilter:xo
          });
          a.setRenderTarget(this.lmImage);
          __campusView=id;
          this.districtView.draw(a,e,t,this.game?.stream);
          a.setRenderTarget(this.image);
        }
        o.lmSecond.value=split?this.lmImage.texture:this.image.texture;
      }finally{__campusView=0}
    })()`);
  swap('uniform sampler2D lightField,lampFieldLow;',`
uniform sampler2D lightField,lampFieldLow,lmSecond;
uniform int lmScreen;
uniform float lmGain;`);
  swap('  if(clusterCount>0){\n    // Keep material edges',`
  vec3 lmCluster=vec3(0.);
  if(clusterCount>0){
    // Keep material edges`);
  const spill=source.match(/color\+=surface\*vec3\([^;]+\)\*\(4\.\*intensity\*intensity\);/);
  if(!spill)throw Error('Missing V18 window spill');
  swap(spill[0],spill[0].replace('color+=','lmCluster=')+'color+=lmCluster;');
  swap('  color+=correction+glow/total;',`
  if(lmScreen!=0&&lmScreen<30){
    vec3 diagnostic=texture2D(lmSecond,v).rgb;
    if(lmScreen==17)diagnostic=vec3(1.-ao);
    else if(lmScreen!=2&&lmScreen!=5&&lmScreen!=12&&lmScreen!=13&&lmScreen!=20&&lmScreen!=24&&lmScreen!=25&&lmScreen!=26){
      vec3 extra=lmScreen==7||lmScreen==15?lmCluster:vec3(0.);
      diagnostic=displayRGB((sceneLinear(diagnostic)+extra)*lmGain);
    }
    gl_FragColor=vec4(diagnostic,1.);
    return;
  }
  color+=correction+glow/total;`);
  postGL(swap);
  return 'let __campusView=0;const glslPBR='+JSON.stringify(glslPBR)+';const __campusFragment='+instrumentFragment.toString()+';\n'+source
}
