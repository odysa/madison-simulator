import * as T from 'three';
import {common,material,relief} from './light.js';
import {physicallyBased} from './surface.js';

const local=`
uniform mat4 toHull;
uniform vec4 trim;
uniform vec4 shoes;
uniform vec3 onSheet,onTiller;
uniform sampler2D sailPrint,swatch;
varying vec3 world,norm,boat;
varying vec2 st;
`;
const hullVertex=local+`
attribute float tile;
attribute vec3 tint;
varying float finish;
varying vec3 paint,rest;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  world=p.xyz;norm=mat3(modelMatrix)*normal;
  boat=(toHull*p).xyz;
  paint=tint;st=uv;finish=tile;rest=position;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const hullFragment=common+physicallyBased+relief+local+`
varying float finish;
varying vec3 paint,rest;

// Project the active rig into hull space. A moving mast, translucent
// mainsail and the sailor darken the well without forcing a redraw of
// the complete world shadow map for every adjustment of the helm.
float rigShade(vec3 pos,bool inWell){
  if(pos.y>.94)return 1.;
  vec3 s=mat3(toHull)*sun;
  vec3 o=pos-vec3(0.,.928,-1.135);
  vec2 fore=trim.xy,crossSail=vec2(fore.y,-fore.x);
  float across=dot(crossSail,s.xz);
  float t=-dot(crossSail,o.xz)/(abs(across)>.0001?across:.0001);
  vec3 cut=o+s*t;
  float x=dot(cut.xz,fore),h=cut.y-.218*x;
  float edge=min(min(x,2.882-.622*h-x),min(h,4.316-h));
  float penumbra=.023+clamp(t*.011,0.,.1);
  float trans=smoothstep(-penumbra,penumbra,edge)*step(.0,t)*smoothstep(.008,.06,abs(across));
  float shade=1.-.673*trans;
  // Hold the shadow of the spar even when the sheet is loose.
  vec2 pole=pos.xz+vec2(0.,1.174);
  float a=max(.0,-dot(s.xz,pole)/max(.02,dot(s.xz,s.xz)));
  float gap=length(pole+s.xz*a);
  shade*=1.-.871*(1.-smoothstep(.027,.061,gap))*step(.42,pos.y+a*s.y);
  if(pos.y<.52&&s.y>.0){
    vec2 crew=vec2(.618*trim.z,.603);
    float dy=max(.09,s.y);
    vec2 q=pos.xz+s.xz*max(.0,.63-pos.y)/dy-crew;
    vec2 r=pos.xz+s.xz*max(.0,.95-pos.y)/dy-crew;
    vec2 d=r-q;
    float gapBody=length(q-d*clamp(dot(q,d)/max(.001,dot(d,d)),-1.,0.));
    shade*=.14+.86*smoothstep(.137,.251,gapBody);
    if(inWell&&pos.y<.409&&abs(pos.x)<.49&&pos.z>-.932&&pos.z<1.475){
      // Cast the coamings onto the well. The sides taper toward the bow,
      // so a low sun catches one wall while the other stays in shade.
      vec2 rim=pos.xz+s.xz*(.437-pos.y)/dy;
      float halfWidth=.461-.071*pow(max(.0,.212-rim.y),2.)-.045*pow(max(.0,rim.y-.212),2.);
      float clearEdge=min(halfWidth-abs(rim.x),min(rim.y+.924,1.469-rim.y));
      float spill=.23+.77*smoothstep(-.023,.031,clearEdge);
      shade*=mix(spill,1.,smoothstep(.322,.409,pos.y));
    }
    vec2 a=pos.xz+s.xz*max(.0,.353-pos.y)/dy;
    float plank=max(abs(a.y+.068)-.085,abs(a.x)-.439);
    float trunk=max(abs(a.x)-.066,abs(a.y+.16)-.477);
    shade*=1.-.829*(1.-smoothstep(-.013,.027,min(plank,trunk)))*(1.-smoothstep(.19,.342,pos.y));
  }
  return shade;
}
float thread(float stripe){
  float fade=1.-smoothstep(.21,.78,fwidth(stripe));
  return .5+.5*fade*cos(6.283185*stripe);
}
void main(){
  vec3 v=normalize(cameraPosition-world),n=normalize(norm);
  if(dot(n,v)<0.)n=-n;
  float id=floor(finish+.5),rough=.612,gloss=.23,reflectivity=0.;
  float shade=visibility(world,n);
  vec3 color=paint;
  if(distance(world,cameraPosition)>35.){
    gl_FragColor=vec4(fogged(lit(color,n,shade),world),1.);
    return;
  }
  // Grain and fibers belong to their part, even while the rudder
  // swings underneath the tiller or the crew crosses the cockpit.
  vec2 uv=rest.xz+vec2(.813,.342)*rest.y;
  vec3 wear=tex(31.,uv*vec2(.73,.38)).rgb-.5;
  float ao=1.;
  if(id==1.||id==2.||id==9.||id==10.){
    bool molded=id==1.||id==9.;
    rough=(molded?.344:.58)+.183*wear.g;
    gloss=molded?.84:.345;
    reflectivity=molded?.113:.047;
    float surface=wear.b+.329*tex(31.,uv*3.39).r;
    color*=.979+.073*wear.r;
    if(id==2.||id==10.){
      vec2 q=vec2(uv.x+uv.y,uv.x-uv.y)*83.;
      float raised=thread(q.x)*thread(q.y);
      surface+=.532*raised;
      color*=.944+.162*raised;
    }
    n=surfaceNormal(world,n,surface,.000378);
    if(id==9.){
      float wet=1.-smoothstep(-.011,.111,world.y-.023*wear.x);
      color*=1.-.209*wet;
      reflectivity+=.206*wet;
      // Narrow broken glints travel with the lake while the grain and
      // wear stay on the hull. Keep the band clear of the nameplate.
      if(world.y<.29){
        vec2 q=world.xz*vec2(1.71,1.353)+time*vec2(-.041,.032);
        float patina=tex(31.,q+.113*world.y).r;
        float wave=.533*patina+.391*sin(5.*q.y+3.*q.x+1.23*time)+.127*sin(17.*q.x-2.3*time);
        float shine=smoothstep(.49,.846,wave+world.y*.384);
        color+=vec3(.109,.122,.164)*shine*(1.-smoothstep(.04,.29,world.y));
        rough=mix(rough,.254,wet);
      }
      // The launch name is part of the shared cloth drawing.
      vec2 name=vec2((boat.z+1.084)*1.323,(boat.y-.305)*4.737);
      if(boat.x>0.)name.x=-name.x;
      vec2 stamp=vec2(.806,.862)+vec2(.342,.115)*name;
      if(max(abs(name.x),abs(name.y))<.5){
        float ink=texture2D(sailPrint,stamp).g;
        color=mix(color,vec3(.056,.079,.146),ink*.94);
      }
    }else{
      float inside=(1.-smoothstep(.079,.439,boat.y))*(1.-smoothstep(.37,.49,abs(boat.x)));
      ao*=1.-.237*inside;
      if(boat.z>.31&&boat.z<1.03){
        vec2 seat=(boat.xz-vec2(.621*trim.z,.646))*vec2(.87,1.);
        float seated=smoothstep(.34,.63,abs(trim.z));
        ao*=1.-.55*(1.-smoothstep(.086,.221,length(seat)))*seated*smoothstep(.21,.41,boat.y);
      }
      color+=vec3(.046,.019,.005)*inside;
      float ring=abs(length(boat.xz+vec2(0.,1.18))-.08);
      ao*=1.-.47*(1.-smoothstep(.0,.047,ring))*(1.-smoothstep(.47,.65,boat.y));
      if(id==10.){
        float span=abs(boat.x);
        float web=max(abs(span-.232)-.02,abs(boat.z-.686)-.581);
        float foot=max(span-.053,abs(boat.z+.117)-.677);
        vec2 nearRope=(boat.xz-vec2(.012,1.178))*vec2(.957,.751);
        float coil=abs(length(nearRope)-.093)-.014;
        ao*=.731+.269*smoothstep(-.01,.093,min(web,foot));
        ao*=.621+.379*smoothstep(-.006,.037,coil);
        vec2 a=(boat.xz-shoes.xy)*vec2(.625,1.);
        vec2 b=(boat.xz-shoes.zw)*vec2(.625,1.);
        float underFoot=min(dot(a,a),dot(b,b));
        float footing=.296+.704*smoothstep(.456,.66,abs(trim.z));
        ao*=1.-.688*footing*(1.-smoothstep(.0011,.0168,underFoot));
        float wall=min(boat.z+.932,1.474-boat.z);
        ao*=.61+.39*smoothstep(.0,.144,wall);
      }else if(abs(boat.z+.931)<.04){
        vec2 center=vec2(abs(boat.x)-.159,boat.y-.269);
        float recess=abs(length(center)-.104);
        ao*=.519+.481*smoothstep(.0,.026,recess+abs(boat.z+.931));
      }
    }
  }else if(id==3.||id==11.){
    bool polished=id==11.;
    float brushing=texture2D(swatch,vec2(st.x*3.,st.y*.628)).b;
    color*=.852+.102*brushing+.061*wear.r;
    gloss=polished?1.6:1.09;
    rough=polished?.222:.307+brushing*.056;
    reflectivity=polished?.702:.429;
  }else if(id==4.){
    color*=1.+.103*wear.g;
    rough=.497;gloss=.219;
  }else if(id==5.){
    vec2 g=vec2(rest.x+rest.y,.063*rest.z);
    vec3 fiber=tex(31.,g*7.32).rgb;
    float grain=thread(143.*g.x+1.87*fiber.g);
    color*=.752+.263*fiber.r+.225*grain;
    rough=.314;gloss=.756;reflectivity=.133;
  }else if(id==6.){
    float u=thread(2.*st.x+st.y*26.);
    float v1=thread(2.*st.x-st.y*36.);
    float tracer=smoothstep(.61,.89,u)*smoothstep(.7,.93,v1);
    color=mix(color,vec3(.873,.864,.792),tracer*.781);
    color*=.803+.25*u+.162*v1;
    rough=.659;gloss=.137;
  }else if(id==7.||id==8.){
    vec2 weave=texture2D(swatch,uv*26.).rg;
    color*=.853+weave.g*.293;
    rough=.761;gloss=.157;
  }
  if(id!=8.)shade*=rigShade(boat,id==1.||id==2.||id==10.);
  if((id==3.||id==4.||id==6.||id==12.)&&boat.y>.41&&boat.y<.91){
    float gap=min(length(boat-onSheet),length(boat-onTiller));
    float grab=smoothstep(.33,.62,abs(trim.z))*(1.-smoothstep(.039,.104,gap));
    ao*=1.-.562*grab;
    shade*=1.-.779*grab;
  }
  float rim=pow5(1.-max(.0,dot(n,v)));
  vec3 result=daylight(color,n,world,shade,rough,ao,gloss);
  if(reflectivity>.0){
    vec3 r=reflect(-v,n);
    vec3 reflected=mix(vec3(.083,.201,.262),skybox(r),smoothstep(-.187,.133,r.y));
    float factor=reflectivity*(.574+.613*rim)*(.67+.33*shade);
    result=mix(result,reflected,factor);
    result+=vec3(.09,.112,.123)*rim*reflectivity*shade;
  }
  gl_FragColor=vec4(fogged(result,world),1.);
}`;

const sailVertex=local+`
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  world=p.xyz;norm=mat3(modelMatrix)*normal;
  boat=position;st=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}`;
const sailFragment=common+relief+local+`
uniform vec2 sailNo;
void main(){
  vec3 n=normalize(norm),v=normalize(cameraPosition-world);
  if(dot(n,v)<0.)n=-n;
  float shade=visibility(world,n);
  if(st.x<-.5){
    vec3 color=abs(st.y-1.)<.4?vec3(.067,.692,.374):vec3(.889,.134,.054);
    if(st.y>1.7&&st.x<-2.86)color=vec3(.916,.857,.737);
    color*=.693+.43*abs(dot(sun,n))*(.573+.427*shade);
    gl_FragColor=vec4(fogged(color,world),1.);
    return;
  }
  vec3 panel=texture2D(sailPrint,st).rgb;
  vec2 cloth=st*vec2(3.08,4.48);
  vec3 fiber=tex(31.,cloth*vec2(1.93,1.14)).rgb-.5;
  float taffeta=texture2D(swatch,cloth*19.74).g-.465;
  // Small diagonal puckers complement the actual curved and twisting
  // surface. Keep the thread pitch in the rest frame as the leech flaps.
  vec2 bias=vec2(cloth.x-.427*cloth.y,cloth.x*.427+cloth.y);
  float folds=tex(31.,bias*vec2(.541,3.68)+.038*fiber.xy).r-.5;
  float height=panel.r+.277*folds+.184*fiber.b+.059*taffeta;
  n=surfaceNormal(world,n,height,.0031);
  float face=dot(n,sun),front=max(.0,face),back=max(.0,-face),late=lowSun();
  float through=(.71+.29*panel.r)*(.43+.57*shade);
  float shimmer=max(0.,dot(sun,-v));
  vec3 sky=mix(vec3(.661,.689,.747),vec3(.609,.642,.727),late);
  vec3 heat=mix(vec3(.462,.431,.371),vec3(.593,.393,.185),late);
  vec3 sunlit=heat*(front*shade+.839*back*through);
  vec3 tone=mix(vec3(.978,.942,.901),vec3(1.,.969,.932),.641*panel.r);
  float scatter=.052*pow(shimmer,7.)+.046*(1.-abs(dot(n,v)));
  vec3 base=tone*(sky*sqrt(indirectLight(world,n))+sunlit+scatter);
  base*=.189+.853*panel.r+.039*fiber.y+.063*folds+.135*taffeta;
  vec2 stamp=panel.gb;
  // Port and starboard numbers lie on staggered panels. Sample just
  // the pigment of the selected numeral from the spare atlas corner.
  vec2 p=cloth-vec2(.048,.078);
  vec2 inkDx=dFdx(st),inkDy=dFdy(st);
  if(p.y>1.436&&p.y<2.356&&abs(p.x-.895)<.321){
    bool reverse=p.y>1.891;
    vec2 d=p-(reverse?vec2(.901,1.941):vec2(.889,1.483));
    if(reverse)d.x=-d.x;
    float right=step(.0,d.x);
    float digit=mix(sailNo.x,sailNo.y,right);
    float side=step(5.,digit);
    float x=1.559+.311*(digit-5.*side);
    vec2 at=vec2(x+.048,2.983+.078)+d-vec2(right*.29-.145,0.);
    vec2 orient=vec2(reverse?-1.:1.,1.);
    vec2 ink=textureGrad(sailPrint,at/vec2(3.08,4.48),orient*inkDx,orient*inkDy).gb;
    float k=mix(ink.x,ink.y,side)*(1.-smoothstep(.125,.142,abs(d.x-.29*right+.145)));
    stamp=reverse?vec2(.0,k):vec2(k,.0);
  }
  vec2 marks=gl_FrontFacing?stamp.xy:stamp.yx;
  float ink=sat(marks.x+(.331+.193*back)*marks.y*through);
  vec3 color=mix(base,base*vec3(.086,.106,.14),ink);
  gl_FragColor=vec4(fogged(color,world),1.);
}`;

export function marineMaterials(light,kit){
  const u={...light.u,toHull:{value:new T.Matrix4()},trim:{value:new T.Vector4()},
    sailPrint:{value:kit.print},swatch:{value:kit.swatch},
    sailNo:{value:new T.Vector2(2,7)},
    shoes:{value:null},onSheet:{value:null},onTiller:{value:null}};
  const shell=material(u,hullVertex,hullFragment);
  const cloth=material(u,sailVertex,sailFragment);
  shell.name='Gelcoat, brightwork and running rigging';
  cloth.name='Backlit sailcloth and telltales';
  return {shell,cloth,u}
}

// In a group, only the local wake owns the four tracked stamps in the
// lake. Give nearby visiting boats their own narrow strip of broken water
// without adding a per-sailor loop to every pixel of Lake Mendota.
export function visitorWash(u,kit){
  if(!kit.wash){
    const geo=kit.wash=new T.BufferGeometry();
    const pos=[],cells=[];
    for(const [width,z] of [[.683,-2.05],[1.118,-.81],[1.85,1.92],[3.182,5.95]]){
      const k=pos.length/3;
      pos.push(-width,0,z,width,0,z);
      if(k)cells.push(k-2,k,k-1,k-1,k,k+1)
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setIndex(cells);
    geo.boundingSphere=new T.Sphere(new T.Vector3(),6.89)
  }
  const uniforms={palette:u.palette,sun:u.sun,wash:{value:new T.Vector3()}};
  const finish=material(uniforms,`
    varying vec4 along;
    void main(){
      vec2 aft=normalize(modelMatrix[2].xz);
      vec2 xz=modelMatrix[3].xz+vec2(aft.y,-aft.x)*position.x+aft*position.z;
      along=vec4(position.xz,xz);
      gl_Position=projectionMatrix*viewMatrix*vec4(xz.x,.0164,xz.y,1.);
    }`,`
    precision highp sampler2DArray;
    uniform sampler2DArray palette;
    uniform vec3 wash,sun;
    varying vec4 along;
    void main(){
      if(cameraPosition.y<.0)discard;
      float t=wash.x,speed=wash.y;
      vec2 uv=along.zw;
      vec2 noise=texture(palette,vec3(uv*.803+vec2(-.074,.029)*t,31.)).gr-.5;
      float stir=.46*sin(42.*along.y-4.6*t+3.5*noise.x)+noise.x+.47*noise.y;
      float z=along.y,back=z+1.698;
      float lateral=abs(along.x-.427*wash.z+.053*stir);
      float full=max(.0,1.-.309*(z-.13)*(z-.13));
      float edge=lateral-sqrt(full)*(.47+.159*smoothstep(-1.33,-.14,z));
      float lengthwise=smoothstep(-1.886,-1.446,z)*(1.-smoothstep(1.46,1.963,z));
      float shade=.623*lengthwise*(1.-smoothstep(-.043,.313,edge));
      float shoulder=lengthwise*(1.-smoothstep(.015,.197,abs(edge-.114)));
      float wave=lateral-(.354*back+.101);
      float cover=smoothstep(.21,1.62,back)*(1.-smoothstep(3.443,7.192,back));
      float crest=(1.-smoothstep(.0,.202,abs(wave)))*cover;
      float jet=smoothstep(1.49,1.981,z)*(1.-smoothstep(1.923,4.982,z));
      float keel=1.-smoothstep(.0,.46,abs(lateral-.13*(z-1.59)));
      float bright=shoulder*(.048+.27*speed)+speed*(.173*crest+.231*jet*keel);
      float foam=bright*clamp(.594+.614*stir,.12,1.2);
      float weight=foam+shade;
      float light=smoothstep(.27,.62,sun.y);
      vec3 color=mix(vec3(.874,.852,.763),vec3(.894,.952,.984),light);
      vec3 result=mix(vec3(.017,.077,.091),color,foam/max(.001,weight));
      float reach=1.-smoothstep(36.,63.,length(cameraPosition.xz-uv));
      gl_FragColor=vec4(result,min(.684,weight)*reach);
    }`,{transparent:true,depthWrite:false,side:T.FrontSide});
  const patch=new T.Mesh(kit.wash,finish);
  patch.name='Dinghy ripple and contact shade';
  patch.renderOrder=47;
  return patch
}
