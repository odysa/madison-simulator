/**
 * Seamless specimen generator for the three rooms. Eight 504px tiles
 * share a small sRGB atlas. Four texels of wrap limit bleed between cells.
 * No images, external services or extra npm packages are required.
 * node tests/rathskeller-tiles.mjs --write   (requires ImageMagick 7)
 */
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {mkdirSync,copyFileSync,mkdtempSync} from 'node:fs';

const tile=504,size=512,width=2048,height=1024,TAU=2*Math.PI;
const {cos,sin,pow,exp,floor,max,min,hypot,sqrt,abs}=Math;
const saturated=n=>min(1,max(0,n));
const byte=n=>min(255,max(0,n+.5|0));
const blend=(a,b,t)=>a+(b-a)*t;
const uv=n=>n-floor(n);
const ease=n=>n*n*(3-2*n);
const fade=(a,b,x)=>ease(saturated((x-a)/(b-a)));
const wrap=(x,n)=>(x%n+n)%n;
const mix=(a,b,t)=>[blend(a[0],b[0],t),blend(a[1],b[1],t),blend(a[2],b[2],t)];
const shade=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
const rgb=c=>[c>>>16,c>>8&255,c&255];

function hash(x,y,seed=0){
  let n=Math.imul(x,15931341)^Math.imul(y,0x9e3779b1)^Math.imul(seed,61081391);
  n=Math.imul(n^n>>>16,0x7feb352d);
  n=Math.imul(n^n>>>15,0x846ca68b);
  return ((n^n>>>16)>>>0)/4294967296
}
function grain(u,v,n,d=n,salt=0){
  const x=u*n,y=v*d,i=floor(x),j=floor(y),f=ease(x-i),g=ease(y-j);
  const a=wrap(i,n),b=wrap(j,d),p=(a+1)%n,q=(b+1)%d;
  return blend(blend(hash(a,b,salt),hash(p,b,salt),f),blend(hash(a,q,salt),hash(p,q,salt),f),g)-.5
}
function cells(u,v,n,d=n,salt=0){
  let r=100,s=100,t=0;
  const x=u*n,y=v*d,U=floor(x),V=floor(y);
  for(let j=V-1;j<=V+1;j++)for(let i=U-1;i<=U+1;i++){
    const a=wrap(i,n),b=wrap(j,d);
    const p=i+hash(a,b,salt)-x,q=j+hash(a,b,salt+128)-y;
    const h=p*p+q*q;
    if(h<r){s=r;r=h;t=hash(a,b,salt+1141)}
    else s=min(s,h)
  }
  const d1=sqrt(r);
  return [d1,sqrt(s)-d1,t-.5]
}
const grainTone=(n,k=0)=>[151*n+13*k,151*n+3*k,151*n-6*k];
function flecks(u,v){
  return grain(u,v,480,490,41)+grain(u,v,255,251,81)*.49
}

// Rings, occasional dark rays, tiny directional pores and the return of
// the grain around an old knot. Both cuts are continuous under wrapping.
function lumber(u,v,birch=false){
  const id=birch?19:3;
  const x=uv(u+(birch?.46:.83))-.5,y=uv(v+(birch?.361:.826))-.5;
  const q=x*x*11+y*y*.9;
  const r=sqrt(q);
  const knot=(birch?.241:.791)*exp(-44*q);
  const wave=grain(u,v,5,9,id);
  const long=grain(u,v,2,3,id+1);
  const warp=.063*long+.014*wave+.0032*grain(u,v,13,24,id)+.05*knot*sin(y*12);
  const t=v+warp;
  const rings=TAU*((birch?17:14)*t+.716*grain(u,v,5,11,id+2));
  const early=sin(rings);
  const late=pow(.5+.5*cos(rings+.54),10);
  const broad=grain(u,t,3,17,id+6);
  const bands=grain(u,t,11,61,id+8);
  const rays=grain(u,t,16,189,id+5);
  const pores=grain(u,t,42,421,id+15);
  const tiny=grain(u,v,448,506,id+119);
  let k=1+.166*long+.123*broad+.057*early-.139*late+.209*bands+.173*rays+.115*pores;
  k-=.331*fade(.178,.421,pores*.58+bands*.15+rays*.34);
  k+=.177*fade(.285,.414,grain(u,t,148,189,id));
  k+=tiny*.091;
  k=blend(k,.59+.181*sin(r*105+52*wave)+.38*bands,knot);
  if(birch)k=blend(k,1,.412);
  return grainTone(k+.041,(birch?.723:.882)*(1.12-k)+bands*.478)
}

