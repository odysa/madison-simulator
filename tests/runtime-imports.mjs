// These browser fixtures serve source files directly without Vite.
import {readFileSync} from 'node:fs';

const {imports}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
const aliases=Object.fromEntries(Object.entries(imports).map(([key,path])=>[
  key.slice(0,-1),path.slice(1,-1)
]));
export const runtimeImports='<script type="importmap">'+JSON.stringify({imports:{
  ...aliases,
  three:'/node_modules/three/build/three.module.js',
  'three/addons/libs/fflate.module.js':'/node_modules/three/examples/jsm/libs/fflate.module.js'
}})+'</script>';

export const runtimeModule=path=>/^\/(engine|projects\/madison)\/code\/runtime\/(?:[\w-]+\/)*[\w-]+\.js$/.test(path);
