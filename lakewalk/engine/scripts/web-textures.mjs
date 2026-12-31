import { chromium } from 'playwright';
import { readFileSync,writeFileSync } from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  const page=await browser.newPage();
  for(const name of process.argv.slice(2)){
    const src='data:image/png;base64,'+readFileSync('art-source/'+name+'.png').toString('base64');
    const data=await page.evaluate(async src=>{
      const img=new Image();img.src=src;await img.decode();
      const c=document.createElement('canvas');
      c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);
      return c.toDataURL('image/webp',.955)
    },src);
    const b=Buffer.from(data.split(',')[1],'base64');writeFileSync('public/art/'+name+'.webp',b);
    console.log(name,b.byteLength)
  }
}finally{await browser.close()}
