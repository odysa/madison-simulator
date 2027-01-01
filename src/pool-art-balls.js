import * as T from 'three'
import { HALF_X, HALF_Z, POCKETS, RADIUS as R } from './pool-sim.js'

// The small numbered medallions are baked once. Both the stripe and the
// two opposite copies of each number rotate with the actual rolling sphere.
function numberAtlas() {
  const sheet=document.createElement('canvas')
  const cell=128
  sheet.width=sheet.height=4*cell
  const c=sheet.getContext('2d')
  c.fillStyle='#fff'
  c.fillRect(0,0,sheet.width,sheet.height)
  c.fillStyle='#000'
  c.font='900 106px Arial, sans-serif'
  c.textAlign='center'
  for(let n=1;n<16;n++) {
    const x=(n%4+.5)*cell, y=(Math.floor(n/4)+.5)*cell
    const bounds=c.measureText(String(n))
    const line=n===6||n===9
    const baseline=y+(bounds.actualBoundingBoxAscent-bounds.actualBoundingBoxDescent)/2-(line?6:0)
    c.fillText(String(n),x,baseline,96)
    if(line) c.fillRect(x-24,baseline+9,48,6)
  }
  const map=new T.CanvasTexture(sheet)
  map.flipY=false
  return map
}

// Analytic sphere impostors are exact for this orthographic camera. Two
// small instanced draws cover the rack, one for the felt shadows, one for
// the polished resin. The instance matrix stores the rigid pose, no scale.
const vertex=/* glsl */ `
  attribute vec4 data;
  attribute vec4 closeBy;
  varying vec2 uvBall,centre;
  varying vec4 info;
  #ifndef SHADOW
    varying mat3 basis;
    varying vec4 neighbours;
  #endif
  void main() {
    centre=instanceMatrix[3].xz;
    info=data;
    #ifdef SHADOW
      uvBall=vec2(position.x,-position.y)*2.65;
    #else
      basis=mat3(instanceMatrix);
      neighbours=closeBy;
      uvBall=vec2(position.x,-position.y)*1.16;
    #endif
    vec3 p=instanceMatrix[3].xyz+data.y*vec3(uvBall.x,0.,uvBall.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

const shadow=/* glsl */ `
  varying vec2 uvBall,centre;
  varying vec4 info;
  uniform vec2 bed;
  float penumbra(float lightX) {
    vec2 q=uvBall-(centre-vec2(lightX,-.22))*.78;
    return 1.-smoothstep(.49,1.56,dot(q,q));
  }
  void main() {
    float d=dot(uvBall,uvBall);
    float opacity=.82*exp(-d*.91)+.204*(penumbra(-.706)+penumbra(.706)+penumbra(0.));
    vec2 lip=bed-abs(centre+info.y*uvBall);
    opacity*=.28+.72*smoothstep(-.008,.005,min(lip.x,lip.y));
    gl_FragColor=vec4(.002,.025,.022,opacity*info.z*info.w);
  }
