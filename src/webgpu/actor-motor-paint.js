// Motorcycle body, lights and instrument graphics in the same local coordinates
// as motorcycle-*-paint.js and motorcycle-*-dash.js. Only the active model
// is included in a draw program. No shader translation takes place at runtime.

export const decor=`
// 1 between a and b. e is how much v changes across one pixel. It is taken from the derivatives
// of the place, so that the costly parts can stay behind a branch.
fn withinAt(v:f32,e0:f32,a:f32,b:f32)->f32{
  var e=e0;
  e=max(e,.0003);
  return smoothstep(a-e,a+e,v)*(1.-smoothstep(b-e,b+e,v));
}
fn within(v:f32,a:f32,b:f32)->f32{return withinAt(v,fwidth(v),a,b);}
// Distance to a rectangle, negative inside.
fn box(p:vec2f,a:vec2f,b:vec2f)->f32{let d=abs(p-(a+b)*.5)-(b-a)*.5;return max(d.x,d.y);}
fn change(g:vec2f,dx:vec2f,dy:vec2f)->f32{return abs(dot(g,dx))+abs(dot(g,dy));}
// A dark gap between two panels.
fn gapAt(p:vec2f,dx:vec2f,dy:vec2f,a:vec2f,b:vec2f)->f32{
  let q=p-a;let e=b-a;let r=q-e*clamp(dot(q,e)/dot(e,e),0.,1.);
  let d=length(r);let w=max(change(r/max(d,1e-5),dx,dy),.0004);
  return (1.-smoothstep(.0008,.0008+w,d))*min(1.,.0020/w);
}
fn gap(p:vec2f,a:vec2f,b:vec2f)->f32{return gapAt(p,dpdx(p),dpdy(p),a,b);}`;

