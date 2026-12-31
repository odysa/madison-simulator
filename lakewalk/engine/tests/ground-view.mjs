// Compare compact submissions with the whole patch, including a view
// where the lake sees the opposite bank below the walking camera.
import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
const mobile=process.env.MOBILE==='1';
const {browser,page,errors}=await launch(+process.env.WIDTH||738,+process.env.HEIGHT||442,mobile);
const q=process.env.Q||(mobile?'0':'2');
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  for(const id of process.argv.length>2?process.argv.slice(2):['lakeshore','bascom','terrace','boathouse']){
    const results=await page.evaluate(({id,q})=>{
      const {game:g,settings,atlas}=tour;
      settings.quality=q;
      const spot=atlas.pins.find(p=>p.place.id===id).place;
      g.place(spot);
      const {renderer:r,scene,camera,landscape:l,optics,weather}=g,gl=r.getContext();
      const draw=()=>{
        r.info.reset();
        weather.reflect(r,scene,camera,g.time,g.q,true);
        optics.temporal.reset();
        optics.render(scene,camera,g.time,g.q);
        const p=new Uint8Array(g.canvas.width*g.canvas.height*4);
        gl.readPixels(0,0,g.canvas.width,g.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);
        return {p,triangles:r.info.render.triangles}
      };
      const compare=(a,b)=>{
        let pixels=0,over=0,worst=0,sum=0;
        for(let i=0;i<a.length;i+=4){
          const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
          if(d>0)pixels++;
          if(d>4)over++;
          sum+=d;worst=Math.max(worst,d)
        }
        return {pixels,over,worst,mean:4*sum/a.length}
      };
      const first=draw();
      for(const m of l.cells.values())m?.userData.patch?.apply(null);
      const full=draw();
      l.view.changed=true;
      l.view.render(l.cells,camera,g.q>0&&camera.position.y<15&&camera.position.z<135);
      const again=draw();
      return {before:full.triangles,after:first.triangles,delta:compare(first.p,full.p),
        repeat:compare(first.p,again.p),error:gl.getError()}
    },{q,id});
    console.log(id,JSON.stringify(results));
    assert.equal(results.error,0);
    assert(results.delta.mean<.01&&results.repeat.mean<.01);
    if(['bascom','lakeshore'].includes(id))assert(results.after<.93*results.before);
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
