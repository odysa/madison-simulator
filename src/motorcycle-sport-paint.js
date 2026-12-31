// The decor of the team edition on the lime paint, read off photos of it: white
// fields, black edges and a yellow line on the flank, the tank, the nose, the
// tail and the belly pan. The words are plain letters of our own. p is the
// place on the machine. Every edge is one pixel soft, whatever the distance,
// so thin lines fade far away and never flicker.
// motorcycle-surface.js and the view from the seat put this text into their
// shaders, behind the helpers within, box and gap. Every motorcycle has
//   vec3 livery(vec3 b,vec3 p)      the enamel: b its tint, p the place on the machine
//   vec4 lamp(vec3 b,vec2 uv,vec3 p)   color of a lamp, and in w how much it glows
// and may define OWN_RIM with vec3 rimPaint(vec3 b,vec2 uv), uv.y the radius,
// OWN_SEAM as the ends of a seam in the cover of the seat, and OWN_COLLAR as the
// number of slots round the inner end of a grip.
import {lime} from './motorcycle-shape.js';

const glsl=c=>`vec3(${[16,8,0].map(s=>((c>>s&255)/255).toFixed(3))})`;
export const paint=`
#define OWN_COLLAR 16.
const vec3 ebony=vec3(.055,.053,.058),pearl=vec3(.91,.92,.93),gold=vec3(.96,.63,.13),yellow=vec3(.98,.80,.20);
// How far one pixel reaches along a direction, given as [forward, up].
float reach(vec2 way,mat2 px){return max(dot(abs(way*px),vec2(1.)),.0002);}
// 1 beyond a straight edge, and below each of three heights.
float past(vec2 q,mat2 px,vec3 l){return clamp((dot(l.xy,q)-l.z)/reach(l.xy,px)+.5,0.,1.);}
vec3 under(vec3 e,float h,float w){return clamp((e-h)/w+.5,0.,1.);}
// From the top: black, a thin line, black, white, black. s and t tell how much
// of the pixel is below each of the six edges, so nothing is lost or added.
vec3 stripes(vec3 b,vec3 line,vec3 s,vec3 t){
  return b+(ebony-b)*s.x+(line-ebony)*(s.y-s.z)+(pearl-ebony)*(t.x-t.y)+(b-ebony)*t.z;
}
// Three block letters, one unit high, .8 wide and .92 apart. e is one pixel.
float letters(vec2 q,float e){
  float i=clamp(floor(q.x/.92),0.,2.),d;
  vec2 c=vec2(q.x-i*.92,q.y);
  if(i<.5)d=min(box(c,vec2(0.),vec2(.24,1.)),max((abs(c.x-.17-.96*abs(c.y-.5))-.145)*.72,abs(c.y-.5)-.5));
  else if(i<1.5){
    float bowl=max(max(box(c,vec2(0.,.38),vec2(.78,1.)),(c.x+abs(c.y-.69)-.95)*.7),-box(c,vec2(.24,.59),vec2(.54,.80)));
    d=min(min(box(c,vec2(0.),vec2(.24,1.)),bowl),max((abs(c.x-.66+.62*c.y)-.15)*.85,abs(c.y-.25)-.25));
  }else d=min(box(c,vec2(0.,.78),vec2(.8,1.)),box(c,vec2(.28,0.),vec2(.52,1.)));
  return clamp(.5-d/e,0.,1.)*clamp(.5-box(q,vec2(0.),vec2(2.64,1.))/e,0.,1.);
}
// 650, one unit high, each figure 1.9 wide and 2.35 apart.
float figures(vec2 q,float e){
  float i=clamp(floor(q.x/2.35),0.,2.);
  vec2 c=vec2(q.x-i*2.35,q.y);
  float d=min(min(box(c,vec2(0.,.83),vec2(1.9,1.)),box(c,vec2(0.),vec2(1.9,.17))),min(box(c,vec2(0.,.42),vec2(.2,1.)),box(c,vec2(1.7,0.),vec2(1.9,.58))));
  if(i<2.)d=min(d,box(c,vec2(0.,.415),vec2(1.9,.585)));
  if(i!=1.)d=min(d,box(c,vec2(0.),vec2(.2,.58)));
  if(i==2.)d=min(d,box(c,vec2(1.7,.42),vec2(1.9,1.)));
  return clamp(.5-d/e,0.,1.)*clamp(.5-box(q,vec2(0.),vec2(6.6,1.))/e,0.,1.);
}
// Where a word is: from its middle, along a line that rises toward the rear.
// It reads from front to back on the left of the machine, the other way on the right.
vec2 word(vec2 q,vec2 middle,vec2 way,float side){q-=middle;return vec2(dot(q,vec2(way.x,-way.y))*(side>0.?-1.:1.),dot(q,way.yx));}
vec3 livery(vec3 b,vec3 p){
  float x=abs(p.x);vec2 q=p.zy;mat2 px=mat2(dFdx(q),dFdy(q));vec3 c=b;
  if(b.g<.3){ // the pan under the engine: white in front
    float h=q.y+.38*q.x,w=reach(vec2(.38,1.),px);
    float field=past(q,px,vec3(-.5235,-.852,-.3471))*past(q,px,vec3(-.977,-.215,-.3855))*max(past(q,px,vec3(.436,-1.,-.1955)),past(q,px,vec3(-.1253,-1.,-.271)));
    vec3 s=under(vec3(.2863,.279,.264),h,w);
    c=mix(b,pearl,field*(1.-s.x));
    c=mix(c,gold,(s.y-s.z)*past(q,px,vec3(.19,-1.,-.2525)));
    // On the right the word lies further back and is narrower, clear of the fairing.
    vec3 at=p.x>0.?vec3(.238,.2185,.061):vec3(.221,.2235,.051);
    vec2 k=word(q,at.xy,vec2(.932,.363),p.x)/vec2(at.z,.030);
    c=mix(c,ebony,letters(vec2(k.x-.12*k.y+1.32,k.y+.5),reach(vec2(.363,.932),px)/.030));
  }else if(x>.045&&q.x>-.22&&q.x<.16&&q.y>.69){ // foot of the tank and the cover under it
    float h=q.y+.225*q.x,w=reach(vec2(.225,1.),px);
    bool tank=q.y>.7656+.3505*q.x; // above the gap between the two
    vec3 s=under(vec3(.8225,.8075,.793),h,w);
    c=stripes(b,gold,s,under(tank?vec3(.784,.7305,.710):vec3(.784,.7245,.7125),h,w));
    // The upper black edge turns down in front of the seat.
    c=mix(b,mix(ebony,c,past(q,px,vec3(.4,-1.,-.859))),s.x*past(q,px,vec3(.4,-1.,-.874))*past(q,px,vec3(.09,-1.,-.8439)));
    // Both fields keep off the gap.
    float field=tank?past(q,px,vec3(-.3505,1.,.775))*past(q,px,vec3(.1733,1.,.7277)):past(q,px,vec3(.3505,-1.,-.7555))*past(q,px,vec3(-.59,1.,.7055));
    c=mix(b,c,field*past(q,px,vec3(.876,.482,.221)));
  }else if(x>.045&&q.x<-.53&&q.y>.84){ // a fan of lines on the tail
    float far=max(q.x+.8,.02),h=(q.y-.942)/far,w=reach(vec2(h,-1.),px)/far;
    vec3 s=under(vec3(-.312,-.326,-.390),h,w),t=under(vec3(-.405,-.450,-.464),h,w);
    c=b+(ebony-b)*s.x+(pearl-ebony)*(s.y-s.z)+(yellow-ebony)*(t.x-t.y)+(pearl-ebony)*t.z;
    c=mix(b,mix(c,b,under(vec3(-.487),h,w).x),past(q,px,vec3(0.,1.,.8675)));
  }else if(x>.08){
    if(q.x>.1&&q.y<.42){ // lower tip of the fairing
      vec3 s=under(vec3(.357,.330,-1.),q.y+.387*(q.x-.27),reach(vec2(.387,1.),px));
      c=mix(mix(b,ebony,s.x),pearl,s.y);
      c=mix(b,c,past(q,px,vec3(.8125,.583,.3759))*past(q,px,vec3(.503,.864,.3467))*past(q,px,vec3(-1.,-.1076,-.3748)));
    }else if(q.x>.25&&q.y<.75){ // flank, from the turn signal to the vent
      float d=max(0.,q.x-.545),h=q.y+.285*(q.x-.4)+1.9*d*d,w=reach(vec2(.285+3.8*d,1.),px);
      vec3 t=under(vec3(1.,.5825,.5679),q.y+.352*(q.x-.4),reach(vec2(.352,1.),px));
      t.x=under(vec3(.6911),h,w).x;
      c=stripes(b,gold,under(vec3(.7358,.7156,.7012),h,w),t);
      float front=max(past(q,px,vec3(0.,1.,.6565)),max(past(q,px,vec3(-.572,.82,.2255)),past(q,px,vec3(-.973,.231,-.3327))));
      c=mix(b,c,front*past(q,px,vec3(.5987,-.801,-.321))*past(q,px,vec3(.1228,-1.,-.6448)));
      float e=reach(vec2(.335,.942),px);
      vec2 k=word(q,vec2(.427,.6335),vec2(.942,.335),p.x)/.042,n=word(q,vec2(.316,.584),vec2(.942,.335),p.x)/.0115;
      c=mix(c,ebony,max(letters(vec2(k.x-.2*k.y+1.32,k.y+.5),e/.042),figures(vec2(n.x-.2*n.y+3.3,n.y+.5),e/.0115)));
    }else if(q.x>.53&&q.y>.80){ // beside the clear screen, along the upper edge
      // The lines thin out toward the lamp, where the edge cuts them off one by one.
      float d=max(.6-q.x,0.),k=clamp((.735-q.x)*11.,0.,1.),h=q.y+.42*(q.x-.64)+2.6*d*d,w=reach(vec2(.42-5.2*d,1.),px);
      float one=.870-.47*(q.x-.635),two=.8695-.2*(q.x-.632);
      c=stripes(b,yellow,under(vec3(.906,.903,.903-.008*k),h,w),vec3(under(vec3(.8995-.012*k),h,w).x,0.,0.));
      vec3 t=under(vec3(0.,-.0070,-1.),q.y-max(one,two),reach(vec2(one>two?.47:.2,1.),px));
      c=mix(b,mix(mix(c,ebony,t.x),b,t.y),past(q,px,vec3(.8,.6,.996)));
    }
  }
  // The front of the tank is a cover of its own.
  if(x>.05&&p.y>.86&&p.z>.11&&p.z<.36){
    const vec2 l=vec2(.216,.913);
    c=mix(c,vec3(.020,.035,.015),max(gap(q,px[0],px[1],vec2(.122,.980),l),gap(q,px[0],px[1],l,vec2(.178,.868))));
  }
  return c;
}
#define OWN_SEAM vec2(-.592,.80),vec2(-.578,1.)
#define OWN_RIM
// A thin lime line near the edge of the rim, in two arcs that begin with two dashes.
vec3 rimPaint(vec3 b,vec2 uv){
  float turn=uv.x*2.,e=max(fwidth(turn),.0005),a=fract(turn)+(uv.y-.214)*2.4,w=max(fwidth(uv.y),.0002);
  vec3 on=clamp((a-vec3(.020,.050,.080))/e+.5,0.,1.)-clamp((a-vec3(.042,.072,.50))/e+.5,0.,1.);
  return mix(b,${glsl(lime)},(on.x+on.y+on.z)*(clamp((uv.y-.2112)/w+.5,0.,1.)-clamp((uv.y-.2168)/w+.5,0.,1.)));
}
// A dark frame, a facetted reflector, and light in the outer half.
vec4 lamp(vec3 b,vec2 uv,vec3 p){
  float u=uv.x,v=uv.y,e=max(fwidth(v),.01),k=u*8.+v*2.6;
  float open=smoothstep(.17,.21,u+.10*abs(v-.45))*(1.-smoothstep(.965,.985,u))*smoothstep(.03,.03+e,v)*(1.-smoothstep(.87-e,.87,v));
  float cell=fract(sin(floor(k)*12.9+floor(v*2.4)*4.1)*437.5),slat=abs(fract(k)-.5)*2.;
  b=mix(vec3(.16,.18,.22),vec3(.78,.83,.92),mix(cell,slat,.35));
  // Two rows of light that grow brighter toward the outer end.
  float rows=max(within(v,.56,.78),.85*within(v,.16,.44)),light=open*rows*smoothstep(.34,.62,u);
  light=max(light,open*.62*smoothstep(.40,.80,u));
  return vec4(mix(vec3(.022,.023,.027),mix(b,vec3(1.,1.,.98),light),open),light);
}`;
