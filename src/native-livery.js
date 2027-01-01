import {racer,tourer} from './motorcycle-decals.js';

// Paint and lamps of the five motorcycles for WebGPU, as motorcycle-*-paint.js
// draws them for WebGL 2. The model is its place in this list.
export const models=['sport','tourer','vfour','racer','cruiser'];

// Every outline lies in one table. line() is the distance to a broken line,
// area() that to a closed edge, negative inside.
const back=a=>[...a].reverse(),table=[];
const put=points=>{const first=table.length;table.push(...points);return `${first}u,${points.length}u`};
const line=(points,q)=>`liveryLine(${q},${put(points)})`;
const area=(points,q)=>`liveryArea(${q},${put(points)})`;
const {nose,noseIn,box,boxIn,top,topIn}=tourer;

const sport=`
const ebony=vec3f(.055,.053,.058);
const pearl=vec3f(.91,.92,.93);
const gold=vec3f(.96,.63,.13);
const yellow=vec3f(.98,.80,.20);
fn liveryReach(way:vec2f,px:mat2x2f)->f32{return max(dot(abs(way*px),vec2f(1.)),.0002);}
fn liveryPast(q:vec2f,px:mat2x2f,l:vec3f)->f32{return saturate((dot(l.xy,q)-l.z)/liveryReach(l.xy,px)+.5);}
fn liveryUnder(e:vec3f,h:f32,w:f32)->vec3f{return saturate((e-h)/w+.5);}
fn liveryStripes(b:vec3f,line:vec3f,s:vec3f,t:vec3f)->vec3f{
  return b+(ebony-b)*s.x+(line-ebony)*(s.y-s.z)+(pearl-ebony)*(t.x-t.y)+(b-ebony)*t.z;
}
fn sportLetters(q:vec2f,e:f32)->f32{
  let i=clamp(floor(q.x/.92),0.,2.);
  let c=vec2f(q.x-i*.92,q.y);
  var d:f32;
  if(i<.5){d=min(liveryBox(c,vec2f(0.),vec2f(.24,1.)),max((abs(c.x-.17-.96*abs(c.y-.5))-.145)*.72,abs(c.y-.5)-.5));}
  else if(i<1.5){
    let bowl=max(max(liveryBox(c,vec2f(0.,.38),vec2f(.78,1.)),(c.x+abs(c.y-.69)-.95)*.7),-liveryBox(c,vec2f(.24,.59),vec2f(.54,.80)));
    d=min(min(liveryBox(c,vec2f(0.),vec2f(.24,1.)),bowl),max((abs(c.x-.66+.62*c.y)-.15)*.85,abs(c.y-.25)-.25));
  }else{d=min(liveryBox(c,vec2f(0.,.78),vec2f(.8,1.)),liveryBox(c,vec2f(.28,0.),vec2f(.52,1.)));}
  return saturate(.5-d/e)*saturate(.5-liveryBox(q,vec2f(0.),vec2f(2.64,1.))/e);
}
fn sportFigures(q:vec2f,e:f32)->f32{
  let i=clamp(floor(q.x/2.35),0.,2.);
  let c=vec2f(q.x-i*2.35,q.y);
  var d=min(min(liveryBox(c,vec2f(0.,.83),vec2f(1.9,1.)),liveryBox(c,vec2f(0.),vec2f(1.9,.17))),
    min(liveryBox(c,vec2f(0.,.42),vec2f(.2,1.)),liveryBox(c,vec2f(1.7,0.),vec2f(1.9,.58))));
  if(i<2.){d=min(d,liveryBox(c,vec2f(0.,.415),vec2f(1.9,.585)));}
  if(i!=1.){d=min(d,liveryBox(c,vec2f(0.),vec2f(.2,.58)));}
  if(i==2.){d=min(d,liveryBox(c,vec2f(1.7,.42),vec2f(1.9,1.)));}
  return saturate(.5-d/e)*saturate(.5-liveryBox(q,vec2f(0.),vec2f(6.6,1.))/e);
}
fn sportWord(at:vec2f,middle:vec2f,way:vec2f,side:f32)->vec2f{
  let q=at-middle;
  return vec2f(dot(q,vec2f(way.x,-way.y))*select(1.,-1.,side>0.),dot(q,way.yx));
}
fn sportLivery(b:vec3f,p:vec3f,dx:vec3f,dy:vec3f)->vec3f{
  let x=abs(p.x);
  let q=p.zy;
  let px=mat2x2f(dx.zy,dy.zy);
  var c=b;
  if(b.g<.3){
    let h=q.y+.38*q.x;
    let w=liveryReach(vec2f(.38,1.),px);
    let field=liveryPast(q,px,vec3f(-.5235,-.852,-.3471))*liveryPast(q,px,vec3f(-.977,-.215,-.3855))
      *max(liveryPast(q,px,vec3f(.436,-1.,-.1955)),liveryPast(q,px,vec3f(-.1253,-1.,-.271)));
    let s=liveryUnder(vec3f(.2863,.279,.264),h,w);
    c=mix(b,pearl,field*(1.-s.x));
    c=mix(c,gold,(s.y-s.z)*liveryPast(q,px,vec3f(.19,-1.,-.2525)));
    let at=select(vec3f(.221,.2235,.051),vec3f(.238,.2185,.061),p.x>0.);
    let k=sportWord(q,at.xy,vec2f(.932,.363),p.x)/vec2f(at.z,.030);
    c=mix(c,ebony,sportLetters(vec2f(k.x-.12*k.y+1.32,k.y+.5),liveryReach(vec2f(.363,.932),px)/.030));
  }else if(x>.045&&q.x>-.22&&q.x<.16&&q.y>.69){
    let h=q.y+.225*q.x;
    let w=liveryReach(vec2f(.225,1.),px);
    let tank=q.y>.7656+.3505*q.x;
    let s=liveryUnder(vec3f(.8225,.8075,.793),h,w);
    c=liveryStripes(b,gold,s,liveryUnder(select(vec3f(.784,.7245,.7125),vec3f(.784,.7305,.710),tank),h,w));
    c=mix(b,mix(ebony,c,liveryPast(q,px,vec3f(.4,-1.,-.859))),
      s.x*liveryPast(q,px,vec3f(.4,-1.,-.874))*liveryPast(q,px,vec3f(.09,-1.,-.8439)));
    var field:f32;
    if(tank){field=liveryPast(q,px,vec3f(-.3505,1.,.775))*liveryPast(q,px,vec3f(.1733,1.,.7277));}
    else{field=liveryPast(q,px,vec3f(.3505,-1.,-.7555))*liveryPast(q,px,vec3f(-.59,1.,.7055));}
    c=mix(b,c,field*liveryPast(q,px,vec3f(.876,.482,.221)));
  }else if(x>.045&&q.x<-.53&&q.y>.84){
    let far=max(q.x+.8,.02);
    let h=(q.y-.942)/far;
    let w=liveryReach(vec2f(h,-1.),px)/far;
    let s=liveryUnder(vec3f(-.312,-.326,-.390),h,w);
    let t=liveryUnder(vec3f(-.405,-.450,-.464),h,w);
    c=b+(ebony-b)*s.x+(pearl-ebony)*(s.y-s.z)+(yellow-ebony)*(t.x-t.y)+(pearl-ebony)*t.z;
    c=mix(b,mix(c,b,liveryUnder(vec3f(-.487),h,w).x),liveryPast(q,px,vec3f(0.,1.,.8675)));
  }else if(x>.08){
    if(q.x>.1&&q.y<.42){
      let s=liveryUnder(vec3f(.357,.330,-1.),q.y+.387*(q.x-.27),liveryReach(vec2f(.387,1.),px));
      c=mix(mix(b,ebony,s.x),pearl,s.y);
      c=mix(b,c,liveryPast(q,px,vec3f(.8125,.583,.3759))*liveryPast(q,px,vec3f(.503,.864,.3467))*liveryPast(q,px,vec3f(-1.,-.1076,-.3748)));
    }else if(q.x>.25&&q.y<.75){
      let d=max(0.,q.x-.545);
      let h=q.y+.285*(q.x-.4)+1.9*d*d;
      let w=liveryReach(vec2f(.285+3.8*d,1.),px);
      var t=liveryUnder(vec3f(1.,.5825,.5679),q.y+.352*(q.x-.4),liveryReach(vec2f(.352,1.),px));
      t.x=liveryUnder(vec3f(.6911),h,w).x;
      c=liveryStripes(b,gold,liveryUnder(vec3f(.7358,.7156,.7012),h,w),t);
      let front=max(liveryPast(q,px,vec3f(0.,1.,.6565)),max(liveryPast(q,px,vec3f(-.572,.82,.2255)),liveryPast(q,px,vec3f(-.973,.231,-.3327))));
      c=mix(b,c,front*liveryPast(q,px,vec3f(.5987,-.801,-.321))*liveryPast(q,px,vec3f(.1228,-1.,-.6448)));
      let e=liveryReach(vec2f(.335,.942),px);
      let k=sportWord(q,vec2f(.427,.6335),vec2f(.942,.335),p.x)/.042;
      let n=sportWord(q,vec2f(.316,.584),vec2f(.942,.335),p.x)/.0115;
      c=mix(c,ebony,max(sportLetters(vec2f(k.x-.2*k.y+1.32,k.y+.5),e/.042),sportFigures(vec2f(n.x-.2*n.y+3.3,n.y+.5),e/.0115)));
    }else if(q.x>.53&&q.y>.80){
      let d=max(.6-q.x,0.);
      let k=saturate((.735-q.x)*11.);
      let h=q.y+.42*(q.x-.64)+2.6*d*d;
      let w=liveryReach(vec2f(.42-5.2*d,1.),px);
      let one=.870-.47*(q.x-.635);
      let two=.8695-.2*(q.x-.632);
      c=liveryStripes(b,yellow,liveryUnder(vec3f(.906,.903,.903-.008*k),h,w),vec3f(liveryUnder(vec3f(.8995-.012*k),h,w).x,0.,0.));
      let t=liveryUnder(vec3f(0.,-.0070,-1.),q.y-max(one,two),liveryReach(vec2f(select(.2,.47,one>two),1.),px));
      c=mix(b,mix(mix(c,ebony,t.x),b,t.y),liveryPast(q,px,vec3f(.8,.6,.996)));
    }
  }
  if(x>.05&&p.y>.86&&p.z>.11&&p.z<.36){
    let l=vec2f(.216,.913);
    let e=length(px[0])+length(px[1]);
    let d=min(liverySpan(q,vec2f(.122,.980),l),liverySpan(q,l,vec2f(.178,.868)));
    let w=max(e,.0004);
    c=mix(c,vec3f(.020,.035,.015),(1.-smoothstep(.0008,.0008+w,d))*min(1.,.0020/w));
  }
  return c;
}
// A thin lime line near the edge of the rim, in two arcs that begin with two dashes.
fn sportRim(b:vec3f,uv:vec2f)->vec3f{
  let turn=uv.x*2.;
  let e=max(fwidth(turn),.0005);
  let a=fract(turn)+(uv.y-.214)*2.4;
  let w=max(fwidth(uv.y),.0002);
  let on=saturate((a-vec3f(.020,.050,.080))/e+.5)-saturate((a-vec3f(.042,.072,.50))/e+.5);
  return mix(b,vec3f(.431,.824,.294),(on.x+on.y+on.z)*(saturate((uv.y-.2112)/w+.5)-saturate((uv.y-.2168)/w+.5)));
}
fn sportLamp(uv:vec2f)->vec4f{
  let u=uv.x;
  let v=uv.y;
  let e=max(fwidth(v),.01);
  let k=u*8.+v*2.6;
  let open=smoothstep(.17,.21,u+.10*abs(v-.45))*(1.-smoothstep(.965,.985,u))*smoothstep(.03,.03+e,v)*(1.-smoothstep(.87-e,.87,v));
  let cell=fract(sin(floor(k)*12.9+floor(v*2.4)*4.1)*437.5);
  let slat=abs(fract(k)-.5)*2.;
  let glass=mix(vec3f(.16,.18,.22),vec3f(.78,.83,.92),mix(cell,slat,.35));
  let rows=max(liveryWithin(v,e,.56,.78),.85*liveryWithin(v,e,.16,.44));
  let light=max(open*rows*smoothstep(.34,.62,u),open*.62*smoothstep(.40,.80,u));
  return vec4f(mix(vec3f(.022,.023,.027),mix(glass,vec3f(1.,1.,.98),light),open),light);
}`;

