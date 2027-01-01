import {release} from './mesh.js';

// Buildings and terrain change topology between levels. Screen-door masks
// keep exactly one representation per covered sample with depth writes on.
// Apply after shading so gradients and texture LOD stay well defined.
function mask(shader){
  shader.fragmentShader=shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/,'void shadeLevel(){')+`
uniform float levelCoverage;
void main(){
  shadeLevel();
  if(levelCoverage!=0.){
    float threshold=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    bool incoming=levelCoverage>0.;
    if((threshold<abs(levelCoverage)-1.)!=incoming)discard;
  }
}`;
}
export function enableFade(m){
  m.uniforms={...m.uniforms,levelCoverage:{value:0}};
  m.onBeforeCompile=mask;
  return m
}

function bind(root,sign,state,cleanup){
  root.traverse(o=>{
    if(!o.isMesh||!o.material?.uniforms?.levelCoverage)return;
    const before=o.onBeforeRender,after=o.onAfterRender,layers=o.layers.mask;
    const hadBefore=Object.hasOwn(o,'onBeforeRender'),hadAfter=Object.hasOwn(o,'onAfterRender');
    // Only the new representation casts. Shadow atlases are cached across
    // many frames and must not capture a transient dither or doubled facade.
    if(sign<0)o.layers.disable(1);
    function set(material,value){
      const coverage=material.uniforms?.levelCoverage;
      if(coverage){
        coverage.value=value;
        const blend=material.uniforms.wallBlend;
        if(blend)blend.value=value&&state.band?.finer===sign?(sign>0?1-state.t:state.t):0;
        material.uniformsNeedUpdate=true
      }
    }
    o.onBeforeRender=function(...args){
      before.apply(this,args);
      set(args[4],sign*(1+state.t));
    };
    o.onAfterRender=function(...args){
      set(args[4],0);
      after.apply(this,args);
    };
    cleanup.push(()=>{
      o.layers.mask=layers;
      if(hadBefore)o.onBeforeRender=before;else delete o.onBeforeRender;
      if(hadAfter)o.onAfterRender=after;else delete o.onAfterRender
    })
  })
}

export class LevelFades{
  constructor(){this.pending=new Map()}
  canStart(kind){
    let slots=kind==='b'?1:2;
    for(const id of this.pending.keys())if(id[0]===kind&&--slots===0)return false;
    return true
  }
  start(id,oldNode,newNode,band){
    this.finish(id);
    newNode.userData.morphFrom?.(oldNode);
    const entry={elapsed:0,t:0,cleanup:[],oldNode,band};
    bind(oldNode,-1,entry,entry.cleanup);
    bind(newNode,1,entry,entry.cleanup);
    this.pending.set(id,entry)
  }
  finish(id){
    const entry=this.pending.get(id);
    if(!entry)return;
    this.pending.delete(id);
    for(const restore of entry.cleanup)restore();
    release(entry.oldNode);
  }
  update(dt,x,z){
    for(const [id,state] of this.pending){
      state.elapsed+=dt;
      const t=state.band?state.band.advance(x,z,state.elapsed,dt):state.elapsed/.42;
      if(t>=1)this.finish(id);
      else state.t=t*t*(3-2*t)
    }
  }
  clear(){for(const id of this.pending.keys())this.finish(id)}
}
