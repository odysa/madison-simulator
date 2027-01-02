// Exercise the actual Lab transforms in shader CI, without a GPU or a second build.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {lightingLab} from '../devtool/lab/vite-plugin.mjs';

const lab=lightingLab();
function transform(file){
  return lab.transform(readFileSync(file,'utf8'),resolve(file).replaceAll('\\','/'))
}
for(const file of ['src/main.js','devtool/perf/enabled.js'])transform(file);
const modules=new Map();
for(const file of readdirSync('src').filter(name=>/^native-.*\.js$/.test(name))){
  modules.set(file,transform('src/'+file))
}

// Auto rays are off on software GPUs. Check the gate even on those runners.
const renderer=modules.get('native-renderer.js');
assert.match(renderer,/const trace=!globalThis\.__lightLab\.component&&rays\.active&&/);
assert.match(renderer,/if\(trace\)rays\.render\(/);

// Outdoor grading exits before the indoor code. All five views need a tap
// there, in order, before vignette and dither.
const sky=modules.get('native-sky.js');
const outdoor=sky.slice(sky.indexOf('if(finishFX.y>.5)'),sky.indexOf('let lens=(uv-.5)'));
assert.deepEqual([...outdoor.matchAll(/if\(stage==(\d+)\)/g)].map(m=>+m[1]),[34,35,36,37,38]);

const surface=modules.get('native-surface.js');
const lit=surface.slice(surface.indexOf('fn daylightLit('),surface.indexOf('fn litAtRaw('));
assert.match(lit,/case 11:.*labValue=albedo/);
assert.match(lit,/case 12:.*labValue=.*n;/);
assert.match(surface,/labTPM\(point,matUv\*basePixels\)/);
assert.match(surface,/labColorTPM=labMasonry/);
const glass=surface.slice(surface.indexOf('if(isWin)'),surface.indexOf('let isWallMasonry'));
assert.match(glass,/case 62:.*mask/);
// Facades, terrain and ordinary objects finish before the generic switch.
const daylight=surface.split('return vec4f(fogD*fogD,opacity);');
assert.equal(daylight.length,4);
for(const path of daylight.slice(0,-1))assert.match(path,/labValue=labDensity\(pitch,dist,labKind\)/);
