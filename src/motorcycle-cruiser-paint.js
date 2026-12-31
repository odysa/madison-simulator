// Paint and lamps of the chrome cruiser, drawn for this game: thin red lines
// on dark red metallic, one slim silver spear on each side of the tank, and
// lamps that shine as rings. p is the place on the machine.

// The lines as points in z and y, seen from the side. Where one runs straight up,
// it crosses over the middle to the other side.
const trace=(...line)=>line.slice(1).map((p,i)=>`d=min(d,ownLine(q,vec2(${line[i]}),vec2(${p})));`).join('');
export const paint=`
float ownLine(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float ownStripe(vec2 q,float x){
  float d=9.;
  if(q.x>.5){${trace([1.05,.596],[.738,.596],[.717,.606],[.702,.626],[.698,.70])}}
  else if(q.x<-.5){${trace([-.55,.679],[-.900,.679],[-.926,.689],[-.942,.712],[-.946,.78])}}
  else if(q.y>.77&&x>.012){${trace([.36,.801],[.291,.801],[.274,.814],[.257,.843],[.236,.859],[.205,.8635],[.120,.8450],[.060,.8250],
    // A round corner on top of the tank, close to the seat.
    [.012,.8076],[-.001,.7992],[-.0127,.7941],[-.0220,.7928],[-.0279,.7943],[-.0300,.7978],[-.0305,.83])}}
  return d;
}
vec3 livery(vec3 b,vec3 p){
  float x=abs(p.x),d=ownStripe(p.zy,x);
  float e=max(fwidth(d),.0003);
  // A line thinner than a pixel becomes paler, not wider.
  b=mix(b,vec3(.62,.15,.12),(1.-smoothstep(.0010,.0010+e,d))*min(1.,.0028/e)*.8);
  // A spear with its point to the rear. Everything is worked out before the
  // branch, for even edges.
  vec2 q=p.zy-vec2(.268,.7945),way=vec2(-.9966,-.0825);
  float s=dot(q,way)/.246,v=dot(q,vec2(way.y,-way.x)),t=clamp(s,.0,1.);
  float spear=within(abs(v)-.0092*min(sqrt(t/.20),(1.-t)/.80),-1.,0.)*within(s,.004,1.),upper=within(v,-1.,0.);
  // Two facets that meet in a ridge.
  if(x>.12&&p.y<.84)b=mix(b,mix(vec3(.50,.505,.51),vec3(.86,.865,.87),upper),spear);
  return b;
}
// The colour, and how much it shines by itself.
vec4 lamp(vec3 b,vec2 uv,vec3 p){
  vec2 q=uv*2.-1.;float r=length(q);
  if(p.z<0.){
    // Clear glass, a narrow ring of red light under it.
    float ring=within(r,.62,.78),cells=.5+.5*cos(r*30.);
    vec3 c=mix(vec3(.70,.66,.66),vec3(.80,.77,.77),cells);
    c=mix(c,vec3(.92,.13,.09),ring);
    return vec4(mix(c,vec3(.03),within(r,.95,9.)),.30+.50*ring);
  }
  if(abs(p.x)>.2){
    float ring=within(r,.72,.90),spokes=.5+.5*sin(atan(q.y,q.x)*12.);
    vec3 c=mix(vec3(.42,.43,.45),vec3(.80,.81,.83),spokes*smoothstep(.15,.6,r));
    c=mix(c,vec3(1.,.93,.80),ring);
    return vec4(mix(c,vec3(.05),within(r,.92,9.)),.20+.6*ring);
  }
  // The big lamp: a ring of light with a tab on each side, black inside it and
  // an upright oval lens with a bright bar.
  vec2 a=abs(q);
  float ring=within(r,.765,.840),tab=within(a.x,.58,.79)*within(a.y,-1.,.085-.10*(.79-a.x));
  float shine=max(ring,tab),oval=length(q/vec2(.475,.615)),inside=within(oval,-1.,1.);
  vec3 c=mix(vec3(.030,.031,.034),vec3(.12,.122,.125),within(r,.86,.965)+within(oval,1.,1.09));
  float cut=.5+.5*sin(q.x*30.)*sin(q.y*24.+1.);
  vec3 glass=mix(vec3(.50,.51,.52),vec3(.98,.98,.98),smoothstep(1.15,.10,length((q-vec2(0.,.24))/vec2(.44,.36))));
  glass=mix(glass,vec3(.86,.87,.88),smoothstep(1.,.2,length((q+vec2(0.,.27))/vec2(.38,.26)))*.8);
  glass*=.93+.09*cut;
  // A chrome bar with a round hub across the middle.
  float bar=max(within(a.y,-1.,.040+.05*a.x),within(r,-1.,.115));
  glass=mix(glass,mix(vec3(.30,.305,.31),vec3(.95,.955,.96),smoothstep(-.08,.07,q.y)),bar);
  c=mix(c,glass,inside);
  c=mix(c,vec3(1.,1.,.98),shine);
  c=mix(c,vec3(.05),within(r,.965,9.));
  return vec4(c,max(.85*shine,.42*inside*(1.-bar)));
}`;
