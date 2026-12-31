import { PoolGPU } from './pool-gpu.js'
import * as T from 'three'
import { makeTable } from './pool-art-table.js'
import { makeBalls } from './pool-art-balls.js'
import { makeShot } from './pool-art-shot.js'

// Lazily constructed by the Stiftskeller game. Uses a dedicated canvas
// and CSS client coordinates, with +x towards the rack and +z across the bed.
// In portrait the rack goes up, so touch, keyboard and mouse share one map.
export class PoolView {
  constructor(canvas) {
    this.canvas=canvas
    this.renderer=import.meta.env?.MODE==='campus'?new PoolGPU(canvas):new T.WebGLRenderer({canvas,alpha:false,powerPreference:'low-power'})
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.05,8)
    this.camera.position.set(0,4,0)
    this.table=makeTable()
    this.balls=makeBalls(this.scene)
    this.shot=makeShot(this.scene)
    if(import.meta.env?.MODE==='campus'){
      this.camera.coordinateSystem=T.WebGPUCoordinateSystem
      this.animating=false
      this.resize()
      return
    }
    this.plate=new T.FramebufferTexture()
    this.back=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthTest:false,depthWrite:false,
      uniforms:{plate:{value:this.plate}},
      vertexShader:`
        varying vec2 pos;
        void main(){pos=uv;gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader:`
        varying vec2 pos;
        uniform sampler2D plate;
        void main(){gl_FragColor=texture2D(plate,pos);}
      `
    }))
    this.back.frustumCulled=false
    this.scene.add(this.back)
    this.restore=()=>{this.dirty=true}
    canvas.addEventListener('webglcontextrestored',this.restore)
    this.animating=false
    this.resize()
  }

  resize() {
    const {width:w,height:h}=this.canvas.getBoundingClientRect()
    const ratio=Math.min(Math.max(1.35,window.devicePixelRatio||1),3,Math.sqrt(2200000/(w*h)))
    if(w===this.w && h===this.h && this.ratio===ratio) return
    this.w=w
    this.h=h
    this.ratio=ratio
    this.portrait=h>w
    this.scale=Math.min(Math.max(w,h)/2.668,Math.min(w,h)/1.515)||1
    if(!w || !h) return
    const {camera,scale,portrait}=this
    camera.up.set(portrait?1:0,0,portrait?0:-1)
    camera.lookAt(0,0,0)
    camera.left=-(camera.right=w/(2*scale))
    camera.bottom=-(camera.top=h/(2*scale))
    camera.updateProjectionMatrix()
    const x=Math.round(w*ratio), y=Math.round(h*ratio)
    this.renderer.setSize(x,y,false)
    if(import.meta.env?.MODE==='campus'){this.dirty=true;return}
    // Cache just the colour attachment. Reuse the canvas depth buffer so
    // a full-size table never needs a second depth texture on mobile.
    this.plate.dispose()
    this.plate=new T.FramebufferTexture(x,y)
    this.back.material.uniforms.plate.value=this.plate
    this.dirty=true
  }

  point(clientX,clientY) {
    const r=this.canvas.getBoundingClientRect()
    const u=(clientX-r.left-r.width*.5)/this.scale
    const v=(clientY-r.top-r.height*.5)/this.scale
    return this.portrait ? {x:-v,z:u} : {x:u,z:v}
  }

  screen(x,z) {
    const r=this.canvas.getBoundingClientRect()
    return {
      x:r.left+r.width*.5+this.scale*(this.portrait?z:x),
      y:r.top+r.height*.5+this.scale*(this.portrait?-x:z)
    }
  }

  // dt in seconds. The host can stop requesting frames when neither the
  // simulation nor a short pocket fall/strike animation is active.
  render(sim,options={}) {
    if(this.disposed) return
    if(!this.w || !this.h) this.resize()
    if(!this.w || !this.h) return
    const {renderer,camera}=this
    if(import.meta.env?.MODE!=='campus'&&this.dirty) {
      renderer.render(this.table.scene,camera)
      renderer.copyFramebufferToTexture(this.plate)
      this.dirty=false
    }
    const dt=T.MathUtils.clamp(options.dt??1/60,0,.1)
    const dropping=this.balls.update(sim,dt,options.placing,this.portrait)
    const striking=this.shot.update(sim,options,dt,this.scale)
    this.animating=dropping||striking
    if(import.meta.env?.MODE==='campus')renderer.paint(this)
    else renderer.render(this.scene,camera)
  }

  dispose() {
    if(this.disposed) return
    this.disposed=true
    this.canvas.removeEventListener('webglcontextrestored',this.restore)
    this.shot.dispose()
    this.balls.dispose()
    this.table.dispose()
    if(import.meta.env?.MODE==='campus'){this.renderer.dispose();return}
    this.back.geometry.dispose()
    this.back.material.dispose()
    this.plate.dispose()
    // Return this canvas to default GL state before a subsequent game.
    // In particular, a texture's UNPACK_FLIP_Y would otherwise leak into
    // the next renderer's initial 3D texture allocation.
    this.renderer.resetState()
    this.renderer.setSize(1,1,false)
    this.renderer.dispose()
  }
}
