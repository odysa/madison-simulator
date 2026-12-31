// Keep the physical wall field in metres across visibility tiles. Near
// architecture resolves individual joints and mineral relief. Distant
// blocks reuse its dry albedo field without the subpixel displacement.
import {attribute,cameraPosition,float,mix,positionWorld,sampler,texture,uniform,uv,vec2,vec3,wgslFn} from 'three/tsl';
import {scannedRelief} from './game-relief.js';
import {probe} from './campus-daylight.js';
import {snowed} from './campus-climate.js';

const live=w=>uniform(w.value).onRenderUpdate(()=>w.value);
function pair(w){
  const tex=texture(w.value);
  return [tex,sampler(tex)]
}

// Columns carry albedo and extra specular strength, normal and roughness,
// additive light and gloss, then cavity, post-fog tint, diffuse and cutout flags.
const channels=`
fn wallChannels(color:vec3f,n:vec3f,rough:f32,cavity:f32,gloss:f32)->mat4x4f{
  return mat4x4f(vec4f(color,0.),vec4f(n,rough),vec4f(0.,0.,0.,gloss),vec4f(cavity,1.,0.,1.));
}
`;

const field=`
fn stoneHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=vec3f(dot(a,a.yzx+33.33));
  return fract((a.x+a.y)*a.z);
}
fn halfBond(row:f32)->f32{
  return fract(row*.5);
}
fn masonryLayer(id:f32,n:vec3f)->bool{
  return (((id>=7.&&id<=10.)||id==-31.)&&abs(n.y)<.76)||(id==-9.&&abs(n.y)<.051)||
    (id<=-33.&&id>=-36.)||id==-40.||id==-41.;
}
fn roofLayer(id:f32,n:vec3f)->bool{
  return id==-37.||id==-38.||(id==13.&&n.y>.17);
}
fn wallPlane(pos:vec3f,n:vec3f,id:f32,st:vec2f)->vec2f{
  if(id==-34.||id==-41.){return st;}
  if(abs(n.y)>.875){return pos.xz;}
  return vec2f(dot(pos.xz,normalize(vec2f(n.z,-n.x))),pos.y);
}
fn slopePlane(pos:vec3f,n:vec3f)->vec2f{
  if(n.y>.99997){return pos.xz;}
  let axis=normalize(vec3f(n.z,0.,-n.x));
  return vec2f(dot(pos,axis),dot(pos,cross(n,axis)));
}
fn dryWall(id:f32,p:vec2f,palette:texture_2d_array<f32>,tiles:sampler)->mat2x3f{
  let armory=id==-33.||id==-34.||id==-41.;
  var base=vec3f(.733,.717,.691);
  if(id==-9.){base=vec3f(.927);}
  else if(id==-40.||id==-31.){base=vec3f(.974);}
  else if(armory){base=vec3f(.704,.430,.333);}
  else if(id==7.){base=vec3f(.651,.395,.319);}
  else if(id==-35.){base=vec3f(.786,.739,.668);}
  else if(id==-36.){base=vec3f(.844,.812,.769);}
  else if(id==8.){base=vec3f(.763,.667,.532);}
  else if(id==9.){base=vec3f(.832,.784,.692);}
  let body=textureSample(palette,tiles,p*vec2f(.051,.061),31).rgb-.5;
  let streak=textureSample(palette,tiles,p*vec2f(.339,.029)+body.rb*.025,31).b-.5;
  var wash=.204*body.g+.089*streak-.157*max(0.,-streak-.073);
  if(armory||id==7.||id==-31.){
    let at=p*vec2f(.217,.357)+body.rb*vec2f(.196,.104);
    let firing=textureSample(palette,tiles,at,7).rgb-vec3f(.624,.337,.251);
    let distant=smoothstep(.012,.057,fwidth(p.y));
    let kiln=.577*firing.r+.312*firing.g+.273*firing.b;
    wash+=(.161+.929*distant)*kiln;
    wash+=.111*body.r-.033*distant;
    if(armory){wash-=.133*max(0.,-streak-.076);}
  }
  return mat2x3f(base*(1.+wash)+body.r*vec3f(.061,.032,.014),vec3f(body.rg,streak));
}
fn roofTone(id:f32,p:vec2f,palette:texture_2d_array<f32>,tiles:sampler)->vec3f{
  let cloud=textureSample(palette,tiles,p*vec2f(.29,.049),31).rgb-.5;
  if(id==-37.){return vec3f(.682,.699,.704)*(1.+.148*cloud.g+.06*cloud.r);}
  if(id==-38.){return vec3f(.609,.681,.624)*(1.+.212*cloud.r+.164*cloud.g);}
  return textureSample(palette,tiles,p/vec2f(2.814,2.163),13).rgb*(1.+.148*cloud.g);
}
fn bleachers(st:vec2f)->f32{
  let px=fwidth(st);
  let fine=1.-smoothstep(.16,.59,px.y);
  let pair=1.-smoothstep(.37,1.02,px.y);
  let join=1.-smoothstep(.09,.41,px.x);
  let course=.328*cos(st.y*6.2831853)*fine;
  let band=.206*cos(st.y*3.14159265)*pair*(1.-fine);
  let seam=1.-smoothstep(.01,.04+px.x,abs(fract(st.x)-.5));
  return .786+course+band-.135*join*seam;
}
fn pickets(st:vec2f)->vec2f{
  let footprint=fwidth(st.x);
  if(footprint>.4){return vec2f(.58,1.);}
  let gap=st.y>.055&&st.y<.945&&abs(fract(st.x)-.5)>.15+footprint*.26;
  return vec2f(mix(1.,.8,smoothstep(.2,.4,footprint)),select(1.,0.,gap));
}
`;

