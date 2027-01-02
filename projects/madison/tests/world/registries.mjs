import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {art,getImage,pantry} from '#madison/render/materials/art.js';
import {union,college,redgym} from '#madison/world/levels/campus/interiors/interiors.js';
import {sounds} from '#madison/audio/sounds.js';
import {assetUrl} from '#src/game-assets.js';
import {scenes} from '#madison/world/levels/campus/interiors/scene-registry.js';
import {INDOORS} from '#src/indoor-sites.js';
import {activities} from '#madison/gameplay/activities/activity-registry.js';
import {activityList} from '#src/activities.js';
import {resolveDestination} from '#src/destinations.js';

const paths=new Set();
function check({path}){
  assert(statSync(new URL('../../../../public/'+path,import.meta.url)).isFile(),path);
  paths.add(path)
}
for(const compact of [true,false]){
  const {images,sheets}=art(compact);
  for(const entry of [...Object.values(images),...sheets]){
    assert.equal(entry.path.startsWith('art/compact/'),compact);
    check(entry)
  }
}
check(pantry);
for(const entries of [union,college,redgym,sounds])Object.values(entries).forEach(check);
assert.equal(union.tiles,redgym.tiles);

assert.deepEqual(Object.keys(scenes).sort(),INDOORS.map(site=>site.slug).sort());
const games=activityList.filter(a=>a.game||a.pool).map(a=>a.game||a.id);
assert.deepEqual(Object.keys(activities).sort(),games.sort());
for(const [id,{venue}] of Object.entries(activities)){
  if(id!=='pool')assert(resolveDestination(venue),id)
}
for(const card of activityList){
  if(card.inside)assert(Object.hasOwn(scenes,card.inside));
  check({path:'art/activities/'+card.id+'.webp'})
}

const original=globalThis.fetch;
try{
  let requests=0;
  globalThis.fetch=async url=>{
    requests++;
    if(url==='./art/woods.webp')return new Response(null,{status:404});
    return new Response(url)
  };
  const failed=getImage('woods');
  assert.equal(failed,getImage('woods'));
  await assert.rejects(failed,/404/);
  await assert.rejects(getImage('woods'),/404/);
  assert.equal(requests,2);

  const sheet=art().sheets[0];
  const first=sheet.load();
  assert.equal(first,sheet.load());
  assert.equal(await (await first).text(),'./'+sheet.path);
  assert.notEqual(await sheet.load(),await first);
  assert.equal(requests,4);

  const [a,b]=await Promise.all([sounds.bell.load(),sounds.bell.load()]);
  assert.notEqual(a,b);
  const loader={loadAsync:async url=>({url})};
  assert.notEqual(await union.tiles.load(loader),await redgym.tiles.load(loader));
  globalThis.MENDOTA_FILES={[sheet.path]:'data:image/webp,offline'};
  assert.equal(assetUrl(sheet.path+'?v=1'),'data:image/webp,offline');
  globalThis.fetch=original;
  assert.equal(await (await sheet.load()).text(),'offline')
}finally{
  globalThis.fetch=original;
  delete globalThis.MENDOTA_FILES
}
console.log('Checked',paths.size,'resource paths, scene and game entries, sharing, retries and offline loading.');
