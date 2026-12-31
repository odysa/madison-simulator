// A native canvas capture from the Vite development page. See docs/reels.md
// for stills, pilots, resumable takes and the two public film edits.
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync,readFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import {reel,selected,resume} from './reel-edits.mjs';

const env=process.env,project=reel(env.REEL),clips=selected(project,process.argv.slice(2));
const W=Number(env.WIDTH??project.width),H=Number(env.HEIGHT??project.height);
const fps=Number(env.FPS??24),quality=env.Q||'2',pilot=env.PILOT==='1';
const still=env.FRAME==null?null:Number(env.FRAME);
const out=env.OUT??=project.out+(pilot?'-pilot':'');
assert(['0','1','2'].includes(quality)&&[W,H].every(n=>Number.isInteger(n)&&n>0));
assert(W*H<=[1.12e6,2.44e6,Infinity][quality],'Viewport exceeds the selected quality budget');
assert(Number.isInteger(fps)&&fps>=4&&fps<=120);
if(still!=null)assert(!pilot&&Number.isInteger(still)&&still>=0&&clips.every(s=>still<Math.round(s.seconds*fps)),
  'FRAME must be in range for every selected shot, without PILOT');

const url=new URL(env.URL||'http://127.0.0.1:5174/');
url.searchParams.set('quality',['performance','balanced','high'][quality]);
url.searchParams.set('light',clips[0].late?'afternoon':'morning');
if(project.name!=='walk'&&!url.searchParams.has('rt'))url.searchParams.set('rt','on');
env.URL=url.href;
const {launch}=await import('./screen.mjs');
const {browser,page,errors}=await launch(W,H);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:180000});
  await page.evaluate(async()=>{
    const {recorder}=await import('/tests/reel-path.mjs');
    window.prepareClip=recorder(window.tour)
  });
  for(const shot of clips){
    const dir=join(out,shot.id),n=Math.round(shot.seconds*fps);
    const warm=Number(env.WARM??(project.name==='walk'||project.name==='landscape'&&shot.inside?4:5));
    assert(Number.isInteger(warm)&&warm>=0);
    const path=join(dir,'track.json'),measures=[];
    const track={shot,W,H,fps,n,quality,pilot,measures};
    const file=k=>join(dir,String(k).padStart(4,'0')+(still==null?'.jpg':'.png'));
    mkdirSync(dir,{recursive:true});
    if(still==null&&existsSync(path)&&env.RETAKE!=='1'){
      const saved=JSON.parse(readFileSync(path,'utf8'));
      measures.push(...resume(track,saved,k=>existsSync(file(k))))
    }
    const from=still??measures.length;
    if(from===n){console.log('Complete',shot.id);continue}
    console.log('Preparing',shot.id,{W,H,fps,n,quality,warm,from});
    await page.evaluate(async options=>{window.takeFrame=await window.prepareClip(options)},{shot,quality,warm,fps});
    const clock=performance.now();
    // Give the camera and temporal effects a short run-in before saving.
    const preroll=still==null?12:Math.min(warm,12);
    for(let k=Math.max(0,from-preroll);k<n;k++){
      if(pilot&&k!==0&&k!==Math.floor(n/2)&&k!==n-1)continue;
      const type=k<from?null:still==null?'image/jpeg':'image/png';
      const frame=await page.evaluate(([k,type])=>window.takeFrame(k,type),[k,type]);
      assert.deepEqual(errors,[]);
      if(k<from)continue;
      const {image,...data}=frame;
      assert.equal(data.gl,0);
      // High can supersample on hardware. Preserve the native pixels and
      // let the encoder scale exactly once, after the shots are cut.
      assert(data.width>=W&&data.height>=H&&Math.abs(data.width*H-data.height*W)<=W+H);
      if(measures.length)assert(data.width===measures[0].width&&data.height===measures[0].height,
        'Canvas resolution changed in '+shot.id+'. Use RETAKE=1.');
      assert(Math.abs(data.time-shot.time-k/fps)<1e-5);
      assert(image.startsWith('data:'+type+';base64,')&&image.length>W*H*.049,'Blank frame '+shot.id+' #'+k);
      if(shot.mode==='sail')assert(data.speed>2&&data.depth>0,'Boat obstructed');
      if(shot.seed!=null){
        if(shot.id!=='cast')assert(data.mm>0,'Missed strike');
        if(shot.id==='jump'&&k===Math.floor(n/2))assert(data.depth<-.18,'Missed leap');
        if(k===n-1)assert.equal(data.phase,{cast:'retrieve',jump:'fight',catch:'landed'}[shot.id])
      }
      // Replace the file, preserving any existing edit's hard-linked frame.
      const target=file(k);
      writeFileSync(target+'.new',Buffer.from(image.split(',')[1],'base64'));
      renameSync(target+'.new',target);
      if(still!=null){console.log('Wrote',file(k),data.width,data.height);break}
      measures.push({k,...data});
      writeFileSync(path+'.new',JSON.stringify(track));renameSync(path+'.new',path);
      if(pilot||k%12===0||k===n-1)
        console.log(shot.id,k,((performance.now()-clock)/1000).toFixed(2)+' s',data.x.toFixed(2),data.z.toFixed(2),data.vertices)
    }
  }
}finally{await browser.close()}
