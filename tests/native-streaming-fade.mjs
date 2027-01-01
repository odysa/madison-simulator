// Streaming fade regression for everything beyond vegetation, on both
// renderers: loose fallen leaves grow in before their 16 m cells stream,
// street furniture and bus stop signs dissolve before their cell edges,
// pedestrian accessories and fallback figures follow the person's fade,
// and buses dissolve with the same screen-space dither as cars.
// node tests/native-streaming-fade.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {world,light} from './bus-near.mjs';
import {Street,streetReach} from '../src/street.js';
import {stopSignMaterial,stopSignReach} from '../src/bus-stops.js';
import {finish,fadingFinish} from '../src/life-enamel.js';
import {fallMaterial} from '../src/leaf-fall.js';
import {detailsWGSL} from '../src/native-details.js';
import {classify,surfaceWGSL} from '../src/native-surface.js';
import {sceneWGSL} from '../src/native-shader.js';

const source=f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8');
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const near=(a,b,e=1e-3)=>assert(Math.abs(a-b)<e,`${a} != ${b}`);

// 1. Loose fallen leaves (Landscape layer 1). Cells are requested out to
// 19 / 31 m and re-planned only after 2.45 m of travel.
{
  const landscape=source('landscape.js');
  assert.match(landscape,/const loose=q===0\?19:31/);
  assert.match(landscape,/Math\.hypot\(x-this\.plantX,z-this\.plantZ\)>=2\.45/);
  const reach=q=>q<.5?16.5:28.5;
  for(const [q,radius] of [[0,19],[1,31],[2,31]])assert(reach(q)<=radius-2.45,'leaf fade must end inside the resident radius');
  const {blade,shadow}=fallMaterial({u:{}},{uniforms:{}});
  for(const m of [blade,shadow]){
    assert.match(m.vertexShader,/uniform float time,highQuality;/);
    assert.match(m.vertexShader,/float reach=highQuality<\.5\?16\.5:28\.5;\s*len\*=1\.-smoothstep\(reach-7\.,reach,d\);/);
    assert.match(m.vertexShader,/len\*=1\.-smoothstep\(5\.31,9\.53,d\);/);
    assert.match(m.vertexShader,/if\(len<\.001\)\{gl_Position=vec4\(2\.,2\.,2\.,1\.\);return;\}/);
  }
  assert.match(detailsWGSL,/let reach=select\(28\.5,16\.5,frame\.lawnInfo\.w<\.5\);\s*size\*=1\.-smoothstep\(reach-7\.,reach,d\);/);
  assert.match(detailsWGSL,/if\(a\.dye\.w>1\.\)\{size\*=1\.-smoothstep\(5\.31,9\.53,d\);\}/);
  // Balanced: full at 21.5 m, half at 25 m, gone at 28.5 m.
  const leaf=(q,d)=>1-smooth(reach(q)-7,reach(q),d);
  near(leaf(1,21.5),1);near(leaf(1,25),.5);near(leaf(1,28.5),0);
  near(leaf(0,9.5),1);near(leaf(0,13),.5);near(leaf(0,16.5),0);
  blade.dispose();shadow.dispose()
}

// 2. Street furniture radii: the level / keep edges minus the 8 m re-rank.
assert.deepEqual(streetReach(0),{keep:102,detail:40});
assert.deepEqual(streetReach(1),{keep:168,detail:68});
assert.deepEqual(streetReach(2),{keep:207,detail:68});

