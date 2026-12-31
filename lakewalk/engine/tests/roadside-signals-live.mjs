// Signal photographs at controlled times on a running development game.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
const out=process.env.OUT||'../scratch/roadside';
mkdirSync(out,{recursive:true});
const {page,browser,start,errors}=await launch(+(process.env.WIDTH||830),+(process.env.HEIGHT||484));
const shots=[
  ['univ',-32,412.2,271,4,1.48,12],
  ['park',-47.5,427,359,5,1.42,12],
  ['john',-87,544.9,91,4,1.37,35],
  ['clear',-32,412.2,271,4,1.48,39],
  ['walk',-64.6,413.9,352,6,3.62,44],
  ['count',-64.6,413.9,352,6,3.62,51.8],
  ['stop',-64.6,413.9,352,6,3.62,12]
];
const names=process.argv.slice(2);
try{
  await start();
  await page.keyboard.press('Escape');
  const images=new Set();
  for(const [name,...values] of shots){
    if(names.length&&!names.includes(name))continue;
    const result=await page.evaluate(([x,z,yaw,pitch,zoom,time])=>{
      const {game,settings}=tour;
      settings.quality='1';
      game.time=time;
      game.place({x,z,yaw,pitch});
      game.render(0,{force:true,photo:true,zoom});
      // Project the three lens centres into the final colour buffer.
      // Read each independently of the phase logic to catch a swapped
      // light, an occluded face, or a reversed direction in the shader.
      const pixels=[];
      const canvas=game.renderer.domElement;
      if(zoom<2){
        const pole=x===-32?[-66,404]:x===-87?[-44.8,551.3]:[-42.6,404.2];
        const mast=game.life.street.tiles.get(...pole).find(o=>o.arm&&o.x===pole[0]&&o.z===pole[1]);
        const {a,arm}=mast,context=document.createElement('canvas');
        context.width=canvas.width;context.height=canvas.height;
        const ctx=context.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(canvas,0,0);
        for(const i of [-1,0,1]){
          const d=arm+i*.393;
          const p=game.camera.position.clone().set(
            mast.x+Math.cos(a)*d-Math.sin(a)*.295,
            mast.y+5.872,
            mast.z+Math.sin(a)*d+Math.cos(a)*.295
          ).project(game.camera);
          const px=Math.floor((p.x+1)*canvas.width*.5);
          const py=Math.floor((1-p.y)*canvas.height*.5);
          const rgb=ctx.getImageData(px-1,py-1,3,3).data;
          pixels.push([0,1,2].map(k=>Math.max(...Array.from({length:9},(_,j)=>rgb[4*j+k]))));
        }
      }
      return {
        pixels,
        image:canvas.toDataURL('image/jpeg',.966).split(',')[1],
        phases:game.life.street.surface.uniforms.campusSignals.value.toArray(),
        calls:game.renderer.info.render.calls
      };
    },values);
    assert.equal(errors.length,0);
    const {signalPhase,signalTime}=await import('../src/road-controls.js');
    const expected=['EW','NS'].flatMap(axis=>[
      ['red','amber','green'].indexOf(signalPhase(values[5],axis)),signalTime(values[5],axis)
    ]);
    assert.deepEqual(result.phases,expected);
    assert(result.calls>10&&result.image.length>18000);
    assert(!images.has(result.image));
    images.add(result.image);
    writeFileSync(out+'/roadside-signals-'+name+'.jpg',Buffer.from(result.image,'base64'));
    console.log(name,result.phases,result.calls,result.pixels);
    if(result.pixels.length){
      const phase=result.phases[name==='park'?2:0];
      const [r,g,b]=result.pixels[phase];
      if(phase===0)assert(r>157&&r>g+75&&r>b+75);
      if(phase===1)assert(r>157&&g>120&&b<135);
      if(phase===2)assert(g>157&&g>r+75&&b>r+34);
      for(let i=0;i<3;i++)if(i!==phase)assert(Math.max(...result.pixels[i])<159);
    }
  }
  assert(images.size>0);
}finally{
  await browser.close()
}
