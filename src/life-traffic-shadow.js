import * as T from 'three';
import {common,material} from './light.js';
import {roadUnder} from './park-bridge.js';

const columns=6,rows=10,maxVehicles=36;
const shared=`
varying vec2 local;
varying float daylight;
flat varying vec4 info;`;
const vertex=common+shared+`
attribute vec4 footprint;
void main(){
  local=uv;info=footprint;
  daylight=visibility(position,vec3(0.,1.,0.));
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const fragment=shared+`
// The convex hull of the lower and upper profiles of a projected body.
float swept(vec2 p,vec2 a,vec2 b,vec2 ext,float r){
  vec2 mid=(a+b)*.5,line=(b-a)*.5;
  vec2 q=p-mid,perp=normalize(vec2(line.y,-line.x));
  vec2 d=abs(q)-abs(line)-ext;
  float edge=abs(dot(q,perp))-dot(abs(perp),ext-r)-r;
  return max(max(d.x,d.y),edge);
}
void main(){
  bool coach=info.z>2.;
  vec2 ray=info.xy;
  vec2 size=coach?vec2(1.256,5.976):vec2(.902,2.157);
  float body=swept(local,.211*ray,(coach?3.076:.853)*ray,size,.161);
  if(!coach){
    vec2 cabin=local+vec2(.0,.371);
    body=min(body,swept(cabin,.792*ray,info.z*ray,vec2(.738,1.18),.194));
  }
  vec2 p=abs(local);
  vec2 axle=coach?vec2(1.054,3.12):vec2(.806,1.35);
  vec2 dp=p-axle;
  float rubber=length(dp/(coach?vec2(.261,.334):vec2(.184,.227)));
  float tires=1.-smoothstep(.452,1.124,rubber);
  float core=length(max(p-size+vec2(.307,.441),vec2(0.)));
  float ambient=.594*(1.-smoothstep(.115,.672,core));
  float direct=.504*(.06+.94*daylight)*(1.-smoothstep(-.057,.069,body));
  float alpha=1.-(1.-ambient)*(1.-direct)*(1.-.754*tires);
  gl_FragColor=vec4(.032,.031,.04,alpha*info.w);
}`;

export function roadShadowMaterial(light){
  return material(light.u,vertex,fragment,{transparent:true,forceSinglePass:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1.17,polygonOffsetUnits:-3})
}

// All visible vehicles share this draped mesh. Animation therefore costs
// one translucent draw without invalidating either static shadow cascade.
export class RoadShadows{
  constructor(group,light){
    const vertices=maxVehicles*(columns+1)*(rows+1);
    const g=this.geometry=new T.BufferGeometry(),indices=[];
    const attribute=(name,size)=>{
      const a=new T.BufferAttribute(new Float32Array(vertices*size),size).setUsage(T.DynamicDrawUsage);
      g.setAttribute(name,a);return a
    };
    this.position=attribute('position',3);this.uv=attribute('uv',2);
    this.footprint=attribute('footprint',4);
    for(let k=0;k<maxVehicles;k++)for(let i=1;i<=rows;i++)for(let j=1;j<=columns;j++){
      const a=(k*(rows+1)+i)*(columns+1)+j;
      indices.push(a-columns-2,a-columns-1,a,a-columns-2,a,a-1)
    }
    g.setIndex(indices);
    const mat=roadShadowMaterial(light);
    const mesh=this.mesh=new T.Mesh(g,mat);
    mesh.renderOrder=9;mesh.name='Moving vehicle shadows';mesh.frustumCulled=false;
    this.mesh.visible=false;this.count=0;this.sun=light.sun;
    group.add(mesh)
  }
  get late(){return 1-T.MathUtils.smoothstep(this.sun.y,.275637,.601815)}
  place(w,v,fade){
    if(this.count>=maxVehicles)return;
    const {sun}=this,{x,z,dx,dz,bus}=v;
    const height=bus?3.09:v.seed%3===0?1.594:1.449;
    // A low ray can reach the roadway ten meters beyond the coach.
    // Solve it against the same sloped plane that supports the tires.
    const lateral=-sun.x*dz+sun.z*dx,forward=-sun.x*dx-sun.z*dz;
    const rise=(v.pitch||0)*forward+(v.roll||0)*lateral;
    const incidence=Math.max(.17,sun.y+this.late*rise);
    const u=lateral/incidence,h=forward/incidence;
    const a=v.width+.63,b=v.half+.62;
    const left=-a+Math.min(0,u*height),back=-b+Math.min(0,h*height);
    const width=a*2+Math.abs(u)*height,length=b*2+Math.abs(h)*height;
    let index=this.count++*(rows+1)*(columns+1);
    for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
      const A=left+width*j/columns,B=back+length*i/rows;
      const X=x+A*dz+B*dx,Z=z-A*dx+B*dz;
      this.position.setXYZ(index,X,roadUnder(w,v,X,Z)+.023,Z);
      this.uv.setXY(index,A,B);
      this.footprint.setXYZW(index++,u,h,height,fade)
    }
  }
  flush(){
    this.mesh.visible=this.count>0;
    if(this.count){
      const vertices=this.count*(rows+1)*(columns+1);
      for(const data of [this.position,this.uv,this.footprint]){
        data.clearUpdateRanges();data.addUpdateRange(0,vertices*data.itemSize);data.needsUpdate=true
      }
    }
    this.geometry.setDrawRange(0,this.count*rows*columns*6);this.count=0
  }
}
