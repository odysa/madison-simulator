// sailing-material.js. World-space light and wave glints, hull-space
// rig shadows, wear fixed to the individual moving part's rest frame.
import {Fn,If,attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,
  frontFacing,mix,modelWorldMatrix,positionGeometry,positionWorld,sampler,texture,
  uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {actorNormal} from './actor-reflections.js';
import {actorSurface,lit,litActor,live,lowSun} from './actor-lighting.js';
import {probe,surfaceLight} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {reflectionSky} from './game-lake.js';

const finish=wgslFn(`
fn boatSurface(id:f32,paint:vec3f,rest:vec3f,st:vec2f,world:vec3f,normal:vec3f,boat:vec3f,
    time:f32,sunLocal:vec3f,trim:vec4f,shoes:vec4f,onSheet:vec3f,onTiller:vec3f,
    palette:texture_2d_array<f32>,tiles:sampler,swatch:texture_2d<f32>,cs:sampler,
    sailPrint:texture_2d<f32>,prints:sampler)->mat4x4f{
  var n=normal;
  var rough=.612;
  var gloss=.23;
  var reflectivity=0.;
  var shade=1.;
  var color=paint;
  // Grain and fibers belong to their part, even while the rudder
  // swings underneath the tiller or the crew crosses the cockpit.
  let uv=rest.xz+vec2f(.813,.342)*rest.y;
  let wear=textureSample(palette,tiles,uv*vec2f(.73,.38),31).rgb-.5;
  var ao=1.;
  if(id==1.||id==2.||id==9.||id==10.){
    let molded=id==1.||id==9.;
    rough=(select(.58,.344,molded))+.183*wear.g;
    gloss=select(.345,.84,molded);
    reflectivity=select(.047,.113,molded);
    var surface=wear.b+.329*textureSample(palette,tiles,uv*3.39,31).r;
    color*=.979+.073*wear.r;
    if(id==2.||id==10.){
      var q=vec2f(uv.x+uv.y,uv.x-uv.y)*83.;
      let raised=rigging(q.x)*rigging(q.y);
      surface+=.532*raised;
      color*=.944+.162*raised;
    }
    n=actorNormal(world,n,surface,.000378);
    if(id==9.){
      let wet=1.-smoothstep(-.011,.111,world.y-.023*wear.x);
      color*=1.-.209*wet;
      reflectivity+=.206*wet;
      // Narrow broken glints travel with the lake while the grain and
      // wear stay on the hull. Keep the band clear of the nameplate.
      if(world.y<.29){
        var q=world.xz*vec2f(1.71,1.353)+time*vec2f(-.041,.032);
        let patina=textureSample(palette,tiles,q+.113*world.y,31).r;
        let wave=.533*patina+.391*sin(5.*q.y+3.*q.x+1.23*time)+.127*sin(17.*q.x-2.3*time);
        let shine=smoothstep(.49,.846,wave+world.y*.384);
        color+=vec3f(.109,.122,.164)*shine*(1.-smoothstep(.04,.29,world.y));
        rough=mix(rough,.254,wet);
      }
      // The launch name is part of the shared cloth drawing.
      var name=vec2f((boat.z+1.084)*1.323,(boat.y-.305)*4.737);
      if(boat.x>0.){name.x=-name.x;}
      let stamp=vec2f(.806,.862)+vec2f(.342,.115)*name;
      if(max(abs(name.x),abs(name.y))<.5){
        let ink=textureSample(sailPrint,prints,stamp).g;
        color=mix(color,vec3f(.056,.079,.146),ink*.94);
      }
    }else{
      let inside=(1.-smoothstep(.079,.439,boat.y))*(1.-smoothstep(.37,.49,abs(boat.x)));
      ao*=1.-.237*inside;
      if(boat.z>.31&&boat.z<1.03){
        let seat=(boat.xz-vec2f(.621*trim.z,.646))*vec2f(.87,1.);
        let seated=smoothstep(.34,.63,abs(trim.z));
        ao*=1.-.55*(1.-smoothstep(.086,.221,length(seat)))*seated*smoothstep(.21,.41,boat.y);
      }
      color+=vec3f(.046,.019,.005)*inside;
      let ring=abs(length(boat.xz+vec2f(0.,1.18))-.08);
      ao*=1.-.47*(1.-smoothstep(.0,.047,ring))*(1.-smoothstep(.47,.65,boat.y));
      if(id==10.){
        let span=abs(boat.x);
        let web=max(abs(span-.232)-.02,abs(boat.z-.686)-.581);
        let foot=max(span-.053,abs(boat.z+.117)-.677);
        let nearRope=(boat.xz-vec2f(.012,1.178))*vec2f(.957,.751);
        let coil=abs(length(nearRope)-.093)-.014;
        ao*=.731+.269*smoothstep(-.01,.093,min(web,foot));
        ao*=.621+.379*smoothstep(-.006,.037,coil);
        let a=(boat.xz-shoes.xy)*vec2f(.625,1.);
        let b=(boat.xz-shoes.zw)*vec2f(.625,1.);
        let underFoot=min(dot(a,a),dot(b,b));
        let footing=.296+.704*smoothstep(.456,.66,abs(trim.z));
        ao*=1.-.688*footing*(1.-smoothstep(.0011,.0168,underFoot));
        let wall=min(boat.z+.932,1.474-boat.z);
        ao*=.61+.39*smoothstep(.0,.144,wall);
      }else if(abs(boat.z+.931)<.04){
        let center=vec2f(abs(boat.x)-.159,boat.y-.269);
        let recess=abs(length(center)-.104);
        ao*=.519+.481*smoothstep(.0,.026,recess+abs(boat.z+.931));
      }
    }
  }else if(id==3.||id==11.){
    let polished=id==11.;
    let brushing=textureSample(swatch,cs,vec2f(st.x*3.,st.y*.628)).b;
    color*=.852+.102*brushing+.061*wear.r;
    gloss=select(1.09,1.6,polished);
    rough=select(.307+brushing*.056,.222,polished);
    reflectivity=select(.429,.702,polished);
  }else if(id==4.){
    color*=1.+.103*wear.g;
    rough=.497;gloss=.219;
  }else if(id==5.){
    let g=vec2f(rest.x+rest.y,.063*rest.z);
    let fiber=textureSample(palette,tiles,g*7.32,31).rgb;
    let grain=rigging(143.*g.x+1.87*fiber.g);
    color*=.752+.263*fiber.r+.225*grain;
    rough=.314;gloss=.756;reflectivity=.133;
  }else if(id==6.){
    let u=rigging(2.*st.x+st.y*26.);
    let v1=rigging(2.*st.x-st.y*36.);
    let tracer=smoothstep(.61,.89,u)*smoothstep(.7,.93,v1);
    color=mix(color,vec3f(.873,.864,.792),tracer*.781);
    color*=.803+.25*u+.162*v1;
    rough=.659;gloss=.137;
  }else if(id==7.||id==8.){
    let weave=textureSample(swatch,cs,uv*26.).rg;
    color*=.853+weave.g*.293;
    rough=.761;gloss=.157;
  }
  if(id!=8.){shade*=rigShade(boat,sunLocal,trim,id==1.||id==2.||id==10.);}
  if((id==3.||id==4.||id==6.||id==12.)&&boat.y>.41&&boat.y<.91){
    let gap=min(length(boat-onSheet),length(boat-onTiller));
    let grab=smoothstep(.33,.62,abs(trim.z))*(1.-smoothstep(.039,.104,gap));
    ao*=1.-.562*grab;
    shade*=1.-.779*grab;
  }
  return mat4x4f(vec4f(color,reflectivity),vec4f(n,shade),vec4f(rough,ao,gloss,0.),vec4f(0.));
}
// Project mast, sail, coamings and crew onto the moving deck without
// invalidating the full campus shadow map for every trim adjustment.
fn rigShade(pos:vec3f,s:vec3f,trim:vec4f,inWell:bool)->f32{
  if(pos.y>.94){return 1.;}
  let o=pos-vec3f(0.,.928,-1.135);
  let fore=trim.xy;
  let crossSail=vec2f(fore.y,-fore.x);
  let across=dot(crossSail,s.xz);
  let t=-dot(crossSail,o.xz)/(select(.0001,across,abs(across)>.0001));
  let cut=o+s*t;
  let x=dot(cut.xz,fore);
  let h=cut.y-.218*x;
  let edge=min(min(x,2.882-.622*h-x),min(h,4.316-h));
  let penumbra=.023+clamp(t*.011,0.,.1);
  let trans=smoothstep(-penumbra,penumbra,edge)*step(.0,t)*smoothstep(.008,.06,abs(across));
  var shade=1.-.673*trans;
  // Hold the shadow of the spar even when the sheet is loose.
  let pole=pos.xz+vec2f(0.,1.174);
  var a=max(.0,-dot(s.xz,pole)/max(.02,dot(s.xz,s.xz)));
  let gap=length(pole+s.xz*a);
  shade*=1.-.871*(1.-smoothstep(.027,.061,gap))*step(.42,pos.y+a*s.y);
  if(pos.y<.52&&s.y>.0){
    let crew=vec2f(.618*trim.z,.603);
    let dy=max(.09,s.y);
    let q=pos.xz+s.xz*max(.0,.63-pos.y)/dy-crew;
    let r=pos.xz+s.xz*max(.0,.95-pos.y)/dy-crew;
    let d=r-q;
    let gapBody=length(q-d*clamp(dot(q,d)/max(.001,dot(d,d)),-1.,0.));
    shade*=.14+.86*smoothstep(.137,.251,gapBody);
    if(inWell&&pos.y<.409&&abs(pos.x)<.49&&pos.z>-.932&&pos.z<1.475){
      // Cast the coamings onto the well. The sides taper toward the bow,
      // so a low sun catches one wall while the other stays in shade.
      let rim=pos.xz+s.xz*(.437-pos.y)/dy;
      let halfWidth=.461-.071*pow(max(.0,.212-rim.y),2.)-.045*pow(max(.0,rim.y-.212),2.);
      let clearEdge=min(halfWidth-abs(rim.x),min(rim.y+.924,1.469-rim.y));
      let spill=.23+.77*smoothstep(-.023,.031,clearEdge);
      shade*=mix(spill,1.,smoothstep(.322,.409,pos.y));
    }
    var a=pos.xz+s.xz*max(.0,.353-pos.y)/dy;
    let plank=max(abs(a.y+.068)-.085,abs(a.x)-.439);
    let trunk=max(abs(a.x)-.066,abs(a.y+.16)-.477);
    shade*=1.-.829*(1.-smoothstep(-.013,.027,min(plank,trunk)))*(1.-smoothstep(.19,.342,pos.y));
  }
  return shade;
}
fn rigging(stripe:f32)->f32{
  let fade=1.-smoothstep(.21,.78,fwidth(stripe));
  return .5+.5*fade*cos(6.283185*stripe);
}`,[actorNormal]);

const fabric=wgslFn(`
fn sailShade(n0:vec3f,v:vec3f,sun:vec3f,world:vec3f,st:vec2f,sailNo:vec2f,
    frontFace:bool,shade:f32,late:f32,palette:texture_2d_array<f32>,tiles:sampler,
    swatch:texture_2d<f32>,cs:sampler,sailPrint:texture_2d<f32>,prints:sampler)->mat3x3f{
  var n=n0;
  if(st.x<-.5){
    var color=select(vec3f(.889,.134,.054),vec3f(.067,.692,.374),abs(st.y-1.)<.4);
    if(st.y>1.7&&st.x< -2.86){color=vec3f(.916,.857,.737);}
    color*=.693+.43*abs(dot(sun,n))*(.573+.427*shade);
    return mat3x3f(color,n,vec3f(0.));
  }
  let panel=textureSample(sailPrint,prints,st).rgb;
  let cloth=st*vec2f(3.08,4.48);
  let fiber=textureSample(palette,tiles,cloth*vec2f(1.93,1.14),31).rgb-.5;
  let taffeta=textureSample(swatch,cs,cloth*19.74).g-.465;
  // Small diagonal puckers complement the actual curved and twisting
  // surface. Keep the thread pitch in the rest frame as the leech flaps.
  let bias=vec2f(cloth.x-.427*cloth.y,cloth.x*.427+cloth.y);
  let folds=textureSample(palette,tiles,bias*vec2f(.541,3.68)+.038*fiber.xy,31).r-.5;
  let height=panel.r+.277*folds+.184*fiber.b+.059*taffeta;
  n=actorNormal(world,n,height,.0031);
  let face=dot(n,sun);
  let front=max(.0,face);
  let back=max(.0,-face);
  let through=(.71+.29*panel.r)*(.43+.57*shade);
  let shimmer=max(0.,dot(sun,-v));
  let sky=mix(vec3f(.661,.689,.747),vec3f(.609,.642,.727),late);
  let heat=mix(vec3f(.462,.431,.371),vec3f(.593,.393,.185),late);
  let sunlit=heat*(front*shade+.839*back*through);
  let tone=mix(vec3f(.978,.942,.901),vec3f(1.,.969,.932),.641*panel.r);
  let scatter=.052*pow(shimmer,7.)+.046*(1.-abs(dot(n,v)));
  var pigment=tone;
  pigment*=.189+.853*panel.r+.039*fiber.y+.063*folds+.135*taffeta;
  var stamp=panel.gb;
  // Port and starboard numbers lie on staggered panels. Sample just
  // the pigment of the selected numeral from the spare atlas corner.
  let p=cloth-vec2f(.048,.078);
  let inkDx=dpdx(st);
  let inkDy=dpdy(st);
  if(p.y>1.436&&p.y<2.356&&abs(p.x-.895)<.321){
    let reverse=p.y>1.891;
    var d=p-(select(vec2f(.889,1.483),vec2f(.901,1.941),reverse));
    if(reverse){d.x=-d.x;}
    let right=step(.0,d.x);
    let digit=mix(sailNo.x,sailNo.y,right);
    let side=step(5.,digit);
    var x=1.559+.311*(digit-5.*side);
    let at=vec2f(x+.048,2.983+.078)+d-vec2f(right*.29-.145,0.);
    let orient=vec2f(select(1.,-1.,reverse),1.);
    var ink=textureSampleGrad(sailPrint,prints,at/vec2f(3.08,4.48),orient*inkDx,orient*inkDy).gb;
    let k=mix(ink.x,ink.y,side)*(1.-smoothstep(.125,.142,abs(d.x-.29*right+.145)));
    stamp=select(vec2f(k,.0),vec2f(.0,k),reverse);
  }
  let marks=select(stamp.yx,stamp.xy,frontFace);
  var ink=saturate(marks.x+(.331+.193*back)*marks.y*through);
  pigment=mix(pigment,pigment*vec3f(.086,.106,.14),ink);
  return mat3x3f(pigment*(sunlit+scatter),n,pigment*sky);
}`,[actorNormal]);

function paint(src,cloth){
  const m=actorSurface(src),u=src.uniforms;
  m.campusDisplay=true;
  const p=positionWorld,view=cameraPosition.sub(p).normalize();
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(p,1));
  const axis=varying(modelWorldMatrix.mul(vec4(attribute('normal','vec3'),0)).xyz).normalize();
  const n=axis.dot(view).lessThan(0).select(axis.negate(),axis);
  const palette=texture(u.palette.value),swatch=texture(u.swatch.value),sheet=texture(u.sailPrint.value);
  const maps=[palette,sampler(palette),swatch,sampler(swatch),sheet,sampler(sheet)];
  const sun=live(u.sun);
  if(cloth){
    return litActor(m,u,n,shade=>{
      const mat=fabric(n,view,sun,p,uv(),live(u.sailNo),frontFacing,shade,lowSun(u),...maps);
      const color=mat.element(0).add(mat.element(2).mul(probe(u,mat.element(1),p).sqrt()));
      // The original sail is backlit without a directional lamp bias.
      return fogged(u,color,vec3(0))
    })
  }
  const toHull=live(u.toHull),boat=varying(toHull.mul(vec4(p,1)).xyz);
  const id=attribute('tile','float').add(.5).floor(),base=attribute('tint','vec3');
  return litActor(m,u,n,visibility=>Fn(()=>{
    const close=cameraPosition.sub(p).length().lessThanEqual(35);
    const result=vec3(0).toVar();
    If(close,()=>{
      const mat=finish(id,base,positionGeometry,uv(),p,n,boat,live(u.time),toHull.mul(vec4(sun,0)).xyz,
        live(u.trim),live(u.shoes),live(u.onSheet),live(u.onTiller),...maps).toVar();
      const normal=mat.element(1).xyz,shade=visibility.mul(mat.element(1).w);
      const reflectivity=mat.element(0).w,brdf=mat.element(2).xyz;
      const paint=surfaceLight(u,mat.element(0).xyz,normal,shade,brdf.x,brdf.y,brdf.z,p,cameraPosition,float(0)).toVar();
      If(reflectivity.greaterThan(0),()=>{
        const rim=normal.dot(view).max(0).oneMinus().pow(5);
        const r=view.negate().reflect(normal);
        const reflected=mix(vec3(.083,.201,.262),reflectionSky(u,r),r.y.smoothstep(-.187,.133));
        const factor=reflectivity.mul(rim.mul(.613).add(.574)).mul(shade.mul(.33).add(.67));
        paint.assign(mix(paint,reflected,factor).add(vec3(.09,.112,.123).mul(rim).mul(reflectivity).mul(shade)))
      });
      result.assign(fogged(u,paint,normal))
    }).Else(()=>{
      result.assign(fogged(u,lit(u,base,n,visibility),vec3(0)))
    });
    return result
  })())
}

