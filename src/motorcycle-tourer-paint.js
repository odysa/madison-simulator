// Paint and lamps of the red touring motorcycle for the shader: a silver line
// with a black blade inside it on the fairing, the side case and the trunk,
// the gaps between the panels, the mesh in the side opening and all lamps.
// Points are [z,y] in meters as seen from the side.
const num=v=>{const s=v.toFixed(4).replace(/0+$/,'');return s.endsWith('.')?s+'0':s},at=([a,b])=>`vec2(${num(a)},${num(b)})`;
const steps=(points,make)=>points.slice(1).map((p,i)=>make(at(points[i]),at(p))).join('');
// Distance to a broken line, or to the edge of an area, then below zero inside.
const line=(name,points)=>`float ${name}(vec2 p){float d=9.;${steps(points,(a,b)=>`d=min(d,ownTo(p,${a},${b}));`)}return d;}`;
const area=(name,points)=>`float ${name}(vec2 p){float d=9.,s=1.;${steps([...points,points[0]],(a,b)=>`ownEdge(p,${a},${b},d,s);`)}return d*s;}`;

const nose=[[.184,.876],[.284,.898],[.378,.914],[.483,.919],[.577,.897],[.686,.869],[.715,.854],[.745,.822],[.718,.790],[.636,.719],[.554,.643],[.513,.621],[.378,.617],[.170,.618]];
const noseIn=[[.184,.876],[.354,.876],[.554,.866],[.624,.857],[.668,.844],[.693,.819],[.665,.784],[.612,.731],[.536,.673]];
const box=[[-1.191,.569],[-1.083,.668],[-1.060,.676],[-.786,.665],[-.760,.653],[-.683,.548],[-.692,.539],[-.862,.487],[-1.037,.434],[-1.066,.436],[-1.261,.475]];
const boxIn=[[-.809,.650],[-.758,.547],[-.920,.493],[-1.042,.455],[-1.165,.471]];
const top=[[-1.366,.843],[-1.205,.837],[-1.099,.837],[-1.041,.840],[-1.016,.849],[-.901,.978],[-1.041,.972],[-1.205,.960],[-1.246,.942],[-1.325,.886]];
const topIn=[[-1.304,.853],[-1.205,.853],[-1.064,.860],[-1.046,.872],[-.967,.963]];
const back=a=>[...a].reverse();

