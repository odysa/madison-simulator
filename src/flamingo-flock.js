import * as T from 'three'
import { closest, random, RAD, TAU } from './geo.js'
import { common, material } from './light.js'
import { physicallyBased } from './surface.js'
import { flamingoModel } from './flamingo-model.js'

// A nod to the student government's fall 1979 lawn prank.
// https://www.uwalumni.com/news/flamingos-1979/
// Patches sit between the two uphill walks. The unwalled cross paths split
// the lawn halfway up, just west of the usual Bascom Hill viewpoint.
const patches=[
  [-233,4,7,7,35],[-268,-5,7.5,8,158],[-220,-6,7,7,78],
  [-245,-5,6,7,16],[-279,4,7.5,9,205],[-207,3,8,9,296],
  [-239,7,8,7,332],[-271,6,8,8,42],[-223,7,7,8,148],
  [-233,-7,8,7,202],[-280,-6,7,7,115],[-212,-6,9,7,329]
]
const total=336

export function hillFlock(world,spots=[]) {
  const birds=[],rand=random(19790904)
  for(let i=0;i<total;i++) {
    const [cx,cz,rx,rz,direction]=patches[i%patches.length]
    for(let j=0;j<36;j++) {
      const a=rand()*TAU,r=Math.sqrt(rand())
      const x=cx+Math.sin(a)*rx*r,z=187+(x+300)*.154+cz+Math.cos(a)*rz*r
      if(Math.hypot(x+226,z-198)<1.75 || spots.some(p=>(x-p.x)**2+(z-p.z)**2<12.25)) continue
      if(birds.some(b=>(b.x-x)**2+(b.z-z)**2<1.06)) continue
      if(!world.onLawn(x,z)||world.collide(x,z,.8)) continue
      if(world.street.get(x,z).some(p=>closest(p[4],x,z).dist<p[1]*.5+1.47)) continue
      if(world.treesGrid.get(x,z).some(t=>(x-t[0])**2+(z-t[1])**2<2.25))continue
      const yaw=direction+(rand()-.5)*96
      birds.push({x,z,yaw,grazing:rand()<.34,size:.905+rand()*.185,lean:(rand()-.5)*.058})
      break
    }
  }
  return birds
}

const vertex=`
attribute vec3 tint;
attribute float tile;
uniform float wirePixel;
varying vec3 p,n,albedo;
varying float kind,seam;
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  p=(m*vec4(position,1.)).xyz;
  n=mat3(m)*normal;
  kind=tile;
  seam=tile>2.5?position.y:position.x;
  albedo=tint;
  if(kind<.5){
    float blush=fract(m[3].x*4.372+m[3].z*8.47);
    albedo+=mix(vec3(-.035,-.061,.008),vec3(.05,.103,.068),blush);
  } else if(kind>2.5) {
    // Keep both wires legible on small displays. The extra radius fades
    // away on approach and with optical zoom, unlike a thicker model.
    float depth=-(viewMatrix*vec4(p,1.)).z;
    float widen=clamp(depth*wirePixel/projectionMatrix[1][1]-.0027,.0,.0085);
    p+=normalize(n)*widen;
    albedo*=1.-widen*26.;
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fragment=common+physicallyBased+`
varying vec3 p,n,albedo;
varying float kind,seam;
void main(){
  exposedSurface=0.;
  vec3 N=normalize(n),V=normalize(cameraPosition-p);
  float sh=visibility(p,N),d=distance(p,cameraPosition);
  bool plastic=kind<.5;
  vec3 base=albedo,c;
  if(d<13.) {
    // Narrow parting ridge along the crown and breast left by the two
    // halves of the mold. The eye is glossier than the polyethylene.
    if(plastic){
      float s=abs(seam),w=max(.00025,fwidth(seam));
      base+=vec3(.092,.073,.059)*(1.-smoothstep(.00023,.0006+w,s))*.0008/(.0008+w);
    }
    float rough=plastic ? .335 : kind<1.5 ? .387 : kind<2.5 ? .245 : .318;
    c=daylight(base,N,p,sh,rough,.93,kind>2.5 ? .88 : .575);
    if(kind>2.5)c*=.54+.46*smoothstep(.0,.16,seam);
  } else c=litAt(base,N,sh,p);
  if(plastic) {
    // A little colour comes through the thin hollow walls at grazing light.
    float scatter=.51+.49*sat(dot(V,-sun));
    c+=vec3(.214,.034,.061)*sh*scatter*sat(-dot(N,sun)+.28);
  }
  gl_FragColor=vec4(fogged(c,p),1.);
}`

// A soft contact patch on the local ground plane under the wire stakes.
// The actual sun shadows come from a closed low-detail mesh in layer 1.
function contact() {
  return material({},`
    varying vec2 v;
    void main(){
      v=position.xz;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,`
    varying vec2 v;
    void main() {
      vec2 a=v*vec2(6.8,4.8);
      vec2 u=v-vec2(.021,.041),w=v+vec2(.021,.041);
      float shadow=.16*exp(-dot(a,a))+.28*exp(-min(dot(u,u),dot(w,w))*1680.);
      gl_FragColor=vec4(.051,.026,.024,shadow);
    }`,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,side:T.FrontSide})
}

