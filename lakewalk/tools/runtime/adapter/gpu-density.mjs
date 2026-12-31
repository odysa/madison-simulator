// Instrument only the developer build. Use continuous UVs, never the
// post-fract coordinates or the normalized UVs of an entire atlas.
export function gpuDensity(source){
 function edit(a,b){
   if(source.split(a).length!==2)throw Error('Density anchor changed: '+a);
   source=source.replace(a,()=>b)
 }
 function after(a,b){edit(a,a+'\n'+b)}
 function before(a,b){edit(a,b+'\n'+a)}
 before('fn terrainAt(i:Vary,dist:f32,n:vec3f)->Ground {',`
var<private> labGroundRGB:f32;
var<private> labGroundARM:f32;
fn labTPM(p:vec3f,texel:vec2f)->f32{
  let jacobian=abs(determinant(mat2x2f(dpdx(texel),dpdy(texel))));
  let area=length(cross(dpdx(p),dpdy(p)));
  return select(0.,sqrt(jacobian/max(1e-16,area)),area>1e-16);
}
fn labDensity(tpm:f32,dist:f32,kind:i32)->vec3f{
  if(tpm<=0.){return vec3f(.25);}
  var budget=select(vec2f(128.,256.),vec2f(384.,512.),kind==1);
  if(kind==2){budget=vec2f(512.,768.);}
  budget=mix(budget,vec2f(64.,128.),smoothstep(4.,25.,dist));
  budget=mix(budget,vec2f(32.,64.),smoothstep(50.,65.,dist));
  let bias=log2(tpm/clamp(tpm,budget.x,budget.y));
  let ink=select(vec3f(.10,.36,.99),vec3f(1.,.18,.10),bias>0.);
  return mix(vec3f(.14,.84,.33),ink,saturate(abs(bias)));
}`);
 // Preserve the actual dominant terrain ID beyond the normal LOD limit.
 edit('  if(dist<55.){\n    let poured=', '  if(dist<55.||labMode()==64){\n    let poured=');
 after('    let brushWeight=slabWeight*slabFade*(1.-piles);',`
    if(labMode()>=64){
      // Differentiate the plane before choosing a material to avoid
      // stripes at a seam between two repeat lengths.
      let plane=labTPM(i.world,p);
      let rgbSize=vec2f(textureDimensions(colors,0));
      let reliefSize=vec2f(textureDimensions(relief,0));
      let closeSize=vec2f(textureDimensions(closeUp,0));
      let surveySize=vec2f(textureDimensions(roomPrint,0))*vec2f(.5,.25);
      let metres=array<f32,7>(1.94,2.863,1.94,3.,1.8,2.489,1.75);
      let layer=layers[a];
      labGroundRGB=plane*sqrt(rgbSize.x*rgbSize.y)/metres[layer];
      if(layer==1){
        labGroundRGB=plane*sqrt(rgbSize.x*rgbSize.y)/2.27;
        let reach=select(24.,50.,frame.lawnInfo.w>1.5);
        if(dist<reach){labGroundRGB=plane*sqrt(closeSize.x*closeSize.y)/1.75;}
      }
      if(a==1&&dist<38.&&m.b<.4){labGroundRGB=plane*sqrt(closeSize.x*closeSize.y)/1.86;}
      if(a==2&&poured){labGroundRGB=plane*sqrt(rgbSize.x*rgbSize.y)/2.23;}
      labGroundARM=plane*sqrt(reliefSize.x*reliefSize.y)/metres[layer];
      if(brushWeight>.5){
        let t=plane*sqrt(surveySize.x*surveySize.y)*.5;
        labGroundARM=t;labGroundRGB=t;
      }
      if(m.g*m.r>.5){labGroundRGB=0.;}
    }`);
 // Track source coordinates at the material's own sampling branch.
 before('  var color=i.tint*obj.base.rgb;',`
  var labColorTPM=0.;var labNormalTPM=0.;var labRoughTPM=0.;
  var labKind=0;
  let inspect=labMode()>=64;
  let sheetPixels=vec2f(textureDimensions(detailSheet,0));
  let basePixels=vec2f(textureDimensions(colors,0));
  let finePixels=vec2f(textureDimensions(closeUp,0));
  let reliefPixels=vec2f(textureDimensions(relief,0));`);
 after('    let soil=terrainAt(i,dist,n);',`
    labKind=1;labColorTPM=labGroundRGB;labNormalTPM=labGroundARM;labRoughTPM=labGroundARM;`);
 after('    let leaf=foliageColor(i,k,id);',`
    if(inspect){
      var tileSize=basePixels;
      if(k==2){tileSize=select(vec2f(0.),sheetPixels*vec2f(1.,.887*.25),i.tile>=.5);}
      else if(k==4){tileSize=sheetPixels*vec2f(.0625,.125);}
      else if(k==20||(k==21&&(id==72||id==73))){tileSize=reliefPixels;}
      else if(k==21&&id<40){tileSize=vec2f(0.);}
      else if(id==30||id==31){tileSize=sheetPixels*vec2f(2.,.5);}
      else if(id<1){tileSize=vec2f(0.);}
      labColorTPM=labTPM(point,i.uv*tileSize);
    }`);
 after('    let texel=textureSample(detailSheet,clamped,uv);',`
    if(inspect){labColorTPM=labTPM(point,uv*sheetPixels);labKind=2;}`);
 after('    if(id== -11||id== -18){basePaint*=textureSample(detailSheet,clamped,uv).rgb;}',`
    if(inspect&&(id== -11||id== -18)){labColorTPM=labTPM(point,uv*sheetPixels);}`);
 after('      let grain=microNormal(i,concrete.xyz,slabUV,21,detail*1.21);',`
      if(inspect){
        labKind=1;labColorTPM=labTPM(point,slabUV*finePixels);
        let basePitch=labTPM(point,uv*reliefPixels);
        let grainPitch=labTPM(point,slabUV*reliefPixels);
        labNormalTPM=select(0.,grainPitch,detail>0.);
        labRoughTPM=select(basePitch,grainPitch,detail*.674>.5);
      }`);
 after('      let worn=paletteAt(37,uv).rgb;', '      if(inspect){labColorTPM=labTPM(point,uv*basePixels);labKind=1;}');
 after('      let fitted=microNormal(i,n,uv,21,detail*select(1.04,.86,id==1));',`
      if(inspect){
        labKind=1;labColorTPM=labTPM(point,uv*finePixels);
        labRoughTPM=labTPM(point,uv*reliefPixels);
        labNormalTPM=select(0.,labRoughTPM,detail>0.);
      }`);
 after('      let bark=textureSample(closeUp,repeating,uv,4);','      if(inspect){labColorTPM=labTPM(point,uv*finePixels);}');
 after('      let masonry=stoneAt(wallId,plane,color);',`
      if(inspect){labColorTPM=labTPM(point,plane*basePixels/1.32);labKind=1;}`);
 after('          let amount=(1.-masonry.w)*(1.-smoothstep(.008,.032,pixel))*(1.-smoothstep(27.,50.,dist));',`
          if(inspect&&amount>.5){
            let faceSpan=vec2f(36.,10.)/256.*scl*vec2f(textureDimensions(roomPrint,0));
            let texelScale=faceSpan/vec2f(width,select(.0758,.0687,armory));
            labColorTPM=labTPM(point,plane)*sqrt(texelScale.x*texelScale.y);
          }`);
 after('      let texel=paletteAt(id,uv);','      if(inspect){labColorTPM=labTPM(point,uv*basePixels);}');
 after('      color*=paletteAt(wallId,wall/3.3).rgb;', '      if(inspect){labColorTPM=labTPM(point,wall*basePixels/3.3);}');
 after('    if(id== -2){rough=.44;color*=.94+.12*paletteAt(31,wall*.53).g;}', '    if(inspect&&id== -2){labColorTPM=labTPM(point,wall*.53*basePixels);}');
 after('      let tileGrain=paletteAt(31,slope*vec2f(1.33,.173)).gb-.5;',
 '      if(inspect){labColorTPM=labTPM(point,slope*vec2f(.29,.049)*basePixels);labRoughTPM=labTPM(point,slope*vec2f(1.33,.173)*basePixels);}');
 after('    let rel=microNormal(i,n,uv,map,.71*(1.-smoothstep(13.,74.,dist)));',
 '    if(inspect){labNormalTPM=labTPM(point,uv*reliefPixels);labRoughTPM=labNormalTPM;}');
 after('      case 62:{labValue=vec3f(window);}',`
      case 64,65,66:{
        let pitch=select(select(labRoughTPM,labNormalTPM,mode==65),labColorTPM,mode==64);
        labValue=labDensity(select(pitch,0.,window>=.999),dist,labKind);
      }`);
 return source;
}
