import {copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {instrumentNative} from './native.mjs';
import {instrumentGL} from './gl.mjs';

export function lightingLab(){
  return {
    name:'madison-lighting-lab',
    enforce:'pre',
    transform(code,id){
      const path=id.split('?')[0];
      if(path.endsWith('/devtool/perf/enabled.js')||path.endsWith('/src/main.js')){
        // Keep the upstream Shift+P profiler and ?perf=1 option on WebGL.
        const enabled="import.meta.env.MODE==='perf'";
        if(!code.includes(enabled))throw Error(path+' perf gate changed');
        const lab=code.replace(enabled,"import.meta.env.MODE==='lab'");
        if(!path.endsWith('/src/main.js'))return lab;
        const gate='ms>=(still?136:9)';
        if(!lab.includes(gate))throw Error('Main loop pacing changed');
        return "import '../devtool/lab/console.js';\n"+
          lab.replace(gate,'(globalThis.__lightLab.uncapped||'+gate+')');
      }
      if(!path.includes('/src/')||path.includes('/node_modules/'))return;
      const file=path.split('/').pop();
      if(file.startsWith('native-'))return instrumentNative(file,code);
      return instrumentGL(file,code);
    },
    writeBundle({dir}){
      copyFileSync(join(process.cwd(),'devtool/lab/route.html'),join(dir,'route.html'));
      copyFileSync(join(dir,'index.html'),join(dir,'lighting-lab.html'));
    }
  };
}
