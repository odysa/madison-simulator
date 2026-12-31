import {launch} from './screen.mjs';
const {browser,page,errors}=await launch(1180,700);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:25000});
  const args=process.argv.slice(2);
  for(const id of args.length?args:['terrace','bascom','lakeshore','library']){
    await page.evaluate(async ([id,quality])=>{
      const {game:g,state,settings,atlas}=tour;
      settings.quality=quality;
      const p=atlas.pins.find(x=>x.place.id===id).place;
      const {renderer:r,camera:c,scene:s}=g;
      const gl=r.getContext();
      function finish(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))}
      let t=performance.now();
      g.place(p);finish();let ms=performance.now()-t;
      console.log(id+' build + first frame '+ms.toFixed(0)+'ms, '+JSON.stringify(r.info.render)+' mem '+JSON.stringify(r.info.memory));
      const d={};
      const sceneRoot=root=>{while(root.parent&&root.parent!==s)root=root.parent;return root};
      const tree=new Set(Array.from(g.stream.active.values()).map(x=>x.node));
      const categorize=o=>{
        const root=sceneRoot(o);
        if(root===g.terrace.root)return 'terrace';
        if(tree.has(root)){
          const lod=g.stream.active.get(root.name).lod;
          return root.name[0]+(o.material===g.light.plants?'fol':'')+lod;
        }
        if(root===g.weather.sky||root===g.weather.water)return 'weather';
        if(g.lake.fleet.some(e=>e.boat===o))return 'sails';
        if(root===g.lake.fleet[0].boat.parent)return 'lake';
        return 'misc'
      };
      s.traverseVisible(o=>{
        if(!o.isMesh)return;
        const old=o.onBeforeRender;
        o.onBeforeRender=function(...args){
          let k=categorize(o);
          if(!d[k])d[k]=[0,0];
          const count=o.geometry.index?.count??o.geometry.attributes.position.count;
          d[k][0]++;d[k][1]+=count/3;
          o.onBeforeRender=old;old.apply(o,args)
        }
      });
      g.render(.02);finish();
      console.log('classes '+JSON.stringify(d));
      for(const width of [1180,720,470,256]){
        const time=[];
        r.setSize(width,width*700/1180|0,false);
        for(let i=0;i<5;i++){
          t=performance.now();r.render(s,c);finish();time.push((performance.now()-t)|0)
        }
        console.log('at '+width+'px '+time.join('/')+' ms')
      }
    },[id,process.env.Q||'auto']);
  }
}finally{await browser.close()}