const tour=`
fn tourerStroke(d:f32,e:f32,w:f32)->f32{return (1.-smoothstep(w-e,w+e,d))*min(1.,w/e*1.2);}
fn tourerLivery(paint:vec3f,p:vec3f,dx:vec3f,dy:vec3f)->vec3f{
  let ink=vec3f(.052,.052,.055);
  let silver=vec3f(.56,.545,.535);
  let seam=vec3f(.045,.008,.014);
  let x=abs(p.x);
  let q=p.zy;
  let wide=abs(dx)+abs(dy);
  let e=max((wide.z+wide.y)*.6,.0004);
  let ex=max(wide.x,.0004);
  var b=paint;
  if(b.r<.12&&q.y>.94&&x<.25){
    let h=p.xy/.0062;
    let c=vec2f(h.x+fract(floor(h.y)*.5),h.y);
    let w=max(wide.x,wide.y)/.0062;
    let hole=1.-smoothstep(.26-w*.6,.30+w*.6,length(fract(c)-.5));
    return b*mix(1.7,mix(2.,.25,hole),1.-smoothstep(.35,.8,w));
  }
  if(b.r<.12){
    let h=q*mat2x2f(.92,.39,-.39,.92)/vec2f(.0165,.0110);
    let c=abs(fract(vec2f(h.x+fract(floor(h.y)*.5),h.y))-.5);
    let rib=smoothstep(.30,.42,max(c.y,c.x*.86+c.y*.5));
    return mix(b*mix(.35,1.9,rib),b*.9,smoothstep(.0015,.006,e));
  }
  if(q.x>.05&&q.y>.56&&x>.13){
    if(q.y<.96&&q.x<.78){
      let black=(1.-smoothstep(-e,e,${area([...nose.slice(1,11),...back(noseIn.slice(1))],'q')}))
        *smoothstep(.375,.415,q.x+.6*(q.y-.90))*smoothstep(.690,.750,q.y);
      b=mix(b,ink,black);
      b=mix(b,silver,max(tourerStroke(${line(nose,'q')},e,.0021),tourerStroke(${line(noseIn,'q')},e,.0018)));
    }
    if(q.y>.96&&q.x>.50&&x<.27){b=mix(b,silver,tourerStroke(liverySpan(vec2f(x,p.z),vec2f(.226,.50),vec2f(.186,.75)),ex,.0014));}
  }else if(q.x<-.45&&q.x>-.588&&x>.24&&q.y<.56){
    b=mix(b,ink,1.-smoothstep(-e,e,${area(tourer.hollow,'q')}));
  }else if(q.x<-.588&&q.y<.72&&x>.36&&q.x>-1.27){
    let black=(1.-smoothstep(-e,e,${area([...box.slice(4),...back(boxIn)],'q')}))
      *(1.-smoothstep(.615,.650,q.y))*smoothstep(-1.21,-1.08,q.x);
    b=mix(b,ink,black);
    b=mix(b,silver,max(tourerStroke(${line(box,'q')},e,.0021),tourerStroke(${line(boxIn,'q')},e,.0018)));
    b=mix(b,seam,tourerStroke(${line(tourer.rim,'q')},e,.0014));
  }else if(q.x<-.80&&q.y>.70){
    if(x>.17&&q.y<1.){
      let black=(1.-smoothstep(-e,e,${area([...top.slice(0,6),...back(topIn)],'q')}))
        *(1.-smoothstep(.930,.965,q.y))*smoothstep(-1.24,-1.09,q.x);
      b=mix(b,ink,black);
      b=mix(b,silver,max(tourerStroke(${line(top,'q')},e,.0021),tourerStroke(${line(topIn,'q')},e,.0018)));
    }
    b=mix(b,seam,tourerStroke(${line(tourer.lid,'q')},e,.0019));
  }else if(q.x<-1.09&&q.y<.70){
    let s=vec2f(x,p.y);
    b=mix(b,seam,tourerStroke(min(liverySpan(s,vec2f(.368,.70),vec2f(.350,.56)),liverySpan(s,vec2f(.350,.56),vec2f(.318,.44))),ex,.0016));
  }
  if(x<.14&&q.x<.112&&q.x>-.145&&q.y>.80){
    let s=vec2f(x,p.z);
    b=mix(b,seam,tourerStroke(min(min(${line(tourer.pocket,'s')},${line(tourer.catch,'s')}),${line(tourer.fuel,'s')}),
      max((wide.x+wide.z)*.6,.0004),.0014));
  }
  return b;
}
fn tourerLamp(uv:vec2f,p:vec3f)->vec4f{
  let u=uv.x;
  let v=1.-uv.y;
  let ink=vec3f(.030,.032,.038);
  let clear=vec3f(.80,.84,.90);
  let fv=fwidth(v);
  let fu=fwidth(u);
  if(p.z<0.){
    let e=max(fv,.01);
    let rim=smoothstep(.02,.02+e,u)*smoothstep(.03,.03+e,v)*(1.-smoothstep(.95,.95+e,v));
    let bar=liveryWithin(v,fv,.32,.46)*liveryWithin(u,fu,.12,.66);
    let rows=.78+.22*step(.5,fract(u*12.));
    let light=liveryWithin(v,fv,.62,.86)*liveryWithin(u,fu,.05,.90);
    var c=mix(vec3f(.33,.016,.030),vec3f(.60,.030,.045)*rows,light);
    c=mix(c,mix(vec3f(.40,.20,.21),vec3f(.66,.52,.53),step(.5,fract(u*22.))),bar*.8);
    return vec4f(mix(vec3f(.12,.008,.014),c,rim),.06+.22*light);
  }
  if(p.y<.6){
    let r=length(uv-.5)*2.;
    let e=max(fwidth(r),.02);
    let cell=.75+.25*step(0.,sin(uv.x*30.))*step(0.,sin(uv.y*30.));
    let lens=1.-smoothstep(.74-e,.74+e,r);
    return vec4f(mix(mix(ink,clear*.75,liveryWithin(r,e,.80,.98)),clear*cell,lens),.10+.55*lens*(1.-r*.4));
  }
  if(p.y>1.03||abs(p.x)>.33){
    let e=max(fv,.01);
    let rim=smoothstep(.03,.03+e,v)*(1.-smoothstep(.95,.95+e,v));
    let slat=.50+.30*smoothstep(.2,.8,abs(fract(v*5.)-.5)*2.);
    let c=mix(clear*slat,vec3f(.80,.56,.24),.28*liveryWithin(v,fv,.30,.70)*liveryWithin(u,fu,.12,.88));
    return vec4f(mix(ink,c,rim),.08*rim);
  }
  let e=max(fv,.008);
  let wide=max(fu,.004);
  let far=smoothstep(.012,.035,wide);
  let open=smoothstep(.075,.075+wide,u)*(1.-smoothstep(.975-wide,.975,u))*smoothstep(.02,.02+e,v)*(1.-smoothstep(.96-e,.96,v));
  let bar=.82-.27*smoothstep(.05,.34,u)-.36*smoothstep(.62,.97,u);
  let h=saturate((v-bar)/(.96-bar));
  let k=(u-.21)*6.5+.30*h;
  let c=fract(k)-.5;
  let row=step(0.,k)*step(k,5.);
  let over=smoothstep(bar-e,bar+e,v);
  let lens=exp(-c*c*34.-(h-.42)*(h-.42)*16.)*row;
  var cell=mix(vec3f(.10,.108,.122)+vec3f(.24,.25,.27)*h*h,vec3f(.030,.032,.038),smoothstep(.34,.47,abs(c))*row);
  cell=mix(cell,vec3f(1.,1.,.98),lens);
  cell=mix(cell,vec3f(.34,.355,.38),far*.8);
  let ribs=liveryWithin(u,fu,.20,.74)*liveryWithin(v,fv,.20,bar-.05)*smoothstep(.25,.85,abs(fract(u*30.)-.5)*2.);
  let below=mix(vec3f(.060,.064,.072)+.10*v,vec3f(.21,.225,.25),ribs*mix(1.,.45,far));
  var col=mix(below,cell,over);
  col=mix(col,vec3f(.80,.82,.85),liveryWithin(v,fv,bar-.030,bar+.015)*smoothstep(.05,.09,u));
  let glow=min(1.,liveryWithin(v,fv,.065,.140-.04*u)*liveryWithin(u,fu,.13,.93)+liveryWithin(v,fv,.065,.20)*liveryWithin(u,fu,.13,.148));
  col=mix(col,vec3f(.90,.91,.93),glow);
  return vec4f(mix(mix(ink,vec3f(.13,.135,.145),step(u,.06)),col,open),max(.03,max(over*lens*.45,glow*.60)*open));
}`;

