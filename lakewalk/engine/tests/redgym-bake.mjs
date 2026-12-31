/**
 * Offline lighting. Imports the same Embree ray tracer and chart serializer
 * as Memorial Union. Only the openings, neighbours, probes and viewpoints
 * are specific to this hall. No native libraries are used in the game.
 */
import {mkdirSync,mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {serialize,cpp,preview} from './rathskeller-bake.mjs';
import {roomModel} from '../src/redgym-room.js';

const neighbours=String.raw`
// The two map times share the same glass and wall depth. After the first
// hit on an outdoor sash, check the nearby masses in the armory's grid.
float solarHit(V p,V d){
  Hit hit=cast(p,d);
  if(hit.id<0||!faces[hit.id].window())return 0;
  V q=p+d*hit.t;
  if(d.x>0){
    // Pyle, including the lower Langdon wing.
    V a=q+d*((31.64f-q.x)/d.x);
    if(a.z<6.2f&&a.z> -61.47f&&a.y<14.4f)return 0;
    V b=q+d*((-13.33f-q.z)/d.z);
    if(b.x>=17.36f&&b.x<32.f&&b.y<5.11f)return 0;
    V roof=q+d*((43.f-q.x)/d.x);
    if(roof.z> -58.f&&roof.z< -5.87f&&roof.y<18.14f)return 0;
    // Branches in the narrow court between the two buildings.
    if(q.x>14.22f){
      float tree=0;
      for(float v:{-20.715f,-44.712f}){
        V u=q+d*((15.7f-q.x)/d.x);
        float dx=u.z-v,dy=(u.y-10.29f)*.68f;
        float radius=dx*dx+dy*dy;
        tree=max(tree,sat((10.943f-radius)*.263f));
      }
      const float dapples=sinf(q.z*11.65f+q.y*5.36f)*cosf(q.z*6.1f-q.y*7.83f);
      return 1.f-tree*(.685f+dapples*.23f);
    }
  }else{
    // West stairs and the east elevation of Memorial Union.
    V a=q+d*((-60.f-q.x)/d.x);
    if(a.z< -8.66f&&a.z> -63.1f&&a.y<20.54f)return 0;
    V b=q+d*((-21.f-q.x)/d.x);
    if(b.z< -27.1f&&b.z> -41.2f&&b.y<9.48f)return 0;
  }
  if(q.z> -7.21f){
    V a=q+d*((38.88f-q.z)/d.z);
    if(a.x> -2.222f&&a.x<80.f&&a.y<25.913f)return 0;
    if(q.y<4.57f)return .37f;
  }
  return 1;
}
`;

const probeCenters=[
  [-5.437,1.62,-4.534],[6.434,3.983,-4.047],[-1.74,6.34,-4.681],
  [.35,6.296,-15.196],[8.681,6.273,-22.894],[.081,6.281,-33.158]
];
export const eyes=[
  [-5.712,1.65,-4.045,68,5,67],[-1.668,1.649,-4.955,242,5,73],
  [6.639,4.02,-4.544,267,-11,76],[.351,6.39,-5.251,118,-17,65],
  [-1.621,6.39,-4.421,0,5,67],[-1.77,6.39,-11.164,5,11,65],
  [.316,6.39,-20.136,340,11,68],[4.638,6.39,-19.124,64,4,63],
  [11.6,6.39,-23.399,264,5,67],[8.445,6.39,-24.42,118,17,74],
  [.145,6.39,-31.024,14,6,64],[-7.456,6.39,-22.14,103,15,63]
];
function edit(text,match,replacement){
  const result=text.replace(match,replacement);
  if(text===result)throw Error('Shared Embree source changed at '+match);
  return result
}
const array=values=>'{'+values.map(row=>'{'+row.join(',')+'}').join(',\n')+'}';
export function source(){
  let text=cpp+preview;
  for(const [pattern,replacement]of [
    // Clear glass in the oak dividers transmits rays. Its reflections
    // are evaluated separately, so do not allocate or sample a light tile.
    ['if(int(f.luminous())==k)','if(f.kind!=22&&int(f.luminous())==k)'],
    ['if(f.luminous()||f.window())continue;','if(f.luminous()||f.window()||f.kind==22)continue;'],
    [/\/\/ Follow a small solar disk[\s\S]+?(?=void tangent)/,neighbours],
    ['if(p.x<13.91f||p.z>-5.f)return 0;',''],
    ['if((d.x<0&&p.x>26.f)||(d.x>0&&p.x<48.f))return 0;',''],
    ['daylight(ray)*(p.x<11.f?1.46f:1.f)','daylight(ray)*(p.z> -7.79f?1.91f:1.369f)'],
    ['(f.kind==4||f.kind==31)?1.57f:1.012f','(f.kind==6||f.kind==19||f.kind==31)?1.639f:1.077f'],
    [/const V probes\[\]=[\s\S]+?;/,'const V probes[]='+array(probeCenters)+';'],
    [/  \/\/ A diffuse-only pinhole[\s\S]+?const float views\[\]\[6\]=[\s\S]+?;/,'  const float views[][6]='+array(eyes)+';']
  ])text=edit(text,pattern,replacement);
  return '#define INN_CONTACT\n'+text
}
export function bake({folder,samples=384,inspect=false,write=false,include}){
  const {env}=process;
  const work=resolve(folder);
  mkdirSync(work,{recursive:true});
  const cmd=(command,args)=>execFileSync(command,args,{cwd:work,stdio:'inherit',
    env:{...env,OMP_NUM_THREADS:env.OMP_NUM_THREADS||'1',MAGICK_THREAD_LIMIT:'1'}});
  const m=roomModel(true);
  writeFileSync(join(work,'scene.f32'),serialize(m));
  writeFileSync(join(work,'light.cpp'),source());
  cmd(env.CXX||'c++',['-O3','-march=native','-fopenmp','-std=c++17',...(include?['-I'+resolve(include)]:[]),
    'light.cpp',env.EMBREE_LIBRARY||'-lembree4','-o','bake']);
  cmd(join(work,'bake'),[String(samples),...(inspect?['inspect']:[])]);
  // R and G contain independent direct shadows at both solar bearings.
  // A normal YUV WebP exchanges chroma between neighbouring chart pixels,
  // giving a sunlit pixel an afternoon shadow from an unrelated surface.
  // Keep these two masks losslessly and use 17 levels for the soft sky
  // response. At 160/255 its squared value already saturates the shader.
  const samplesRGB=readFileSync(join(work,'sun.rgb'));
  for(let i=2;i<samplesRGB.length;i+=3)samplesRGB[i]=Math.min(160,10*Math.round(samplesRGB[i]/10));
  writeFileSync(join(work,'solar.rgb'),samplesRGB);
  const magick=env.MAGICK||'magick';
  for(const [key,stem,size,quality]of [['diffuse','light',m.size.join('x'),96],
    ['solar','sun',m.size.join('x'),100],['probes','probes','1536x512',93]]){
    const name='redgym-'+stem+'.webp';
    const lossless=stem==='sun'?['-define','webp:lossless=true']:[];
    cmd(magick,['-size',size,'-depth','8','rgb:'+key+'.rgb','-strip',...lossless,'-quality',String(quality),name]);
    if(stem==='sun'){
      // ImageMagick can silently use near-lossless preprocessing on VP8L
      // streams below quality 100. Check every channel after decoding.
      const decoded=execFileSync(magick,[name,'-depth','8','rgb:-'],{
        cwd:work,maxBuffer:samplesRGB.length+4096,env:{...env,MAGICK_THREAD_LIMIT:'1'}
      });
      if(!samplesRGB.equals(decoded))throw Error('Lossy conversion of the two solar masks')
    }
    if(write)writeFileSync(resolve('public/inside',name),readFileSync(join(work,name)))
  }
  console.log('Red Gym lighting baked at',work)
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--write')||process.argv.includes('--inspect')){
    const folder=process.env.REDGYM_OUT||mkdtempSync(join(tmpdir(),'redgym-light-'));
    if(process.argv.includes('--write'))mkdirSync('public/inside',{recursive:true});
    bake({folder,samples:Number(process.env.SAMPLES||384),include:process.env.EMBREE_INCLUDE,
      inspect:process.argv.includes('--inspect'),write:process.argv.includes('--write')})
  }else console.log('Use --write to regenerate the armory light textures.')
}