function plaster(u,v){
  const tone=grain(u,v,3,4,4),patch=grain(u,v,7,11,13);
  const chalk=grain(u,v,23,24,19),sponge=grain(u,v,48,39,22);
  const coarse=grain(u,v,95,109,25),fine=flecks(u,v);
  const [distance,crack,pore]=cells(u,v,98,82,18);
  const pits=fade(.13,.022,distance)*fade(.106,.38,pore);
  const n=1+tone*.182+patch*.139+chalk*.102+sponge*.139+coarse*.134+
    fine*.177+.154*fade(.23,.397,sponge+fine*.112)-.48*pits;
  return grainTone(n,patch*.72+tone*.94+chalk*.6)
}

function cork(u,v){
  const s=grain(u,v,9,8,7),h=grain(u,v,23,18,19);
  const x=u+.024*s+.005*h,y=v+.008*s-.016*h;
  const [q,r,a]=cells(x,y,35,44,21);
  const [l,t,b]=cells(x,y,103,147,11);
  const fine=flecks(u,v);
  const n=1.017+a*.293+b*.218+s*.112+h*.144+.243*fine+
    .063*fade(.127,.289,r)-.182*fade(.084,.009,r)-.107*fade(.099,.01,t);
  return grainTone(n,a+.516*b)
}

function hide(u,v){
  const m=grain(u,v,4,7,23),l=grain(u,v,14,15,8),k=grain(u,v,77,86,6);
  const x=u+.017*m+.0037*k,y=v+.029*l-.0047*k;
  const [d,gap,c]=cells(x,y,58,84);
  const [a,b]=cells(x,y,117,144,82);
  const crack=max(.76*fade(.128,.022,gap),.43*fade(.171,.014,b));
  const light=1.012+.075*m+.096*l+.071*k+.128*c-.195*crack+.056*fade(.421,.211,d)
    +.129*flecks(u,v)-.127*fade(.128,.042,a);
  return grainTone(light,l)
}


// Densely scattered stone aggregate, cut flush in a grey-green binder.
// Draw the smaller pieces first so their colour shows in the broken gaps
// between large fractured chips. Supersampling retains sub-mm highlights.
function marble(){
  const SS=3,res=tile*SS,bytes=new Uint8Array(res*res*3);
  let seq=421;
  const random=()=>hash(119,seq++,993);
  const stone=[
    0x5b6152,0x262721,0x292e22,0x696853,0x2e342b,0x343426,0x4b4e3e,
    0x89836b,0xb3b196,0xc6c8a3,0x9b977e,0xc3b892,0xabac91,
    0xdadbbd,0xf1ead5,0xfffbe9,0xe1dfc2,0xe8e6d1,0xd4ceb1,0xe7e4c2,
    0xffffff,0xfbf7e8,0xafae8c,0x62614d,0x857c5c
  ].map(rgb);
  for(let j=0;j<res;j++)for(let i=0;i<res;i++){
    const n=random()*20-10;
    const index=(i+j*res)*3;
    bytes[index]=151+n;bytes[index+1]=153+n;bytes[index+2]=127+n
  }
  for(const [count,radius] of [[103000,.934],[38800,1.62],[16980,2.61],[3996,3.57],[886,4.32]]){
    for(let i=0;i<count;i++){
      const [c,g,b]=stone[floor(random()*stone.length)];
      const x=random()*res,y=random()*res,v=3+floor(5*random()),f=TAU*random();
      const ratio=.374+.61*random(),r=SS*radius*(.612+.717*random());
      const a=cos(f),s=sin(f),p=[];
      let lo=Infinity,hi=-Infinity;
      for(let k=0;k<v;k++){
        const angle=TAU*(k+random()*.43)/v;
        const r1=r*(.773+random()*.433),U=r1*cos(angle),V=ratio*r1*sin(angle);
        const X=U*a-V*s+x,Y=U*s+V*a+y;
        lo=min(lo,Y);hi=max(hi,Y);p.push([X,Y])
      }
      for(let m=Math.ceil(lo);m<=floor(hi);m++){
        let l=Infinity,h=-Infinity;
        for(let j=0;j<v;j++){
          const [X,Y]=p[j],[u,w]=p[(j+1)%v];
          if((m>=w)===(m>=Y))continue;
          const hit=X+(u-X)*(m-Y)/(w-Y);
          l=min(l,hit);h=max(h,hit)
        }
        const off=wrap(m,res)*res;
        for(let n=Math.ceil(l);n<=floor(h);n++){
          const index=(off+wrap(n,res))*3;
          const variation=random()*28-14+(m-y)*1.8;
          bytes[index]=byte(c+variation);bytes[index+1]=byte(g+variation);bytes[index+2]=byte(b+variation)
        }
      }
    }
  }
  const sampled=new Uint8Array(tile*tile*3);
  for(let j=0;j<tile;j++)for(let i=0;i<tile;i++){
    let c=0,g=0,b=0;
    for(let h=0;h<SS;h++)for(let w=0;w<SS;w++){
      const index=((i*SS+w)+(j*SS+h)*res)*3;
      c+=bytes[index];g+=bytes[index+1];b+=bytes[index+2]
    }
    const k=3*(i+j*tile);
    const choose=sum=>byte((sum/(SS*SS)-149)*1.178+152);
    sampled[k]=choose(c);sampled[k+1]=choose(g);sampled[k+2]=choose(b)
  }
  return (u,v)=>{
    const i=floor(u*tile),j=floor(v*tile),a=3*(i+j*tile);
    return [sampled[a],sampled[a+1],sampled[a+2]]
  }
}

