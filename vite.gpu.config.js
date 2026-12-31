// Build the experimental page separately, after the single-file game build.
// Reuse dist/world and dist/art. Never include the lab in the offline game.
import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig({
  base:'./',
  cacheDir:'.vite/gpu',
  resolve:{alias:[
    // Only this study uses the rebaked conifer silhouettes.
    {find:'./tree-far.json',replacement:fileURLToPath(new URL('./src/webgpu/tree-far.json',import.meta.url))},
    {find:/^three$/,replacement:'three/webgpu'}]},
  build:{emptyOutDir:false,copyPublicDir:false,target:'es2022',modulePreload:false,
    rolldownOptions:{input:'gpu.html'}}
})
