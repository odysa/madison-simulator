// Same production shaders and game loop on both runs. These hooks only exist
// in dist-benchmark, never in the release or the regular development lab.
import {build} from 'vite';
import {copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {patch} from '../devtool/lab/instrument.mjs';

const dir='dist-benchmark';
await build({build:{outDir:dir},plugins:[{
  name:'backend-comparison',enforce:'pre',
  transform(source,id){
    const file=id.split('?')[0],{after,edit,result}=patch(file,source);
    if(file.endsWith('/src/runtime.js')){
      edit('const W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));',
        'const [W,H]=globalThis.routeSize||[1920,1080];');
    }else if(file.endsWith('/src/optics.js')){
      edit('const interactiveTwo=!!(', 'const interactiveTwo=!globalThis.routeMatch&&!!(');
      edit('const wide=keepHighlights(', 'const wide=globalThis.routeMatch?this.highlightSupport.multi:keepHighlights(');
    }else if(file.endsWith('/src/main.js')){
      after('game=await runtime.prepare(startsInside);',`
      globalThis.routeGame=game;
      globalThis.routeSetup=(time='morning',weather='clear',season='fall')=>{
        Object.assign(game.settings,{season,time,weather});
        return game.setOutlook(conditionsQA({season,time,weather},dateQA(2025,10,15,9)))
      };`);
      edit('ms>=(still?136:9)','true');
      after('function update(){\n  queued=0;',`
  if(globalThis.routeHold){lastDraw=lastTick=performance.now();queued=requestAnimationFrame(update);return}`);
      return "import {conditions as conditionsQA} from './climate.js';import {madisonDate as dateQA} from './madison-time.js';\n"+result()
    }else return;
    return result()
  }
}]});
const html=readFileSync(dir+'/index.html','utf8');
if(!html.includes('<head>'))throw Error('No benchmark document head');
writeFileSync(dir+'/index.html',html.replace('<head>','<head>\n<script src="./isolate.js"></script>'));
for(const file of ['isolate.js','compare.html','rt.html'])copyFileSync(new URL('../devtool/benchmark/'+file,import.meta.url),dir+'/'+file);
