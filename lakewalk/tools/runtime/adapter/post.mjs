// Branch at the original intermediate values, while leaving the scene shader
// in beauty mode. Linear intermediates get only the monitor transfer function.
export function postGPU(edit){
  edit('u=e.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),d=new Float32Array(4);function f(t,n=t)',
       'u=e.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),d=new Float32Array(8);let labBright;function f(t,n=t)');
  edit('b=a?f(n,_):v,x=n),d[0]=1/l,d[1]=1/C,d[2]=i,d[3]=a?.067:0,',
       'b=a?f(n,_):v,labBright=a?f(n,g):null,x=n),d[0]=1/l,d[1]=1/C,d[2]=i,d[3]=a?.067:0,d[4]=globalThis.__lightLab.stage,d[5]=globalThis.__lightLab.gain,');
  edit('p(t,c,b,r,w)},destroy(){S(),u.destroy()', 'p(t,c,d[4]===32&&a?labBright:b,r,w)},destroy(){labBright=null;S(),u.destroy()');
  edit('@group(0) @binding(3) var<uniform> config:vec4f; // reciprocal dimensions, meter, bloom',`
struct LabPost{params:vec4f, debug:vec4f}
@group(0) @binding(3) var<uniform> labPost:LabPost;
fn labShow(v:vec3f)->vec4f{
  return vec4f(srgb(max(vec3f(0.),v)*labPost.debug.y),1.);
}`);
  edit('  let pixel=config.xy;', '  let pixel=labPost.params.xy;');
  edit('fn resolve(uv:vec2f)->vec3f{','fn resolve(uv:vec2f)->vec3f{\n  let config=labPost.params;');
  edit('  let uv=p.xy*config.xy;',`  let config=labPost.params;
  let stage=i32(labPost.debug.x);
  let uv=p.xy*config.xy;
  if(stage==30){return labShow(textureLoad(source,vec2i(p.xy),0).rgb);}
  if(stage==32||stage==33){
    if(config.w<=0.){return vec4f(0.,0.,0.,1.);}
    return labShow(textureSampleLevel(glow,linearClamp,uv,0.).rgb);
  }`);
  edit('  if(config.w>0.){color+=config.w*textureSampleLevel(glow,linearClamp,uv,0.).rgb;}',`  if(stage==31){return labShow(color);}
  if(config.w>0.){color+=config.w*textureSampleLevel(glow,linearClamp,uv,0.).rgb;}
  if(stage==34){return labShow(color);}`);
  edit('  color*=config.z;', '  color*=config.z;\n  if(stage==35){return labShow(color);}');
  edit('  var s=srgb(shoulder(color));',`  if(stage==36){return labShow(color);}
  var s=srgb(shoulder(color));
  if(stage==37){return vec4f(s,1.);}`);
  // 38 reaches the real end of the WGSL chain (including S-curve).
}

export function postGL(edit){
  edit('  vec3 color=sceneLinear(lowpass(v));',`  if(lmScreen==30){
    gl_FragColor=vec4(displayRGB(sceneLinear(texture2D(colorBuffer,v).rgb)*lmGain),1.);return;
  }
  vec3 color=sceneLinear(lowpass(v));
  if(lmScreen==31){gl_FragColor=vec4(displayRGB(color*lmGain),1.);return;}`);
  edit('  color+=correction+glow/total;',`  if(lmScreen==32){gl_FragColor=vec4(displayRGB(field.rgb*field.rgb*lmGain),1.);return;}
  if(lmScreen==33){gl_FragColor=vec4(displayRGB(glow/total*lmGain),1.);return;}
  if(lmScreen==39){gl_FragColor=vec4(displayRGB(max(vec3(0.),color+correction)*lmGain),1.);return;}
  if(lmScreen==43){gl_FragColor=vec4(vec3(clamp(z/100.,0.,1.)),1.);return;}
  if(lmScreen==44){gl_FragColor=vec4(vec3(confidence),1.);return;}
  if(lmScreen==45){gl_FragColor=vec4(vec3(.5)+traced*lmGain,1.);return;}
  if(lmScreen==47){gl_FragColor=vec4(vec3(field.a),1.);return;}
  if(lmScreen==48){gl_FragColor=vec4(displayRGB(lmCluster*lmGain),1.);return;}
  color+=correction+glow/total;
  if(lmScreen==34){gl_FragColor=vec4(displayRGB(max(color,vec3(0.))*lmGain),1.);return;}`);
  edit('  color=tone(color+.64*lensGlare());',`  if(lmScreen==40){gl_FragColor=vec4(displayRGB(max(vec3(0.),color)*lmGain),1.);return;}
  vec3 lmLens=.64*lensGlare();
  if(lmScreen==41){gl_FragColor=vec4(displayRGB(lmLens*lmGain),1.);return;}
  if(lmScreen==42){gl_FragColor=vec4(displayRGB(max(vec3(0.),color+lmLens)*lmGain),1.);return;}
  color=tone(color+lmLens);
  if(lmScreen>=35&&lmScreen<=38){gl_FragColor=vec4(color,1.);return;}`);
  edit('  c=max(c,vec3(0.))*exposure;',`  c=max(c,vec3(0.))*exposure;
  if(lmScreen==35)return displayRGB(c*lmGain);`);
  edit('  vec3 s=displayRGB(shoulder(c));',`  if(lmScreen==36)return displayRGB(c*lmGain);
  vec3 s=displayRGB(shoulder(c));
  if(lmScreen==37)return s;`);
  edit('  color=resolve(color,v);',`  if(lmScreen==46){gl_FragColor=vec4(color,1.);return;}
  color=resolve(color,v);`);
}
