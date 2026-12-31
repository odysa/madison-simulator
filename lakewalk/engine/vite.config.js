import {defineConfig} from 'vite';
import {visitorAssets} from './scripts/visitor-packs.mjs';

export default defineConfig({
  base:'./',
  plugins:[visitorAssets()],
  build:{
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
});
