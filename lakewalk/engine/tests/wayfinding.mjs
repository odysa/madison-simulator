// Use the local Vite server. Optional CLI shots are name,x,z,yaw,pitch.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.env.ATLAS_URL||'http://127.0.0.1:5174';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
try {
  const page=await browser.newPage({viewport:{width:+process.env.WIDTH||760,height:+process.env.HEIGHT||450}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
  await page.routeWebSocket(u=>u.origin===url.replace(/^http/,'ws'),()=>{});
  await page.goto(url+'/survey.html?test=1');
  await page.waitForFunction(()=>window.ready,null,{timeout:45000});
  const report=await page.evaluate(async quick=>{
    const {CampusLife}=await import('/src/life.js');
    const {Wayfinding}=await import('/src/wayfinding.js');
    const {PLACES}=await import('/src/places.js');
    const {Atlas}=await import('/src/atlas.js');
    const {dist,closest}=await import('/src/geo.js');
    const {scene,light,world}=engine;
    window.life=new CampusLife(scene,world,light);
    const atlas=Object.assign(Object.create(Atlas.prototype),{world});
    const edges=new Map();
    if(!quick) for(const mode of ['bike','walk']) for(const a of PLACES) for(const b of PLACES) {
      if(a===b) continue;
      const {path}=atlas.routeTo(b,{x:a.x,z:a.z,mode});
      if(!path.length) throw Error('Missing route '+a.id+' to '+b.id);
      for(let i=1;i<path.length;i++) {
        const endpoints=[...path[i-1],...path[i]];
        edges.set(endpoints.join(),endpoints);
      }
    }
    const way=window.way=new Wayfinding(scene,world,light);
    const {sites,mesh}=way;
    const abbreviations={North:'N',West:'W',Street:'St',Avenue:'Ave',Drive:'Dr',Circle:'Cir',Terrace:'Ter',Place:'Pl'};
    const shorten=s=>s.split(' ').map(k=>abbreviations[k]||k).join(' ');
    const blocked=[],conflicts=[];
    let maxTriangles=0,draws=0;
    for(const {x,z,name} of sites){
      const roads=[...world.street.near(x,z,17)];
      if(name.includes(' / ')){
        for(const street of name.split(' / ')){
          if(!roads.some(r=>r[3]&&shorten(r[3])===street&&closest(r[4],x,z).dist<17))
            conflicts.push([name,'no matching road',street]);
        }
      }
      const parts=[...world.solid.near(x,z,2)].filter(p=>p.type==='sign'&&dist(x,z,p.x,p.z)<1.2);
      if(!parts.length) conflicts.push([name,'missing collider']);
      for(const part of parts) {
        const {x:px,z:pz,r}=part;
        const clearance=Math.min(...roads.map(e=>closest(e[4],px,pz).dist-e[1]/2-r));
        if(clearance<.25)conflicts.push([name,'path',clearance]);
        if(world.collide(px,pz,r+.4)!=='sign')conflicts.push([name,'obstacle',px,pz]);
        // Check the entire swept volume, including the width of a bicycle.
        for(const edge of edges.values()){
          if(closest(edge,px,pz).dist<r+.302)blocked.push([name,...edge]);
        }
      }
      for(const prop of life.street.tiles.near(x,z,4)){
        const d=dist(x,z,prop.x,prop.z);
        if(d<1.9)conflicts.push([name,prop.kind,d]);
      }
      for(let q=0;q<3;q++) {
        way.update(x,z,q);
        maxTriangles=Math.max(maxTriangles,mesh.geometry.drawRange.count/3);
      }
    }
    mesh.onBeforeRender=()=>draws++;
    way.update(39,33,1);
    engine.frame(true);
    return {count:sites.length,segments:edges.size,blocked,conflicts,maxTriangles,draws};
  },!!process.env.QUICK);
  console.log(report);
  for(const shot of process.argv.slice(2)){
    const [name,...vals]=shot.split(',');
    const stats=await page.evaluate(([x,z,yaw,pitch])=>{
      const {camera,world,view,renderer}=engine;
      camera.position.set(x,world.floor(x,z)+1.71,z);
      camera.rotation.set(pitch*Math.PI/180,-yaw*Math.PI/180,0,'YXZ');
      camera.fov=64;camera.updateProjectionMatrix();
      life.update(camera,12,1/60,1);
      way.update(x,z,1);
      view(x,z,yaw,pitch,1.71,64);
      return {triangles:way.mesh.geometry.drawRange.count/3,draws:renderer.info.render.calls};
    },vals.map(Number));
    assert.match(name,/^[A-Za-z0-9_-]+$/);
    await page.screenshot({path:'tests/wayfinding-'+name+'.jpg',quality:95});
    console.log(name,stats);
  }
  assert.equal(errors.length,0,errors.join('\n'));
  assert.deepEqual(report.conflicts,[]);
  assert.deepEqual(report.blocked,[]);
  assert(report.draws>=1&&report.draws<5);
  assert(report.maxTriangles*3<2000);
}finally{
  await browser.close();
}
