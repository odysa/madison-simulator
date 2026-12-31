import {readFileSync} from 'node:fs';

// Project the two prefiltered linear Terrace views to nine real spherical
// harmonics. Bake inverse basis energy into each coefficient so the mobile
// GL path needs neither a sampler nor per-frame coefficient uploads.
function terraceField(){
  const pixels=readFileSync(new URL('./terrace-probes.rgba',import.meta.url));
  if(pixels.length!==64*64*4)throw Error('Invalid Terrace radiance atlas');
  const basis=['1.','x','y','z','x*y','y*z','x*z','3.*y*y-1.','x*x-z*z'];
  const inverse=[1,3,3,3,15,15,15,1.25,3.75];
  const sample=side=>{
    const sums=basis.map(()=>[0,0,0]);
    let area=0;
    for(let j=0;j<32;j++)for(let i=0;i<64;i++){
      const longitude=Math.PI*((i+.5)/32-1);
      const lat=Math.PI*(.5-(j+.5)/32),weight=Math.cos(lat);
      const x=weight*Math.sin(longitude),y=Math.sin(lat),z=-weight*Math.cos(longitude);
      const at=4*(i+64*(j+32*side));
      const values=[1,x,y,z,x*y,y*z,x*z,3*y*y-1,x*x-z*z];
      area+=weight;
      for(let k=0;k<9;k++)for(let c=0;c<3;c++)
        sums[k][c]+=weight*values[k]*pixels[at+c];
    }
    return sums.map((rgb,k)=>'vec3('+rgb.map(v=>(v*inverse[k]/(area*255)).toFixed(7)).join(',')+')');
  };
  const east=sample(0),west=sample(1);
  const sum=basis.map((f,k)=>'mix('+west[k]+','+east[k]+',t)*('+f+')').join('+\n    ');
  return `
#define TERRACE_COAT
vec3 terraceField(vec3 dir,float t){
  float x=dir.x,y=dir.y,z=dir.z;
  return max(vec3(0.),${sum});
}
`;
}