`

const sphere=/* glsl */ `
  varying vec2 uvBall,centre;
  varying vec4 info,neighbours;
  varying mat3 basis;
  uniform sampler2D digits;
  uniform vec2 bed;
  vec3 enamel(float id) {
    float i=mod(id-1.,8.);
    if(i<.5) return vec3(1.,.702,.027);
    if(i<1.5) return vec3(.055,.204,.679);
    if(i<2.5) return vec3(.865,.061,.063);
    if(i<3.5) return vec3(.353,.093,.568);
    if(i<4.5) return vec3(1.,.337,.036);
    if(i<5.5) return vec3(.035,.455,.218);
    if(i<6.5) return vec3(.542,.061,.133);
    return vec3(.044,.035,.045);
  }
  float disk(float r, float centre) {
    float w=clamp(fwidth(r)*.53,.003,.12);
    return 1.-smoothstep(centre-w,centre+w,r);
  }
  vec3 paint(vec3 local,float id) {
    vec3 ivory=vec3(.99,.965,.885);
    if(id<.5) {
      // Regulation-size cue with small red witness spots for observing spin.
      vec3 q=abs(local);
      float r=min(length(q.xy),min(length(q.xz),length(q.yz)));
      return mix(ivory,vec3(.69,.033,.062),disk(r,.104));
    }
    vec3 dye=enamel(id);
    float band=disk(abs(local.z),.638);
    if(id>8.) dye=mix(ivory,dye,band);
    vec2 mark=vec2(local.x*sign(local.y),local.z)/1.154;
    float panel=disk(length(mark),.5);
    vec2 uv=clamp(mark+.5,.012,.988);
    uv=(uv+vec2(mod(id,4.),floor(id/4.)))*.25;
    float ink=texture2D(digits,uv).r;
    return mix(dye,mix(vec3(.05,.035,.041),ivory,ink),panel);
  }
  // Brass pendants, warm windows and the green reflected horizon. Simulate
  // all three Stiftskeller lamps in world space, even through a spin.
  vec3 lamp(vec3 ray,float x) {
    vec3 axis=normalize(vec3(x-centre.x,1.14,-.19-centre.y));
    float d=length(ray-axis);
    float w=clamp(fwidth(d)*.5,.009,.14);
    float body=1.-smoothstep(.115-w,.115+w,d);
    float rim=1.-smoothstep(.016,.016+w,abs(d-.195));
    return vec3(1.,.93,.735)*(.54*body+.23*exp(-d*d*16.)+.24*rim);
  }
  float contact(vec2 offset) {
    float s=length(offset-uvBall);
    return .56+.44*smoothstep(.87,1.54,s);
  }
  void main() {
    float r=length(uvBall);
    float coverage=disk(r,1.);
    if(coverage<.003) discard;
    vec3 N=vec3(uvBall.x,sqrt(max(0.,1.-r*r)),uvBall.y);
    vec3 paintColor=paint(N*basis,info.x);
    vec3 ray=reflect(vec3(0.,-1.,0.),N);
    vec3 key=normalize(vec3(-.36*centre.x-.27,1.,-.64*centre.y-.49));
    float light=.296+.547*max(dot(key,N),0.)+.303*N.y;
    vec3 coat=paintColor*light;
    float fresnel=pow(1.-N.y,2.);
    float horiz=exp(-pow(abs(ray.y+.24)*8.,2.));
    coat+=vec3(.099,.065,.043)*horiz;
    coat+=vec3(.031,.20,.19)*(.24+fresnel)*smoothstep(.35,.92,-ray.y);
    // Glancing light from the annex windows at the edge of the clear coat.
    float window=exp(-16.*abs(ray.z+.831))*smoothstep(-.17,.05,ray.y);
    window*=.62+.38*sin(ray.x*24.);
    coat+=vec3(.68,.706,.66)*window;
    float glint=distance(ray,normalize(vec3(-.56,.38,-.83)));
    coat+=vec3(1.,.98,.94)*(.76*exp(-68.*glint*glint)+.15*exp(-7.*glint*glint));
    vec2 lip=bed-abs(centre+info.y*uvBall);
    float shade=.52+.48*smoothstep(0.,.026,min(lip.x,lip.y));
    shade*=contact(neighbours.xy)*contact(neighbours.zw);
    coat*=shade;
    vec3 spec=lamp(ray,-.706)+lamp(ray,0.)+lamp(ray,.706);
    // Keep the numerals legible under a light directly above a ball.
    spec*=mix(.36,1.,smoothstep(.17,.41,r));
    coat+=spec*shade*(.32+.68*smoothstep(.12,.34,max(max(paintColor.r,paintColor.g),paintColor.b)));
    gl_FragColor=vec4(coat*info.z,coverage*info.w);
  }
