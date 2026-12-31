/** Build GPU material layers. Red and green hold tangent-space normals,
 * blue holds dry roughness, alpha stores cavity occlusion. Preserve the
 * texture set's UVs and use height to augment the fine normal signal. */
import { chromium } from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
const keys=['', 'grass_ground','concrete_floor_02','asphalt_02','brick_pavement_02',
 'stadium_limestone_gravel_floor','dry_decay_leaves','red_bricks_04','old_sandstone_02',
 'large_sandstone_blocks_01','concrete_pavement_02','trident_maple_bark','',
 'grey_roof_tiles_02','','sandstone_blocks_04'];
const input=process.env.MENDOTA_DATA||'../scratch/sources';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try {
  const page=await browser.newPage();
  const img=(file,type='jpeg')=>'data:image/'+type+';base64,'+readFileSync(file).toString('base64');
  await page.evaluate(()=>{
    window.out=document.createElement('canvas');
    out.width=out.height=2048;
    window.ctx=out.getContext('2d',{willReadFrequently:true});
    window.read=async function(src,index=0,n=1){
      const im=new Image();im.src=src;await im.decode();
      const c=document.createElement('canvas');c.width=c.height=512;
      const g=c.getContext('2d',{willReadFrequently:true});
      g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
      const dx=im.width/n,dy=im.height/n;
      g.drawImage(im,index%n*dx,Math.floor(index/n)*dy,dx,dy,0,0,512,512);
      return g.getImageData(0,0,512,512).data
    }
  });
  for(const [id,key] of keys.entries()){
    const pack=key?['nor_gl','arm','disp'].map(name=>img(input+'/textures/'+key+'_'+name+'.jpg')):[img('art-source/'+(id?'finish':'surfaces')+'.png','png')];
    const report=await page.evaluate(async ({id,pack})=>{
      const [n,arm,d]=pack.length>1?await Promise.all(pack.map(s=>read(s))):[null,null,await read(pack[0],id===0?1:id===12?0:2,2)];
      const t=ctx.createImageData(512,512),a=t.data;
      const h=(x,y)=>d[4*((y&511)*512+(x&511))+1];
      let rough=0,ao=0,xy=0;
      for(let y=0,i=0;y<512;y++)for(let x=0;x<512;x++,i+=4){
        const dx=h(x-1,y)-h(x+1,y),dy=h(x,y+1)-h(x,y-1);
        // Subtle height detail maintains the creases of the scanned bark.
        const gain=n?(id===11?.137:.065):id===12?.482:.387;
        a[i]=(n?n[i]:128)+dx*gain;
        a[i+1]=(n?n[i+1]:128)+dy*gain;
        a[i+2]=arm?arm[i+1]:(id===12?134:177)+(128-d[i+1])*.31;
        const cavity=((h(x-2,y)+h(x+2,y)+h(x,y-2)+h(x,y+2))*.25-h(x,y));
        a[i+3]=Math.round(Math.max(72,Math.min(255,(arm?arm[i]:255)-Math.max(0,cavity)*.52))/4)*4;
        rough+=a[i+2];ao+=a[i+3];xy+=Math.hypot(a[i]-128,a[i+1]-128)
      }
      ctx.putImageData(t,(id%4)*512,Math.floor(id/4)*512);
      return [rough,ao,xy].map(v=>Math.round(v/(512*512)))
    },{id,pack});
    console.log(id,key,...report);
  }
  const data=await page.evaluate(()=>out.toDataURL('image/webp',.925));
  const buffer=Buffer.from(data.split(',')[1],'base64');
  writeFileSync('public/art/relief.webp',buffer);
  console.log('Physically based material array, '+buffer.length+' bytes')
}finally{await browser.close()}
