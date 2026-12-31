// A wide limb grows into a rolling bark collar. At the joint its visible
// underside inherits the trunk's grain direction, colour and illumination.
// The ring data are transient, local to the tree currently being built.
import {mix,clamp,TAU} from './geo.js';
import {plus,vec,unit} from './mesh.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const wrap=(a,period)=>a-period*Math.round(a/period);
const blend=(a,b,t)=>plus(a,vec(a,b),t);
const angle=(r,d)=>Math.atan2(dot(r.side,d),dot(r.up,d))/TAU;

export function collar(parent,t,dir){
  const i=Math.min(parent.length-2,Math.floor(t*2)),a=parent[i],b=parent[i+1];
  const f=t*2-i,axis=unit(vec(a.p,b.p));
  const radial=plus(dir,axis,-dot(dir,axis));
  if(dot(radial,radial)<.032)return null;
  const up=unit(plus(axis,dir,-dot(axis,dir)));
  const u=angle(a,radial),v=mix(a.v,b.v,f);
  const face=(u+f*wrap(angle(b,radial)-u,1))*a.repeat;
  return {i,parent,up,v,face}
}

// Interpolate the two sides of a bark facet rather than using a circular
// cross section. This keeps the base of a fork attached to fluted trunks.
function sample(mesh,r,d){
  const a=angle(r,d),x=(a-Math.floor(a))*r.n;
  const j=Math.min(Math.floor(x),r.n-1),w=x-j,k=r.start+j;
  const at=(values,stride)=>mix(values[k*stride],values[(k+1)*stride],w);
  const triple=values=>[0,1,2].map(i=>mix(values[k*3+i],values[(k+1)*3+i],w));
  return {
    p:triple(mesh.pos),normal:triple(mesh.ns),tint:triple(mesh.col),
    u:at(mesh.uv,2),v:mix(mesh.uv[2*k+1],mesh.uv[2*k+3],w)
  }
}
export function graft(mesh,fork,dir,width,p,normal,tint,u,v,c){
  const {i,parent,face}=fork;
  // A steep limb may travel up a trunk before emerging from the side.
  let best=Infinity,radial,a,b,f;
  for(let j=Math.max(0,i-1);j<=Math.min(parent.length-2,i+2);j++){
    const g=parent[j],h=parent[j+1],axis=vec(g.p,h.p),q=vec(g.p,p);
    const along=clamp(dot(axis,q)/(dot(axis,axis)||1));
    const d=plus(q,axis,-along),length=dot(d,d);
    if(length<best){radial=d;best=length;a=g;b=h;f=along}
  }
  if(Math.sqrt(best)>mix(a.r,b.r,f)*1.17+width*1.47)return null;
  const x=sample(mesh,a,radial),y=sample(mesh,b,radial);
  const surface=blend(x.p,y.p,f),n=unit(blend(x.normal,y.normal,f));
  let d=dot(vec(surface,p),unit(radial))/width;
  // A basal roll, then the narrow wrinkle on the inner edge of the fork.
  const bulge=.198/(1+7*(d-.19)**2)-.057/(1+20*(d-.856)**2);
  const outward=dot(normal,n);
  p=plus(p,dir,width*bulge*(1.-.347*c));
  d+=bulge*outward;
  const roll=1-clamp((d-.08)/.968);
  const gain=1-.197*clamp(c+.2)/(1+5*d*d)-.103/(1+19*(d-.81)**2);
  const common=roll*clamp(1.04-1.84*c)*clamp(outward+.689);
  const origin=mix(wrap(x.u-face,a.repeat),wrap(y.u-face,b.repeat),f);
  const grain=u+clamp(face+origin-u,-.077,.077)*common;
  const rise=mix(v,mix(x.v,y.v,f),common);
  tint=blend(tint,blend(x.tint,y.tint,f),common).map(v=>v*gain);
  normal=unit(blend(normal,n,common));
  return {p,normal,tint,grain,rise}
}
