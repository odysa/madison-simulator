/**
 * Optional CPU geometry check. A magenta background is useful in the
 * browser, but the ray checks also see holes hidden by the transparent
 * glass and verify the height under the player's feet on both decks.
 */
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {serialize} from './rathskeller-bake.mjs';
import {source} from './redgym-bake.mjs';
import {roomModel} from '../src/redgym-room.js';
import {roomPoint,inside,floor,upper,redGymFloor} from '../src/redgym-plan.js';

const tracer=String.raw`
  FILE *f=fopen("points.f32","rb");
  FILE *dest=fopen("gaps.tsv","w");
  if(!f||!dest)return 15;
  float q[5];
  int k=0,holes=0,floors=0,heads=0,tight=0;
  while(fread(q,sizeof(float),5,f)==5){
    V p={q[0],q[1],q[2]};
    auto seed=scramble(k+1779);
    int gaps=0;
    Hit top=cast(p,{0,1,0},3);
    if(top.t<.235f){
      fprintf(dest,"clearance\t%.5f\t%.5f\t%.5f\t%.4f\t%d\n",p.x,p.y,p.z,top.t,top.id);
      heads++;
    }
    if(q[3]>0){
      Hit bottom=cast(p,{0,-1,0},3);
      if(abs(bottom.t-q[3])>q[4]){
        fprintf(dest,"support\t%.5f\t%.5f\t%.5f\t%.4f\t%d\n",p.x,p.y,p.z,bottom.t,bottom.id);
        floors++;
      }
    }
    float near=100;int primitive=-1;
    for(int i=0;i<samples;i++){
      float a=(i*.61803399f+shift(seed))*TAU;
      float b=(i+shift(seed+223))*2/samples-1;
      float r=sqrtf(1-b*b);
      V d={r*sinf(a),b,r*cosf(a)};
      Hit h=cast(p,d,3);
      if(h.id<0){
        gaps++;
        if(holes<20000)fprintf(dest,"gap\t%.5f\t%.5f\t%.5f\t%.7f\t%.7f\t%.7f\n",p.x,p.y,p.z,d.x,d.y,d.z);
        holes++;
      }
      if(near>h.t){near=h.t;primitive=h.id;}
    }
    if(near<.118f){
      fprintf(dest,"close\t%.5f\t%.5f\t%.5f\t%.4f\t%d\n",p.x,p.y,p.z,near,primitive);
      tight++;
    }
    k++;
  }
  fprintf(stderr,"%d positions, %d rays, %d gaps, %d uneven, %d overhead, %d close\n",k,k*samples,holes,floors,heads,tight);
  fclose(dest);fclose(f);
  rtcReleaseScene(scene);
  return holes||floors||heads||tight?10:0;
}
`;
export function inspect({folder,samples=1200,step=.317,radius=.305}){
  const {env}=process;
  const work=resolve(folder);
  mkdirSync(work,{recursive:true});
  const execute=(command,args)=>execFileSync(command,args,{cwd:work,stdio:'inherit',
    env:{...env,OMP_NUM_THREADS:'1'}});
  const model=roomModel(true);
  const points=[],labels=[];
  let seed=335;
  function rand(){
    seed=(Math.imul(seed,137873389)+825439131)>>>0;
    return seed*2.3283064365386963e-10
  }
  for(const deck of [floor,upper]){
    for(let x=-14.22;x<14.22;x+=step){
      for(let z=deck===floor?-16.225:-43.236;z<-.987;z+=step){
        const u=x+step*rand(),v=z+step*rand(),q=roomPoint(u,v);
        if(model.stage.blocked(q.x,q.z,radius,deck))continue;
        const h=redGymFloor(q.x,q.z,deck)-floor;
        const eye=1.631+rand()*.046;
        points.push(u,h+eye,v,eye,h===0||h===upper-floor?.047:.117)
      }
    }
  }
  for(const p of model.seats){
    const [u,v]=inside(p.x,p.z);
    points.push(u,p.y+.766-floor,v,0,0)
  }
  for(const b of model.pages)labels.push([b.label,b.faces.length/5]);
  writeFileSync(join(work,'scene.f32'),serialize(model));
  writeFileSync(join(work,'points.f32'),new Uint8Array(Float32Array.from(points).buffer));
  writeFileSync(join(work,'pages.json'),JSON.stringify(labels));
  const code=source().split('  sunlight.assign(width*height')[0]+tracer;
  writeFileSync(join(work,'trace.cpp'),code);
  execute(env.CXX||'c++',['-O3','-std=c++17','-fopenmp',
    ...(env.EMBREE_INCLUDE?['-I'+resolve(env.EMBREE_INCLUDE)]:[]),
    'trace.cpp',env.EMBREE_LIBRARY||'-lembree4','-o','trace']);
  execute(join(work,'trace'),[String(samples)])
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  const folder=process.env.REDGYM_OUT||mkdtempSync(join(tmpdir(),'redgym-rays-'));
  console.log('Checking the armory in',folder);
  inspect({folder,samples:Number(process.env.RAYS||1200),step:Number(process.env.STEP||.317),
    radius:Number(process.env.RADIUS||.305)})
}
