// Decor of the red four-cylinder motorcycle: a bent white line on both sides
// of the cowl, another over the tail, a white frame on the tank's cover, and a
// short model name in plain letters of our own. livery() paints the surface
// `paint`, lamp() the surface `lamp`. p is the place on the machine in metres.
export const paint=`
// 1 inside a line of half width r. e is how much d changes across one pixel.
float ownLine(float d,float r,float e){return (1.-smoothstep(r-.7*e,r+.7*e,abs(d)))*min(1.,2.4*r/e);}
float ownStroke(vec2 q,vec2 a,vec2 b){vec2 e=b-a,r=q-a;return length(r-e*clamp(dot(r,e)/dot(e,e),0.,1.));}
// V4 R, one unit high and 2.5 wide, drawn with straight strokes.
float ownName(vec2 q,float e){
  if(q.x<-.2||q.x>2.8||q.y<-.1||q.y>1.1)return 0.;
  q.x-=.20*q.y;
  float d=min(ownStroke(q,vec2(.02,1.1),vec2(.34,.04)),ownStroke(q,vec2(.34,.04),vec2(.66,1.1)));
  d=min(d,min(ownStroke(q,vec2(1.30,1.1),vec2(.86,.30)),min(ownStroke(q,vec2(.86,.30),vec2(1.48,.30)),ownStroke(q,vec2(1.30,-.1),vec2(1.30,.62)))));
  d=min(d,min(ownStroke(q,vec2(1.92,-.1),vec2(1.92,.92)),min(ownStroke(q,vec2(1.92,.92),vec2(2.32,.92)),ownStroke(q,vec2(2.44,.80),vec2(2.44,.58)))));
  d=min(d,min(ownStroke(q,vec2(2.32,.92),vec2(2.44,.80)),min(ownStroke(q,vec2(2.44,.58),vec2(2.32,.46)),min(ownStroke(q,vec2(2.32,.46),vec2(1.92,.46)),ownStroke(q,vec2(2.20,.46),vec2(2.50,-.1))))));
  d=max(d-.088,abs(q.y-.5)-.5);
  return 1.-smoothstep(-.7*e,.7*e,d);
}
// A dark pointed opening, q from its middle.
float ownSlot(vec2 q,vec2 r,float e){q.x-=q.y;vec2 d=abs(q)-r;return 1.-smoothstep(-.7*e,.7*e,max(max(d.x,d.y),(abs(q.x)+abs(q.y)-.86*r.x-.3*r.y)*.7));}
vec3 livery(vec3 b,vec3 p){
  const vec3 ownWhite=vec3(.93,.935,.94);
  vec3 u=dFdx(p),v=dFdy(p),m=max(abs(u)+abs(v),vec3(1e-5));
  float x=abs(p.x),side=sign(p.x),white=0.,seam=0.;
  if(p.z>.48&&p.y>.832&&p.y<1.045&&x>.10){
    // Two straight runs that meet at a corner, seen from ahead.
    vec2 q=vec2(x,p.y)-vec2(.172,.961);
    float bent=max(dot(q,vec2(.834,.552)),dot(q,vec2(.958,-.287)));
    white=ownLine(bent,mix(.0036,.0066,smoothstep(.84,.97,p.y)),max(m.x,m.y)*.8)*smoothstep(.832,.834,p.y);
  }else if(p.z<-.50&&p.y>.835){
    // Up the front edge of the tail's wall, round a bend, then back along its top.
    float e=max(m.x,max(m.y,m.z)),wall=dot(p.zy-vec2(-.558,.962),vec2(-.827,-.562)),top=(x-.053-.17*(p.z+.605))*.88;
    float mixed=max(.024-abs(wall-top),0.)/.024;
    if(p.y>(x<.09?.98:.912))white=ownLine(min(wall,top)-mixed*mixed*.006,mix(.0085,.0032,smoothstep(.96,1.045,p.y)),e);
    seam=ownSlot(vec2(x-.112,p.y-.858),vec2(.017,.0045),e);
  }else if(p.z<-.066&&p.z>-.26&&p.y>.72&&x>.12){
    // A thin arrow below the seat that points ahead.
    float e=max(m.y,m.z);
    white=max(ownLine(ownStroke(p.zy,vec2(-.071,.765),vec2(-.146,.803)),.0014,e),ownLine(ownStroke(p.zy,vec2(-.071,.765),vec2(-.236,.777)),.0022,e));
    // Below it a dark opening, long and pointed toward the front.
    vec2 q=p.zy-vec2(-.246,.757);
    seam=1.-smoothstep(-.7*e,.7*e,max(max(dot(q-vec2(.071,-.008),vec2(.139,.990)),-q.x),max(dot(q+vec2(0.,.0045),vec2(-.480,-.877)),dot(q-vec2(.032,-.0175),vec2(.237,-.972)))));
  }else if(p.y>.94&&x<.08&&p.z>.10&&p.z<.30){
    // Three sides of a frame on the tank's cover, open toward the cap.
    float d=min(ownStroke(vec2(x,p.z),vec2(0.,.226),vec2(.041,.226)),ownStroke(vec2(x,p.z),vec2(.041,.226),vec2(.026,.120)));
    white=ownLine(d,.0019,max(m.x,m.z));
  }else if(x>.10&&p.z>.10&&p.z<.62){
    float e=max(m.y,m.z);
    // Letters climb toward the back on both sides.
    bool low=p.y<.40;
    float size=low?.052:.017;
    vec2 at=low?vec2(side>0.?.262:.127,side>0.?.2352:.2750):vec2(side>0.?.602:.545,side>0.?.712:.731),q=p.zy-at;
    vec2 way=vec2(-.955,.296)*side,up=vec2(.296,.955);
    white=ownName(vec2(dot(q,way),dot(q,up))/size,e/size);
    // The corner piece of the lower panel ends at a fine gap.
    float d=min(ownStroke(p.zy,vec2(.319,.300),vec2(.320,.450)),ownStroke(p.zy,vec2(.320,.450),vec2(.250,.560)));
    seam=max(.6*ownLine(d,.0009,e),1.-smoothstep(.0042,.0042+e,length(p.zy-vec2(.262,.535))));
  }
  return mix(mix(b,ownWhite,white),b*.10,seam);
}
// uv.x runs from the inner end outward, uv.y from the lower edge to the brow.
vec4 lamp(vec3 b,vec2 uv,vec3 p){
  if(p.z<0.)return vec4(b,.8); // tail lamps
  float u=uv.x,v=uv.y,e=max(fwidth(u),.004);
  // A white line of light under the brow, split near its outer end.
  float line=smoothstep(.785,.80,v)*(1.-ownLine(u-.72,.010,e))*smoothstep(.0,.03,u);
  // Below it dark glass over two small reflectors.
  float cell=0.;
  for(int i=0;i<2;i++){
    vec2 q=(vec2(u,v)-vec2(i==0?.34:.60,.42))*vec2(5.2,2.3);
    float r=length(q);cell+=(1.-smoothstep(.62,.70,r))*(.45+.55*smoothstep(.2,.62,r));
  }
  vec3 c=mix(vec3(.020,.021,.025),vec3(.15,.165,.19),cell*step(v,.78));
  c=mix(c,vec3(1.,1.,.985),line);
  return vec4(c,max(line,.12*cell));
}`;
