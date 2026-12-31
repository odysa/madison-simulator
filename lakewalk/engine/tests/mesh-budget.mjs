// Vite dev server only. E.g. URL=http://127.0.0.1:5174/?rt=off MOBILE=1 Q=2 \
//   node tests/mesh-budget.mjs terrace library bascom tree:5 tree:65 tree:165
// Settings: W=viewport width, H=height. Custom camera: x,z,yaw,pitch in m/deg.
// Counts actual main-camera triangle submissions (including instances, draw
// ranges and repeated draws). Excludes shadows, reflections, overlays and
// postprocessing. Attached meshes also include cached or off-screen nodes.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const {env}=process,phone=env.MOBILE==='1',quality=env.Q??'2';
assert(['0','1','2','auto'].includes(quality));
// Resolve the quality before the game starts loading texture arrays.
const url=new URL(env.URL||'http://127.0.0.1:5174/?rt=off');
url.searchParams.set('quality',({0:'performance',1:'balanced',2:'high',auto:'auto'})[quality]);
env.URL=url.href;
const cameras=process.argv.slice(2);
const {browser,page,errors}=await launch(Number(env.W||(phone?393:960)),Number(env.H||(phone?722:540)),phone);
try{
  await page.waitForFunction(()=>window.tour?.game?.ready,null,{timeout:240000});
  for(const where of cameras.length?cameras:['terrace','library','bascom']){
    const result=await page.evaluate(async ({where,quality})=>{
      const {game:g,atlas,settings}=window.tour;
      if(!g.outdoors)await g.prepareOutside();
      const r=g.renderer,stream=g.stream;
      let place=atlas.pins.find(p=>p.place.id===where)?.place,focusCell;
      if(where.startsWith('tree:')){
        // Same clear sight line and specimen as tests/tree-ranges-live.mjs.
        const d=Number(where.slice(5)),a=274*Math.PI/180;
        if(!(d>2&&d<=180))throw Error('Tree range must be in (2,180] metres');
        const [tx,tz,h]=g.world.trees.find(t=>t.id===299);
        const x=tx+Math.sin(a)*d,z=tz+Math.cos(a)*d;
        const y=g.world.altitude(tx,tz)+.54*h-g.world.floor(x,z)-1.65;
        place={x,z,yaw:86,pitch:Math.atan2(y,d)*180/Math.PI};
        focusCell='t'+Math.floor(tx/48)+'_'+Math.floor(tz/48)
      }else if(where.includes(',')){
        const coords=where.split(',').map(Number);
        if(coords.length!==4||!coords.every(Number.isFinite))throw Error('Expected x,z,yaw,pitch');
        const [x,z,yaw,pitch]=coords;
        place={x,z,yaw,pitch}
      }
      if(!place)throw Error('Unknown place '+where);
      settings.quality=quality;settings.reduce=true;settings.clock='fixed';settings.weather='clear';
      g.time=12;
      // Capture actual per-object renderer deltas on the ordinary color
      // pass. No extra frame, mesh visibility edits or replacement shaders.
      const direct=r.renderBufferDirect,draws=new Map(),info=r.info.render;
      r.renderBufferDirect=function(camera,scene,geometry,material,obj,group){
        const main=scene===g.scene&&camera===g.camera&&r.getRenderTarget()===g.optics.image;
        const before=info.triangles,calls=info.calls;
        direct.call(this,camera,scene,geometry,material,obj,group);
        if(!main||!obj.isMesh||info.calls===calls)return;
        const count=draws.get(obj)??{calls:0,triangles:0};
        count.calls+=info.calls-calls;count.triangles+=info.triangles-before;
        draws.set(obj,count)
      };
      // Unlike arrive(), place() drains all scheduled cells synchronously,
      // so the description doesn't depend on worker completion order.
      try{g.place({...place})}finally{r.renderBufferDirect=direct}
      const roots=new Map(),ranges={};
      const mark=(node,name)=>{if(node)roots.set(node,name)};
      const {x,z}=g.state;
      for(const [id,{node,lod}] of stream.active){
        const kind=id.charAt(0),name={g:'ground',t:'trees',b:'buildings'}[kind]+'.L'+lod;
        mark(node,name);
        const [i,j]=id.slice(1).split('_').map(Number);
        const s=kind==='t'?stream.stands.step:kind==='b'?stream.blocks.step:128;
        const d=Math.hypot(Math.max(0,i*s-x,x-(i+1)*s),Math.max(0,j*s-z,z-(j+1)*s));
        const span=ranges[name]??={cells:0,min:Infinity,max:0};
        span.cells++;span.min=Math.min(span.min,Math.floor(d));span.max=Math.max(span.max,Math.ceil(d))
      }
      for(const {node} of stream.forests.values())mark(node,'trees.L2');
      const street=g.life.street;
      mark(street.group,'street.contact');
      for(const {mesh,lod} of street.visible.values())mark(mesh,'street.L'+lod);
      mark(g.roads.group,'roads');
      for(const {mesh,fine} of g.roads.active.values())mark(mesh,fine?'roads.L0':'roads.L1');
      mark(g.terrace.root,'terrace');
      for(const {cache} of g.terrace.groups.values())cache.forEach((node,i)=>mark(node,'tables.L'+i));
      for(const [key,node] of g.landscape.cells)mark(node,['shrubs','litter','grass','litter.close'][key[2]]);
      for(const node of g.woodland.active.values())mark(node,node.name==='Shore stone'?'rocks':'woodland');
      mark(g.signs.mesh,'signs');mark(g.leaves.node,'leaves');
      mark(g.life.people.group,'people');mark(g.life.traffic.group,'traffic');
      mark(g.lake.group,'lake');mark(g.weather.sky,'sky');mark(g.weather.water,'water');
      const categories={};
      g.scene.traverse(obj=>{
        if(!obj.isMesh)return;
        let root=obj;
        while(root&&!roots.has(root))root=root.parent;
        let name=roots.get(root)||'other';
        if(name==='trees.L0'||name==='trees.L1'){
          name+=obj.isInstancedMesh?'.shoots':obj.material===g.light.plants?'.crowns':'.wood'
        }
        const row=categories[name]??={attached:0,drawn:0,instances:0,calls:0,triangles:0};
        row.attached++;
        const draw=draws.get(obj);
        if(!draw)return;
        row.drawn++;row.calls+=draw.calls;row.triangles+=draw.triangles;
        if(obj.isInstancedMesh)row.instances+=obj.count;
        else if(obj.geometry.isInstancedBufferGeometry)row.instances+=Math.min(obj.geometry.instanceCount,obj.geometry._maxInstanceCount??Infinity);
        draws.delete(obj)
      });
      const triangles=Object.values(categories).reduce((sum,r)=>sum+r.triangles,0);
      const calls=Object.values(categories).reduce((sum,r)=>sum+r.calls,0);
      const textures=Object.fromEntries(['palette','reliefMap','closeTex'].map(key=>{
        const {width,height,depth}=g.light.u[key].value.image;
        return [key,[width,height,depth]]
      }));
      return {where,quality:g.q,compact:g.compact,software:g.software,calls,textures,
        size:[g.canvas.width,g.canvas.height],camera:g.camera.position.toArray(),fov:g.camera.fov,
        focusLOD:focusCell?stream.active.get(focusCell)?.lod:undefined,
        triangles,categories,cellDistanceMeters:ranges,unclassified:draws.size,glError:r.getContext().getError()}
    },{where,quality});
    console.log(JSON.stringify(result));
    assert.equal(result.glError,0);
    assert.equal(result.unclassified,0);
    assert(Number.isSafeInteger(result.triangles)&&result.triangles>0,'Missing primary color pass');
    if(where.startsWith('tree:'))assert(Number.isInteger(result.focusLOD))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
