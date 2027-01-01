// Prepare thumbnails from in-game photos and the menu still lifes.
// Requires ffmpeg with libwebp support. The game loads these only when
// the activities list is opened.
import {mkdirSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {activityList} from '../src/activities.js';
const dir='public/art/activities';
mkdirSync(dir,{recursive:true});
let total=0;
for(const {id,race,trip} of activityList){
  const still={brats:'beer',brat:'brat',chicken:'chicken'}[id];
  const src=still?'public/art/counters/'+still+'.webp':'docs/screenshots/'+id+'.jpg';
  const dest=dir+'/'+id+'.webp';
  // Games use an in-engine render. No source still is needed.
  if(id==='pool'||id==='bags'||id==='bowling'||id==='fieldgoal'||id==='badminton'||race||trip||id==='flock'){
    total+=statSync(dest).size;
    continue
  }
  const cut=id==='pike'?'crop=iw*.8:ih*.7:iw*.1:ih*.148,':id==='kayak'?'crop=iw*.82:ih*.77:iw*.09:ih*.12,':'';
  execFileSync('ffmpeg',['-loglevel','error','-y','-i',src,'-vf',
    cut+'scale=360:190:force_original_aspect_ratio=increase:flags=lanczos,crop=360:190',
    '-frames:v','1','-c:v','libwebp','-quality','78','-compression_level','6',dest]);
  total+=statSync(dest).size
}
console.log(activityList.length+' pictures · '+total+' bytes')
