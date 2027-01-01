import * as T from 'three'
import { HALF_X, HALF_Z, HEAD, RADIUS as R } from './pool-sim.js'

// Turned maple house cue with a chalked leather tip, ferrule, brass joint,
// four splices and a linen grip. The butt throws a wider, softer shadow.
function makeCue(scene) {
  const profile=[
    [0,.002],[.0009,.0053],[.002,.0063],[.007,.00648],[.037,.00655],
    [.204,.00685],[.413,.00784],[.716,.0106],[.717,.01097],[.752,.01097],
    [.754,.01087],[1.004,.0136],[1.298,.01555],[1.411,.0161],[1.425,.015],
    [1.427,.0125],[1.438,.0125],[1.44,.001]
  ]
  const stick=new T.LatheGeometry(profile.map(([s,r])=>new T.Vector2(r,s)),24).rotateZ(Math.PI/2)
  const shadow=new T.PlaneGeometry(1.56,.23).rotateX(-Math.PI/2).translate(-.742,0,0)
  const opacity={value:1}
  function put(geometry,order,fragmentShader) {
    const material=new T.ShaderMaterial({
      vertexShader:`
        varying vec3 p,n;
        varying vec2 table;
        void main(){
          p=position;
          n=normal;
          table=(modelMatrix*vec4(position,1.)).xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }
      `,
      fragmentShader, uniforms:{opacity},transparent:true,depthWrite:false,depthTest:false
    })
    const mesh=new T.Mesh(geometry,material)
    mesh.renderOrder=order
    scene.add(mesh)
    return mesh
  }
  const wood=put(stick,6,`
    varying vec3 p,n;
    uniform float opacity;
    void main() {
      float s=-p.x;
      vec3 N=normalize(n);
      float side=N.z,grain=sin(s*22.+p.z*1610.+.83*cos(7.*s+side));
      float pore=.4*cos(grain*11.+36.*s)+.6*sin(s*28.+side*37.);
      float shine=exp(-17.*abs(side+.39));
      float silk=.56+.48*max(0.,dot(N,normalize(vec3(0.,1.,-.38))));
      vec3 body=vec3(.966,.772,.484)*(.998+.055*grain+.03*pore);
      if(s<.007) body=s<.003?vec3(.094,.60,.687):vec3(.097,.168,.168);
      else if(s<.037) body=vec3(.986,.95,.824);
      else if(s<.043) body=vec3(.366,.168,.063);
      else if(s>.716) {
        float phase=atan(N.z,N.y);
        float dart=abs(sin(2.*phase+.35));
        float line=abs(s-.799-.157*dart);
        if(s>.799+.157*dart) body=vec3(.18,.052,.024)*(.87+.19*pore);
        if(line<.006) body=vec3(.084,.047,.039);
        if(line<.0022) body=vec3(.92,.696,.36);
        if(s>1.018 && s<1.305)
          body=vec3(.084,.112,.147)*(.88+.19*cos(s*1388.+phase));
        if(s<.752||abs(s-1.013)<.009||abs(s-1.311)<.009||abs(s-1.411)<.008)
          body=mix(vec3(.326,.216,.087),vec3(.985,.902,.71),.43+.38*sin(side*9.)+.125*grain);
        if(s>1.424) body=vec3(.06);
      }
      body=body*silk+vec3(1.,.93,.84)*shine*(s>.715?.41:.22);
      float rim=1.-abs(N.z);
      gl_FragColor=vec4(body,opacity*smoothstep(0.,max(.02,fwidth(rim)*.71),rim));
    }
  `)
  const penumbra=put(shadow,5,`
    uniform float opacity;
    varying vec3 p;
    varying vec2 table;
    void main(){
      float s=clamp(-p.x,0.,1.44);
      float r=.010+.021*s;
      float t=(p.z-.012-.024*s)/r;
      float d=(p.z-.008)/r;
      float shade=.23*exp(-t*t*.82)+.15*exp(-d*d*.46);
      shade*=smoothstep(-.005,.015,-p.x)*(1.-smoothstep(1.42,1.49,-p.x));
      vec2 q=abs(table)-vec2(1.307,.735)+.114;
      shade*=1.-.93*smoothstep(.112,.12,length(max(q,vec2(0.))));
      gl_FragColor=vec4(.032,.022,.021,shade*opacity);
    }
  `)
  let aiming=false,age=1,ox,oz,ux,uz,pull
  return {
    wood,penumbra,
    update(active,cue,dx,dz,power,rolling,dt) {
      if(active) {
        ox=cue.x; oz=cue.z; ux=dx; uz=dz
        // Leave part of the shaft visible even at full draw with the cue
        // ball frozen against a rail. Power itself is unchanged.
        const toEdge=Math.min(
          (1.307+Math.sign(ux)*ox)/Math.abs(ux),
          (.735+Math.sign(uz)*oz)/Math.abs(uz))
        pull=.015+power*Math.min(.175,Math.max(.034,toEdge-.133))
        age=1
      } else if(aiming && rolling) age=.129
      aiming=active
      if(!active && !rolling) age=1
      wood.visible=penumbra.visible=active || age<1
      if(!wood.visible) return false
      let back=R+pull
      opacity.value=1
      if(!active) {
        const t=T.MathUtils.smoothstep(age,0,.364)
        const advance=Math.max(0,(cue.x-ox)*ux+(cue.z-oz)*uz)
        back=Math.max(R-advance,back-(pull+.075)*t)
        opacity.value=1-T.MathUtils.smoothstep(age,.36,1)
        age+=dt/.153
      }
      wood.position.set(ox-ux*back,R,oz-uz*back)
      wood.rotation.y=-Math.atan2(uz,ux)
      penumbra.position.copy(wood.position)
      penumbra.rotation.y=wood.rotation.y
      return !active
    },
    dispose() {
      for(const m of [wood,penumbra]) {
        m.geometry.dispose()
        m.material.dispose()
      }
    }
  }
}

