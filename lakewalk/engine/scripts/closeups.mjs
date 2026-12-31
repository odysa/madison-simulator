/** Package CC0 colour + height at full resolution and a matching tangent-space
 * normal / roughness / AO stack. The physical scale is set in the game. */
import {chromium} from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
const path=(process.env.MENDOTA_DATA||'../scratch/sources')+'/textures/';
const materials=[
  ['bark_brown_02',119,106,88],
  ['bark_willow_02',121,109,96],
  ['Grass004',108,125,61],
  ['asphalt_02',89,89,91],
  ['leaf_scattered_gravel',116,90,69],
  ['concrete_floor_02',174,172,165],
  ['stadium_limestone_gravel_floor',163,146,126],
  ['dry_decay_leaves',113,77,47]
];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  const page=await browser.newPage();
  await page.evaluate(()=>{
    function surface(width,height){
      const c=document.createElement('canvas');c.width=width;c.height=height;
      const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';return g
    }
    const full=surface(1024,1024),half=surface(512,512);
    window.base=surface(4096,2048);window.props=surface(2048,1024);
    window.read=async (uri,small)=>{
      const img=new Image();img.src=uri;await img.decode();
      const g=small?half:full,s=g.canvas.width;
      g.drawImage(img,0,0,s,s);return g.getImageData(0,0,s,s).data
    }
  });
  for(const [i,[name,...target]] of materials.entries()){
    const ids=i===2?['_Color','_Displacement','_NormalGL','_Roughness','_AmbientOcclusion']:['','_disp','_nor_gl','_arm'];
    const data=ids.map(id=>'data:image/jpeg;base64,'+readFileSync(path+name+id+'.jpg').toString('base64'));
    const stats=await page.evaluate(async ({i,data,target})=>{
      const [diff,h,n,arm,occ]=await Promise.all(data.map((v,j)=>read(v,j>1)));
      const a=base.createImageData(1024,1024),b=props.createImageData(512,512);
      const sums=[0,0,0];let sum=0,square=0;
      for(let p=0;p<diff.length;p+=4){
        sums[0]+=diff[p];sums[1]+=diff[p+1];sums[2]+=diff[p+2];
        sum+=h[p];square+=h[p]*h[p];
      }
      const avg=sum/1048576,dev=Math.sqrt(square/1048576-avg*avg);
      const ratio=sums.map((a,j)=>target[j]*1048576/a);
      const spread=Math.min(1.75,34/Math.max(6,dev));
      for(let p=0;p<diff.length;p+=4){
        for(let j=0;j<3;j++){
          const c=diff[p+j]*ratio[j];
          a.data[p+j]=target[j]+(c-target[j])*(i===1?1.22:i===5?.70:i===6?1.28:i===7?1.23:1.035)
        }
        // Keep enough opacity for a stable colour round-trip in a canvas.
        a.data[p+3]=Math.round(Math.max(54,Math.min(252,156+(h[p]-avg)*spread))/6)*6
      }
      for(let p=0;p<n.length;p+=4){
        b.data[p]=n[p];b.data[p+1]=n[p+1];
        b.data[p+2]=arm[p+1];b.data[p+3]=Math.max(70,Math.round((occ||arm)[p]/4)*4)
      }
      base.putImageData(a,i%4*1024,Math.floor(i/4)*1024);
      props.putImageData(b,i%4*512,Math.floor(i/4)*512);
      return {average:Math.round(avg),dev:Math.round(dev)}
    },{i,data,target});
    console.log(name,stats)
  }
  for(const [key,file,q] of [['base','close',.9],['props','close-maps',.923]]){
    const out=await page.evaluate(([key,q])=>window[key].canvas.toDataURL('image/webp',q),[key,q]);
    const bytes=Buffer.from(out.split(',')[1],'base64');
    writeFileSync('public/art/'+file+'.webp',bytes);console.log(file,bytes.length)
  }
}finally{await browser.close()}
