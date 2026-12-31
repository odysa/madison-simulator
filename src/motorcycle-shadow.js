// The shadow of a motorcycle that waits with its rider, in one draw. Like the
// shadow of a car it sweeps a few boxes from a lower to an upper place. They are
// in the numbers of the motorcycle.
//   const shadow=new MotorcycleShadow(scene,light,bike);
//   shadow.place(world,{x,z,dx,dz,grade,resting,lean}); // again when something moved, lean in radians to the right
// resting is 1 while the rider has a foot down. That leg is the box which starts on the road
// beside the machine. Without a rider, or with both feet up, nothing touches the road there.
//   shadow.dispose();
import * as T from 'three';
import {common,material} from './light.js';

const columns=6,rows=10;
const leg=b=>b[0]>.2&&b[1]<.1;
const list=v=>v.map(x=>x.toFixed(3)).join();
const shared=`
varying vec2 local;
varying float daylight;`;
const vertex=common+shared+`
void main(){
  local=uv;daylight=visibility(position,vec3(0.,1.,0.));
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
const swept=b=>`body=min(body,swept(vec3(${list(b.slice(0,3))}),vec3(${list(b.slice(3,6))}),vec2(${list(b.slice(6))})));`;
const fragment=({shadow,wheels:{front,rear},size,pose:{rest}})=>shared+`
uniform float resting;
uniform vec2 ray; // how far a shadow falls per metre of height
float swept(vec3 a,vec3 b,vec2 ext){
  vec2 low=a.xz+a.y*ray,line=(b.xz+b.y*ray-low)*.5,q=local-low-line;
  vec2 across=normalize(vec2(line.y,-line.x)+.00001);
  float r=min(.1,min(ext.x,ext.y));
  vec3 d=vec3(abs(q)-abs(line)-ext,abs(dot(q,across))-dot(abs(across),ext-r)-r)+r;
  return length(max(d,0.))-r+min(max(max(d.x,d.y),d.z),0.);
}
// Radius, place along the bike and half the width. An upright disc becomes an ellipse.
float disc(vec3 w){
  vec2 e=w.x*ray+vec2(ray.x<0.?-w.z:w.z,0.),p=local-vec2(0.,w.y)-w.x*ray;
  vec2 q=vec2((p.y-p.x*e.y/e.x)/w.x,p.x/e.x);
  float f=max(.01,length(q));
  return (f-1.)*f/length(vec2(q.y/e.x-q.x*e.y/(e.x*w.x),q.x/w.x));
}
float touch(vec2 at,vec2 size){return 1.-smoothstep(.45,1.12,length((local-at)/size));}
void main(){
  vec3 front=vec3(${list([front.y,front.z,front.w])}),rear=vec3(${list([rear.y,rear.z,rear.w])});
  float body=min(disc(front),disc(rear));
  ${shadow.filter(b=>!leg(b)).map(swept).join('\n  ')}
  if(resting>.5){${shadow.filter(leg).map(swept).join('')}}
  float direct=.504*(.06+.94*daylight)*(1.-smoothstep(-.057,.069,body));
  float ambient=.30*(1.-smoothstep(.05,.42,length(vec2(local.x,max(0.,abs(local.y)-${(size.wheelbase/2-.15).toFixed(3)})))));
  float contact=.72*max(touch(vec2(0.,front.y),vec2(front.z+.03,.17)),max(touch(vec2(0.,rear.y),vec2(rear.z+.03,.18)),.7*resting*touch(vec2(${list([rest[0]+.02,rest[2]+.07])}),vec2(.10,.19))));
  gl_FragColor=vec4(.032,.031,.04,1.-(1.-direct)*(1.-ambient)*(1.-contact));
}`;

export class MotorcycleShadow{
  constructor(scene,light,bike){
    const {shadow,size,nose,tail}=bike;
    this.wide=Math.max(.6,size.body/2+.14);this.long=Math.max(1.2,nose+.12,tail+.12);
    this.tall=Math.max(1.75,...shadow.map(b=>b[4]+.05));
    const g=new T.BufferGeometry(),n=(columns+1)*(rows+1),index=[];
    this.position=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage);
    this.local=new T.BufferAttribute(new Float32Array(2*n),2).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',this.position);g.setAttribute('uv',this.local);
    for(let i=1;i<=rows;i++)for(let j=1;j<=columns;j++){const a=i*(columns+1)+j;index.push(a-columns-2,a-columns-1,a,a-columns-2,a,a-1)}
    g.setIndex(index);
    this.sun=light.sun;this.ray=new T.Vector2();
    const mesh=this.mesh=new T.Mesh(g,material({...light.u,ray:{value:this.ray},resting:this.resting={value:0}},vertex,fragment(bike),{transparent:true,
      forceSinglePass:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1.17,polygonOffsetUnits:-3}));
    // The WebGPU receiver reads the same measured boxes as the GLSL pass.
    mesh.material.userData.motorcycleShadow={shadow,wheels:bike.wheels,size,rest:bike.pose.rest};
    mesh.name='Motorcycle shadow';mesh.renderOrder=9;mesh.frustumCulled=false;scene.add(mesh)
  }
  place(world,{x,z,dx,dz,grade,resting=0,lean=0}){
    this.resting.value=resting;
    const {sun,ray,position,local,wide,long,tall}=this,ahead=-sun.x*dx-sun.z*dz;
    // Uphill the light meets the road sooner.
    ray.set(sun.z*dx-sun.x*dz,ahead).divideScalar(Math.max(.17,sun.y+grade*ahead)).multiplyScalar(Math.cos(lean));
    // What leans over stands further aside the higher it is.
    ray.x-=Math.sin(lean);
    const u=ray.x*tall,v=ray.y*tall,left=-wide+Math.min(0,u),back=-long+Math.min(0,v);
    for(let i=0,k=0;i<=rows;i++)for(let j=0;j<=columns;j++,k++){
      const a=left+(2*wide+Math.abs(u))*j/columns,b=back+(2*long+Math.abs(v))*i/rows,X=x+a*dz+b*dx,Z=z-a*dx+b*dz;
      position.setXYZ(k,X,world.floor(X,Z)+.021,Z);local.setXY(k,a,b)
    }
    position.needsUpdate=local.needsUpdate=true
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
