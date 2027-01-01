import * as T from 'three';
import {nativeKernels} from './walk-bridge.js';

// The box table belongs to the module, not the renderer. A device change
// or an embedded second view can reuse the same WASM instance.
const owners=new WeakMap(),broken=new WeakSet();

// Three's default bounding spheres can extend far behind narrow facades.
// Only touch the world-space, static building partitions during the eye
// pass. The sun, water, probes and ray scene need off-screen casters.
export class DistrictView{
  constructor(){
    this.frustum=new T.Frustum();this.vp=new T.Matrix4();
    this.hidden=[];this.bounds=new WeakMap();
    this.check=o=>{
      if(!o.isMesh||!o.visible||!o.frustumCulled||o.isInstancedMesh)return;
      if(!this.frustum.intersectsBox(this.box(o.geometry))){
        this.hidden.push(o);o.visible=false
      }
    }
  }
  box(g){
    let box=this.bounds.get(g);
    if(!box){
      if(!g.boundingBox)g.computeBoundingBox();
      // Include wall collapse, sign and flag vertex displacement.
      box=g.boundingBox.clone().expandByScalar(.52);
      this.bounds.set(g,box)
    }
    return box
  }
  prepare(stream,wasm){
    // WorldStream exports either one mesh or a flat group of static
    // partitions. State such as visibility and culling still changes.
    const meshes=[];
    for(const [id,group] of stream.active){
      if(id[0]!=='b'||!group.node)continue;
      const node=group.node;
      if(node.isMesh&&!node.children.length)meshes.push(node);
      else if(!node.isMesh&&node.children.every(m=>m.isMesh&&!m.children.length)){
        for(const m of node.children)meshes.push(m)
      }else return;
    }
    if(meshes.length<32||meshes.length>65536)return;
    owners.delete(wasm.memory);
    const base=wasm.district_boxes(meshes.length);
    const buffer=wasm.memory.buffer,data=new Float64Array(buffer,base,meshes.length*6);
    for(let i=0;i<meshes.length;i++){
      const box=this.box(meshes[i].geometry);
      box.min.toArray(data,i*6);box.max.toArray(data,i*6+3)
    }
    const state=this.state={meshes,version:stream.blockVersion,stream,token:{}};
    owners.set(wasm.memory,state.token);
    return state
  }
  cull(stream,wasm){
    if(!wasm?.district_boxes||stream.blockVersion===undefined||broken.has(wasm))return false;
    try{
      let state=this.state;
      if(state?.stream!==stream||state.version!==stream.blockVersion||owners.get(wasm.memory)!==state.token){
        this.state=null;
        state=this.prepare(stream,wasm);
        if(!state)return false
      }
      const {meshes}=state;
      if(state.planes?.buffer!==wasm.memory.buffer)
        state.planes=new Float64Array(wasm.memory.buffer,wasm.district_planes(),24);
      for(let i=0;i<6;i++){
        const p=this.frustum.planes[i];
        p.normal.toArray(state.planes,4*i);
        state.planes[4*i+3]=p.constant
      }
      const ptr=wasm.district_hidden(),memory=wasm.memory.buffer;
      if(state.ids?.buffer!==memory||state.ids.byteOffset!==ptr)
        state.ids=new Uint32Array(memory,ptr,meshes.length+1);
      const ids=state.ids;
      if(ids[0]>meshes.length)throw Error('Invalid rejection count');
      // Do not change any visibility until the complete list is valid.
      for(let i=1;i<=ids[0];i++){
        const m=meshes[ids[i]];
        if(m.visible&&m.frustumCulled&&!m.isInstancedMesh&&
          (!m.parent||m.parent.isScene||m.parent.visible))this.hidden.push(m)
      }
      for(const m of this.hidden)m.visible=false;
      return true
    }catch{
      this.hidden.length=0;owners.delete(wasm.memory);broken.add(wasm);
      return false
    }
  }
  draw(renderer,scene,cam,stream,wasm=nativeKernels('districtView')){
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    try{
      if(stream&&!this.cull(stream,wasm))for(const [id,group] of stream.active){
        if(id[0]==='b'&&group.node?.visible)group.node.traverseVisible(this.check)
      }
      this.rejected=this.hidden.length;
      renderer.render(scene,cam)
    }finally{
      for(const o of this.hidden)o.visible=true;
      this.hidden.length=0
    }
  }
}