const vfour=`
fn vfourLine(d:f32,r:f32,e:f32)->f32{return (1.-smoothstep(r-.7*e,r+.7*e,abs(d)))*min(1.,2.4*r/e);}
fn vfourName(at:vec2f,e:f32)->f32{
  if(at.x<-.2||at.x>2.8||at.y<-.1||at.y>1.1){return 0.;}
  let q=vec2f(at.x-.20*at.y,at.y);
  let d=${line([[.02,1.1],[.34,.04],[.66,1.1]],'q')};
  let four=min(${line([[1.30,1.1],[.86,.30],[1.48,.30]],'q')},${line([[1.30,-.1],[1.30,.62]],'q')});
  let r=min(${line([[1.92,-.1],[1.92,.92],[2.32,.92],[2.44,.80],[2.44,.58],[2.32,.46],[1.92,.46]],'q')},${line([[2.20,.46],[2.50,-.1]],'q')});
  return 1.-smoothstep(-.7*e,.7*e,max(min(d,min(four,r))-.088,abs(q.y-.5)-.5));
}
fn vfourLivery(b:vec3f,p:vec3f,dx:vec3f,dy:vec3f)->vec3f{
  let m=max(abs(dx)+abs(dy),vec3f(.00001));
  let x=abs(p.x);
  let q=p.zy;
  var white=0.;
  var seam=0.;
  if(p.z>.48&&p.y>.832&&p.y<1.045&&x>.10){
    let c=vec2f(x,p.y)-vec2f(.172,.961);
    let bent=max(dot(c,vec2f(.834,.552)),dot(c,vec2f(.958,-.287)));
    white=vfourLine(bent,mix(.0036,.0066,smoothstep(.84,.97,p.y)),max(m.x,m.y)*.8)*smoothstep(.832,.834,p.y);
  }else if(p.z<-.50&&p.y>.835){
    let e=max(m.x,max(m.y,m.z));
    let wall=dot(q-vec2f(-.558,.962),vec2f(-.827,-.562));
    let top=(x-.053-.17*(p.z+.605))*.88;
    let mixed=max(.024-abs(wall-top),0.)/.024;
    if(p.y>select(.912,.98,x<.09)){white=vfourLine(min(wall,top)-mixed*mixed*.006,mix(.0085,.0032,smoothstep(.96,1.045,p.y)),e);}
    var s=vec2f(x-.112,p.y-.858);
    s.x-=s.y;
    let d=abs(s)-vec2f(.017,.0045);
    seam=1.-smoothstep(-.7*e,.7*e,max(max(d.x,d.y),(abs(s.x)+abs(s.y)-.01597)*.7));
  }else if(p.z<-.066&&p.z>-.26&&p.y>.72&&x>.12){
    let e=max(m.y,m.z);
    white=max(vfourLine(liverySpan(q,vec2f(-.071,.765),vec2f(-.146,.803)),.0014,e),
      vfourLine(liverySpan(q,vec2f(-.071,.765),vec2f(-.236,.777)),.0022,e));
    let s=q-vec2f(-.246,.757);
    seam=1.-smoothstep(-.7*e,.7*e,max(max(dot(s-vec2f(.071,-.008),vec2f(.139,.990)),-s.x),
      max(dot(s+vec2f(0.,.0045),vec2f(-.480,-.877)),dot(s-vec2f(.032,-.0175),vec2f(.237,-.972)))));
  }else if(p.y>.94&&x<.08&&p.z>.10&&p.z<.30){
    let s=vec2f(x,p.z);
    white=vfourLine(${line([[0,.226],[.041,.226],[.026,.120]],'s')},.0019,max(m.x,m.z));
  }else if(x>.10&&p.z>.10&&p.z<.62){
    let e=max(m.y,m.z);
    let right=p.x>0.;
    let low=p.y<.40;
    let size=select(.017,.052,low);
    let at=select(select(vec2f(.545,.731),vec2f(.602,.712),right),select(vec2f(.127,.2750),vec2f(.262,.2352),right),low);
    let way=vec2f(-.955,.296)*sign(p.x);
    white=vfourName(vec2f(dot(q-at,way),dot(q-at,vec2f(.296,.955)))/size,e/size);
    let d=${line([[.319,.300],[.320,.450],[.250,.560]],'q')};
    seam=max(.6*vfourLine(d,.0009,e),1.-smoothstep(.0042,.0042+e,length(q-vec2f(.262,.535))));
  }
  return mix(mix(b,vec3f(.93,.935,.94),white),b*.10,seam);
}
fn vfourLamp(b:vec3f,uv:vec2f,p:vec3f)->vec4f{
  let e=max(fwidth(uv.x),.004);
  if(p.z<0.){return vec4f(b,.8);}
  let light=smoothstep(.785,.80,uv.y)*(1.-vfourLine(uv.x-.72,.010,e))*smoothstep(0.,.03,uv.x);
  var cell=0.;
  for(var i=0;i<2;i++){
    let r=length((uv-vec2f(select(.60,.34,i==0),.42))*vec2f(5.2,2.3));
    cell+=(1.-smoothstep(.62,.70,r))*(.45+.55*smoothstep(.2,.62,r));
  }
  let c=mix(vec3f(.020,.021,.025),vec3f(.15,.165,.19),cell*step(uv.y,.78));
  return vec4f(mix(c,vec3f(1.,1.,.985),light),max(light,.12*cell));
}`;

