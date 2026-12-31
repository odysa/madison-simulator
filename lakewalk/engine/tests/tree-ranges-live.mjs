// URL=<Vite URL> OUT=<folder> node tests/tree-ranges-live.mjs
// Stand on Bascom Hill, facing east. The six views stay on a surveyed
// clear line across the lawn. Optional TREE=9278 looks south instead.
// Use MOBILE=1, Q=0/1/2, LATE=1, and/or a list of distances in metres.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';

const {env,argv}=process,phone=env.MOBILE==='1',late=env.LATE==='1';
const id=Number(env.TREE||299),bearing=id===9278?188:274;
const q=Number(env.Q??(phone?0:1));
assert([299,9278].includes(id)&&[0,1,2].includes(q));
const prefix=(env.OUT||'../scratch')+'/tree-ranges-'+(env.TAG||'live')+'-'+
  id+'-'+(phone?'phone-':'')+(late?'pm-':'am-')+'q'+q;
const distances=argv.length>2?argv.slice(2).map(Number):[5,12,25,60,120,164];
assert(distances.every(r=>r>2&&r<=180));
const {page,browser,errors}=await launch(...(phone?[393,722,true]:[1120,630]));
const save=(name,jpeg)=>writeFileSync(prefix+'-'+name+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));

try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  await page.evaluate(async ({late,q})=>{
    tour.settings.quality=String(q);
    await tour.game.setAfternoon(late)
  },{late,q});
  const results=[];
  for(const distance of distances){
    const {view,surfaces,sweep,metrics}=await page.evaluate(async ({id,bearing,distance,q,orbit})=>{
      const T=await import('/scripts/three.mjs');
      const {stand}=await import('/src/foliage.js');
      const {updateCanopy}=await import('/src/near-canopy.js');
      const {release}=await import('/src/mesh.js');
      const g=tour.game,{light,renderer:r,camera,world:w}=g,gl=r.getContext();
      const tree=w.trees.find(t=>t.id===id),[tx,tz,h]=tree;
      const angle=bearing*Math.PI/180;
      const x=tx+Math.sin(angle)*distance,z=tz+Math.cos(angle)*distance;
      const target=w.altitude(tx,tz)+h*.54;
      const pitch=Math.atan2(target-w.floor(x,z)-1.65,distance)*180/Math.PI;
      const cell='t'+Math.floor(tx/48)+'_'+Math.floor(tz/48);
      g.time=12;
      g.relocate({x,z,pitch,yaw:360-bearing});
      const start=performance.now();
      g.render(0,{force:true,photo:true});
      const view=g.canvas.toDataURL('image/jpeg',.985);
      const metrics={distance,ms:Math.round(performance.now()-start),q:g.q,late:light.afternoon,
        lod:g.stream.active.get(cell)?.lod,draws:r.info.render.calls,triangles:r.info.render.triangles,
        miss:Math.hypot(x-camera.position.x,z-camera.position.z)};
      // Isolate the very same tree in the same camera. Retain the actual
      // game's shadow cascades, canopy lighting and clock for all levels.
      const old=r.getRenderTarget(),bg=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
      const W=g.canvas.width,H=g.canvas.height,size=W*H;
      const targetRT=new T.WebGLRenderTarget(W,H,{samples:q?4:0});
      const scene=new T.Scene();
      const canvas=document.createElement('canvas');
      const compact=distance>=60,cw=compact?Math.min(332,W):W,ch=compact?Math.min(332,H):H;
      canvas.width=2*cw;canvas.height=ch;
      const ctx=canvas.getContext('2d');
      const shots=[];
      const compare=distance>82?[1,2]:[0,1];
      const ground=w.altitude(tx,tz);
      const horizontal=ground+h*.552;
      const eye=camera.position;
      const dimensions=()=>new Uint8Array(size*4);
      r.setClearColor(0,0);
      for(const lod of compare){
        const node=stand([tree],w,light,lod);
        if(!lod)updateCanopy(new Map([[0,{lod:0,node}]]),eye.x,eye.z,q,camera);
        scene.add(node);r.setRenderTarget(targetRT);r.render(scene,camera);
        const pixels=dimensions();
        r.readRenderTargetPixels(targetRT,0,0,W,H,pixels);
        const im=ctx.createImageData(W,H),out=im.data;
        let cover=0,lightness=0,red=0,green=0,blue=0,mass=0;
        for(let j=0;j<H;j++)for(let i=0;i<W;i++){
          const k=(j*W+i)*4,p=((H-1-j)*W+i)*4;
          const r=pixels[k],g=pixels[k+1],b=pixels[k+2],a=pixels[k+3];
          // With alpha-to-coverage the resolved colour represents covered
          // samples. The stored alpha also includes the per-sample mask.
          const air=1-Math.sqrt(a/255);
          out[p]=r+150*air;out[p+1]=g+179*air;out[p+2]=b+208*air;out[p+3]=255;
          if(a>95)cover++;
          if(a>240){mass++;red+=r;green+=g;blue+=b;lightness+=.242*r+.67*g+.088*b}
        }
        const average=v=>Math.round(v/Math.max(1,mass));
        // Put only a crop around the specimen onto the comparison sheet.
        const left=Math.floor((W-cw)*.5),top=Math.floor((H-ch)*.5);
        ctx.putImageData(im,cw*shots.length-left,-top,left,top,cw,ch);
        shots.push({pixels,stats:{lod,cover,luma:average(lightness),rgb:[red,green,blue].map(average)}});
        release(node)
      }
      const [a,b]=shots;
      let united=0;
      for(let i=3;i<size*4;i+=4)united+=a.pixels[i]>95&&b.pixels[i]>95;
      metrics.levels=shots.map(s=>s.stats);
      metrics.overlap=+(2*united/Math.max(1,a.stats.cover+b.stats.cover)).toFixed(3);
      let sweep;
      if(orbit){
        // Sweep across both a cell boundary and a halfway blend, keeping
        // the tree at a fixed scale and a constant sun position.
        const far=stand([tree],w,light,2);
        scene.add(far);
        const range=135,side=172;
        const lens=2*Math.atan2(h*.731,range)*180/Math.PI;
        const probe=new T.PerspectiveCamera(lens,1,.05,710);
        const frame=new T.WebGLRenderTarget(side,side,{samples:q?4:0});
        const sequence=document.createElement('canvas');
        sequence.width=sequence.height=3*side;
        const grid=sequence.getContext('2d');
        const sample=grid.createImageData(side,side);
        let previous,peak=0,maxJump=0,maxTone=0,maxShift=0;
        r.setRenderTarget(frame);
        for(let n=-36;n<=36;n++){
          const theta=n*Math.PI/180;
          probe.position.set(tx+Math.sin(theta)*range,horizontal,tz+Math.cos(theta)*range);
          probe.lookAt(tx,horizontal,tz);probe.updateMatrixWorld();
          r.render(scene,probe);
          const pixels=new Uint8Array(side*side*4);
          r.readRenderTargetPixels(frame,0,0,side,side,pixels);
          const add=n%9===0;
          let area=0,diff=0,lit=0,weight=0,x=0,y=0;
          for(let j=0;j<side;j++)for(let k=0;k<side;k++){
            const i=(j*side+k)*4,a=pixels[i+3],covered=a>95;
            const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
            if(covered){area++;x+=k;y+=j}
            if(a>230){weight++;lit+=.242*r+.67*g+.088*b}
            if(previous)diff+=covered!==(previous.pixels[i+3]>95);
            if(add){
              const out=sample.data,p=((side-j-1)*side+k)*4,air=1-Math.sqrt(a/255);
              out[p]=r+150*air;out[p+1]=g+179*air;out[p+2]=b+208*air;out[p+3]=255
            }
          }
          if(add){
            const cell=4+n/9;
            grid.putImageData(sample,cell%3*side,Math.floor(cell/3)*side)
          }
          const tone=lit/Math.max(1,weight);
          x/=Math.max(1,area);y/=Math.max(1,area);
          if(previous){
            const sum=Math.max(1,previous.area+area);
            peak=Math.max(peak,diff/sum);
            maxJump=Math.max(maxJump,2*Math.abs(area-previous.area)/sum);
            maxTone=Math.max(maxTone,Math.abs(tone-previous.tone));
            maxShift=Math.max(maxShift,Math.hypot(x-previous.x,y-previous.y))
          }
          previous={area,pixels,tone,x,y}
        }
        metrics.orbit={peak:+peak.toFixed(4),maxJump:+maxJump.toFixed(4),
          maxTone:+maxTone.toFixed(2),maxShift:+maxShift.toFixed(3)};
        sweep=sequence.toDataURL('image/jpeg',.984);
        release(far);r.setRenderTarget(old);frame.dispose()
      }
      r.setRenderTarget(old);r.setClearColor(bg,alpha);
      targetRT.dispose();
      metrics.error=gl.getError();
      return {view,surfaces:canvas.toDataURL('image/jpeg',.982),sweep,metrics}
    },{id,bearing,distance,q,orbit:distance===distances.at(-1)&&env.SKIP_ORBIT!=='1'});
    save(distance,view);save(distance+'-levels',surfaces);
    if(sweep)save('orbit',sweep);
    console.log(JSON.stringify(metrics));
    assert.deepEqual(errors,[]);
    assert.equal(metrics.error,0);
    assert.equal(metrics.q,q);
    assert.equal(metrics.late,late);
    assert([0,1,2].includes(metrics.lod));
    assert(metrics.miss<2,'Expected the approach to stay open');
    assert(metrics.levels.every(s=>s.cover>30));
    if(metrics.orbit)assert(metrics.orbit.maxJump<.104,'Abrupt change during one degree of travel');
    results.push(metrics)
  }
  writeFileSync(prefix+'.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