// Clip outgoing hints to the next obstruction, so a bank never shows a
// trajectory through the rack or across a cushion.
function freeRun(balls,x,z,dx,dz,except,distance) {
  if(Math.abs(dx)>1e-6) distance=Math.min(distance,((HALF_X-R)*Math.sign(dx)-x)/dx)
  if(Math.abs(dz)>1e-6) distance=Math.min(distance,((HALF_Z-R)*Math.sign(dz)-z)/dz)
  for(const b of balls) if(b.id && b.id!==except && !b.pocketed) {
    const u=b.x-x,v=b.z-z, along=u*dx+v*dz
    if(along<=0) continue
    const d=4*R*R-(u*dz-v*dx)**2
    if(d>0) distance=Math.min(distance,along-Math.sqrt(d))
  }
  return distance
}

// A few tight quads for the guide, ghost ball and placement. Stroke widths
// stay readable on phone screens without depending on GL line width.
export function makeShot(scene) {
  const cue=makeCue(scene),geometry=new T.PlaneGeometry(2,2)
  const attribute=()=>new T.InstancedBufferAttribute(new Float32Array(4*5),4).setUsage(T.DynamicDrawUsage)
  const lines=attribute(), style=attribute()
  geometry.setAttribute('ends',lines)
  geometry.setAttribute('style',style)
  const width={value:.002}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{stroke:width},
    vertexShader:`
      attribute vec4 ends,style;
      varying vec2 coord;
      varying vec4 attr;
      varying float len;
      uniform float stroke;
      void main(){
        vec2 v=ends.zw-ends.xy;
        len=length(v);
        vec2 dir=len>.0001?v/len:vec2(1.,0.);
        float extent=style.w>0.?style.w+8.*stroke:5.*stroke;
        coord=vec2(.5*len,0.)+vec2(position.x,-position.y)*vec2(.5*len+extent,extent);
        vec2 p=ends.xy+dir*coord.x+vec2(-dir.y,dir.x)*coord.y;
        attr=style;
        gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.06,p.y,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      varying vec4 attr;
      varying float len;
      uniform float stroke;
      void main(){
        float k=attr.w;
        vec3 ink=attr.rgb;
        float d,fade=.87;
        if(k>0.) {
          float r=length(coord);
          d=abs(r-k);
          if(k>.031) {
            vec2 q=abs(coord);
            d=min(d,max(abs(max(q.x,q.y)-k-3.*stroke)-2.*stroke,min(q.x,q.y)));
          } else {
            d=min(d,r-.001);
          }
        } else {
          float a=coord.x,b=abs(coord.y);
          d=max(b,max(-a,a-len));
          if(k<-.5 && k>-1.5) {
            float period=.023+stroke*4.;
            float dots=length(vec2(mod(a,period)-period*.5,coord.y));
            fade=.74+.24*(1.-smoothstep(.84*stroke,1.91*stroke,dots));
            d=max(min(b,dots-stroke*.83),max(-a,a-len));
          } else if(k< -1.5) {
            fade=.49;
            d=max(d,mod(a,.044)-.022);
          } else {
            float tip=abs((len-a)*.5-b);
            float arrow=max(tip,(len-a)-stroke*6.);
            d=max(min(b,arrow),max(-a,a-len));
          }
        }
        float t=d/stroke;
        float halo=.41*(1.-smoothstep(.66,1.94,t));
        float body=1.-smoothstep(.22,1.17,t);
        gl_FragColor=vec4(mix(vec3(.013,.06,.065),ink,body),fade*max(halo,body));
      }
    `
  })
  const mesh=new T.InstancedMesh(geometry,material,5)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  scene.add(mesh)
  const white=[1,.996,.936], gold=[1,.806,.354], mint=[.557,1,.854], red=[1,.318,.205]
  function line(x,z,u,v,color,kind) {
    const i=mesh.count++
    lines.setXYZW(i,x,z,u,v)
    style.setXYZW(i,...color,kind)
  }
  function update(sim,options,dt,scale) {
    const {dx=1,dz=0,power=0,aim=false,preview,placing}=options
    const cueBall=sim.balls[0], length=Math.hypot(dx,dz)
    const active=aim && !placing && !sim.rolling && !sim.finished && !cueBall.pocketed && length>0
    mesh.count=0
    width.value=T.MathUtils.clamp(1.13/scale,.00155,.0046)
    if(placing) {
      const {x=cueBall.x,z=cueBall.z,valid=true}=placing
      line(x,z,x,z,valid?mint:red,R*1.38)
      if(sim.breaking) line(-HEAD,-HALF_Z,-HEAD,HALF_Z,white,-2)
    } else if(active && preview) {
      const {x,z,id,type,dx:u,dz:v,tx,tz}=preview
      const ball=type==='ball' && sim.balls[id]
      const ring=type==='pocket'?gold:white
      if(Math.hypot(x-cueBall.x,z-cueBall.z)>2*R)
        line(cueBall.x,cueBall.z,x-dx*R/length,z-dz*R/length,white,-1)
      line(x,z,x,z,ring,R)
      function hint(originX,originZ,hx,hz,id,d,color) {
        const mag=Math.hypot(hx,hz)
        if(mag<.01) return
        hx/=mag; hz/=mag
        const free=freeRun(sim.balls,originX,originZ,hx,hz,id,d)
        if(free<R*1.55) return
        line(originX+hx*R,originZ+hz*R,originX+hx*free,originZ+hz*free,color,0)
      }
      if(ball) {
        hint(ball.x,ball.z,u,v,id,.274,gold)
        hint(x,z,tx,tz,id,.244*Math.hypot(tx,tz),white)
      } else if(type==='rail') hint(x,z,u,v,0,.261,gold)
    }
    mesh.visible=mesh.count>0
    if(mesh.visible) lines.needsUpdate=style.needsUpdate=true
    return cue.update(active,cueBall,dx/length,dz/length,T.MathUtils.clamp(power,0,1),sim.rolling,dt)
  }
  return {mesh,cue,update,dispose() {
    cue.dispose()
    geometry.dispose()
    mesh.dispose()
    material.dispose()
  }}
}