const race=`
fn racerIn(d:f32,e:f32)->f32{return 1.-smoothstep(-e,e,d);}
fn racerR(q:vec2f)->f32{
  var d=min(liveryBox(q,vec2f(0.),vec2f(.30,1.)),liveryBox(q,vec2f(0.,.34),vec2f(.90,1.)));
  d=max(d,-liveryBox(q,vec2f(.30,.58),vec2f(.62,.78)));
  d=max(d,dot(q-vec2f(.90,1.),vec2f(.80,.60))+.06);
  let k=dot(q-vec2f(.40,.34),vec2f(.76,.65));
  return min(d,max(max(-k,k-.27),max(q.y-.36,-q.y)));
}
fn racerWord(q:vec2f)->f32{
  let i=floor(q.x/.8);
  let c=vec2f(q.x-.8*i,q.y);
  if(i<0.||i>4.){return 1.;}
  let bars=min(liveryBox(c,vec2f(0.,.82),vec2f(.62,1.)),liveryBox(c,vec2f(0.),vec2f(.62,.18)));
  if(i<1.){return min(min(bars,liveryBox(c,vec2f(0.,.41),vec2f(.62,.59))),
    min(liveryBox(c,vec2f(0.,.41),vec2f(.18,1.)),liveryBox(c,vec2f(.44,0.),vec2f(.62,.59))));}
  if(i<2.){return min(liveryBox(c,vec2f(.24,0.),vec2f(.44,1.)),liveryBox(c,vec2f(.08,.80),vec2f(.44,1.)));}
  return min(bars,min(liveryBox(c,vec2f(0.),vec2f(.18,1.)),liveryBox(c,vec2f(.44,0.),vec2f(.62,1.))));
}
fn racerLivery(paint:vec3f,p:vec3f,dx:vec3f,dy:vec3f)->vec3f{
  var b=paint;
  if(min(b.r,b.b)<.9){return b;}
  let e=clamp(.35*(length(dx)+length(dy)),.0002,.02);
  let x=abs(p.x);
  let side=p.zy;
  let ink=vec3f(.118,.118,.137);
  let deep=vec3f(.062,.108,.352);
  let cool=vec3f(.274,.588,.870);
  let mid=vec3f(.176,.430,.770);
  let hot=vec3f(.830,.196,.156);
  let left=p.x>0.;
  if(p.z>.44&&p.y>select(.7800+(.694-p.z)*.343,.7295,p.z>.705)&&x<.27){
    if(left&&p.y<1.){
      let q=p.xy;
      b=mix(b,ink,racerIn(${area(racer.field,'q')},e));
      for(var i=0;i<2;i++){
        let r=q-select(vec2f(.1530,.8520),vec2f(.0660,.7830),i==0);
        var t=vec2f(r.x/.0860,0.);
        t.y=(r.y-t.x*.0610)/.0660;
        t.x-=(t.y-.5)*.10;
        b=mix(b,vec3f(.92,.92,.935),racerIn(racerR(t),e/.065));
      }
      var w=q-vec2f(.1840,.8215);
      w.y=(w.y-w.x*.62)/.0100;
      w.x=w.x/.0140-w.y*.25;
      b=mix(b,vec3f(.92,.92,.935),racerIn(racerWord(w),e/.012));
    }
  }else if(p.z>.538&&p.y>.64&&x>.05){
    if(p.y<.7235+(.721-p.z)*.045){
      let q=vec2f(x,p.z);
      if(p.z>.612||x<.240){
        b=mix(b,vec3f(.50,.49,.48),racerIn(${area(racer.root,'q')},e));
        b=mix(b,select(hot,cool,left),racerIn(${area(racer.top,'q')},e));
        b=mix(b,deep,racerIn(${area(racer.wedge,'q')},e));
      }
    }else{b=mix(b,deep,racerIn(${area(racer.flash,'side')},e));}
  }
  if(p.z>.12&&p.z<.62&&p.y>.60&&p.y<.7295&&x>.20){
    b=mix(b,select(mid,hot,left),racerIn(${area(racer.stripe,'side')},e));
    b=mix(b,deep,racerIn(${area(racer.band,'side')},e));
  }
  if(!left&&p.z>.29&&p.z<.49&&p.y<.66&&p.y>.56&&x>.20){
    let d=min(min(${line([[.3135,.6440],[.3570,.5970],[.3510,.5780]],'side')},
      ${line([[.3705,.6410],[.4020,.6060],[.3970,.5925]],'side')}),${line([[.4290,.6340],[.4590,.6145]],'side')});
    b=mix(b,vec3f(.72,.72,.74),racerIn(d-.0085,e));
    b=mix(b,vec3f(.012),racerIn(d-.0058,e));
  }
  if(!left&&p.z>.33&&p.z<.51&&p.y<.60&&p.y>.49){
    var q=side-vec2f(.3560,.5600);
    q.y+=q.x*.40;
    var t=vec2f(q.x/.0600,q.y/.0230);
    t.x-=t.y*.16;
    b=mix(b,ink,max(racerIn(racerR(t),e/.03),racerIn(racerR(t-vec2f(1.04,0.)),e/.03)));
    var w=vec2f((q.x-.018)/.0125,(q.y-.0275)/.0080);
    w.x-=w.y*.2;
    b=mix(b,ink,racerIn(racerWord(w),e/.010));
  }
  if(p.z<-.58&&x>.15){
    let c=dot(side,vec2f(-.53,.85));
    let a=mix(select(hot,mid,left),deep,smoothstep(1.1455-e,1.1455+e,c));
    b=mix(b,mix(a,select(mid,hot,left),smoothstep(1.1725-e,1.1725+e,c)),racerIn(${area(racer.tail,'side')},e));
  }
  if(p.y>.90&&p.z>.06&&p.z<.38&&x<.16){
    let q=p.xz;
    let s=vec2f(x,p.z);
    var a=mix(hot,deep,smoothstep(-e,e,dot(q-vec2f(.010,.245),vec2f(.776,.631))));
    a=mix(a,cool*.35+mid*.65,smoothstep(-e,e,dot(q-vec2f(.068,.242),vec2f(.593,.805))));
    b=mix(b,a,racerIn(${area(racer.tank,'q')},e));
    b=mix(b,vec3f(.07),racerIn(abs(${area(racer.seam,'s')})-.0008,max(e,.0004))*min(1.,.0020/max(e,.0004)));
  }
  return b;
}
fn racerLamp(uv:vec2f,p:vec3f,dx:vec3f,dy:vec3f)->vec4f{
  if(p.z<0.){
    let w=.10+.40*smoothstep(0.,.29,uv.x)*(1.-.55*smoothstep(.40,1.,uv.x));
    let k=abs(uv.y-.5)/w;
    let core=(1.-smoothstep(.35,.62,k))*smoothstep(.16,.34,uv.x)*(1.-smoothstep(.86,.96,uv.x));
    let c=mix(vec3f(.52,.030,.035),vec3f(.86,.075,.070),1.-smoothstep(.55,.95,k));
    return vec4f(mix(c,vec3f(1.,.60,.52),core),.35+.55*core);
  }
  let q=vec2f(abs(p.x),p.y);
  let e=clamp(length(abs(dx.xy)+abs(dy.xy)),.0002,.02);
  let r=length(q-vec2f(.1230,.7530));
  var c=vec3f(.030,.032,.038)+vec3f(.05,.052,.056)*smoothstep(.745,.785,q.y);
  c=mix(c,vec3f(.115,.120,.130),racerIn(r-.0205,e));
  c=mix(c,vec3f(.022,.026,.036)+vec3f(.13,.145,.18)*(1.-smoothstep(.002,.016,length(q-vec2f(.1180,.7600)))),racerIn(r-.0178,e));
  let d=${line([[.0740,.7315],[.0980,.7175],[.1420,.7285],[.1700,.7680]],'q')};
  c=mix(c,vec3f(.24,.25,.27),racerIn(d-.0036,e));
  let light=racerIn(d-.0016,e);
  return vec4f(mix(c,vec3f(.93,.96,1.),light),max(.04,.85*light));
}`;

