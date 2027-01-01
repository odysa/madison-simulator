// Simulate a driver rejecting only the high-detail building program.
// Visit two different districts without ever drawing an unlinked variant.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
const {page,browser,errors}=await launch(724,420,false,'webgl2');
try{
  const source=await (await page.request.get(new URL('/src/landmark-surfaces.js',page.url()).href)).text();
  const near="result.name='Stone, joinery and reflected trees';";
  assert(source.includes(near));
  await page.route('**/src/landmark-surfaces.js*',route=>route.fulfill({
    contentType:'text/javascript',
    body:source.replace(near,near+"result.fragmentShader+='\\n#error Test only\\n';")
  }));
  let warnings=0;
  page.on('console',m=>{if(m.text().includes('lighter building material'))warnings++});
  await page.reload();
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  for(const [step,id] of ['library','redgym'].entries()){
    const result=await page.evaluate(async({id,step})=>{
      const {game:g,settings}=tour;
      const {resolveDestination}=await import('/src/destinations.js');
      settings.quality=String(step);
      await g.arrive(resolveDestination(id));
      let count=0,parts=0;
      const mats=new Set();
      for(const [key,cell] of g.stream.active){
        if(!key.startsWith('b'))continue;
        count++;
        cell.node?.traverse(m=>{
          if(!m.isMesh)return;
          mats.add(m.material.name);
          if(m.userData.facades)throw Error('Software switch could restore the broken material');
          if(!cell.lod){
            if(m.material.name!=='Distant landmarks')throw Error('Missing near material');
            parts+=m.geometry.index.count/3
          }
        })
      }
      const gl=g.renderer.getContext();
      return {count,parts,mats:[...mats],err:gl.getError(),image:g.canvas.toDataURL('image/jpeg',.96)}
    },{id,step});
    const {image,...facts}=result;
    console.log(id,facts);
    writeFileSync((process.env.OUT||'../scratch')+'/'+(process.env.TAG||'basic-')+id+'.jpg',Buffer.from(image.split(',')[1],'base64'));
    assert.equal(facts.err,0);
    assert(facts.count>20&&facts.parts>30000);
    assert(facts.mats.includes('Distant landmarks'));
    assert(facts.mats.every(name=>name.startsWith('Distant ')));
    assert.equal(warnings,1);
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
