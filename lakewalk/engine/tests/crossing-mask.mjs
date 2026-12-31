// CHROME=/path/to/chromium node tests/crossing-mask.mjs
import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {Campus,closest} from '../src/geo.js';
import {lawnEdges} from '../src/lawn-ground.js';
const read=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const space=(x,z)=>lawnEdges(world,Math.floor(x/4)*4,Math.floor(z/4)*4,4).space(x,z);
for(const p of [[80.4,408],[82.2,407.2],[81,410],[-1526.1,505.11],[-1524.65,504.84]])assert(space(...p)<.098,String(p));
for(const p of [[83,408],[-1526,506.4]])assert(space(...p)>.12,String(p));
const source=readFileSync(new URL('../src/ground.js',import.meta.url),'utf8');
const paint=source.slice(source.indexOf('function crossingPaint('),source.indexOf('function splat(')).replace('export function clipCourtLip','function clipCourtLip');
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 await page.addScriptTag({content:paint});
 const areas=world.areasGrid.get(-1024,-90);
 for(const x of [-1152,-1024]){
  const [inside,outside,restored]=await page.evaluate(({x,areas})=>{
   const c=document.createElement('canvas');c.width=c.height=128;
   const ctx=c.getContext('2d');ctx.setTransform(1,0,0,1,-x,128);
   if(!clipCourtLip(ctx,areas,x,-128))throw Error('court missing');
   ctx.fillRect(x,-128,128,128);
   const i=x===-1152?122:4,read=()=>ctx.getImageData(i,38,1,1).data[3];
   const inner=read(),outer=ctx.getImageData(i,5,1,1).data[3];
   ctx.restore();ctx.fillRect(x,-128,128,128);
   return [inner,outer,read()]
  },{x,areas});
  assert.deepEqual([inside,outside,restored],[0,255,255])
 }
 for(const [x,z] of [[-1014.4,525.4],[-2723.4,-91.2]]){
  const roads=world.roads.filter(r=>closest(r[4],x,z).dist<22);
  const result=await page.evaluate(({roads,x,z})=>{
   const c=document.createElement('canvas');c.width=c.height=640;
   const ctx=c.getContext('2d');ctx.setTransform(20,0,0,20,320-20*x,320-20*z);
   const stripe=(p,w,color,cap,dash)=>{
    ctx.beginPath();ctx.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
    ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap=cap;ctx.setLineDash(dash);ctx.stroke()
   };
   crossingPaint(ctx,roads,stripe,'#fff');
   const rgba=ctx.getImageData(0,0,640,640).data,points=[];
   for(let i=0;i<640*640;i+=7)if(rgba[i*4+3]>127)
     points.push([x+(i%640+.5-320)/20,z+(Math.floor(i/640)+.5-320)/20]);
   ctx.fillRect(x-16,z-16,32,32);
   if(ctx.getImageData(0,0,1,1).data[3]!==255)throw Error('clip leaked');
   return points
  },{roads,x,z});
  assert(result.length>100);
  for(const [u,v] of result)assert(roads.some(([k,w,m,,p])=>k>=1&&k<=3&&m!==4&&closest(p,u,v).dist<=w*.5+.05));
  console.log(x,z,result.length,'paint samples on pavement')
 }
}finally{await browser.close()}