const cruise=`
fn cruiserLivery(paint:vec3f,p:vec3f,dx:vec3f,dy:vec3f)->vec3f{
  let x=abs(p.x);
  let q=p.zy;
  var d=9.;
  if(q.x>.5){d=${line([[1.05,.596],[.738,.596],[.717,.606],[.702,.626],[.698,.70]],'q')};}
  else if(q.x<-.5){d=${line([[-.55,.679],[-.900,.679],[-.926,.689],[-.942,.712],[-.946,.78]],'q')};}
  else if(q.y>.77&&x>.012){d=${line([[.36,.801],[.291,.801],[.274,.814],[.257,.843],[.236,.859],[.205,.8635],[.120,.8450],[.060,.8250],
    [.012,.8076],[-.001,.7992],[-.0127,.7941],[-.0220,.7928],[-.0279,.7943],[-.0300,.7978],[-.0305,.83]],'q')};}
  let e=max(.8*(length(dx.zy)+length(dy.zy)),.0003);
  var b=mix(paint,vec3f(.62,.15,.12),(1.-smoothstep(.0010,.0010+e,d))*min(1.,.0028/e)*.8);
  if(x>.12&&p.y<.84){
    let at=q-vec2f(.268,.7945);
    let way=vec2f(-.9966,-.0825);
    let s=dot(at,way)/.246;
    let v=dot(at,vec2f(way.y,-way.x));
    let t=saturate(s);
    let spear=liveryWithin(abs(v)-.0092*min(sqrt(t/.20),(1.-t)/.80),e,-1.,0.)*liveryWithin(s,e/.246,.004,1.);
    b=mix(b,mix(vec3f(.50,.505,.51),vec3f(.86,.865,.87),liveryWithin(v,e,-1.,0.)),spear);
  }
  return b;
}
fn cruiserLamp(uv:vec2f,p:vec3f)->vec4f{
  let q=uv*2.-1.;
  let r=length(q);
  let e=fwidth(r);
  if(p.z<0.){
    let ring=liveryWithin(r,e,.62,.78);
    let c=mix(mix(vec3f(.70,.66,.66),vec3f(.80,.77,.77),.5+.5*cos(r*30.)),vec3f(.92,.13,.09),ring);
    return vec4f(mix(c,vec3f(.03),liveryWithin(r,e,.95,9.)),.30+.50*ring);
  }
  if(abs(p.x)>.2){
    let ring=liveryWithin(r,e,.72,.90);
    let spokes=.5+.5*sin(atan2(q.y,q.x)*12.);
    let c=mix(mix(vec3f(.42,.43,.45),vec3f(.80,.81,.83),spokes*smoothstep(.15,.6,r)),vec3f(1.,.93,.80),ring);
    return vec4f(mix(c,vec3f(.05),liveryWithin(r,e,.92,9.)),.20+.6*ring);
  }
  let a=abs(q);
  let ring=liveryWithin(r,e,.765,.840);
  let tab=liveryWithin(a.x,e,.58,.79)*liveryWithin(a.y,e,-1.,.085-.10*(.79-a.x));
  let shine=max(ring,tab);
  let oval=length(q/vec2f(.475,.615));
  let inside=liveryWithin(oval,2.*e,-1.,1.);
  var c=mix(vec3f(.030,.031,.034),vec3f(.12,.122,.125),liveryWithin(r,e,.86,.965)+liveryWithin(oval,2.*e,1.,1.09));
  let cut=.5+.5*sin(q.x*30.)*sin(q.y*24.+1.);
  var glass=mix(vec3f(.50,.51,.52),vec3f(.98),1.-smoothstep(.10,1.15,length((q-vec2f(0.,.24))/vec2f(.44,.36))));
  glass=mix(glass,vec3f(.86,.87,.88),.8*(1.-smoothstep(.2,1.,length((q+vec2f(0.,.27))/vec2f(.38,.26)))));
  glass*=.93+.09*cut;
  let bar=max(liveryWithin(a.y,e,-1.,.040+.05*a.x),liveryWithin(r,e,-1.,.115));
  glass=mix(glass,mix(vec3f(.30,.305,.31),vec3f(.95,.955,.96),smoothstep(-.08,.07,q.y)),bar);
  c=mix(c,glass,inside);
  c=mix(c,vec3f(1.,1.,.98),shine);
  c=mix(c,vec3f(.05),liveryWithin(r,e,.965,9.));
  return vec4f(c,max(.85*shine,.42*inside*(1.-bar)));
}`;

