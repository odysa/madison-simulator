/**
 * Optional offline solve for the two baked daylight conditions.
 * See docs/college-visit.md for tools. Nothing here ships with the scene.
 */
import {cpp,preview,serialize,flags} from './rathskeller-bake.mjs';
import {collegeModel} from '../src/college-model.js';
import {mat} from '../src/college-frame.js';
import {fileURLToPath} from 'node:url';
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';

function before(source,start,end,replacement){
  const i=source.indexOf(start),j=source.indexOf(end,i);
  if(i<0||j<=i)throw Error('Update the shared light transport hook for '+start);
  return source.slice(0,i)+replacement+'\n'+source.slice(j)
}

// The outer panes receive sky light. Clear partitions inside, including
// the second line of vestibule doors, pass all transport directions.
export function panes(model){
  const pages=model.pages.map(page=>{
    if(!page.glass)return page;
    const faces=[];
    for(let j=0;j<page.faces.length;j+=5)
      if(page.finish[page.faces[j]*4+3]!==mat.inner)
        faces.push(...page.faces.slice(j,j+5));
    return {...page,faces}
  });
  return {...model,pages}
}

// Except for one south end wall, the direct sun only reaches the
// lateral wings. The October canopy shades the Park Street windows.
const island=String.raw`
float solarHit(V p,V d){
  Hit hit=cast(p,d);
  if(hit.id<0||!faces[hit.id].window())return 0;
  V q=p+d*hit.t;
  bool side=abs(faces[hit.id].n[0].x)>.91f;
  if(q.y+.82f*d.y/max(.1f,side?abs(d.x):abs(d.z))>3.22f)return 0;
  if(q.z>32.f&&q.z<33.f&&abs(q.x)<5.f){
    // Opening between the two covered walks in the courtyard.
    if(d.x<0||q.x> -1.72f||q.y>2.1f)return 0;
    return .53f;
  }
  if(q.x>40.f){
    float t=(46.31f-q.x)/max(.05f,d.x);
    V v=q+d*t;
    float dx=(v.z-28.4f)/6.82f,dy=(v.y-6.74f)/7.67f;
    float r=dx*dx+dy*dy;
    if(r<1.f||v.z>40.f){
      float a=.441f*sinf(v.z*4.1f+v.y*7.3f)+.228f*cosf(v.z*16.57f-v.y*13.73f);
      return sat(.311f+a+.532f*r);
    }
  }
  if(q.x< -42.f&&d.x<0.f&&q.z<59.4f){
    // Observatory Drive rises in a hairpin opposite these windows.
    V slope=q+d*((-64.f-q.x)/d.x);
    float hill=7.47f-.23f*max(0.f,slope.z-46.f);
    float level=sat((slope.y-hill)*.71f+.35f);
    float fleck=.17f*cosf(6.751f*q.z+12.429f*q.y)+.11f*sinf(17.12f*q.z-33.25f*q.y);
    if(q.x> -46.f&&q.z<51.82f){
      V end=q+d*((-46.72f-q.x)/d.x);
      if(end.z>=51.87f)return 0;
    }
    return sat(.071f+.33f*level+fleck);
  }
  return 1;
}
`;

// Use the same cosine-weighted hemisphere quadrature, area light
// integration, two irradiance bounces and denoiser as Memorial Union.
function transport(){
  const solar=before(cpp,'// Follow a small solar','void tangent(',island);
  const out=solar.replace('if(p.x<13.91f||p.z>-5.f)return 0;',
    'if(p.x> -32.f&&p.x<34.f&&p.z<55.f&&!(abs(p.x)<5.f&&p.z>27.f))return 0;')
    .replace('-.016f,b=elevation','-.0187f,b=elevation')
    .replace('if((d.x<0&&p.x>26.f)||(d.x>0&&p.x<48.f))return 0;',
      'if((d.x<0&&p.x> -32.f)||(d.x>0&&p.x<34.f&&p.z<55.f&&!(abs(p.x)<5.f&&p.z>27.f)))return 0;')
    .replace('skyColor(ray)*(p.x<11.f?1.46f:1.f)',
      'skyColor(ray)*(p.z<15.f?1.12f:(p.x<12.f&&p.x>-15.f)?.47f:.81f)')
    .replace('k==24?2.35f','k==24?6.45f')
    .replace('if(w<3||h<2||f.window()', 'if(w<3||f.window()')
    .replace('ok+=visible(p,aim,.969f);',`if(l.p.y>3.16f){
        // Ceiling troffers are horizontal rectangles. A disk facing
        // the sample would incorrectly disappear behind the diffuser.
        float w=l.radius<.5f?.584f:.313f;
        float d=l.energy/(l.radius<.5f?1.524f:1.32f);
        float s=roundoff(i*.61803399f+start)-.5f;
        float q=(i+shift(seed*197+j))/count-.5f;
        aim=delta+V{s*w,0.f,q*d};
      }
      ok+=visible(p,aim,.981f);`)
    .replace('(f.kind==4||f.kind==31)?1.57f:1.012f',
      '(f.kind==4||f.kind==5||f.kind==28)?1.214f:(f.kind==15||f.kind==19)?.512f:.792f');
  if(!out.includes('p.z<55.f')||!out.includes('-.0187f')||!out.includes('p.z<15.f?1.12f'))
    throw Error('Missing White Hall shading');
  return out
}