// V20 WebGL material corrections against the verified V18 distribution.
// These edits also run in the clean build. Diagnostics are applied later.
export function realGL(source) {
  const edit=(key,replacement)=>{
    const pos=source.indexOf(key);
    if(pos<0||pos!==source.lastIndexOf(key))throw Error('V20 GL anchor changed: '+key.slice(0,70));
    source=source.slice(0,pos)+replacement+source.slice(pos+key.length);
  };
  // Same millimetre-scale grain and finite falloff as the native path.
  edit('    grain=joint.y/.0098;',`    float pores=(slab.a-.612)*(1.-smoothstep(3.5,11.,length(cameraPosition-vP)));
    grain=(joint.y+.0025*pores)/.0098;`);
  edit('    roughChange=joint.w;', '    roughChange=joint.w-.189*pores;');
  // Street brick used the carved-metal fallback and a nearly flat height
  // gradient. Share the campus fired-face scan, mortar, roughness and
  // derivative-filtered 211 x 75.8 mm courses with WebGPU. Only tint clay,
  // never the mortar or chalk inclusions.
  edit('  if(isMasonry(wall,n)){','  if(isMasonry(wall,n)||wall==-54.){');
  edit('id==-40.||id==-31.?vec3(.974)','id==-40.||id==-31.||id==-54.?vec3(.974)');
  edit('  if(armory||id==7.||id==-31.){','  if(armory||id==7.||id==-31.||id==-54.){');
  edit('  bool brick=armory||id==7.||id==-31.;',`  bool streetBrick=id==-54.;
  bool brick=armory||id==7.||id==-31.||streetBrick;
  if(streetBrick){
    albedo*=tint;
    tint=vec3(1.);
  }`);
  edit('vec3 cement=id==-31.?vec3(.876):','vec3 cement=streetBrick?vec3(.651,.552,.474):id==-31.?vec3(.876):');
  edit('  relief=normalize(n+clamp(relief-n,vec3(-.327),vec3(.327)));',
       '  relief=normalize(n+clamp((relief-n)*(streetBrick?2.28:1.),vec3(-.327),vec3(.327)));');
  edit('  roughness=clamp(roughness,armory?',`  if(streetBrick)roughness=mix(.824,roughness,.245);
  roughness=clamp(roughness,armory?`);
  // The shared sail canvas and gelcoat swatch in the model is
  // [1.084,1.067,1.026]. Calibrate this swatch at the marine material
  // boundary, including worker-built boats, preserving the ink colours.
  edit('    float clear=.0,spec=.0,rough=32.;',`    float clear=.0,spec=.0,rough=32.;
    if(base.r>1.&&base.g>.98&&base.b>.93)base*=.832;`);
  // Keep each panel's weave and the coloured pennant as well. A few
  // authored panel tints amplify the original boat material by up to 12%.
  edit('      vec3 fabric=base*(.931+.128*cloth-.173*seam);',
       `      vec3 fabric=base*(.931+.128*cloth-.173*seam);
      float fabricPeak=max(fabric.r,max(fabric.g,fabric.b));
      float excess=max(0.,fabricPeak-.89);
      fabric*=1.-excess*excess/((.066+excess)*max(.001,fabricPeak));`);
  // Preserve the hue of autumn pigment while rolling the strongest
  // yellow/red tints towards a finite reflectance. Keep transmission
  // outside the pigment response.
  edit('  color/=vec3(1.)+.54*max(vec3(0.),color-.868);',`  float leafPeak=max(color.r,max(color.g,color.b));
  float excess=max(0.,leafPeak-.818);
  color*=1.-(excess*excess)/((.148+excess)*max(.001,leafPeak));`);
  // Apply the same hue-preserving shoulder after all garden family
  // tinting, including close mesh centres, stems and distant crowns.
  edit('  vec3 probe=indirectLight(vP,vec3(0.,1.,0.));\n  vec3 key=solarIrradiance()*sh;',
       `  float floretPeak=max(albedo.r,max(albedo.g,albedo.b));
  float excess=max(0.,floretPeak-.854);
  albedo*=1.-excess*excess/((.112+excess)*max(.001,floretPeak));
  vec3 probe=indirectLight(vP,vec3(0.,1.,0.));
  vec3 key=solarIrradiance()*sh;`);
  // Replace the actual environment input, before the Fresnel response.
  // The old post-lighting delta subtracted a different sky approximation
  // and could accidentally remove diffuse or direct lighting.
  edit('xv+o7+U3e+Sv+g0+', 'xv+o7+U3e+Sv+'+JSON.stringify(terraceField())+'+g0+');
  edit('  vec3 env=gloss*horizon*mix(vec3(1.),diffuseProbe,.626)*fView*(.89-.57*r)*cavity;',`  vec3 envTransfer=mix(vec3(1.),diffuseProbe,.626);
  #ifdef TERRACE_COAT
    if(gloss>.9){
      float distanceToPaint=length(cameraPosition-p);
      float radius=min(distance(p.xz,vec2(51.,26.4)),distance(p.xz,vec2(38.,27.)));
      float amount=.89*(1.-smoothstep(7.,15.,radius))*(1.-smoothstep(12.,22.,distanceToPaint))
        *(1.-twilight)*(1.-.72*cloudCover)*(1.-.68*precipitation.y);
      if(amount>0.){
        vec3 baked=terraceField(reflected,smoothstep(38.,51.,p.x));
        float gain=clamp(dot(skyIrradiance,vec3(.81,1.89,.3)),.18,1.14);
        horizon=mix(horizon,baked*gain,amount);
        envTransfer=mix(envTransfer,vec3(1.),amount);
      }
      float weight=1.-smoothstep(5.,14.,distanceToPaint);
      if(weight>0.){
        vec3 paintLocal=nearEnvironment(displayRGB(horizon),p,reflected,r);
        paintLocal=traceReflection(paintLocal,p,n,reflected,weight*rayInfluence(p,1.)*.819,.047,16.);
        horizon=mix(horizon,sceneLinear(paintLocal),weight);
        float captured=weight*probeWeight*(1.-smoothstep(4.,14.,length(p-probeCentre)));
        envTransfer=mix(envTransfer,vec3(1.),captured);
      }
    }
  #endif
  vec3 env=gloss*horizon*envTransfer*fView*(.89-.57*r)*cavity;`);
  const start=source.indexOf('      if(d<14.){\n        // Replace the distant environment contribution');
  const end=source.indexOf('      gl_FragColor=vec4(distanceFog(lampSurface(result,color,N,vP,rough,.944)',start);
  if(start<0||end<start||end-start>1100)throw Error('Missing V18 enamel reflection stage');
  edit(source.slice(start,end),'');
  edit('materialValue(color)),color,.916)*(.966+.074*grain-.072*chamfer)','materialValue(color)),color,.916)*(.965+.12*grain+.062*peel-.072*chamfer)');
  // The room cards and painted trims are display-encoded. Crossfade
  // coverage and LOD in linear light. Keep the existing exterior lights,
  // per-room schedule, exposure and single final haze integral.
  edit('vec3 roomTransmission(vec3 room,float facing){',`vec3 paneBlend(vec3 a,vec3 b,float coverage){
  return displayRGB(mix(sceneLinear(a),sceneLinear(b),coverage));
}
vec3 roomTransmission(vec3 room,float facing){`);
  edit('sceneLinear(room)*vec3(1.24,.97,.65)*facing*photo.w',
       'sceneLinear(room)*vec3(1.12,1.,.79)*facing*photo.w');
  edit('    room=mix(room,inside,interior);','    room=paneBlend(room,inside,interior);');
  edit('inside=mix(inside,furnishedOffice(', 'inside=paneBlend(inside,furnishedOffice(');
  edit('room=mix(room,cloth,blind*.96);','room=paneBlend(room,cloth,blind*.96);');
  edit('vec3 mirror=outside*tint*(1.-.13*eave);','vec3 mirror=sceneLinear(outside)*tint*(1.-.13*eave);');
  edit('vec3 col=displayRGB(mix(sceneLinear(room),sceneLinear(mirror),fresnel));',
       'vec3 col=mix(sceneLinear(room),mirror,fresnel);');
  edit('  col*=1.-.164*trapped-.216*seal;',`  float borderTransmission=1.-.164*trapped-.216*seal;
  col*=borderTransmission;
  lamp*=borderTransmission;`);
  edit('  col+=dust*(.2+trapped)*vec3(1.,.925,.847);','  col+=.34*dust*(.2+trapped)*vec3(1.,.925,.847);');
  edit('  col*=1.+.043*smudge.b;\n  return col;', '  col*=1.+.043*smudge.b;\n  return displayRGB(col);');
  edit('color=mix(field*shade,paint.rgb,paint.a);','color=paneBlend(field*shade,paint.rgb,paint.a);');
  edit('color=mix(field,litAt(frame,n,frameExposure(', 'color=paneBlend(field,litAt(frame,n,frameExposure(');
  edit('vec3 pane=mix(sky,room,pass);','vec3 pane=paneBlend(sky,room,pass);');
  edit('pane=mix(pane,litAt(frame,n,frameExposure(', 'pane=paneBlend(pane,litAt(frame,n,frameExposure(');
  edit('vec3 paneColor=mix(room,reflected,.19+.32*grazing+.15*row);',
       'vec3 paneColor=paneBlend(room,reflected,.19+.32*grazing+.15*row);');
  edit('paneColor=mix(paneColor,vec3(.502,.519,.497),bars*.848);','paneColor=paneBlend(paneColor,vec3(.502,.519,.497),bars*.848);');
  edit('sash=mix(sash,paneColor,resolved*pane*.782);','sash=paneBlend(sash,paneColor,resolved*pane*.782);');
  edit('base=mix(base,sash,windowTile.a);', 'base=paneBlend(base,sash,windowTile.a);');
  edit('lateReflection(mix(room,sky,.28),ray,n)', 'lateReflection(paneBlend(room,sky,.28),ray,n)');
  edit('base=mix(base,pane,glass);','base=paneBlend(base,pane,glass);');
  return source;
}