// The long lens in landmark-distance.js uses the unnormalised wall axis
// behind window bays and the same bonded-stone pitch as the near lens.
const distant=wgslFn(`
fn distantWall(pos:vec3f,n:vec3f,id:f32,st:vec2f,tint:vec3f,landmark:f32,
    palette:texture_2d_array<f32>,tiles:sampler)->mat4x4f{
  var base=tint;
  let raw=vec2f(dot(pos.xz,vec2f(n.z,-n.x)),pos.y);
  var mask=1.;
  if(id>=100.||masonryLayer(id,n)){
    let wall=select(id,floor((id-100.)*.25),id>=100.);
    let p=select(wallPlane(pos,n,wall,st),raw,id>=100.);
    var color=dryWall(wall,p,palette,tiles)[0];
    if(wall==-35.||wall==-36.||wall==8.||wall==9.){
      var pitch=vec2f(1.134,.512);
      if(wall==-35.){pitch=vec2f(.773,.386);}
      if(wall==-36.){pitch=vec2f(.933,.431);}
      if(wall==8.){pitch=vec2f(.884,.361);}
      let row=(p.y+.071)/pitch.y;
      let course=stoneHash(vec2f(floor(row),32.73));
      let cell=vec2f(p.x/(pitch.x*(.773+.46*course))+fract(course*8.639),row);
      let block=stoneHash(floor(cell)+vec2f(68.9,91.2))-.5;
      let amount=1.-smoothstep(.17,.582,fwidth(p.y));
      color*=1.+amount*(block*.133+(course-.5)*.039);
    }
    base*=color;
  }else if(roofLayer(id,n)){
    base*=roofTone(id,slopePlane(pos,n),palette,tiles);
  }else if(id>0.){
    let tile=textureSample(palette,tiles,st,i32(id));
    if(landmark>.5){
      mask=step(.4,tile.a);
      if(id>=48.){base/=max(.4,tile.a);}
    }
    base*=tile.rgb;
    if(id==10.){base*=.68+textureSample(palette,tiles,st*1.12,37).rgb*.463;}
  }else if(landmark>.5){
    if(id==-4.){base*=.63+.614*textureSample(palette,tiles,st*vec2f(1.54,.17),12).rgb;}
    else if(id==-31.){
      let clay=textureSample(palette,tiles,raw*.92,7).rgb;
      base*=.264+1.21*clay.r+.182*(clay.g-clay.r);
    }
    else if(id==-48.){base*=.958;}
    else if(id==-49.){base*=.98;}
    else if(id==-50.){let rail=pickets(st);base*=rail.x;mask=rail.y;}
    else if(id==-54.||id==-51.){
      base=mix(vec3f(dot(base,vec3f(.299,.587,.114))),base,.8);
      base=mix(base,mix(vec3f(.62,.59,.54),base,.35),.1)*.98;
    }
    else if(id==-55.){base*=bleachers(st);}
    else if(id==-6.){base*=.994;}
    else if(id==-11.&&base.r<.36){base=mix(base,vec3f(.118,.311,.281),.41);}
    else if(id==-9.||id==-10.){base*=.93;}
    else if(id<0.&&id!=-7.&&id!=-52.&&id!=-53.){base*=1.022;}
  }
  var result=wallChannels(base,n,.82,.94,0.);
  result[3].z=select(0.,1.,id==0.||(id<=-16.&&id>=-29.));
  result[3].w=mask;
  return result;
}
${channels}
${field}`);

export function distantLight(u,base,n,shade,glass=float(0)){
  const sun=live(u.sun),nl=n.dot(sun).max(0),up=n.y.mul(.5).add(.5);
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
  const sky=mix(vec3(.207,.211,.224),vec3(.347,.416,.539),up)
    .mul(mix(vec3(1),vec3(.809,.818,.879),late));
  const ground=mix(vec3(.069,.046,.026),vec3(.084,.048,.023),late)
    .mul(up.oneMinus()).mul(shade.mul(.52).add(.48));
  const direct=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late).mul(nl);
  const bounce=mix(vec3(.039),vec3(.0289,.0337,.0418),late);
  const irradiance=sky.mul(probe(u,n)).add(ground).mul(.94).add(direct.mul(bounce.add(shade.mul(.987))));
  return snowed(u,base,n).mul(mix(irradiance.sqrt(),vec3(1),glass.mul(.52)))
}

const scannedTile=`
fn scannedTile(pos:vec3f,n:vec3f,st:vec2f,d:f32,layer:i32,base:vec3f,strength:f32,gloss:f32,
    relief:texture_2d_array<f32>,filterMap:sampler)->mat4x4f{
  let data=textureSample(relief,filterMap,st,layer);
  let gain=strength*(1.-smoothstep(13.,84.,d));
  let bumped=tangentMap(n,dpdx(pos),dpdy(pos),dpdx(st),dpdy(st),data.rg,gain);
  return wallChannels(base,bumped,data.b,.4+.6*data.a,gloss);
}
`;

