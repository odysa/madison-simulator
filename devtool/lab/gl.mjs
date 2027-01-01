import {patch} from './instrument.mjs';

// Tap the actual display path. Bypass history so previous views cannot bleed into diagnostics.
export function instrumentGL(file,source){
  const {before,after,edit,result}=patch(file,source);
  if(file==='runtime.js'){
    // Both backends share Runtime.size. Preserve the viewport projection as
    // the canvas is stretched to its CSS box. Pin only the render target.
    after('    const w=innerWidth||1,h=innerHeight||1,auto=this.settings.quality===\'auto\';',`
    const fixedSize=globalThis.__lightLab.targetSize();
    if(fixedSize){
      const [width,height]=fixedSize;
      if(this.canvas.width!==width||this.canvas.height!==height)this.renderer.setSize(width,height,false);
      this.camera.aspect=w/h;
      return
    }`);
    before('    this.renderer=new T.WebGLRenderer({canvas,context:ctx','    installGL(ctx);');
    before("\n    perf?.beginPass('overlay');",'    if(globalThis.__lightLab.mode===0){');
    after("\n    perf?.endPass('overlay');",'    }');
    return "import {installGL} from '../devtool/lab/webgl.js';\n"+result();
  }
  if(file==='ray-light.js'){
    before('vec3 applyRays(vec3 c,vec2 coord,float z,float mask){','float lmConfidence=0.;');
    before('  float sensitivity=mix(.893,.293,smoothstep(.256,.857,luma(c)));','  lmConfidence=clamp(sum-.011,0.,1.);');
    return result()
  }
  if(file!=='optics.js')return;
  before('uniform sampler2D lightField;',`
uniform int lmScreen;
uniform float lmGain,lmBloom;`);
  before('  float y=luma(c);','  if(lmScreen==35)return c*lmGain;');
  before('  s=shoulder(s);','  if(lmScreen==36)return s*lmGain;');
  after('  s=shoulder(s);','  if(lmScreen==37)return s;');
  after('  vec4 center=texture2D(colorBuffer,v);',`
  if(lmScreen!=0&&lmScreen!=17&&(lmScreen<30||lmScreen>48)){gl_FragColor=vec4(center.rgb*lmGain,1.);return;}
  if(lmScreen==30){gl_FragColor=vec4(center.rgb*lmGain,1.);return;}`);
  after('  vec3 color=lowpass(center.rgb,taps);','  if(lmScreen==31){gl_FragColor=vec4(color*lmGain,1.);return;}');
  after('  vec4 field=texture2D(lightField,v);',`
  if(lmScreen==32){gl_FragColor=vec4(field.rgb*lmGain,1.);return;}
  if(lmScreen==43){gl_FragColor=vec4(vec3(z/100.),1.);return;}
  if(lmScreen==47){gl_FragColor=vec4(vec3(field.a),1.);return;}`);
  after('  glow*=.111111;',`
  if(lmScreen==17){gl_FragColor=vec4(vec3(1.-ao),1.);return;}
  if(lmScreen==33){gl_FragColor=vec4(glow*lmGain,1.);return;}`);
  before('  ${applyLocal}','  vec3 lmBeforeLocal=color;');
  before('  color=applyRays(color,v,z,center.a);',`
  if(lmScreen==48){gl_FragColor=vec4(max(color-lmBeforeLocal,vec3(0.))*lmGain,1.);return;}
  vec3 lmBeforeRay=color;`);
  after('  color=applyRays(color,v,z,center.a);',`
  if(lmScreen==39){gl_FragColor=vec4(color*lmGain,1.);return;}
  if(lmScreen==44){gl_FragColor=vec4(vec3(lmConfidence),1.);return;}
  if(lmScreen==45){gl_FragColor=vec4(.5+(color-lmBeforeRay)*lmGain,1.);return;}`);
  after('  color+=glow*vec3(.18,.158,.132)*(1.-color*.61);','  if(lmScreen==34){gl_FragColor=vec4(color*lmGain,1.);return;}');
  edit('  color+=glow*vec3(.18,.158,.132)', '  color+=glow*lmBloom*vec3(.18,.158,.132)');
  before('  color=tone(color);',`
  if(lmScreen==40||lmScreen==42){gl_FragColor=vec4(color*lmGain,1.);return;}
  if(lmScreen==41){gl_FragColor=vec4(0.,0.,0.,1.);return;}`);
  after('  color=tone(color);','  if(lmScreen>=35&&lmScreen<=38){gl_FragColor=vec4(color,1.);return;}');
  before('  color=resolve(color,rawDepth,center.rgb,taps);','  if(lmScreen==46){gl_FragColor=vec4(color,1.);return;}');
  after('    this.u={','      lmScreen:{value:0},lmGain:{value:1},lmBloom:{value:1},');
  after('    this.targets(r.domElement.width,r.domElement.height,q,still);',`
    const lab=globalThis.__lightLab;
    u.lmScreen.value=lab.mode;
    u.lmBloom.value=lab.game?.settings?.bloom===false?0:1;
    u.lmGain.value=lab.raw||lab.mode===11?1:Math.sqrt(lab.gain);
    if(lab.mode){this.temporal.reset();u.historyMix.value=0;}`);
  edit('    r.render(scene,cam);\n    perf?.endPass(\'main\');',
    '    lab.drawing=true;try{r.render(scene,cam)}finally{lab.drawing=false}\n    perf?.endPass(\'main\');');
  edit('    r.setRenderTarget(this.temporal.buffers?.[0]||null);','    r.setRenderTarget(lab.mode?null:this.temporal.buffers?.[0]||null);');
  before('    this.temporal.start(cam,this.image.width,this.image.height,still);','    if(!lab.mode)');
  edit('    if(this.temporal.buffers){','    if(!lab.mode&&this.temporal.buffers){');
  return result()
}
