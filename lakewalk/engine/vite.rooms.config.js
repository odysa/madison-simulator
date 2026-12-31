import {defineConfig,mergeConfig} from 'vite';
import standard from './vite.config.js';
import {serveRooms} from './server/local.mjs';

export default mergeConfig(standard,defineConfig({
  define:{'import.meta.env.VITE_LOCAL_ROOMS':'true'},
  plugins:[{name:'local-rooms',configureServer:serveRooms,configurePreviewServer:serveRooms}]
}));
