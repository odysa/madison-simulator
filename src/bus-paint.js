// Paint, signs, doors and the bend of the buses. The finish of the other
// traffic does the light and the glass; only what a coach needs is changed.
import * as T from 'three';
import {trafficFinish,trafficMotion} from './life-traffic-surface.js';
import {RoadShadows,roadShadowMaterial} from './life-traffic-shadow.js';
import {coaches,LEAF} from './bus-coach.js';
import {signPixels} from './bus-signs.js';

const num=n=>n.toFixed(4),{long}=coaches;
const extra=`
uniform vec4 coach; // strip of the sign, bus number, left doors, bends or not
uniform vec4 bend;  // joint: yaw, pitch, front wheels: angle, joint: twist
`;
const vertex=trafficMotion+extra+`
attribute float axis,tile;
attribute vec3 tint;
void turn(inout vec2 p,inout vec2 n,vec2 at,float a){
  float s=sin(a),c=cos(a);mat2 m=mat2(c,s,-s,c);
  p=at+m*(p-at);n=m*n;
}
void main(){
  vec3 p=position,n=normal;
  float door=abs(axis),side=sign(axis);
  if(door>150.){
    // Sliding leaves: a little outward first, then along the side.
    float left=step(250.,door),open=mix(ride.w,coach.z,left);
    p.x+=(left*2.-1.)*.062*smoothstep(0.,.18,open);
    p.z+=side*.64*smoothstep(.12,1.,open);
  }else if(door>50.){
    // Paired inward folding leaves.
    float center=door-100.,u=clamp(side*(p.z-center),0.,${num(LEAF)});
    float a=ride.w*1.423,s=sin(a),c=cos(a);
    p.x+=s*min(u,${num(LEAF)}-u);
    p.z=center+side*(${num(LEAF)}-(${num(LEAF)}-u)*c);
    float h=s*side*sign(${num(LEAF/2)}-u);
    n.xz=mat2(c,-h,h,c)*n.xz;
  }else if(axis!=0.){
    turn(p.yz,n.yz,vec2(shape.x,axis),ride.x);
    // Only the front axle lies ahead of the middle of the front body.
    if(axis>1.)turn(p.zx,n.zx,vec2(axis,sign(p.x)*1.06),bend.z);
  }
  if(coach.w>.5){
    // Everything behind the joint turns with the rear body, the pleats part
    // of the way. A door or wheel is never bent in itself.
    float part=clamp((${num(long.nose-long.fold[0])}-position.z)/${num(long.fold[1]-long.fold[0])},0.,1.);
    if(axis!=0.)part=step(1.,part);
    vec2 joint=vec2(${num(long.nose-long.joint)},0.);
    turn(p.xy,n.xy,vec2(0.),part*bend.w);
    turn(p.zy,n.zy,joint,part*bend.y);
    turn(p.zx,n.zx,joint,part*bend.x);
  }
  vec4 v=modelMatrix*vec4(p,1.);
  vP=v.xyz;normalWS=mat3(modelMatrix)*n;
  base=tint;st=uv;code=-tile;
  gl_Position=projectionMatrix*viewMatrix*v;
}`;
const helpers=extra+signPixels+`
float over(float edge){float w=max(.0025,.7*fwidth(edge));return smoothstep(-w,w,edge);}
// p: metres behind the front bumper, metres above the road.
vec3 livery(vec2 p){
  if(coach.w>.5){
    float mid=over(p.x-3.94-(3.3-p.y)*.68)*(1.-over(p.x-11.47-(3.3-p.y)*.46));
    return mix(vec3(.066,.176,.361),vec3(.925,.926,.916),mid);
  }
  float k=p.x-(p.y-.3)*.42,high=over(p.y-2.42);
  vec3 blue=vec3(.108,.272,.56),white=vec3(.919,.914,.891);
  float band=(1.-high)*over(1.262-p.y);
  vec3 stripes=mix(blue,vec3(.713,.075,.1),over(k-8.25));
  stripes=mix(stripes,vec3(.85,.47,.061),over(k-8.6));
  float inside=over(k-7.9)*(1.-over(k-8.95));
  vec3 lower=mix(white,stripes,inside*band);
  return mix(lower,mix(stripes,white,over(k-8.95)),high);
}
void main(){`;
// Every edit must find its place. A silent miss would show the old bus.
export function edit(source,pairs){
  for(const [from,to] of pairs){
    if(!source.includes(from))throw Error('The traffic shader has changed near "'+from.slice(0,40)+'"');
    source=source.replace(from,()=>to)
  }
  return source
}
export function coachFinish(uniforms){
  const pair=trafficFinish(uniforms);
  for(const m of pair){
    m.vertexShader=vertex;
    m.fragmentShader=edit(m.fragmentShader,[
      ['void main(){',helpers],
      ['id==9.||id==10.||id==12.','id==9.||id==10.||id==12.||id==20.'],
      ['if(id==12.){','if(id==20.)b=livery(uv)+.05*pow(glint,13.)*sh;\n    else if(id==12.){'],
      ['}else if(id==11.||id==18.){\n    b*=texture2D(signs,uv).rgb;',`}else if(id==22.){
    if(lettering(uv,0.,coach.y,2.).r<.5)discard;
    spec=.2;
  }else if(id==11.||id==23.){
    b=lettering(uv,coach.x,0.,id==11.?0.:1.);`],
      ['if(id==11.){emission=.958;','if(id>10.){emission=.958;'],
      // Dark cabin against the bright street behind the far windows, but not
      // for somebody in it.
      ['opacity=max(.759,opacity);','opacity=.31;'],
      ['b*=.76;spec=.029;','b*=b.r>.7&&b.b<.3?.83:shape.w>1.5?1.4:.43;spec=.029;'],
      // The cabin is lit after dark. A far bus has no cabin, only its windows.
      ['  gl_FragColor=',`  if(id==14.)nightGlow=base*vec3(.5,.48,.42);
  else if(shape.y<.5&&(id==13.||id==19.))nightGlow=vec3(.38,.36,.3);
  gl_FragColor=`]
    ])
  }
  return pair
}

