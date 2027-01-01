import {execFileSync} from 'node:child_process';
import {lightingLab} from './devtool/lab/vite-plugin.mjs';
import {defineConfig} from 'vite';
import {visitorAssets} from './scripts/visitor-packs.mjs';
import {perfDevtoolPlugin} from './devtool/perf/vite-plugin.mjs';

function buildMeta(){
  let sha='unknown';
  try{
    sha=execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()||'unknown';
  }catch{}
  return {
    __BUILD_SHA__:JSON.stringify(sha),
    __BUILD_DATE__:JSON.stringify(new Date().toISOString().slice(0,10))
  }
}

export default defineConfig(({mode})=>({
  base:'./',
  define:buildMeta(),
  plugins:[visitorAssets(),perfDevtoolPlugin(),mode==='lab'&&lightingLab()],
  build:{
    outDir:mode==='lab'?'dist-lab':'dist',
    // A player can cross the lake while a new release removes old chunk
    // URLs. Keep room and serving code with the running client. Their
    // textures, lighting and generated geometry are still on demand.
    rolldownOptions:{output:{codeSplitting:false}},
    modulePreload:false,
    assetsInlineLimit:190000,
    cssCodeSplit:false,
    chunkSizeWarningLimit:1150,
    target:'es2022',
  }
}));