const paints=sport+tour+vfour+race+cruise,points=table.map(p=>`vec2f(${p.join(',')})`).join(',');
// dx and dy tell how far the place p moves across one pixel, so the costly
// parts can stay behind branches.
export const liveryWGSL=`
const liveryPoints=array<vec2f,${table.length}>(${points});
fn liverySpan(p:vec2f,a:vec2f,b:vec2f)->f32{
  let q=p-a;
  let e=b-a;
  return length(q-e*saturate(dot(q,e)/dot(e,e)));
}
fn liveryLine(p:vec2f,first:u32,count:u32)->f32{
  var d=9.;
  for(var i=first+1u;i<first+count;i++){d=min(d,liverySpan(p,liveryPoints[i-1u],liveryPoints[i]));}
  return d;
}
fn liveryArea(p:vec2f,first:u32,count:u32)->f32{
  var d=9.;
  var s=1.;
  var a=liveryPoints[first+count-1u];
  for(var i=first;i<first+count;i++){
    let b=liveryPoints[i];
    d=min(d,liverySpan(p,a,b));
    if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x){s=-s;}
    a=b;
  }
  return d*s;
}
fn liveryBox(p:vec2f,a:vec2f,b:vec2f)->f32{let d=abs(p-(a+b)*.5)-(b-a)*.5;return max(d.x,d.y);}
fn liveryWithin(v:f32,width:f32,a:f32,b:f32)->f32{
  let e=max(width,.0003);
  return smoothstep(a-e,a+e,v)*(1.-smoothstep(b-e,b+e,v));
}
${paints}
fn livery(model:i32,b:vec3f,p:vec3f,dx:vec3f,dy:vec3f)->vec3f{
  switch(model){
    case 0:{return sportLivery(b,p,dx,dy);}
    case 1:{return tourerLivery(b,p,dx,dy);}
    case 2:{return vfourLivery(b,p,dx,dy);}
    case 3:{return racerLivery(b,p,dx,dy);}
    case 4:{return cruiserLivery(b,p,dx,dy);}
    default:{return b;}
  }
}
// The colour, and in w how much it shines by itself.
fn bikeLamp(model:i32,b:vec3f,uv:vec2f,p:vec3f,dx:vec3f,dy:vec3f)->vec4f{
  switch(model){
    case 0:{return sportLamp(uv);}
    case 1:{return tourerLamp(uv,p);}
    case 2:{return vfourLamp(b,uv,p);}
    case 3:{return racerLamp(uv,p,dx,dy);}
    case 4:{return cruiserLamp(uv,p);}
    default:{return vec4f(b,.5);}
  }
}
`;
