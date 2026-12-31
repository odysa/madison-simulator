import {vehicleWGSL} from './native-vehicles.js';
import {swatches} from './outdoor-materials.js';
import {architectureWGSL,streetWGSL} from './native-architecture.js';
import {indoorWGSL} from './native-indoor.js';
import {hagenah} from './hagenah-site.js';
import {roomStride} from './window-programs.js';
export {createSurface} from './native-surface-textures.js';

// Depth materials intentionally disable colorWrite. The colour-pass skip
// rules must never turn their cutout geometry into an opaque rectangle.
export function depthKind(m,light){
  if(m===light.armoryDepth)return 22;
  if(m.userData?.terraceEnamel)return 24;
  if(m.map&&m.alphaTest>0)return 4;
  const u=m.uniforms;
  return u?.nature?20:u?.florets?21:u?.trees?3:0
}

// Lighting and palette samplers are shared. Keep material-specific data
// alongside the per-draw transform, including the current streaming fade.
export function classify(material,geometry,object){
  const u=material.uniforms||{},a=geometry.attributes;
  if(material.colorWrite===false||a.emitter||a.leafOrigin||a.rainSeed||u.bodies||a.flow||a.trail||
     object.name==='Dinghy ripple and contact shade'||
     object.name==='Rain streaks'||(!material.depthWrite&&material.side===1&&u.skyDome&&!a.tint))return {skip:true};
  const kind=material.userData?.raySurface==='enamel'?24:u.notices?25:object.name==='Hearths'?11:
    object.name==='Limestone coping and mulched beds'?26:
    object.name==='Granite seating steps and level promenades'?27:u.campusSignals?28:a.spot?15:object.name==='Terrace table and foot contacts'?16:
    object.name==='Soft interior contacts'?17:object.name==='Madison curbs and streetwork'?19:a.footprint?18:u.groundMap?1:u.tufts?2:u.nature?20:u.florets?21:u.trees?3:u.crowns?4:u.woods?5:
    u.rider?7:u.wardrobe?8:u.ride?9:u.signs?10:a.coat?11:u.letterMask?12:
    material.map?13:a.joint?14:0;
  const fade=u.levelCoverage?.value||0;
  let x=u.wallBlend?.value||0,y=0,z=0;
  if(kind===1&&fade&&u.morphDirection?.value){
    const t=Math.abs(fade)-1;
    x=u.morphDirection.value>0?1-t:t
  }else if(kind===5){
    x=u.bounds.value.x
  }else if(kind===7){
    x=u.steering?.value||0;y=u.rolling?.value||0;z=u.braking?.value||0
    const heading=u.direction?.value
    return {kind,extra:[x,y,z,Math.atan2(heading?.y||0,heading?.x??1)],transparent:material.transparent}
  }else if(kind===11){
    x=u.illumination?2:u.wool?0:1;
    y=u.late?.value||0;
    z=object.name==='Hearths'?3:material.transparent?1:material.name==='Armory outlook'?2:0
  }else if(kind===28){
    const phases=u.campusSignals.value
    return {kind,extra:[phases.x,phases.z,phases.y,phases.w],transparent:material.transparent}
  }else if(kind===9){
    const paint=u.bodyColor?.value;
    x=paint?.r??paint?.x??paint?.[0]??1;y=paint?.g??paint?.y??paint?.[1]??1;z=paint?.b??paint?.z??paint?.[2]??1
  }
  return {kind,extra:[x,y,z,kind===11?0:fade],transparent:material.transparent}
}