// The same colours for one point of the side, without the narrow stripes.
function plain(d,y,long){
  const inside=long?d>3.94+(3.3-y)*.68&&d<11.47+(3.3-y)*.46:
    y<2.42||d>8.25+(y-.3)*.42;
  return inside?[.92,.92,.9]:long?[.066,.176,.361]:[.108,.272,.56]
}
/** One body of a far shape with its paint in the faces, for the rays, which
 *  know no shader: {position, color, ids}. rear: the one behind the joint. */
export function plainBody(g,kind,rear){
  const {position,tint,tile,uv}=g.attributes,color=tint.array.slice(),ids=[];
  const id=g.index.array,long=kind==='long',joint=coaches.long.nose-coaches.long.joint;
  for(let i=0;i<id.length;i+=3){
    const v=[id[i],id[i+1],id[i+2]],mean=f=>(f(v[0])+f(v[1])+f(v[2]))/3;
    if(long&&mean(k=>position.getZ(k))<joint!==rear)continue;
    ids.push(...v);
    const what=Math.round(-tile.getX(v[0]));
    // paint, then windows, then the dark signs
    const c=what===20?plain(mean(k=>uv.getX(k)),mean(k=>uv.getY(k)),long):
      what===13||what===19?[.154,.207,.246]:what===11||what>21?[.04,.04,.04]:null;
    if(c)color.set(c,v[0]*3)
  }
  return {position:position.array,color,ids}
}

