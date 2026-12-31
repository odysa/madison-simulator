import * as T from 'three/webgpu';

// Bind the same color/depth formats, camera layout and lighting as gameplay.
// Compile actual outdoor draw variants while the loading view owns the
// renderer. Never invoke draw callbacks that change the live LOD, visibility
// or instance ranges. We only borrow references, never their scene parents.
export function representatives(scene,camera){
  const stage=new T.Group();
  stage.matrixWorldAutoUpdate=false;
  const seen=new Set();
  const view=new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
    camera.coordinateSystem,camera.reversedDepth
  );
  scene.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.isSkinnedMesh||mesh.isInstancedMesh||mesh.isBatchedMesh||
      mesh.onBeforeRender!==T.Object3D.prototype.onBeforeRender||
      mesh.onAfterRender!==T.Object3D.prototype.onAfterRender||!mesh.layers.test(camera.layers))return;
    const g=mesh.geometry,m=mesh.material;
    if(!g?.attributes.position?.count||!m?.visible||!m.isShaderMaterial||!m.uniforms.sun||
      m.uniforms.cockpit||m.uniforms.expression||m.uniforms.bones)return;
    if(mesh.frustumCulled&&!view.intersectsObject(mesh))return;
    // Ground tiles have per-tile textures but a shared program. Pick just
    // one example of each shader, define set, depth and vertex layout.
    const attributes=Object.entries(g.attributes).map(([name,a])=>
      name+':'+a.itemSize+':'+a.array.constructor.name+':'+(+a.normalized));
    const key=[m.vertexShader,m.fragmentShader,JSON.stringify(m.defines),m.side,m.blending,m.transparent,
      m.depthWrite,m.depthTest,m.colorWrite,attributes,!!g.index].join('|');
    if(seen.has(key))return;
    seen.add(key);
    stage.children.push(mesh)
  });
  return stage
}

export async function compileCampus(optics,scene,camera,stats){
  const {renderer:r,image,light,sun,fill}=optics;
  if(!r.compileAsync)return;
  if(sun.parent!==scene)scene.add(sun,sun.target,fill);
  sun.position.copy(light.sun);
  scene.updateMatrixWorld();
  const eye=camera.clone();
  eye.userData.campusWarmup=true;
  eye.updateMatrixWorld();
  const stage=representatives(scene,eye);
  stats.representatives=stage.children.length;
  if(!stage.children.length)return;
  const previous=r.getRenderTarget();
  try{
    // The first shadow render hasn't run. Ensure comparison textures have
    // their actual attachment format before Three builds sampler layouts.
    for(const t of [light.target,light.distant?.target])if(t)r.initRenderTarget(t);
    r.setRenderTarget(image);
    await r.compileAsync(stage,eye,scene,event=>{stats.processed=event.loaded})
  }finally{
    stage.children.length=0;
    r.setRenderTarget(previous)
  }
}

// A failed optional compile leaves normal pipeline creation available.
// Start the independent post and compute work before streaming the first
// district. Let the render-graph compile finish before removing the loader.
export function warmupCampus(game,mode=new URLSearchParams(location.search).get('warmup')){
  const {optics:o,q,settings,software,rays,scene,camera}=game;
  if(mode==='0'||o.warmed===q)return;
  const start=performance.now();
  const stats={quality:q,failures:[],representatives:0,processed:0};
  if(window.__madverseRenderer)window.__madverseRenderer.warmup=stats;
  o.warmed=q;
  const safe=async work=>{
    try{await work()}catch(e){
      stats.failures.push(String(e));
      console.warn('WebGPU warmup skipped',e)
    }
  };
  const screen=safe(async()=>{
    const {width,height}=o.renderer.domElement;
    o.autoAA=q===0&&!software&&settings.quality==='auto';
    o.targets(width,height,q,false);
    const jobs=[o.post.warmup(o.samples)];
    if(rays.enabled)jobs.push(o.rays.warmup(),o.reflections.warmup());
    await Promise.all(jobs);
    stats.screenMs=performance.now()-start
  });
  return async()=>{
    const before=performance.now();
    if(mode==='1')await safe(()=>compileCampus(o,scene,camera,stats));
    await screen;
    stats.afterStreamMs=performance.now()-before;
    stats.totalMs=performance.now()-start
  }
}
