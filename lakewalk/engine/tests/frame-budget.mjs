// Measure actual buffer submissions, including instanced geometry, LOD
// ranges, the small shadow pass and the lake mirror. GPU waits make time
// comparisons local to the same test computer and viewport.
import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';

const phone=process.env.MOBILE==='1';
const {browser,page,errors}=await launch(+process.env.WIDTH||850,+process.env.HEIGHT||490,phone);
const path=process.env.OUT||'../scratch',tag=process.env.TAG||'budget-';
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:70000});
  for(const id of process.argv.length>2?process.argv.slice(2):['terrace','lakeshore','bascom','redgym']){
    const report=await page.evaluate(({id,q,n})=>{
      const {game:g,settings,atlas}=tour;
      settings.quality=q;
      const p=atlas.pins.find(v=>v.place.id===id).place;
      const r=g.renderer,gl=r.getContext(),s=g.scene,old=r.renderBufferDirect;
      const pixel=new Uint8Array(4);
      const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const start=performance.now();
      g.place(p);flush();
      const startup=performance.now()-start;
      const layers=new Map([...g.landscape.cells].map(([key,o])=>[o,['Beds','Litter','Grass','Drifts'][+key[2]]]));
      const stream=new Map([...g.stream.active].map(([key,m])=>[m.node,key[0]+m.lod]));
      const roots=new Map();
      for(const [k,item] of Object.entries(g)){
        if(!item||typeof item!=='object'||k==='scene')continue;
        for(const o of Object.values(item))if(o?.isObject3D&&o.parent===s)roots.set(o,k)
      }
      const which=o=>{
        while(o.parent&&o.parent!==s)o=o.parent;
        if(layers.has(o))return layers.get(o);
        if(stream.has(o))return stream.get(o);
        if(o.name?.startsWith('Tree line'))return 'skyline';
        return roots.get(o)||o.name||'misc'
      };
      const byType={},byPass={},samples=[];
      const add=(group,key,n)=>{
        const entry=group[key]??={calls:0,triangles:0};
        entry.calls++;entry.triangles+=n
      };
      function paint(camera,scene,geo,mat,o,batch){
        const t=r.info.render.triangles;
        old.call(this,camera,scene,geo,mat,o,batch);
        const triangles=r.info.render.triangles-t;
        const pass=camera===g.camera?'world':scene===g.optics.pass?'post':camera.isOrthographicCamera?'shadow':scene===s?'mirror':'other';
        add(byPass,pass,triangles);
        if(pass==='world')add(byType,which(o),triangles)
      }
      r.renderBufferDirect=paint;
      try{
        for(let i=0;i<n;i++){
          const a=performance.now();
          g.render(1/60);
          const b=performance.now();
          flush();
          samples.push({submit:b-a,elapsed:performance.now()-a,triangles:r.info.render.triangles,calls:r.info.render.calls})
        }
      }finally{r.renderBufferDirect=old}
      for(const group of [byPass,byType])for(const v of Object.values(group)){
        v.triangles=Math.round(v.triangles/n);v.calls=+(v.calls/n).toFixed(1)
      }
      return {startup,samples,id,q,gpuError:gl.getError(),byPass,byType,memory:{...r.info.memory},
        size:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
    },{id,q:process.env.Q||'2',n:+process.env.N||2});
    assert.equal(report.gpuError,0);assert.deepEqual(errors,[]);
    assert(report.byPass.world.triangles>10000);
    const rank=Object.entries(report.byType).sort(([k,a],[l,b])=>b.triangles-a.triangles);
    writeFileSync(path+'/'+tag+id+'.json',JSON.stringify(report,null,2));
    console.log(id,report.size.join('×'),'triangles',report.byPass.world.triangles,'draws',report.byPass.world.calls,
      'ms',report.samples.map(a=>Math.round(a.elapsed)).join('/'));
    console.log(rank.slice(0,10).map(([k,v])=>k+' '+v.triangles).join(' | '))
  }
}finally{await browser.close()}
