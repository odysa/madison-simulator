// Mix game sounds on the same clock as the recorded frames. No live game
// or graphics context is needed for this pass. See docs/reels.md.
import {chromium} from 'playwright';
import {reel,timeline} from './reel-edits.mjs';
import {mkdtempSync,readFileSync,writeFileSync,linkSync,copyFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const env=process.env,project=reel(env.REEL),published=project.name!=='walk';
const dir=resolve(env.OUT||project.out);
const file=project.name==='vertical'?'madverse-vertical.mp4':'madverse.mp4';
const dest=resolve(env.FILM||(published?join(dir,file):'../Madverse.mp4'));
const cuts=process.argv.slice(2);
const decision=timeline(project,id=>JSON.parse(readFileSync(join(dir,id,'track.json'),'utf8')),cuts);
const {rate,width,height,seconds,frames}=decision;
const web=published&&!cuts.length&&!env.ENCODE_WIDTH;
const display=web?project.display:Number(env.ENCODE_WIDTH||width);
const rows=2*Math.round(display*height/width/2);
assert(Number.isInteger(display)&&display>0&&display%2===0&&rows>0,'Choose an even output width');
const image=mkdtempSync(join(dir,'sequence-')),snd=join(image,'ambient.s16le');
// Keep a record of each edit without copying a gigabyte of source frames.
// Removable drives and some shared filesystems only support regular copies.
for(const [i,{key,k,cut}] of frames.entries()){
  if(cut)console.log('Edit',i,key,k);
  const src=join(dir,key,String(k).padStart(4,'0')+'.jpg');
  const target=join(image,String(i).padStart(5,'0')+'.jpg');
  try{linkSync(src,target)}catch{copyFileSync(src,target)}
}
writeFileSync(join(image,'edits.json'),JSON.stringify(decision));
console.log('Edit record',join(image,'edits.json'));

const browser=await chromium.launch({executablePath:env.CHROME||'/usr/bin/chromium'});
const page=await browser.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
try{
  const url=new URL('mix-audio.html',env.URL||'http://127.0.0.1:5174/').href;
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Review</title><link rel="icon" href="data:,">'}));
  await page.goto(url);
  const recording=await page.evaluate(async({frames,rate,seconds,published})=>{
    const {Outdoors}=await import('/src/audio.js');
    const {TackleSound}=await import('/src/fishing-audio.js');
    const {file,random,readCampus}=await import('/src/geo.js');
    const audio=new Outdoors(await readCampus(),true);
    const ac=new OfflineAudioContext(2,Math.round(seconds*48000),48000);
    let now=0;
    audio.ctx={
      get currentTime(){return now},
      createGain:()=>ac.createGain(),
      createBufferSource:()=>{
        const src=ac.createBufferSource(),start=src.start.bind(src);
        src.start=(when,offset,len)=>start(now+when,offset,len);
        return src
      }
    };
    audio.mix=ac.createGain();
    const fade=ac.createGain();fade.connect(ac.destination);audio.mix.connect(fade);
    fade.gain.setValueAtTime(0,0);
    fade.gain.linearRampToValueAtTime(1,Math.min(published?.265:.56,seconds*.2));
    fade.gain.setValueAtTime(1,Math.max(seconds-.78,seconds*.7));
    fade.gain.linearRampToValueAtTime(0,seconds);
    await Promise.all(['steps','bell','bike','lake','grove','dinghy','luff','hall'].map(async key=>{
      const src=await fetch(await file('sound/'+key+'.mp3'));
      if(!src.ok)throw Error('Missing audio: '+key);
      audio.buffers[key]=await ac.decodeAudioData(await src.arrayBuffer());
      if(key==='steps'||key==='bell')return;
      const loop=ac.createBufferSource();
      loop.loop=true;loop.buffer=audio.buffers[key];
      const amp=ac.createGain();amp.gain.value=0;
      loop.connect(amp);amp.connect(audio.mix);loop.start();
      audio.tracks[key]={source:loop,gain:amp.gain};
    }));
    // Offline scheduling uses the frame clock and predecoded loops.
    // TackleSound already schedules its own absolute start times.
    audio.layer=function(key,level,rate=1){
      const {gain,source}=audio.tracks[key];
      gain.setTargetAtTime(level,now,level?.127:.088);
      source.playbackRate.setTargetAtTime(rate,now,.19);
    };
    const tackle=new TackleSound({enabled:true,zone:'game',mix:audio.mix,ctx:{
      get currentTime(){return now},state:'running',sampleRate:ac.sampleRate,
      createGain:()=>ac.createGain(),createBuffer:(...v)=>ac.createBuffer(...v),
      createBufferSource:()=>ac.createBufferSource()
    }});
    audio.mode('game');
    const initial=Math.random;
    try{
      Math.random=random(695);
      for(let i=0;i<frames.length;i++){
        const item=frames[i];now=i/rate;
        if(published&&item.cut){
          audio.px=Infinity;
          audio.indoor=item.inside||null;
          audio.fade();
        }
        audio.update(item,item);
        for(const event of item.events||[])tackle.event(event,item);
        if(Number.isFinite(item.reeling))tackle.update(item);
        if(item.step)audio.step(false);
        if(item.bell)audio.ring();
      }
    }finally{Math.random=initial}
    const buf=await ac.startRendering(),L=buf.getChannelData(0),R=buf.getChannelData(1);
    const pcm=new Int16Array(buf.length*2);
    let peak=0,energy=0;
    for(let i=0;i<buf.length;i++){
      peak=Math.max(peak,Math.abs(L[i]),Math.abs(R[i]));
      energy+=L[i]*L[i]+R[i]*R[i];
    }
    const gain=Math.min((published?.841:.856)/peak,(published?.071:.046)/Math.sqrt(energy/pcm.length));
    for(let i=0;i<buf.length;i++){
      pcm[i*2]=Math.round(L[i]*gain*32767);
      pcm[i*2+1]=Math.round(R[i]*gain*32767)
    }
    const bytes=new Uint8Array(pcm.buffer);
    let s='';
    for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return {b:btoa(s),gain,peak,samples:buf.length};
  },{frames,rate,seconds,published});
  assert.deepEqual(errors,[]);
  const {b,...meters}=recording;console.log({width,height,seconds,rate,...meters});
  assert(meters.peak>0&&isFinite(meters.gain)&&meters.samples===Math.round(48000*seconds));
  writeFileSync(snd,Buffer.from(b,'base64'))
}finally{await browser.close()}
// For the two watch pages, use the delivery dimensions and separate
// two-pass budgets. A custom order or ENCODE_WIDTH exports a CRF master.
let scale='scale='+display+':'+rows+':flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,setsar=1,format=yuv420p';
if(published)scale+=',fade=t=out:st='+Math.max(0,seconds-.5)+':d=0.5';
const movie=join(image,'tour.mp4');
const input=['-loglevel','error','-y','-framerate',String(rate),'-i',join(image,'%05d.jpg')];
const video=['-vf',scale,'-c:v','libx264','-t',String(seconds),'-colorspace','bt709',
  '-color_primaries','bt709','-color_trc','bt709','-color_range','tv'];
const encode=args=>execFileSync('ffmpeg',[...input,...args],{stdio:'inherit'});
if(web){
  const b=project.kbps;
  video.push('-g','48','-b:v',b+'k','-maxrate',Math.round(1.54*b)+'k','-bufsize',2*b+'k','-passlogfile',join(image,'pass'));
  encode([...video,'-pass','1','-an','-f','null','-']);
  video.push('-pass','2')
}else video.push('-crf','15','-preset','slow');
encode(['-f','s16le','-ar','48000','-ac','2','-i',snd,...video,
  '-c:a','aac','-b:a',web?'160k':'192k','-movflags','+faststart',
  '-metadata',published?'title=Madverse · A fall afternoon at UW–Madison':'title=Madverse',
  '-metadata','artist=Madverse',
  '-metadata','copyright=Map data © OpenStreetMap contributors (ODbL 1.0). https://www.openstreetmap.org/copyright',
  '-metadata','comment=Captured in the WebGL game. Play at https://odysa.github.io/madison-simulator/ • Credits and map data in About.',movie]);
const {streams:[picture,sound]}=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_streams',movie]));
assert.equal(+picture.nb_frames,frames.length);
assert.equal(picture.width,display);
assert.equal(picture.height,rows);
assert(sound.codec_name==='aac'&&sound.channels===2&&+sound.sample_rate===48000);
assert(Math.abs(Number(sound.duration)-seconds)<.03,'Audio duration differs from film');
if(dest!==movie)copyFileSync(movie,dest);
console.log('Wrote',dest);
