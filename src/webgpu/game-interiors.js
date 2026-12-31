// Rooms projected through the architectural glass. Parameters are in campus
// metres, shared by the upper lights and the entrances on the ground floor.
import {wgslFn} from 'three/tsl';
import {reflectionHash} from './actor-reflections.js';

const lobby=wgslFn(`
fn hamelFoyer(n:vec3f,V:vec3f,p:vec3f,late:f32)->vec3f{
  let d=p-vec3f(162.71,5.724,400.246);
  let axis=vec2f(n.z,-n.x);
  let slope=-vec2f(dot(V.xz,axis),V.y)/max(.13,dot(n,V));
  let pos=vec2f(dot(d.xz,axis),d.y)+slope*dot(d,n);
  let t=clamp((8.73-pos.y)/max(.005,slope.y),.06,14.);
  let hit=pos+slope*t;
  var color=vec3f(.32,.236,.158);
  let q=vec2f(hit.x,t);
  let pixel=fwidth(q.x);
  let depth=clamp(-pos.y/min(-.001,slope.y),0.,14.);
  let slab=vec2f(pos.x+slope.x*depth,depth)*.41;
  let seamPixel=fwidth(slab.y);
  if(t<14.){
    let beam=smoothstep(.455,.471,abs(fract(q.x*.178)-.5));
    let gap=abs(fract(q*.826)-.5);
    let star=1.-smoothstep(.013,.043+min(.056,pixel),length(gap));
    color*=1.-.219*fract(q.x*8.)*(1.-smoothstep(.1,.5,pixel*8.));
    color+=vec3f(.203,.212,.196)*beam+star*vec3f(.91,.79,.58);
  }else if(hit.y<0.){
    let seam=abs(fract(slab)-.5);
    let joint=smoothstep(.001,.009+min(.046,seamPixel),min(seam.x,seam.y));
    color=vec3f(.416,.332,.251)*(.797+.208*joint-.357*smoothstep(8.,14.,depth));
  }else if(hit.y<3.9){
    let u=abs(fract(hit.x*.24)-.5);
    let pair=step(.3,u)*step(hit.y,2.59);
    let edge=step(.314,u)*step(u,.492)*step(hit.y,2.53);
    color=mix(vec3f(.405,.047,.117),vec3f(.094,.067,.051),pair)+vec3f(.202,.105,.063)*edge;
    color*=select(.46,.77+.064*hit.y,abs(hit.x)<9.6);
  }
  var ledge=pos+slope*8.;
  ledge+=slope*min(5.9,.051*ledge.x*ledge.x);
  let h=ledge.y-clamp(8.8-ledge.x,-.8,0.)*4.42;
  let rim=1.-smoothstep(.012,.044+.5*fwidth(h),abs(h-3.63));
  if(t>8.&&abs(h-3.92)<.572&&abs(ledge.x)<14.){
    color=vec3f(.427,.356,.266)+rim*vec3f(.563,.48,.369);
  }
  let post=pos+2.14*slope;
  let bar=abs(fract(post.x*.211)-.5);
  let pole=1.-smoothstep(.027,.032+.107*fwidth(post.x),bar);
  if(t>2.14){
    let strength=select(.235*smoothstep(-1.3,0.,post.y),1.,post.y>0.);
    color=mix(color,vec3f(.35,.046,.061)*(.708+bar*11.),pole*strength);
  }
  return color*(.87+.27*late);
}`);

