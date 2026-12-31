import base from './vite.config.js';
import {fileURLToPath} from 'node:url';

// Build the same index, styles, workers and game logic. Only the renderer
// and postprocessing implementations change. Reuse the WebGL public assets.
export default {
  ...base,cacheDir:'.vite/campus',
  resolve:{alias:[
    {find:'./landscape.js',replacement:fileURLToPath(new URL('./src/webgpu/game-landscape.js',import.meta.url))},
    {find:'./optics.js',replacement:fileURLToPath(new URL('./src/webgpu/game-optics.js',import.meta.url))},
    {find:/^three$/,replacement:'three/webgpu'}
  ]},
  build:{...base.build,emptyOutDir:false,copyPublicDir:false,
    rolldownOptions:{output:{codeSplitting:false,entryFileNames:'assets/campus-[hash].js'}}},
  plugins:[...base.plugins,{
    name:'preserve-game-html',
    generateBundle:{order:'post',handler(_,bundle){delete bundle['index.html']}}
  }]
}
