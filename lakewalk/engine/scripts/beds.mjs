/** Pack four original plant cutouts with gutters for alpha-tested mipmaps. */
import {chromium} from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 const dataUrl='data:image/png;base64,'+readFileSync('art-source/perennials.png').toString('base64');
 const data=await page.evaluate(async src=>{
   const c=document.createElement('canvas');c.width=c.height=1024;
   const g=c.getContext('2d');g.imageSmoothingQuality='high';
   const sheet=new Image();sheet.src=src;await sheet.decode();
   const frames=[[39,4,524,583],[605,0,647,596],[0,587,583,667],[596,610,658,644]];
   for(let i=0;i<4;i++){
     g.drawImage(sheet,...frames[i],(i%2)*512+6,Math.floor(i/2)*512+6,500,500)
   }
   return c.toDataURL('image/webp',.945)
 },dataUrl);
 const bytes=Buffer.from(data.split(',')[1],'base64');writeFileSync('public/art/perennials.webp',bytes);
 console.log('Perennials',bytes.length)
}finally{await browser.close()}
