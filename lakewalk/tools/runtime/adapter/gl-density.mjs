// V21, diagnostic bundle only. Count source texels, not the filtered mip or
// extra taps. The UV mapping and dimensions belong to the bound GL sampler.
export const glslDensity=`
highp vec3 lmDensityRGB=vec3(.25);
bool lmDensityView(){return lmView>=64&&lmView<=66;}
highp vec3 lmDensityColor(highp float rate,highp float metres,highp int kind){
  highp vec2 target=kind==2?vec2(512.,768.):kind==1?vec2(384.,512.):vec2(128.,256.);
  target=mix(target,vec2(64.,128.),smoothstep(4.,25.,metres));
  target=mix(target,vec2(32.,64.),smoothstep(50.,65.,metres));
  highp float stops=clamp(log2(max(rate,.0001)/clamp(rate,target.x,target.y)),-1.,1.);
  return mix(vec3(.14,.84,.33),stops<0.?vec3(.10,.36,.99):vec3(1.,.18,.1),abs(stops));
}
void lmMeasure(highp vec3 pos,highp vec3 eye,highp vec2 dxUV,highp vec2 dyUV,
               highp vec2 dimensions,highp int kind,bool used){
  highp vec2 x=dxUV*dimensions,y=dyUV*dimensions;
  highp float texelArea=abs(x.x*y.y-x.y*y.x);
  highp float metres2=length(cross(dFdx(pos),dFdy(pos)));
  if(used){
    lmDensityRGB=texelArea>0.&&metres2>1.e-16&&all(greaterThan(dimensions,vec2(1.)))?
      lmDensityColor(sqrt(texelArea/max(metres2,1.e-16)),distance(pos,eye),kind):vec3(.25);
  }
}
`;