const coachShadowBoth='varying vec2 other;flat varying vec3 twin;\n';
function patchCoachShadow(m){
  m.vertexShader=edit(m.vertexShader,[
    ['attribute vec4 footprint;',coachShadowBoth+'attribute vec4 footprint;attribute vec2 mate;attribute vec3 hull;'],
    ['info=footprint;','info=footprint;other=mate;twin=hull;']
  ]);
  m.fragmentShader=edit(m.fragmentShader,[
    ['// The convex hull',coachShadowBoth+'// The convex hull'],
    ['vec2(1.256,5.976)','vec2(1.27,mod(info.z,10.))'],
    ['vec2(1.054,3.12)','vec2(1.054,floor(info.z*.1)*.1)'],
    ['3.076','3.21'],
    ['vec2 p=abs(local);',`if(twin.z>0.&&
    swept(other,.211*twin.xy,3.21*twin.xy,vec2(1.27,twin.z),.161)<body)discard;
  vec2 p=abs(local);`]
  ]);
  return m
}
export function coachShadowMaterial(light){
  return patchCoachShadow(roadShadowMaterial(light))
}

// The shadow of the cars knows one coach length. Here each body has its own
// half length and axle place, packed into the unused height channel. Each of
// the two bodies of a long bus also knows the other: where both shade the
// road only one of them draws, so the joint is no darker than the rest.
export class CoachShadows extends RoadShadows{
  constructor(group,light){
    super(group,light);
    this.mesh.name='Bus shadows';this.holes=[];
    const m=this.mesh.material,size=this.position.count;
    const extra=(name,n)=>{
      const a=new T.BufferAttribute(new Float32Array(size*n),n).setUsage(T.DynamicDrawUsage);
      this.geometry.setAttribute(name,a);return a
    };
    this.mate=extra('mate',2);this.hull=extra('hull',3);
    patchCoachShadow(m)
  }
  /** boxes: the bodies of one bus, planes: how they stand, from stand(). The
   *  shadow lies on the ground of the map, but on a bridge or a creek
   *  crossing on the road that carries the wheels, and nowhere beside it. */
  bus(world,upper,boxes,planes,fade){
    const first=this.count;
    for(const [i,o] of boxes.entries())
      this.body(world,upper,o,planes[i],boxes.length<2?3.8:i?1.3:2.9,fade);
    const {position,footprint,mate,hull}=this,n=position.count/36;
    for(let i=first;i<this.count;i++){
      const other=this.count-first>1?first+first+1-i:-1,o=boxes[other-first];
      for(let k=i*n;k<(i+1)*n;k++){
        if(!o){hull.setXYZ(k,0,0,0);continue}
        const u=position.getX(k)-o.x,v=position.getZ(k)-o.z;
        mate.setXY(k,u*o.dz-v*o.dx,u*o.dx+v*o.dz);
        hull.setXYZ(k,footprint.getX(other*n),footprint.getY(other*n),o.half)
      }
    }
  }
  body(world,upper,o,p,axle,fade){
    const first=this.count,{x,z,dx,dz,half,width}=o,{holes}=this;
    const level=Math.abs(world.altitude(x,z)-p.y)<.25;let n=0;
    const altitude=level?(X,Z)=>world.altitude(X,Z):(X,Z)=>{
      const u=X-x,v=Z-z,y=p.y+p.pitch*(u*dx+v*dz)+p.roll*(u*dz-v*dx);
      const a=upper(X,Z)??1e9,b=world.floor(X,Z);
      const best=Math.abs(a-y)<Math.abs(b-y)?a:b,gone=Math.abs(best-y)>.6;
      holes[n++]=gone;return gone?y:best
    };
    this.place({altitude},{x,z,dx,dz,half,width,bus:true,pitch:p.pitch,roll:p.roll},fade);
    if(this.count===first)return;
    const f=this.footprint,all=f.count/36,value=10*Math.round(axle*10)+half;
    for(let i=0;i<all;i++){
      f.setZ(first*all+i,value);
      if(!level&&holes[i])f.setW(first*all+i,0)
    }
  }
  flush(){
    const n=this.count*this.position.count/36;
    for(const a of [this.mate,this.hull]){
      a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=n>0
    }
    super.flush()
  }
}