`

export function makeBalls(scene) {
  const digits=numberAtlas(), bed=new T.Vector2(HALF_X,HALF_Z)
  const geometry=new T.PlaneGeometry(2,2)
  const attribute=()=>new T.InstancedBufferAttribute(new Float32Array(64),4).setUsage(T.DynamicDrawUsage)
  const data=attribute(),near=attribute()
  geometry.setAttribute('data',data)
  geometry.setAttribute('closeBy',near)
  function layer(fragmentShader,order,defines) {
    const material=new T.ShaderMaterial({
      defines,vertexShader:vertex,fragmentShader,transparent:true,depthWrite:false,depthTest:false,
      uniforms:{digits:{value:digits},bed:{value:bed}}
    })
    const mesh=new T.InstancedMesh(geometry,material,16)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.renderOrder=order
    scene.add(mesh)
    return mesh
  }
  const balls=layer(sphere,4,{}), shadows=layer(shadow,1,{SHADOW:1})
  const axis=new T.Vector3(), rotation=new T.Quaternion()
  const matrix=new T.Matrix4(), vertical=new T.Vector3(0,1,0)
  const pose=Array.from({length:16},()=>({q:new T.Quaternion(),axis:new T.Vector3(),age:1}))
  let lastGame, lastShots, lastPortrait
  function update(sim,dt,placing,portrait) {
    const fresh=lastGame!==sim || sim.shots<lastShots || (sim.shots===0 && lastPortrait!==portrait)
    lastGame=sim
    lastShots=sim.shots
    lastPortrait=portrait
    let count=0, moving=false
    for(const b of sim.balls) {
      const id=b.id, item=pose[id]
      let x=b.x,z=b.z,r=R,shade=1,alpha=1
      const ghost=id===0 && placing, hole=POCKETS[b.pocket]
      if(fresh) {
        item.q.setFromAxisAngle(vertical,(portrait ? -Math.PI/2:0)+.125*Math.sin(id*47.34))
        if(!id) item.q.multiply(rotation.setFromAxisAngle(axis.set(1,0,0),-.337))
        item.sunk=!!b.pocketed
        item.spin=0
        item.age=1
      }
      if(b.pocketed && !item.sunk) item.age=0
      item.sunk=!!b.pocketed
      const falling=item.sunk && hole && item.age<1
      if(falling) {
        moving=true
        const t=item.age
        const a=1-(1-t)**3
        x+=(hole.x-x)*a
        z+=(hole.z-z)*a
        r*=1-.46*t*t
        shade=1-.93*a*t
        alpha=1-T.MathUtils.smoothstep(t,.58,1)
        item.age+=dt/.286
      } else if(ghost) {
        x=placing.x??x
        z=placing.z??z
        alpha=placing.valid===false ? .41 : .82
        item.age=1
      } else if(b.pocketed) {
        continue
      } else {
        item.age=1
        axis.set(b.wx??b.vz/R,b.wy??0,b.wz??-b.vx/R)
        item.spin=axis.length()
        if(item.spin>0) item.axis.copy(axis).divideScalar(item.spin)
      }
      if((!ghost || falling) && item.spin>0) {
        item.q.premultiply(rotation.setFromAxisAngle(item.axis,item.spin*dt)).normalize()
      }
      matrix.makeRotationFromQuaternion(item.q).setPosition(x,r,z)
      balls.setMatrixAt(count,matrix)
      shadows.setMatrixAt(count,matrix)
      data.setXYZW(count,id,r,shade,alpha)
      // Two neighbours suffice for the small dark contact patches on each
      // polished sphere. The cast shadows still include every ball.
      let first=12,second=12, ax=5,az=5,bx=5,bz=5
      for(const other of sim.balls) {
        if(other===b || other.pocketed || (other.id===0 && placing)) continue
        const dx=(other.x-x)/R, dz=(other.z-z)/R
        const d=dx*dx+dz*dz
        if(d<first) {
          second=first; bx=ax; bz=az
          first=d; ax=dx; az=dz
        } else if(d<second) {
          second=d; bx=dx; bz=dz
        }
      }
      near.setXYZW(count,ax,az,bx,bz)
      count++
    }
    balls.count=shadows.count=count
    balls.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true
    data.needsUpdate=near.needsUpdate=true
    return moving
  }
  return {
    balls,shadows,update,
    dispose() {
      digits.dispose()
      for(const layer of [balls,shadows]) {
        layer.dispose()
        layer.material.dispose()
      }
      geometry.dispose()
    }
  }
}
