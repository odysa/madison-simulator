/** Radiance environment compiler for a panoramic, high-resolution sky.
 * The runtime interpolates the upper hemisphere, the water surface and
 * glass materials from the same light field. See public/credits.txt.
 */
import {FloatType} from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {chromium} from 'playwright';
const afternoon=process.argv.includes('--afternoon');
const sky=afternoon?'hilly_terrain_01_puresky':'kloofendal_48d_partly_cloudy_puresky';
const path=process.env.MENDOTA_DATA||'../scratch/sources',trial=process.argv.includes('--test');
const target=process.env.OUT||'/tmp';
if(!trial&&!existsSync(path+'/'+sky+'_4k.hdr')){
  const file=sky+'_4k.hdr';
  const res=await fetch('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/'+file);
  if(!res.ok)throw Error(res.status+' '+file);
  writeFileSync(path+'/'+file,new Uint8Array(await res.arrayBuffer()))
}
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  const page=await browser.newPage();
  const decoder=new HDRLoader().setDataType(FloatType);
  const files=trial?readdirSync(path).filter(k=>k.endsWith('_puresky_1k.hdr')):[sky+'_4k.hdr'];
  const images=[];
  for(const file of files){
    const bytes=readFileSync(path+'/'+file);
    const {width,height,data}=decoder.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    const count=width*height*.5;
    const rgba=new Uint8ClampedArray(count*4);
    const list=[];
    for(let i=0;i<count;i+=73)list.push(data[i*4+1]);
    list.sort((a,b)=>a-b);
    const e=(afternoon?.456:.513)/list[Math.floor(list.length*.48)];
    const white=afternoon?[1.052,1,1.013]:[.91,1,1.15];
    let peak=0,u=0,v=0;
    for(let i=0;i<count;i++){
      const j=i*4;
      if(data[j+1]>peak){
        u=i%width/width;v=Math.floor(i/width)/height;peak=data[j+1]
      }
      for(let k=0;k<3;k++){
        const c=Math.max(0,data[j+k]*e*white[k]);
        const value=c*(1.61*c+.326)/(c*(1.58*c+1.028)+.416);
        rgba[j+k]=Math.sqrt(value)*255
      }
      rgba[j+3]=255
    }
    console.log(file,'peak elevation',90-180*v,'azimuth fraction',u,'exposure',e);
    images.push({pixels:Buffer.from(rgba.buffer).toString('base64'),w:width,h:height/2})
  }
  const out=await page.evaluate(({images,trial})=>{
    const page=document.createElement('canvas');
    page.width=trial?762:images[0].w;
    const height=trial?175:images[0].h;
    page.height=height*images.length;
    const output=page.getContext('2d');
    images.forEach(({pixels,w,h},i)=>{
      const bytes=Uint8ClampedArray.from(atob(pixels),v=>v.charCodeAt(0));
      const layer=document.createElement('canvas');
      layer.width=w;layer.height=h;
      layer.getContext('2d').putImageData(new ImageData(bytes,w,h),0,0);
      output.drawImage(layer,0,i*height,page.width,height)
    });
    return page.toDataURL(trial?'image/jpeg':'image/webp',.956);
  },{images,trial});
  const result=Buffer.from(out.split(',')[1],'base64');
  writeFileSync(trial?target+'/radiance.jpg':afternoon?'public/art/afternoon.webp':'public/art/daylight.webp',result);
  console.log('Packed',result.length)
}finally{await browser.close()}