export const surfaceWGSL=`
@group(1) @binding(0) var repeating:sampler;
@group(1) @binding(1) var clamped:sampler;
@group(1) @binding(2) var colors:texture_2d_array<f32>;
@group(1) @binding(3) var relief:texture_2d_array<f32>;
@group(1) @binding(4) var closeUp:texture_2d_array<f32>;
@group(1) @binding(5) var detailSheet:texture_2d<f32>;

${indoorWGSL}
${architectureWGSL}
${streetWGSL}
${vehicleWGSL}
fn deform(p:vec3f,n:vec3f,tile:f32,uv:vec2f,hinge:vec3f)->vec3f {
  let k=select(i32(obj.params.x),surfaceKind,surfaceKind>=0);
  let t=frame.eyeTime.w;
  var point=p;
  if(k==1){
    point.y+=obj.extra.x*hinge.x;
  }else if(k==4||(k==5&&abs(tile-2.)<.5)){
    let delta=frame.eyeTime.xz-p.xz;
    let right=vec2f(delta.y,-delta.x)/max(.001,length(delta));
    point+=vec3f(right.x,0.,right.y)*n.x*(2.*uv.x-1.);
  }else if(k==7){
    if(abs(hinge.x)>.5){
      let axis=vec2f(.24*hinge.x,-.802);
      let arm=p.xz-axis;
      let a=-.191*hinge.x*obj.extra.z;
      let result=axis+arm*cos(a)+vec2f(arm.y,-arm.x)*sin(a);
      point=vec3f(result.x,p.y,result.y);
    }
    if(tile==10.){point.x-=obj.extra.x*.264*smoothstep(-.556,-.065,p.z);}
    if(tile==12.||tile==13.){
      let hub=vec2f(-.753,-.98);
      let spoke=p.yz-hub;
      point=vec3f(p.x,hub+spoke*cos(obj.extra.y)+vec2f(spoke.y,-spoke.x)*sin(obj.extra.y));
    }
  }else if(k==0||k==12){
    if(tile==21.){
      point.z+=.063*uv.x*sin(t*3.82-10.7*uv.x+1.83*uv.y+p.x*.11);
    }
    if(k==12){point+=.25*obj.extra.x*hinge;}
  }
  return point;
}

fn paletteAt(id:i32,uv:vec2f)->vec4f {
  return textureSample(colors,repeating,uv,clamp(id,0,75));
}
fn campusHash(p:vec2f)->f32 {
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
fn seamMask(uv:vec2f,halfGap:vec2f)->f32{
  let d=.5-abs(fract(uv)-.5);
  let footprint=max(fwidth(uv),vec2f(.0001));
  let a=1.-smoothstep(halfGap-footprint*.48,halfGap+footprint*.48,d);
  return max(a.x,a.y)*(1.-smoothstep(.17,.95,max(footprint.x,footprint.y)));
}
fn campusSky(r:vec3f)->vec3f {
  let daylight=mix(vec3f(.71,.79,.89),vec3f(.25,.43,.69),saturate(r.y));
  let deck=mix(daylight,vec3f(.563,.598,.625),frame.climate.x);
  return mix(vec3f(.106,.113,.123),deck,smoothstep(-.08,.2,r.y));
}
// Match curb masks from the terrain worker. RGB selects one of eight
// surveyed substrates and alpha encodes building / tree contact shadows.
// The terrain material supplies the same 64 KiB growth field as
// grass-field.js in the binding otherwise reserved for room light charts.
fn meadowAt(p:vec2f,h:f32,dist:f32,detail:vec2f)->vec3f{
  let growth=textureSample(roomLight,repeating,mat2x2f(.019078,.011358,-.011358,.019078)*p)-.5;
  let fine=mat2x2f(.147231,-.085612,.085612,.147231)*p+.107*growth.rg;
  let fescue=textureSample(roomLight,repeating,fine)-.5;
  let laid=p+.137*detail+.174*growth.rg+.023*fescue.rg;
  let sod=mat2x2f(.833,.553,-.553,.833)*laid;
  let cut=paletteAt(36,sod/2.27).rgb-vec3f(.322,.379,.1);
  let stem=paletteAt(1,p/2.863).rgb-vec3f(.514,.529,.238);
  var lawn=.671*cut+.43*stem;
  let range=select(24.,50.,frame.lawnInfo.w>1.5);
  if(dist<range){
    let blades=textureSample(closeUp,repeating,sod/1.75,2);
    let rolled=blades.rgb*(.897+.168*blades.a)-vec3f(.426,.493,.241);
    lawn=mix(lawn,rolled*1.117,.829*(1.-smoothstep(11.,range,dist)));
  }
  let stress=dot(growth.rgb,vec3f(.765,.478,.227))+.413*fescue.r+.052*smoothstep(2.,14.,h)-.039;
  let straw=.134*growth.g+.497*fescue.g+.911*fescue.b;
  let faded=.091+.639*smoothstep(-.165,.374,stress)+.27*smoothstep(.013,.29,straw);
  let tone=mix(vec3f(${swatches.turf.join(',')}),vec3f(${swatches.dormant.join(',')}),faded)/255.;
  let across=.9877*p.y-.1564*p.x;
  let nap=sin(across*1.82+.931*growth.r+.057*sin(.186*dot(p,vec2f(.9877,.1564))));
  let stripe=(smoothstep(-.36,.36,nap)-.5)*.031*(1.-.56*faded)*(1.-smoothstep(.31,1.61,fwidth(across)));
  let rough=dot(growth.yzw,vec3f(.018,.069,.082))+dot(fescue,vec4f(.064,.148,.197,.238));
  let grey=dot(lawn,vec3f(.25,.65,.1));
  return max(vec3f(.023),tone+mix(vec3f(grey),lawn,.62)*.87)*(1.+stripe+rough);
}
fn terrainAt(i:Vary,dist:f32)->vec4f {
  let p=i.world.xz;
  let mask=textureSample(detailSheet,clamped,i.uv);
  let m=mix(mask.rgb,smoothstep(vec3f(.132),vec3f(.868),mask.rgb),.69*(1.-smoothstep(7.,34.,dist)));
  let detail=paletteAt(31,p*.026).rgb-.5;

  let uv=mat2x2f(.99984,-.018,.018,.99984)*p;
  let joint=seamMask(uv/1.98,vec2f(.004));
  var road=paletteAt(3,p/3.).rgb;
  // Poured carriageway sections from road-surface.js. Paint remains a
  // separate mask, so the road finish cannot cover crossings or lane lines.
  let johnson=p.y>520.&&p.y<563.&&p.x> -579.&&p.x<432.6;
  let university=p.y>390.&&p.y<428.&&p.x> -819.&&p.x<339.1;
  let paved=(p.x>= -495.8&&p.x< -334.6)||(p.x>= -57.&&p.x<76.9)||p.x>=207.;
  if(m.g>.01&&(johnson||(university&&paved))){
    let slab=vec2f(p.x+.02*p.y,p.y-.02*p.x)/vec2f(4.58,3.31);
    let fines=paletteAt(37,uv/2.23).rgb;
    let seam=seamMask(slab,vec2f(.0017,.0022));
    road=mix(road,fines,.77)*vec3f(1.043,1.023,1.)*(.979+.045*campusHash(floor(slab))-.28*seam);
  }
  var lawn=vec3f(0.);
  if(all(m<vec3f(.999))){lawn=meadowAt(p,i.world.y,dist,detail.yx);}
  var pavement=(paletteAt(37,p/1.94).rgb+vec3f(-.061,-.034,.009))*(1.-.24*joint);
  let gravel=paletteAt(5,p/2.489).rgb;
  let brick=paletteAt(4,uv/1.8).rgb;
  let forest=paletteAt(38,p/1.75).rgb;
  if(dist<38.&&m.r>0.&&m.b<.4){
    let worn=textureSample(closeUp,repeating,p/1.86,5).rgb*(1.-.24*joint);
    pavement=mix(pavement,worn,(1.-smoothstep(10.,38.,dist))*.33);
  }
  let hard=mix(mix(lawn,pavement,m.r),mix(road,vec3f(.928,.902,.83),m.r),m.g);
  let dirt=mix(mix(gravel,brick,m.r),mix(forest,vec3f(.98,.69,.23),m.r),m.g);
  var tint=mix(hard,dirt,m.b);
  let bed=(1.-m.r)*(1.-m.g)*(1.-m.b);
  let piles=saturate((1.-mask.a)*4.1+detail.z*.72+.061)*.48*bed*(1.-smoothstep(10.,26.,dist));
  if(piles>.032){
    let uvFall=mat2x2f(.489,-.872,.872,.489)*p/1.534+detail.gb*.075;
    let fall=textureSample(closeUp,repeating,uvFall,7);
    tint=mix(tint,fall.rgb*(.619+fall.a*.634),piles*clamp(1.+(fall.a-.612)*1.89,.28,1.843));
  }
  // The same splat weights drive snow retention. Cleared, worn
  // pavement remains darker than turf, especially along brick joints.
  let cover=frame.climate.z;
  if(cover>0.){
    let hold=mix(.36-.18*m.g,.87,bed)+.23*detail.y+.081*detail.x;
    let frost=vec3f(.806,.846,.903)*(.95+.05*tint.g);
    tint=mix(tint*(1.-.31*cover),frost,cover*saturate(hold));
  }
  return vec4f(tint*(1.+.17*detail.y)*(.56+.44*mask.a),mix(.86,.67,m.r));
}

fn shopInterior(entry:vec2f,rear:vec2f,slope:vec2f,style:i32,lake:bool)->vec3f{
  // The lakefront has wider display cases than the street cafes.
  // Keep all lights, joinery and display glazing on the room planes.
  let pitch=select(.89,1.53,lake);
  let bay=abs(fract(rear.x/pitch+.5)-.5);
  let menu=1.-smoothstep(.39,.43,max(bay,abs(rear.y-2.17)));
  let line=smoothstep(.28,.46,abs(fract(rear.y*9.)-.5))*(1.-smoothstep(.23,.32,bay));
  let boardLight=.79+.24*smoothstep(1.58,2.85,rear.y);
  let wallTone=select(vec3f(.51,.453,.38),vec3f(.395,.332,.267),style==11);
  let row=abs(fract(rear.x/select(5.34,pitch*4.,lake)+.5)-.5);
  let panel=mix(vec3f(.221,.229,.211),vec3f(.14,.118,.09)+line*.39,smoothstep(.195,.209,row));
  var room=mix(wallTone,panel,menu)*boardLight;
  if(lake){
    let rim=1.-smoothstep(.405,.433,max(bay,abs(rear.y-2.17)));
    let screen=mix(vec3f(.146,.224,.27),vec3f(.394,.461,.476),smoothstep(1.77,2.59,rear.y));
    let display=mix(screen,panel,smoothstep(.168,.196,row));
    room=mix(vec3f(.581,.54,.473)*boardLight,vec3f(.186,.142,.108),rim);
    room=mix(room,display,menu);
  }
  let downlight=.13*exp(-2.4*length(vec2f(row*3.1,rear.y-2.97)));
  room+=vec3f(1.,.831,.621)*downlight;
  let slab=(entry.y-3.58)/min(-.001,slope.y);
  if(rear.y>3.58){
    let tiles=vec2f((entry.x-slab*slope.x)/1.38,slab/1.22);
    let slat=seamMask(tiles,vec2f(.026));
    room=vec3f(.68,.631,.541)*(1.-.32*slat);
    let strip=1.-smoothstep(.04,.08,abs(fract(tiles.y)-.62));
    room+=select(.24,-.089,lake)*strip;
    if(lake){room*=vec3f(.881,.925,1.)*(1.-.27*slat);}
  }
  let counter=entry-2.96*slope;
  if(counter.y<1.11){
    let edge=seamMask(counter*vec2f(select(4.,1.31,lake),.02),vec2f(.016,.001));
    let wood=paletteAt(44,counter.yx/vec2f(1.41,.73)).g;
    room=vec3f(.58,.48,.331)*(.66-.33*edge+.23*wood+.39*smoothstep(.92,1.08,counter.y));
  }
  if(style==11){
    let machine=entry-3.24*slope;
    let front=abs(fract(machine.x/4.41+.5)-.5)*4.41;
    if(machine.y>1.103&&machine.y<1.525&&front<.56){
      room=vec3f(.157,.108,.071)+vec3f(.36,.204,.081)*smoothstep(1.18,1.53,machine.y);
      if(abs(machine.y-1.386)<.046){room+=vec3f(.137,.109,.077);}
    }
  }
  if(lake&&counter.y>.97&&counter.y<1.25){
    let glass=vec3f(.443,.503,.535)+.073*smoothstep(1.12,1.23,counter.y);
    room=mix(glass,vec3f(.214,.166,.127),seamMask(counter*vec2f(.83,3.23),vec2f(.013,.055)));
  }
  return room;
}

fn glassColor(i:Vary,n:vec3f,view:vec3f)->vec3f {
  // Keep the room on a common wall grid when moving across mullions.
  let horizontal=vec3f(n.z,0.,-n.x);
  let eye=vec2f(dot(view,horizontal),view.y);
  let d=max(.16,abs(dot(view,n)));
  let coord=vec2f(dot(horizontal,i.world),i.world.y);
  let style=select(0,i32(max(0.,-floor((i.uv.x+.01)/${roomStride}.))),i.tile<0.);
  let slope=eye/d;
  let plane=(coord-2.91*slope)/vec2f(4.73,3.24);
  let cell=fract(plane);
  let lit=campusHash(floor(coord/vec2f(4.73,3.24)));
  let shelf=select(0.,1.,cell.y<.34&&cell.x<.8);
  let wall=vec3f(.51,.46,.39)*(.76+.24*lit);
  let strip=step(.955,cell.y)*step(.17,cell.x)*step(cell.x,.83);
  let cabinet=step(.655,cell.x)*step(.19,cell.y)*step(cell.y,.72);
  let books=vec3f(.13,.103,.078)+.16*campusHash(floor(cell*vec2f(52.,7.)));
  var room=mix(wall,books,max(shelf,cabinet));
  room+=vec3f(1.,.87,.69)*strip*.48;
  if(style==11||style==1||style==12||style==13||style==14){
    // Tenant programs use the same encoded pane IDs and floor elevations
    // as the authored campus shopfronts. Shared planes run through transoms.
    let floorY=select(select(4.26,4.56,style==11),select(7.78,select(7.45,3.46,style==13),style!=12),style>=12);
    let entry=coord-vec2f(0.,floorY);
    let rear=entry-4.65*slope;
    let aa=min(.084,.002*distance(frame.eyeTime.xyz,i.world)+.006);
    // Cross-fade two fixed layouts. Interpolating bay pitch would slide
    // all the cabinets sideways while approaching the lakeside windows.
    let blend=select(0.,1.-smoothstep(32.,62.,distance(frame.eyeTime.xyz,i.world)),style==1);
    if(blend<1.){room=shopInterior(entry,rear,slope,style,false);}
    if(blend>0.){
      let display=shopInterior(entry,rear,slope,style,true);
      room=mix(room,display,blend);
    }
    let frontPlane=entry-1.42*slope;
    let leg=abs(fract(frontPlane.x/1.326+.25)-.5);
    if(frontPlane.y<.818&&leg<.375){
      if(frontPlane.y>.733){room=vec3f(.527,.383,.243);}
      else if(leg<.032||abs(leg-.335)<.021){room=vec3f(.114,.09,.086);}
    }
    let fixture=entry-2.12*slope;
    let cable=abs(fract(fixture.x/2.23+.5)-.5)*2.23;
    if(fixture.y>2.71&&cable<.013){room*=.29;}
    let bulb=length(vec2f(cable,fixture.y-2.71));
    let pendant=1.-smoothstep(.093-aa,.093+aa,bulb);
    room+=vec3f(.353,.298,.166)*exp(-bulb*4.83);
    room+=vec3f(1.,.94,.77)*pendant;
  }
  let reflected=campusSky(reflect(-view,n));
  let r=.21+.49*pow(max(0.,1.-d),3.);
  let day=mix(room*.76,reflected,r);
  let night=mix(room*vec3f(1.36,1.21,.96)*select(mix(.074,.494,smoothstep(.43,.82,lit)),1.06,style>=11||style==1),reflected*.21,r);
  return mix(day,night,frame.climate.w);
}
fn stoneAt(wall:i32,point:vec2f,base:vec3f)->vec3f {
  let brick=wall==7||wall== -31||wall== -33||wall== -34||wall== -41;
  let armory=wall== -33||wall== -34||wall== -41;
  let size=select(vec2f(.93,.427),vec2f(.211,.0758),brick);
  let st=point/size;
  let blocks=vec2f(st.x+.5*(floor(st.y)-2.*floor(.5*st.y)),st.y);
  let joint=seamMask(blocks,select(.006,.0041,brick)/size);
  let grit=paletteAt(37,point/1.32).rgb-vec3f(.697,.660,.583);
  let age=paletteAt(31,point*.143).g-.5;
  let variation=campusHash(floor(blocks))-.5;
  let color=select(vec3f(.741,.714,.651),vec3f(.62,.376,.286),brick);
  let oxide=vec3f(.539,.36,.295);
  let firing=paletteAt(7,point*vec2f(.217,.357)).rgb-vec3f(.624,.337,.251);
  let unlit=select(color,oxide,armory)*base+grit*.25+age*.09+select(vec3f(0.),firing*.28,brick);
  let seam=select(unlit*.62,vec3f(.672,.549,.468),brick);
  let resolution=1.-smoothstep(.22,1.21,fwidth(st.y));
  return mix(unlit*(1.+.13*variation*resolution),seam,.69*joint);
}
// The relief array slot is rebound per plant family. Use identical
// layers in both passes so foliage casts the visible leaf silhouette.
fn shootMask(tile:f32,uv:vec2f)->f32{
  if(tile>60.5&&tile<69.5&&fract(tile*4.+.0625)>.3125){
    return .07+.93*textureSample(relief,clamped,uv,i32(floor(tile+.5))-61).a;
  }
  return 1.;
}
fn gardenLeaf(tile:f32,uv:vec2f)->vec4f{
  let id=i32(floor(tile+.5));
  if(id==72||id==73){
    let floret=textureSample(relief,clamped,uv,i32(round((tile-f32(id))*16.)));
    return floret*select(1.,1.-smoothstep(.384,.501,length(uv-.5)),id==73);
  }
  if(id<40){return vec4f(1.);}
  return paletteAt(id,uv);
}
fn foliageColor(i:Vary,k:i32,id:i32)->vec4f{
  if(k==2){
    if(i.tile<.5){return vec4f(1.);}
    let blade=vec2f(i.uv.x,(.054+.887*i.uv.y+4.-i.tile)*.25);
    return textureSample(detailSheet,clamped,blade);
  }
  if(k==4){
    let dir=frame.eyeTime.xz-i.local.xz;
    let turn=atan2(dir.x,dir.y)*1.27323954+8.;
    let species=round(i.normal.y);
    let row=floor(.5*species);
    let a=8.*(species-2.*row);
    let sub=clamp(i.uv,vec2f(.009,.005),vec2f(.991,.995));
    let cell=vec2f(a+floor(turn%8.),7.-row);
    let uv=(cell+sub)*vec2f(.0625,.125);
    return textureSample(detailSheet,clamped,uv);
  }
  if(k==20){return textureSample(relief,repeating,i.uv,id*2);}
  if(k==21){return gardenLeaf(i.tile,i.uv);}
  if(k==5||id==30||id==31){
    let cell=select(floor(i.uv.x*4.),i.normal.y,k==5);
    let st=select(vec2f(fract(i.uv.x*4.),i.uv.y),i.uv,k==5);
    let uv=.5*(vec2f(cell%2.,1.-floor(cell*.5))+st);
    let leaf=textureSample(detailSheet,clamped,uv);
    return vec4f(leaf.rgb*leaf.a,leaf.a);
  }
  if(id<1){return vec4f(1.);}
  let d=distance(i.world,frame.eyeTime.xyz)/frame.lawnInfo.z;
  return paletteAt(id,i.uv)*mix(shootMask(i.tile,i.uv),1.,smoothstep(33.,78.,d));
}
fn castsShadow(uv:vec2f,tile:f32)->bool{
  let k=i32(obj.params.x);
  let id=i32(floor(tile+.5));
  if(k==4){return textureSample(detailSheet,clamped,uv).a>=.316;}
  if(k==20){return textureSample(relief,repeating,uv,id*2).a>=.43;}
  if(k==21){return gardenLeaf(tile,uv).a>=.409;}
  if(k==22){
    if(id==33||id==34||id==41){return paletteAt(id,uv).a>=.4;}
    return id!= -12;
  }
  if(k==24){return enamelMask(tile,uv)>.5;}
  return paletteAt(id,uv).a*shootMask(tile,uv)>=select(.48,.31,tile>60.);
}
fn microNormal(i:Vary,n:vec3f,uv:vec2f,layer:i32,amount:f32)->vec4f {
  let info=textureSample(relief,repeating,uv,clamp(layer,0,23));
  let dx=dpdx(i.world);
  let dy=dpdy(i.world);
  let a=cross(dy,n);
  let b=cross(n,dx);
  let s=dpdx(uv);let t=dpdy(uv);
  let tangent=a*s.x+b*t.x;
  let bitangent=a*s.y+b*t.y;
  let unit=sign(dot(a,dx))*inverseSqrt(max(1e-14,max(dot(tangent,tangent),dot(bitangent,bitangent))));
  let tilt=amount*(2.*info.xy-1.);
  return vec4f(normalize(n+unit*(tilt.x*tangent+tilt.y*bitangent)),clamp(info.z,.25,.94));
}
// Match RoadShadows' swept hull in vehicle space. XY are slopes of
// the light ray over the road plane, Z is the roof height, W is LOD fade.
fn sweptHull(p:vec2f,a:vec2f,b:vec2f,ext:vec2f,r:f32)->f32{
  let line=(b-a)*.5;
  let q=p-(a+b)*.5;
  let perp=vec2f(line.y,-line.x)/max(.0001,length(line));
  let d=abs(q)-abs(line)-ext;
  let edge=abs(dot(q,perp))-dot(abs(perp),ext-r)-r;
  return max(max(d.x,d.y),edge);
}
fn vehicleShade(i:Vary)->vec4f{
  let info=i.tint;
  let coach=info.z>2.;
  let ray=info.xy;
  let size=select(vec2f(.902,2.157),vec2f(1.256,5.976),coach);
  var body=sweptHull(i.uv,.211*ray,select(.853,3.076,coach)*ray,size,.161);
  if(!coach){
    body=min(body,sweptHull(i.uv+vec2f(0.,.371),.792*ray,info.z*ray,vec2f(.738,1.18),.194));
  }
  let p=abs(i.uv);
  let dp=p-select(vec2f(.806,1.35),vec2f(1.054,3.12),coach);
  let rubber=length(dp/select(vec2f(.184,.227),vec2f(.261,.334),coach));
  let tire=1.-smoothstep(.452,1.124,rubber);
  let core=length(max(p-size+vec2f(.307,.441),vec2f(0.)));
  let ambient=.594*(1.-smoothstep(.115,.672,core));
  var direct=0.;
  if(body<.069){
    let daylight=visibility(i.world,vec3f(0.,1.,0.));
    direct=.504*(.096+.904*daylight)*(1.-smoothstep(-.057,.069,body));
  }
  let coverage=(1.-(1.-ambient)*(1.-direct)*(1.-.754*tire))*i.tile;
  // The campus framebuffer blends in linear space.
  return vec4f(vec3f(.001,.001,.0016),coverage*(2.-coverage));
}
override surfaceKind:i32 = -1;
fn surface(i:Vary,front:bool)->vec4f {
  let k=select(i32(obj.params.x),surfaceKind,surfaceKind>=0);
  let id=i32(floor(i.tile+.5));
  let point=i.world;
  let delta=select(frame.eyeTime.xyz-point,-point,frame.counts.w==2.);
  let dist=max(.0001,length(delta));
  let view=delta/dist;
  var n=normalize(i.normal);
  if(dot(n,view)<0.){n=-n;}
  let sunDir=frame.dir.xyz;
  let cloud=frame.climate.x;
  let rain=frame.climate.y;
  let snow=frame.climate.z;
  let night=frame.climate.w;
  let day=1.-night;
  let time=frame.eyeTime.w;
  let brightness=1.-.56*cloud-.32*max(rain,snow);
  // Match skyModel at y=0 and weatherTint. The distant shore approaches
  // this value even when rain or snow completely obscures its material.
  let clearAir=mix(vec3f(.75,.83,.91),vec3f(.104,.153,.248),night);
  let deckAir=sqrt((vec3f(.4,.455,.53)+vec3f(.185*snow-.184*rain+.078))*
    mix(vec3f(1.),vec3f(.02,.042,.099),night));
  let grayAir=dot(deckAir,vec3f(.299,.587,.114))*.87;
  let airDusk=saturate((1.-frame.light.b)/.55);
  let stormAir=mix(deckAir,vec3f(grayAir),.53*cloud)*mix(vec3f(1.),vec3f(1.04,.81,.65),airDusk);
  let skyTint=mix(clearAir,stormAir,smoothstep(.25,.95,cloud));
  let blade=k==2||k==3||k==4||k==20||k==21||(k==5&&id==2);
  let cockpit=k==7;
  let wallId=select(id,(id-100)/4,id>=100);
  var color=i.tint*obj.base.rgb;
  var opacity=obj.base.a;
  var rough=.81;
  var metal=0.;
  var window=0.;
  var glow=vec3f(0.);
  var map=-1;
  var uv=i.uv;
  if(k==11){return vec4f(interior(i),interiorOpacity(i));}
  if(k==15){
    let a=abs(uv);
    let d=select(length(max(a-.58,vec2f(0.)))+.58,length(a),i.local.x<0.);
    return vec4f(vec3f(.002),(1.-smoothstep(abs(i.local.x),1.,d))*i.local.y);
  }else if(k==16||k==17){
    let d=uv*2.-1.;
    let mask=saturate(1.-dot(d,d));
    return vec4f(vec3f(.002),mask*mask*select(i.tile,.47,k==17));
  }else if(k==18){
    return vehicleShade(i);
  }else if(k==19&&id== -12){
    // Crossing aprons and curb ramps use the same cast concrete as WebGL.
    // Filter the saw cut over the pixel footprint so it fades at a distance.
    let stone=paletteAt(37,point.xz/1.923).rgb;
    let width=max(fwidth(uv.x),.0001);
    let edge=abs(fract(uv.x+.5)-.5);
    let cut=clamp((.5*width+.0035-edge)/width,0.,min(1.,.007/width));
    color*=stone*(1.-.221*cut);
    rough=.782;
  }else if(k==19&&id<0){
    let p=point.xz;
    let grain=paletteAt(37,p*1.61).rgb;
    color*=.769+.35*grain;
    if(id== -3){
      let peak=max(color.r,max(color.g,color.b));
      let excess=max(0.,peak-.88);
      color*=1.-excess*excess/((.076+excess)*max(.001,peak));
    }
    if(id== -1||id== -2){
      let wear=paletteAt(45,p*1.934).r;
      color*=.71+.422*wear;
      let peak=max(color.r,max(color.g,color.b));
      let excess=max(0.,peak-.88);
      color*=1.-excess*excess/((.076+excess)*max(.001,peak));
      rough=.69;
    }else if((id<= -6&&id>= -9)||id== -13){
      if(id== -9&&length(uv)>.97){discard;return vec4f(0.);}
      let q=uv*vec2f(9.,7.);
      color*=.411-.19*seamMask(q,vec2f(.076));
      metal=.46;rough=.61;
    }else if(id== -10){
      let stud=length(fract(uv*17.)-.5);
      color*=.75+.34*(1.-smoothstep(.21,.34,stud));
    }
  }else if(k==1){
    if(point.y<.001||(point.x>= -24.&&point.x<=144.&&point.z>= -20.&&point.z<select(40.,10.22,point.x>64.))){discard;return vec4f(0.);}
    let soil=terrainAt(i,dist);
    color=soil.rgb;rough=soil.a;
    uv=point.xz/1.94;map=2;
  }else if(k==5&&(point.y<0.||((id>2||point.x>obj.extra.x)&&length(delta.xz)<select(830.,1050.,id>2)))){discard;return vec4f(0.);}
  else if(blade){
    let leaf=foliageColor(i,k,id);
    var cut=.42-.135*smoothstep(15.,78.,dist);
    if(k==2){cut=.55;}
    if(k==3){cut=.446-.212*smoothstep(5.,56.,dist/frame.lawnInfo.z);}
    if(k==20){cut=.366;}
    if(k==21){cut=.35;}
    if(leaf.a<cut){discard;return vec4f(0.);}
    if(k==21&&(id==72||id==73)){
      // Florets store brightness, centre mask and vein relief, not RGB.
      let stamp=leaf.rgb/max(.147,leaf.a);
      let center=smoothstep(.467,.93,stamp.g);
      let ivory=smoothstep(.563,.849,color.b);
      color=mix(color,vec3f(1.,.679,.239),center*(.36+.59*ivory));
      color*=(1.-stamp.g*vec3f(.034,.252,.357)*(1.-.836*ivory))*(.128+stamp.r*.94);
    }else if(k==21&&id==5){
      // The floral mass is a support for overlapping deep green leaves.
      // Project the leaf scan on all three axes to avoid a polar seam.
      let power=n*n*n*n;
      let w=power/dot(power,vec3f(1.));
      let bed=point*1.533;
      let green=w.x*paletteAt(41,bed.yz)+w.y*paletteAt(41,bed.xz)+w.z*paletteAt(41,bed.xy);
      color*=1.17*(green.rgb+vec3f(.231,.314,.126)*(1.-green.a));
    }else if(k==21&&(id==1||id==4)){
      let s=abs(uv.x-.5);
      let f=saturate(uv.y);
      let lines=abs(fract((f-.623*s+s*s*.41)*6.42)-.5);
      let tooth=.032*sin(f*62.+sin(f*17.))+.057*(lines-.5);
      if(.494+tooth-s<.021){discard;return vec4f(0.);}
      let rib=1.-smoothstep(.005,.052,s);
      let branches=1.-smoothstep(.016,.104,lines);
      let bones=(.298*rib+.136*branches*(1.-s))*(1.-smoothstep(2.8,7.6,dist))*select(.41,1.,id==4);
      color=mix(color,vec3f(.94,.926,.762),bones);
      color*=.844+.44*paletteAt(41,point.xz*vec2f(3.83,4.17)+point.y*.974).g;
    }else if(k==21&&id==6){
      let bloom=paletteAt(73,uv);
      color=vec3f(.137,.191,.069)*(1.-bloom.a)+color*bloom.rgb*.824;
    }else{
      color*=leaf.rgb/max(.114,leaf.a);
    }
    if(k==4){color*=1.37;n=normalize(view+vec3f(0.,1.,0.));}
    if(k==2){n=normalize(.4*n+vec3f(0.,1.,0.));color*=vec3f(.928,.814,.919);}
    color=mix(color,vec3f(dot(color,vec3f(.25,.65,.1))),.17);
    if(k==3||k==4||k==21){
      let peak=max(color.r,max(color.g,color.b));
      let excess=max(0.,peak-.818);
      color*=1.-(excess*excess)/((.148+excess)*max(.001,peak));
    }
  }else if(k==5){
    n=vec3f(0.,1.,0.);
  }else if(id== -55){
    let p=point.xz;
    let offset=p-vec2f(${hagenah.x},${hagenah.z});
    let radius=length(offset);
    let noise=paletteAt(31,offset*.38+vec2f(.025,-.039)*time).rg-.5;
    let phase=radius*28.-time*6.7+noise.y*2.4;
    let resolve=1.-smoothstep(1.,4.,fwidth(phase));
    let wave=sin(phase)+.48*sin(radius*37.-8.*time+noise.x*5.);
    let ripple=(noise*.154+.059*wave*offset/max(radius,.25))*resolve;
    let normal=normalize(vec3f(ripple.x,1.,ripple.y));
    let reflection=campusSky(reflect(-view,normal));
    let bottom=vec3f(.334,.373,.292)*(1.+.13*noise.x);
    let pool=mix(bottom,reflection,.065+.71*pow(1.-saturate(dot(view,normal)),4.));
    let foam=(1.-smoothstep(.08,.75,abs(radius-1.08+noise.x*.42)))*smoothstep(.42,.72,noise.y+.51);
    let lit=(pool+.19*foam)*(1.-.46*smoothstep(4.08,4.31,radius));
    return vec4f(lit*lit*(day+.06+localLights(point,normal)),1.);
  }else if(cockpit){
    return vec4f(riderFinish(i,id,color,n,view),opacity);
  }else if(k==8||k==13||(k==10&&id>0)){
    if(k==8){
      uv=select(vec2f(uv.x,(1.+2.*uv.y)/3.),vec2f((i.tile-1.+uv.x)*.5,uv.y/3.),id>0);
    }
    let texel=textureSample(detailSheet,clamped,uv);
    if(texel.a<.4&&(k!=8||id==2)){discard;return vec4f(0.);}
    color*=texel.rgb;
  }else if(k==9){
    let ray=reflect(-view,n);
    let detail=1.-smoothstep(12.,26.,dist);
    let edge=pow(1.-saturate(dot(view,n)),3.);
    let body=id== -2||id== -9||id== -10||id== -12;
    let finish=select(color,color*obj.extra.rgb,body);
    var basePaint=finish;
    var baseMetal=select(0.,.24,body);
    var baseRough=select(.81,.27,body);
    let baseGlow=select(vec3f(0.),color*.47*night,id== -5||id== -15);
    if(detail<1.&&(id== -1||id== -8||id== -13||id== -19)){
      let canopy=paletteAt(31,ray.xy*.781+point.xz*.014).g;
      let field=mix(vec3f(.145,.133,.108),campusSky(ray),smoothstep(-.083,.081,ray.y-.17-(canopy-.53)*.53));
      basePaint=mix(vec3f(.092,.117,.136),field,.43);
      baseMetal=.16;baseRough=.24;
    }
    if(id== -11||id== -18){basePaint*=textureSample(detailSheet,clamped,uv).rgb;}
    if(detail>0.){
      if(id== -1||id== -8||id== -13||id== -19){
        let seal=trafficSeal(id,uv);
        let field=roadEnvironment(ray,point,1.);
        let coat=(.088+.39*edge+.032*rain)*(1.-.94*seal);
        color=mix(vec3f(.133,.163,.176),vec3f(.068,.071,.074),seal);
        opacity*=mix(mix(select(.58,.68,id== -19),1.,edge),.996,seal);
        glow=field*field*coat*(day+.047);
        rough=mix(.245,.79,seal);
      }else if(id== -2||id== -9||id== -10||id== -12){
        color=finish*.81;
        let grain=paletteAt(31,i.local.xz*.77+i.local.y*vec2f(.63,-.68)).r;
        let dirt=(1.-smoothstep(.21,.76,i.local.y))*(.3+.7*grain)*(1.-rain);
        color=mix(color,vec3f(.32,.28,.235),dirt*.27);
        rough=.31-.09*rain+.18*dirt;
        var coat=.037+.167*edge;
        if(id== -9||id== -10){
          let x=abs(uv.x);
          let y=uv.y;
          let grille=select(0.,1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)),id== -9);
          let inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
          let mask=max(max(grille,inlet),1.-smoothstep(.246,.273,y));
          let slats=smoothstep(.6,.873,cos(y*179.))*(1.-smoothstep(.007,.021,fwidth(y)));
          color=mix(color,vec3f(.084,.089,.094)+.139*slats,mask);
          rough=mix(rough,.69,mask);
          coat*=1.-.91*mask;
        }
        let field=roadEnvironment(ray,point,1.);
        glow=field*field*coat*(day+.047);
      }else if(id== -3){
        metal=.79;rough=.36;color*=.82;
      }else if(id== -11||id== -18){
        color=basePaint;
      }else if(id== -5||id== -16){
        let ring=1.-smoothstep(.034,.087,abs(length((uv-vec2f(.394,.44))*vec2f(select(4.9,2.4,id== -16),1.))-.315));
        let lens=1.-smoothstep(.106,.239,abs(uv.x-.317));
        color*=.398+.412*lens+.49*ring;
        rough=.29;
        glow=color*(.47*night+.17*rain);
      }else if(id== -15){glow=color*.47*night;}
    }
    color=mix(basePaint,color,detail);
    metal=mix(baseMetal,metal,detail);
    rough=mix(baseRough,rough,detail);
    glow=mix(baseGlow,glow,detail);
    opacity=mix(obj.base.a,opacity,detail);
  }else if(k==27){
    let p=point.xz;
    if(id==3){
      uv=mat2x2f(.99982,-.018,.018,.99982)*p/1.817;
      let fine=mix(paletteAt(2,p*.726).rgb,textureSample(closeUp,repeating,p/1.469,5).rgb,.841);
      let sand=paletteAt(37,uv).rgb;
      let line=seamMask(uv,vec2f(.0037));
      let grout=seamMask(uv,vec2f(.0118));
      color*=mix(vec3f(.73,.718,.663),mix(sand,fine,.483),.885)*vec3f(1.047,1.039,1.021);
      color*=(.962+.068*campusHash(floor(uv)))*(1.-.32*line-.082*grout);
      map=0;
    }else{
      uv=select(p*.514,vec2f(dot(p,vec2f(.98116,.19318))*.475,point.y*.61),id==1||id==4);
      let worn=paletteAt(37,uv).rgb;
      let grain=mix(paletteAt(5,uv*.87+.181).rgb,paletteAt(10,uv*.469).rgb,.53);
      color*=mix(worn,grain,select(.33,.52,id<=2))*select(vec3f(1.048,1.044,1.028),vec3f(.918,.913,.893),id<=2);
      map=5;
    }
  }else if(k==28){
    if(id== -24||id== -25){
      let phase=select(obj.extra.xz,obj.extra.yw,id== -25);
      return vec4f(walkFace(uv,phase.x,phase.y),1.);
    }
    if(id>= -23&&id<= -20){
      return vec4f(signalFace(-id,uv,select(obj.extra.x,obj.extra.y,(-id)%2==1)),1.);
    }
    if(id==12||id== -13){
      color*=1.+benchGrain(uv,id== -13)*(1.-smoothstep(11.,38.,dist));
      rough=.56;
    }else if(id== -11||id== -5){rough=.4;metal=.51;}
    else if(id>0){color*=paletteAt(id,uv).rgb;}
  }else if(k==24){
    if(enamelMask(i.tile,uv)<.5){discard;return vec4f(0.);}
    if(i.tile>47.5){color*=paletteAt(id,uv).rgb;}
    else{
      color=mix(vec3f(dot(color,vec3f(.2126,.7152,.0722))),color,.88)*.933;
      rough=.372+.104*paletteAt(37,point.xz*3.56+point.y*vec2f(.357,2.88)).r;
    }
  }else if(k==25){
    if(id== -9){color*=cedarDeck(uv);}
    else if(id== -5||id== -11){metal=.39;rough=.43;}
    else if(id>0){color*=paletteAt(id,uv).rgb;}
  }else if(k==26){
    if(id==4){
      uv=mat2x2f(.91,-.34,.34,.91)*point.xz*1.411;
      let bark=textureSample(closeUp,repeating,uv,4);
      color*=mix(bark.rgb,textureSample(closeUp,repeating,uv*1.588+.139,4).rgb,.287)*vec3f(.956,.909,.846)*(.532+.753*bark.a);
      map=20;
    }else if(id>=1){
      let run=vec2f(dot(point.xz,vec2f(n.z,-n.x)),point.y);
      uv=select(run,point.xz,abs(n.y)>.53)*select(.708,1.012,id==1);
      color*=textureSample(closeUp,repeating,uv,5).rgb;
      map=21;
    }
  }else if(k==0||k==12||k==19){
    let glass=id== -1||(id<= -13&&id>= -15)||id== -26;
    let wall=vec2f(dot(point.xz,vec2f(n.z,-n.x)),point.y);
    if(id== -12&&k==12){
      if(textureSample(detailSheet,clamped,uv*vec2f(1.,.4)).a<.28){discard;return vec4f(0.);}
      glow=color*color*night*vec3f(.071,.066,.129);
    }
    if(k==12&&id<= -16&&id>= -29&&id!= -26){
      let cell=select(vec2f(f32(-id-14),1.),vec2f(f32(-id-select(22,23,id<= -27)),0.),id<= -22);
      let mask=textureSample(detailSheet,clamped,(cell+.017+fract(uv)*.966)*vec2f(.125,.08));
      if(mask.a<.285){discard;return vec4f(0.);}
      color*=.196+.98*mask.r;
    }
    if(id== -50){
      // Match cutPickets in landmark-pickets.js, including the shaded recess
      // represented by the closed quad when bars are no longer resolved.
      let footprint=fwidth(uv.x);
      if(footprint>.4){
        color*=.58;
      }else{
        if(uv.y>.055&&uv.y<.945&&abs(fract(uv.x)-.5)>.15+.26*footprint){discard;return vec4f(0.);}
        color*=mix(1.,.8,smoothstep(.2,.4,footprint));
      }
    }
    if((wallId>=7&&wallId<=10&&abs(n.y)<.76)||(wallId<= -33&&wallId>= -36)||wallId== -41||wallId== -31){
      uv=wall/1.24;
      color=stoneAt(wallId,wall,color);
      map=select(9,7,wallId==7||wallId== -33||wallId== -34||wallId== -41);
    }else if(id>=100){
      color*=paletteAt(wallId,wall/3.3).rgb;
    }else if(id>0&&id<76&&(id<16||id>19)){
      let texel=paletteAt(id,uv);
      if(texel.a<.4){discard;return vec4f(0.);}
      if(id==12){color*=mix(texel.rgb,paletteAt(44,uv).rgb*vec3f(1.073,.987,.89),.79);}
      else{color*=texel.rgb;}
      if(id==27||id==30||id>=48){color/=max(.4,texel.a);}
      if(id<=15){map=id;}
    }
    if(glass){
      window=1.;
      if(id!= -1){
        let edge=abs(fract(uv+.5)-.5);
        let px=clamp(fwidth(uv),vec2f(.0003),vec2f(.28));
        let size=select(select(.025,.032,id== -13),.048,id== -15);
        let bars=smoothstep(max(vec2f(0.),vec2f(size)-.44*px),vec2f(size)+.44*px,edge);
        window=bars.x*bars.y;
        color=select(vec3f(.788,.769,.676),vec3f(.165,.198,.177),id== -14||id== -26);
        if(id== -26){
          let diag=abs(fract(vec2f(uv.x+uv.y,uv.x-uv.y)+.5)-.5);
          window*=smoothstep(.007,.034+max(px.x,px.y)*.56,min(diag.x,diag.y));
        }
      }
    }else if(id>=100||(id>=16&&id<=19)){
      let pane=aperture(select(id-16,(id-100)%4,id>=100),i.uv);
      if(pane.a>=0.){window=pane.a;color=pane.rgb;map=-1;}
    }
    if(id== -11||id== -5){metal=.68;rough=.37;}
    if(id== -54||id== -51){
      let brick=wall/vec2f(.2032,.0677);
      let q=brick+vec2f(.5*(floor(brick.y)%2.),0.);
      let joint=seamMask(q,vec2f(.019,.052));
      let soot=paletteAt(31,wall*.18).b;
      let firing=(campusHash(floor(q))-.5)*(1.-smoothstep(.13,.76,fwidth(q.y)));
      color=mix(color*(.916+.18*soot+.25*firing),mix(vec3f(.62,.59,.54),color,.35),joint*.81+.05);
    }
    if(id== -51||id== -52||id== -53){
      let cell=abs(fract(uv)-.5);
      let span=select(vec2f(.278,.319),vec2f(.438,.419),id== -53);
      let pixel=min(vec2f(.4),fwidth(uv))+.001;
      let cover=1.-smoothstep(span-pixel,span+pixel,cell);
      window=cover.x*cover.y;
    }
    if(id== -9||id== -10||id== -3||id== -8||id== -30){
      let proj=select(wall,point.xz,abs(n.y)>.57);
      let stone=paletteAt(37,proj/1.83).rgb;
      color*=.691+.461*stone;
      // Cut stone only. Grain can amplify even a corrected architectural tint.
      if(k==12&&id== -3){
        let stonePeak=max(color.r,max(color.g,color.b));
        let extra=max(0.,stonePeak-.98);
        color*=1.-extra*extra/((.018+extra)*max(.001,stonePeak));
      }
      if(id== -30&&i.tile< -30.125){
        let width=max(fwidth(i.uv.x),.0001);
        let edge=abs(fract(i.uv.x+.5)-.5);
        let coverage=clamp((.5*width+.003-edge)/width,0.,min(1.,.006/width));
        color*=vec3f(1.025,1.024,1.)*(1.-.63*coverage);
      }
      if(id== -9){
        color*=1.-.22*seamMask(proj/vec2f(.91,.46),vec2f(.005));
      }
    }
    if(id== -4){color*=paletteAt(44,wall.yx/vec2f(1.82,.81)).rgb;}
  }
  var sh=1.;
  if(day>0.){sh=visibility(point+select(vec3f(0.),.027*n,id== -30),n);}
  if(map>=0&&dist<74.){
    let rel=microNormal(i,n,uv,map,.71*(1.-smoothstep(13.,74.,dist)));
    n=rel.xyz;rough=mix(rough,rel.w,.59);
  }
  let up=saturate(n.y);
  let wet=rain*up*(1.-metal);
  color*=1.-.175*wet;
  rough=mix(rough,.27,wet);
  if(k!=1&&!cockpit){
    let catchment=select(.67,.18,blade)*smoothstep(.54,.94,up);
    // The shortened tips of low turf peek through the snowpack. Coat
    // those tips like the lawn below, keeping tall reeds and hedges dark.
    let hold=select(catchment,.83,k==2&&i.tile> -1.5);
    color=mix(color,vec3f(.866,.902,.941),hold*snow);
  }
  let lin=color*color;
  let towards=dot(n,sunDir);
  let key=frame.light.rgb*vec3f(1.083,.962,.834)*brightness*sh*day;
  let fill=mix(vec3f(.277,.317,.388),vec3f(.009,.017,.043),night)*(.72+.33*up+.11*towards);
  let direct=key*pow(saturate(towards),.74);
  // Diffuse skylight in deep shadow. Keep a little blue sky bounce on
  // vertical walls rather than raising exposure on the illuminated windows.
  let skyBounce=vec3f(.0021,.0034,.0061)*night*(1.-.76*up);
  var lit=lin*(fill*indirect(point,n)+direct+localLights(point,n))+skyBounce;
  if(blade){
    lit+=lin*key*vec3f(.61,.49,.24)*saturate(-towards);
  }
  if(metal>0.||wet>.02||rough<.66){
    let halfway=normalize(view+sunDir);
    let nh=saturate(dot(n,halfway));
    let nv=saturate(dot(n,view));
    let nl=saturate(towards);
    let a2=max(.002,rough*rough*rough*rough);
    let denom=nh*nh*(a2-1.)+1.;
    let lobe=a2/(3.14159*denom*denom);
    let f0=mix(vec3f(.036),lin,metal);
    let fres=f0+(1.-f0)*pow(1.-saturate(dot(halfway,view)),5.);
    let spec=key*lobe*fres*nl/(.26+3.5*max(nl,nv));
    let reflection=campusSky(reflect(-view,n));
    let env=reflection*reflection*(day+.067);
    lit+=env*(metal*.64+.19*wet)*(.26+.74*fres)+min(vec3f(5.),spec);
  }
  if(window>.01){
    let pane=glassColor(i,n,view);
    lit=mix(lit,pane*pane,window);
  }
  let haze=1.-exp(-max(0.,dist-7.)*(.00114+.006*rain+.011*snow));
  let fogged=mix(sqrt(max(lit+glow,vec3f(0.))),skyTint,haze);
  return vec4f(fogged*fogged,opacity);
}
`;