function stake(world,b) {
  const {x,z,yaw=0,size=1,lean=0}=b
  const y=world.floor(x,z)
  const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(lean,-yaw*RAD,0,'YXZ'))
  matrix.scale(new T.Vector3(size,size,size)).setPosition(x,y,z)
  const shade=new T.Matrix4().makeRotationY(-yaw*RAD).setPosition(x,y+.009,z)
  const u=(world.floor(x+.18,z)-world.floor(x-.18,z))/.36
  const v=(world.floor(x,z+.18)-world.floor(x,z-.18))/.36
  const e=shade.elements
  e[1]=u*e[0]+v*e[2]
  e[9]=u*e[8]+v*e[10]
  return {...b,y,matrix,shade}
}

// Keep a compact instance list for each pose and distance. The final two
// lists use the same coarse models for off-camera shadow casters so a bird
// just behind the player still casts its shadow on the grass in front.
export class FlamingoFlock {
  constructor(game,spots) {
    this.game=game
    this.group=new T.Group()
    this.group.name='Bascom Hill · flamingos'
    game.scene.add(this.group)
    this.heroes=spots.map(p=>stake(game.world,{...p,hero:true}))
    this.rows=hillFlock(game.world,spots).map(p=>stake(game.world,p))
    this.shader=material({...game.light.u,wirePixel:{value:0}},vertex,fragment)
    this.footing=contact()
    this.frustum=new T.Frustum()
    this.eye=new T.Matrix4()
    this.bounds=new T.Sphere(new T.Vector3(),.685)
    this.batches=[]
    this.models=[]
    this.capacity=this.heroes.length+this.rows.length
    this.count=0
  }
  add(index,matrix) {
    let mesh=this.batches[index]
    if(!mesh) {
      const shadow=index>8
      const model=shadow ? index-3 : index
      const shape=this.models[model]??=(model===8 ?
        new T.PlaneGeometry(.68,.85).rotateX(-Math.PI/2) : flamingoModel(!!(model%2),model>>1))
      mesh=this.batches[index]=new T.InstancedMesh(shape,index===8?this.footing:this.shader,this.capacity)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.userData.slots=[]
      mesh.frustumCulled=false
      if(shadow) mesh.layers.set(1)
      this.group.add(mesh)
      mesh.count=0
    }
    // Positions never move. Only update the GPU when a different ornament
    // occupies a slot after a discovery, camera turn, or LOD change.
    const slot=mesh.count++
    if(mesh.userData.slots[slot]!==matrix) {
      mesh.userData.slots[slot]=matrix
      mesh.setMatrixAt(slot,matrix)
      mesh.userData.changed=true
    }
  }
  update(state,found) {
    const {camera,light}=this.game
    const {x,z}=state
    let placed=0,changed=false
    for(const hero of this.heroes) {
      const taken=found.has(hero.id)
      if(hero.taken!==taken){hero.taken=taken;changed=true}
      if(taken)placed++
    }
    if(changed)light.last=null
    this.count=this.heroes.length ? Math.round(this.rows.length*placed/this.heroes.length) : 0
    for(const mesh of this.batches)if(mesh)mesh.count=0
    if(camera) this.frustum.setFromProjectionMatrix(this.eye.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth)
    this.shader.uniforms.wirePixel.value=1.12/(this.game.canvas?.height||720)
    const lens=Math.max(.84,Math.min(6,(camera?.projectionMatrix.elements[5]??1.6)*.625))
    const reach=Math.min(215,127*lens)
    const compact=this.game.compact||this.game.q===0
    const middle=compact?9.5:13.5,far=compact?22:31
    const onHill=(x+245)**2+(z-195)**2<(reach+50)**2
    const limit=onHill ? this.count : 0
    for(let i=-this.heroes.length;i<limit;i++) {
      const bird=i<0?this.heroes[-i-1]:this.rows[i]
      if(bird.taken)continue
      const d2=(x-bird.x)**2+(z-bird.z)**2
      if(d2>reach*reach)continue
      const posture=bird.grazing?1:0
      if(d2<44*44)this.add(9+posture,bird.matrix)
      this.bounds.center.set(bird.x,bird.y+.41,bird.z)
      if(camera&&!this.frustum.intersectsSphere(this.bounds))continue
      const dy=state.flying?state.y-bird.y:0
      const distance=Math.sqrt(d2+dy*dy)/lens
      const lod=distance<(bird.hero?8.5:3.75)?0:distance<middle?1:distance<far?2:3
      this.add(2*lod+posture,bird.matrix)
      if(distance<12)this.add(8,bird.shade)
    }
    for(const mesh of this.batches) if(mesh) {
      mesh.visible=mesh.count>0
      mesh.userData.slots.length=mesh.count
      if(mesh.visible&&mesh.userData.changed) {
        mesh.userData.changed=false
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
        mesh.instanceMatrix.needsUpdate=true
      }
    }
    return changed
  }
  dispose() {
    this.group.removeFromParent()
    this.game.light.last=null
    for(const mesh of this.batches)mesh?.dispose()
    for(const geometry of this.models)geometry?.dispose()
    this.shader.dispose()
    this.footing.dispose()
  }
}
