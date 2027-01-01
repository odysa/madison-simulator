import {counters,displays,frontages,plates} from './shop-windows.js';

// Reuse the storefront survey from the GL facade. Signed plate indices
// select either the bar/bakery slot (-) or the other local display (+).
const vec=(...xs)=>'vec'+xs.length+'f('+xs.map(x=>x.toFixed(4)).join(',')+')';
// With 4x MSAA the nine-way switch in the shared facade shader caused
// a large slowdown on Chrome / Apple GPU, even on walls far from a shop.
// Select both fields using the same signed tag. Zero is the unknown plate.
function address([,name,x,z,y,d],tag){
  const plate=plates[name]??(name==='cookies'?-2:-1);
  return `  shop.centerDepth=select(shop.centerDepth,${vec(x,y,z,d)},tag== ${tag});
  shop.plate=select(shop.plate,${plate},tag== ${tag});`
}
const locations=[...displays.map((r,i)=>address(r,-1-i)).reverse(),
  ...counters.map((r,i)=>address(r,i+1))].join('\n');

export const windowWGSL=`
struct Tenant { centerDepth:vec4f, plate:i32 }

// Mirror the horizontal coordinate, clamp vertically and keep the same
// derivatives at either edge so oblique views do not bleed or shimmer.
fn tenantImage(point:vec2f,side:bool)->vec3f{
  let dx=dpdx(point);
  let dy=dpdy(point);
  let st=vec2f(1.-abs(fract(point.x*.5)*2.-1.),point.y);
  if(side){return textureSampleGrad(roomPrint,clamped,st,dx,dy).rgb;}
  return textureSampleGrad(roomProbe,clamped,st,dx,dy).rgb;
}

fn storefront(base:vec3f,world:vec3f,n:vec3f,V:vec3f,tag:i32,range:f32)->vec3f{
  let facing=abs(dot(V,n));
  let axis=vec2f(n.z,-n.x);
  let eye=-vec2f(dot(V.xz,axis),V.y);
  if(tag==0){
    // Library: a bounded box prevents a side wall sliding beyond the
    // eight door panes at the end of the vestibule.
    let offset=world-vec3f(-104.405,9.47,39.47);
    if(obj.extra.z!=${plates.library}.||abs(offset.z)>.14||abs(offset.x)>4.778||
       offset.y<.055||offset.y>3.279||n.z<.986){return base;}
    let pos=vec2f(dot(offset.xz,axis),offset.y-1.65);
    let slope=eye/max(.128,facing);
    let limits=(vec2f(4.75,1.611)-sign(slope)*(pos+vec2f(0.,.039)))/max(vec2f(.0001),abs(slope));
    let depth=clamp(min(limits.x,limits.y),.243,3.58);
    let uv=.5+(pos+slope*depth)/(max(2.13,depth)*vec2f(4.013,1.605));
    let wall=textureSample(roomProbe,clamped,clamp(uv,vec2f(.002),vec2f(.998))).rgb;
    return mix(base,wall*.78,1.-smoothstep(29.,49.,range));
  }
  var shop:Tenant;
${locations}
  if(shop.plate==0){return base;}
  let side=shop.plate<0;
  if(select(obj.extra.z,-obj.extra.y,side)!=f32(shop.plate)){return base;}
  let offset=world-shop.centerDepth.xyz;
  let pos=vec2f(dot(offset.xz,axis),offset.y);
  let slope=eye/max(select(.142,.153,tag<0),facing);
  var hit=pos+slope*shop.centerDepth.w;
  if(tag<0){
    let shirts=tag== -3;
    if(shirts){
      let bay=floor((pos.x+4.30)/8.60);
      hit.x=(hit.x-bay*8.60)*(.84+.09*bay)+bay*1.18;
      if(bay>.5){hit.x=-hit.x;}
    }else{hit.x*=select(.782,.988,side);}
    var picture=tenantImage(hit/vec2f(8.5,3.4)+vec2f(.5,0.),side);
    picture=mix(picture,vec3f(.31,.274,.247),smoothstep(3.33,3.42,hit.y));
    picture=mix(vec3f(.15,.133,.121),picture,smoothstep(0.,.12,hit.y));
    let fade=(1.-smoothstep(24.,select(48.,36.,shirts),range))*smoothstep(.08,.32,facing);
    return mix(base,picture*select(select(.849,.906,side),.92,shirts),fade);
  }
  // Intersect the recessed counter separately from the image plane.
  var wall=tenantImage(hit/vec2f(8.5,3.4)+vec2f(.5,0.),side);
  let ceiling=smoothstep(3.36,3.465,hit.y);
  let reach=(3.4-pos.y)/max(.002,slope.y);
  let grid=vec2f(pos.x+reach*slope.x,reach)/vec2f(1.47,1.75);
  let lamp=1.-smoothstep(.042,.092,length(fract(grid)-.5));
  let paint=select(vec3f(.328,.297,.256),vec3f(.209,.129,.076),side);
  wall=mix(wall,paint+vec3f(.86,.714,.468)*lamp*ceiling,ceiling);
  wall=mix(vec3f(.124,.103,.098),wall,smoothstep(-.05,.046,hit.y));
  let front=pos+slope*select(2.98,2.44,side);
  let band=smoothstep(.008,.058,abs(front.y-1.03));
  let timber=select(vec3f(.178,.088,.052),vec3f(.086,.056,.041),fract(front.x*2.271)>.94);
  wall=mix(mix(vec3f(.388,.246,.139),timber,band),wall,smoothstep(1.04,1.081,front.y));
  return mix(base,wall*select(.761,.834,side),1.-smoothstep(22.,46.,range));
}

// The five V22 interiors occupy three 340 px rows in the lower quarter
// of the original atlas. Only that quarter is uploaded to WebGPU.
const programs=array<vec3f,5>(${frontages.map(row=>vec(...row)).join(',')});
fn servicePlate(uv:vec2f,plate:f32)->vec3f{
  let scale=vec2f(.5,340./1024.);
  let dx=dpdx(uv)*scale;
  let dy=dpdy(uv)*scale;
  let st=vec2f(1.-abs(fract(uv.x*.5)*2.-1.),uv.y);
  let guard=clamp(1.2*(abs(dx)+abs(dy))/scale,vec2f(.004,.013),vec2f(.091,.19));
  let tile=vec2f(fract(plate*.5),1.-(1.+floor(.5*plate))*scale.y);
  let at=tile+scale*clamp(st,guard,1.-guard);
  return textureSampleGrad(roomFabric,clamped,at,dx,dy).rgb;
}
fn furnishedBay(plate:f32,entry:vec2f,slope:vec2f,range:f32)->vec3f{
  let lounge=1.-step(1.,plate);
  let book=1.-step(.1,abs(plate-3.));
  let depth=mix(4.27,8.05,lounge);
  let rise=mix(3.58,3.504,lounge);
  let rear=entry-depth*slope;
  let aa=clamp(.0014*(range+depth)*(1.+length(slope)),.004,.094);
  let left=abs(rear.x);
  // Only the central 6.7 m of Lakeview has a service bar. Alternate
  // seating recesses with the timber book wall outside the counter.
  let outside=smoothstep(3.24-aa,3.34+aa,left)*lounge;
  let alcove=fract((left-3.33)/3.14);
  let bayIndex=floor((left-3.33)/3.14);
  let choice=fract(.618034*bayIndex+.215*sign(rear.x));
  let arc=1.-abs(2.*alcove-1.);
  let crop=mix(3.43+1.46*arc,4.26+.76*arc,step(.5,choice));
  let local=mix(rear.x,sign(rear.x)*crop,outside);
  var wall=servicePlate(vec2f(.5+local/10.2,rear.y/rise),plate);
  wall*=1.-outside*(.025+.196*choice);
  let post=outside*(1.-smoothstep(.025,.04+aa*.22,min(alcove,1.-alcove)));
  wall=mix(wall,vec3f(.232,.149,.089),post);
  let bottom=clamp(entry.y,.01,rise-.01);
  let span=min(depth,select(rise-bottom,bottom,slope.y>=0.)/max(.0001,abs(slope.y)));
  let floorPt=vec2f(entry.x-span*slope.x,span);
  let beam=abs(fract(floorPt/vec2f(1.88,1.31)+.5)-.5);
  let grid=1.-smoothstep(.014,.042+aa*.28,min(beam.x,beam.y));
  let soffit=mix(vec3f(.382,.351,.306),vec3f(.192,.121,.078),lounge)*(1.-.44*grid);
  let floorColor=vec3f(.241,.199,.155)*(.78+.23*smoothstep(.0,1.,depth-span));
  wall=mix(wall,soffit,smoothstep(rise-aa,rise+aa,rear.y));
  wall=mix(floorColor,wall,smoothstep(-aa,aa,rear.y));
  let reach=mix(1.75,2.6,lounge);
  let front=entry-slope*reach;
  let pitch=mix(2.56,3.76,lounge);
  let slot=floor(front.x/pitch+.5);
  let x=abs(front.x-slot*pitch);
  let table=step(.5+book,abs(slot))*(1.-step(1.5,plate)+book);
  let top=max(x-(.492+.31*book),abs(front.y-.758)-.048);
  let leg=max(abs(x-.042)-.044,abs(front.y-.35)-.359);
  let foot=max(x-.338,abs(front.y-.037)-.033);
  let seats=max(abs(x-.763)-.145,abs(front.y-.445)-.038);
  let back=max(abs(x-.875)-.032,abs(front.y-.654)-.296);
  let support=max(abs(abs(x-.763)-.108)-.021,abs(front.y-.215)-.221);
  let frame=min(min(leg,foot),min(support,min(seats,back)));
  let visible=table*smoothstep(reach-.04,reach+.04,span);
  wall=mix(wall,vec3f(.107,.091,.072)+.097*step(.39,front.y),visible*(1.-smoothstep(-aa,aa,frame)));
  wall=mix(wall,vec3f(.414,.256,.138)+.145*smoothstep(.778,.798,front.y),visible*(1.-smoothstep(-aa,aa,top)));
  let lightPt=entry-slope*1.04;
  let bulbX=(fract(lightPt.x/pitch)-.5)*pitch;
  let bulb=length(vec2f(bulbX,lightPt.y-2.51));
  let power=(.32+.68*lounge)*(1.-book)*smoothstep(1.04,1.13,span);
  let cable=(1.-smoothstep(.004,.012+aa,abs(bulbX)))*step(2.51,lightPt.y);
  wall*=1.-.72*power*cable;
  wall+=vec3f(.99,.827,.547)*power*(.24*exp(-6.6*bulb)+.99*(1.-smoothstep(.088-aa,.088+aa,bulb)));
  return wall*(.791+.067*lounge);
}
`;
