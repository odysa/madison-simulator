/** Offline diffuse lighting for the campus. Run from the game directory.
 * The solve samples two heights above the DTM, 64 cosine-weighted rays
 * per probe, with separate opacity for the measured crown volumes. A
 * sample that hits a wall looks back toward the sun for a first bounce.
 * The resulting irradiance factors modulate ambient light, never direct
 * sunlight. The latter is resolved by two live cascades in light.js.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {building} from '../src/architecture.js';
import {streetSpec} from '../src/street-specs.js';
import {libraryId} from '../src/library-site.js';
import {Batch} from '../src/mesh.js';
import {districtStyles} from '../src/district-materials.js';
import {decks} from '../src/district-parking.js';
import {rises} from '../src/district-roofs.js';
import {porticoRings} from '../src/portico-floor.js';
import {arcade} from '../src/district-arcade.js';
import {roofVolumes} from '../src/library-roof.js';
import {Campus,bbox,inPolygon,clamp} from '../src/geo.js';
const raw=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const height=raw('height');
const world=new Campus(JSON.parse(raw('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
const [left,top,right,bottom]=world.bounds;
const W=(right-left)/2,H=(bottom-top)/2;
const count=W*H,cols=W/2,rows=H/2;
const land=new Float32Array(count),roof=new Float32Array(count),wall=new Uint8Array(count);
const crown=new Float32Array(count),lower=new Float32Array(count),tint=new Uint8Array(count);
const brick=new Set([37804098,37723611,39201163,37723613,412585896,37965202]);
for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const n=j*W+i;roof[n]=land[n]=Math.max(0,world.altitude(left+2*i+1,top+2*j+1));
}
function area(x,z,X,Z,cb){
  for(let j=Math.max(0,Math.floor((z-top)/2));j<H&&top+2*j<=Z;j++){
    for(let i=Math.max(0,Math.floor((x-left)/2));i<W&&left+2*i<=X;i++){
      cb(left+i*2+1,top+j*2+1,i+j*W)
    }
  }
}
// Keep a sky path along the covered walk. The entrance recess and
// the roof above the arcade have different ground-level outlines.
const undercroft=new Float32Array(W*H);
// Use the actual stepped roofs of the academic and residence districts.
// Vertical surfaces contribute no area to this projection. The horizontal
// and sloped surfaces already contain the separate wings and setbacks.
function projectBuilding(b,type){
  const m=new Batch(),ground=porticoRings(b);
  building(m,b,world,2);
  const {pos,idx}=m;
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,B=idx[j+1]*3,C=idx[j+2]*3;
    const x=pos[a],z=pos[a+2],y=pos[a+1];
    const u=pos[B]-x,v=pos[B+2]-z,U=pos[C]-x,V=pos[C+2]-z;
    const det=u*V-U*v;
    if(Math.abs(det)<.049)continue;
    area(x+Math.min(0,u,U),z+Math.min(0,v,V),x+Math.max(0,u,U),z+Math.max(0,v,V),(X,Z,n)=>{
      const p=((X-x)*V-(Z-z)*U)/det,q=((Z-z)*u-(X-x)*v)/det;
      if(p< -1e-6||q< -1e-6||p+q>1.000001)return;
      const h=y+p*(pos[B+1]-y)+q*(pos[C+1]-y);
      if(h<=roof[n])return;
      // Allow sky and bounce light under the four principal passages.
      let lo=0;
      if(!inPolygon(ground,X,Z)){
        if(b[0]===37749302)lo=arcade.ceiling;
        if(b[0]===295708135)lo=b[3]+7.127;
        if(b[0]===1391651477)lo=X> -519?17.844:13.938;
        if(b[0]===1531310168)lo=X< -163.5?12.388:17.7
      }
      if(!wall[n]||undercroft[n])undercroft[n]=lo>land[n]+1&&lo<=h?lo:0;
      roof[n]=h;wall[n]=type
    })
  }
}
const additional=new Set([295708135,-18849422,1391651477,1531310168,338130757,360719077]);
for(const b of world.buildings){
  const type=brick.has(b[0])||/brick|red/.test(b[7])?2:/glass|concrete/.test(b[7])?3:1;
  const finish=districtStyles.get(b[0]);
  // Retain the measured walk-through and stack profile for Memorial
  // Library. Use the modeled slopes on houses and city retail blocks too.
  if(b[0]!==libraryId&&(finish||rises[b[0]]||decks[b[0]]||additional.has(b[0])||streetSpec(b,world))){
    projectBuilding(b,finish?.tile===7?2:finish?.tile===10?3:type);
    continue
  }
  roofVolumes(b,(rings,base,end)=>{
    area(...bbox(rings[0]),(x,z,n)=>{
      if(!inPolygon(rings,x,z))return;
      if(base>land[n]+1&&!wall[n])undercroft[n]=base;
      if(base<=land[n]+1)undercroft[n]=0;
      if(end>roof[n]){roof[n]=end;wall[n]=type}
    })
  })
}
for(const tree of world.trees){
  const [x,z,h,pine]=tree;
  const rad=(pine?.238:.382)*h,mid=world.altitude(x,z)+h*(pine?.55:.72);
  const co=pine?3:(tree.id*673)%11<4?1:2;
  area(x-rad,z-rad,x+rad,z+rad,(a,b,n)=>{
    const r2=((x-a)**2+(z-b)**2)/(rad*rad);
    if(r2>=1)return;
    const dy=h*(pine?.43:.28)*Math.sqrt(1-r2);
    if(mid+dy>crown[n]){
      tint[n]=co;crown[n]=mid+dy;
      lower[n]=lower[n]?Math.min(lower[n],mid-dy):mid-dy
    }
  })
}
// Prepare fixed step offsets in the two-metre grid. Interval sizes grow
// after the first 20 m, where broad building masses dominate the sky.
function march(dx,dz,slope){
  const list=[];
  for(let r=1.8;r<=112;r+=r<18?1.83:r<35?3.4:r<59?5.6:9.4){
    const a=Math.round(dx*r*.5),b=Math.round(dz*r*.5);
    const run=Math.hypot(a,b)*2;
    const prev=list.at(-1);
    if(!run||prev?.a===a&&prev?.b===b)continue;
    list.push({a,b,k:a+b*W,dy:run*slope,run});
    if(run*slope>83)break
  }
  return list
}
const afternoon=process.argv.includes('--afternoon');
const azimuth=244*Math.PI/180;
const sunX=afternoon?Math.sin(azimuth):.81915,sunZ=afternoon?-Math.cos(azimuth):.57358;
const sampleCount=64;
const rays=[];
for(let i=0;i<sampleCount;i++){
  const r2=(i+.5)/sampleCount,theta=i*2.399963229728653;
  const x=Math.cos(theta),z=Math.sin(theta);
  rays.push({points:march(x,z,Math.sqrt((1-r2)/r2)),direct:Math.max(0,-x*sunX-z*sunZ)})
}
const sun=march(sunX,sunZ,afternoon?Math.tan(16*Math.PI/180):.75355);
function sunlight(index,ix,iz,y){
  let tr=1;
  for(let k=0;k<sun.length;k++){
    const {a,b,dy,k:off}=sun[k];
    if(ix+a<0||iz+b<0||ix+a>=W||iz+b>=H)break;
    const n=index+off,h=y+dy;
    if(roof[n]>h&&(h>=undercroft[n]||land[n]>h))return 0;
    if(crown[n]>h&&lower[n]<h)tr*=.689
  }
  return tr
}
const packed=new Uint8Array(cols*rows*8),locations=new Uint8Array(cols*rows);
const mat=[
  [.248,.277,.172], // Ordinary terrain
  [.382,.32,.247],  // Pale stone or siding
  [.266,.109,.067], // Red brick
  [.226,.217,.198]  // Glass / grey concrete
];
const foliage=[[1,1,1],[.592,.392,.218],[.77,.621,.277],[.315,.408,.265]];
function gather(x,z,y,offset){
  let R=0,G=0,B=0;
  const origin=x+z*W;
  for(let i=0;i<rays.length;i++){
    const {points,direct}=rays[i];
    let r=1,g=1,b=1;
    let fol=0;
    for(let k=0;k<points.length;k++){
      const {a,b:v,dy,k:off,run}=points[k];
      const X=x+a,Z=z+v,h=y+dy;
      if(X<0||X>=W||Z<0||Z>=H)break;
      const n=origin+off;
      if(roof[n]>h&&(h>=undercroft[n]||land[n]>h)){
        const al=mat[wall[n]],sunward=wall[n]?direct:(afternoon?.229:.49);
        const fraction=run<54&&sunward>.01?sunward*sunlight(n,X,Z,h+.69):0;
        // Ratio of reflected directional sun and sky to open sky.
        r*=al[0]*(.66+fraction*(afternoon?3.23:3.18));
        g*=al[1]*(.66+fraction*(afternoon?2.199:2.53));
        b*=al[2]*(.66+fraction*(afternoon?.984:1.62));
        break
      }
      if(fol<3&&crown[n]>h&&lower[n]<h){
        const t=foliage[tint[n]];
        const d=fol===0?.562:.301;
        r*=1+(t[0]-1)*d;g*=1+(t[1]-1)*d;b*=1+(t[2]-1)*d;
        fol++;
      }
    }
    R+=r;G+=g;B+=b
  }
  // Retain a small multi-bounce floor. Quantizing in this narrow range
  // keeps the file small and filtering is performed on the linear factors.
  packed[offset]=Math.round(24+168*R/sampleCount);
  packed[offset+1]=Math.round(24+168*G/sampleCount);
  packed[offset+2]=Math.round(24+168*B/sampleCount)
}
const plane=cols*rows;
const near=new Int32Array([0,1,W,W+1]);
for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const n=i+j*cols,index=2*i+2*j*W;
  let offset=-1,avg=0;
  for(let p=0;p<4;p++){
    const k=index+near[p];
    if((!wall[k]||undercroft[k]>0)&&offset<0)offset=near[p];
    avg+=land[k]*.25
  }
  const px=n*4;
  packed[px+3]=Math.round(Math.min(255,avg*4));
  packed[px+3+plane*4]=255;
  if(avg===0){
    for(const delta of [0,plane*4])packed.fill(192,px+delta,px+delta+3);
    locations[n]=1;continue
  }
  if(offset<0)continue;
  const x=(index+offset)%W,z=Math.floor((index+offset)/W);
  // Store the direct sun reaching an eye-level light meter as well.
  packed[px+3+plane*4]=Math.round(255*sunlight(index+offset,x,z,land[index+offset]+1.65));
  gather(x,z,land[index+offset]+1.23,px);
  gather(x,z,land[index+offset]+10.8,px+plane*4);
  locations[n]=1
}
// Extend the outside probes into closed walls, then reconstruct at the
// centres of the 4 m texels. Surface-normal offsets recover the appropriate
// lighting on either side of each wall without irradiance discontinuities.
function filter(pass){
  const prev=packed.slice(),available=locations.slice();
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const n=i+j*cols;
    if(pass<6&&available[n])continue;
    const totals=[0,0,0,0,0,0,0];let weight=0;
    for(let v=Math.max(0,j-1);v<=Math.min(j+1,rows-1);v++){
      for(let u=Math.max(0,i-1);u<=Math.min(i+1,cols-1);u++){
        const k=u+v*cols;if(!available[k])continue;
        const s=pass<6?1:(u===i?2:1)*(v===j?2:1);
        weight+=s;totals[6]+=s*prev[(k+plane)*4+3];
        for(let c=0;c<3;c++){
          totals[c]+=s*prev[k*4+c];totals[c+3]+=s*prev[(k+plane)*4+c]
        }
      }
    }
    if(!weight)continue;
    packed[(n+plane)*4+3]=Math.round(totals[6]/weight);
    for(let c=0;c<3;c++){
      packed[n*4+c]=Math.round(totals[c]/weight);
      packed[(n+plane)*4+c]=Math.round(totals[c+3]/weight)
    }
    locations[n]=1
  }
}
for(let i=0;i<=6;i++)filter(i);
for(let i=0;i<plane;i++)if(!locations[i]){
  for(const k of [i,i+plane])packed.fill(157,4*k,4*k+3)
}
for(const [x,z] of [[41,30],[31,26],[-229,190],[-697,-101],[62,207],[102,144]]){
  const i=Math.floor((x-left)/4)+Math.floor((z-top)/4)*cols;
  console.log(x,z,[i,i+plane].map(k=>[...packed.subarray(4*k,4*k+3)].map(n=>(n/192).toFixed(2)).join('/')).join(' · '))
}
// The layers store height and sunlight in alpha. Delta-code each row of
// the green intensity and the (red-green, blue-green) differences. The
// step corresponds to 1/64 of ambient light, below the noise of the AO.
const size=plane*2,planes=new Uint8Array(size*4);
for(let i=0;i<size;i++){
  const k=i*4,g=packed[k+1];
  planes[i]=Math.round(g/3);
  planes[i+size]=Math.round((packed[k]-g)/3);
  planes[i+size*2]=Math.round((packed[k+2]-g)/3);
  planes[i+size*3]=Math.round(packed[k+3]/(i<plane?2:17))
}
for(let i=planes.length-1;i>0;i--)if(i%cols)planes[i]-=planes[i-1];
const packedZip=gzipSync(planes,{level:9});
writeFileSync((process.env.OUT||'public/world')+(afternoon?'/afternoon.gz':'/light.gz'),packedZip);
console.log(cols,rows,packedZip.byteLength,'bytes')

