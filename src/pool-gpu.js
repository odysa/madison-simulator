// Generated from pool-art-table, pool-art-balls and pool-art-shot using naga-wasi-cli 0.1.0.
// Pipeline IDs 0–5 correspond to table, ball shadows, balls, cue, cue shadow and guide.
// Use the campus WebGPURenderer's initialized device and texture cache.
// The pool shaders output display-space colour directly, just like GLSL.
import * as T from 'three'
const sources=import.meta.env?.MODE==='campus'?import.meta.glob('./pool-gpu/*.wgsl',{query:'?raw',import:'default',eager:true}):null
export class PoolGPU {
  constructor(canvas){
    this.canvas=canvas
    this.renderer=document.querySelector('#game').campusBackend.renderer
    this.device=this.renderer.backend.device
    this.format=navigator.gpu.getPreferredCanvasFormat()
    this.ctx=canvas.getContext('webgpu')
    this.ctx.configure({device:this.device,format:this.format,alphaMode:'opaque',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST})
    this.buffers=new Map()
    this.draws=new Map()
    this.pipelines=[]
    this.matrix=new T.Matrix4()
  }
  setSize(width,height){
    this.canvas.width=width;this.canvas.height=height
    this.plate?.destroy();this.depth?.destroy()
    const size=[width,height]
    this.plate=this.device.createTexture({size,format:this.format,
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC})
    this.depth=this.device.createTexture({size,format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT})
  }
  buffer(key,data,usage,update){
    let buffer=this.buffers.get(key)
    if(!buffer){
      buffer=this.device.createBuffer({size:(data.byteLength+3)&~3,usage:usage|GPUBufferUsage.COPY_DST})
      this.buffers.set(key,buffer)
      update=true
    }
    if(update){
      if(data.byteLength%4){
        const bytes=new Uint8Array(buffer.size)
        bytes.set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength))
        data=bytes
      }
      this.device.queue.writeBuffer(buffer,0,data)
    }
    return buffer
  }
  pipeline(id,attributes){
    if(this.pipelines[id])return this.pipelines[id]
    const module=stage=>this.device.createShaderModule({code:sources['./pool-gpu/'+id+'.'+stage+'.wgsl']})
    const buffers=attributes.map((attr,i)=>({
      arrayStride:attr.itemSize*4,stepMode:i<2?'vertex':'instance',
      attributes:Array.from({length:attr.itemSize===16?4:1},(_,k)=>({
        shaderLocation:i+k,offset:k*16,format:i<2?'float32x3':'float32x4'}))
    }))
    const blend=id?{color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
      alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}}:undefined
    return this.pipelines[id]=this.device.createRenderPipeline({
      layout:'auto',vertex:{module:module('vert'),buffers},
      fragment:{module:module('frag'),targets:[{format:this.format,blend}]},
      primitive:{cullMode:id?'back':'none'},
      depthStencil:id?undefined:{format:'depth24plus',depthCompare:'less-equal',depthWriteEnabled:true}
    })
  }
  draw(pass,mesh,id){
    if(!mesh.visible||mesh.count===0)return
    const {geometry:g,material}=mesh,a=g.attributes,u=material.uniforms
    const attrs=[a.position,a.normal]
    if(id===1||id===2)attrs.push(a.data,a.closeBy,mesh.instanceMatrix)
    if(id===5)attrs.push(a.ends,a.style)
    const pipeline=this.pipeline(id,attrs)
    let state=this.draws.get(mesh)
    if(!state){
      const values=new Float32Array(48)
      u.bed?.value.toArray(values,32)
      u.corner?.value.toArray(values,36)
      u.side?.value.toArray(values,40)
      const buffer=this.buffer(mesh,values,GPUBufferUsage.UNIFORM)
      const entries=[{binding:0,resource:{buffer}}]
      const texture=id===0?u.tooth.value:id===2?u.digits.value:null
      if(texture){
        this.renderer.initTexture(texture)
        const gpu=this.renderer.backend.get(texture).texture
        const wrap=id?'clamp-to-edge':'repeat'
        entries.push({binding:1,resource:gpu.createView()},
          {binding:2,resource:this.device.createSampler({addressModeU:wrap,addressModeV:wrap,
            magFilter:'linear',minFilter:'linear',mipmapFilter:'linear'})})
      }
      state={values,buffer,group:this.device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries})}
      this.draws.set(mesh,state)
    }
    this.matrix.toArray(state.values)
    mesh.updateMatrixWorld()
    mesh.matrixWorld.toArray(state.values,16)
    state.values[44]=(u.finish??u.opacity??u.stroke)?.value??0
    this.device.queue.writeBuffer(state.buffer,0,state.values)
    pass.setPipeline(pipeline)
    pass.setBindGroup(0,state.group)
    attrs.forEach((attr,i)=>pass.setVertexBuffer(i,this.buffer(attr,attr.array,GPUBufferUsage.VERTEX,i>=2)))
    if(g.index){
      pass.setIndexBuffer(this.buffer(g.index,g.index.array,GPUBufferUsage.INDEX),g.index.array.BYTES_PER_ELEMENT===2?'uint16':'uint32')
      pass.drawIndexed(g.index.count,mesh.count??1)
    }else pass.draw(a.position.count)
  }
  paint(view){
    const {camera,table,scene}=view
    camera.updateMatrixWorld()
    this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const encoder=this.device.createCommandEncoder()
    if(view.dirty){
      const pass=encoder.beginRenderPass({colorAttachments:[{view:this.plate.createView(),loadOp:'clear',storeOp:'store'}],
        depthStencilAttachment:{view:this.depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}})
      for(const mesh of table.scene.children)this.draw(pass,mesh,0)
      pass.end()
      view.dirty=false
    }
    const texture=this.ctx.getCurrentTexture()
    encoder.copyTextureToTexture({texture:this.plate},{texture},[texture.width,texture.height])
    const pass=encoder.beginRenderPass({colorAttachments:[{view:texture.createView(),loadOp:'load',storeOp:'store'}]})
    for(const mesh of scene.children.sort((a,b)=>a.renderOrder-b.renderOrder))
      this.draw(pass,mesh,[0,1,5,0,2,4,3][mesh.renderOrder])
    pass.end()
    this.device.queue.submit([encoder.finish()])
  }
  dispose(){
    this.ctx.unconfigure()
    this.depth?.destroy();this.plate?.destroy()
    for(const b of this.buffers.values())b.destroy()
    this.buffers.clear();this.draws.clear()
  }
}