// building-masonry.js. The extracted face samples deliberately use the
// unbroken projection's gradients to keep each side of a joint sharp.
const bond=`
fn jointLine(d:f32,halfWidth:f32,pixel:f32)->f32{
  let a=max(.00032,.5*pixel);
  return clamp((halfWidth+a-d)/(2.*a),0.,min(1.,halfWidth/a));
}
fn stoneFace(local:vec2f,seed:f32,salt:f32,dx:vec2f,dy:vec2f,palette:texture_2d_array<f32>,tiles:sampler)->f32{
  let row=floor(5.995*seed);
  let x=.607-.326*halfBond(row);
  let pitch=vec2f(.295,.111);
  let st=vec2f(x+.043*(salt-.5),.085+row*.1661)+(local-.5)*pitch;
  return textureSampleGrad(palette,tiles,st,46,dx*pitch,dy*pitch).g-.73;
}
fn clayFace(local:vec2f,seed:f32,salt:f32,dx:vec2f,dy:vec2f,palette:texture_2d_array<f32>,tiles:sampler)->f32{
  let row=floor(9.995*seed);
  let x=.541-.021*step(3.5,row)-halfBond(row)*.274+(floor(salt*2.99)-1.)*.253;
  let pitch=vec2f(.178,.058);
  let st=vec2f(x,.956-.098*row)+(local-.5)*pitch;
  return textureSampleGrad(palette,tiles,st,39,dx*pitch,dy*pitch).g-.327;
}
fn carvedNormal(pos:vec3f,n:vec3f,height:f32,strength:f32,limit:f32)->vec3f{
  let relief=raised(n,dpdx(pos),dpdy(pos),height,strength);
  return normalize(n+clamp(relief-n,vec3f(-limit),vec3f(limit)));
}
fn bondedStone(pos:vec3f,n:vec3f,id:f32,tile:f32,st:vec2f,tint:vec3f,quality:f32,
    palette:texture_2d_array<f32>,tiles:sampler)->mat4x4f{
  let p=wallPlane(pos,n,id,st);
  let field=dryWall(id,p,palette,tiles);
  var albedo=field[0];
  let weather=field[1];
  let radial=id==-41.;
  let armory=id==-33.||id==-34.||radial;
  let brick=armory||id==7.||id==-31.;
  let concrete=id==10.;
  let plain=concrete||id==-40.||(id==-36.&&pos.y<8.61);
  let historic=id==-35.||id==-36.;
  let pattern=fract(tile*4.+.0625);
  let rubble=id==9.&&abs(pattern-.3125)<.072;
  let mosaic=id==9.&&abs(pattern-.5625)<.072;
  let dx=dpdx(p);
  let dy=dpdy(p);
  let d=clamp(abs(dx)+abs(dy),vec2f(.000001),vec2f(6.));
  let pixel=max(d.x,d.y);
  var pitch=vec2f(1.134,.512);
  if(id==-9.){pitch=vec2f(.916,.423);}
  else if(id==-40.){pitch=vec2f(1.27,.691);}
  else if(brick){pitch=vec2f(.211,select(.0758,.0687,armory));}
  else if(concrete){pitch=vec2f(2.43,1.21);}
  else if(id==-35.){pitch=vec2f(.773,.386);}
  else if(id==-36.){pitch=vec2f(.933,.431);}
  else if(id==8.){pitch=vec2f(.884,.361);}
  else if(rubble){pitch=vec2f(.463,.203);}
  let matrixPanel=mosaic&&stoneHash(floor(st)+vec2f(331.37,24.513))>.738;
  if(mosaic){pitch=vec2f(.294,.138);albedo*=select(1.01,.75,matrixPanel);}
  let h=pitch.y;
  var width=pitch.x;
  let resolved=1.-smoothstep(.28*h,1.34*h,d.y);
  var height=0.f;
  var cavity=.984f;
  var rough=select(.854,.766,concrete);
  let detail=1.-smoothstep(.016,.106,pixel);
  let grit=textureSample(palette,tiles,p*vec2f(1.104,1.251),37).rgb;
  let salt=textureSample(palette,tiles,p*vec2f(.729,.554),31).rgb-.5;
  let pore=grit.g-.612;
  var crystal=0.f;
  if(resolved>.002){
    let bias=select(select(select(.021,.0038,plain),.011,brick),.009,armory);
    let q=p+vec2f(0.,.071)+(salt.rg+.45*pore)*bias*detail;
    let row=floor(q.y/h);
    let course=stoneHash(vec2f(row,32.73));
    if(armory&&!radial&&row==6.*floor(row/6.)){width*=.5;}
    if(!brick&&!plain&&!mosaic){width*=.773+.46*course;}
    let shift=select(select(fract(course*8.639),halfBond(row),brick||mosaic),0.,plain||radial);
    let cell=vec2f(q.x/width+shift,q.y/h);
    let local=fract(cell);
    var gap=min(local,1.-local)*vec2f(width,h);
    let radius=select(select(select(.018,.0038,plain),.008,brick),.0066,armory);
    let corner=max(vec2f(radius)-gap,vec2f(0.));
    gap-=vec2f(length(corner)-max(corner.x,corner.y));
    let block=stoneHash(floor(cell)+vec2f(68.9,91.2))-.5;
    let age=stoneHash(floor(cell).yx+vec2f(91.8,19.7))-.5;
    let grainScale=select(select(1.,.323,plain),.631,brick);
    let count=1.-smoothstep(.32*width,1.28*width,d.x);
    let tone=(block*select(select(.148,.048,plain),.164,brick)+age*.043)*count;
    let band=(course-.5)*select(select(.039,.014,plain),.021,brick);
    var fired=albedo*(1.+tone+band);
    fired+=age*count*grainScale*select(vec3f(.012,.033,.074),vec3f(.039,.091,.071),brick);
    if(rubble){
      let stained=smoothstep(-.149,.112,weather.x+.68*weather.z);
      let dark=1.-smoothstep(-.21,.062,block+.166*age+.31*stained);
      let rock=mix(vec3f(1.14,1.102,1.048),vec3f(.604,.643,.689),dark);
      fired*=mix(vec3f(1.),rock*(.878+.24*stained),count);
    }
    if(mosaic){
      let flake=1.-smoothstep(-.423,-.308,block);
      fired*=select(1.1-.62*flake*count,1.,matrixPanel);
    }
    if(detail>.007&&!plain&&!mosaic&&(quality>.5||pixel<.017)){
      let scale=vec2f(width,h);
      let variant=fract((age+.5)*1.717);
      let off=fract((block+.5)*3.147);
      let face=mix(local,1.-local,step(vec2f(0.),vec2f(age,block)));
      if(brick){
        let fire=clayFace(face,variant,off,dx/scale,dy/scale,palette,tiles)*detail;
        fired+=fire*vec3f(.239,.297,.252)*select(.917,.862,armory);
        height+=.0045*fire;
      }else{
        let chip=stoneFace(face,variant,off,dx/scale,dy/scale,palette,tiles);
        let grid=vec2f(.21,.119)/scale;
        let at=vec2f(.615,.834)+vec2f(.106*(off-.5),.028*(variant-.5))+(face-.5)*vec2f(.21,.119);
        let saltpan=textureSampleGrad(palette,tiles,at,9,dx*grid,dy*grid).g-.76;
        crystal=.337*chip+.176*saltpan;
      }
    }
    var seam=select(select(.0064,.0079,id==-35.),.0092,rubble);
    if(plain){seam=.0047;}
    if(brick){seam=select(.0041,.0027,armory);}
    if(mosaic){seam=.0029;}
    seam*=1.+detail*select(1.237,.361,plain)*(salt.b+.181*pore);
    let edge=select(select(select(.011,.0043,plain),.0028,brick),.0019,armory);
    let bed=jointLine(gap.y,seam,d.y);
    let head=jointLine(gap.x,seam,d.x)*count;
    let mortar=max(bed,head);
    let rim=max(jointLine(gap.x,seam+edge,d.x)*count,jointLine(gap.y,seam+edge,d.y));
    let face=1.-rim;
    var cement=albedo*select(select(.72,.767,historic),.546,plain);
    if(id==-31.){cement=vec3f(.876);}
    else if(armory){cement=albedo*vec3f(.811,.831,.886);}
    else if(brick){cement=vec3f(.705,.602,.501);}
    else if(rubble){cement=vec3f(.932,.919,.891);}
    else if(id==-35.){cement=vec3f(.871,.848,.79);}
    fired*=1.-(rim-mortar)*select(select(.103,.161,plain),.116,brick);
    if(brick){
      let chalk=smoothstep(.096,.256,salt.b+salt.g*.241+.218*pore);
      cement+=detail*chalk*vec3f(.146,.194,.203);
      fired+=detail*chalk*(1.-.77*face)*vec3f(.064,.078,.083);
    }
    fired=mix(fired,cement,mortar);
    let crown=face*min(1.,min(gap.x,gap.y)/(edge*4.));
    let edgeDetail=1.-smoothstep(.16*edge,7.68*edge,pixel);
    height+=resolved*edgeDetail*(crown*select(select(.0061,.00168,brick),.0019,plain)-mortar*select(.0033,.00126,brick));
    cavity-=resolved*(mortar*.152+rim*.078);
    albedo=mix(albedo,fired,resolved);
  }
  if(detail>.001){
    let mineral=salt.r*.138+salt.g*.196+pore*.334+crystal;
    let bloom=smoothstep(.126,.33,salt.b+weather.y*.316+.073*pore);
    albedo*=1.+detail*mineral*select(select(.892,.733,brick),.446,plain);
    albedo+=detail*bloom*select(vec3f(.022),vec3f(.025,.034,.033),brick);
    height+=detail*(.0019*pore+.0023*salt.r+.051*crystal);
    rough-=detail*.134*mineral;
  }
  if(armory){albedo*=.872+.128*smoothstep(4.16,5.516,pos.y+.264*weather.z);}
  if(historic){
    let under=select(abs(pos.y-19.932),min(abs(pos.y-45.928),abs(pos.y-37.018)),id==-35.);
    albedo*=.897+.103*smoothstep(.05,.434,under+weather.z*.146);
  }
  let relief=carvedNormal(pos,n,height,detail*select(1.,.587,radial),.327);
  return wallChannels(albedo*tint,relief,rough,cavity,.256);
}

fn roofFinish(pos:vec3f,n:vec3f,id:f32,tint:vec3f,d:f32,palette:texture_2d_array<f32>,
    tiles:sampler,relief:texture_2d_array<f32>,filterMap:sampler)->mat4x4f{
  let p=slopePlane(pos,n);
  var base=roofTone(id,p,palette,tiles)*tint;
  if(id==13.){
    return scannedTile(pos,n,p/vec2f(2.814,2.163),d,13,base,.871,.391,relief,filterMap);
  }
  let seam=id==-37.;
  let pixel=fwidth(p);
  let pitch=select(.226,.512,seam);
  let width=1.-smoothstep(.21*pitch,.962*pitch,pixel.x);
  let direction=p.x/pitch;
  let grain=textureSample(palette,tiles,p*vec2f(1.33,.173),31).gb-.5;
  let panel=(stoneHash(vec2f(floor(direction),.63))-.5)*width;
  let x=fract(direction);
  let ridge=jointLine(min(x,1.-x)*pitch,.015,pixel.x);
  let y=fract(p.y/.331);
  let lap=(1.-smoothstep(.018,.141,y))*(1.-smoothstep(.039,.234,pixel.y));
  let tangent=normalize(vec3f(n.z,0.,-n.x)+.000001);
  let curve=select(.416*sin(6.2831853*x),.53*ridge*sign(.5-x)+.065*grain.x,seam);
  let bumped=normalize(n+tangent*curve*width);
  let rough=select(.633,.481,seam);
  base*=1.+.128*panel+.075*grain.y-width*ridge*select(.129,.219,seam)-lap*select(.269,.036,seam);
  return wallChannels(base,bumped,rough+.071*grain.x,.96-.117*lap,select(.507,.757,seam));
}
`;