// 3. The fading twins share the street program and every uniform object.
{
  const base=finish({u:{time:{value:0}}}),twin=fadingFinish(base);
  assert.equal(twin.vertexShader,base.vertexShader);
  assert.equal(twin.fragmentShader,base.fragmentShader);
  assert.equal(twin.side,base.side);
  for(const k of Object.keys(base.uniforms))if(k!=='propFade')assert.equal(twin.uniforms[k],base.uniforms[k],k);
  assert.notEqual(twin.uniforms.propFade,base.uniforms.propFade);
  assert.equal(base.uniforms.propFade.value,0);
  assert.match(base.fragmentShader,/uniform float propFade;/);
  assert.match(base.fragmentShader,/float reach=1\.-smoothstep\(propFade-12\.,propFade,distance\(cameraPosition\.xz,vP\.xz\)\);\s*if\(reach<\.998&&hash12\(floor\(gl_FragCoord\.xy\)\)>reach\)discard;/);
  // WebGPU: kind 28 forwards the radius into fade.x and applies the same curve and hash.
  const geo=new T.BoxGeometry();
  twin.uniforms.propFade.value=68;
  const info=classify(twin,geo,new T.Mesh(geo,twin));
  assert.equal(info.kind,28);assert.equal(info.prop,68);
  assert.equal(classify(base,geo,new T.Mesh(geo,base)).prop,0);
  assert.match(source('native-renderer.js'),/data\[k\+28\]=info\.kind===28\|\|info\.kind===10\?info\.prop\|\|0:/);
  assert.match(sceneWGSL,/if\(obj\.fade\.x!=0\.\)\{\s*if\(obj\.params\.x==28\.\|\|obj\.params\.x==10\.\)\{[\s\S]*?let reach=1\.-smoothstep\(obj\.fade\.x-12\.,obj\.fade\.x,distance\(frame\.eyeTime\.xz,i\.world\.xz\)\);\s*if\(reach<\.998&&campusHash\(floor\(i\.pos\.xy\)\)>reach\)\{discard;/);
  geo.dispose();base.dispose();twin.dispose()
}

// 4. Bus stop signs (kind 10): fade before the 9 m streaming re-check.
{
  assert.equal(stopSignReach(0),101);
  assert.equal(stopSignReach(1),167);
  assert.equal(stopSignReach(2),221);
  const mat=stopSignMaterial({u:{}},null);
  assert.equal(mat.uniforms.propFade.value,0);
  assert.match(mat.fragmentShader,/uniform float propFade;/);
  assert.match(mat.fragmentShader,/float reach=1\.-smoothstep\(propFade-12\.,propFade,distance\(cameraPosition\.xz,vP\.xz\)\);\s*if\(reach<\.998&&hash12\(floor\(gl_FragCoord\.xy\)\)>reach\)discard;/);
  mat.uniforms.propFade.value=167;
  const geo=new T.BoxGeometry();
  const info=classify(mat,geo,new T.Mesh(geo,mat));
  assert.equal(info.kind,10);assert.equal(info.prop,167);
  const way=new T.ShaderMaterial({uniforms:{signs:{value:null}}});
  assert.equal(classify(way,geo,new T.Mesh(geo,way)).prop,0);
  geo.dispose();mat.dispose();way.dispose()
}

// 5. Pedestrian accessories & fallback figures (kind 14) and buses (kind 9)
// dissolve on WebGPU just like WebGL 2.
{
  const geo=new T.BoxGeometry();
  geo.setAttribute('joint',new T.BufferAttribute(new Float32Array(geo.attributes.position.count),1));
  const mat=new T.ShaderMaterial({uniforms:{alpha:{value:.35}}});
  const info=classify(mat,geo,new T.Mesh(geo,mat));
  assert.equal(info.kind,14);near(info.extra[3],.65);
  const opaque=new T.ShaderMaterial({uniforms:{}});
  assert.equal(classify(opaque,geo,new T.Mesh(geo,opaque)).extra[3],0);
  const full=new T.ShaderMaterial({uniforms:{alpha:{value:1}}});
  assert.equal(classify(full,geo,new T.Mesh(geo,full)).extra[3],0);
  full.dispose();
  assert.match(sceneWGSL,/else if\(obj\.params\.x==14\.\)\{[\s\S]*?let alpha=1\.-obj\.fade\.x;\s*if\(alpha<\.998&&campusHash\(floor\(i\.pos\.xy\)\)>alpha\)\{discard;/);
  assert.match(source('life-surface.js'),/if\(alpha<\.998&&hash12\(gl_FragCoord\.xy\)>alpha\)discard;/);
  // Buses and cars share the same dither discard on WebGPU (no !bus exemption).
  assert.match(surfaceWGSL,/let bus=obj\.coach\.y>0\.;\s*if\(obj\.ride\.z<\.998&&campusHash\(floor\(i\.pos\.xy\)\)>obj\.ride\.z\)\{discard;\}/);
  assert.doesNotMatch(surfaceWGSL,/!bus&&obj\.ride\.z/);
  geo.dispose();mat.dispose();opaque.dispose()
}

// 6. Live streaming: small props only ever draw with the detail twin, the
// rest with the keep twin, and everything within each radius is resident
// for any eye up to 8 m from the last re-rank.
{
  const street=new Street(new T.Scene(),world,light);
  const small=new Set(['car','bench','waste_basket','bicycle_parking','bicycle_rental','picnic_table']);
  for(const [q,x,z] of [[1,62,207],[0,62,207],[2,-7,400],[1,-226,198]]){
    street.x=Infinity;street.update(x,z,q,0);
    const reach=streetReach(q);
    assert.equal(street.fades.keep.uniforms.propFade.value,reach.keep);
    assert.equal(street.fades.detail.uniforms.propFade.value,reach.detail);
    let details=0;
    for(const {mesh,lod,items} of street.visible.values()){
      if(!mesh)continue;
      const parts=[mesh,...mesh.children].filter(o=>o.isMesh&&o.material.uniforms?.campusSignals);
      for(const o of parts)assert(o.material===street.fades.keep||o.material===street.fades.detail);
      const detail=parts.filter(o=>o.material===street.fades.detail);
      const any=items.some(o=>small.has(o.kind)||o.musicSeat);
      assert.equal(detail.length,lod<2&&any?1:0);
      details+=detail.length
    }
    assert(details>0,'expected street detail props near '+[x,z]);
    for(const [key,items] of street.tiles.cells){
      for(const o of items){
        if(!(small.has(o.kind)||o.musicSeat))continue;
        // Worst case: the eye has since moved 8 m straight toward the prop.
        const d=Math.hypot(o.x-x,o.z-z)-8;
        if(d>=reach.detail)continue;
        const entry=street.visible.get(key);
        assert(entry&&entry.lod<2,`detail prop at ${d.toFixed(1)} m is not resident`)
      }
    }
  }
  // Balanced curves: full at 56 / 156 m, gone at 68 / 168 m.
  const fade=(end,d)=>1-smooth(end-12,end,d);
  near(fade(68,56),1);near(fade(68,62),.5);near(fade(68,68),0);
  near(fade(168,156),1);near(fade(168,162),.5);near(fade(168,168),0)
}
console.log('Streaming fade curves for leaves, street furniture, signs, people and buses match on WebGL 2 and WebGPU');