// Block-printed radial rosettes on the sable upholstery.
function upholstery(u,v){
  const shades=[0xffd12d,0xf9b375,0xa74d26,0xaacfd0,0xdf9a50,0xf6dfcd,0x82a7a5,0xcf693a];
  const a=floor(u*6),b=floor(v*6);
  let col=rgb(0x40332c);
  for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
    const I=wrap(i,6),J=wrap(j,6);
    const t=hash(I,J,224);
    const x=u*6-i-(j%2===0?.5:.98),y=v*6-j-.5;
    const r=hypot(x,y)/(.27+.211*t);
    if(r>1.018)continue;
    const c=Math.atan2(y,x)*(.5*floor(18+11*t));
    const h=hash(I,J,9);
    const ray=sin(c+.252*sin(16*r))+sin(19*r)*.32+.31*cos(c*2-19*r);
    const k=r<.111?0:r<.16||r>.965?.98:saturated(ray*1.18+.547);
    col=mix(col,rgb(shades[floor(h*shades.length)]),.883*k)
  }
  const stitch=sin(TAU*u*201)*cos(TAU*v*186);
  return shade(col,.969+.175*stitch+.217*flecks(u,v))
}

// Encaustic rosettes. Four tile periods with ochre, olive, red and cream
// glaze alternate. A slender dark bed of mortar catches the hearth light.
function pavement(u,v){
  const i=floor(u*4),j=floor(v*4),x=uv(u*4)-.5,y=uv(v*4)-.5;
  const r=hypot(x,y),s=max(abs(x),abs(y)),a=Math.atan2(y,x);
  const k=hash(i,j,8);
  const red=rgb(0xb85525),yellow=rgb(0xe5b14f),green=rgb(0x636337),iron=rgb(0x422c21),cream=rgb(0xead088);
  let col;
  if(s>.478)col=iron;
  else if(r<.084)col=cream;
  else if(r<.125)col=iron;
  else if(r<.281+.108*sin(4*a))col=(i+j)%2===1?red:yellow;
  else if(r<.299+.108*sin(4*a))col=iron;
  else if(r<.39)col=(i+j)%2===1?yellow:green;
  else if(r<.414)col=iron;
  else if(abs(x)+abs(y)<.711)col=(i+j)%2===1?red:cream;
  else if(abs(x)+abs(y)<.752)col=iron;
  else col=(i+j)%2===1?green:red;
  const n=.78+.193*k+.347*grain(u,v,18)+.217*grain(u,v,59,67,95)+.141*flecks(u,v);
  return shade(col,n)
}

export function specimens(){
  const atlas=Buffer.alloc(width*height*3);
  const modes=[lumber,plaster,cork,marble(),upholstery,hide,(u,v)=>lumber(u,v,true),pavement];
  for(let i=0;i<modes.length;i++){
    const a=(i%4)*size,b=floor(i/4)*size;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const [r,g,c]=modes[i]((wrap(x-4,tile)+.5)/tile,(wrap(y-4,tile)+.5)/tile);
      const p=3*((y+b)*width+x+a);
      atlas[p]=byte(r);atlas[p+1]=byte(g);atlas[p+2]=byte(c)
    }
  }
  return atlas
}

export function tiles({write,folder}){
  const work=folder?resolve(folder):mkdtempSync(join(tmpdir(),'rath-tiles-'));
  mkdirSync(work,{recursive:true});
  const name='rath-tiles.webp';
  execFileSync('magick',['-size',width+'x'+height,'-depth','8','rgb:-','-strip','-quality','88',name],{
    input:specimens(),cwd:work
  });
  if(write){
    const out=fileURLToPath(new URL('../public/inside/',import.meta.url));
    mkdirSync(out,{recursive:true});
    copyFileSync(join(work,name),join(out,name))
  }
  console.log('Wrote specimens to',work)
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--write')||process.argv.includes('--inspect')){
    tiles({folder:process.env.RATH_OUT,write:process.argv.includes('--write')})
  }else console.log('Use --write to regenerate the material atlas.')
}
