// Keep the cockpit's measured joints in the same palette as pedestrians.
// Kayak arms need four matrices. Leg poses take one frame and ten points.
export function writeRider(r,data,k,u){
  const type=u.shaft?1:u.bikeFrame?2:0;
  data.set([type,u.dressed?.value??0,r.bones,u.links?.value??0],k+32);
  if(!type)return true;
  if(r.bones+4>r.skin.length/16)return false;
  if(type===1){
    u.shaft.value.toArray(data,k+36);u.axis.value.toArray(data,k+40);
    for(const matrix of u.joints.value)matrix.toArray(r.skin,16*r.bones++)
  }else{
    const offset=16*r.bones;
    u.bikeFrame.value.toArray(r.skin,offset);
    const points=[...u.joints.value,u.bracket.value,u.crankTip.value,u.chainStart.value,u.chainTail.value];
    for(let j=0;j<points.length;j++)points[j].toArray(r.skin,offset+16+j*4);
    r.bones+=4
  }
  return true
}
export const riderWGSL=`
struct Arm { p:vec3f,n:vec3f }
fn fitSleeve(p:vec3f,n:vec3f,offset:u32,dressed:bool)->Arm{
  let id=offset+select(2u,0u,p.x<0.);
  var rest=p-vec3f(sign(p.x)*.29,0.,0.);
  if(dressed){rest.z+=.7*max(0.,rest.z-.008);}
  let t=smoothstep(.207,.348,rest.z);
  let elbow=poses[id]*(1.-t)+poses[id+1u]*t;
  let f=smoothstep(.006,select(.104,.036,dressed),rest.z);
  let cuff=mat3x3f(vec3f(1.,0.,0.),vec3f(0.,.913,.408),vec3f(0.,-.408,.913));
  let seam=poses[id][3].xyz+cuff*rest;
  return Arm(mix(seam,(elbow*vec4f(rest,1.)).xyz,f),normalize(mix(cuff*n,(elbow*vec4f(n,0.)).xyz,f)));
}
fn riderPoint(source:vec3f,normal:vec3f,tile:f32,lever:f32)->Arm{
  let dressed=obj.ride.y>.5;
  if(obj.ride.x==1.&&(tile==10.||tile==11.)){
    return fitSleeve(source,normal,u32(obj.ride.z),dressed);
  }
  if(obj.ride.x!=0.){return Arm(source,normal);}
  var p=source;
  var n=normal;
  let steer=obj.extra.x;
  let brake=obj.extra.z;
  if(abs(lever)>.5){
    let effort=brake*select(1.,smoothstep(.707,.785,-p.z),tile==9.);
    let angle=.191*lever*effort;
    let hinge=vec2f(.24*lever,-.802);
    let xz=hinge+coachTurn(p.xz-hinge,angle);
    let nn=coachTurn(n.xz,angle);
    p=vec3f(xz.x,p.y-effort*.011*smoothstep(.24,.38,abs(source.x)),xz.y);
    n=vec3f(nn.x,n.y,nn.y);
  }
  if(tile==10.){
    let reach=smoothstep(-.556,-.065,p.z);
    p.x-=steer*reach*.264;p.y-=brake*reach*.018;
    let nn=coachTurn(n.xz,steer*.506*reach);
    n=vec3f(nn.x,n.y,nn.y);
  }
  if(dressed&&tile==11.){p+=vec3f(.086*sign(p.x),-.59,.8)*.014*smoothstep(-.6,-.566,source.z);}
  if(tile==12.||tile==13.){
    let hub=vec2f(-.753,-.98);
    p=vec3f(p.x,hub+coachTurn(p.yz-hub,-obj.extra.y));
    n=vec3f(n.x,coachTurn(n.yz,-obj.extra.y));
  }
  if(tile==14.){
    let head=vec2f(0.,-.721);
    let xz=head+coachTurn(p.xz-head,steer);
    let nn=coachTurn(n.xz,steer);
    p=vec3f(xz.x,p.y,xz.y);n=vec3f(nn.x,n.y,nn.y);
  }
  return Arm(p,n);
}
fn paddleShadow(p:vec3f,dir:vec2f)->f32{
  let axis=obj.coach.xyz;
  let L=vec3f(dot(frame.dir.xz,dir),frame.dir.y,dot(frame.dir.xz,vec2f(-dir.y,dir.x)));
  let d=p-obj.shape.xyz;
  let a=dot(L,axis);
  let y=clamp((dot(d,axis)-a*dot(d,L))/max(.0001,1.-a*a),-.9,.9);
  let bar=y*axis-d;
  let t=dot(bar,L);
  let r=.016+.035*(1.-smoothstep(.032,.071,abs(abs(y)-.29)))+.057*smoothstep(.51,.71,abs(y));
  let w=.002+.011*max(0.,t);
  return smoothstep(0.,.055,t)*(1.-smoothstep(-w,w,length(bar-L*t)-r));
}
fn limbContact(a:vec3f,b:vec3f,r:f32,p:vec3f,n:vec3f,light:vec3f)->vec2f{
  let line=b-a;
  let first=a-p;
  let extent=dot(line,line);
  let along=dot(line,first);
  let nearest=first+line*saturate(-along/max(.00001,extent));
  let d2=dot(nearest,nearest);
  let ao=r*r/(r*r+d2)*saturate(.292+.817*dot(n,nearest)*inverseSqrt(d2+.00001));
  let height=dot(first,light);
  let rise=dot(line,light);
  let t=saturate((height*rise-along)/max(.00001,extent-rise*rise));
  let delta=first+t*line;
  let h=height+t*rise;
  let shade=smoothstep(.39*r,1.74*r,h)*(1.-smoothstep(.31*r*r,2.15*r*r,dot(delta,delta)-h*h));
  return vec2f(shade,ao);
}
fn riderContact(world:vec3f,norm:vec3f,tile:f32)->vec2f{
  let start=u32(obj.ride.z);
  let bike=poses[start];
  let scale=vec3f(dot(bike[0].xyz,bike[0].xyz),dot(bike[1].xyz,bike[1].xyz),dot(bike[2].xyz,bike[2].xyz));
  let inv=transpose(mat3x3f(bike[0].xyz,bike[1].xyz,bike[2].xyz));
  let p=inv*(world-bike[3].xyz)/scale;
  let n=normalize(inv*norm);
  let dir=coachTurn(frame.dir.xz,-obj.extra.w);
  let light=normalize(inv*vec3f(dir.x,frame.dir.y,dir.y)/scale);
  let l=poses[start+1u];
  let r=poses[start+2u];
  let a=limbContact(l[0].xyz,l[1].xyz,.072,p,n,light);
  let b=limbContact(l[1].xyz,l[2].xyz,.047,p,n,light);
  let c=limbContact(l[3].xyz,r[0].xyz,.072,p,n,light);
  let d=limbContact(r[0].xyz,r[1].xyz,.047,p,n,light);
  var coverage=max(a,b)+max(c,d);
  if(abs(p.x)<.113&&p.z<-.53&&(tile<10.||tile>=25.)){
    let chain=poses[start+3u];
    let bb=r[2].xyz;
    let side=select(-1.,1.,p.x>=0.);
    let pivot=bb+vec3f(.083*side,0.,0.);
    let bolt=pivot-vec3f(0.,(r[3].yz-bb.yz)*side);
    let span=vec3f(.073,0.,0.);
    let hub=limbContact(bb-span,bb+span,.0217,p,n,light);
    let arm=limbContact(pivot,bolt,.012,p,n,light);
    let boom=limbContact(bb,vec3f(0.,-.489,-.56),.0263,p,n,light)*select(1.,0.,tile==26.);
    let links=limbContact(chain[0].xyz,chain[1].xyz,.0051,p,n,light)*select(.77,0.,tile==25.);
    coverage+=max(max(boom,hub),max(arm,links))*vec2f(.87,1.21);
  }
  return 1.-saturate(coverage)*vec2f(.894,.596);
}
fn riderLine(d:f32,r:f32,px:f32)->f32{
  return saturate(.5+(r-abs(d))*.862/px)*min(1.,2.07*r/px);
}
fn riderFabric(base:vec3f,id:i32,p:vec2f,fabric:vec4f,legs:bool)->vec3f{
  let px=clamp(length(fwidth(p))*.5,.12,4.);
  let nap=fabric.b-.49;
  let yarn=fabric.r-.485-.18*(fabric.a-.21);
  let weave=fabric.g-.455;
  var b=base;
  if(legs&&id==10){
    let edge=p.y+.011*p.x;
    let join=abs(p.x+6.75*sin(.015*p.y)-.08*p.y)-71.-.09*p.y;
    let trim=smoothstep(6.-px,6.+px,edge)*(1.-smoothstep(20.-px,20.+px,edge));
    b=mix(b,vec3f(.62,.084,.129),trim)+.45*riderLine(edge-24.5,.89,px);
    b*=1.-.49*riderLine(join,.83,px)-.25*riderLine(edge-35.,.83,px);
    b*=.974+.16*nap+.28*weave;
  }else if(id==10){
    let panel=abs(p.x+8.3*sin(.0162*p.y+.22)+.016*p.y)-40.7;
    let hem=p.y-13.1+.041*p.x;
    b*=1.-.18*smoothstep(-.7,.7,panel);
    b*=.976+.387*weave+.125*nap+.049*cos(p.y*.149+.67*sin(p.x*.121));
    b*=1.-.37*max(riderLine(panel,1.24,px),riderLine(hem,.919,px));
    b+=vec3f(.11,.122,.137)*riderLine(panel+1.68,.661,px);
  }else if(id==11||id==19){
    if(id==19){
      let turn=p.y+.006*p.x;
      let red=smoothstep(10.-px,10.+px,turn)*(1.-smoothstep(19.-px,19.+px,turn));
      b=mix(b,vec3f(.595,.071,.113),red+riderLine(turn-24.5,1.86,px));
    }
    let ridge=cos(p.x*1.182)*(1.-smoothstep(.84,4.14,px));
    b*=.991+.68*yarn+.17*ridge;
  }else if(id>=20&&id<=24){
    var cell=p/5.9;
    cell.x+=.5*(floor(cell.y)%2.);
    let holes=riderLine(5.9*length(fract(cell)-.5),.76,px);
    b*=.983+.31*nap-.33*holes;
  }else if(id==15){
    let side=abs(p.x+.113*p.y)+.117*p.y-38.6;
    let arc=p.y-16.4-.0048*p.x*p.x-.081*p.x;
    let inset=max(side,-arc)+max(0.,6.2-abs(side+arc))*.28;
    let pad=1.-smoothstep(-.46,.67,inset);
    b*=.817+.173*pad+.411*mix(nap,yarn,pad)-.34*riderLine(inset,.896,px);
    b+=.174*riderLine(side+1.88,.643,px)*smoothstep(.3,3.1,arc);
  }else if(id==17){
    let edge=length(vec2f(max(0.,p.x-15.),p.y-80.62))-8.2;
    b*=.872+.367*(1.-smoothstep(-.24,.87,edge))+.498*weave-.32*riderLine(edge,1.23,px);
  }else{
    let joint=abs(p.y-select(40.,56.,id==9))-.087*p.x;
    let seam=abs(p.x)-select(14.2,10.8,id==9);
    b*=.951+.43*nap-.151*smoothstep(-.26,.72,seam)-.19*riderLine(joint-3.2,1.14,px);
  }
  return max(b,vec3f(.0));
}
`;
