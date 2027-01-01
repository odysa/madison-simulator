// What helps you time and place a shot: the timing ring at the contact point,
// the landing spot, your aim and the flash at contact. The rings carry a dark
// edge because they cross pale maple and white walls.
import * as T from 'three';

const outline=`
  float k=edge*.62*(1.-a),A=a+k;
  c=(c*a+vec3(.07,.045,.03)*k)/max(A,.001);
  gl_FragColor=vec4(c,A*alpha);`;
// The outer circle closes on the inner one. The gold arc is the backswing.
const ring=`
uniform float outer,charge,glow,alpha;
varying vec2 q;
void main(){
  float r=length(q),w=fwidth(r)*1.1;
  vec3 c=vec3(1.,.97,.9);
  float inner=abs(r-.36),rim=abs(r-outer);
  float a=max(.75*(1.-smoothstep(.022,.022+w,inner)),.95*(1.-smoothstep(.016,.016+w,rim)));
  float turn=fract(atan(q.x,q.y)/6.28318+1.);
  float arc=(1.-smoothstep(.04,.04+w,inner))*step(turn,charge)*step(.001,charge);
  c=mix(c,vec3(1.,.74,.28),max(arc,glow));
  a=max(max(a,arc),glow*.28*(1.-smoothstep(0.,.36,r)));
  float edge=max(1.-smoothstep(.055,.055+w*1.5,inner),1.-smoothstep(.042,.042+w*1.5,rim));
  ${outline}
}`;
const spot=`
uniform float alpha;
uniform vec3 color;
varying vec2 q;
void main(){
  float r=length(q),w=fwidth(r),rim=abs(r-.8);
  vec3 c=color;
  float a=min(1.,1.-smoothstep(.055,.055+w,rim)+.16*(1.-smoothstep(.75,.8,r)));
  float edge=1.-smoothstep(.12,.12+w*1.5,rim);
  ${outline}
}`;
const aim=`
uniform float alpha,time;
uniform vec3 color;
varying vec2 q;
void main(){
  float r=length(q),w=fwidth(r),rim=abs(r-.82);
  float dash=fract(atan(q.y,q.x)/6.28318*4.+time*.25);
  vec3 c=color;
  float a=min(1.,(1.-smoothstep(.06,.06+w,rim))*step(.28,dash)+1.-smoothstep(.12,.12+w,r));
  float edge=max((1.-smoothstep(.12,.12+w*1.5,rim))*step(.24,dash),1.-smoothstep(.19,.19+w*1.5,r));
  ${outline}
}`;
const flash=`
uniform float t,heat;
varying vec2 q;
void main(){
  float r=length(q),a=atan(q.y,q.x),k=1.-t;
  float ray=pow(abs(sin(a*7.+sin(a*3.)*1.7)),9.)*smoothstep(.05+t*.55,.12+t*.55,r)*
    (1.-smoothstep(.45+t*.5,.62+t*.5,r));
  float core=exp(-r*r*34.)*k;
  vec3 c=mix(vec3(1.),vec3(1.,.72,.34),heat);
  gl_FragColor=vec4(c,clamp((ray*.8+core*1.4)*k*k,0.,1.));
}`;
const vertexShader=`
varying vec2 q;
void main(){
  q=uv*2.-1.;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
function quad(name,body,uniforms,floor=false){
  const geometry=new T.PlaneGeometry(2,2);
  if(floor)geometry.rotateX(-Math.PI/2);
  const fragmentShader=body.replace(/}\s*$/,'  #include <colorspace_fragment>\n}');
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:floor,uniforms,vertexShader,fragmentShader
  }));
  mesh.name=name;mesh.renderOrder=20;mesh.visible=false;
  return mesh
}
export const hints=()=>({
  ring:quad('Timing ring',ring,{outer:{value:1},charge:{value:0},glow:{value:0},alpha:{value:1}}),
  land:quad('Landing spot',spot,{alpha:{value:0},color:{value:new T.Color(0xffffff)}},true),
  aim:quad('Aim',aim,{alpha:{value:.95},time:{value:0},color:{value:new T.Color(0xffc04a)}},true),
  flash:quad('Contact',flash,{t:{value:1},heat:{value:0}})
});

// Soft contact shadows. The one under the shuttle shows where it is.
export class Blobs{
  constructor(max=40){
    this.max=max;
    const geometry=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
    this.dark=new T.InstancedBufferAttribute(new Float32Array(max),1);
    geometry.setAttribute('dark',this.dark);
    this.mesh=new T.InstancedMesh(geometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-8,polygonOffsetUnits:-16,
      vertexShader:`
        attribute float dark;
        varying float d;
        varying vec2 q;
        void main(){
          q=uv*2.-1.;d=dark;
          gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying float d;
        varying vec2 q;
        void main(){gl_FragColor=vec4(.06,.03,.01,d*pow(max(0.,1.-length(q)),1.6));}`
    }),max);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=8;this.mesh.name='Contact shadows';
    this.matrix=new T.Matrix4()
  }
  start(){this.mesh.count=0}
  put(x,z,radius,dark){
    const i=this.mesh.count;
    if(i>=this.max)return;
    this.mesh.setMatrixAt(i,this.matrix.makeScale(radius,1,radius).setPosition(x,.006,z));
    this.dark.setX(i,dark);this.mesh.count++
  }
  finish(){this.mesh.instanceMatrix.needsUpdate=this.dark.needsUpdate=true}
}

// The blur behind a fast racket head.
export class Swish{
  constructor(){
    const n=this.n=12,geometry=new T.BufferGeometry(),index=[];
    this.position=new T.BufferAttribute(new Float32Array(n*6),3);
    this.fade=new T.BufferAttribute(new Float32Array(n*2),1);
    geometry.setAttribute('position',this.position);geometry.setAttribute('fade',this.fade);
    for(let i=0;i<n-1;i++){
      const a=i*2;
      index.push(a,a+1,a+2,a+1,a+3,a+2)
    }
    geometry.setIndex(index);
    this.mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`
        attribute float fade;
        varying float f;
        void main(){f=fade;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader:'varying float f;void main(){gl_FragColor=vec4(1.,.99,.95,f*f*.42);}'
    }));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=9;this.mesh.name='Racket trail';
    this.points=[]
  }
  update(dt,matrix){
    const {points,position,fade,n}=this;
    const top=new T.Vector3(0,.6,0).applyMatrix4(matrix),low=new T.Vector3(0,.36,0).applyMatrix4(matrix);
    if(dt>0){
      const speed=points.length?top.distanceTo(points[0].top)/dt:0;
      points.unshift({top,low,k:Math.max(0,Math.min(1,(speed-9)/16))});
      if(points.length>n)points.pop();
      for(const p of points)p.k*=Math.exp(-dt*9)
    }
    let most=0;
    for(let i=0;i<n;i++){
      const p=points[Math.min(i,points.length-1)]||{top,low,k:0},f=p.k*(1-i/n);
      most=Math.max(most,f);
      position.setXYZ(i*2,p.top.x,p.top.y,p.top.z);position.setXYZ(i*2+1,p.low.x,p.low.y,p.low.z);
      fade.setX(i*2,f);fade.setX(i*2+1,f*.25)
    }
    position.needsUpdate=fade.needsUpdate=true;
    this.mesh.visible=most>.02
  }
}
