// Cold and warm performance estimates. Run with a single browser process.
// Use Q=0, 1 or 2, W=width, optional SAMPLES=<n> to time real GPU readbacks.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const W=Number(process.env.W||836);
const {browser,page,errors}=await launch(W,Math.round(W*.577));
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  const args=process.argv.slice(2);
  for(const where of args.length?args:['terrace','bascom','lakeshore']){
    const result=await page.evaluate(async ({where,q,samples})=>{
      const {game:g,settings,atlas}=tour;
      const p=atlas.pins.find(a=>a.place.id===where).place;
      settings.quality=q;
      const r=g.renderer,gl=r.getContext(),mebibytes=b=>Math.round(b/104858)/10;
      function finish(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))}
      const start=performance.now();
      g.place(p);const submitted=performance.now()-start;
      finish();
      const cold=performance.now()-start;
      const renderStats={...r.info.render};
      const categories={},seen=new Set(),nodes=new Map();
      function inspect(root,name){
        let bytes=0,tris=0;
        const attr=a=>{
          if(!a||!a.array||seen.has(a.array.buffer))return;
          seen.add(a.array.buffer);bytes+=a.array.buffer.byteLength
        };
        root?.traverse(m=>{
          if(!m.geometry)return;
          if(!nodes.has(m))nodes.set(m,name);
          const geo=m.geometry;
          Object.values(geo.attributes).forEach(attr);attr(geo.index);attr(m.instanceColor);attr(m.instanceMatrix);
          tris+=(geo.index?.count||geo.attributes.position?.count||0)*(m.isInstancedMesh?m.count:1)/3
        });
        categories[name]??={tris:0,bytes:0};
        categories[name].bytes+=bytes;categories[name].tris+=tris;
      }
      for(const {node,lod} of g.stream.active.values())if(node)inspect(node,node.name[0]+lod);
      for(const {node} of g.stream.forests.values())inspect(node,'t2');
      inspect(g.terrace.root,'terrace');
      for(const obj of g.landscape.cells.values())if(obj)inspect(obj,'landscape');
      for(const obj of g.woodland.active.values())inspect(obj,'woodland');
      inspect(g.scene,'other');
      const groups=Object.fromEntries(Object.entries(categories).map(([k,v])=>[k,[mebibytes(v.bytes),Math.round(v.tris/1000)]]));
      const mib=mebibytes(Object.values(categories).reduce((sum,a)=>sum+a.bytes,0));
      const frames=[];
      for(let i=0;i<samples;i++){
        const t=performance.now();
        g.render(.016);finish();frames.push(Math.round(performance.now()-t))
      }
      const subTotals={};
      for(const [k,node] of nodes){
        const orig=k.onBeforeRender;
        k.onBeforeRender=function(...args){
          const g=this.geometry,v=subTotals[node]??=[0,0];
          v[0]++;v[1]+=(g.index?.count||g.attributes.position.count)*(this.isInstancedMesh?this.count:1)/3;
          this.onBeforeRender=orig;orig.apply(this,args)
        }
      }
      r.info.reset();r.render(g.scene,g.camera);finish();
      for(const v of Object.values(subTotals))v[1]=Math.round(v[1]);
      return {where,cold:Math.round(cold),submitted:Math.round(submitted),frames,renderStats,groups,mib,
        draw:{...r.info.render},subTotals,mem:{...r.info.memory},error:gl.getError()}
    },{where,q:process.env.Q||'auto',samples:Number(process.env.SAMPLES||'2')});
    assert.equal(result.error,0);console.log(JSON.stringify(result))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
