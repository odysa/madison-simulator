/** Make the compact GPU atlas set. On memory-limited touch devices this
 * avoids fetching and transiently decoding the desktop atlas in the first
 * place. The source resolution always remains available in the desktop set. */
import {chromium} from 'playwright';
import {readFileSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs';
const source='public/art/',dir=source+'compact/';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage();
  for(const file of readdirSync(source).filter(f=>f.endsWith('.webp')&&(!process.argv[2]||process.argv.slice(2).includes(f)))){
    const src=readFileSync(source+file);
    const url=await page.evaluate(async src=>{
      const im=new Image();im.src=src;await im.decode();
      const c=document.createElement('canvas');
      c.width=im.width>>1;c.height=im.height>>1;
      const ctx=c.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(im,0,0,c.width,c.height);
      return c.toDataURL('image/webp',.953)
    },'data:image/webp;base64,'+src.toString('base64'));
    const result=Buffer.from(url.split(',')[1],'base64');
    writeFileSync(dir+file,result);console.log(file,src.length,result.length)
  }
}finally{await browser.close()}
