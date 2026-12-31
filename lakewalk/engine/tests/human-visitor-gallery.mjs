// Inspection only. Render the real walking rig against a neutral background
// in the light measured in the middle of Bascom Hill. The live path and
// seating checks are separate from this stationary inspection.
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=process.env.OUT||'../scratch';
const {page,browser,errors}=await launch(1360,676,!!process.env.TOUCH);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  const cases=[
    ['friends',[9,4,8,5],0],['partners',[9,4,8,5],Math.PI/2],
    ['torso',[9,4,8],.76,1],['rear',[9,4,8],2.7,1],
    ['women',[1,19,6,13,17],0],['men',[7,10,14,16,21],0],
    ['side',[1,19,6,13,17],1.49],['student',[7,10,14,16,21],-1.46],
    ['women-portrait',[1,19,6,13,17],.2,2],
    ['men-portrait',[7,10,14,16,21],.2,2],
    ['helmets',[5,7,13,21],.61,2,'bike'],
    ['helmet-side',[20,16,22,12],1.42,2,'bike'],
    ['friends-portrait',[9,4,8,5],.2,2],
    ['walking',[8,22,19,5],.47,0,'walk'],
    ['walking-side',[8,22,19,5],1.39,0,'walk'],
    ['webbing',[8,9,4],1.54,1,'walk'],['straps',[8,19,5],.4,1,'walk'],
    ['walking-back',[9,4,8,5],3.43,0,'walk'],
    ['sitting',[10,3,14,17],1.17,0,'table'],
    ['riding',[10,8,19],.72,0,'bike'],
    ['wheels',[2,5],1.56,0,'bike'],
    ['bars',[8,4],.37,1,'bike'],['brakes',[10,3],1.25,1,'bike'],
    ['full',[8,10,9,4,19],.35,0,'walk'],
    ['distant',[8,10,9,4,19],.35,0,'walk'],
    ['distant-rear',[8,10,9,4,19],2.84,0,'walk']
  ];
  const requested=process.argv.slice(2);
  const chosen=cases.filter(c=>!requested.length||requested.includes(c[0]));
  assert(chosen.length);
  const images=await page.evaluate(cases=>{
    const {game:g}=tour,{renderer,light}=g;
    tour.settings.quality='0';g.relocate({x:-226,z:198,yaw:278,pitch:5});
    g.render(0,{force:true});
    const people=g.life.people;
    const w={walls:[],street:{near:()=>[]},floor:()=>24.5,collide:()=>false};
    const scene=new g.scene.constructor(),actors=new people.constructor(scene,w,light);
    const camera=g.camera.clone(),gl=renderer.getContext();
    actors.lastX=-226;actors.lastZ=198;
    light.u.shadeOn.value=0;
    renderer.setClearColor(0x667789);
    renderer.autoClear=true;
    const rows=[];
    for(const [label,styles,heading,lens,kind] of cases){
      const t=2.51;
      const hands=label==='bars'||label==='brakes';
      const step=hands?1.04:lens===2?.345:kind==='bike'?1.78:lens===1?.83:.825;
      const spacing=Math.max(step,kind==='bike'?1.38:.81);
      const width=Math.max(lens?0:4.32,styles.length*step);
      const distance=lens>1?4:lens?3.1:6;
      const x0=-226,z0=198,y=24.5+(hands?1.253:lens===2?1.59:lens===1?1.404:.935);
      camera.position.set(x0,y,z0+distance);
      camera.aspect=1360/676;
      camera.fov=Math.atan(width/(2*camera.aspect*distance))*360/Math.PI;
      camera.lookAt(x0,y,z0);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
      actors.routes=styles.map((style,i)=>{
        const dx=Math.sin(heading),dz=Math.cos(heading);
        const x=x0+(i+.5-.5*styles.length)*spacing,z=z0;
        const idle=kind!=='walk'&&kind!=='bike',seated=kind==='table',ride=kind==='bike';
        const speed=ride?3.46:idle?1:1.32;
        const agent={x,z,dx,dz,style,speed,start:50-t*speed,lane:0,seed:10973+style*317,scale:1,
          idle,seated,ride,begin:0,coffee:idle&&(style===4||style===10),look:0,depth:.79,tableX:x,tableZ:z+.79};
        return {agents:[agent],line:[{x:x-dx*50,z:z-dz*50,s:0},{x:x+dx*50,z:z+dz*50,s:100}],length:100,
          circuit:{at:()=>({x,z,dx,dz,travel:t*speed,steering:.018,lean:0})}}
      });
      actors.update(camera,t,.016,2);
      for(const a of actors.active.values())if(a.mesh.visible){
        if(label.startsWith('distant'))actors.dress(a,0);
        if(lens===2){
          const head=a.matrices.head.elements;
          a.mesh.position.y-=head[13]-1.524;
          a.mesh.position.x=x0+(a.mesh.position.x-x0)*step/spacing
            -Math.cos(heading)*head[12]-Math.sin(heading)*(head[14]+.029)
        }
      }
      renderer.setSize(1360,676,false);renderer.setRenderTarget(null);
      renderer.render(scene,camera);
      rows.push({label,image:g.canvas.toDataURL('image/jpeg',.973).split(',')[1],error:gl.getError()})
    }
    return rows
  },chosen);
  for(const row of images){
    writeFileSync(out+'/people-'+row.label+'.jpg',Buffer.from(row.image,'base64'));
    console.log(row.label,row.image.length,row.error)
  }
  assert(images.every(row=>row.error===0));assert.deepEqual(errors,[])
}finally{await browser.close()}
