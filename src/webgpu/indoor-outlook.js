// Survey proxies for the area outside each window, from the original
// room builders. Use their own depth range, sky orientation and sun masks.
import {attribute,bool,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,
  positionGeometry,uniform,uv,vec4,wgslFn} from 'three/tsl';
import {live,pair,skyPair,roomMaterial,roomMath,optionalAtlas} from './indoor-shared.js';
import {armoryOutlook} from './indoor-armory-view.js';
import {farVertex,windowBoats,windowTrees,streets} from './indoor-window.js';

const along=wgslFn(`
fn windowAlong(along:vec3f,cameraPosition:vec3f,sundir:vec3f,late:f32,seconds:f32,bank:texture_2d<f32>,
  bankSampler:sampler,specimens:texture_2d<f32>,specimensSampler:sampler,skyDomeEnabled:bool,
  panorama:texture_2d<f32>,panoramaSampler:sampler)->vec4f{
  let d=normalize(along);
  let bearing=.5+atan2(d.x,-d.z)*.1591549431;
  let field=textureSample(bank,bankSampler,vec2f(bearing,.5)).rgb;
  let coarse=sin(1367.*bearing)+.716*cos(4865.*bearing)+.441*sin(8149.*bearing);
  let top=field.r*.088496+coarse*.00109;
  let bottom=-field.b*.02672;
  let air=daylight(d,sundir,late,seconds,skyDomeEnabled,panorama,panoramaSampler);
  var view=air;
  if(d.y<bottom+.002){
    let path=min(7200.,cameraPosition.y/max(.0007,-d.y));
    let p=d.xz*path+cameraPosition.xz;
    let phase=seconds*vec2f(.072,.145);
    let f=ripple(p*vec2f(.017,.062)-phase*.134,specimens,specimensSampler);
    let g=ripple(p*vec2f(.047,.138)+phase*.16,specimens,specimensSampler);
    let n=.74*f+.56*g+.039*sin(p.y*3.4+f*41.+seconds);
    let sky=daylight(normalize(vec3f(d.x,-d.y+n*.553+.142,d.z)),sundir,late,seconds,skyDomeEnabled,
      panorama,panoramaSampler);
    let fresnel=sat(.387-.84*d.y+n*1.27);
    let deep=mix(vec3f(.105,.303,.369),vec3f(.206,.332,.344),late);
    var water=mix(sky*.767,deep,fresnel);
    water+=vec3f(.651,.722,.69)*pow(sat(n*3.28),3.);
    water=mix(water,air,.25*smoothstep(117.,1321.,path));
    view=mix(view,water,1.-smoothstep(bottom-.0009,bottom+.0001,d.y));
  }
  if(d.y<top+.0017&&d.y>bottom-.0016){
    let wood=1.-smoothstep(bottom,top,d.y);
    let chroma=.012*coarse;
    var color=mix(vec3f(.284,.344,.364),vec3f(.215,.282,.254),wood)+chroma;
    color=mix(color,air,.232+.471*field.g);
    let edge=smoothstep(bottom-.0013,bottom,d.y)*(1.-smoothstep(top,top+.0017,d.y));
    view=mix(view,color,edge);
  }
  return vec4f(min(vec3f(1.),view*1.114+vec3f(.042,.057,.076)),1.);
}
${roomMath}
fn daylight(d:vec3f,sundir:vec3f,late:f32,seconds:f32,skyDomeEnabled:bool,panorama:texture_2d<f32>,
  panoramaSampler:sampler)->vec3f{
  let a=atan2(d.x,-d.z)*.1591549431;
  let h=atan2(max(0.,d.y)*mix(1.469,.7159,late),max(.00001,length(d.xz)))*.63661977;
  var c:vec3f;
  if(skyDomeEnabled){
    let u=a+mix(.247748,-.07816840,late);
    let drift=.0043*sin(seconds*.0048)*(1.-smoothstep(.48,.941,dot(d,sundir)));
    c=textureSampleLevel(panorama,panoramaSampler,vec2f(u+drift,h),.47).rgb;
    c*=mix(vec3f(1.,1.012,1.),vec3f(.887,1.013,1.058),1.-smoothstep(.52,.91,c.r));
  }else{
    c=mix(vec3f(.753,.829,.923),vec3f(.27,.561,.809),smoothstep(.03,.61,h));
  }
  let haze=mix(vec3f(.821,.892,.967),vec3f(.996,.84,.681),late);
  c=mix(c,haze,.381*(1.-smoothstep(0.,.131,h)));
  let side=sat(dot(d,sundir));
  c+=vec3f(.297,.229,.137)*pow(side,51.);
  c+=vec3f(.963,.813,.528)*pow(side,819.);
  return c;
}

fn ripple(uv:vec2f,specimens:texture_2d<f32>,specimensSampler:sampler)->f32{
  return textureSample(specimens,specimensSampler,(vec2f(1.008,.008)+fract(uv)*.984)*vec2f(.25,.5)).g-.592;
}
`);
const terrace=wgslFn(`
fn windowTerrace(p:vec3f,normalWS:vec3f,base:vec3f,q:vec2f,layer:f32,cameraPosition:vec3f,sundir:vec3f,late:f32,
  specimens:texture_2d<f32>,specimensSampler:sampler,shadowSheet:texture_2d<f32>,shadowSheetSampler:sampler,
  gardenEnabled:bool,garden:texture_2d_array<f32>,gardenSampler:sampler)->vec4f{
  let id=i32(floor(layer+.5));
  var col=base;
  let V=normalize(cameraPosition-p);var N=normalize(normalWS);
  if(dot(V,N)<0.){N=-N;}
  let dist=length(p-cameraPosition);
  let coord=(p.xz+vec2f(25.,0.))/vec2f(160.,76.);
  let shadows=textureSample(shadowSheet,shadowSheetSampler,clamp(coord,vec2f(0.),vec2f(1.)));
  let cutout=(id>=72&&id<=75)||(id>=40&&id<=43);
  if(cutout){
    if(gardenEnabled){
      let cut=textureSampleBias(garden,gardenSampler,q,id,-.48);
      if(cut.a<.334){discard;}
      col*=cut.rgb/cut.a;
    }else{
      if(length(q-.5)>.429){discard;}
    }
  }else if(id==30||id==31||id==32){
    if(stampEdge(layer,q,fwidth(q.x))<0.){discard;}
  }else if(id>=200&&id<=207){
    let u=p.xz;
    let grime=scan(u*.431,vec2f(1,0),specimens,specimensSampler);
    if(id==207){
      let turf=col*vec3f(.559,.633,.386)*(.371+.829*grime);
      let soil=vec3f(.257,.198,.114)*(.544+.718*grime);
      let stone=vec3f(.767,.718,.625)*(.699+.387*grime);
      let cover=select(shadows.a,1.,p.x<71.39||p.x>134.97||p.z>75.98);
      col=mix(mix(stone,soil,smoothstep(.09,.39,cover)),turf,smoothstep(.54,.927,cover));
    }else if(id==206){
      let m=fract(q);
      col*=.886+.211*grime;
      if(m.x>.162&&m.x<.91&&m.y>.28&&m.y<.831){col=vec3f(.26,.31,.32);}
    }else{
      let f=fract(mat2x2f(.997,-.017,.017,.997)*u/1.817);
      let joint=abs(f-.5);
      let line=smoothstep(.491,.498,max(joint.x,joint.y));
      col*=vec3f(.847,.816,.763)*(.676+.486*grime)*(1.-.153*line);
    }
  }else if(id==11){
    let u=vec2f(q.x*2.,p.y*.318);
    let grain=scan(u,vec2f(2,0),specimens,specimensSampler).r;
    let stripe=scan(u.yx*vec2f(.681,2.32),vec2f(0,0),specimens,specimensSampler).g;
    col=vec3f(.35,.29,.229)*(.072+grain*.931+stripe*.688);
  }else if(id==18||id==19||(id<=-13&&id>=-15)||id==-1){
    let f=abs(fract(q)-.5);
    let glaze=mix(vec3f(.226,.267,.241),vec3f(.52,.612,.707),sat(reflect(-V,N).y+.24));
    col=mix(glaze,vec3f(.176,.176,.132),smoothstep(.412,.475,max(f.x,f.y)));
  }else if(id<0||id==46){
    let weather=scan(vec2f(p.x+p.z,p.y)*.242,vec2f(1,0),specimens,specimensSampler).g;
    if(id==-33||id==-34||id==-41){col*=vec3f(.626,.411,.319);}
    if(id==-36||id==-9||id==46){col*=vec3f(.843,.824,.796);}
    col*=.717+.427*weather;
  }
  let edge=abs(coord-.5);
  let inside=1.-smoothstep(.492,.5,max(edge.x,edge.y));
  var sh=mix(1.,mix(shadows.r,shadows.g,late),inside);
  let ao=1.-(1.-shadows.b)*(.738*inside);
  var direct=max(dot(N,sundir),0.);
  if(cutout){direct=max(.45,direct);}
  if(p.y<7.7&&p.z>0.){
    let old=facing(p,vec2f(-8.,57.),vec2f(28.,79.),19.8,sundir);
    let lounge=facing(p,vec2f(26.17,39.84),vec2f(69.55,54.33),8.493,sundir);
    let wing=facing(p,vec2f(32.41,51.663),vec2f(63.64,68.),19.11,sundir);
    let roof=facing(p,vec2f(20.567,7.967),vec2f(32.125,13.89),8.173,sundir);
    let cover=max(max(old,lounge),max(wing,roof));
    sh*=1.-.87*cover;
    if(id==207&&p.x<126.){sh*=.676+.324*smoothstep(.388,.804,scan(p.xz*.087,vec2f(1,0),specimens,specimensSampler).g);}
    sh*=.581+.419*smoothstep(.066,.516,scan(p.xz*.189,vec2f(2,0),specimens,specimensSampler).r);
  }
  let sun=mix(vec3f(.787,.671,.527),vec3f(.994,.626,.375),late);
  let air=mix(vec3f(.661,.693,.759),vec3f(.611,.598,.579),late);
  col*=air*(.852+.134*N.y)+sun*sh*direct;
  col*=ao;
  col+=mix(vec3f(.024,.035,.052),vec3f(.047,.035,.025),late)+
  sun*.117*pow(max(0.,dot(reflect(-V,N),sundir)),54.)*sh;
  let haze=mix(vec3f(.749,.832,.931),vec3f(.878,.792,.676),late);
  return vec4f(mix(col*1.117,haze,min(.616,.00149*dist)),1.);
}
${roomMath}
fn stampEdge(id:f32,uv:vec2f,footprint:f32)->f32{
  let q=uv-.5;
  let radius=length(q);
  if(id>31.5){
    let net=abs(fract(vec2f(q.x+q.y,q.x-q.y)*34.)-.5);
    var mesh=max(net.x,net.y)-.357;
    mesh+=smoothstep(.0032,.0088,footprint)*.373;
    if(radius>.454){mesh=1.;}
    return min(mesh,.5-radius);
  }
  let count=select(22.,16.,id>30.5);
  let rays=atan2(q.y,q.x+.000001)*.15915494*count;
  let d=abs(fract(rays+.5)-.5)*6.28318531/count*radius;
  let lo=select(.151,.164,id>30.5);let hi=select(.463,.427,id>30.5);
  let t=clamp((radius-lo)/(hi-lo),0.,1.);
  let cut=(.016+.009*t)*pow(max(0.,4.*t*(1.-t)),.708);
  let mask=max(d-cut,max(lo-radius,radius-hi));
  return min(min(.499-radius,radius-.006),mask);
}

fn facing(p:vec3f,a:vec2f,b:vec2f,top:f32,sundir:vec3f)->f32{
  let lo=(a-p.xz)/sundir.xz;let hi=(b-p.xz)/sundir.xz;
  let nearEdge=min(lo,hi);let farEdge=max(lo,hi);
  let gap=max(max(nearEdge.x,nearEdge.y),.01);
  let limit=min(min(farEdge.x,farEdge.y),(top-p.y)/sundir.y);
  return smoothstep(-.094,.338,limit-gap);
}

fn scan(u:vec2f,tile:vec2f,specimens:texture_2d<f32>,specimensSampler:sampler)->vec3f{
  let d=vec2f(.25,.5);
  return textureSampleGrad(specimens,specimensSampler,(tile+.008+fract(u)*.984)*d,dpdx(u)*d,dpdy(u)*d).rgb;
}
`);
const park=wgslFn(`
fn windowPark(pos:vec3f,hue:vec3f,st:vec2f,axis:vec3f,layer:f32,cameraPosition:vec3f,roomOrigin:vec3f,basis:vec2f,
  sundir:vec3f,late:f32,specimens:texture_2d<f32>,specimensSampler:sampler,planeShade:texture_2d<f32>,
  planeShadeSampler:sampler,paletteEnabled:bool,palette:texture_2d_array<f32>,paletteSampler:sampler)->vec4f{
  let k=i32(floor(layer+.5));
  let p=localEye(pos,roomOrigin,basis);
  if(within(p)||pos.y< -.035){discard;}
  let v=normalize(cameraPosition-pos);var n=normalize(axis);
  if(dot(v,n)<0.){n=-n;}
  var rgb=hue;
  let u=select(vec2f(dot(pos.xz,vec2f(n.z,-n.x)),pos.y),pos.xz,abs(n.y)>.72);
  let grain=pigment(u*.421,vec2f(1,0),specimens,specimensSampler);
  if(k==207){
    rgb=landscape(pos,grain,paletteEnabled,palette,paletteSampler);
  }else if(k==200||k==-9||k==-10){
    rgb=paving(p.xz,grain,1.216);
  }else if(k==202||k==-3||k==-36){
    let lines=abs(fract(u/vec2f(2.441,1.216))-.5);
    let seam=smoothstep(.492,.499,max(lines.x,lines.y));
    rgb*=1.+grain*.537-.148*seam;
    rgb*=1.+.324*pigment(u*vec2f(4.219,.243),vec2f(1,0),specimens,specimensSampler);
  }else if(k==214){
    let wall=vec2f(select(p.x,p.z,p.x< -50.419),p.y);
    var t=wall/vec2f(1.211,.483);
    let lime=pigment(wall*vec2f(.841,1.03),vec2f(1,0),specimens,specimensSampler);
    t.x+=.5*period(floor(t.y),2.);
    let edge=(.5-abs(fract(t)-.5))*vec2f(1.211,.483);
    let seam=1.-smoothstep(.0025,.008,min(edge.x,edge.y));
    let stone=sin(dot(floor(t),vec2f(11.347,17.23)));
    let streak=pigment(wall*vec2f(.711,.08),vec2f(1,0),specimens,specimensSampler).b;
    let damp=smoothstep(.23,1.71,p.y+streak*.737);
    rgb*=1.+.704*lime+.059*stone-.224*seam+.561*streak;
    rgb*=mix(vec3f(.563,.613,.439),vec3f(.952,.972,.963),damp);
    rgb*=.843+.157*smoothstep(.016,.061,abs(fract(wall.x/3.177)-.5));
  }else if(k==215){
    var l=st*2.-1.;
    l.x+=.179*l.y;
    let t=atan2(l.x,l.y+.001);
    let r=.824+.217*cos(3.*t)+.091*cos(7.*t)+.035*sin(t*22.);
    if(length(l)>r){discard;}
    let mid=1.-smoothstep(.016,.071,abs(l.x));
    rgb*=1.+.079*l.y+.061*mid+.69*grain;
  }else if(k==216){
    rgb*=1.+.253*cos(pos.y*331.);
  }else if(k==217){
    let width=fwidth(st.y);
    let board=st*vec2f(1.,.098);
    var timber:vec3f;
    if(paletteEnabled){
      timber=textureSample(palette,paletteSampler,board,44).rgb;
    }else{
      timber=vec3f(.655,.589,.488);
    }
    var seams=1.-smoothstep(.012,.033+.46*width,abs(fract(st.y+.5)-.5));
    seams*=1.-smoothstep(.131,.914,width);
    let salt=pigment(st*vec2f(.5,.034),vec2f(1,0),specimens,specimensSampler).r;
    rgb*=timber*(.913+.42*salt-.253*seams);
  }else if(k==203){
    rgb*=1.+1.79*pigment(p.xz*1.868,vec2f(3,0),specimens,specimensSampler);
  }else if(k==204){
    let q=fract(st);
    if(q.x>.26&&q.x<.763&&q.y>.221&&q.y<.823){rgb=pane(n,v,q*vec2f(4.,3.));}
    else {rgb*=1.+grain*.433;}
  }else if(k==205||k==18||k==19||k==-1||(k<=-13&&k>=-15)){
    rgb=pane(n,v,st);
  }else if(k==212){
    return vec4f(vec3f(.994,.969,.901),1.);
  }else if(k==-38){
    // Barrel-tile ridges and the overlapping lower edges of the
    // Water Science roof. At distance the courses merge into the clay.
    let along=normalize(vec3f(n.z,0.,-n.x)+vec3f(.000001));
    let q=vec2f(dot(pos,along),dot(pos,cross(n,along)))/vec2f(.226,.331);
    let aa=fwidth(q);let r=fract(q);
    let lap=(1.-smoothstep(.031,.18,r.y))*(1.-smoothstep(.32,.84,aa.y));
    let ridge=(1.-smoothstep(.21,.91,aa.x));
    rgb*=vec3f(.424,.46,.481)*(1.+grain*.597-.189*lap-.066*ridge*cos(q.x*6.2831));
    n=normalize(n+.324*ridge*sin(q.x*6.2831)*along);
  }else if(k==13){
    rgb*=vec3f(.469,.483,.559)*(1.+grain*.482);
  }else if(k==7||k==-41){
    if(paletteEnabled){
      rgb*=textureSample(palette,paletteSampler,u*.464,7).rgb*vec3f(.953,.864,.799);
    }else{
      rgb*=vec3f(.711,.495,.371)*(1.+grain*.373);
    }
  }else if(k==11){
    let bark=pigment(st*vec2f(.71,.61),vec2f(1,0),specimens,specimensSampler).r;
    rgb*=1.+bark*1.47;
  }
  let shadow=textureSample(planeShade,planeShadeSampler,clamp((pos.xz+vec2f(218.,56.))/vec2f(216.,184.),
    vec2f(0.),vec2f(1.))).rgb;
  var exposed=mix(shadow.r,shadow.g,late);
  var ambient=1.-.53*(1.-shadow.b);
  if(pos.z> -42.&&pos.y<24.54){
    let hall=facing(pos,vec2f(-151.6,6.),vec2f(-62.3,39.12),26.12,sundir);
    let left=facing(pos,vec2f(-152.,38.81),vec2f(-116.02,68.67),37.31,sundir);
    let right=facing(pos,vec2f(-90.38,39.32),vec2f(-62.3,55.42),26.42,sundir);
    let south=facing(pos,vec2f(-113.47,93.86),vec2f(-73.5,111.81),32.76,sundir);
    let side=facing(pos,vec2f(-43.09,12.08),vec2f(-10.21,67.5),23.62,sundir);
    exposed*=1.-.863*max(side,max(max(hall,south),max(left,right)));
    if(p.z>32.42&&p.z<67.38&&p.x> -11.18&&p.x<17.53&&p.y<11.){
      // Clear central court. Only the gallery attached to the north
      // wall can intercept a sun ray in the opening between the wings.
      let cover=1.-smoothstep(36.6,40.68,p.z);
      let west=1.-smoothstep(-9.312,-6.924,p.x);
      let east=smoothstep(7.533,11.628,p.x-max(0.,p.z-42.83));
      let canopy=select(8.16,3.823,p.y<3.823);
      let projected=p.xz+sundir.xz*((canopy-p.y)/sundir.y);
      var under=step(p.y,canopy)*(1.-smoothstep(38.19,38.52,projected.y));
      under*=1.-smoothstep(10.86,11.19,abs(projected.x-.82));
      ambient*=1.-.282*max(cover,.641*max(west,east));
      exposed*=1.-.887*under;
    }
  }
  if(p.z>21.&&p.z<69.59&&p.x< -42.284&&p.x> -51.7&&p.y<5.381){
    exposed*=.153+.847*smoothstep(3.32,5.39,p.y);
    ambient*=.848+.152*smoothstep(.611,4.22,p.y);
  }
  let sky=mix(vec3f(.674,.711,.777),vec3f(.627,.628,.63),late);
  let solar=mix(vec3f(.836,.73,.57),vec3f(1.038,.685,.409),late);
  let lambert=sat(dot(n,sundir));
  rgb*=sky*(.886+.111*n.y)*ambient+.857*solar*exposed*lambert;
  rgb+=vec3f(.034,.043,.057)*ambient;
  rgb+=solar*exposed*.142*pow(max(0.,dot(reflect(-v,n),sundir)),52.);
  rgb*=1.132;
  rgb=min(rgb,vec3f(.821))+.179*(1.-exp(min(vec3f(0.),(.821-rgb)/.179)));
  return vec4f(airLight(rgb,distance(pos,cameraPosition),late),1.);
}
${roomMath}
${streets}
fn facing(p:vec3f,l:vec2f,h:vec2f,height:f32,sundir:vec3f)->f32{
  let a=(l-p.xz)/sundir.xz;let b=(h-p.xz)/sundir.xz;
  let lo=min(a,b);let hi=max(a,b);
  let s=max(.021,max(lo.x,lo.y));let t=min(min(hi.x,hi.y),(height-p.y)/sundir.y);
  return smoothstep(-.085,.296,t-s);
}

fn pigment(p:vec2f,cell:vec2f,specimens:texture_2d<f32>,specimensSampler:sampler)->vec3f{
  let pitch=vec2f(.25,.5);
  return textureSampleGrad(specimens,specimensSampler,(cell+.008+fract(p)*.984)*pitch,dpdx(p)*pitch,
    dpdy(p)*pitch).rgb-.592;
}

fn paving(at:vec2f,dust:vec3f,size:f32)->vec3f{
  let d=.5-max(abs(fract(at.x/size)-.5),abs(fract(at.y/size)-.5));
  let joint=1.-smoothstep(.001,.015,d);
  return (1.+.486*dust-.249*joint)*vec3f(.757,.734,.676);
}

fn pane(n:vec3f,view:vec3f,count:vec2f)->vec3f{
  let joint=abs(fract(count)-.5);
  let frame=smoothstep(.442,.489,max(joint.x,joint.y));
  let y=reflect(-view,n).y;
  let blue=mix(vec3f(.199,.226,.238),vec3f(.49,.574,.642),sat(y+.214));
  return mix(blue,vec3f(.204,.194,.166),frame);
}

fn landscape(p:vec3f,grit:vec3f,paletteEnabled:bool,palette:texture_2d_array<f32>,paletteSampler:sampler)->vec3f{
  // Mapped centre lines and widths along the two visible street fronts.
  var park=abs(p.x+48.+.0114*(p.z-22.)+max(23.-p.z,0.)*.181);
  var drive=abs(p.z-81.168-.018*(p.x+104.));
  if(p.x < -148.){drive=select(abs(length(p.xz-vec2f(-148.,68.))-11.92),abs(p.x+159.73),p.z<68.);}
  drive=max(drive,29.-p.z);
  park=max(park,9.-p.z);
  let road=min(park,drive);
  let asphalt=vec3f(.374,.374,.38)*(1.+grit*.531);
  if(road<4.11){
    let mark=1.-smoothstep(.034,.127,abs(road-.125));
    return mix(asphalt,vec3f(.956,.761,.411),mark);
  }
  if(p.z>6.&&p.z<11.5&&abs(p.x+48.)<7.9){return asphalt;}
  if(road<5.96||(p.x> -53.&&p.x < -36.&&p.z>6.&&p.z<93.))
  {return paving(p.xz,grit,1.627);}
  if(p.z<1.4&&p.x> -134.&&p.x< -61.){
    // Howard Temin Path along the water, the taper by the service
    // drive and the narrower paved walk leading down from Park Street.
    let shore=abs(p.z+20.4-.242*(p.x+72.6));
    let service=select(abs(p.z+10.9-.824*(p.x+99.2))*.773,abs(p.z+6.-.017*(p.x+91.)),p.x> -91.);
    let walk=select(abs(p.z+11.5-.812*(p.x+93.8))*.776,abs(p.z+9.88-.026*(p.x+90.)),p.x> -90.);
    if(shore<2.08){return asphalt*vec3f(1.19,1.151,1.148);}
    if(service<2.33){return asphalt;}
    if(walk<1.13&&p.x> -111.){return paving(p.xz,grit,2.323);}
    if(abs(p.z-.63)<1.102&&p.x> -86.3){return paving(p.xz,grit,1.69);}
  }
  if(p.z< -24.&&p.y<1.21){return vec3f(.378,.361,.297)*(1.+grit*.641);}
  if(p.z>32.&&p.z<81.&&p.x> -154.&&p.x< -64.&&p.y<11.11)
  {return paving(p.xz,grit,1.556);}
  if(abs(p.z-4.79-.017*(p.x+86.3))<1.15&&p.x> -146.){return paving(p.xz,grit,2.81);}
  var turf=vec3f(.462,.542,.271);
  if(paletteEnabled){
    let moss=textureSample(palette,paletteSampler,p.xz*.274,0).rgb;
    turf=mix(turf,moss*vec3f(.69,.778,.536),.672);
  }
  return turf*(.811+grit*.667);
}
`);

