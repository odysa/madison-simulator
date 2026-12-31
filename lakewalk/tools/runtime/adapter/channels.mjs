// V20 additions to the diagnostic build only. Read intermediate shader
// variables in the same transfer space used by each renderer.
export function channels(js){
  function edit(anchor,replacement){
    const parts=js.split(anchor);
    if(parts.length!==2)throw Error('V20 channel anchor changed: '+anchor);
    js=parts.join(replacement);
  }

  edit('case 22:{labValue=fogged;}',`case 22:{labValue=fogged;}
      case 27:{labValue=linearRGB(skyTint);}
      case 28:{labValue=vec3f(haze);}
      case 29:{labValue=linearRGB(skyTint)*haze;}`);
  edit('case 22:{x=linearRGB(color);}',`case 22:{x=linearRGB(color);}
      case 27:{x=linearRGB(far*(1.-.75*night));}
      case 28:{x=vec3f(1.-exp(-max(0.,d-85.)*.00057));}
      case 29:{x=linearRGB(far*(1.-.75*night)*(1.-exp(-max(0.,d-85.)*.00057)));}`);

  // WebGL and the lake mix encoded colours. Invert their transfer once
  // here, letting the existing diagnostic pass encode for display.
  edit("  before('vec3 ray=pos-cameraPosition;',",`  if(s.includes('vec3 distanceFog(vec3 c,vec3 pos){')){
    before('return mix(c,airTint(sky),sat(1.-exp(-d*haze)));',
      'if(lmView==27)lmSignal=sceneLinear(airTint(sky));'+
      'if(lmView==28)lmSignal=vec3(sat(1.-exp(-d*haze)));'+
      'if(lmView==29)lmSignal=sceneLinear(airTint(sky)*sat(1.-exp(-d*haze)));');
  }
  before('vec3 ray=pos-cameraPosition;',`);
  edit('||lmView==26;', '||lmView==26||lmView==28;');
  edit('&&lmScreen!=26){','&&lmScreen!=26&&lmScreen!=28){');
  function before(anchor,body){edit(anchor,body+'\n'+anchor)}
  function after(anchor,body){edit(anchor,anchor+'\n'+body)}
  // The post range is closed so additional scene views receive the
  // material uniforms and are kept out of the temporal and tone passes.
  edit('split||id===17||id>=30?0:id','split||id===17||(id>=30&&id<=48)?0:id');
  edit('if(lmScreen!=0&&lmScreen<30){','if(lmScreen!=0&&(lmScreen<30||lmScreen>48)){');
  const scalar=[51,52,53,54,55,58,60,61,62,63];
  edit('||lmView==28;', '||lmView==28'+scalar.map(i=>'||lmView=='+i).join('')+';');
  edit('&&lmScreen!=28){', '&&lmScreen!=28'+scalar.map(i=>'&&lmScreen!='+i).join('')+'){');

  // Keep the sky's own color conversion. Record the cloud weights in
  // private fragment state so early horizon returns leave a zero mask.
  edit('fn skyModel(dir:vec3f,lakeMode:bool)->vec3f{',`
var<private> labScatter:vec3f;
var<private> labCirrus:f32;
var<private> labCloud:f32;
fn skyModel(dir:vec3f,lakeMode:bool)->vec3f{`);
  after('  let scatter=depth.rgb*(1.+mu*mu)*1.82+depth.a*direct*mie;',
        '  labScatter=scatter;');
  after('  radiance=mix(radiance,lit,.39*veil*(1.-.81*clearSun)*(1.-cover));',
        '  labCirrus=.39*veil*(1.-.81*clearSun)*(1.-cover);');
  before('  return mix(radiance,radiance*remain+sum,smoothstep(.055,.29,y));',
         '  labCloud=(1.-remain)*smoothstep(.055,.29,y);');
  edit('if(labMode()!=0){return vec4f(0.,0.,0.,1.);}\n  let clip=vec4f((p.xy/frame.counts.xy-.5)',
       'if(labMode()!=0&&(labMode()<49||labMode()>52)){return vec4f(0.,0.,0.,1.);}\n  let clip=vec4f((p.xy/frame.counts.xy-.5)');
  edit('  return vec4f(sky(normalize(hit.xyz-hit.w*frame.eyeTime.xyz)),1.);',`
  let originalSky=sky(normalize(hit.xyz-hit.w*frame.eyeTime.xyz));
  switch labMode(){
    case 50:{return vec4f(labScatter,1.);}
    case 51:{return vec4f(vec3f(labCirrus),1.);}
    case 52:{return vec4f(vec3f(labCloud),1.);}
    default:{return vec4f(originalSky,1.);}
  }`);

  // Use the selected cascade's real blend interval, including the
  // farthest fade to zero. Red, green, blue, gold correspond to C0..3.
  before('  let value=sliceShadow(k,world,normal);',`
  if(labMode()==53){
    let bands=array<vec3f,5>(vec3f(1.,.21,.15),vec3f(.22,.9,.43),vec3f(.19,.46,1.),vec3f(1.,.78,.12),vec3f(0.));
    labValue=mix(bands[k],bands[k+1u],smoothstep(begins[k],ends[k],distanceToEye));
  }`);
  before('  let wet=rain*up*(1.-metal);','  var labSnow=0.;');
  after('    color=mix(color,vec3f(.866,.902,.941),hold*snow);','    labSnow=hold*snow;');
  before('fn localLights(world:vec3f,n:vec3f)->vec3f{','var<private> labCluster:f32;');
  after('  for(var j=0u;j<(u32(frame.counts.z)+31u)/32u;j++){\n    var mask=bins[start+j];','    if(labMode()==61){labCluster+=f32(countOneBits(mask))/32.;}');
  after('case 29:{labValue=linearRGB(skyTint)*haze;}',`
      case 54:{labValue=vec3f(wet);}
      case 55:{labValue=vec3f(labSnow);}
      case 60:{labValue=vec3f(min(1.,4.*length(n-geom)));}
      case 61:{labValue=vec3f(min(1.,labCluster));}
      case 62:{labValue=vec3f(window);}`);
  before('  let ambient=encodeRGB(skyModel(ray,true));','  var labPlanar=0.;');
  after('    env=mix(env,rgb,usable*lake.state.w*mirror.a);','    labPlanar=usable*lake.state.w*mirror.a;');
  after('case 22:{x=linearRGB(color);}',`
      case 53:{x=labValue;}
      case 56:{x=linearRGB(env)*reflectionWeight;}
      case 57:{x=linearRGB(basin)*(.74+.26*wet)*(1.-reflectionWeight);}
      case 58:{x=vec3f(reflectionWeight);}
      case 59:{x=direct*foam*(.249+.51*glitter)*crest*(.158+sparkle)*(.59+.41*smoothstep(.22,5.,bank))*(1.-.683*down);}
      case 63:{x=vec3f(labPlanar);}`);

  // GLSL is generated by Three. Instrument only the resolved scene
  // programs, leaving depth, mirror and post shaders unmodified.
  before("  before('vec3 ray=pos-cameraPosition;',",`
  before('float a=sampleSlice(i,pos,normal);',
    'if(lmView==53){vec3 bands[5]=vec3[5](vec3(1.,.21,.15),vec3(.22,.9,.43),vec3(.19,.46,1.),vec3(1.,.78,.12),vec3(0.));lmSignal=mix(bands[i],bands[i+1],fade);}');
  if(s.includes('cloudSky(normalize(ray),cameraPosition,false)')){
    before('vec3 sky=sqrt(max(vec3(0.),1.-exp(-radiance)));','if(lmView==50)lmSignal=radiance;');
    before('sky=mix(sky,litCloud,.45*veil*(1.-.81*clearSky));','if(lmView==51)lmSignal=vec3(.45*veil*(1.-.81*clearSky));');
    s=s.replaceAll('return mix(sky,sky*remain+sum,fade);','if(lmView==52)lmSignal=vec3((1.-remain)*fade);return mix(sky,sky*remain+sum,fade);');
    const sky='gl_FragColor=vec4(airTint(cloudSky(normalize(ray),cameraPosition,false)),1.);';
    s=s.replace(sky,sky+'if(lmView==49){vec3 u=gl_FragColor.rgb;lmSignal=mix(u/12.92,pow((u+.055)/1.055,vec3(2.4)),greaterThan(u,vec3(.04045)));}');
  }
  if(s.includes('vec3 sky=cloudSky(R,p,true);')){
    before('env=mix(env,reflected,usable*hasMirror);','if(lmView==63)lmSignal=vec3(usable*hasMirror);');
    before('color=mix(color,distanceTint,air);',
      'if(lmView==27)lmSignal=sceneLinear(distanceTint);'+
      'if(lmView==28)lmSignal=vec3(air);'+
      'if(lmView==29)lmSignal=sceneLinear(distanceTint*air);'+
      'if(lmView==12)lmSignal=.5+.5*n;'+
      'if(lmView==56)lmSignal=sceneLinear(env)*reflectionWeight;'+
      'if(lmView==57)lmSignal=sceneLinear(basin)*(.74+.26*wet)*(1.-reflectionWeight);'+
      'if(lmView==58)lmSignal=vec3(reflectionWeight);'+
      'if(lmView==59)lmSignal=direct*foam*(.249+.51*glitter)*crest*(.158+sparkle);');
  }
  before('return displayRGB(diffuse+highlight+env*localTransfer);','if(lmView==60)lmSignal=vec3(min(1.,4.*length(n-probeNormal)));');
  before('float roughness=.53,cavity=1.;','if(lmView==54)lmSignal=vec3(wet);if(lmView==55)lmSignal=vec3(frost);');
  before('float rough=mix(.443-.105*lf+.121*peel+.079*grain,.27,wet);','if(lmView==54)lmSignal=vec3(wet);if(lmView==55)lmSignal=vec3(.67*precipitation.y*smoothstep(.54,.94,N.y));');
  before('gl_FragColor=vec4(windowWithFog(color,vP,lamp),1.);','if(lmView==62)lmSignal=vec3(glass);');
  for(const pane of ['pane,vP,roomGlow','pane,vP,lamp'])
    before('gl_FragColor=vec4(windowWithFog('+pane+'),1.);','if(lmView==62)lmSignal=vec3(1.);');
  `);
  return js;
}
