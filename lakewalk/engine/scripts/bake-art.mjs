/** Bake the original tile materials and transparent botanical textures in a
 * canvas at build time. This keeps the browser's first frame fast. */
import { chromium } from 'playwright';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {bake} from './paint.js';
const dir='public/art';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  const page=await browser.newPage();
  page.on('console',m=>console.log(m.text()));
  const sources={};
  const selected=process.env.PROCEDURAL?{}:{
    "1": "grass_ground",
    "2": "concrete_floor_02",
    "3": "asphalt_02",
    "4": "brick_pavement_02",
    "5": "stadium_limestone_gravel_floor",
    "6": "dry_decay_leaves",
    "7": "red_bricks_04",
    "8": "old_sandstone_02",
    "9": "large_sandstone_blocks_01",
    "10": "concrete_pavement_02",
    "11": "trident_maple_bark",
    "13": "grey_roof_tiles_02",
    "15": "sandstone_blocks_04"
};
  for(const [layer,id] of Object.entries(selected)){
    const file=(process.env.MENDOTA_DATA||'../scratch/sources')+'/textures/'+id+'.jpg';
    if(existsSync(file))sources[layer]='data:image/jpeg;base64,'+readFileSync(file).toString('base64');
  }
  const pack=await page.evaluate(bake,sources);
  for(const [key,data] of Object.entries(pack)){
    const buf=Buffer.from(data.split(',')[1],'base64');writeFileSync(dir+'/'+key+'.webp',buf);
    console.log(key,buf.byteLength,'bytes');
  }
  console.log('External layers',Object.keys(sources));
}finally{await browser.close()}
