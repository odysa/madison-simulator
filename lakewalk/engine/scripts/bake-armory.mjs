// Four orthographic elevations of the actual exterior. Bake upper and
// lower hemisphere accessibility independently, leaving time of day live.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {inside,floor} from '../src/redgym-plan.js';
const load=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const h=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const m=new Batch();
building(m,world.buildings.find(b=>b[0]===37804098),world,0);
const W=1024,H=320,bytes=new Uint8Array(W*H*3*3);
const local=m.tile.map((_,i)=>{
  const [x,z]=inside(m.pos[i*3],m.pos[i*3+2]);
  return [x,m.pos[3*i+1]-floor,z+29]
});
function elevation(side,sign,x0,y0){
  const width=side?W:W/2,rate=width/(side?68:48);
  const points=local.map(([x,y,z])=>[(side?z:x)*rate+width/2,(y+2)*10,sign*(side?x:z)]);
  const depth=new Float32Array(width*H).fill(-100);
  for(let j=0;j<m.idx.length;j+=3){
    const ia=m.idx[j],id=m.tile[ia];
    if(id>=32||id===-12)continue; // alpha-cut foliage and type
    const [ax,ay,az]=points[ia],[bx,by,bz]=points[m.idx[j+1]],[cx,cy,cz]=points[m.idx[j+2]];
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(Math.abs(det)<1e-6)continue;
    const xmin=Math.max(0,Math.floor(Math.min(ax,bx,cx))),xmax=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
    const ymin=Math.max(0,Math.floor(Math.min(ay,by,cy))),ymax=Math.min(H-1,Math.floor(Math.max(ay,by,cy)));
    for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){
      const u=((x+.5-ax)*(cy-ay)-(y+.5-ay)*(cx-ax))/det;
      const v=((y+.5-ay)*(bx-ax)-(x+.5-ax)*(by-ay))/det;
      if(u<0||v<0||u+v>1.00001)continue;
      const k=x+y*width;
      depth[k]=Math.max(depth[k],az+u*(bz-az)+v*(cz-az))
    }
  }
  // Horizon integration in the facade tangent plane. Compensate smooth
  // drum curvature. Narrow discontinuities must still cast contact shade.
  const rays=Array.from({length:24},(_,i)=>{
    const a=(i+.5)*Math.PI/12;
    return [.083,.136,.21,.32,.48,.68,1.,1.45,2.1,3.1,4.8,7.2].map(d=>{
      const x=Math.round(d*Math.cos(a)*rate),y=Math.round(d*Math.sin(a)*10);
      return [x,y,Math.hypot(x/rate,y/10)]
    })
  });
  for(let y=0;y<H;y++)for(let x=0;x<width;x++){
    const k=x+y*width,z=depth[k];
    if(z< -40)continue;
    const gradient=(a,b)=>a*b>0?Math.sign(a)*Math.min(.12,Math.abs(a),Math.abs(b)):0;
    const sx=gradient(depth[k+1]-z,z-depth[k-1]),sy=gradient(depth[k+width]-z,z-depth[k-width]);
    let upper=0,lower=0;
    for(const ray of rays){
      let horizon=0;
      for(const [dx,dy,r] of ray){
        if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=H)continue;
        const rise=depth[k+dx+dy*width]-z-sx*dx-sy*dy-.026;
        if(rise>0)horizon=Math.max(horizon,rise*rise/(rise*rise+r*r)/(1+.35*r))
      }
      if(ray.at(-1)[1]>0)upper+=horizon;else lower+=horizon
    }
    const i=((y+y0)*W+x+x0)*3;
    bytes[i]=Math.round(31*Math.min(1,upper/12))*8;
    bytes[i+1]=Math.round(31*Math.min(1,lower/12))*8;
    bytes[i+2]=Math.round((z+34)*255/68)
  }
}
elevation(true,-1,0,0);elevation(true,1,0,H);
elevation(false,1,0,H*2);elevation(false,-1,512,H*2);
const compressed=gzipSync(bytes,{level:9});
if(process.argv.includes('--check')){
  if(!loadMap().equals(Buffer.from(bytes)))throw Error('Stale Red Gym light transfer. Run node scripts/bake-armory.mjs')
}else writeFileSync('public/lighting/armory.gz',compressed);
function loadMap(){return gunzipSync(readFileSync('public/lighting/armory.gz'))}
console.log('Red Gym transfer',m.idx.length/3,'triangles,',compressed.length,'compressed bytes')
