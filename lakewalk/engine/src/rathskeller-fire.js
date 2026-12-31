// Room-scale glow cards respect the real depth buffer. The two fires use
// crossing layers inside the masonry openings, in front of the charred logs.
import * as T from 'three';

const wickVertex=`
attribute float seed;
varying vec2 xy;
varying float phase;
void main(){
  xy=uv;
  phase=seed;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const wickFragment=`
uniform float seconds;
uniform sampler2D specimens;
varying vec2 xy;
varying float phase;
float soot(vec2 u){
  vec2 q=(vec2(1.008,.008)+fract(u)*.984)*vec2(.25,.5);
  return textureLod(specimens,q,1.42).g-.588;
}
void main(){
  float t=seconds+phase;
  float h=xy.y;
  vec2 p=vec2(2.*xy.x-1.,h);
  float v=3.5*h-2.67*t;
  float x=p.x+.081*sin(4.6*t-5.1*h)*h-.028*cos(7.12*p.x+v*3.);
  float curl=soot(vec2(.774*x,.472*h-.541*t));
  x+=curl*(.461+h*.754);
  float y=.71*h+1.501*soot(vec2(.284*x,1.402*h-t*.628));
  float tip=cos(12.51*x-.47*t)+.41*sin(29.*x+.29*v);
  float band=.48+.149*tip+.114*sin(t*7.59+x*14.)-.48*x*x;
  float e=band-y-.119*x*x;
  float body=smoothstep(-.054,.124,e);
  float core=smoothstep(.07,.362,e);
  float stream=smoothstep(.002,.033,h)*(1.-smoothstep(.54,.998,h));
  float fire=(.79*body+.186*smoothstep(-.014,.4,e+.347))*stream;
  float base=(1.-smoothstep(.02,.124,h))*smoothstep(-.029,.018,h);
  vec3 hue=mix(vec3(1.,.231,.039),vec3(1.,.879,.397),core);
  hue=mix(hue,vec3(1.,.958,.745),smoothstep(.322,.55,e));
  float glow=(.53+.27*sin(37.*x+t*3.161))*base;
  gl_FragColor=vec4(hue,clamp(fire+glow,0.,1.)*(1.-smoothstep(.55,1.,abs(p.x))));
}`;

const haloVertex=`
attribute vec4 energy;
attribute float radius;
varying vec2 disc;
varying vec4 shine;
void main(){
  vec4 q=modelViewMatrix*vec4(position,1.);
  disc=uv*2.-1.;
  shine=energy;
  q.xy+=radius*disc*.5;
  q.z+=min(.115,radius*.14);
  gl_Position=projectionMatrix*q;
}`;
const haloFragment=`
varying vec2 disc;
varying vec4 shine;
void main(){
  float r=dot(disc,disc);
  float strength=(.55*exp2(-27.*r)+.47*exp2(-5.93*r))*(1.-smoothstep(.53,1.,r));
  gl_FragColor=vec4(shine.rgb,strength*shine.a);
}`;

function quads(){
  const vertices=[],uv=[],indices=[];
  return {
    card(point){
      const n=vertices.length/3;
      for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]){
        vertices.push(...point(x,y));uv.push(x,y)
      }
      indices.push(n,n+1,n+2,n,n+2,n+3)
    },
    mesh(name,vertexShader,fragmentShader,uniforms,extras){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      for(const [key,[data,n]] of Object.entries(extras)){
        g.setAttribute(key,new T.Float32BufferAttribute(data,n))
      }
      g.setIndex(indices);
      const shader=new T.ShaderMaterial({
        name,vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false,
        depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,forceSinglePass:true,toneMapped:false
      });
      const mesh=new T.Mesh(g,shader);
      mesh.name=name;mesh.renderOrder=4;
      return mesh
    }
  }
}

export function firelight(root,model,uniforms){
  const glows=quads(),fires=quads(),energy=[],radius=[],seeds=[];
  for(const [x,y,z,r,c,intensity] of model.spots){
    glows.card(()=>{
      energy.push((c>>16)/255,(c>>8&255)/255,(c&255)/255,intensity);
      radius.push(r);
      return [x,y,z]
    })
  }
  for(const [x,y,z] of model.fires){
    for(const [dx,width,height,offset,skew,phase] of [
      [0,1.05,.476,.013,0,1.141],[-.176,.714,.637,.113,-.194,9.226],[.195,.591,.574,.133,.121,6.852]
    ]){
      fires.card((u,v)=>{
        seeds.push(phase+x);
        return [x+dx+width*(u-.5),y+v*height,z+offset+skew*(u-.5)]
      })
    }
  }
  root.add(fires.mesh('Hearths',wickVertex,wickFragment,uniforms,{seed:[seeds,1]}));
  root.add(glows.mesh('Lamp glow',haloVertex,haloFragment,uniforms,{energy:[energy,4],radius:[radius,1]}))
}
