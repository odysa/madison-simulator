// Diagnose a failed strict PNG comparison. Decode the full RGBA image in
// Chromium, including repeated captures of each build. This never changes
// the exact-match requirement of compare-replay.mjs or the saved images.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {dirname,join} from 'node:path';
import {chromium} from 'playwright';

const file=process.argv[2];
if(!file)throw Error('Pass a frames.json or frames.json.gz file');
const raw=readFileSync(file);
const r=JSON.parse((file.endsWith('.gz')?gunzipSync(raw):raw).toString());
assert(r.rounds>0&&r.places.length&&r.runs.length===r.rounds*2,'Incomplete comparison');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
const report={renderer:r.renderer,heads:r.heads,chromium:browser.version(),pairs:[],repeats:[]};
try{
  const page=await browser.newPage();
  async function compare(place,left,right){
    const images=[left,right].map(key=>readFileSync(join(dirname(file),key+'-'+place+'.png')));
    const bytesEqual=images[0].equals(images[1]);
    const measured=await page.evaluate(async images=>{
      async function pixels(data){
        const image=new Image();
        image.src='data:image/png;base64,'+data;
        await image.decode();
        const {width,height}=image,c=new OffscreenCanvas(width,height);
        const ctx=c.getContext('2d');
        ctx.drawImage(image,0,0);
        return ctx.getImageData(0,0,width,height)
      }
      const [a,b]=await Promise.all(images.map(pixels));
      const {width,height}=a;
      if(width!==b.width||height!==b.height||!width||!height)throw Error('Capture size mismatch');
      let changed=0,absoluteError=0,peak=0;
      for(let i=0;i<a.data.length;i+=4){
        let different=false;
        for(let k=i;k<i+4;k++){
          const d=Math.abs(a.data[k]-b.data[k]);
          if(!d)continue;
          different=true;absoluteError+=d;peak=Math.max(peak,d)
        }
        if(different)changed++
      }
      return {width,height,changed,absoluteError,peak}
    },images.map(bytes=>bytes.toString('base64')));
    return {place,left,right,bytesEqual,...measured}
  }
  for(const id of r.places){
    assert(/^[a-z0-9_-]+$/i.test(id),'Invalid location');
    for(let i=0;i<r.rounds;i++){
      const group=key=>r.runs.find(row=>row.key===key&&row.round===i)?.scenarios.find(s=>s.id===id);
      const a=group('main'),b=group('pr');
      assert(a&&b,'Missing pair '+id);
      const pair=await compare(id,'main-'+i,'pr-'+i);
      assert.deepEqual([a.width,a.height],[pair.width,pair.height],id);
      report.pairs.push({...pair,geometryEqual:a.width===b.width&&a.height===b.height&&
        a.draws.length===r.frames&&b.draws.length===r.frames&&a.triangles.length===r.frames&&b.triangles.length===r.frames&&
        a.draws.every((v,j)=>v===b.draws[j])&&a.triangles.every((v,j)=>v===b.triangles[j])});
      if(i)for(const key of ['main','pr'])report.repeats.push(await compare(id,key+'-0',key+'-'+i))
    }
  }
  console.log(JSON.stringify(report,null,2))
}finally{await browser.close()}
