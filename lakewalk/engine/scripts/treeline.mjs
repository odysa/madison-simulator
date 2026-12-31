/** Bake the actual standing trees in both lighting conditions and write
 * the matching compact atlases. Run once from the project root with
 *   node scripts/treeline.mjs
 * Set URL to use an existing Vite server. No production build required. */
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const clock=performance.now(),age=()=>Math.round((performance.now()-clock)*.001);
const local=process.env.URL?null:await createServer({
  configFile:false,server:{host:'127.0.0.1',port:5288,strictPort:false,hmr:false},logLevel:'error'
});
await local?.listen();
const base=process.env.URL||local.resolvedUrls.local[0];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const toBuffer=uri=>Buffer.from(uri.split(',')[1],'base64');
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{
    if(m.type()==='error')errors.push(m.text());
    else if(m.text().startsWith('Crown'))console.log(age()+'s',m.text())
  });
  await page.routeWebSocket(u=>u.protocol==='ws:'&&u.hostname==='127.0.0.1',()=>{});
  await page.route('**/baker.html',route=>route.fulfill({contentType:'text/html',
    body:'<!doctype html><meta charset="UTF-8"><link rel="icon" href="data:,">'}));
  await page.goto(new URL('baker.html',base).href);
  const result=await page.evaluate(async ()=>{
    const T=await import('/scripts/three.mjs');
    const {loadPalette,Light,getImage}=await import('/src/light.js');
    const {identity,stand,initPlants}=await import('/src/foliage.js');
    const {updateCanopy}=await import('/src/near-canopy.js');
    const {release}=await import('/src/mesh.js');
    const {random}=await import('/src/geo.js');
    const renderer=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true,antialias:false});
    const W=160,H=208;
    renderer.setSize(W*2,H*2,false);
    renderer.setClearColor(0,0);
    const light=new Light(renderer,await loadPalette(false,false),1);
    await initPlants(light,false);
    const sky=[light.u.skyDome.value,new T.Texture(await getImage('afternoon'))];
    sky[1].wrapS=T.RepeatWrapping;sky[1].needsUpdate=true;
    light.u.haze.value=0;
    // Cover the entire specimen with the live close-detail geometry.
    // The camera is orthographic and set back from even the tallest shoots.
    light.u.highQuality.value=8;
    const scene=new T.Scene(),world={altitude:()=>0};
    const treeHeight=15,metadata=[];
    // Profiles span the fork heights, crown breadths and leans of the
    // campus population. Sample more of the most common deciduous shapes.
    const ids=[7941,2802,8305,6121,4554,9503,2004,12156,13046,2362,
      14328,14162,4269,9824,8592,2489];
    const makeSheet=()=>{
      const sheet=document.createElement('canvas');sheet.width=W*16;sheet.height=H*8;
      const ctx=sheet.getContext('2d',{willReadFrequently:true});
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      return {sheet,ctx}
    };
    const atlases=[makeSheet(),makeSheet()];
    for(let i=0;i<ids.length;i++){
      const t=[0,0,treeHeight,i>=14?1:0];t.id=ids[i];
      const shape=identity(t);
      // At this scale each photographed outer blade is smaller than
      // two texels. Keep the matched folded sprays for this outer flush
      // and the true three-dimensional leaves on the lower laterals.
      light.u.highQuality.value=0;
      const tree=stand([t],world,light,0);
      light.u.highQuality.value=8;
      scene.add(tree);
      updateCanopy(new Map([[0,{node:tree,lod:0}]]),0,0,8);
      const [leaves,bark]=tree.children;
      // A few millimetres on the small branch tips helps their subpixel
      // coverage survive downsampling. Keep the measured trunk untouched.
      const {position:wood,normal}=bark.geometry.attributes;
      for(let j=0;j<wood.count;j++)if(wood.getY(j)>3.9){
        const p=new T.Vector3().fromBufferAttribute(wood,j);
        p.addScaledVector(new T.Vector3().fromBufferAttribute(normal,j),.0073);
        wood.setXYZ(j,p.x,p.y,p.z)
      }
      // Each specimen has its own leaf-loss pattern. Remove whole blades
      // along runs of exposed twigs but preserve the supporting wood.
      for(const mesh of tree.children.filter(m=>m.isInstancedMesh)){
        const geo=mesh.geometry.clone(),index=geo.index.array;
        const {tile,position:p}=geo.attributes;
        const r=random(t.id*194+tile.count);
        const bare=([.298,.121,.184,.089,.236])[i%5];
        const stride=geo.userData.bladeIndices||12,keep=[];
        for(let j=0;j<index.length;){
          const vertex=index[j];
          if(tile.getX(vertex)<.5){
            keep.push(...index.subarray(j,j+6));j+=6;continue
          }
          const shed=bare*(p.getX(vertex)>.047?1.53:.718);
          if(r()>shed)keep.push(...index.subarray(j,j+stride));
          j+=stride
        }
        geo.setIndex(keep);mesh.geometry=geo;mesh.userData.shared=false
      }
      // The largest radial extent is safe for all eight views. Use actual
      // branch endpoints, not the loose sphere of an instancing group.
      const p=leaves.geometry.attributes.position;
      let high=0,radius=0;
      for(let j=0;j<p.count;j++){
        radius=Math.max(radius,Math.hypot(p.getX(j),p.getZ(j)));
        high=Math.max(high,p.getY(j))
      }
      const hw=radius+.61,h=high+.39;
      metadata.push({id:t.id,species:shape.species,w:+(hw/shape.wide).toFixed(5),
        h:+(h/treeHeight).toFixed(5),radius:+hw.toFixed(4)});
      const cam=new T.OrthographicCamera(-hw,hw,h*.5,-h*.5-.64,.03,92);
      for(const [afternoon,{ctx}] of atlases.entries()){
        light.u.skyDome.value=sky[afternoon];
        light.afternoon=!!afternoon;
        light.orient(!!afternoon);
        light.updateShadow(scene,new T.Vector3(0,6,0),true);
        for(let side=0;side<8;side++){
          const angle=side*Math.PI*.25;
          cam.position.set(Math.sin(angle)*26,h*.5,Math.cos(angle)*26);
          cam.lookAt(0,h*.5,0);cam.updateMatrixWorld(true);
          renderer.render(scene,cam);
          const k=i*8+side;
          ctx.drawImage(renderer.domElement,k%16*W,Math.floor(k/16)*H,W,H)
        }
      }
      const gl=renderer.getContext();
      if(gl.getError()!==gl.NO_ERROR)throw new Error('WebGL error on specimen '+t.id);
      release(tree);
      console.log('Crown '+(i+1)+' of '+ids.length+' · '+t.id)
    }
    // Write both resolutions from exactly the same linear coverage.
    const sheets=atlases.map(({sheet,ctx})=>{
      // Missing materials or an undersized camera must never replace a
      // working set of assets. Check every silhouette before encoding.
      const {data}=ctx.getImageData(0,0,sheet.width,sheet.height);
      const areas=new Uint32Array(128);
      for(let y=0;y<sheet.height;y++)for(let x=0;x<sheet.width;x++){
        const alpha=data[(y*sheet.width+x)*4+3];
        if(alpha<116)continue;
        if(x%W===0||x%W===W-1||y%H===0)throw new Error('Clipped crown at '+x+','+y);
        areas[Math.floor(y/H)*16+Math.floor(x/W)]++
      }
      for(const area of areas)if(area<W*H*.094||area>W*H*.538)
        throw new Error('Unexpected projected tree area '+area);
      const tiny=document.createElement('canvas');
      tiny.width=sheet.width/2;tiny.height=sheet.height/2;
      const c=tiny.getContext('2d');
      c.imageSmoothingQuality='high';
      c.drawImage(sheet,0,0,tiny.width,tiny.height);
      return [sheet.toDataURL('image/webp',.938),tiny.toDataURL('image/webp',.95)]
    });
    renderer.dispose();
    return {metadata,sheets}
  });
  assert.deepEqual(errors,[]);
  for(const [i,entry] of result.metadata.entries()){
    assert.equal(entry.species,i<5?0:i<10?1:i<14?2:3);
    assert(entry.w>1&&entry.w<2.6&&entry.h>.85&&entry.h<1.36);
  }
  for(const pair of result.sheets)for(const uri of pair){
    assert(uri.startsWith('data:image/webp;base64,')&&uri.length>105000)
  }
  for(const [late,pair] of result.sheets.entries())for(const [compact,uri] of pair.entries()){
    const bytes=toBuffer(uri);
    const name='treeline'+(late?'-late':'')+'.webp';
    const path='public/art/'+(compact?'compact/':'')+name;
    writeFileSync(path,bytes);
    console.log(age()+'s',path,bytes.length)
  }
  writeFileSync('src/tree-far.json',JSON.stringify(result.metadata)+'\n')
}finally{await browser.close();await local?.close()}
