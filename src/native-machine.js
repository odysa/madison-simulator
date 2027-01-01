import {models,liveryWGSL} from './native-livery.js';

export function writeMachine(renderer,data,k,o,m){
  const u=m.uniforms;
  if(u.moves){
    data[k+24]=models.indexOf(u.bike?.value);
    u.axles.value.toArray(data,k+32);
    u.dye.value.toArray(data,k+36);data[k+39]=u.stop.value;
    u.stripe.value.toArray(data,k+40);
    return true
  }
  const bike=o.userData.motoShadow;
  if(!bike)return false;
  const {front,rear}=bike.wheels;
  const records=1+Math.ceil(bike.shadow.length/2);
  if(renderer.bones+records>renderer.skin.length/16)return false;
  data[k+32]=u.ray.value.x;data[k+33]=u.ray.value.y;data[k+34]=u.resting.value;
  data[k+35]=renderer.bones;data[k+36]=bike.shadow.length;
  const skin=renderer.skin,start=renderer.bones*16;
  skin.set([front.y,front.z,front.w,rear.y,rear.z,rear.w,bike.size.wheelbase,
    bike.pose.rest[0]+.02,bike.pose.rest[2]+.07],start);
  for(let j=0;j<bike.shadow.length;j++)skin.set(bike.shadow[j],start+16+8*j);
  renderer.bones+=records;
  return true
}
export const machineWGSL=liveryWGSL+`
fn wheelDisc(local:vec2f,w:vec3f,ray:vec2f)->f32{
  let e=w.x*ray+vec2f(select(w.z,-w.z,ray.x<0.),0.);
  let p=local-vec2f(0.,w.y)-w.x*ray;
  let q=vec2f((p.y-p.x*e.y/e.x)/w.x,p.x/e.x);
  let f=max(.01,length(q));
  return (f-1.)*f/max(.00001,length(vec2f(q.y/e.x-q.x*e.y/(e.x*w.x),q.x/w.x)));
}
fn bikeContact(i:Vary)->vec4f{
  let ray=obj.ride.xy;
  let base=u32(obj.ride.w);
  let machine=poses[base];
  let front=machine[0].xyz;
  let rear=vec3f(machine[0].w,machine[1].xy);
  let local=i.uv;
  var body=min(wheelDisc(local,front,ray),wheelDisc(local,rear,ray));
  for(var j=0u;j<u32(obj.shape.x);j++){
    let record=poses[base+1u+j/2u];
    let start=record[(j%2u)*2u];
    let end=record[(j%2u)*2u+1u];
    if(start.x>.2&&start.y<.1&&obj.ride.z<.5){continue;}
    let a=start.xyz;
    let b=vec3f(start.w,end.xy);
    let ext=end.zw;
    let low=a.xz+a.y*ray;
    let shape=(b.xz+b.y*ray-low)*.5;
    let q=local-low-shape;
    let across=normalize(vec2f(shape.y,-shape.x)+.00001);
    let r=min(.1,min(ext.x,ext.y));
    let d=vec3f(abs(q)-abs(shape)-ext,abs(dot(q,across))-dot(abs(across),ext-r)-r)+r;
    body=min(body,length(max(d,vec3f(0.)))-r+min(max(max(d.x,d.y),d.z),0.));
  }
  let day=visibility(i.world,vec3f(0.,1.,0.))*frame.sun.w;
  let direct=.504*(.06+.94*day)*(1.-smoothstep(-.057,.069,body));
  let ambient=.3*(1.-smoothstep(.05,.42,length(vec2f(local.x,max(0.,abs(local.y)-machine[1].z*.5+.15)))));
  let f=length((local-vec2f(0.,front.y))/vec2f(front.z+.03,.17));
  let r=length((local-vec2f(0.,rear.y))/vec2f(rear.z+.03,.18));
  let foot=length((local-vec2f(machine[1].w,machine[2].x))/vec2f(.1,.19));
  let contact=.72*max(1.-smoothstep(.45,1.12,min(f,r)),.7*obj.ride.z*(1.-smoothstep(.45,1.12,foot)));
  return vec4f(.001,.001,.002,1.-(1.-direct)*(1.-ambient)*(1.-contact));
}
fn machineFinish(i:Vary,id:i32,n:vec3f,view:vec3f)->vec4f{
  let point=i.world;
  let sh=visibility(point,n);
  let light=keyRadiance()*sh;
  let r=reflect(-view,n);
  let glint=saturate(dot(r,frame.dir.xyz));
  let edge=pow(1.-saturate(dot(n,view)),3.);
  let night=frame.climate.w;
  var b=i.tint;
  var opacity=1.;
  var gloss=.08;
  var coat=0.;
  var emit=0.;
  let px=max(.0002,.5*length(fwidth(point)));
  let uv=i.uv;
  let model=i32(obj.extra.x);
  let dx=dpdx(i.local);
  let dy=dpdy(i.local);
  if(id==1||id==14||id==19||id==20){
    coat=.08;gloss=.36;
    if(id==1){b=livery(model,b,i.local,dx,dy);}
    else if(id==20&&model==0){b=sportRim(b,uv);}
    if(id==19){
      let p=i.local;
      let q=abs(vec2f(atan2(p.x,p.z-.012)*.13,p.y-.09))-vec2f(.128,.04);
      let port=length(max(q+.022,vec2f(0.)))+min(max(q.x,q.y)+.022,0.)-.022;
      if(port<0.){discard;}
      let stripe=1.-smoothstep(.012,.016,abs(dot(p.zy-vec2f(.004,.075),vec2f(.77,.64))));
      b=mix(obj.shape.rgb,obj.coach.rgb,stripe)*smoothstep(0.,.006,port);
    }
  }else if(id==3||id==5){
    let polished=id==5||b.r>.35;
    gloss=select(.17,.56,polished);coat=select(.015,.28,polished);
  }else if(id==18){
    let radius=select(uv.y,uv.y/.3,uv.y<.5);
    let phase=select(uv.x,-uv.x,i.local.z>0.)+step(0.,i.local.x)*.0385;
    let groove=abs(fract(phase*26.+abs(i.local.x)*6.)-.5);
    b*=.72*(1.-.57*(1.-smoothstep(.03,.08+px*64.,groove))*smoothstep(.87,.94,radius));
    b*=1.+.42*(1.-smoothstep(.003,.007+px,abs(radius-.806)));
    gloss=.05;
  }else if(id==10){
    let line=abs(fract(i.local.y*110.)-.5)*2.;
    let w=clamp(px*220.,.08,1.);
    b*=mix(.34+.72*smoothstep(.62-w,.62+w,line),.62,smoothstep(.45,1.,w));
  }else if(id==11){
    let axis=select(obj.ride.zw,obj.ride.xy,i.local.z>0.);
    let r2=length(i.local.yz-axis);
    let row=round((r2-.0653)/.01275);
    let phase=uv.x*42.+row*.34;
    let hole=length(vec2f((fract(phase)-.5)*.1496*r2,r2-.0653-row*.01275));
    let punched=(1.-smoothstep(.0028-px,.0028+px,hole))*min(1.,.0028/px);
    b=(b*.55+vec3f(.375,.372,.365))*(1.-.78*punched);
    gloss=.16*(1.-punched);coat=.22*(1.-punched);
  }else if(id==12){
    let p=(uv-.5)*vec2f(.178,.102);
    let q=abs(p);
    let inside=max(q.x-.0855,q.y-.0475);
    let line=1.-smoothstep(.0007,.0007+px,abs(inside+.0035));
    let x=q.x-.0075;
    let digit=floor(x/.022);
    let d=abs(vec2f(x-(digit+.5)*.022,p.y+.002))-vec2f(.0038,.017);
    let distance=abs(length(max(d,vec2f(0.)))+min(max(d.x,d.y),0.)-.0036)-.0019;
    let ink=(1.-smoothstep(-px,px,distance))*step(0.,x)*step(digit,2.);
    let bolt=1.-smoothstep(.0035,.0035+px,length(q-vec2f(.070,.040)));
    b=mix(vec3f(.90,.90,.885),vec3f(.115,.135,.235),max(ink,.55*line));
    b=mix(b,vec3f(.42),bolt)*(1.-.4*smoothstep(0.,px,inside));
    gloss=.2;
  }else if(id==13){
    let pin=abs(fract(uv.x/.0159)-.5);
    b*=.69+.31*smoothstep(.16,.42,pin);coat=.10;gloss=.2;
  }else if(id==6){
    let light=bikeLamp(model,b,uv,i.local,dx,dy);
    b=light.rgb;emit=max(.05,light.w);gloss=.8;coat=.1*(1.-light.w);
  }else if(id==7){
    if(b.b>.5){
      let x=abs(i.uv.x);
      let y=i.uv.y;
      let core=step(.3+.1*x,y)*step(y,.74-.12*x)*(1.-smoothstep(.86,.9,x));
      b=mix(vec3f(.45,.47,.49),vec3f(.86,.05,.04),core);
      emit=.12+.6*core;
    }else{emit=.25;}
    let stop=obj.shape.w*step(2.*b.g,b.r);
    b=mix(b,vec3f(1.45,.20,.13),stop*.85);
    emit=mix(emit,1.,stop);gloss=.5;coat=.08;
  }else if(id==15||id==21){gloss=.9;coat=.9;}
  else if(id==16){
    let q=min(i.uv,1.-i.uv);
    let trim=1.-smoothstep(.006,.02,min(q.x,q.y*1.3));
    opacity=select(.1+.34*edge+.3*trim,.75,i.uv.y<0.);
    coat=.35+.5*edge;gloss=.9;
  }
  let ambient=mix(vec3f(.33,.39,.42),vec3f(.013,.018,.045),night)+localLights(point,n);
  var result=b*b*mix(ambient+light*saturate(dot(n,frame.dir.xyz)),vec3f(1.),emit);
  if(coat>0.){
    let env=roadEnvironment(r,point,sh);
    result=mix(result,env*env*(1.-.92*night),coat);
  }
  return vec4f(result+gloss*light*pow(glint,104.),opacity);
}
`;
