// URL=http://127.0.0.1:5174/ OUT=../scratch node tests/human-visitor-motion.mjs
// Render paired frames at the exact same trail position and time. The
// original procedural fallback is visible in the left half of each frame.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
const out=process.env.OUT||'../scratch';
const {page,browser,errors}=await launch(776,464);
const cases=[
  ['pass',32.89,-697.51,-99.75,299.97,-11.84,8,1.435,32],
  ['cycle',156.65,-695.04,-101.26,249.6,-10.9,10,1.414,18],
  ['guests',4.78,44.55,8.4,4,-12,3,1.78,34]
];
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:65000});
  await page.evaluate(()=>{
    const g=tour.game;
    tour.settings.quality='0';tour.state.mode='walk';
    const visitors=g.life.people;
    const fallback=new visitors.constructor(g.scene,g.world,{...g.light,visitors:undefined});
    window.modelsForComparison=[fallback,visitors]
  });
  for(const [key,base,x,z,yaw,pitch,style,zoom,length] of cases){
    if(process.argv.length>2&&!process.argv.includes(key))continue;
    const n=Number(process.env.FRAMES||length),fps=20;
    const path=[];
    for(let i=0;i<n;i++){
      const t=base+i*(length-1)/(fps*Math.max(1,n-1));
      const {scene,image,error}=await page.evaluate(({t,x,z,yaw,pitch,style,zoom,key,first})=>{
        const g=tour.game;
        if(first)g.relocate({x,z,yaw,pitch});
        const frame=document.createElement('canvas');
        const ctx=frame.getContext('2d',{alpha:false});
        const scene=[];
        for(let side=0;side<2;side++){
          const group=window.modelsForComparison[side],other=window.modelsForComparison[1-side];
          other.group.visible=other.shadows.mesh.visible=other.shadows.tables.mesh.visible=false;
          group.group.visible=true;g.life.people=group;
          const dt=first?0:.05;g.time=t-dt;
          g.render(dt,{force:first,photo:true,zoom});
          const actor=Array.from(group.active.values()).filter(a=>a.mesh.visible&&a.style===style&&
            (key==='cycle'?a.ride:!a.ride)).sort((a,b)=>
              a.mesh.position.distanceTo(g.camera.position)-b.mesh.position.distanceTo(g.camera.position))[0];
          if(!actor)throw Error('Missing target '+key+' at '+t);
          const point=actor.mesh.position.clone().project(g.camera);
          const crop=key==='guests'?640:key==='cycle'?464:374;
          if(!side){frame.width=crop*2;frame.height=g.canvas.height}
          const x=Math.max(0,Math.min(g.canvas.width-crop,
            Math.round((key==='guests'?g.canvas.width:(point.x+1)*g.canvas.width)*.5-crop*.5)));
          ctx.drawImage(g.canvas,x,0,crop,g.canvas.height,side*crop,0,crop,g.canvas.height);
          scene.push({id:actor.source?.id,dx:actor.mesh.position.x,dz:actor.mesh.position.z,
            detail:actor.detail,tris:actor.mesh.geometry.index.count/3,draw:group.shadows.g.drawRange.count})
        }
        return {scene,error:g.renderer.getContext().getError(),image:frame.toDataURL('image/jpeg',.979).split(',')[1]}
      },{t,x,z,yaw,pitch,style,zoom,key,first:i===0});
      const [before,after]=scene;
      assert.equal(error,0);assert.deepEqual(errors,[]);
      assert(before.id==null&&after.id&&before.detail===after.detail);
      assert(Math.hypot(before.dx-after.dx,before.dz-after.dz)<1e-5);
      assert(before.draw===after.draw&&after.draw);
      writeFileSync(out+'/people-'+key+'-'+String(i).padStart(3,'0')+'.jpg',Buffer.from(image,'base64'));
      if(!i||i===n-1)console.log(key,i,'time',t,JSON.stringify(scene));
      path.push(after)
    }
    if(key!=='guests'&&n>2){
      const traveled=Math.hypot(path[0].dx-path.at(-1).dx,path[0].dz-path.at(-1).dz);
      assert(traveled>1.7);
      console.log(key,'meters',traveled.toFixed(3),'frames',n,'per second',fps)
    }
  }
}finally{await browser.close()}
