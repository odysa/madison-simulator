/** Bake a photographic leaf array, the nine medium-range twig projections,
 * and two sparse patches of dry leaves. No halo or sky is added to the alpha. */
import {chromium} from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
import {makeShoot} from '../src/shoot.js';
import {random} from '../src/geo.js';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 page.on('console',m=>console.log(m.text()));
 const uri=x=>'data:image/png;base64,'+readFileSync('art-source/'+x+'.png').toString('base64');
 const twigs=Array.from({length:9},(_,i)=>makeShoot(Math.floor(i/3),i%3,true));
 const r=random(249843);
 const drifts=Array.from({length:2},(_,i)=>Array.from({length:i?61:25},()=>{
    const a=r()*6.2832,d=r()*.32;
    const x=i?.5+Math.cos(a)*d:.13+r()*.74,y=i?.5+Math.sin(a)*d:.13+r()*.74;
    return [x,y,.054+.073*r(),Math.floor(48+r()*13),r()*6.2832,.63+r()*.59]
 }));
 const result=await page.evaluate(async ({source,old,twigs,drifts})=>{
   const create=(w,h=w)=>{
     const c=document.createElement('canvas');c.width=w;c.height=h;const p=c.getContext('2d',{willReadFrequently:true});
     p.imageSmoothingEnabled=true;p.imageSmoothingQuality='high';
     return p
   };
   const read=async src=>{const im=new Image;im.src=src;await im.decode();return im};
   const map=create(2048,2560),sheet=await read(source),oldSheet=await read(old),tiles=[];
   const save=(id,canvas)=>map.drawImage(canvas,512*((id-52)%4),512*Math.floor((id-52)/4),512,512);
   for(let i=0;i<13;i++){
     const ctx=create(512);
     if(i<4)ctx.drawImage(oldSheet,i%2*627,Math.floor(i/2)*627,627,627,8,7,496,498);
     else {
       const mid=[216,626,1050,216,626,1050,217,625,1039][i-4];
       const a=[0,424,855][(i-4)%3],b=[424,855,1254][(i-4)%3];
       const row=Math.floor((i-4)/3),y=[0,411,794][row],top=[409,794,1254][row];
       const w=Math.max(mid-a,b-mid);
       const s=246/w;
       ctx.drawImage(sheet,a,y,b-a,top-y,256+(a-mid)*s,8,(b-a)*s,500)
     }
     tiles[48+i]=ctx.canvas;
     if(i>=4)save(48+i,ctx.canvas)
   }
   const tinted=new Map;
   const specimen=(tile,col)=>{
     const x=Math.min(1.24,Math.max(.53,col[0]));
     const name=tile*1000+Math.floor(x*13)*15+Math.floor(col[1]/x*8);
     if(tinted.has(name))return tinted.get(name);
     const t=create(128);
     t.drawImage(tiles[tile],0,0,128,128);
     const data=t.getImageData(0,0,128,128),a=data.data;
     for(let i=0;i<a.length;i+=4)if(a[i+3]){
       a[i]*=col[0];a[i+1]*=col[1];a[i+2]*=col[2]
     }
     t.putImageData(data,0,0);
     tinted.set(name,t.canvas);return t.canvas
   };
   const lay=(ctx,p,q,w,tex)=>{
     ctx.save();
     ctx.transform(2*w[0],-2*w[1],p[0]-q[0],q[1]-p[1],p[0],-p[1]);
     ctx.drawImage(tex,-.5,-1,1,1);ctx.restore()
   };
   for(let i=0;i<twigs.length;i++){
     const ctx=create(1024),{leaves,wood,scale}=twigs[i];
     ctx.translate(512,1024);
     ctx.scale(1024*scale[0],1024*scale[1]);
     ctx.lineCap='round';
     for(const {p,q,radius} of wood){
       ctx.beginPath();ctx.moveTo(p[0],-p[1]);ctx.lineTo(q[0],-q[1]);
       ctx.strokeStyle='#452c1a';ctx.lineWidth=radius*2.3;ctx.stroke();
       ctx.strokeStyle='#9b6235';ctx.lineWidth=radius*.85;ctx.stroke()
     }
     for(const {origin:p,blade,half,tile,color,normal} of leaves.sort((a,b)=>a.blade[2]-b.blade[2])){
       const extra=.917+.141*normal[1]+.344*blade[2];
       const k=color.map(v=>v*extra);
       lay(ctx,p,blade,half,specimen(tile,k))
     }
     save(61+i,ctx.canvas);
   }
   for(const [i,patch] of drifts.entries()){
     const ctx=create(1024);
     ctx.scale(1024,1024);
     for(const [x,y,size,tile,theta,shade] of patch){
       ctx.save();
       ctx.translate(x,y);ctx.rotate(theta);ctx.scale(size,size*.92);
       ctx.shadowColor='rgba(41,21,12,.66)';ctx.shadowOffsetY=2;ctx.shadowBlur=3;
       ctx.drawImage(specimen(tile,[shade,shade*.89,shade*.75]),-.5,-.5,1,1);ctx.restore()
     }
     save(70+i,ctx.canvas)
   }
   const preview=create(768,768);
   preview.fillStyle='#99bedb';preview.fillRect(0,0,768,768);
   for(let i=0;i<9;i++)preview.drawImage(map.canvas,(i+9)%4*512,Math.floor((i+9)/4)*512,512,512,(i%3)*256,Math.floor(i/3)*256,256,256);
   return {sheet:map.canvas.toDataURL('image/webp',.951),preview:preview.canvas.toDataURL('image/jpeg',.951)}
 },{source:uri('herbarium'),old:uri('leaves'),twigs,drifts});
 for(const [key,url] of Object.entries(result)){
   const buffer=Buffer.from(url.split(',')[1],'base64');
   writeFileSync(key==='sheet'?'public/art/canopy.webp':(process.env.OUT||'/tmp')+'/shoots.jpg',buffer);
   console.log(key,buffer.length)
 }
}finally{await browser.close()}
