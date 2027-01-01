// The transparent cabin and the paint follow the same pose. Clear the bus
// slots when a car reuses a row previously occupied by an articulated bus.
export function writeTraffic(data,offset,u){
  u.ride.value.toArray(data,offset);
  u.shape.value.toArray(data,offset+4);
  if(u.coach){
    u.coach.value.toArray(data,offset+8);
    u.bend.value.toArray(data,offset+12)
  }else data.fill(0,offset+8,offset+16)
}

// The campus material layout has six per-draw sheets. Traffic shares the
// bindings with interiors, never the textures. Bindings 5..9 hold route
// signs, plates, the wall raster, the half-float tree grid and the canopy.
export const trafficWGSL=`
fn carPoint(source:vec3f,axis:f32,normal:vec3f,isNormal:bool)->vec3f{
  var p=select(source,normal,isNormal);
  if(abs(axis)>5.){
    let center=abs(axis)-10.;
    let side=sign(axis);
    let u=clamp(side*(source.z-center),0.,.68);
    let a=obj.ride.w*1.423;
    if(isNormal){
      let rot=coachTurn(normal.xz,-a*side*sign(.34-u));
      p=vec3f(rot.x,p.y,rot.y);
    }else{
      p.x+=sin(a)*min(u,.68-u);
      p.z=center+side*(.68-(.68-u)*cos(a));
    }
  }else if(axis!=0.){
    let hub=select(vec2f(obj.shape.x,axis),vec2f(0.),isNormal);
    p=vec3f(p.x,hub+coachTurn(p.yz-hub,obj.ride.x));
  }
  return p;
}

// Same 6 m cells, packed wall normals and cell-relative trunks as
// landmark-reflections.js. Looking away from the map retains the sky.
const roadOrigin=vec2f(-3594.,-1800.);
fn roadCell(p:vec2f)->vec2i{return vec2i(floor((p-roadOrigin)/6.));}
fn roadCenter(c:vec2i)->vec2f{return (vec2f(c)+.5)*6.+roadOrigin;}
fn outsideRoad(c:vec2i)->bool{
  return any(c<vec2i(0))||any(c>=vec2i(textureDimensions(roomSun)));
}
fn trafficWalls(background:vec3f,p:vec3f,ray:vec3f,heading:vec2f)->vec3f{
  let slope=ray.y/max(.1,length(ray.xz));
  let samples=select(6,10,frame.lawnInfo.w>.5);
  for(var j=0;j<samples;j++){
    let along=6.4+f32(j)*6.9;
    let cell=roadCell(p.xz+along*heading);
    if(outsideRoad(cell)){break;}
    let data=round(textureLoad(roomSun,cell,0)*255.);
    if(data.a<.5){continue;}
    let angle=data.r*.0245436926;
    let n=vec2f(cos(angle),sin(angle));
    let facing=dot(n,heading);
    if(abs(facing)<.179){continue;}
    let plane=roadCenter(cell)+n*(data.g-128.)*.05;
    let dist=dot(n,plane-p.xz)/facing;
    if(abs(dist-along)>6.1||dist<3.2){continue;}
    let y=p.y+slope*dist;
    let bottom=floor(data.b*.5)*.5;
    let top=data.a*.5;
    if(y<bottom-.546||y>top+.151){continue;}
    let uv=vec2f(dot(p.xz+dist*heading,vec2f(n.y,-n.x))*.342,(y-bottom)*.259);
    let edge=vec2f(1.)-smoothstep(vec2f(.155,.249),vec2f(.204,.311),abs(fract(uv)-.5));
    let exposure=saturate(dot(n*sign(-facing),frame.dir.xz));
    let wall=mix(vec3f(.62,.515,.394),vec3f(.457,.226,.153),data.b%2.);
    let stone=wall*(.616+exposure*.39)*(.826+.096*cos(y*14.)+.058*cos(y*6.58));
    let glass=mix(vec3f(.099,.118,.125),vec3f(.188,.243,.309),campusHash(floor(uv)));
    let face=mix(stone,glass,edge.x*edge.y)*select(1.,1.186,abs(top-y-.27)<.16);
    return mix(background,face,.86*smoothstep(.13,.39,abs(facing))*(1.-.0056*dist));
  }
  return background;
}
fn trafficTree(background:vec3f,p:vec3f,ray:vec3f,heading:vec2f,depth:f32)->vec3f{
  let cell=roadCell(p.xz+heading*depth);
  if(outsideRoad(cell)){return background;}
  let tree=textureLoad(roomPrint,cell,0);
  let h=abs(tree.w);
  let trunk=tree.xz+roadCenter(cell);
  let d=trunk-p.xz;
  let along=dot(d,heading);
  if(h<1.||along<.644){return background;}
  let side=dot(d,vec2f(-heading.y,heading.x));
  let y=p.y+along*ray.y/max(.106,length(ray.xz))-tree.y;
  let pine=tree.w<0.;
  let uv=vec2f(.5+side/(h*select(.891,.616,pine)),y/h);
  if(any(min(uv,1.-uv)<vec2f(.019))){return background;}
  let variation=campusHash(floor(trunk*31.));
  let tile=select(floor(variation*2.99),3.,pine);
  let offset=vec2f(tile%2.,1.-floor(tile*.5));
  let texel=textureSampleLevel(roomProbe,clamped,(offset+uv)*.5,clamp(log2(2.34*along/h),1.,4.));
  let bare=select(frame.foliageYear.x,0.,pine);
  let fall=mix(vec3f(.696,.241,.061),vec3f(.943,.679,.165),variation);
  let tint=select(mix(fall,vec3f(.246,.197,.134),bare),vec3f(.142,.229,.156),pine);
  let canopy=texel.rgb*mix(vec3f(.303,.266,.212),tint,smoothstep(.189,.328,uv.y));
  return mix(background,canopy*(.458+uv.y*.643),.867*smoothstep(.071,.649,texel.a)*(1.-.72*bare));
}
fn trafficReflection(ray:vec3f,p:vec3f)->vec3f{
  let base=roadEnvironment(ray,p,1.);
  if(obj.shape.y<.5||obj.shape.z<.5||ray.y<=-.31||ray.y>=.83){return base;}
  let dir=normalize(ray.xz);
  let pavement=mix(vec3f(.318,.302,.289),campusSky(ray),smoothstep(-.047,.189,ray.y));
  var street=trafficWalls(pavement,p,ray,dir);
  if(frame.lawnInfo.w>.5){street=trafficTree(street,p,ray,dir,17.6);}
  street=trafficTree(street,p,ray,dir,8.47);
  return mix(base,street,.869);
}
`;
