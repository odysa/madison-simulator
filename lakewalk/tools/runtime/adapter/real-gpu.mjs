// V20 changes to the shipped WGSL. No references to the lab in a release.
import {readFileSync} from 'node:fs';
export function realGPU(source,debug=false){
  function edit(anchor,replacement){
    const a=source.split(anchor);
    if(a.length!==2)throw Error('WebGPU anchor changed: '+anchor.slice(0,100));
    source=a.join(replacement);
  }
  // Untextured structural paint used to carry a baked white-point gain
  // in vertex tint. Roll off high pigments *before* weather and lighting.
  // Preserve chromaticity, keep the full HDR light and emission range.
  edit('    if(id== -2){rough=.44;color*=.94+.12*paletteAt(31,wall*.53).g;}',`    if(id== -2){rough=.44;color*=.94+.12*paletteAt(31,wall*.53).g;}
    if(((k==12||k==0)&&(id==0||id== -2))||(k==12&&id== -3)){
      let peak=max(color.r,max(color.g,color.b));
      let excess=max(0.,peak-.82);
      color*=1.-(excess*excess)/((.112+excess)*max(.001,peak));
    }`);
  // The street shader reuses -3 independently of the masonry registry.
  // Limit highlights after multiplying its fine grain. Keep metal and road
  // marking IDs on their original path.
  const street='    color*=.769+.35*grain;';
  edit(street,street+`
    if(id== -3){
      let peak=max(color.r,max(color.g,color.b));
      let excess=max(0.,peak-.88);
      color*=1.-excess*excess/((.076+excess)*max(.001,peak));
    }`);
  // Lane paint gets a second wear multiplier. Bound diffuse reflectance
  // after wear, never the reflected light or a sign's illumination.
  const worn='      color*=.71+.422*wear;';
  edit(worn,worn+`
      let peak=max(color.r,max(color.g,color.b));
      let excess=max(0.,peak-.88);
      color*=1.-excess*excess/((.076+excess)*max(.001,peak));`);
  // Loose leaves have a separate shader. Apply the canopy pigment curve
  // after alpha correction and before snow, lighting or transmission.
  edit('  let dye=mix(pigment,dry,.344*fract(i.tint.w))*(1.-.183*frame.climate.y);',`
  let dryDye=mix(pigment,dry,.344*fract(i.tint.w));
  let dyePeak=max(dryDye.r,max(dryDye.g,dryDye.b));
  let dyeExcess=max(0.,dyePeak-.818);
  let dye=dryDye*(1.-dyeExcess*dyeExcess/((.148+dyeExcess)*max(.001,dyePeak)))*(1.-.183*frame.climate.y);`);
  // Paver layer 5 carries aligned grain height in alpha. Preserve the
  // metric joints and the low-band relief. At 0.083 RMS the added
  // displacement is about 0.21 mm. Rougher aggregate in the recesses.
  edit('      n=finishNormal(point,grain.xyz,joint.y*detail);',`
      let pores=(slab.a-.612)*(1.-smoothstep(3.5,11.,dist));
      n=finishNormal(point,grain.xyz,(joint.y+.0025*pores)*detail);`);
  edit('rough=clamp(.746+.56*(base-.518)+joint.w,.6,.93);',
       'rough=clamp(.746+.56*(base-.518)+joint.w-.189*pores,.6,.93);');
  // TILE_ROOF was falling through to an unscaled vertex tint. Use the
  // same weathering, metric courses and projected slope as GL roofLight.
  const drain='    if(id== -4){rough=.51;}';
  edit(drain,drain+`
    if(k==12&&id== -38){
      let flat=abs(n.y)>.99997;
      let axis=normalize(select(vec3f(n.z,0.,-n.x),vec3f(1.,0.,0.),flat));
      let slope=select(vec2f(dot(point,axis),dot(point,cross(n,axis))),point.xz,flat);
      let variation=paletteAt(31,slope*vec2f(.29,.049)).rg-.5;
      let tileGrain=paletteAt(31,slope*vec2f(1.33,.173)).gb-.5;
      let pixel=fwidth(slope);
      let resolve=1.-smoothstep(.21*.226,.962*.226,pixel.x);
      let phase=slope.x/.226;
      let offset=fract(phase);
      let edge=min(offset,1.-offset)*.226;
      let halfPx=max(.00032,.5*pixel.x);
      let ridge=clamp((.015+halfPx-edge)/(2.*halfPx),0.,min(1.,.015/halfPx));
      let lap=(1.-smoothstep(.018,.141,fract(slope.y/.331)))*(1.-smoothstep(.039,.234,pixel.y));
      let batch=(campusHash(vec2f(floor(phase),.63))-.5)*resolve;
      color*=vec3f(.609,.681,.624)*(1.+.212*variation.x+.164*variation.y);
      color*=1.+.128*batch+.075*tileGrain.y-.129*resolve*ridge-.269*lap;
      n=normalize(n+axis*(.416*sin(6.283185*offset)*resolve));
      rough=.633+.071*tileGrain.x;
      occlusion=.96-.117*lap;
    }`);
  // Concession menus are dynamically painted canvases, not a constant swatch.
  edit('i?.letterMask??i?.signs)?.value??r.map','i?.letterMask??i?.signs??i?.board)?.value??r.map');
  edit('r.letterMask?12:e.map?13:i.joint?14:0','r.letterMask?12:r.board||e.map?13:i.joint?14:0');
  // Hue-preserving shoulder on plant pigments *after* alpha unpremultiplication.
  const pigment='    color=mix(color,vec3f(dot(color,vec3f(.25,.65,.1))),select(.17,.04,floret));';
  edit(pigment,pigment+`
    if(k==3||k==4||k==21){
      let peak=max(color.r,max(color.g,color.b));
      let excess=max(0.,peak-.818);
      color*=1.-(excess*excess)/((.148+excess)*max(.001,peak));
    }
    if(k==3&&id>=48){
      let vein=dot(leaf.rgb,vec3f(.2126,.7152,.0722))/max(.114,leaf.a);
      rough=mix(clamp(.568-.128*vein,.45,.56),.81,smoothstep(18.,55.,dist));
    }`);
  edit('  }else if(k==25){\n    if(id== -9)',`  }else if(k==25){
    // This marine family includes sailcloth, bright stripes and gelcoat.
    if(color.r>1.&&color.g>.98&&color.b>.93){color*=.832;}
    if(id== -4||id== -16||id== -3){
      let peak=max(color.r,max(color.g,color.b));
      color*=min(1.,.931/max(.001,peak));
      rough=select(.68,.52,id== -3);
    }
    if(id== -9)`);
  edit('color,.916)*(.966+.074*grain-.072*chamfer);','color,.916)*(.965+.12*grain+.062*peel-.072*chamfer);');
  edit('rough=.443-.105*lf+.121*peel+.079*grain;','rough=.443-.105*lf+.159*peel+.115*grain;');
  // Leaf cuticles have a weaker, broader sky lobe than polished enamel.
  // Fade the lobe to zero before the common 0.66 roughness early-out.
  edit('    let indirectSpec=env*rim*(1.-.68*rough);',`    let canopy=k==3&&id>=48;
    let wax=(1.-.532*rough)*(1.-smoothstep(.546,.66,rough));
    let reflectedSky=smoothstep(-.22,.91,reflect(-view,n).y);
    let sheen=fill*bounce*(.174+.651*reflectedSky)*wax*(.021+.246*pow(1.-nv,5.));
    let indirectSpec=select(env*rim*(1.-.68*rough),sheen,canopy);`);
  edit('    let highlight=select(min(vec3f(4.),spec),spec/(1.+1.58*max(spec.r,max(spec.g,spec.b))),paint);',`    let hardHighlight=select(min(vec3f(4.),spec),spec/(1.+1.58*max(spec.r,max(spec.g,spec.b))),paint);
    let leafSpec=key*min(.33,D*V*(.027+.246*pow(1.-vh,5.))*nl)*wax;
    let highlight=select(hardHighlight,leafSpec,canopy);`);
  // Keep the sky and room weights in the same domain. The release does not
  // contain the previous encoded-space path or the comparison switch.
  const begin=source.indexOf('  let day=mix(room*select(.81,.96,door),reflected,r);');
  const end=source.indexOf('\n}',begin);
  if(begin<0||end-begin>450)throw Error('Unknown glazing shader');
  const old=source.slice(begin,end);
  edit(old,(debug?'  if(labGlass()){\n'+old+'\n  }\n':'')+`  let dRoom=linearRGB(room*select(.81,.96,door));
  let nRoom=linearRGB(room)*frame.photo.w*vec3f(1.12,1.,.79)*
    select(mix(.074,.494,smoothstep(.43,.82,lit)),1.06,door||style>=11||style==1);
  let outside=mix(linearRGB(reflected),linearRGB(reflected*.21),frame.climate.w);
  return encodeRGB(mix(mix(dRoom,nRoom,frame.climate.w),outside,r));`);
  // Enamel does not otherwise bind a detail sheet. Reuse that texture slot.
  const bytes=readFileSync(new URL('./terrace-probes.rgba',import.meta.url));
  if(bytes.length!==64*64*4)throw Error('Missing V20 Terrace probe data');
  edit('let S=x(g),C=b()!==v;', 'const paintField={name:"Terrace indirect field",image:{width:64,height:64,data:Uint8Array.from(atob("'+bytes.toString('base64')+'"),q=>q.charCodeAt(0))}};let S=x(g),C=b()!==v;');
  edit('let c=(i?.groundMap??i?.tufts','if(r.userData?.raySurface==="enamel"||r.userData?.terraceEnamel)return l.get(paintField)??x(paintField);let c=(i?.groundMap??i?.tufts');
  const env='    let env=mix(linearRGB(reflected),fill,rough*rough)*(day+.067)*bounce;';
  edit(env,env.replace('let env','var env')+`
    if(k==24&&dist<22.&&textureDimensions(detailSheet,0).x==64u){
      // Two roughness-prefiltered probes of the actual promenade. The
      // texture stores linear radiance at a fixed daytime exposure.
      let R=reflect(-view,n);
      let u=.5+.15915494*atan2(R.x,-R.z);
      let v=clamp(.25-.15915494*asin(clamp(R.y,-1.,1.)),.008,.492);
      let east=textureSampleLevel(detailSheet,repeating,vec2f(u,v),0.).rgb;
      let west=textureSampleLevel(detailSheet,repeating,vec2f(u,v+.5),0.).rgb;
      let local=mix(west,east,smoothstep(38.,51.,point.x));
      let radius=min(distance(point.xz,vec2f(51.,26.4)),distance(point.xz,vec2f(38.,27.)));
      let fade=(1.-smoothstep(7.,15.,radius))*(1.-smoothstep(12.,22.,dist));
      let amount=fade*day*(1.-.72*cloud)*(1.-.68*snow);
      let relight=clamp(dot(fill,vec3f(.81,1.89,.3)),.18,1.14);
      env=mix(env,local*relight,.89*amount);
    }`);
  return source;
}