// Carved limestone, rails, wood, enamel, bronze and State Street brick in
// landmark-surfaces.js. Keep the glint separate until sun visibility is
// known. Only its direct component should be shadowed at low sun.
const joinery=`
fn carvedFinish(pos:vec3f,n:vec3f,id:f32,st:vec2f,tint:vec3f,view:vec3f,sun:vec3f,dist:f32,detail:f32,
    palette:texture_2d_array<f32>,tiles:sampler)->mat4x4f{
  let p=facadePoint(pos,n);
  let speckle=textureSample(palette,tiles,p*vec2f(.532,.177),31).rgb;
  var base=tint;
  var mask=1.f;
  var glow=vec3f(0.);
  var glint=0.f;
  let grazing=1.-min(1.,abs(dot(n,view)));
  if(id==-39.){
    let cell=st+vec2f(halfBond(floor(st.y)),0.);
    let uv=fract(cell);
    let d=min(uv,1.-uv)*vec2f(1.18,.403);
    let cut=stoneHash(floor(cell)+vec2f(14.,2.7));
    let age=stoneHash(floor(cell).yx+vec2f(19.62,3.13));
    let bite=textureSample(palette,tiles,p*vec2f(1.327,1.68),31).rgb-.5;
    let border=min(d.x,d.y)+.071*bite.x+.018*speckle.b-.009;
    let face=smoothstep(0.,.062,border);
    let field=mix(uv,1.-uv,step(vec2f(.5),vec2f(cut,age)));
    let rock=stoneFace(field,cut,age,dpdx(st),dpdy(st),palette,tiles);
    let fleck=textureSample(palette,tiles,p*2.237,37).g-.604;
    var mottled=.491*bite.r+.244*bite.g+.214*fleck;
    mottled+=.36*(textureSample(palette,tiles,p*vec2f(.567,1.517)+.143*bite.gb,31).b-.5);
    base*=.673+.548*rock+.337*speckle.b+mottled+.136*age;
    base+=vec3f(.167,.181,.194)*smoothstep(.189,.311,bite.b+.087*fleck);
    base*=.719+.281*face;
    let height=.012*face+.0067*bite.r+.016*rock+.0009*fleck;
    let bumped=carvedNormal(pos,n,height,1.-smoothstep(6.,24.,dist),.291);
    return wallChannels(base,bumped,.848,.78+.184*face,.223);
  }else if(id==-2.||id==-5.){
    let roughness=textureSample(palette,tiles,p*vec2f(.76,1.51),37).r;
    base*=.839+.193*speckle.b+.094*roughness;
    glint=pow(max(0.,dot(n,normalize(sun+view))),select(37.,26.,id==-5.))*(.622+roughness);
    glow=select(vec3f(.199,.214,.212),vec3f(.399,.302,.147),id==-5.)*(.047+.231*pow(grazing,3.));
  }else if(id==-3.||id==-6.||id==-8.||id==-9.||id==-10.){
    let stone=textureSample(palette,tiles,p*.71,37).rgb;
    base*=.676+.347*stone.g+.221*speckle.r;
    let grime=textureSample(palette,tiles,p*vec2f(1.16,.088)+speckle.gb*.031,31).r;
    base*=.808+.349*grime;
    let edge=min(fract(st.y),1.-fract(st.y));
    if(id==-3.||id==-8.){
      let trace=textureSample(palette,tiles,p*vec2f(2.583,.405)+speckle.rg*.024,31).g-.5;
      let salt=smoothstep(.166,.33,trace+(speckle.b-.526)*.471);
      base+=vec3f(.022,.018,.014)*salt;
      base*=1.+trace*.133;
      if(abs(n.y)<.16){
        let damp=(1.-smoothstep(.017,.167,edge))*smoothstep(.24,.78,grime);
        base*=1.-select(.148,.093,id==-8.)*damp;
      }
    }
    if(id==-6.){
      let width=1.-smoothstep(.011,.049,fwidth(st.x));
      let flutes=.5+.5*cos(st.x*125.663706);
      base*=.965+width*(.117*flutes-.061);
      base*=.816+.184*smoothstep(0.,.149,edge);
    }
    if(id==-9.||id==-10.){
      var q=st;
      if(id==-9.){q.y*=1.83;q.x+=halfBond(floor(q.y));}
      let joint=min(fract(q),1.-fract(q));
      let gap=select(joint.x,min(joint.x,joint.y*.547),id==-9.);
      let pixel=clamp(fwidth(gap)*.6,.0005,.046);
      let grout=1.-smoothstep(.001,.0037+pixel,gap);
      base*=1.-.413*grout*min(1.,.0063/pixel);
      base*=.91+.147*stoneHash(floor(q)+142.);
      base*=.823+.291*textureSample(palette,tiles,p*1.83,37).r;
      if(id==-9.){base*=.764+textureSample(palette,tiles,p*.551,46).rgb*vec3f(.395,.388,.366);}
    }
  }else if(id==-50.){
    let rail=pickets(st);
    base*=rail.x;
    mask=rail.y;
  }else if(id==-55.){
    base*=bleachers(st);
  }else if(id==-32.){
    let pitch=vec2f(p.x*.851,p.y*12.2);
    let sharp=1.-smoothstep(.09,.611,fwidth(pitch.y));
    let slat=.663+.65*fract(pitch.y);
    base*=mix(.828,slat,sharp)*(1.-.37*smoothstep(.479,.494,abs(fract(pitch.x)-.5)));
  }else if(id==-48.){
    let lap=p.y*7.3;
    let px=max(fwidth(lap),.001);
    let sharp=1.-smoothstep(.12,.42,px);
    let line=saturate((.07-abs(fract(lap+.43)-.5))/px+.5)*min(1.,.14/px);
    base*=mix(.958,.971+.085*fract(lap)-.31*line,sharp);
    base*=.945+.07*speckle.g+.045*mix(.5,stoneHash(vec2f(floor(lap),7.)),sharp);
  }else if(id==-49.){
    let q=vec2f(dot(pos.xz,vec2f(n.z,-n.x)),pos.y)/vec2f(1.22,.784);
    let e=min(fract(q),1.-fract(q))*vec2f(1.22,.784);
    let px=max(fwidth(q.x),fwidth(q.y));
    let sharp=1.-smoothstep(.06,.4,px);
    let joint=1.-smoothstep(.008,.013+px*.7,min(e.x,e.y));
    base*=mix(1.,.93+.14*stoneHash(floor(q)+floor(n.xz*9.)),sharp);
    base*=(1.-.24*joint*sharp)*(.96+.07*speckle.g);
  }else if(id==-54.){
    var q=p/vec2f(.2032,.0677);
    q.x+=halfBond(floor(q.y));
    let e=min(fract(q),1.-fract(q))*vec2f(.2032,.0677);
    let w=fwidth(p);
    let sharp=1.-smoothstep(.012,.05,max(w.x,w.y));
    let joint=1.-smoothstep(.0035,.0065+max(w.x,w.y)*.8,min(e.x,e.y));
    let fire=stoneHash(floor(q)+floor(n.xz*7.));
    let patchy=textureSample(palette,tiles,p*vec2f(.089,.054),31).g;
    base=mix(vec3f(dot(base,vec3f(.299,.587,.114))),base,.8);
    let mortar=mix(vec3f(.62,.59,.54),base,.35);
    base*=1.+sharp*(.34*fire-.2);
    base=mix(base,mortar,joint*sharp*.8+.1*(1.-sharp));
    base*=.86+.09*speckle.b+.15*patchy;
  }else if(id==-31.){
    let clay=textureSample(palette,tiles,p*.92,7).rgb;
    let weather=textureSample(palette,tiles,p*vec2f(.089,.054),31).g;
    let fired=(clay.r-.625)*.907+(clay.g-.34)*.185;
    base*=.945+fired*(.218+.892*(1.-smoothstep(3.,19.,dist)));
    base*=.846+.127*speckle.b+.167*weather;
  }else if(id==-30.){
    let grain=mat2x2f(.788,.616,-.616,.788)*p;
    let stone=textureSample(palette,tiles,grain*1.043,37).g;
    let flake=textureSample(palette,tiles,grain*1.373,31).r;
    let fleck=textureSample(palette,tiles,p*2.54,37).b;
    let footprint=max(length(dpdx(p)),length(dpdy(p)));
    let crystal=stoneHash(floor(grain*148.+(stone-.536)*.817));
    let mineral=(1.-smoothstep(.002,.015,footprint))*(crystal-.5);
    base*=.559+.328*stone+.134*flake+.247*fleck+.267*mineral;
  }else if(id==-11.){
    let surface=vec2f(pos.x+pos.z*.617,pos.y+pos.z*.284);
    let scale=textureSample(palette,tiles,surface*3.718,37).g;
    let oxide=textureSample(palette,tiles,surface*vec2f(2.323,.641),31).r;
    let polished=smoothstep(.356,.584,tint.r);
    let verdigris=(.268+.391*smoothstep(.343,.794,oxide))*(1.-polished);
    base=mix(tint,vec3f(.118,.311,.281),verdigris);
    base*=.698+.351*scale+.214*oxide;
    let spec=pow(max(0.,dot(n,normalize(sun+view))),mix(18.,42.,polished));
    glow=vec3f(.506,.369,.201)*(.021+.116*pow(grazing,2.));
    glint=(.132+.443*polished)*spec*(.51+scale);
  }else if(id==-4.){
    let oak=textureSample(palette,tiles,p.yx/vec2f(1.823,.811),44).rgb;
    let ray=textureSample(palette,tiles,p*vec2f(1.57,.18),12).rgb;
    base*=.616+.426*oak+.293*ray;
    base*=.971+.083*speckle.g;
    glow=vec3f(.054,.042,.028)*pow(grazing,2.);
  }else if(id==-7.){
    base*=.92+.08*speckle.g;
    glow=vec3f(.443,.338,.188);
  }
  let metal=select(0.,1.,id==-5.);
  let patina=select(0.,1.,id==-11.);
  let polish=patina*smoothstep(.368,.571,tint.r);
  let coated=select(0.,1.,id==-2.);
  let rough=.816-.424*metal-.372*patina-.124*polish-.411*coated;
  let gloss=.213+.47*metal+.734*patina+.431*coated;
  let grain=dot(base,vec3f(.266,.613,.121))-.42;
  let chisel=select(select(select(.0023,.0037,id==-30.),.0054,id==-11.),.029,id==-6.);
  let bump=carvedNormal(pos,n,grain,chisel*detail,.23);
  return mat4x4f(vec4f(base,glint),vec4f(bump,rough),vec4f(glow,gloss),vec4f(.971+.022*speckle.g,1.,0.,mask));
}
`;