const foam=wgslFn(`
fn foam(along:vec4f,wash:vec3f,sun:vec3f,eye:vec3f,palette:texture_2d_array<f32>,tiles:sampler)->vec4f{
  let t=wash.x;
  let speed=wash.y;
  let uv=along.zw;
  let noise=textureSample(palette,tiles,uv*.803+vec2f(-.074,.029)*t,31).gr-.5;
  let stir=.46*sin(42.*along.y-4.6*t+3.5*noise.x)+noise.x+.47*noise.y;
  let z=along.y;
  let back=z+1.698;
  let lateral=abs(along.x-.427*wash.z+.053*stir);
  let full=max(.0,1.-.309*(z-.13)*(z-.13));
  let edge=lateral-sqrt(full)*(.47+.159*smoothstep(-1.33,-.14,z));
  let lengthwise=smoothstep(-1.886,-1.446,z)*(1.-smoothstep(1.46,1.963,z));
  let shade=.623*lengthwise*(1.-smoothstep(-.043,.313,edge));
  let shoulder=lengthwise*(1.-smoothstep(.015,.197,abs(edge-.114)));
  let wave=lateral-(.354*back+.101);
  let cover=smoothstep(.21,1.62,back)*(1.-smoothstep(3.443,7.192,back));
  let crest=(1.-smoothstep(.0,.202,abs(wave)))*cover;
  let jet=smoothstep(1.49,1.981,z)*(1.-smoothstep(1.923,4.982,z));
  let keel=1.-smoothstep(.0,.46,abs(lateral-.13*(z-1.59)));
  let bright=shoulder*(.048+.27*speed)+speed*(.173*crest+.231*jet*keel);
  let foam=bright*clamp(.594+.614*stir,.12,1.2);
  let weight=foam+shade;
  let light=smoothstep(.27,.62,sun.y);
  let color=mix(vec3f(.874,.852,.763),vec3f(.894,.952,.984),light);
  let result=mix(vec3f(.017,.077,.091),color,foam/max(.001,weight));
  let reach=1.-smoothstep(36.,63.,length(eye.xz-uv));
  return vec4f(result,min(.684,weight)*reach);
}`);

function wash(src){
  const m=actorSurface(src),u=src.uniforms;
  const aft=modelWorldMatrix.element(2).xz.normalize();
  const xz=modelWorldMatrix.element(3).xz.add(vec2(aft.y,aft.x.negate()).mul(positionGeometry.x)).add(aft.mul(positionGeometry.z));
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(xz.x,.0164,xz.y,1));
  m.maskNode=cameraPosition.y.greaterThanEqual(0);
  const pos=varying(vec4(positionGeometry.xz,xz)),palette=texture(u.palette.value);
  const water=foam(pos,live(u.wash),live(u.sun),cameraPosition,palette,sampler(palette));
  m.campusDisplay=true;
  m.colorNode=fogged(u,water.rgb,vec3(0),vec3(0),vec3(pos.z,0,pos.w));
  m.opacityNode=water.a;
  return m
}

export function dinghy(src){
  const u=src.uniforms;
  if(u.wash)return wash(src);
  return paint(src,src.fragmentShader.includes('uniform vec2 sailNo'))
}