// Later maps override earlier ones only where that material is active.
// Do not measure fract(), randomized atlas offsets, or parallax-corrected UVs.
// For textureGrad, duplicate the supplied gradients before cell remapping.
function hooks(){
  const sites=[];
  const colour='lmView==64',normal='lmView==65',rough='lmView==66';
  const arm='lmView!=64';
  const map=(texture,uv,kind,used='true',factor='1.',pos='vP')=>
    'lmMeasure('+pos+',cameraPosition,dFdx('+uv+')*('+factor+'),dFdy('+uv+')*('+factor+
    '),vec2(textureSize('+texture+',0).xy),'+kind+','+used+');';
  const scan=(uv,kind,used)=>map('tavernMap',uv,kind,used,'vec2(.5,.25)');
  const site=(at,...probes)=>sites.push([at,'if(lmDensityView()){'+probes.join('\n')+'}']);
  // Campus ground. Follow the dominant substrate and authored close layer.
  // The brushed concrete scan occupies one cell of a 2 by 4 atlas.
  site('float amplitude=mix(mix(mix(.00361+.00179*nearby',
    'int lmGround=1;',
    map('palette','p','lmGround',colour,'1./scale'),
    map('palette','stems/2.27',0,colour+'&&channel==1.'),
    map('palette','asphaltUV',1,colour+'&&channel==3.'),
    map('reliefMap','p','lmGround',arm+'&&(lmView==66||amount>0.)','1./scale'),
    map('palette','uv',1,colour+'&&brickMix>.5','vec2(.163,.053)/vec2(.209,.1045)'),
    'if(lmView!=64&&brickMix>.5)lmDensityRGB=vec3(.25);',
    map('closeTex','smoothUV','lmGround',colour+'&&detailId>1.&&nearby>.5'),
    map('reliefMap','smoothUV','lmGround',arm+'&&detailId>1.&&nearby>.5'),
    scan('p*.5',1,'brushWeight>.5'),
    map('closeTex','fallU',0,colour+'&&piles>.5'),
    map('reliefMap','fallU',0,arm+'&&piles>.5'));
  site('vec4 data=properties(3.,asphaltUV);',
    map('palette','asphaltUV',1,colour),
    map('closeTex','asphaltUV',1,colour+'&&nearby>.5'),
    map('reliefMap','asphaltUV',1,rough+'||('+normal+'&&amount>0.)'));
  // Terrace cast paving, embankment, planters and caps.
  site('vec4 micro=properties(id==3.?0.:5.,matUV);',
    map('palette','matUV',1,colour),
    map('closeTex','castUV',1,colour+'&&id==3.'),
    map('reliefMap','matUV',1,arm+'&&(lmView==66||nearStone>0.)'),
    map('reliefMap','castUV',1,'id==3.&&((lmView==65&&nearStone>0.)||(lmView==66&&nearStone*.674>.5))'));
  site('vec4 block=texture(closeTex,vec3(uv,5.));',
    map('closeTex','uv',1,colour),map('reliefMap','uv',1,arm+'&&(detail>0.||lmView==66)'));
  site('vec4 bark=texture(closeTex,vec3(uv,4.));',
    map('closeTex','uv',0,colour),map('reliefMap','uv',0,normal+'&&detail>0.'));
  site('vec4 pebble=properties(20.,mapUV);',
    map('closeTex','mapUV',0,colour),map('reliefMap','mapUV',0,normal+'&&closeBy>0.'));
  // Masonry uses procedural height until a real normal/roughness scan
  // takes over. Never report a colour noise tile as a normal map.
  site('vec3 grit=tex(37.,p*vec2(1.104,1.251)).rgb;',
    map('palette','p*vec2(1.104,1.251)',1,colour+'&&detail>.001'));
  site('float chip=stoneFace(field,variant,off,dx/scale,dy/scale);',
    map('palette','p',1,colour,'vec2(.295,.111)/vec2(width,h)'));
  site('float fire=clayFace(field,variant,off,dx/scale,dy/scale)*detail;',
    map('palette','p',1,colour,
      'vec2(.178,.058)/vec2(width,h)'));
  // The face occupies just 36 x 10 units of a 256-unit cell. Width is
  // adjusted per course (half bricks on the Armory); never differentiate
  // that discontinuity, only the underlying continuous wall coordinates.
  site('albedo*=1.+amount*(.72*(fired-',
    map('tavernMap','p',1,'amount>.5','vec2(.5,.25)*vec2(36.,10.)/(256.*vec2(width,h))'));
  site('vec3 firing=tex(7.,uv).rgb-',map('palette','uv',1,colour));
  site('vec3 masonry=tex(wall,wallUV).rgb;',map('palette','wallUV',1,colour));
  site('vec4 tile=tex(id,vUv);',map('palette','vUv','(id>=7.&&id<=10.)?1:0',colour));
  site('vec4 data=properties(roughLayer,matUV);',
    'int lmClass=(roughLayer>=7.&&roughLayer<=10.)?1:0;',
    map('palette','matUV','lmClass',colour+'&&id==7.'),
    map('closeTex','vUv',0,colour+'&&barkMix>.5'),
    map('reliefMap','id==11.?vUv:matUV','lmClass',rough+'||('+normal+'&&strength>0.&&distance(vP,cameraPosition)<84.)'));
  site('vec4 data=properties(id,uv);',
    map('palette','uv',0,colour,'1.','p'),map('reliefMap','uv',0,rough+'||('+normal+'&&amount>0.)','1.','p'));
  site('vec4 steel=scanAt(st,1.,1.);',scan('st',0,'fade>.001'));
  site('grain=(tex(31.,mark*.81).b-.5)*lf;',map('palette','mark*.81',0,colour));
  site('vec4 albedo=texture(nature,vec3(st,index*2.));',
    map('nature','st','plant?0:1','lmView!=65||distance(vP,cameraPosition)<29.'));
  site('vec4 enamel=texture2D(signs,vUv);',map('signs','vUv',2,colour));
  for(const mask of ['float k=texture2D(letterMask,vUv','float mark=texture2D(letterMask,vUv'])
    site(mask,map('letterMask','vUv*vec2(1.,.4)',2,colour));
  site('vec4 mask=textureGrad(letterMask,',map('letterMask','vUv',2,colour,'unit'));
  return sites;
}

export function glDensity(js){
  function change(anchor,to){
    const parts=js.split(anchor);
    if(parts.length!==2)throw Error('WebGL density anchor changed: '+anchor);
    js=parts.join(to);
  }
  const probes=hooks();
  for(const [at] of probes)if(!js.includes(at))throw Error('Missing density probe: '+at);
  change('highp vec3 lmSignal=vec3(0.);',glslDensity+'highp vec3 lmSignal=vec3(0.);');
  const insert="  return s.replaceAll('void main(', 'void lmOriginal(')";
  change(insert,'  for(const [at,probe] of '+JSON.stringify(probes)+')before(at,probe);\n'+insert);
  change('highp vec3 x=max(lmSignal,vec3(0.));',
    'if(lmDensityView())lmSignal=lmDensityRGB;\n    highp vec3 x=max(lmSignal,vec3(0.));');
  change('||lmView==63;','||lmView==63||lmDensityView();');
  change('&&lmScreen!=63){','&&lmScreen!=63&&(lmScreen<64||lmScreen>66)){');
  return js;
}
