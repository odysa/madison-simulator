// URL=<Vite URL> OUT=<folder> [MOBILE=1] node tests/tree-fit-live.mjs [lakeshore bascom,1]
// Measure actual standing populations in original world space. The
// frame is cropped with the render target viewport to preserve the game
// lens, shadow cascades, texture mip footprint, branch wind and exposure.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
const {argv,env}=process,phone=env.MOBILE==='1';
const requested=argv.length>2?argv.slice(2):['lakeshore','bascom','terrace,1'];
const quality=Number(env.Q??(phone?0:1)),samples=Number(env.SAMPLES||12);
const {browser,page,errors}=await launch(...(phone?[393,722,true]:[1120,630]));
const prefix=(env.OUT||'../scratch')+'/consistency-'+(env.TAG||'test');
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  const results=[];
  for(const stop of requested){
    const [spot,flag='0']=stop.split(',');
    const {metrics,jpeg,glError,actual,viewport,passes}=await page.evaluate(async ({spot,late,quality,samples})=>{
      const {settings,atlas,game:g}=tour;
      const T=await import('/scripts/three.mjs');
      const {stand,identity}=await import('/src/foliage.js');
      const {release}=await import('/src/mesh.js');
      const {updateCanopy}=await import('/src/near-canopy.js');
      const here=atlas.pins.find(p=>p.place.id===spot).place;
      settings.quality=String(quality);
      await g.setAfternoon(late);
      g.time=12;
      g.relocate(here);
      // Observe real draws in the game, including the oblique water
      // camera and the shadow map. The magnified probes below are separate.
      const {light,world:w,camera,renderer:r}=g,gl=r.getContext();
      const draw=r.renderBufferDirect,upload=gl.bufferData;
      const uploads=new WeakSet(),seen=new WeakSet();
      const passes={field:[0,0],shadow:[0,0],mirror:[0,0],bytes:0,uploaded:0};
      gl.bufferData=function(target,data,...rest){
        if(ArrayBuffer.isView(data))uploads.add(data.buffer);
        return upload.call(this,target,data,...rest)
      };
      r.renderBufferDirect=function(eye,scene,geo,mat,...rest){
        const a=geo.attributes;
        const far=!!a.flanks;
        if(far||a.tile&&a.tint&&a.normal?.array instanceof Int16Array){
          const side=eye===g.weather.mirrorCam?'mirror':eye===light.shadowCamera?'shadow':'field';
          passes[side][Number(far)]++;
          const buffers=new Set([geo.index.array]);
          for(const v of Object.values(a))buffers.add(v.array);
          for(const {buffer} of buffers)if(!seen.has(buffer)){
            seen.add(buffer);passes.bytes+=buffer.byteLength;
            if(uploads.has(buffer))passes.uploaded+=buffer.byteLength
          }
        }
        return draw.call(this,eye,scene,geo,mat,...rest)
      };
      try{g.render(0,{force:true,photo:true})}
      finally{r.renderBufferDirect=draw;gl.bufferData=upload}
      passes.water=g.weather.waterUniforms.hasMirror.value>0;
      const old=r.getRenderTarget(),bg=r.getClearColor(new T.Color()),alpha=r.getClearAlpha();
      const scene=new T.Scene(),eye=camera.position;
      const H=g.canvas.height,s=244;
      const probe=new T.PerspectiveCamera(camera.fov,1,.05,810);
      probe.position.copy(eye);
      const pixelsPerRadian=.5*H/Math.tan(.5*camera.fov*Math.PI/180);
      const target=new T.WebGLRenderTarget(s,s,{samples:quality?4:0});
      const crop=Math.round((s-H)/2);
      target.viewport.set(crop,crop,H,H);
      const metrics=[];
      const row=140,cols=3;
      const sheet=document.createElement('canvas');
      sheet.width=row*cols*2;sheet.height=2*(row+18)*Math.ceil(samples/cols);
      const ctx=sheet.getContext('2d');
      ctx.fillStyle='#151a20';ctx.fillRect(0,0,sheet.width,sheet.height);
      ctx.fillStyle='#e9ede9';ctx.font='12px monospace';
      const tile=document.createElement('canvas');
      tile.width=tile.height=s;
      const tc=tile.getContext('2d',{willReadFrequently:true});
      const frame=tc.createImageData(s,s);
      const lens=(x,z)=>Math.hypot(x-eye.x,z-eye.z);
      const adjacent=w.trees.filter(t=>t[2]>=6&&lens(...t)<184);
      r.setClearColor(0,0);
      r.setRenderTarget(target);
      const screenshot=(t,lod,px,py,span)=>{
        const node=stand([t],w,light,lod);
        if(lod===0)updateCanopy(new Map([[0,{lod:0,node}]]),eye.x,eye.z,quality,probe);
        scene.add(node);
        r.render(scene,probe);
        const data=new Uint8Array(s*s*4);
        r.readRenderTargetPixels(target,0,0,s,s,data);
        release(node);
        let mass=0,strength=0,core=0,luma=0,red=0,green=0,blue=0,cx=0,cy=0,edge=0;
        let rim=0,delta=0,neighbors=0;
        const clear=[137,164,190],rgb=frame.data;
        for(let j=0;j<s;j++)for(let i=0;i<s;i++){
          const p=(j*s+i)*4,q=((s-1-j)*s+i)*4;
          const r=data[p],g=data[p+1],b=data[p+2],a=data[p+3];
          const mask=Math.sqrt(a/255);
          for(let k=0;k<3;k++)rgb[q+k]=data[p+k]+(1-mask)*clear[k];
          rgb[q+3]=255;
          strength+=mask;
          if(a<95)continue;
          if(!i||!j||i===s-1||j===s-1)edge++;
          mass++;cx+=i;cy+=j;
          for(const q of [p-4,p+4,p-4*s,p+4*s]){
            const aa=data[q+3]||0;
            if(aa<95)rim++;
            if(a<230||aa<230)continue;
            const grad=.242*(r-data[q])+.67*(g-data[q+1])+.088*(b-data[q+2]);
            delta+=Math.abs(grad);neighbors++
          }
          if(a<230)continue;
          core++;red+=r;green+=g;blue+=b;luma+=.242*r+.67*g+.088*b
        }
        tc.putImageData(frame,0,0);
        const side=Math.round(Math.min(s,span*1.29));
        if(side)ctx.drawImage(tile,(s-side)/2,(s-side)/2,side,side,px,py,row,row);
        const norm=n=>Math.round(n/Math.max(1,core));
        return {data,stats:{lod,mass,edge,core,lit:norm(luma),rgb:[red,green,blue].map(norm),
          rim:+(rim/Math.sqrt(Math.max(1,mass))).toFixed(3),gradient:+(delta/Math.max(1,neighbors)).toFixed(3),
          strength:Math.round(strength),cx:+(cx/mass).toFixed(3),cy:+(cy/mass).toFixed(3)}}
      };
      for(let model=0;model<2;model++){
        const lo=quality?[40,119][model]:[32,83][model],hi=quality?[79,180][model]:[66,141][model];
        const groups=[[],[],[],[]];
        for(const t of adjacent){
          const d=lens(...t),span=pixelsPerRadian*t[2]/d;
          if(d<lo||d>hi||span<28||span>183)continue;
          groups[identity(t).species].push({t,d,span})
        }
        for(const a of groups)a.sort((a,b)=>a.t.id%571-b.t.id%571);
        const gather=[];
        while(gather.length<samples&&groups.some(g=>g.length)){
          for(const g of groups)if(g.length&&gather.length<samples)gather.push(g.pop())
        }
        for(const [k,{t,d,span}] of gather.entries()){
          const [x,z,h]=t,y=w.altitude(x,z)+h*.559;
          probe.lookAt(x,y,z);probe.updateMatrixWorld();
          const px=k%cols*2*row,py=(Math.floor(k/cols)+model*Math.ceil(samples/cols))*(row+18);
          const left=screenshot(t,model,px,py,span);
          const right=screenshot(t,model+1,px+row,py,span);
          const a=left.stats,b=right.stats;
          let common=0;
          for(let j=3;j<left.data.length;j+=4)common+=left.data[j]>94&&right.data[j]>94;
          const dice=2*common/Math.max(1,a.mass+b.mass),id=t.id;
          const center=Math.hypot(a.cx-b.cx,a.cy-b.cy)/span;
          metrics.push({id,species:identity(t).species,spot,late,model,d:+d.toFixed(2),span:+span.toFixed(2),
            height:h,a,b,dice:+dice.toFixed(4),center:+center.toFixed(4)});
          ctx.fillText(id+'  '+Math.round(d)+'m  L'+model+'–'+(model+1)+'    '+a.lit+' '+b.lit+'   '+Math.round(dice*100)+'%',px+6,py+row+13)
        }
      }
      r.setRenderTarget(old);r.setClearColor(bg,alpha);
      target.dispose();
      return {metrics,passes,glError:gl.getError(),actual:g.q,viewport:H,jpeg:sheet.toDataURL('image/jpeg',.983)}
    },{spot,late:!!Number(flag),quality,samples});
    console.log(spot,flag,'H',viewport,'pairs',metrics.length,'coverage',metrics.map(x=>x.a.mass+x.b.mass).join(' '));
    console.log('Packed draws',spot,JSON.stringify(passes));
    assert.equal(glError,0);
    assert.equal(passes.shadow[1],0);
    assert(passes.bytes>=passes.uploaded);
    if(spot==='lakeshore'||spot==='bascom'){
      assert(passes.bytes>0);
      assert(passes.field[0]>0&&passes.field[1]>0);
      assert(passes.shadow[0]>0);
      if(passes.water)assert(passes.mirror[0]+passes.mirror[1]>0)
    }
    assert.equal(actual,quality);
    assert.deepEqual(errors,[]);
    assert(metrics.length>0&&metrics.every(x=>x.a.mass&&x.b.mass));
    writeFileSync(prefix+'-'+spot+'-'+flag+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));
    results.push(...metrics);
    writeFileSync(prefix+'.json',JSON.stringify(results));
  }
  // Ignore clipped and subpixel silhouettes only in aggregate statistics.
  for(const model of [0,1]){
    const rows=results.filter(r=>r.model===model&&!r.a.edge&&!r.b.edge&&r.a.core>45&&r.b.core>45);
    if(!rows.length)continue;
    const mean=f=>+(rows.reduce((s,r)=>s+f(r),0)/rows.length).toFixed(4);
    const dice=mean(r=>r.dice),areaError=mean(r=>Math.abs(r.b.mass/r.a.mass-1));
    const centerError=mean(r=>r.center),lightError=mean(r=>Math.abs(r.a.lit-r.b.lit));
    console.log({model,pairs:rows.length,dice,areaError,centerError,lightError});
    if(rows.length>=15){
      assert(dice>[.76,.66][model]);
      assert(areaError<[.102,.16][model]);
      assert(centerError<[.028,.066][model]);
      assert(lightError<12)
    }
  }
}finally{await browser.close()}
