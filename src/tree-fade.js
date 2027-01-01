import {release} from './mesh.js';

// Keep the branch and billboard samples complementary. Evaluate the full
// material before testing coverage, so a thinning edge cannot invalidate
// implicit texture gradients. This is the same mask as native-shader.js.
export function treeMaterial(m){
  m.uniforms={...m.uniforms,treeCoverage:{value:0}};
  m.fragmentShader=m.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/,'void shadeTree(){')+`
uniform float treeCoverage;
void main(){
  shadeTree();
  if(treeCoverage!=0.){
    float threshold=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    if((threshold<abs(treeCoverage)-1.)!=(treeCoverage>0.))discard;
  }
}`;
  return m
}

function coverage(material,value){
  const u=material.uniforms?.treeCoverage;
  if(u){
    u.value=value;
    material.uniformsNeedUpdate=true
  }
}
function bind(node,phase,cleanup){
  function visit(o){
    // A close tree can acquire instanced leaves after a camera turn.
    if(o.isGroup&&o.userData.detail){
      const add=e=>visit(e.child);
      o.addEventListener('childadded',add);
      cleanup.push(()=>o.removeEventListener('childadded',add))
    }
    if(!o.isMesh)return;
    const before=o.onBeforeRender,after=o.onAfterRender,layers=o.layers.mask;
    // Keep only the incoming tree in cached shadow maps. WebGPU reads the
    // phase on the mesh directly, without running WebGL view trimming.
    if(phase.value<0)o.layers.disable(1);
    o.userData.treePhase=phase;
    o.onBeforeRender=function(renderer,scene,camera,g,m,group){
      before.call(this,renderer,scene,camera,g,m,group);
      coverage(m,phase.value)
    };
    o.onAfterRender=function(renderer,scene,camera,g,m,group){
      coverage(m,0);
      after.call(this,renderer,scene,camera,g,m,group)
    };
    cleanup.push(()=>{
      delete o.userData.treePhase;
      o.layers.mask=layers;
      o.onBeforeRender=before;o.onAfterRender=after
    })
  }
  node.traverse(visit)
}

export class TreeFades{
  constructor(){this.pending=new Map()}
  start(id,oldNode,newNode,merge){
    const out={value:-1},into={value:1},cleanup=[];
    bind(oldNode,out,cleanup);
    bind(newNode,into,cleanup);
    this.pending.set(id,{out,into,cleanup,oldNode,merge,elapsed:0})
  }
  finish(id,rejoin=true){
    const entry=this.pending.get(id);
    if(!entry)return;
    this.pending.delete(id);
    for(const restore of entry.cleanup)restore();
    release(entry.oldNode);
    if(rejoin)entry.merge?.()
  }
  update(dt){
    for(const [id,f] of this.pending){
      f.elapsed+=dt;
      const t=f.elapsed/.42;
      if(t>=1)this.finish(id);
      else{
        f.into.value=1+t*t*(3-2*t);
        f.out.value=-f.into.value
      }
    }
  }
  clear(rejoin=true){for(const id of this.pending.keys())this.finish(id,rejoin)}
}