export const liveries={
  sport:`
// How far one pixel reaches along a direction, given as [forward, up].
fn reach(way:vec2f,px:mat2x2f)->f32{return max(dot(abs(way*px),vec2f(1.)),.0002);}
// 1 beyond a straight edge, and below each of three heights.
const ebony=vec3f(.055,.053,.058);const pearl=vec3f(.91,.92,.93);const gold=vec3f(.96,.63,.13);const yellow=vec3f(.98,.80,.20);
fn past(q:vec2f,px:mat2x2f,l:vec3f)->f32{return clamp((dot(l.xy,q)-l.z)/reach(l.xy,px)+.5,0.,1.);}
fn under(e:vec3f,h:f32,w:f32)->vec3f{return clamp((e-h)/w+.5,vec3f(0.),vec3f(1.));}
// From the top: black, a thin line, black, white, black. s and t tell how much
// of the pixel is below each of the six edges, so nothing is lost or added.
fn stripes(b:vec3f,line:vec3f,s:vec3f,t:vec3f)->vec3f{
  return b+(ebony-b)*s.x+(line-ebony)*(s.y-s.z)+(pearl-ebony)*(t.x-t.y)+(b-ebony)*t.z;
}
// Three block letters, one unit high, .8 wide and .92 apart. e is one pixel.
fn letters(q:vec2f,e:f32)->f32{
  let i=clamp(floor(q.x/.92),0.,2.);var d:f32;
  let c=vec2f(q.x-i*.92,q.y);
  if(i<.5){d=min(box(c,vec2f(0.),vec2f(.24,1.)),max((abs(c.x-.17-.96*abs(c.y-.5))-.145)*.72,abs(c.y-.5)-.5));}
  else if(i<1.5){
    let bowl=max(max(box(c,vec2f(0.,.38),vec2f(.78,1.)),(c.x+abs(c.y-.69)-.95)*.7),-box(c,vec2f(.24,.59),vec2f(.54,.80)));
    d=min(min(box(c,vec2f(0.),vec2f(.24,1.)),bowl),max((abs(c.x-.66+.62*c.y)-.15)*.85,abs(c.y-.25)-.25));
  }else {d=min(box(c,vec2f(0.,.78),vec2f(.8,1.)),box(c,vec2f(.28,0.),vec2f(.52,1.)));}
  return clamp(.5-d/e,0.,1.)*clamp(.5-box(q,vec2f(0.),vec2f(2.64,1.))/e,0.,1.);
}
// 650, one unit high, each figure 1.9 wide and 2.35 apart.
fn figures(q:vec2f,e:f32)->f32{
  let i=clamp(floor(q.x/2.35),0.,2.);
  let c=vec2f(q.x-i*2.35,q.y);
  var d=min(min(box(c,vec2f(0.,.83),vec2f(1.9,1.)),box(c,vec2f(0.),vec2f(1.9,.17))),min(box(c,vec2f(0.,.42),vec2f(.2,1.)),box(c,vec2f(1.7,0.),vec2f(1.9,.58))));
  if(i<2.){d=min(d,box(c,vec2f(0.,.415),vec2f(1.9,.585)));}
  if(i!=1.){d=min(d,box(c,vec2f(0.),vec2f(.2,.58)));}
  if(i==2.){d=min(d,box(c,vec2f(1.7,.42),vec2f(1.9,1.)));}
  return clamp(.5-d/e,0.,1.)*clamp(.5-box(q,vec2f(0.),vec2f(6.6,1.))/e,0.,1.);
}
// Where a word is: from its middle, along a line that rises toward the rear.
// It reads from front to back on the left of the machine, the other way on the right.
fn word(q0:vec2f,middle:vec2f,way:vec2f,side:f32)->vec2f{var q=q0;q-=middle;return vec2f(dot(q,vec2f(way.x,-way.y))*(select(1.,-1.,side>0.)),dot(q,way.yx));}
fn livery(b:vec3f,p0:vec3f)->vec3f{
  var p=p0;
  var x=abs(p.x);var q=p.zy;let px=mat2x2f(dpdx(q),dpdy(q));var c=b;
  if(b.g<.3){ // the pan under the engine: white in front
    var h=q.y+.38*q.x;var w=reach(vec2f(.38,1.),px);
    var field=past(q,px,vec3f(-.5235,-.852,-.3471))*past(q,px,vec3f(-.977,-.215,-.3855))*max(past(q,px,vec3f(.436,-1.,-.1955)),past(q,px,vec3f(-.1253,-1.,-.271)));
    var s=under(vec3f(.2863,.279,.264),h,w);
    c=mix(b,pearl,field*(1.-s.x));
    c=mix(c,gold,(s.y-s.z)*past(q,px,vec3f(.19,-1.,-.2525)));
    // On the right the word lies further back and is narrower, clear of the fairing.
    let at=select(vec3f(.221,.2235,.051),vec3f(.238,.2185,.061),p.x>0.);
    var k=word(q,at.xy,vec2f(.932,.363),p.x)/vec2f(at.z,.030);
    c=mix(c,ebony,letters(vec2f(k.x-.12*k.y+1.32,k.y+.5),reach(vec2f(.363,.932),px)/.030));
  }else if(x>.045&&q.x>-.22&&q.x<.16&&q.y>.69){ // foot of the tank and the cover under it
    var h=q.y+.225*q.x;var w=reach(vec2f(.225,1.),px);
    let tank=q.y>.7656+.3505*q.x; // above the gap between the two
    var s=under(vec3f(.8225,.8075,.793),h,w);
    c=stripes(b,gold,s,under(select(vec3f(.784,.7245,.7125),vec3f(.784,.7305,.710),tank),h,w));
    // The upper black edge turns down in front of the seat.
    c=mix(b,mix(ebony,c,past(q,px,vec3f(.4,-1.,-.859))),s.x*past(q,px,vec3f(.4,-1.,-.874))*past(q,px,vec3f(.09,-1.,-.8439)));
    // Both fields keep off the gap.
    let field=select(past(q,px,vec3f(.3505,-1.,-.7555))*past(q,px,vec3f(-.59,1.,.7055)),past(q,px,vec3f(-.3505,1.,.775))*past(q,px,vec3f(.1733,1.,.7277)),tank);
    c=mix(b,c,field*past(q,px,vec3f(.876,.482,.221)));
  }else if(x>.045&&q.x<-.53&&q.y>.84){ // a fan of lines on the tail
    let far=max(q.x+.8,.02);var h=(q.y-.942)/far;var w=reach(vec2f(h,-1.),px)/far;
    var s=under(vec3f(-.312,-.326,-.390),h,w);var t=under(vec3f(-.405,-.450,-.464),h,w);
    c=b+(ebony-b)*s.x+(pearl-ebony)*(s.y-s.z)+(yellow-ebony)*(t.x-t.y)+(pearl-ebony)*t.z;
    c=mix(b,mix(c,b,under(vec3f(-.487),h,w).x),past(q,px,vec3f(0.,1.,.8675)));
  }else if(x>.08){
    if(q.x>.1&&q.y<.42){ // lower tip of the fairing
      let s=under(vec3f(.357,.330,-1.),q.y+.387*(q.x-.27),reach(vec2f(.387,1.),px));
      c=mix(mix(b,ebony,s.x),pearl,s.y);
      c=mix(b,c,past(q,px,vec3f(.8125,.583,.3759))*past(q,px,vec3f(.503,.864,.3467))*past(q,px,vec3f(-1.,-.1076,-.3748)));
    }else if(q.x>.25&&q.y<.75){ // flank, from the turn signal to the vent
      var d=max(0.,q.x-.545);var h=q.y+.285*(q.x-.4)+1.9*d*d;var w=reach(vec2f(.285+3.8*d,1.),px);
      var t=under(vec3f(1.,.5825,.5679),q.y+.352*(q.x-.4),reach(vec2f(.352,1.),px));
      t.x=under(vec3f(.6911),h,w).x;
      c=stripes(b,gold,under(vec3f(.7358,.7156,.7012),h,w),t);
      let front=max(past(q,px,vec3f(0.,1.,.6565)),max(past(q,px,vec3f(-.572,.82,.2255)),past(q,px,vec3f(-.973,.231,-.3327))));
      c=mix(b,c,front*past(q,px,vec3f(.5987,-.801,-.321))*past(q,px,vec3f(.1228,-1.,-.6448)));
      let e=reach(vec2f(.335,.942),px);
      var k=word(q,vec2f(.427,.6335),vec2f(.942,.335),p.x)/.042;let n=word(q,vec2f(.316,.584),vec2f(.942,.335),p.x)/.0115;
      c=mix(c,ebony,max(letters(vec2f(k.x-.2*k.y+1.32,k.y+.5),e/.042),figures(vec2f(n.x-.2*n.y+3.3,n.y+.5),e/.0115)));
    }else if(q.x>.53&&q.y>.80){ // beside the clear screen, along the upper edge
      // The lines thin out toward the lamp, where the edge cuts them off one by one.
      let d=max(.6-q.x,0.);
      let k=clamp((.735-q.x)*11.,0.,1.);
      let h=q.y+.42*(q.x-.64)+2.6*d*d;
      let w=reach(vec2f(.42-5.2*d,1.),px);
      let one=.870-.47*(q.x-.635);let two=.8695-.2*(q.x-.632);
      c=stripes(b,yellow,under(vec3f(.906,.903,.903-.008*k),h,w),vec3f(under(vec3f(.8995-.012*k),h,w).x,0.,0.));
      let t=under(vec3f(0.,-.0070,-1.),q.y-max(one,two),reach(vec2f(select(.2,.47,one>two),1.),px));
      c=mix(b,mix(mix(c,ebony,t.x),b,t.y),past(q,px,vec3f(.8,.6,.996)));
    }
  }
  // The front of the tank is a cover of its own.
  if(x>.05&&p.y>.86&&p.z>.11&&p.z<.36){
    let l=vec2f(.216,.913);
    c=mix(c,vec3f(.020,.035,.015),max(gapAt(q,px[0],px[1],vec2f(.122,.980),l),gapAt(q,px[0],px[1],l,vec2f(.178,.868))));
  }
  return c;
}

// A thin lime line near the edge of the rim, in two arcs that begin with two dashes.
fn rimPaint(b:vec3f,uv:vec2f)->vec3f{
  let turn=uv.x*2.;let e=max(fwidth(turn),.0005);let a=fract(turn)+(uv.y-.214)*2.4;let w=max(fwidth(uv.y),.0002);
  let on=clamp((a-vec3f(.020,.050,.080))/e+.5,vec3f(0.),vec3f(1.))-clamp((a-vec3f(.042,.072,.50))/e+.5,vec3f(0.),vec3f(1.));
  return mix(b,vec3f(0.431,0.824,0.294),(on.x+on.y+on.z)*(clamp((uv.y-.2112)/w+.5,0.,1.)-clamp((uv.y-.2168)/w+.5,0.,1.)));
}
// A dark frame, a facetted reflector, and light in the outer half.
fn lamp(b0:vec3f,uv:vec2f,p:vec3f)->vec4f{
  var b=b0;
  let u=uv.x;let v=uv.y;let e=max(fwidth(v),.01);let k=u*8.+v*2.6;
  let open=smoothstep(.17,.21,u+.10*abs(v-.45))*(1.-smoothstep(.965,.985,u))*smoothstep(.03,.03+e,v)*(1.-smoothstep(.87-e,.87,v));
  let cell=fract(sin(floor(k)*12.9+floor(v*2.4)*4.1)*437.5);let slat=abs(fract(k)-.5)*2.;
  b=mix(vec3f(.16,.18,.22),vec3f(.78,.83,.92),mix(cell,slat,.35));
  // Two rows of light that grow brighter toward the outer end.
  let rows=max(within(v,.56,.78),.85*within(v,.16,.44));var light=open*rows*smoothstep(.34,.62,u);
  light=max(light,open*.62*smoothstep(.40,.80,u));
  return vec4f(mix(vec3f(.022,.023,.027),mix(b,vec3f(1.,1.,.98),light),open),light);
}`,

  tourer:`
fn ownTo(p:vec2f,a:vec2f,b:vec2f)->f32{let q=p-a;let e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
fn ownEdge(p0:vec2f,a:vec2f,b:vec2f,d:ptr<function,f32>,s:ptr<function,f32>){
  var p=p0;
  (*d)=min((*d),ownTo(p,a,b));
  if((a.y>p.y)!=(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x){(*s)=-(*s);}
}
fn ownNose(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(0.184,0.876),vec2f(0.284,0.898)));
  d=min(d,ownTo(p,vec2f(0.284,0.898),vec2f(0.378,0.914)));
  d=min(d,ownTo(p,vec2f(0.378,0.914),vec2f(0.483,0.919)));
  d=min(d,ownTo(p,vec2f(0.483,0.919),vec2f(0.577,0.897)));
  d=min(d,ownTo(p,vec2f(0.577,0.897),vec2f(0.686,0.869)));
  d=min(d,ownTo(p,vec2f(0.686,0.869),vec2f(0.715,0.854)));
  d=min(d,ownTo(p,vec2f(0.715,0.854),vec2f(0.745,0.822)));
  d=min(d,ownTo(p,vec2f(0.745,0.822),vec2f(0.718,0.79)));
  d=min(d,ownTo(p,vec2f(0.718,0.79),vec2f(0.636,0.719)));
  d=min(d,ownTo(p,vec2f(0.636,0.719),vec2f(0.554,0.643)));
  d=min(d,ownTo(p,vec2f(0.554,0.643),vec2f(0.513,0.621)));
  d=min(d,ownTo(p,vec2f(0.513,0.621),vec2f(0.378,0.617)));
  d=min(d,ownTo(p,vec2f(0.378,0.617),vec2f(0.17,0.618)));
  return d;
}
fn ownNoseIn(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(0.184,0.876),vec2f(0.354,0.876)));
  d=min(d,ownTo(p,vec2f(0.354,0.876),vec2f(0.554,0.866)));
  d=min(d,ownTo(p,vec2f(0.554,0.866),vec2f(0.624,0.857)));
  d=min(d,ownTo(p,vec2f(0.624,0.857),vec2f(0.668,0.844)));
  d=min(d,ownTo(p,vec2f(0.668,0.844),vec2f(0.693,0.819)));
  d=min(d,ownTo(p,vec2f(0.693,0.819),vec2f(0.665,0.784)));
  d=min(d,ownTo(p,vec2f(0.665,0.784),vec2f(0.612,0.731)));
  d=min(d,ownTo(p,vec2f(0.612,0.731),vec2f(0.536,0.673)));
  return d;
}
fn ownNoseBlade(p:vec2f)->f32{
  var d=9.;
  var s=1.;
  ownEdge(p,vec2f(0.284,0.898),vec2f(0.378,0.914),&d,&s);
  ownEdge(p,vec2f(0.378,0.914),vec2f(0.483,0.919),&d,&s);
  ownEdge(p,vec2f(0.483,0.919),vec2f(0.577,0.897),&d,&s);
  ownEdge(p,vec2f(0.577,0.897),vec2f(0.686,0.869),&d,&s);
  ownEdge(p,vec2f(0.686,0.869),vec2f(0.715,0.854),&d,&s);
  ownEdge(p,vec2f(0.715,0.854),vec2f(0.745,0.822),&d,&s);
  ownEdge(p,vec2f(0.745,0.822),vec2f(0.718,0.79),&d,&s);
  ownEdge(p,vec2f(0.718,0.79),vec2f(0.636,0.719),&d,&s);
  ownEdge(p,vec2f(0.636,0.719),vec2f(0.554,0.643),&d,&s);
  ownEdge(p,vec2f(0.554,0.643),vec2f(0.536,0.673),&d,&s);
  ownEdge(p,vec2f(0.536,0.673),vec2f(0.612,0.731),&d,&s);
  ownEdge(p,vec2f(0.612,0.731),vec2f(0.665,0.784),&d,&s);
  ownEdge(p,vec2f(0.665,0.784),vec2f(0.693,0.819),&d,&s);
  ownEdge(p,vec2f(0.693,0.819),vec2f(0.668,0.844),&d,&s);
  ownEdge(p,vec2f(0.668,0.844),vec2f(0.624,0.857),&d,&s);
  ownEdge(p,vec2f(0.624,0.857),vec2f(0.554,0.866),&d,&s);
  ownEdge(p,vec2f(0.554,0.866),vec2f(0.354,0.876),&d,&s);
  ownEdge(p,vec2f(0.354,0.876),vec2f(0.284,0.898),&d,&s);
  return d*s;
}
fn ownBox(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(-1.191,0.569),vec2f(-1.083,0.668)));
  d=min(d,ownTo(p,vec2f(-1.083,0.668),vec2f(-1.06,0.676)));
  d=min(d,ownTo(p,vec2f(-1.06,0.676),vec2f(-0.786,0.665)));
  d=min(d,ownTo(p,vec2f(-0.786,0.665),vec2f(-0.76,0.653)));
  d=min(d,ownTo(p,vec2f(-0.76,0.653),vec2f(-0.683,0.548)));
  d=min(d,ownTo(p,vec2f(-0.683,0.548),vec2f(-0.692,0.539)));
  d=min(d,ownTo(p,vec2f(-0.692,0.539),vec2f(-0.862,0.487)));
  d=min(d,ownTo(p,vec2f(-0.862,0.487),vec2f(-1.037,0.434)));
  d=min(d,ownTo(p,vec2f(-1.037,0.434),vec2f(-1.066,0.436)));
  d=min(d,ownTo(p,vec2f(-1.066,0.436),vec2f(-1.261,0.475)));
  return d;
}
fn ownBoxIn(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(-0.809,0.65),vec2f(-0.758,0.547)));
  d=min(d,ownTo(p,vec2f(-0.758,0.547),vec2f(-0.92,0.493)));
  d=min(d,ownTo(p,vec2f(-0.92,0.493),vec2f(-1.042,0.455)));
  d=min(d,ownTo(p,vec2f(-1.042,0.455),vec2f(-1.165,0.471)));
  return d;
}
fn ownBoxBlade(p:vec2f)->f32{
  var d=9.;
  var s=1.;
  ownEdge(p,vec2f(-0.76,0.653),vec2f(-0.683,0.548),&d,&s);
  ownEdge(p,vec2f(-0.683,0.548),vec2f(-0.692,0.539),&d,&s);
  ownEdge(p,vec2f(-0.692,0.539),vec2f(-0.862,0.487),&d,&s);
  ownEdge(p,vec2f(-0.862,0.487),vec2f(-1.037,0.434),&d,&s);
  ownEdge(p,vec2f(-1.037,0.434),vec2f(-1.066,0.436),&d,&s);
  ownEdge(p,vec2f(-1.066,0.436),vec2f(-1.261,0.475),&d,&s);
  ownEdge(p,vec2f(-1.261,0.475),vec2f(-1.165,0.471),&d,&s);
  ownEdge(p,vec2f(-1.165,0.471),vec2f(-1.042,0.455),&d,&s);
  ownEdge(p,vec2f(-1.042,0.455),vec2f(-0.92,0.493),&d,&s);
  ownEdge(p,vec2f(-0.92,0.493),vec2f(-0.758,0.547),&d,&s);
  ownEdge(p,vec2f(-0.758,0.547),vec2f(-0.809,0.65),&d,&s);
  ownEdge(p,vec2f(-0.809,0.65),vec2f(-0.76,0.653),&d,&s);
  return d*s;
}
fn ownTop(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(-1.366,0.843),vec2f(-1.205,0.837)));
  d=min(d,ownTo(p,vec2f(-1.205,0.837),vec2f(-1.099,0.837)));
  d=min(d,ownTo(p,vec2f(-1.099,0.837),vec2f(-1.041,0.84)));
  d=min(d,ownTo(p,vec2f(-1.041,0.84),vec2f(-1.016,0.849)));
  d=min(d,ownTo(p,vec2f(-1.016,0.849),vec2f(-0.901,0.978)));
  d=min(d,ownTo(p,vec2f(-0.901,0.978),vec2f(-1.041,0.972)));
  d=min(d,ownTo(p,vec2f(-1.041,0.972),vec2f(-1.205,0.96)));
  d=min(d,ownTo(p,vec2f(-1.205,0.96),vec2f(-1.246,0.942)));
  d=min(d,ownTo(p,vec2f(-1.246,0.942),vec2f(-1.325,0.886)));
  return d;
}
fn ownTopIn(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(-1.304,0.853),vec2f(-1.205,0.853)));
  d=min(d,ownTo(p,vec2f(-1.205,0.853),vec2f(-1.064,0.86)));
  d=min(d,ownTo(p,vec2f(-1.064,0.86),vec2f(-1.046,0.872)));
  d=min(d,ownTo(p,vec2f(-1.046,0.872),vec2f(-0.967,0.963)));
  return d;
}
fn ownTopBlade(p:vec2f)->f32{
  var d=9.;
  var s=1.;
  ownEdge(p,vec2f(-1.366,0.843),vec2f(-1.205,0.837),&d,&s);
  ownEdge(p,vec2f(-1.205,0.837),vec2f(-1.099,0.837),&d,&s);
  ownEdge(p,vec2f(-1.099,0.837),vec2f(-1.041,0.84),&d,&s);
  ownEdge(p,vec2f(-1.041,0.84),vec2f(-1.016,0.849),&d,&s);
  ownEdge(p,vec2f(-1.016,0.849),vec2f(-0.901,0.978),&d,&s);
  ownEdge(p,vec2f(-0.901,0.978),vec2f(-0.967,0.963),&d,&s);
  ownEdge(p,vec2f(-0.967,0.963),vec2f(-1.046,0.872),&d,&s);
  ownEdge(p,vec2f(-1.046,0.872),vec2f(-1.064,0.86),&d,&s);
  ownEdge(p,vec2f(-1.064,0.86),vec2f(-1.205,0.853),&d,&s);
  ownEdge(p,vec2f(-1.205,0.853),vec2f(-1.304,0.853),&d,&s);
  ownEdge(p,vec2f(-1.304,0.853),vec2f(-1.366,0.843),&d,&s);
  return d*s;
}
fn ownHollow(p:vec2f)->f32{
  var d=9.;
  var s=1.;
  ownEdge(p,vec2f(-0.51,0.542),vec2f(-0.553,0.536),&d,&s);
  ownEdge(p,vec2f(-0.553,0.536),vec2f(-0.571,0.477),&d,&s);
  ownEdge(p,vec2f(-0.571,0.477),vec2f(-0.54,0.49),&d,&s);
  ownEdge(p,vec2f(-0.54,0.49),vec2f(-0.51,0.542),&d,&s);
  return d*s;
}
fn ownRim(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(-1.092,0.706),vec2f(-0.775,0.701)));
  d=min(d,ownTo(p,vec2f(-0.775,0.701),vec2f(-0.712,0.69)));
  d=min(d,ownTo(p,vec2f(-0.712,0.69),vec2f(-0.664,0.643)));
  d=min(d,ownTo(p,vec2f(-0.664,0.643),vec2f(-0.627,0.58)));
  d=min(d,ownTo(p,vec2f(-0.627,0.58),vec2f(-0.608,0.538)));
  return d;
}
fn ownLid(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(-0.885,1.033),vec2f(-1.05,1.027)));
  d=min(d,ownTo(p,vec2f(-1.05,1.027),vec2f(-1.165,1.009)));
  d=min(d,ownTo(p,vec2f(-1.165,1.009),vec2f(-1.283,0.953)));
  d=min(d,ownTo(p,vec2f(-1.283,0.953),vec2f(-1.402,0.86)));
  d=min(d,ownTo(p,vec2f(-1.402,0.86),vec2f(-1.44,0.855)));
  return d;
}
fn ownPocket(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(0.0,0.0),vec2f(0.108,0.004)));
  d=min(d,ownTo(p,vec2f(0.108,0.004),vec2f(0.122,0.02)));
  d=min(d,ownTo(p,vec2f(0.122,0.02),vec2f(0.13,0.08)));
  d=min(d,ownTo(p,vec2f(0.13,0.08),vec2f(0.124,0.098)));
  d=min(d,ownTo(p,vec2f(0.124,0.098),vec2f(0.1,0.105)));
  return d;
}
fn ownCatch(p:vec2f)->f32{var d=9.;d=min(d,ownTo(p,vec2f(0.036,0.106),vec2f(0.027,0.092)));d=min(d,ownTo(p,vec2f(0.027,0.092),vec2f(0.0,0.0925)));return d;}
fn ownFuel(p:vec2f)->f32{
  var d=9.;
  d=min(d,ownTo(p,vec2f(0.0,-0.015),vec2f(0.06,-0.02)));
  d=min(d,ownTo(p,vec2f(0.06,-0.02),vec2f(0.075,-0.036)));
  d=min(d,ownTo(p,vec2f(0.075,-0.036),vec2f(0.072,-0.054)));
  d=min(d,ownTo(p,vec2f(0.072,-0.054),vec2f(0.045,-0.11)));
  d=min(d,ownTo(p,vec2f(0.045,-0.11),vec2f(0.022,-0.13)));
  d=min(d,ownTo(p,vec2f(0.022,-0.13),vec2f(0.0,-0.134)));
  return d;
}
const ownInk=vec3f(.052,.052,.055);const ownSilver=vec3f(.56,.545,.535);const ownSeam=vec3f(.045,.008,.014);
// A line of the given half width that fades instead of flickering far away.
fn ownStroke(d:f32,e:f32,w:f32)->f32{return (1.-smoothstep(w-e,w+e,d))*min(1.,w/e*1.2);}
fn livery(b0:vec3f,p:vec3f)->vec3f{
  var b=b0;
  var x=abs(p.x);
  var q=p.zy;
  let w=fwidth(q);let e=max((w.x+w.y)*.6,.0004);
  if(b.r<.12&&q.y>.94&&x<.25){ // loudspeakers beside the console: small holes
    var h=p.xy/.0062;var c=vec2f(h.x+fract(floor(h.y)*.5),h.y);
    let wide=max(fwidth(h.x),fwidth(h.y));let hole=1.-smoothstep(.26-wide*.6,.30+wide*.6,length(fract(c)-.5));
    return b*mix(1.7,mix(2.,.25,hole),1.-smoothstep(.35,.8,wide));
  }
  if(b.r<.12){ // mesh in the side opening
    let h=q*mat2x2f(.92,.39,-.39,.92)/vec2f(.0165,.0110);var c=vec2f(h.x+fract(floor(h.y)*.5),h.y);
    c=abs(fract(c)-.5);
    let rib=smoothstep(.30,.42,max(c.y,c.x*.86+c.y*.5));let far=smoothstep(.0015,.006,e);
    return mix(b*mix(.35,1.9,rib),b*.9,far);
  }
  if(q.x>.05&&q.y>.56&&x>.13){
    if(q.y<.96&&q.x<.78){
      var black=(1.-smoothstep(-e,e,ownNoseBlade(q)))*smoothstep(.375,.415,q.x+.6*(q.y-.90))*smoothstep(.690,.750,q.y);
      b=mix(b,ownInk,black);
      b=mix(b,ownSilver,max(ownStroke(ownNose(q),e,.0021),ownStroke(ownNoseIn(q),e,.0018)));
    }
    if(q.y>.96&&q.x>.50&&x<.27){b=mix(b,ownSilver,ownStroke(ownTo(vec2f(x,p.z),vec2f(.226,.50),vec2f(.186,.75)),max(fwidth(x),.0004),.0014));}
  }else if(q.x<-.45&&q.x>-.588&&x>.24&&q.y<.56){ // hollow in the cover ahead of the case
    b=mix(b,ownInk,1.-smoothstep(-e,e,ownHollow(q)));
  }else if(q.x<-.588&&q.y<.72&&x>.36&&q.x>-1.27){
    var black=(1.-smoothstep(-e,e,ownBoxBlade(q)))*(1.-smoothstep(.615,.650,q.y))*smoothstep(-1.21,-1.08,q.x);
    b=mix(b,ownInk,black);
    b=mix(b,ownSilver,max(ownStroke(ownBox(q),e,.0021),ownStroke(ownBoxIn(q),e,.0018)));
    b=mix(b,ownSeam,ownStroke(ownRim(q),e,.0014));
  }else if(q.x<-.80&&q.y>.70){
    if(x>.17&&q.y<1.0){
      let black=(1.-smoothstep(-e,e,ownTopBlade(q)))*(1.-smoothstep(.930,.965,q.y))*smoothstep(-1.24,-1.09,q.x);
      b=mix(b,ownInk,black);
      b=mix(b,ownSilver,max(ownStroke(ownTop(q),e,.0021),ownStroke(ownTopIn(q),e,.0018)));
    }
    b=mix(b,ownSeam,ownStroke(ownLid(q),e,.0019));
  }else if(q.x<-1.09&&q.y<.70){ // the lid of the side case, seen from behind
    b=mix(b,ownSeam,ownStroke(min(ownTo(vec2f(x,p.y),vec2f(.368,.70),vec2f(.350,.56)),ownTo(vec2f(x,p.y),vec2f(.350,.56),vec2f(.318,.44))),max(fwidth(x),.0004),.0016));
  }
  if(x<.14&&q.x<.112&&q.x>-.145&&q.y>.80){ // two lids on the middle
    let s=vec2f(x,p.z);
    b=mix(b,ownSeam,ownStroke(min(min(ownPocket(s),ownCatch(s)),ownFuel(s)),max((fwidth(p.x)+fwidth(p.z))*.6,.0004),.0014));
  }
  return b;
}
fn lamp(b:vec3f,uv:vec2f,p:vec3f)->vec4f{
  let u=uv.x;let v=1.-uv.y;
  let ink=vec3f(.030,.032,.038);let clear=vec3f(.80,.84,.90);
  if(p.z<0.){ // rear: red with a clear bar in it
    var e=max(fwidth(v),.01);var rim=smoothstep(.02,.02+e,u)*smoothstep(.03,.03+e,v)*(1.-smoothstep(.95,.95+e,v));
    var bar=within(v,.32,.46)*within(u,.12,.66);
    let rows=.78+.22*step(.5,fract(u*12.));
    let light=within(v,.62,.86)*within(u,.05,.90);
    var c=mix(vec3f(.33,.016,.030),vec3f(.60,.030,.045)*rows,light);
    c=mix(c,mix(vec3f(.40,.20,.21),vec3f(.66,.52,.53),step(.5,fract(u*22.))),bar*.8);
    return vec4f(mix(vec3f(.12,.008,.014),c,rim),.06+.22*light);
  }
  if(p.y<.6){ // round lamp in the engine cover
    let r=length(uv-.5)*2.;var e=max(fwidth(r),.02);
    var cell=.75+.25*step(0.,sin(uv.x*30.))*step(0.,sin(uv.y*30.));var lens=1.-smoothstep(.74-e,.74+e,r);
    return vec4f(mix(mix(ink,clear*.75,within(r,.80,.98)),clear*cell,lens),.10+.55*lens*(1.-r*.4));
  }
  if(p.y>1.03||abs(p.x)>.33){ // turn signal in the mirror: clear, amber inside
    var e=max(fwidth(v),.01);let rim=smoothstep(.03,.03+e,v)*(1.-smoothstep(.95,.95+e,v));
    let slat=.50+.30*smoothstep(.2,.8,abs(fract(v*5.)-.5)*2.);
    var c=mix(clear*slat,vec3f(.80,.56,.24),.28*within(v,.30,.70)*within(u,.12,.88));
    return vec4f(mix(ink,c,rim),.08*rim);
  }
  // Headlamp, u from the middle outward: a slanted row of five lights, a chrome
  // bar below it that falls from the nose, fine ribs, and a thin light along
  // the lower edge.
  let e=max(fwidth(v),.008);let wide=max(fwidth(u),.004);let far=smoothstep(.012,.035,wide);
  let open=smoothstep(.075,.075+wide,u)*(1.-smoothstep(.975-wide,.975,u))*smoothstep(.02,.02+e,v)*(1.-smoothstep(.96-e,.96,v));
  let bar=.82-.27*smoothstep(.05,.34,u)-.36*smoothstep(.62,.97,u);
  let h=clamp((v-bar)/(.96-bar),0.,1.);
  let k=(u-.21)*6.5+.30*h;
  let c=fract(k)-.5;let row=step(0.,k)*step(k,5.);let over=smoothstep(bar-e,bar+e,v);
  let gap_=smoothstep(.34,.47,abs(c));let lens=exp(-c*c*34.-(h-.42)*(h-.42)*16.)*row;
  var cell=mix(vec3f(.10,.108,.122)+vec3f(.24,.25,.27)*h*h,vec3f(.030,.032,.038),gap_*row);
  cell=mix(cell,vec3f(1.,1.,.98),lens);
  cell=mix(cell,vec3f(.34,.355,.38),far*.8);
  let ribs=within(u,.20,.74)*within(v,.20,bar-.05)*smoothstep(.25,.85,abs(fract(u*30.)-.5)*2.);
  let below=mix(vec3f(.060,.064,.072)+.10*v,vec3f(.21,.225,.25),ribs*mix(1.,.45,far));
  var col=mix(below,cell,over);
  col=mix(col,vec3f(.80,.82,.85),within(v,bar-.030,bar+.015)*smoothstep(.05,.09,u));
  let line=within(v,.065,.140-.04*u)*within(u,.13,.93)+within(v,.065,.20)*within(u,.13,.148);
  col=mix(col,vec3f(.90,.91,.93),min(line,1.));
  let glow=max(over*lens*.45,min(line,1.)*.60);
  // Glossy black where both lamps meet.
  return vec4f(mix(mix(ink,vec3f(.13,.135,.145),step(u,.06)),col,open),max(.03,glow*open));
}`,

  cruiser:`
fn ownLine(p:vec2f,a:vec2f,b:vec2f)->f32{let q=p-a;let e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
fn ownStripe(q:vec2f,x0:f32)->f32{
  var x=x0;
  var d=9.;
  if(q.x>.5){
    d=min(d,ownLine(q,vec2f(1.05,0.596),vec2f(0.738,0.596)));
    d=min(d,ownLine(q,vec2f(0.738,0.596),vec2f(0.717,0.606)));
    d=min(d,ownLine(q,vec2f(0.717,0.606),vec2f(0.702,0.626)));
    d=min(d,ownLine(q,vec2f(0.702,0.626),vec2f(0.698,0.7)));
  }
  else if(q.x<-.5){
    d=min(d,ownLine(q,vec2f(-0.55,0.679),vec2f(-0.9,0.679)));
    d=min(d,ownLine(q,vec2f(-0.9,0.679),vec2f(-0.926,0.689)));
    d=min(d,ownLine(q,vec2f(-0.926,0.689),vec2f(-0.942,0.712)));
    d=min(d,ownLine(q,vec2f(-0.942,0.712),vec2f(-0.946,0.78)));
  }
  else if(q.y>.77&&x>.012){
    d=min(d,ownLine(q,vec2f(0.36,0.801),vec2f(0.291,0.801)));
    d=min(d,ownLine(q,vec2f(0.291,0.801),vec2f(0.274,0.814)));
    d=min(d,ownLine(q,vec2f(0.274,0.814),vec2f(0.257,0.843)));
    d=min(d,ownLine(q,vec2f(0.257,0.843),vec2f(0.236,0.859)));
    d=min(d,ownLine(q,vec2f(0.236,0.859),vec2f(0.205,0.8635)));
    d=min(d,ownLine(q,vec2f(0.205,0.8635),vec2f(0.12,0.845)));
    d=min(d,ownLine(q,vec2f(0.12,0.845),vec2f(0.06,0.825)));
    d=min(d,ownLine(q,vec2f(0.06,0.825),vec2f(0.012,0.8076)));
    d=min(d,ownLine(q,vec2f(0.012,0.8076),vec2f(-0.001,0.7992)));
    d=min(d,ownLine(q,vec2f(-0.001,0.7992),vec2f(-0.0127,0.7941)));
    d=min(d,ownLine(q,vec2f(-0.0127,0.7941),vec2f(-0.022,0.7928)));
    d=min(d,ownLine(q,vec2f(-0.022,0.7928),vec2f(-0.0279,0.7943)));
    d=min(d,ownLine(q,vec2f(-0.0279,0.7943),vec2f(-0.03,0.7978)));
    d=min(d,ownLine(q,vec2f(-0.03,0.7978),vec2f(-0.0305,0.83)));
  }
  return d;
}
fn livery(b0:vec3f,p0:vec3f)->vec3f{
  var b=b0;var p=p0;
  let x=abs(p.x);let d=ownStripe(p.zy,x);
  let e=max(fwidth(d),.0003);
  // A line thinner than a pixel becomes paler, not wider.
  b=mix(b,vec3f(.62,.15,.12),(1.-smoothstep(.0010,.0010+e,d))*min(1.,.0028/e)*.8);
  // A spear with its point to the rear. Everything is worked out before the
  // branch, for even edges.
  let q=p.zy-vec2f(.268,.7945);let way=vec2f(-.9966,-.0825);
  let s=dot(q,way)/.246;let v=dot(q,vec2f(way.y,-way.x));let t=clamp(s,.0,1.);
  let spear=within(abs(v)-.0092*min(sqrt(t/.20),(1.-t)/.80),-1.,0.)*within(s,.004,1.);let upper=within(v,-1.,0.);
  // Two facets that meet in a ridge.
  if(x>.12&&p.y<.84){b=mix(b,mix(vec3f(.50,.505,.51),vec3f(.86,.865,.87),upper),spear);}
  return b;
}
// The colour, and how much it shines by itself.
fn lamp(b:vec3f,uv:vec2f,p:vec3f)->vec4f{
  let q=uv*2.-1.;let r=length(q);
  if(p.z<0.){
    // Clear glass, a narrow ring of red light under it.
    var ring=within(r,.62,.78);let cells=.5+.5*cos(r*30.);
    var c=mix(vec3f(.70,.66,.66),vec3f(.80,.77,.77),cells);
    c=mix(c,vec3f(.92,.13,.09),ring);
    return vec4f(mix(c,vec3f(.03),within(r,.95,9.)),.30+.50*ring);
  }
  if(abs(p.x)>.2){
    var ring=within(r,.72,.90);let spokes=.5+.5*sin(atan2(q.y,q.x)*12.);
    var c=mix(vec3f(.42,.43,.45),vec3f(.80,.81,.83),spokes*smoothstep(.15,.6,r));
    c=mix(c,vec3f(1.,.93,.80),ring);
    return vec4f(mix(c,vec3f(.05),within(r,.92,9.)),.20+.6*ring);
  }
  // The big lamp: a ring of light with a tab on each side, black inside it and
  // an upright oval lens with a bright bar.
  let a=abs(q);
  let ring=within(r,.765,.840);let tab=within(a.x,.58,.79)*within(a.y,-1.,.085-.10*(.79-a.x));
  let shine=max(ring,tab);let oval=length(q/vec2f(.475,.615));let inside=within(oval,-1.,1.);
  var c=mix(vec3f(.030,.031,.034),vec3f(.12,.122,.125),within(r,.86,.965)+within(oval,1.,1.09));
  let cut=.5+.5*sin(q.x*30.)*sin(q.y*24.+1.);
  var glass=mix(vec3f(.50,.51,.52),vec3f(.98,.98,.98),smoothstep(1.15,.10,length((q-vec2f(0.,.24))/vec2f(.44,.36))));
  glass=mix(glass,vec3f(.86,.87,.88),smoothstep(1.,.2,length((q+vec2f(0.,.27))/vec2f(.38,.26)))*.8);
  glass*=.93+.09*cut;
  // A chrome bar with a round hub across the middle.
  let bar=max(within(a.y,-1.,.040+.05*a.x),within(r,-1.,.115));
  glass=mix(glass,mix(vec3f(.30,.305,.31),vec3f(.95,.955,.96),smoothstep(-.08,.07,q.y)),bar);
  c=mix(c,glass,inside);
  c=mix(c,vec3f(1.,1.,.98),shine);
  c=mix(c,vec3f(.05),within(r,.965,9.));
  return vec4f(c,max(.85*shine,.42*inside*(1.-bar)));
}`,

  vfour:`
// 1 inside a line of half width r. e is how much d changes across one pixel.
fn ownLine(d:f32,r:f32,e:f32)->f32{return (1.-smoothstep(r-.7*e,r+.7*e,abs(d)))*min(1.,2.4*r/e);}
fn ownStroke(q:vec2f,a:vec2f,b:vec2f)->f32{let e=b-a;let r=q-a;return length(r-e*clamp(dot(r,e)/dot(e,e),0.,1.));}
// V4 R, one unit high and 2.5 wide, drawn with straight strokes.
fn ownName(q0:vec2f,e:f32)->f32{
  var q=q0;
  if(q.x<-.2||q.x>2.8||q.y<-.1||q.y>1.1){return 0.;}
  q.x-=.20*q.y;
  var d=min(ownStroke(q,vec2f(.02,1.1),vec2f(.34,.04)),ownStroke(q,vec2f(.34,.04),vec2f(.66,1.1)));
  d=min(d,min(ownStroke(q,vec2f(1.30,1.1),vec2f(.86,.30)),min(ownStroke(q,vec2f(.86,.30),vec2f(1.48,.30)),ownStroke(q,vec2f(1.30,-.1),vec2f(1.30,.62)))));
  d=min(d,min(ownStroke(q,vec2f(1.92,-.1),vec2f(1.92,.92)),min(ownStroke(q,vec2f(1.92,.92),vec2f(2.32,.92)),ownStroke(q,vec2f(2.44,.80),vec2f(2.44,.58)))));
  d=min(d,min(ownStroke(q,vec2f(2.32,.92),vec2f(2.44,.80)),min(ownStroke(q,vec2f(2.44,.58),vec2f(2.32,.46)),min(ownStroke(q,vec2f(2.32,.46),vec2f(1.92,.46)),ownStroke(q,vec2f(2.20,.46),vec2f(2.50,-.1))))));
  d=max(d-.088,abs(q.y-.5)-.5);
  return 1.-smoothstep(-.7*e,.7*e,d);
}
// A dark pointed opening, q from its middle.
fn ownSlot(q0:vec2f,r:vec2f,e:f32)->f32{var q=q0;q.x-=q.y;let d=abs(q)-r;return 1.-smoothstep(-.7*e,.7*e,max(max(d.x,d.y),(abs(q.x)+abs(q.y)-.86*r.x-.3*r.y)*.7));}
fn livery(b:vec3f,p0:vec3f)->vec3f{
  var p=p0;
  let ownWhite=vec3f(.93,.935,.94);
  let u=dpdx(p);let v=dpdy(p);let m=max(abs(u)+abs(v),vec3f(1e-5));
  var x=abs(p.x);let side=sign(p.x);var white=0.;var seam=0.;
  if(p.z>.48&&p.y>.832&&p.y<1.045&&x>.10){
    // Two straight runs that meet at a corner, seen from ahead.
    var q=vec2f(x,p.y)-vec2f(.172,.961);
    let bent=max(dot(q,vec2f(.834,.552)),dot(q,vec2f(.958,-.287)));
    white=ownLine(bent,mix(.0036,.0066,smoothstep(.84,.97,p.y)),max(m.x,m.y)*.8)*smoothstep(.832,.834,p.y);
  }else if(p.z<-.50&&p.y>.835){
    // Up the front edge of the tail's wall, round a bend, then back along its top.
    var e=max(m.x,max(m.y,m.z));
    let wall=dot(p.zy-vec2f(-.558,.962),vec2f(-.827,-.562));
    let top=(x-.053-.17*(p.z+.605))*.88;
    let mixed=max(.024-abs(wall-top),0.)/.024;
    if(p.y>(select(.912,.98,x<.09))){white=ownLine(min(wall,top)-mixed*mixed*.006,mix(.0085,.0032,smoothstep(.96,1.045,p.y)),e);}
    seam=ownSlot(vec2f(x-.112,p.y-.858),vec2f(.017,.0045),e);
  }else if(p.z<-.066&&p.z>-.26&&p.y>.72&&x>.12){
    // A thin arrow below the seat that points ahead.
    var e=max(m.y,m.z);
    white=max(ownLine(ownStroke(p.zy,vec2f(-.071,.765),vec2f(-.146,.803)),.0014,e),ownLine(ownStroke(p.zy,vec2f(-.071,.765),vec2f(-.236,.777)),.0022,e));
    // Below it a dark opening, long and pointed toward the front.
    var q=p.zy-vec2f(-.246,.757);
    seam=1.-smoothstep(-.7*e,.7*e,max(max(dot(q-vec2f(.071,-.008),vec2f(.139,.990)),-q.x),max(dot(q+vec2f(0.,.0045),vec2f(-.480,-.877)),dot(q-vec2f(.032,-.0175),vec2f(.237,-.972)))));
  }else if(p.y>.94&&x<.08&&p.z>.10&&p.z<.30){
    // Three sides of a frame on the tank's cover, open toward the cap.
    var d=min(ownStroke(vec2f(x,p.z),vec2f(0.,.226),vec2f(.041,.226)),ownStroke(vec2f(x,p.z),vec2f(.041,.226),vec2f(.026,.120)));
    white=ownLine(d,.0019,max(m.x,m.z));
  }else if(x>.10&&p.z>.10&&p.z<.62){
    let e=max(m.y,m.z);
    // Letters climb toward the back on both sides.
    let low=p.y<.40;
    let size=select(.017,.052,low);
    let at=select(select(vec2f(.545,.731),vec2f(.602,.712),side>0.),select(vec2f(.127,.2750),vec2f(.262,.2352),side>0.),low);
    let q=p.zy-at;
    let way=vec2f(-.955,.296)*side;let up=vec2f(.296,.955);
    white=ownName(vec2f(dot(q,way),dot(q,up))/size,e/size);
    // The corner piece of the lower panel ends at a fine gap.
    let d=min(ownStroke(p.zy,vec2f(.319,.300),vec2f(.320,.450)),ownStroke(p.zy,vec2f(.320,.450),vec2f(.250,.560)));
    seam=max(.6*ownLine(d,.0009,e),1.-smoothstep(.0042,.0042+e,length(p.zy-vec2f(.262,.535))));
  }
  return mix(mix(b,ownWhite,white),b*.10,seam);
}
// uv.x runs from the inner end outward, uv.y from the lower edge to the brow.
fn lamp(b:vec3f,uv:vec2f,p:vec3f)->vec4f{
  if(p.z<0.){return vec4f(b,.8);} // tail lamps
  let u=uv.x;let v=uv.y;let e=max(fwidth(u),.004);
  // A white line of light under the brow, split near its outer end.
  let line=smoothstep(.785,.80,v)*(1.-ownLine(u-.72,.010,e))*smoothstep(.0,.03,u);
  // Below it dark glass over two small reflectors.
  var cell=0.;
  for(var i=0;i<2;i++){
    let q=(vec2f(u,v)-vec2f(select(.60,.34,i==0),.42))*vec2f(5.2,2.3);
    let r=length(q);cell+=(1.-smoothstep(.62,.70,r))*(.45+.55*smoothstep(.2,.62,r));
  }
  var c=mix(vec3f(.020,.021,.025),vec3f(.15,.165,.19),cell*step(v,.78));
  c=mix(c,vec3f(1.,1.,.985),line);
  return vec4f(c,max(line,.12*cell));
}`,

  racer:`
fn ownEdge(q:vec2f,a:vec2f,b:vec2f,d:ptr<function,f32>,s:ptr<function,f32>){
  let e=b-a;let w=q-a;let r=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);
  (*d)=min((*d),dot(r,r));
  let c=vec3<bool>(q.y>=a.y,(q.y<b.y),(e.x*w.y>e.y*w.x));
  if(all(c)||!any(c)){(*s)=-(*s);}
}
fn ownField(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.0460,0.7300),vec2f(0.0725,0.7510),&d,&s);
  ownEdge(q,vec2f(0.0605,0.8000),vec2f(0.0460,0.7300),&d,&s);
  ownEdge(q,vec2f(0.0650,0.8720),vec2f(0.0605,0.8000),&d,&s);
  ownEdge(q,vec2f(0.0800,0.9000),vec2f(0.0650,0.8720),&d,&s);
  ownEdge(q,vec2f(0.1160,0.9380),vec2f(0.0800,0.9000),&d,&s);
  ownEdge(q,vec2f(0.1200,0.9580),vec2f(0.1160,0.9380),&d,&s);
  ownEdge(q,vec2f(0.1714,0.9890),vec2f(0.1200,0.9580),&d,&s);
  ownEdge(q,vec2f(0.1860,0.9750),vec2f(0.1714,0.9890),&d,&s);
  ownEdge(q,vec2f(0.2400,0.9100),vec2f(0.1860,0.9750),&d,&s);
  ownEdge(q,vec2f(0.2540,0.8800),vec2f(0.2400,0.9100),&d,&s);
  ownEdge(q,vec2f(0.2620,0.8520),vec2f(0.2540,0.8800),&d,&s);
  ownEdge(q,vec2f(0.2360,0.8375),vec2f(0.2620,0.8520),&d,&s);
  ownEdge(q,vec2f(0.1930,0.8185),vec2f(0.2360,0.8375),&d,&s);
  ownEdge(q,vec2f(0.1460,0.8130),vec2f(0.1930,0.8185),&d,&s);
  ownEdge(q,vec2f(0.1050,0.7830),vec2f(0.1460,0.8130),&d,&s);
  ownEdge(q,vec2f(0.0725,0.7510),vec2f(0.1050,0.7830),&d,&s);
  return s*sqrt(d);
}
fn ownFlash(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.6970,0.7285),vec2f(0.5450,0.7365),&d,&s);
  ownEdge(q,vec2f(0.6720,0.7650),vec2f(0.6970,0.7285),&d,&s);
  ownEdge(q,vec2f(0.6000,0.7800),vec2f(0.6720,0.7650),&d,&s);
  ownEdge(q,vec2f(0.5450,0.7365),vec2f(0.6000,0.7800),&d,&s);
  return s*sqrt(d);
}
fn ownWedge(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.1000,0.8140),vec2f(0.0600,0.8100),&d,&s);
  ownEdge(q,vec2f(0.1500,0.7350),vec2f(0.1000,0.8140),&d,&s);
  ownEdge(q,vec2f(0.2060,0.6550),vec2f(0.1500,0.7350),&d,&s);
  ownEdge(q,vec2f(0.2115,0.6400),vec2f(0.2060,0.6550),&d,&s);
  ownEdge(q,vec2f(0.2240,0.6050),vec2f(0.2115,0.6400),&d,&s);
  ownEdge(q,vec2f(0.2420,0.5360),vec2f(0.2240,0.6050),&d,&s);
  ownEdge(q,vec2f(0.2100,0.5360),vec2f(0.2420,0.5360),&d,&s);
  ownEdge(q,vec2f(0.1200,0.7200),vec2f(0.2100,0.5360),&d,&s);
  ownEdge(q,vec2f(0.0600,0.8100),vec2f(0.1200,0.7200),&d,&s);
  return s*sqrt(d);
}
fn ownTop(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.0980,0.8120),vec2f(0.1500,0.7350),&d,&s);
  ownEdge(q,vec2f(0.1500,0.7820),vec2f(0.0980,0.8120),&d,&s);
  ownEdge(q,vec2f(0.2845,0.6970),vec2f(0.1500,0.7820),&d,&s);
  ownEdge(q,vec2f(0.2790,0.6915),vec2f(0.2845,0.6970),&d,&s);
  ownEdge(q,vec2f(0.2060,0.6590),vec2f(0.2790,0.6915),&d,&s);
  ownEdge(q,vec2f(0.1500,0.7350),vec2f(0.2060,0.6590),&d,&s);
  return s*sqrt(d);
}
fn ownRoot(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.0500,0.8580),vec2f(0.0800,0.8150),&d,&s);
  ownEdge(q,vec2f(0.0750,0.8500),vec2f(0.0500,0.8580),&d,&s);
  ownEdge(q,vec2f(0.1550,0.7890),vec2f(0.0750,0.8500),&d,&s);
  ownEdge(q,vec2f(0.1500,0.7820),vec2f(0.1550,0.7890),&d,&s);
  ownEdge(q,vec2f(0.0980,0.8120),vec2f(0.1500,0.7820),&d,&s);
  ownEdge(q,vec2f(0.0800,0.8150),vec2f(0.0980,0.8120),&d,&s);
  return s*sqrt(d);
}
fn ownBand(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.6055,0.7035),vec2f(0.5290,0.6350),&d,&s);
  ownEdge(q,vec2f(0.5480,0.7300),vec2f(0.6055,0.7035),&d,&s);
  ownEdge(q,vec2f(0.5000,0.7235),vec2f(0.5480,0.7300),&d,&s);
  ownEdge(q,vec2f(0.4280,0.7225),vec2f(0.5000,0.7235),&d,&s);
  ownEdge(q,vec2f(0.3990,0.7155),vec2f(0.4280,0.7225),&d,&s);
  ownEdge(q,vec2f(0.4190,0.6940),vec2f(0.3990,0.7155),&d,&s);
  ownEdge(q,vec2f(0.4800,0.6610),vec2f(0.4190,0.6940),&d,&s);
  ownEdge(q,vec2f(0.4900,0.6410),vec2f(0.4800,0.6610),&d,&s);
  ownEdge(q,vec2f(0.5290,0.6350),vec2f(0.4900,0.6410),&d,&s);
  return s*sqrt(d);
}
fn ownStripe(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.4900,0.6410),vec2f(0.4250,0.6510),&d,&s);
  ownEdge(q,vec2f(0.4800,0.6610),vec2f(0.4900,0.6410),&d,&s);
  ownEdge(q,vec2f(0.4190,0.6940),vec2f(0.4800,0.6610),&d,&s);
  ownEdge(q,vec2f(0.3990,0.7155),vec2f(0.4190,0.6940),&d,&s);
  ownEdge(q,vec2f(0.2030,0.6755),vec2f(0.3990,0.7155),&d,&s);
  ownEdge(q,vec2f(0.1620,0.6345),vec2f(0.2030,0.6755),&d,&s);
  ownEdge(q,vec2f(0.1920,0.6345),vec2f(0.1620,0.6345),&d,&s);
  ownEdge(q,vec2f(0.2130,0.6530),vec2f(0.1920,0.6345),&d,&s);
  ownEdge(q,vec2f(0.3280,0.6625),vec2f(0.2130,0.6530),&d,&s);
  ownEdge(q,vec2f(0.3880,0.6500),vec2f(0.3280,0.6625),&d,&s);
  ownEdge(q,vec2f(0.4250,0.6510),vec2f(0.3880,0.6500),&d,&s);
  return s*sqrt(d);
}
fn ownTail(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(-0.6240,0.9500),vec2f(-0.6240,0.9260),&d,&s);
  ownEdge(q,vec2f(-0.6910,0.9735),vec2f(-0.6240,0.9500),&d,&s);
  ownEdge(q,vec2f(-0.6910,0.9550),vec2f(-0.6910,0.9735),&d,&s);
  ownEdge(q,vec2f(-0.6240,0.9260),vec2f(-0.6910,0.9550),&d,&s);
  return s*sqrt(d);
}
fn ownTank(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(0.0790,0.2370),vec2f(0.0580,0.2350),&d,&s);
  ownEdge(q,vec2f(0.0770,0.2750),vec2f(0.0790,0.2370),&d,&s);
  ownEdge(q,vec2f(0.0630,0.3130),vec2f(0.0770,0.2750),&d,&s);
  ownEdge(q,vec2f(0.0400,0.3440),vec2f(0.0630,0.3130),&d,&s);
  ownEdge(q,vec2f(-0.0400,0.3440),vec2f(0.0400,0.3440),&d,&s);
  ownEdge(q,vec2f(-0.0630,0.3130),vec2f(-0.0400,0.3440),&d,&s);
  ownEdge(q,vec2f(-0.0770,0.2750),vec2f(-0.0630,0.3130),&d,&s);
  ownEdge(q,vec2f(-0.0790,0.2370),vec2f(-0.0770,0.2750),&d,&s);
  ownEdge(q,vec2f(-0.0580,0.2350),vec2f(-0.0790,0.2370),&d,&s);
  ownEdge(q,vec2f(-0.0310,0.2430),vec2f(-0.0580,0.2350),&d,&s);
  ownEdge(q,vec2f(0.0310,0.2430),vec2f(-0.0310,0.2430),&d,&s);
  ownEdge(q,vec2f(0.0580,0.2350),vec2f(0.0310,0.2430),&d,&s);
  return s*sqrt(d);
}
fn ownSeam(q:vec2f)->f32{
  var d=9.;var s=1.;
  ownEdge(q,vec2f(-0.1000,0.1760),vec2f(-0.1000,0.3660),&d,&s);
  ownEdge(q,vec2f(0.0000,0.1760),vec2f(-0.1000,0.1760),&d,&s);
  ownEdge(q,vec2f(0.0290,0.1740),vec2f(0.0000,0.1760),&d,&s);
  ownEdge(q,vec2f(0.0490,0.1590),vec2f(0.0290,0.1740),&d,&s);
  ownEdge(q,vec2f(0.0550,0.1480),vec2f(0.0490,0.1590),&d,&s);
  ownEdge(q,vec2f(0.0600,0.1340),vec2f(0.0550,0.1480),&d,&s);
  ownEdge(q,vec2f(0.0670,0.1080),vec2f(0.0600,0.1340),&d,&s);
  ownEdge(q,vec2f(0.0760,0.0880),vec2f(0.0670,0.1080),&d,&s);
  ownEdge(q,vec2f(0.0870,0.0770),vec2f(0.0760,0.0880),&d,&s);
  ownEdge(q,vec2f(0.1000,0.0853),vec2f(0.0870,0.0770),&d,&s);
  ownEdge(q,vec2f(0.1130,0.0937),vec2f(0.1000,0.0853),&d,&s);
  ownEdge(q,vec2f(0.1260,0.1020),vec2f(0.1130,0.0937),&d,&s);
  ownEdge(q,vec2f(0.1530,0.2040),vec2f(0.1260,0.1020),&d,&s);
  ownEdge(q,vec2f(0.1320,0.2640),vec2f(0.1530,0.2040),&d,&s);
  ownEdge(q,vec2f(0.1185,0.3180),vec2f(0.1320,0.2640),&d,&s);
  ownEdge(q,vec2f(0.0990,0.3410),vec2f(0.1185,0.3180),&d,&s);
  ownEdge(q,vec2f(0.0780,0.3580),vec2f(0.0990,0.3410),&d,&s);
  ownEdge(q,vec2f(0.0450,0.3660),vec2f(0.0780,0.3580),&d,&s);
  ownEdge(q,vec2f(0.0000,0.3660),vec2f(0.0450,0.3660),&d,&s);
  ownEdge(q,vec2f(-0.1000,0.3660),vec2f(0.0000,0.3660),&d,&s);
  return s*sqrt(d);
}
fn ownBox(q:vec2f,a:vec2f,b:vec2f)->f32{let d=abs(q-(a+b)*.5)-(b-a)*.5;return max(d.x,d.y);}
// A plain broad R, one unit high and .98 wide.
fn ownR(q:vec2f)->f32{
  var d=min(ownBox(q,vec2f(0.),vec2f(.30,1.)),ownBox(q,vec2f(0.,.34),vec2f(.90,1.)));
  d=max(d,-ownBox(q,vec2f(.30,.58),vec2f(.62,.78)));
  d=max(d,dot(q-vec2f(.90,1.),vec2f(.80,.60))+.06);
  let k=dot(q-vec2f(.40,.34),vec2f(.76,.65));
  return min(d,max(max(-k,k-.27),max(q.y-.36,-q.y)));
}
// A letter and four square figures, .8 for each.
fn ownWord(q:vec2f)->f32{
  let i=floor(q.x/.8);let c=vec2f(q.x-.8*i,q.y);
  if(i<0.||i>4.){return 1.;}
  let bars=min(ownBox(c,vec2f(0.,.82),vec2f(.62,1.)),ownBox(c,vec2f(0.),vec2f(.62,.18)));
  if(i<1.){return min(min(bars,ownBox(c,vec2f(0.,.41),vec2f(.62,.59))),min(ownBox(c,vec2f(0.,.41),vec2f(.18,1.)),ownBox(c,vec2f(.44,0.),vec2f(.62,.59))));}
  if(i<2.){return min(ownBox(c,vec2f(.24,0.),vec2f(.44,1.)),ownBox(c,vec2f(.08,.80),vec2f(.44,1.)));}
  return min(bars,min(ownBox(c,vec2f(0.),vec2f(.18,1.)),ownBox(c,vec2f(.44,0.),vec2f(.62,1.))));
}
// How much of a pixel lies inside, for a distance d and a pixel of width e.
fn ownIn(d:f32,e:f32)->f32{return 1.-smoothstep(-e,e,d);}
fn ownLine(q:vec2f,a:vec2f,b:vec2f)->f32{let w=q-a;let l=b-a;return length(w-l*clamp(dot(w,l)/dot(l,l),0.,1.));}
fn livery(b0:vec3f,p0:vec3f)->vec3f{
  var b=b0;var p=p0;
  // The size of a pixel comes first, so that the rest can stay behind branches.
  let e=clamp(.35*(length(dpdx(p))+length(dpdy(p))),.0002,.02);var x=abs(p.x);
  let ink=vec3f(.118,.118,.137);
  let deep=vec3f(.062,.108,.352);
  let cool=vec3f(.274,.588,.870);
  let mid=vec3f(.176,.430,.770);
  let hot=vec3f(.830,.196,.156);
  if(min(b.r,b.b)<.9){return b;}
  let left=p.x>0.;
  if(p.z>.44&&p.y>(select(.7800+(.694-p.z)*.343,.7295,p.z>.705))&&x<.27){
    // Upper half of the nose, black with letters on the rider's left.
    if(left&&p.y<1.){
      var q=p.xy;
      b=mix(b,ink,ownIn(ownField(q),e));
      let r=q-vec2f(.0660,.7830);var t=vec2f(r.x/.0860,0.);t.y=(r.y-t.x*.0610)/.0660;t.x-=(t.y-.5)*.10;
      let r2=q-vec2f(.1530,.8520);var t2=vec2f(r2.x/.0860,0.);t2.y=(r2.y-t2.x*.0610)/.0660;t2.x-=(t2.y-.5)*.10;
      let k=e/.065;
      b=mix(b,vec3f(.92,.92,.935),max(ownIn(ownR(t),k),ownIn(ownR(t2),k)));
      var w=q-vec2f(.1840,.8215);w.y=(w.y-w.x*.62)/.0100;w.x=w.x/.0140-w.y*.25;
      b=mix(b,vec3f(.92,.92,.935),ownIn(ownWord(w),e/.012));
    }
  }else if(p.z>.538&&p.y>.64&&x>.05){
    // Top of the wing and the flash above it. The rim of the wing stays white.
    if(p.y<.7235+(.721-p.z)*.045){
      var q=vec2f(x,p.z);
      if(p.z>.612||x<.240){
        b=mix(b,vec3f(.50,.49,.48),ownIn(ownRoot(q),e));
        b=mix(b,select(hot,cool,left),ownIn(ownTop(q),e));
        b=mix(b,deep,ownIn(ownWedge(q),e));
      }
    }else {b=mix(b,deep,ownIn(ownFlash(p.zy),e));}
  }
  if(p.z>.12&&p.z<.62&&p.y>.60&&p.y<.7295&&x>.20){
    b=mix(b,select(mid,hot,left),ownIn(ownStripe(p.zy),e));
    b=mix(b,deep,ownIn(ownBand(p.zy),e));
  }
  if(!left&&p.z>.29&&p.z<.49&&p.y<.66&&p.y>.56&&x>.20){
    // Three gills, wider than a line and bent at their lower end.
    var q=p.zy;
    let d=min(min(ownLine(q,vec2f(.3135,.6440),vec2f(.3570,.5970)),ownLine(q,vec2f(.3570,.5970),vec2f(.3510,.5780))),
      min(min(ownLine(q,vec2f(.3705,.6410),vec2f(.4020,.6060)),ownLine(q,vec2f(.4020,.6060),vec2f(.3970,.5925))),ownLine(q,vec2f(.4290,.6340),vec2f(.4590,.6145))));
    b=mix(b,vec3f(.72,.72,.74),ownIn(d-.0085,e));
    b=mix(b,vec3f(.012),ownIn(d-.0058,e));
  }
  if(!left&&p.z>.33&&p.z<.51&&p.y<.60&&p.y>.49){
    // Small letters under the gills, falling toward the front.
    var q=p.zy-vec2f(.3560,.5600);q.y+=q.x*.40;
    var t=vec2f(q.x/.0600,q.y/.0230);t.x-=t.y*.16;
    let t2=t-vec2f(1.04,0.);
    b=mix(b,ink,max(ownIn(ownR(t),e/.03),ownIn(ownR(t2),e/.03)));
    var w=vec2f((q.x-.018)/.0125,(q.y-.0275)/.0080);w.x-=w.y*.2;
    b=mix(b,ink,ownIn(ownWord(w),e/.010));
  }
  if(p.z<-.58&&x>.15){
    let c=dot(p.zy,vec2f(-.53,.85));
    var a=mix(select(hot,mid,left),deep,smoothstep(1.1455-e,1.1455+e,c));
    b=mix(b,mix(a,select(mid,hot,left),smoothstep(1.1725-e,1.1725+e,c)),ownIn(ownTail(p.zy),e));
  }
  if(p.y>.90&&p.z>.06&&p.z<.38&&x<.16){
    // Three colors in one flash on the cover ahead of the filler cap, and the
    // gap round that cover.
    let q=p.xz;
    var a=mix(hot,deep,smoothstep(-e,e,dot(q-vec2f(.010,.245),vec2f(.776,.631))));
    a=mix(a,cool*.35+mid*.65,smoothstep(-e,e,dot(q-vec2f(.068,.242),vec2f(.593,.805))));
    b=mix(b,a,ownIn(ownTank(q),e));
    b=mix(b,vec3f(.07),ownIn(abs(ownSeam(vec2f(x,p.z)))-.0008,max(e,.0004))*min(1.,.0020/max(e,.0004)));
  }
  return b;
}
fn lamp(b:vec3f,uv:vec2f,p:vec3f)->vec4f{
  let u=uv.x;let v=uv.y;var e=max(max(fwidth(u),fwidth(v)),.004);
  if(p.z<0.){
    // The whole leaf glows red, brightest along its middle.
    let w=.10+.40*smoothstep(0.,.29,u)*(1.-.55*smoothstep(.40,1.,u));let k=abs(v-.5)/w;
    let core=(1.-smoothstep(.35,.62,k))*smoothstep(.16,.34,u)*(1.-smoothstep(.86,.96,u));
    var c=mix(vec3f(.52,.030,.035),vec3f(.86,.075,.070),1.-smoothstep(.55,.95,k));
    return vec4f(mix(c,vec3f(1.,.60,.52),core),.35+.55*core);
  }
  // Dark glass, a round lens near the outer end, and a thin line of light that
  // runs below it and up the outer side, all placed as seen from the front.
  let q=vec2f(abs(p.x),p.y);e=clamp(length(fwidth(q)),.0002,.02);
  let r=length(q-vec2f(.1230,.7530));
  var c=vec3f(.030,.032,.038)+vec3f(.05,.052,.056)*smoothstep(.745,.785,q.y);
  c=mix(c,vec3f(.115,.120,.130),ownIn(r-.0205,e));
  c=mix(c,vec3f(.022,.026,.036)+vec3f(.13,.145,.18)*smoothstep(.016,.002,length(q-vec2f(.1180,.7600))),ownIn(r-.0178,e));
  let d=min(ownLine(q,vec2f(.0740,.7315),vec2f(.0980,.7175)),min(ownLine(q,vec2f(.0980,.7175),vec2f(.1420,.7285)),ownLine(q,vec2f(.1420,.7285),vec2f(.1700,.7680))));
  c=mix(c,vec3f(.24,.25,.27),ownIn(d-.0036,e));
  let light=ownIn(d-.0016,e);
  return vec4f(mix(c,vec3f(.93,.96,1.),light),max(.04,.85*light));
}`
};

