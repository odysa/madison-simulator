// Supply URL for a running Vite server and OUT for gameplay captures.
// An optional BEFORE directory holds original source modules for matching
// camera comparisons without changing the files served to other visitors.
import {launch} from './screen.mjs';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';

const shots={
  state:['library',151,239,0,13],revolve:['library',150.44,221.4,359,10],
  arcade:['library',170.04,219.58,91.02,1],exit:['library',203.1,220.12,271.2,3],
  stackseast:['library',217,238,321,27],drum:['library',149.1,218.2,51,1],
  cafe:['terrace',42,33,176,8],
  redgym:['redgym'],gate:['redgym',121.23,110.6,358,8],
  wedge:['redgym',124.8,107.1,318,7],brick:['redgym',130,113.6,340,11],
  bascom:['bascom'],hill:['bascom',-272,191.5,278,9],arch:['bascom',-308,184,269,16],
  langdon:['terrace',8.1,133,8,10],gallery:['terrace',24,25,197,11],
  rotunda:['terrace',13.5,41.4,177,13],pyle:['redgym',158.5,126.3,18,14],
  lobby:['redgym',163.4,116.2,358,11],waterfront:['mendota',145,7,120,7],
  library:['library',75,192,80,10],stacks:['library',152,120,154,15],
  museum:['library',83,293,147,14],avenue:['avenue'],science:['science'],
  porch:['terrace',13.6,110.4,2,14],western:['library',107,188.6,75,15],
  campus:['avenue',197,290,323,8],window:['library',84.19,337.3,93,14]
};
const phone=process.env.MOBILE==='1',old=process.env.BEFORE;
const dir=process.env.OUT||'../scratch',tag=process.env.TAG||(old?'old':'new');
const frames=process.argv.slice(2);
const width=Number(process.env.WIDTH)||1184,height=Number(process.env.HEIGHT)||704;
const {browser,page,errors}=await launch(...(phone?[392,729,true]:[width,height]));
try{
  if(old){
    await page.route(/\/src\/(architecture|landmark-[\w-]+)\.js(?:[?].*)?$/,route=>{
      const file=old+'/'+new URL(route.request().url()).pathname.split('/').pop();
      if(!existsSync(file))return route.continue();
      const body=readFileSync(file,'utf8').replaceAll("'three'","'/scripts/three.mjs'");
      return route.fulfill({contentType:'application/javascript',body})
    });
    await page.reload({waitUntil:'load',timeout:60000})
  }
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  for(const item of frames.length?frames:['redgym','gate','gallery','langdon','bascom','library','pyle','avenue']){
    const [name,flag='0',quality=phone?'0':'1',zoom='1']=item.split(',');
    assert(name in shots,name);
    const [id,x,z,yaw,pitch]=shots[name],pose=x===undefined?{}:{x,z,yaw,pitch};
    if(!phone)await page.setViewportSize(name==='cafe'?{width:626,height:354}:{width,height});
    const info=await page.evaluate(async ({id,pose,late,quality,zoom})=>{
      const {game:g,atlas,settings}=tour;
      const p=atlas.pins.find(pin=>pin.place.id===id).place;
      await g.setAfternoon(late);
      settings.quality=quality;g.time=12;
      const t=performance.now();
      g.relocate({...p,...pose});
      g.render(0,{force:true,photo:true,zoom});
      const gl=g.renderer.getContext(),render=g.renderer.info.render;
      let jpeg=g.canvas.toDataURL('image/jpeg',.978);
      const warm=[];
      if(pose.x===42&&pose.z===33){
        for(let k=0;k<2;k++){
          const t=performance.now();
          g.render(0,{photo:true,zoom});
          jpeg=g.canvas.toDataURL('image/jpeg',.978);
          warm.push(Math.round(performance.now()-t))
        }
      }
      let triangles=0,opening=0,meshes=0;
      for(const [key,entry] of g.stream.active){
        if(!key.startsWith('b')||!entry.node)continue;
        entry.node.traverse(m=>{
          if(!m.geometry)return;
          triangles+=m.geometry.index.count/3;meshes++;
          if(m.geometry.attributes.opening)opening++
        })
      }
      return {jpeg,warm,error:gl.getError(),q:g.q,late:g.light.afternoon,triangles,meshes,opening,
        pose:[g.camera.position.x,g.camera.position.z],calls:render.calls,msec:Math.round(performance.now()-t)}
    },{id,pose,late:!!Number(flag),quality,zoom:Number(zoom)});
    const {jpeg,...metrics}=info,file=[name,flag,'q'+quality].join('-');
    writeFileSync(dir+'/building-'+tag+'-'+file+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));
    console.log(file,JSON.stringify(metrics));
    assert.equal(info.error,0);assert.equal(info.q,Number(quality));assert.equal(info.late,!!Number(flag));
    assert(info.triangles>2000&&jpeg.length>23000);
    if(!old)assert(info.opening>0,'Missing aperture attribute');
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
