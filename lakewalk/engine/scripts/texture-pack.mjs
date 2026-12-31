/** Export the four original tree sprays, ground, gardens and finishes as GPU tiles.
 * The source sheets are retained separately from the compressed game assets. */
import { chromium } from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 const src=['branches','surfaces','gardens','finish','leaves'].map(x=>'data:image/png;base64,'+readFileSync('art-source/'+x+'.png').toString('base64'));
 const data=await page.evaluate(async sources=>{
   const atlas=document.createElement('canvas');
   atlas.width=2048;atlas.height=512*sources.length;const c=atlas.getContext('2d');
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   for(const [row,uri] of sources.entries()){
     const image=new Image();image.src=uri;await image.decode();
     const w=image.width/2,h=image.height/2;
     for(let i=0;i<4;i++){
       const inset=row?2.5:1.4;
       c.drawImage(image,w*(i%2)+inset,h*(i>>1)+inset,w-2*inset,h-2*inset,i*512,row*512,512,512)
     }
   }
   return atlas.toDataURL('image/webp',.95)
 },src);
 const buf=Buffer.from(data.split(',')[1],'base64');writeFileSync('public/art/natural.webp',buf);
 console.log('Packed textures',buf.byteLength)
}finally{await browser.close()}