export const paint=`
float ownTo(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
void ownEdge(vec2 p,vec2 a,vec2 b,inout float d,inout float s){
  d=min(d,ownTo(p,a,b));
  if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)s=-s;
}
${line('ownNose',nose)}
${line('ownNoseIn',noseIn)}
${area('ownNoseBlade',[...nose.slice(1,11),...back(noseIn.slice(1))])}
${line('ownBox',box)}
${line('ownBoxIn',boxIn)}
${area('ownBoxBlade',[...box.slice(4),...back(boxIn)])}
${line('ownTop',top)}
${line('ownTopIn',topIn)}
${area('ownTopBlade',[...top.slice(0,6),...back(topIn)])}
${area('ownHollow',[[-.510,.542],[-.553,.536],[-.571,.477],[-.540,.490]])}
${line('ownRim',[[-1.092,.706],[-.775,.701],[-.712,.690],[-.664,.643],[-.627,.580],[-.608,.538]])}
${line('ownLid',[[-.885,1.033],[-1.05,1.027],[-1.165,1.009],[-1.283,.953],[-1.402,.860],[-1.440,.855]])}
${line('ownPocket',[[0,0],[.108,.004],[.122,.020],[.130,.080],[.124,.098],[.100,.105]])}
${line('ownCatch',[[.036,.106],[.027,.092],[0,.0925]])}
${line('ownFuel',[[0,-.015],[.060,-.020],[.075,-.036],[.072,-.054],[.045,-.110],[.022,-.130],[0,-.134]])}
const vec3 ownInk=vec3(.052,.052,.055),ownSilver=vec3(.56,.545,.535),ownSeam=vec3(.045,.008,.014);
// A line of the given half width that fades instead of flickering far away.
float ownStroke(float d,float e,float w){return (1.-smoothstep(w-e,w+e,d))*min(1.,w/e*1.2);}
vec3 livery(vec3 b,vec3 p){
  float x=abs(p.x);
  vec2 q=p.zy;
  vec2 w=fwidth(q);float e=max((w.x+w.y)*.6,.0004);
  if(b.r<.12&&q.y>.94&&x<.25){ // loudspeakers beside the console: small holes
    vec2 h=p.xy/.0062,c=vec2(h.x+.5*mod(floor(h.y),2.),h.y);
    float wide=max(fwidth(h.x),fwidth(h.y)),hole=1.-smoothstep(.26-wide*.6,.30+wide*.6,length(fract(c)-.5));
    return b*mix(1.7,mix(2.,.25,hole),1.-smoothstep(.35,.8,wide));
  }
  if(b.r<.12){ // mesh in the side opening
    vec2 h=q*mat2(.92,.39,-.39,.92)/vec2(.0165,.0110),c=vec2(h.x+.5*mod(floor(h.y),2.),h.y);
    c=abs(fract(c)-.5);
    float rib=smoothstep(.30,.42,max(c.y,c.x*.86+c.y*.5)),far=smoothstep(.0015,.006,e);
    return mix(b*mix(.35,1.9,rib),b*.9,far);
  }
  if(q.x>.05&&q.y>.56&&x>.13){
    if(q.y<.96&&q.x<.78){
      float black=(1.-smoothstep(-e,e,ownNoseBlade(q)))*smoothstep(.375,.415,q.x+.6*(q.y-.90))*smoothstep(.690,.750,q.y);
      b=mix(b,ownInk,black);
      b=mix(b,ownSilver,max(ownStroke(ownNose(q),e,.0021),ownStroke(ownNoseIn(q),e,.0018)));
    }
    if(q.y>.96&&q.x>.50&&x<.27)b=mix(b,ownSilver,ownStroke(ownTo(vec2(x,p.z),vec2(.226,.50),vec2(.186,.75)),max(fwidth(x),.0004),.0014));
  }else if(q.x<-.45&&q.x>-.588&&x>.24&&q.y<.56){ // hollow in the cover ahead of the case
    b=mix(b,ownInk,1.-smoothstep(-e,e,ownHollow(q)));
  }else if(q.x<-.588&&q.y<.72&&x>.36&&q.x>-1.27){
    float black=(1.-smoothstep(-e,e,ownBoxBlade(q)))*(1.-smoothstep(.615,.650,q.y))*smoothstep(-1.21,-1.08,q.x);
    b=mix(b,ownInk,black);
    b=mix(b,ownSilver,max(ownStroke(ownBox(q),e,.0021),ownStroke(ownBoxIn(q),e,.0018)));
    b=mix(b,ownSeam,ownStroke(ownRim(q),e,.0014));
  }else if(q.x<-.80&&q.y>.70){
    if(x>.17&&q.y<1.0){
      float black=(1.-smoothstep(-e,e,ownTopBlade(q)))*(1.-smoothstep(.930,.965,q.y))*smoothstep(-1.24,-1.09,q.x);
      b=mix(b,ownInk,black);
      b=mix(b,ownSilver,max(ownStroke(ownTop(q),e,.0021),ownStroke(ownTopIn(q),e,.0018)));
    }
    b=mix(b,ownSeam,ownStroke(ownLid(q),e,.0019));
  }else if(q.x<-1.09&&q.y<.70){ // the lid of the side case, seen from behind
    b=mix(b,ownSeam,ownStroke(min(ownTo(vec2(x,p.y),vec2(.368,.70),vec2(.350,.56)),ownTo(vec2(x,p.y),vec2(.350,.56),vec2(.318,.44))),max(fwidth(x),.0004),.0016));
  }
  if(x<.14&&q.x<.112&&q.x>-.145&&q.y>.80){ // two lids on the middle
    vec2 s=vec2(x,p.z);
    b=mix(b,ownSeam,ownStroke(min(min(ownPocket(s),ownCatch(s)),ownFuel(s)),max((fwidth(p.x)+fwidth(p.z))*.6,.0004),.0014));
  }
  return b;
}
vec4 lamp(vec3 b,vec2 uv,vec3 p){
  float u=uv.x,v=1.-uv.y;
  const vec3 ink=vec3(.030,.032,.038),clear=vec3(.80,.84,.90);
  if(p.z<0.){ // rear: red with a clear bar in it
    float e=max(fwidth(v),.01),rim=smoothstep(.02,.02+e,u)*smoothstep(.03,.03+e,v)*(1.-smoothstep(.95,.95+e,v));
    float bar=within(v,.32,.46)*within(u,.12,.66),rows=.78+.22*step(.5,fract(u*12.)),light=within(v,.62,.86)*within(u,.05,.90);
    vec3 c=mix(vec3(.33,.016,.030),vec3(.60,.030,.045)*rows,light);
    c=mix(c,mix(vec3(.40,.20,.21),vec3(.66,.52,.53),step(.5,fract(u*22.))),bar*.8);
    return vec4(mix(vec3(.12,.008,.014),c,rim),.06+.22*light);
  }
  if(p.y<.6){ // round lamp in the engine cover
    float r=length(uv-.5)*2.,e=max(fwidth(r),.02);
    float cell=.75+.25*step(0.,sin(uv.x*30.))*step(0.,sin(uv.y*30.)),lens=1.-smoothstep(.74-e,.74+e,r);
    return vec4(mix(mix(ink,clear*.75,within(r,.80,.98)),clear*cell,lens),.10+.55*lens*(1.-r*.4));
  }
  if(p.y>1.03||abs(p.x)>.33){ // turn signal in the mirror: clear, amber inside
    float e=max(fwidth(v),.01),rim=smoothstep(.03,.03+e,v)*(1.-smoothstep(.95,.95+e,v));
    float slat=.50+.30*smoothstep(.2,.8,abs(fract(v*5.)-.5)*2.);
    vec3 c=mix(clear*slat,vec3(.80,.56,.24),.28*within(v,.30,.70)*within(u,.12,.88));
    return vec4(mix(ink,c,rim),.08*rim);
  }
  // Headlamp, u from the middle outward: a slanted row of five lights, a chrome
  // bar below it that falls from the nose, fine ribs, and a thin light along
  // the lower edge.
  float e=max(fwidth(v),.008),wide=max(fwidth(u),.004),far=smoothstep(.012,.035,wide);
  float open=smoothstep(.075,.075+wide,u)*(1.-smoothstep(.975-wide,.975,u))*smoothstep(.02,.02+e,v)*(1.-smoothstep(.96-e,.96,v));
  float bar=.82-.27*smoothstep(.05,.34,u)-.36*smoothstep(.62,.97,u),h=clamp((v-bar)/(.96-bar),0.,1.),k=(u-.21)*6.5+.30*h;
  float c=fract(k)-.5,row=step(0.,k)*step(k,5.),over=smoothstep(bar-e,bar+e,v);
  float gap_=smoothstep(.34,.47,abs(c)),lens=exp(-c*c*34.-(h-.42)*(h-.42)*16.)*row;
  vec3 cell=mix(vec3(.10,.108,.122)+vec3(.24,.25,.27)*h*h,vec3(.030,.032,.038),gap_*row);
  cell=mix(cell,vec3(1.,1.,.98),lens);
  cell=mix(cell,vec3(.34,.355,.38),far*.8);
  float ribs=within(u,.20,.74)*within(v,.20,bar-.05)*smoothstep(.25,.85,abs(fract(u*30.)-.5)*2.);
  vec3 below=mix(vec3(.060,.064,.072)+.10*v,vec3(.21,.225,.25),ribs*mix(1.,.45,far));
  vec3 col=mix(below,cell,over);
  col=mix(col,vec3(.80,.82,.85),within(v,bar-.030,bar+.015)*smoothstep(.05,.09,u));
  float line=within(v,.065,.140-.04*u)*within(u,.13,.93)+within(v,.065,.20)*within(u,.13,.148);
  col=mix(col,vec3(.90,.91,.93),min(line,1.));
  float glow=max(over*lens*.45,min(line,1.)*.60);
  // Glossy black where both lamps meet.
  return vec4(mix(mix(ink,vec3(.13,.135,.145),step(u,.06)),col,open),max(.03,glow*open));
}`;
