// Compile and link all ray passes with their actual vertex and fragment
// shaders. A WebGL 2 implementation may expose only 16 fragment samplers.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const {browser,page,errors}=await launch(384,216,!!process.env.MOBILE);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  const programs=await page.evaluate(async()=>{
    const {facadeMaterial}=await import('/src/landmark-surfaces.js');
    const {trafficFinish}=await import('/src/life-traffic-surface.js');
    const {distantFacade}=await import('/src/landmark-distance.js');
    const {game:g}=tour;
    const {optics:o,renderer:r}=g;
    const gl=r.getContext();
    const glass=facadeMaterial(g.light,g.world);
    const lake=g.weather.water.material,chairs=g.terrace.paint;
    const car=trafficFinish({})[0];
    const mats={
      boat:g.kayak.mat,traceBoat:o.reflections.shader(g.kayak.mat,'gear'),
      car,traceCar:o.reflections.shader(car,'traffic'),
      panes:glass,lake,chairs,
      simpleGlass:distantFacade(g.light,true,glass.uniforms.letterMask.value),
      masonry:distantFacade(g.light,false,null),
      traceGlass:o.reflections.shader(glass,'glass'),
      traceLake:o.reflections.shader(lake,'water'),
      traceChairs:o.reflections.shader(chairs,'enamel'),
      indirect:o.rays.trace,denoise:o.rays.filter,finish:o.localFinish,compact:o.final
    };
    const stats={};
    for(const [name,m] of Object.entries(mats)){
      o.layer.material=m;
      await r.compileAsync(o.pass,o.flat);
      const handle=r.properties.get(m).currentProgram;
      if(!handle)throw Error(name+' was skipped');
      const p=handle.program;
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(name+' '+gl.getProgramInfoLog(p)+' '+gl.getShaderInfoLog(handle.vertexShader)+' '+gl.getShaderInfoLog(handle.fragmentShader));
      let units=0;
      for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
        const u=gl.getActiveUniform(p,i);
        if([gl.SAMPLER_2D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_2D_SHADOW,gl.SAMPLER_CUBE,gl.SAMPLER_3D].includes(u.type))units+=u.size
      }
      stats[name]=units
    }
    if(gl.getError())throw Error('WebGL error while linking');
    return stats
  });
  console.log('Samplers',JSON.stringify(programs));
  assert.equal(Object.keys(programs).length,16);
  assert(programs.simpleGlass<programs.panes);
  for(const [name,n] of Object.entries(programs)){
    assert(n>0&&n<=16,name+' uses '+n+' texture units (WebGL 2 portable maximum 16)')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
