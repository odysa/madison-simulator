// Animated parts of the five instrument panels. The numbers, markings and
// lamps come from the same Dash canvas as the original motorcycle models.
// q is measured from its top left, speed is mph and revs are in thousands.
export const gaugesWGSL=`
fn racerTop(k:f32)->f32{
  let d=(k-3.1)/11.9;
  let t=.5*(d+sqrt(d*d+.004));
  return 198.-114.*(1.-pow(max(0.,1.-t),2.1));
}
fn gauge(base:vec3f,q:vec2f)->vec3f{
  let bike=moto.dials.z;
  let revs=moto.dials.x;
  let speed=moto.dials.y;
  let w=fwidth(q);
  if(bike==1.){
    // Gold Wing. Two inset dials below the digital display.
    let p=q-select(vec2f(197.16,412.36),vec2f(314.83,412.36),q.x>256.);
    if(q.y<290.||dot(p,p)>4900.){return base;}
    let e=max(1.,.7*(w.x+w.y));
    let a=radians(select(1.58*clamp(speed,0.,132.),148.+15.*clamp(revs,0.,8.2),q.x>256.));
    let d=vec2f(-sin(a),cos(a));
    let t=dot(p,d);
    let s=abs(dot(p,vec2f(d.y,-d.x)));
    let shaft=step(0.,t)*saturate((66.-t)/e+.5)*saturate((mix(3.1,1.9,t/66.)-s)/e+.5);
    let c=mix(base*(1.-.45*saturate(1.-s/7.)*step(0.,t)*step(t,66.)),vec3f(.97,.97,.95),shaft);
    return mix(c,mix(vec3f(.035),vec3f(.16,.165,.175),saturate((length(p)-8.)/3.)),saturate((12.5-length(p))/e+.5));
  }
  if(bike==2.){
    // V4 R. The scale opens out after 9k. The ring shows road speed.
    let k=select((q.x-26.)/17.,9.+(q.x-179.)/28.,q.x>=179.);
    let y=q.y-9.*pow(saturate(1.-k/9.),1.5);
    let e=max(1.,w.y);
    let bar=smoothstep(33.-e,33.+e,y)*(1.-smoothstep(49.-e,49.+e,y))*step(0.,k)*step(k,17.4);
    let cool=mix(vec3f(.88,.90,.92),vec3f(.96,.62,.16),smoothstep(12.,15.,k));
    let hot=vec3f(.93,.16,.12);
    let lit=select(cool,hot,k>=16.5);
    let rest=select(vec3f(.115,.125,.135),hot*.32,k>=16.5);
    let c=mix(base,mix(rest,lit,step(k,revs))*(.75+.25*step(.16,fract(k*2.))),bar);
    let d=q-vec2f(352.,122.);
    let turn=fract(atan2(d.x,-d.y)/6.2832+.5);
    let ring=1.-smoothstep(3.-.5*e,3.+e,abs(length(d)-55.));
    return mix(c,mix(vec3f(.36,.045,.04),vec3f(1.,.20,.15),step(turn,speed/200.)),ring);
  }
  if(bike==3.){
    // S 1000 RR. Swept tach bar and fine stripes.
    let x=(q.x-26.)/30.2;
    let k=x+(q.y-racerTop(x))*.0065;
    let d=q.y-racerTop(k);
    let px=max(w.y,.7);
    let deep=15.+37.*smoothstep(1.6,9.,k);
    let inside=smoothstep(5.-px,5.+px,d)*(1.-smoothstep(deep-px,deep+px,d))*smoothstep(-.03,.03,k)*(1.-smoothstep(14.97,15.03,k));
    let s=fract(k*6.);
    let line=mix(smoothstep(.12,.30,s)*(1.-smoothstep(.82,1.,s)),.72,smoothstep(.35,.8,fwidth(k*6.)));
    let hot=vec3f(.90,.17,.13);
    let rest=select(vec3f(.115,.150,.165),hot*(.35+.65*line),k>13.98);
    let lit=select(vec3f(.42,.80,.93)*(.42+.58*line),hot*1.1,k>13.98);
    let c=mix(base,mix(rest,lit,1.-smoothstep(revs-.04,revs+.04,k)),inside);
    let needle=(1.-smoothstep(.035,.035+max(.03,fwidth(k)),abs(k-revs)))*smoothstep(2.,4.,d)*(1.-smoothstep(deep+3.,deep+5.,d));
    let row=1.-smoothstep(1.,1.+px,abs(q.y-41.));
    let end=speed/200.*484.;
    return mix(mix(c,vec3f(1.),needle),vec3f(.36,.78,.96),row*(1.-smoothstep(end-3.,end+3.,q.x-14.))*step(.5,speed));
  }
  if(bike==4.){
    // Fat Boy. The red needle is driven by road speed.
    let d=q-moto.panel.xy*.5;
    let a=radians(161.+1.65*clamp(speed,0.,132.));
    let e=max(.6,length(w)*.6);
    let way=vec2f(cos(a),sin(a));
    let t=dot(d,way);
    let s=abs(dot(d,vec2f(-way.y,way.x)));
    let k=(q.x-140.)/232.*24.;
    let cell=(1.-smoothstep(.62,.78,abs(fract(k)-.5)*2.))*step(0.,k)*step(k,24.)*
      smoothstep(306.-e,306.+e,q.y)*(1.-smoothstep(319.-e,319.+e,q.y));
    let lamp=mix(vec3f(.80,.86,.90),vec3f(.93,.25,.17),step(5.5,k*.25));
    let c=mix(base,mix(vec3f(.10,.115,.13),lamp,step(floor(k)*.25,revs-.12)),cell);
    let body=(1.-smoothstep(5.2-.016*t-e,5.2-.016*t+e,s))*step(0.,t)*(1.-smoothstep(160.-e,160.+e,t));
    let hub=1.-smoothstep(36.-e,36.+e,length(d));
    let rim=mix(vec3f(.045,.048,.054),vec3f(.17,.18,.20),smoothstep(26.,35.,length(d))*(.5-.5*d.y/36.));
    return mix(mix(c,vec3f(.93,.27,.17),body),rim,hub);
  }
  // Ninja. Segments switch to red at 10k.
  let k=(q.x-62.)/388.*13.;
  let edge=max(.04,fwidth(k*3.));
  let cell=(1.-smoothstep(.80-edge,.80+edge,abs(fract(k*3.)-.5)*2.))*step(0.,k)*step(k,13.)*
    smoothstep(9.,11.,q.y)*(1.-smoothstep(29.,31.,q.y));
  let cool=mix(vec3f(.62,.72,.80),vec3f(.95,.70,.26),smoothstep(6.5,9.,k));
  let hot=vec3f(.93,.20,.16);
  let lit=step(floor(k*3.)/3.,revs-.17);
  return mix(base,select(mix(cool*.17,cool,lit),mix(hot*.30,hot,lit),k>=9.98),cell);
}
`;