export const shots=[
  ['entry',.625,27.738,0,-1],['desk',-1.76,19.87,302,-1],
  ['east',13.023,19.187,91,0],['center',.334,17.146,12,-2],
  ['lake',-.54,4.651,353,-6],['services',6.667,13.917,19,-4],
  ['counter',24.45,9.145,270,-2],['bar',25.413,12.613,307,-4],
  ['booths',35.643,9.227,248,-6],['interior',26.18,19.522,165,-3],
  ['west',-21.702,15.526,324,-3],['stacks',-31.371,25.586,270,0],
  ['spines',-33.781,25.625,313,-6],['south',-34.457,56.692,211,-3],
  ['nooks',-43.552,28.134,334,-5],['fountain',-31.841,20.051,257,-4],
  ['cafeWindow',27.065,5.659,4,-3],['leave',.658,19.123,184,-3],
  ['vending',33.688,45.519,341,-4],['collection',31.261,19.644,168,-6]
];
const probes=[
  [.183,1.594,20.3],[.041,1.629,4.682],[25.167,1.562,9.356],
  [-32.33,1.581,25.313],[-27.87,1.589,4.72],[33.728,1.582,26.486]
];
const tuples=a=>a.map(point=>'{'+point.join(',')+'}').join(',\n');
export function source(){
  const p=before(preview,'const V probes[]','dst=fopen("probes.rgb"', 'const V probes[]={' + tuples(probes) + '};');
  const positions=shots.map(([,x,z,yaw,pitch])=>[x,1.65,z,yaw,pitch,64]);
  return '#define INN_CONTACT\n'+transport()+before(p,'const float views[][6]','int idx=0;',
    'const float views[][6]={' + tuples(positions) + '};')
}

export function generate({folder,samples=448,inspect=false,write=false,
  room=collegeModel(true),program=source(),stem='hcw-',probeSheet='1536x512'}){
  const {env}=process,work=resolve(folder);
  mkdirSync(work,{recursive:true});
  const cmd=(name,args)=>execFileSync(name,args,{cwd:work,stdio:'inherit',
    env:{...env,OMP_NUM_THREADS:env.OMP_NUM_THREADS||'1',MAGICK_THREAD_LIMIT:'1'}});
  writeFileSync(join(work,'scene.f32'),serialize(panes(room)));
  writeFileSync(join(work,'solve.cpp'),program);
  const i=env.EMBREE_INCLUDE;
  cmd(env.CXX||'c++',[...flags('-O3 -march=native -std=c++17 -fopenmp'),...(i?['-I'+resolve(i)]:[]),
    'solve.cpp',env.EMBREE_LIBRARY||'-lembree4','-o','solve']);
  cmd(join(work,'solve'),[String(samples),...(inspect?['inspect']:[])]);
  function webp(src,file,size,q){
    const name=stem+file+'.webp';
    const packed=file==='sun';
    if(packed){
      // Morning, late and sky exposure have independent boundaries.
      // Avoid chroma subsampling across the three fields.
      const bytes=readFileSync(join(work,src+'.rgb'));
      for(let i=2;i<bytes.length;i+=3)bytes[i]=Math.min(255,Math.round(bytes[i]/5)*5);
      writeFileSync(join(work,src+'-packed.rgb'),bytes);
      src+='-packed'
    }
    cmd(env.MAGICK||'magick',['-size',size,'-depth','8','rgb:'+src+'.rgb','-strip',
      ...(packed?['-define','webp:lossless=true']:[]),'-quality',String(q),name]);
    if(write)writeFileSync(resolve('public/inside',name),readFileSync(join(work,name)))
  }
  webp('diffuse','light',room.size.join('x'),96);
  webp('sun','sun',room.size.join('x'),96);
  webp('probes','probes',probeSheet,94);
  console.log('Library sheets:',work)
}

if(resolve(process.argv[1]||'.')===fileURLToPath(import.meta.url)){
  const write=process.argv.includes('--write'),inspect=process.argv.includes('--inspect');
  if(inspect||write){
    if(write)mkdirSync('public/inside',{recursive:true});
    generate({write,inspect,folder:process.env.HCW_OUT||mkdtempSync('/tmp/white-hall-'),samples:Number(process.env.SAMPLES||448)})
  }else console.log('Use --write to rebuild the library light textures.')
}
