// Copy the producer's 16 vec4 row into the existing pose buffer. Preserve
// float32 campus coordinates, in particular when far from the map origin.
export function writeContacts(renderer,data,k,image){
  const words=image.data.length,count=words/16;
  if(renderer.bones+count>renderer.skin.length/16)return false;
  data[k+32]=renderer.bones;
  renderer.skin.set(image.data,16*renderer.bones);
  renderer.bones+=count;
  return true
}

export const contactWGSL=`
fn jointGap(p:vec2f,s:vec4f)->f32{
  let a=p-s.xy;
  let b=s.zw-s.xy;
  return length(a-b*saturate(dot(a,b)/max(.000001,dot(b,b))));
}
fn tireGap(p:vec2f,hub:vec2f,x:vec2f,y:vec2f,late:f32)->f32{
  let det=x.x*y.y-y.x*x.y;
  if(abs(det)<.008){
    let axis=x/max(.00001,length(x));
    let span=vec2f(length(x),dot(axis,y));
    let section=mix(x,axis*length(span),late);
    return jointGap(p,vec4f(hub-section,hub+section))-.021;
  }
  let toCircle=mat2x2f(vec2f(y.y,-x.y)/det,vec2f(-y.x,x.x)/det);
  let q=toCircle*(p-hub);
  let r=length(q);
  let scale=min(.351,abs(det)*2.8);
  let radial=select(r/max(.00001,length(transpose(toCircle)*q)),scale,r<.0001);
  return abs(r-1.)*mix(scale,clamp(radial,.012,1.85),late)-.019;
}
fn visitorContact(i:Vary,table:bool)->vec4f{
  let at=u32(obj.ride.x)+4u*u32(round(i.tile));
  let legs=poses[at];
  let limbs=poses[at+1u];
  let arms=poses[at+2u];
  let features=poses[at+3u];
  let p=i.world.xz;
  let sun=frame.dir.xyz;
  let visibilityHere=visibility(i.world,vec3f(0.,1.,0.))*frame.sun.w;
  let info=features[0];
  if(table){
    let plane=features[3];
    if(distance(p,plane.zw)>.522){discard;}
    let ray=-sun.xz/max(.05,sun.y);
    let ground=p+.764*ray;
    let torso=1.-smoothstep(-.08,.043,min(jointGap(ground,legs[0])-.174,jointGap(ground,legs[1])-.111));
    let hands=1.-smoothstep(.022,.086,min(jointGap(p,features[1]),jointGap(p,features[2])));
    let cup=1.-smoothstep(.022,.054,jointGap(p,vec4f(plane.xy,plane.xy+.136*ray)));
    let amount=max(torso,max(hands,cup))*(.117+.321*visibilityHere)+
      .224*(1.-smoothstep(.017,.076,distance(p,plane.xy)));
    return vec4f(.003,.002,.002,amount*info.w);
  }
  let axis=normalize(sun.xz+vec2f(.000001));
  let late=1.-smoothstep(.275637,.601815,sun.y);
  let a=axis*(.553*late);
  let squash=mat2x2f(vec2f(1.,0.)-a*axis.x,vec2f(0.,1.)-a*axis.y);
  var gap=1.e5;
  // Torso, head, two legs and two arms use projected limb segments.
  for(var j=0u;j<10u;j++){
    let e=poses[at+j/4u][j%4u];
    var r=select(.086,.061,(j%2u)==1u);
    if(j<2u){r=select(.203,.109,j==1u);}
    if(j>5u){r=.064;}
    gap=min(gap,jointGap(squash*p,vec4f(squash*e.xy,squash*e.zw))-r);
  }
  var shade=1.-smoothstep(-.065,.072,gap);
  let feet=vec2f(jointGap(p,arms[2]),jointGap(p,arms[3]));
  let closest=min(feet.x,feet.y);
  var ao=0.;
  if(info.z>.5){
    let hubs=features[1];
    let axes=features[2];
    let tires=min(tireGap(p,hubs.xy,axes.xy,axes.zw,late),
                  tireGap(p,hubs.zw,axes.xy/info.z,axes.zw/info.z,late));
    let bar=min(jointGap(p,hubs),jointGap(p,vec4f(hubs.xy,legs[0].zw)))-.024;
    shade=max(shade,.77*(1.-smoothstep(-.026,.045,min(tires,bar))));
    ao=.62*(1.-smoothstep(.009,.044,closest))+.15*(1.-smoothstep(0.,.151,closest));
  }else{
    let pinch=vec2f(1.)-smoothstep(vec2f(.035),vec2f(.091),feet);
    let soft=vec2f(1.)-smoothstep(vec2f(.048),vec2f(.224),feet);
    let amount=.5*pinch*info.xy+.183*soft*(.42+.58*info.xy);
    ao=max(amount.x,amount.y);
  }
  let penumbra=.086*(1.-smoothstep(.02,.35,closest));
  let alpha=.51*shade*(.07+.93*visibilityHere);
  return vec4f(.002,.002,.004,(1.-(1.-alpha)*(1.-ao)*(1.-penumbra))*info.w);
}
`;