// objFrag from light.js supplies ordinary palette surfaces and the solid
// wall behind a sampled sash. A street lamp should not compile the carved
// landmark paths. Window lighting itself belongs to game-facades.js.
function solidShader(near){
  return wgslFn(`
fn ${near?'nearWall':'solidWall'}(pos:vec3f,n:vec3f,eye:vec3f,sun:vec3f,id:f32,tile:f32,st:vec2f,tint:vec3f,
    settings:vec2f,palette:texture_2d_array<f32>,tiles:sampler,relief:texture_2d_array<f32>,
    filterMap:sampler,scan:texture_2d_array<f32>,filters:sampler)->mat4x4f{
  let d=distance(eye,pos);
  let view=(eye-pos)/max(.001,d);
  let wall=select(id,floor((id-100.)*.25),id>=100.);
  ${near?`
  let detail=select(1.-smoothstep(42.,91.,d),.52*(1.-smoothstep(12.,36.,d)),settings.x<.5);
  if(masonryLayer(wall,n)){
    let tone=select(1.,.913+.087*smoothstep(.02,.314,st.y),id>=100.);
    return bondedStone(pos,n,wall,tile,st,tint*tone,settings.x,palette,tiles);
  }
  if(roofLayer(id,n)){return roofFinish(pos,n,id,tint,d,palette,tiles,relief,filterMap);}
  if(id<0.){
    return carvedFinish(pos,n,id,st,tint,view,sun,d,detail,palette,tiles);
  }`:''}
  var base=tint;
  var layer=-1;
  var strength=.864f;
  var gloss=.454f;
  var at=st;
  var mask=1.f;
  if(id>=100.){
    let raw=vec2f(dot(pos.xz,vec2f(n.z,-n.x)),pos.y);
    at=raw/select(3.3,1.04,wall==7.);
    layer=i32(wall);
    var clay=textureSample(palette,tiles,at,layer).rgb;
    if(wall==7.){
      clay=mix(clay,textureSample(palette,tiles,at,39).rgb,.21);
      clay=clay*vec3f(.906,.862,.841)+.023;
    }
    if(wall==8.||wall==9.){
      clay=mix(clay,textureSample(palette,tiles,at*1.36,46).rgb,select(.78,.59,wall==8.));
    }
    clay*=.917+.146*textureSample(palette,tiles,at*.15,31).g;
    base*=clay;
    let windowAlpha=textureSample(palette,tiles,st,16+(i32(id)-100)%4).a;
    strength*=1.-windowAlpha;
  }else if(id>0.){
    let sample=textureSample(palette,tiles,st,i32(id));
    var color=sample.rgb;
    if(id<=15.){
      layer=i32(id);
      if(id==7.){
        at=st*1.31;
        color=mix(textureSample(palette,tiles,at,7).rgb,textureSample(palette,tiles,at,39).rgb,.237);
      }
      if(id==8.||id==9.||id==15.){strength=.624;}
      if(id==11.){
        let variant=select(0,1,tile>11.15);
        let chamfer=1.-smoothstep(12.,27.,d);
        if(tile>11.05&&chamfer>0.&&settings.x>=0.){
          let bark=closeHit(scan,filters,variant,at,dpdx(at),dpdy(at),dpdx(pos),dpdy(pos),n,view,d,
            select(.017,.014,variant==1),settings);
          at=bark[1].xy;
          color=mix(color,bark[0].rgb*(.833+.257*bark[0].a),chamfer);
          layer=16+variant;
          strength=.977;
          gloss=.278;
        }else{
          let second=textureSample(palette,tiles,mat2x2f(2.88,.11,-.13,2.44)*st,11).rgb;
          color*=.814+second*.515;
          strength=1.31;
          gloss=.246;
        }
      }
      if(id==12.){strength=.78;gloss=.862;}
    }
    if(id==7.){color*=vec3f(.935,.828,.798);}
    if(id==3.){color=mix(color,textureSample(palette,tiles,st*1.62,45).rgb,.39);}
    if(id==8.||id==9.){color=mix(color,textureSample(palette,tiles,st*1.1,46).rgb,select(.66,.547,id==8.));}
    if(id==12.){color=mix(color,textureSample(palette,tiles,st,44).rgb*vec3f(1.073,.987,.89),.79);}
    if(id==15.){color=mix(color,textureSample(palette,tiles,st*.89,46).rgb,.71);}
    if(id==10.){color*=.68+textureSample(palette,tiles,st*1.12,37).rgb*.463;}
    mask=step(.4,sample.a);
    if(id==27.||id==30.||id>=48.){color/=max(.4,sample.a);}
    if(id==27.){color*=1.15;}
    if(id>=48.){color*=.946;}
    base*=color;
    if(id==11.){base*=.809+.265*smoothstep(.02,.42,st.y);}
  }
  var result=wallChannels(base,n,.82,1.,0.);
  if(layer>=0&&layer<24){
    result=scannedTile(pos,n,at,d,layer,base,strength,gloss,relief,filterMap);
  }else if(id>=48.&&id<=60.){
    let vein=raised(n,dpdx(pos),dpdy(pos),dot(base,vec3f(.3,.56,.14)),.00185);
    result=wallChannels(base,vein,.631,.925,.216);
  }else{
    result[3].z=1.;
    ${near?`
    if(detail>.03&&id==0.){
      let point=facadePoint(pos,n);
      let noise=textureSample(palette,tiles,point*.323,31).rgb-.5;
      let stain=textureSample(palette,tiles,point*vec2f(.83,.043)+noise.r*.045,31).g-.5;
      result[3].y=1.+detail*(.136*noise.b+.052*noise.g+.061*stain);
    }`:''}
  }
  result[3].w=mask;
  return result;
}
${channels}
${scannedRelief}
${scannedTile}
${near?`
fn facadePoint(pos:vec3f,n:vec3f)->vec2f{
  if(abs(n.y)>.75){return pos.xz;}
  return vec2f(select(pos.x,pos.z,abs(n.x)>abs(n.z)),pos.y);
}
${field}
${bond}
${joinery}`:''}`)
}