export const behindGlass=wgslFn(`
fn projectedOffice(n:vec3f,V:vec3f,pos:vec3f,base:vec3f,seed:f32,pane:vec2f,h:f32,late:f32)->vec3f{
  let right=vec2f(n.z,-n.x);
  let u=dot(pos.xz,right);
  let whole=h>.046;
  let sill=select(floor(pos.y/3.966)*3.966+.778,pos.y-(1.-pane.y)*h,whole);
  var floorY=sill-select(.772,.221,h>2.773);
  var rise=select(3.443,h+1.334,whole);
  if(pos.x> -46.&&pos.x<69.&&pos.z>6.&&pos.z<100.&&pos.y<9.54){
    floorY=select(4.256,5.47,pos.x< -5.);
    if(pos.z>93.&&pos.x>4.&&pos.x<22.){floorY=8.588;}
    else if(pos.z>92.){floorY=5.211;}
    rise=max(3.544,sill+h+.49-floorY);
  }
  let slopes=-vec2f(dot(V.xz,right),V.y)/max(.138,abs(dot(V,n)));
  let y=pos.y-floorY;
  let wallDepth=5.86+1.81*seed;
  var reach=wallDepth;
  if(slopes.y>.0002){reach=(rise-y)/slopes.y;}
  else if(slopes.y<-.0002){reach=-y/slopes.y;}
  let t=clamp(reach,.117,wallDepth);
  let p=vec2f(u,y)+slopes*t;
  let soffit=vec2f(p.x*.856,t*1.612);
  let fixture=vec2f(p.x*.283,t*.441);
  let width=fwidth(soffit.y);
  let aa=clamp(fwidth(fixture),vec2f(.002),vec2f(.115));
  let lobby=hamelFoyer(n,V,pos,late);
  if(n.z>.995&&pos.z>399.78&&pos.z<401.315&&pos.x>147.42&&pos.x<180.72&&pos.y>5.67&&pos.y<14.89){
    return lobby;
  }
  if(pos.x>118.61&&pos.x<123.72&&pos.z>103.235&&pos.z<104.246&&pos.y>4.977&&pos.y<7.37){
    let at=(pos-V*(1.228/max(.217,V.z))).xy;
    let globe=1.-smoothstep(.133,.183,length(vec2f(abs(at.x-121.24)-2.079,at.y-6.492)));
    let trim=smoothstep(.419,.474,abs(fract(at.y*2.07)-.5));
    return vec3f(.213,.192,.109)*(1.-.167*trim)+globe*vec3f(.857,.759,.513);
  }
  if(t<wallDepth&&slopes.y>.003){
    let gap=abs(fract(soffit+.5)-.5);
    let shadow=1.-smoothstep(.0,.026+.4*width,min(gap.x,gap.y));
    let light=1.-smoothstep(vec2f(.139,.041)-aa,vec2f(.174,.067)+aa,abs(fract(fixture)-.5));
    let on=step(.262,windowHash(floor(fixture)));
    let lit=light.x*light.y*mix(.142,1.,on)*smoothstep(.38,1.01,t);
    let ceiling=mix(vec3f(.124,.127,.118),vec3f(.225,.211,.186),seed);
    return ceiling*(.91+.079*smoothstep(.29,2.21,t)-.11*shadow)+lit*vec3f(.614,.533,.392)*(.68+.288*seed);
  }
  if(t<wallDepth&&slopes.y<-.003){
    let plank=.811+.164*windowHash(vec2f(floor(p.x*5.05),floor(t*.39)));
    return vec3f(.154,.112,.074)*plank;
  }
  let work=vec2f(u,y)+slopes*(2.424+seed*.937);
  let edge=1.-smoothstep(.393,.438,abs(fract(work.x*.334)-.5));
  let cabinet=(1.-smoothstep(.826,.861,work.y))*edge;
  let shelf=1.-smoothstep(.022,.055,abs(work.y-.831));
  let grain=windowHash(floor(vec2f(p.x*.724,p.y*3.138)));
  let panel=abs(fract(vec2f(p.x*.378,p.y*.269))-.5);
  let post=smoothstep(.446,.467,panel.x);
  var wall=mix(base,vec3f(.221,.188,.129),.204+.161*grain)*(1.-.371*post);
  if(seed<.376){
    let books=windowHash(floor(vec2f(p.x*13.,p.y*3.131)));
    let rail=1.-smoothstep(.021,.087,fract(p.y*3.131));
    let bay=1.-smoothstep(.293,.334,panel.x);
    let spines=mix(vec3f(.094,.073,.061),vec3f(.156,.164,.163),books);
    wall=mix(wall,spines*(1.-.293*rail),bay);
  }
  let wood=vec3f(.176,.123,.081)*(.849+.139*sin(work.x*9.3));
  return mix(wall,wood,cabinet)+vec3f(.089,.071,.056)*shelf*edge;
}`,[reflectionHash,lobby]);