export const gauges={
  sport:`
fn gauge(c:vec3f,q:vec2f,revs:f32,pace:f32,canvas:vec2f)->vec3f{
  // The rev bar turns red at ten thousand.
  let k=(q.x-62.)/388.*13.;
  let slot=abs(fract(k*3.)-.5)*2.;let edge=max(.04,fwidth(k*3.));
  var cell=(1.-smoothstep(.80-edge,.80+edge,slot))*step(0.,k)*step(k,13.);
  cell*=smoothstep(9.,11.,q.y)*(1.-smoothstep(29.,31.,q.y));
  let on=step(floor(k*3.)/3.,revs-.17);
  let cool=mix(vec3f(.62,.72,.80),vec3f(.95,.70,.26),smoothstep(6.5,9.,k));let hot=vec3f(.93,.20,.16);
  let bar=select(mix(hot*.30,hot,on),mix(cool*.17,cool,on),k<9.98);
  return mix(c,bar,cell);
}`,

  tourer:`
// A white needle from the hub at p=0. a is clockwise from straight down, e one pixel of the picture.
fn ownNeedle(c0:vec3f,p:vec2f,a:f32,e:f32)->vec3f{
  var c=c0;
  let d=vec2f(-sin(a),cos(a));
  let t=dot(p,d);let s=abs(dot(p,vec2f(d.y,-d.x)));let r=length(p);
  let body=clamp((mix(3.1,1.9,t/66.)-s)/e+.5,0.,1.)*step(0.,t)*clamp((66.-t)/e+.5,0.,1.);
  c=mix(c*(1.-.45*clamp((7.-s)/7.,0.,1.)*step(0.,t)*step(t,66.)),vec3f(.97,.97,.95),body);
  return mix(c,mix(vec3f(.035),vec3f(.16,.165,.175),clamp((r-8.)/3.,0.,1.)),clamp((12.5-r)/e+.5,0.,1.));
}
fn gauge(c:vec3f,q:vec2f,revs:f32,pace:f32,canvas:vec2f)->vec3f{
  let e=max(1.,.7*(fwidth(q.x)+fwidth(q.y)));
  if(q.y<290.){return c;}
  let right=q.x>256.;
  let p=q-(select(vec2f(197.16,412.36),vec2f(314.83,412.36),right));
  if(dot(p,p)>4900.){return c;}
  let a=select(1.58*clamp(pace,0.,132.),148.0+15.0*clamp(revs,0.,8.2),right);
  return ownNeedle(c,p,radians(a),e);
}`,

  cruiser:`
fn gauge(c0:vec3f,q:vec2f,revs:f32,pace:f32,canvas:vec2f)->vec3f{
  var c=c0;
  let d=q-canvas*.5;
  // The needle stands at 0 a little below the level of its hub.
  let a=(161.+1.65*clamp(pace,0.,132.))*.0174533;let e=max(.6,length(fwidth(q))*.6);
  let way=vec2f(cos(a),sin(a));
  let t=dot(d,way);let s=abs(dot(d,vec2f(-way.y,way.x)));let r=length(d);
  // Engine speed: a row of cells along the top of the window, to six thousand.
  let k=(q.x-140.)/232.*24.;var cell=(1.-smoothstep(.62,.78,abs(fract(k)-.5)*2.))*step(0.,k)*step(k,24.);
  cell*=smoothstep(306.-e,306.+e,q.y)*(1.-smoothstep(319.-e,319.+e,q.y));
  let on=step(floor(k)*.25,revs-.12);
  c=mix(c,mix(vec3f(.10,.115,.13),mix(vec3f(.80,.86,.90),vec3f(.93,.25,.17),step(5.5,k*.25)),on),cell);
  let body=(1.-smoothstep(5.2-.016*t-e,5.2-.016*t+e,s))*step(0.,t)*(1.-smoothstep(160.-e,160.+e,t));
  c=mix(c,vec3f(.93,.27,.17),body);
  // A black hub over it, lighter along its rim.
  let hub=1.-smoothstep(36.-e,36.+e,r);
  return mix(c,mix(vec3f(.045,.048,.054),vec3f(.17,.18,.20),smoothstep(26.,35.,r)*(.5-.5*d.y/36.)),hub);
}`,

  vfour:`
fn gauge(c0:vec3f,q:vec2f,revs:f32,pace:f32,canvas:vec2f)->vec3f{
  var c=c0;
  // The band fills from the left. It climbs a little at first and is red from sixteen and a half.
  let k=select(9.+(q.x-179.)/28.,(q.x-26.)/17.,q.x<179.);
  let rise=9.*pow(clamp(1.-k/9.,0.,1.),1.5);let y=q.y-rise;let e=max(1.,fwidth(q.y));
  let bar=smoothstep(33.-e,33.+e,y)*(1.-smoothstep(49.-e,49.+e,y))*step(0.,k)*step(k,17.4);
  let cool=mix(vec3f(.88,.90,.92),vec3f(.96,.62,.16),smoothstep(12.,15.,k));let hot=vec3f(.93,.16,.12);
  let lit=select(hot,cool,k<16.5);let rest=select(hot*.32,vec3f(.115,.125,.135),k<16.5);
  let fine=.75+.25*step(.16,fract(k*2.));
  c=mix(c,mix(rest,lit,step(k,revs))*fine,bar);
  // The ring round the gear lights up with the speed, once round at 200 mph.
  let d=q-vec2f(352,122);let r=length(d);let turn=fract(atan2(d.x,-d.y)/6.2832+.5);
  let ring=1.-smoothstep(3.-.5*e,3.+e,abs(r-55.));
  return mix(c,mix(vec3f(.36,.045,.04),vec3f(1.,.20,.15),step(turn,pace/200.)),ring);
}`,

  racer:`
fn bandTop(k:f32)->f32{
  let d=(k-3.1)/11.9;let t=.5*(d+sqrt(d*d+.004));
  return 198.0-114.0*(1.-pow(max(0.,1.-t),2.1));
}
fn gauge(c0:vec3f,q:vec2f,revs:f32,pace:f32,canvas:vec2f)->vec3f{
  var c=c0;
  let on=vec3f(.42,.80,.93);let hot=vec3f(.90,.17,.13);
  // The band leans to the right, like its needle.
  var k=(q.x-26.0)/30.2;var d=q.y-bandTop(k);
  k+=d*.0065;d=q.y-bandTop(k);
  let px=max(fwidth(q.y),.7);let deep=15.+37.*smoothstep(1.6,9.,k);
  let inside=smoothstep(5.-px,5.+px,d)*(1.-smoothstep(deep-px,deep+px,d))*smoothstep(-.03,.03,k)*(1.-smoothstep(14.97,15.03,k));
  // Fine stripes that melt together where they are thinner than a pixel.
  let s=fract(k*6.);
  let wide=fwidth(k*6.);
  let line=mix(smoothstep(.12,.30,s)*(1.-smoothstep(.82,1.,s)),.72,smoothstep(.35,.8,wide));
  let rest=select(vec3f(.115,.150,.165),hot*(.35+.65*line),k>13.98);
  let lit=select(on*(.42+.58*line),hot*1.1,k>13.98);
  c=mix(c,mix(rest,lit,1.-smoothstep(revs-.04,revs+.04,k)),inside);
  let needle=(1.-smoothstep(.035,.035+max(.03,fwidth(k)),abs(k-revs)))*smoothstep(2.,4.,d)*(1.-smoothstep(deep+3.,deep+5.,d));
  c=mix(c,vec3f(1.),needle);
  // The blue line under the top row gets brighter up to the present speed. It is full at 200 mph.
  let row=1.-smoothstep(1.,1.+px,abs(q.y-41.));
  return mix(c,vec3f(.36,.78,.96),row*(1.-smoothstep(pace/200.*484.-3.,pace/200.*484.+3.,q.x-14.))*step(.5,pace));
}`
};