const nearShader=solidShader(true),solid=solidShader(false);

export function wallFinish(u,id,n,base,mode=u.canopyAtlas?'near':'distant'){
  const far=mode==='distant';
  const near=mode==='near';
  const sun=live(u.sun);
  const quality=u.highQuality?live(u.highQuality):float(1);
  const settings=vec2(u.closeTex?.value?quality:float(-1),u.microContrast?live(u.microContrast):float(1));
  const shader=near?nearShader:solid;
  const field=far?
    distant(positionWorld,n,id,uv(),base,float(u.letterMask?1:0),...pair(u.palette)):
    shader(positionWorld,n,cameraPosition,sun,id,attribute('tile','float'),uv(),base,settings,...pair(u.palette),
      ...pair(u.reliefMap?.value?u.reliefMap:u.palette),...pair(u.closeTex?.value?u.closeTex:u.palette));
  const result=field.toVar(),albedo=result.element(0),surface=result.element(1);
  const light=result.element(2),material=result.element(3);
  const specular=id.equal(-2).select(vec3(.199,.214,.212),
    id.equal(-5).select(vec3(.399,.302,.147),vec3(.506,.369,.201)));
  const glint=near?specular.mul(albedo.a):vec3(0);
  const shadedGlow=shade=>{
    if(!near)return vec3(0);
    const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
    const sunlit=mix(float(1),shade.mul(n.dot(sun).smoothstep(0,.148)),late);
    return light.rgb.add(glint.mul(sunlit))
  };
  return {color:albedo.rgb,normal:surface.xyz,roughness:surface.w,cavity:material.x,
    gloss:light.w,glow:light.rgb.add(glint),shadedGlow,mask:material.w.greaterThan(.5),
    postTint:material.y,litAt:material.z.greaterThan(.5)}
}
