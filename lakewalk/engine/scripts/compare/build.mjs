// After npm run build, run node scripts/compare/build.mjs ../original
// with a clean main checkout and matching dependencies at that path.
import {build} from 'vite';
import {resolve} from 'node:path';
import {cpSync,renameSync,mkdirSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
if(!process.argv[2])throw Error('Provide a clean upstream checkout');
const old=resolve(process.argv[2]);
const git=(...args)=>execFileSync('git',['-C',old,...args],{encoding:'utf8'}).trim();
if(git('rev-parse','--short=7','HEAD')!=='9046582'||git('status','--porcelain','--untracked-files=no'))throw Error('Main baseline mismatch');
const hook=resolve('scripts/compare/capture.js');
for(const [name,root] of [['baseline',old],['candidate',process.cwd()]]){
  const outDir=resolve('dist','.comparison-'+name);
  await build({root,configFile:resolve(root,'vite.config.js'),plugins:[{
    name:'comparison-camera',enforce:'pre',transform(code,id){
      if(id!==resolve(root,'src/main.js'))return;
      const at='if(import.meta.env.DEV)window.tour=';
      if(!code.includes(at))throw Error('Camera insertion point missing');
      return 'import {captureRide} from '+JSON.stringify(hook)+';\n'+code.replace(at,'captureRide(game,settings);'+at)
    }
  }],build:{outDir,copyPublicDir:false,emptyOutDir:true}});
  mkdirSync('dist/assets',{recursive:true});
  cpSync(outDir+'/assets','dist/assets',{recursive:true});
  renameSync(outDir+'/index.html','dist/'+name+'.html');
  rmSync(outDir,{recursive:true});
}
cpSync('scripts/compare/compare.html','dist/compare.html')
