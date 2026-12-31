// Capture the game camera at walkable spots, with visitors in place.
// URL=http://localhost:5174/ OUT=... node tests/indoor-photo.mjs
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
import {pose} from '../src/rathskeller-plan.js';

const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
for(const [key,value] of Object.entries({
  inside:'union',mode:'walk',start:'rathskeller',quality:'high',rt:'off',light:process.env.SKY||'morning'
}))url.searchParams.set(key,value);
process.env.URL=url.href;
const {browser,page,errors,key}=await launch(Number(process.env.WIDTH)||1504,Number(process.env.HEIGHT)||872);
const dir=process.env.OUT||'../scratch',tag=process.env.TAG||'';
mkdirSync(dir,{recursive:true});
try{
  await page.click('#play');
  await page.waitForFunction(()=>window.tour?.game?.interior?.id===1&&tour.view()==='game',null,{timeout:100000});
  await key('p');
  await page.waitForFunction(()=>tour.view()==='photo');
  const spots={
    rathskeller:pose(0,10.914,0,3),lakeview:pose(16.74,-20.3616,89.6333,-1),
    stiftskeller:pose(-11.437,5.192,230,-2),windows:pose(27.176,-23.611,353,4)
  };
  for(const [name,spot] of Object.entries(spots)){
    if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
    const {pixels,stats}=await page.evaluate(({spot,focus})=>{
      const {player,game:g}=tour;
      if(!player.enter(g.interior,spot))throw Error('Camera touches furniture');
      g.optics.temporal.reset();
      g.focus=focus?{x:.5,y:.5}:null;
      for(let i=0;i<4;i++)g.render(0,{photo:true,force:i===0});
      g.render(0,{photo:true,save:true});
      const p=g.camera.projectionMatrix.elements;
      const u=g.optics.u.plane.value;
      if(Math.max(Math.abs(p[0]*u.x-1),Math.abs(p[5]*u.y-1))>1e-5)throw Error('Wrong focus plane');
      const stats={...g.renderer.info.render,error:g.renderer.getContext().getError()};
      return {stats,pixels:g.canvas.toDataURL('image/jpeg',.958).split(',')[1]}
    },{spot,focus:process.env.LENS==='1'});
    assert.equal(stats.error,0);
    assert.deepEqual(errors,[]);
    writeFileSync(dir+'/'+tag+name+'.jpg',Buffer.from(pixels,'base64'));
    console.log(name,stats.calls,stats.triangles)
  }
}finally{await browser.close()}