function horizon(src){
  const u=src.uniforms,m=roomMaterial(src),useSky=!!src.defines.SKY_DOME;
  const clip=cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(positionGeometry,0)).xyz,1));
  m.vertexNode=vec4(clip.xy,clip.w,clip.w);
  m.fragmentNode=along(positionGeometry,cameraPosition,live(u.sundir),live(u.late),live(u.seconds),
    ...pair(u.bank),...pair(u.specimens),bool(useSky),...skyPair(useSky?u.panorama:u.specimens));
  return m
}

function landscape(src,union){
  const u=src.uniforms,m=roomMaterial(src),p=positionGeometry;
  const n=attribute('normal','vec3'),tint=attribute('tint','vec3'),tile=attribute('tile','float');
  const sun=live(u.sundir),late=live(u.late);
  m.vertexNode=farVertex(p);
  m.fragmentNode=union?
    terrace(p,n,tint,uv(),tile,cameraPosition,sun,late,...pair(u.specimens),
      ...pair(u.shadowSheet),bool(!!src.defines.INN_GARDEN),...optionalAtlas(u.garden)):
    park(p,tint,uv(),n,tile,cameraPosition,uniform(u.roomOrigin.value),uniform(u.basis.value),
      sun,late,...pair(u.specimens),...pair(u.planeShade),bool(!!src.defines.HCW_PALETTE),
      ...optionalAtlas(u.palette));
  return m
}

export function outlook(src){
  switch(src.name){
    case 'Mendota through glass':return horizon(src);
    case 'Armory outlook':return armoryOutlook(src);
    case 'Terrace through windows':return landscape(src,true);
    case 'View along Park Street':return landscape(src,false);
    case 'Maples through glass':return windowTrees(src,true);
    case 'Window foliage':return windowTrees(src,false);
    case 'Lake Mendota keelboats':
    case 'Reflected sails':return windowBoats(src);
    default:return null
  }
}
