import * as T from 'three';

// Three's default bounding spheres can extend far behind narrow facades.
// Only touch the world-space, static building partitions during the eye
// pass. The sun, water, probes and ray scene need off-screen casters.
export class DistrictView{
  constructor(){
    this.frustum=new T.Frustum();this.vp=new T.Matrix4();
    this.hidden=[];this.bounds=new WeakMap();
    this.check=o=>{
      if(!o.isMesh||!o.visible||!o.frustumCulled||o.isInstancedMesh)return;
      const g=o.geometry;
      let box=this.bounds.get(g);
      if(!box){
        if(!g.boundingBox)g.computeBoundingBox();
        // Include wall collapse, sign and flag vertex displacement.
        box=g.boundingBox.clone().expandByScalar(.52);
        this.bounds.set(g,box)
      }
      if(!this.frustum.intersectsBox(box)){
        this.hidden.push(o);o.visible=false
      }
    }
  }
  draw(renderer,scene,cam,stream){
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    try{
      if(stream)for(const [id,group] of stream.active){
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
