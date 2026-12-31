import {patchVisibility} from "./visibility.mjs";
import {quaySeam} from './quay-seam.mjs';
import {glDensity} from './gl-density.mjs';
import {gpuDensity} from './gpu-density.mjs';
import {realGPU} from './real-gpu.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {realGL} from './real-gl.mjs';
import {channels} from './channels.mjs';
import {patchGPU} from './gpu.mjs';
const [dist,output=dist,target='lab']=process.argv.slice(2);
if(!['lab','release'].includes(target))throw Error('Choose lab or release');
if(!dist)throw Error('Supply V18 release directory');
const read=name=>readFile(join(dist,name),'utf8');
const hash=s=>createHash('sha256').update(s).digest('hex');
const index=await read('index.html');
const original=index.match(/src="\.\/(assets\/index-[\w-]+\.js)"/)[1];
const pinned='assets/index-Dgq6US95.js';
const js=await read(pinned);
if(hash(js)!=='b6c563ebb3f4dbb8cd36f8cef344bf1334ca03f81bbea0306ea80126aaba628d')throw Error('Use the V18 release. Review the shader anchors for any new release.');
// Experimental. Keep the normal release and its diagnostic twin on the
// same geometry path. No per-frame toggle or extra shader variant.
const originalGeometry=quaySeam(js);
const geometry=process.env.MADISON_BRANCH_CULL==='1'?patchVisibility(originalGeometry):originalGeometry;
if(target==='release'){
  const release=realGPU(realGL(geometry)).replace('uCe=`v18`','uCe=`v21`');
  for(const symbol of ['__lightLab','labMode','lmScreen','lmView','labGlass','labValue','light-lab','labPost','lmSignal']){
    if(release.includes(symbol))throw Error('Development code leaked: '+symbol);
  }
  if(!release.includes('uCe=`v21`'))throw Error('Missing release version');
  const bundle='assets/index-'+hash(release).slice(0,12)+'.js';
  await mkdir(join(output,'assets'),{recursive:true});
  await writeFile(join(output,bundle),release);
  await writeFile(join(output,'index.html'),index.replace(original,bundle));
  console.log(bundle);
  process.exit(0);
}
const gl=await import('./gl.mjs');
let code=patchGPU(realGPU(realGL(geometry),true));
const edit=(a,b)=>{
  if(code.split(a).length!==2)throw Error(a);
  code=code.replace(a,()=>b);
};
edit('O(l$,AQ,i$),y(l$,AQ,i$)','globalThis.__lightLab.attach(l$),O(l$,AQ,i$),y(l$,AQ,i$)');
edit('let e=performance.now(),t=e-x$;W$(e)',`if(globalThis.__lightLab.hold&&a$==="game"){
  x$=S$=performance.now();w$=requestAnimationFrame(G$);return;
}let e=performance.now(),t=e-x$;W$(e)`);
edit('n=IQ.get(`renderer`);if(navigator.gpu','n=IQ.get(`renderer`)||"webgpu";if(navigator.gpu');
// The local shadow atlas normally advances one light per frame. Refresh
// slot bindings but do not advance the atlas on a frozen layer redraw.
edit('if(h<0)return;let _=r.lampSlot.value[h]',
     'if(h<0||globalThis.__lightLab.replaying)return;let _=r.lampSlot.value[h]');
// WebGL's first-person HUD meshes draw directly to the backbuffer after
// composition. Keep those uninstrumented overlays out of the layer views.
edit('this.bike.render(h,f,g,e,n,this.settings.reduce)',
     '(!this.native&&globalThis.__lightLab.mode)||this.bike.render(h,f,g,e,n,this.settings.reduce)');
edit('this.recumbent.render(h,f,g,e,n,this.settings.reduce)',
     '(!this.native&&globalThis.__lightLab.mode)||this.recumbent.render(h,f,g,e,n,this.settings.reduce)');
edit('j&&this.kayak.draw(h),ee&&this.fishing.draw(h),this.snack?.render(h,f,e,',
     'j&&(this.native||!globalThis.__lightLab.mode)&&this.kayak.draw(h),ee&&(this.native||!globalThis.__lightLab.mode)&&this.fishing.draw(h),(this.native||!globalThis.__lightLab.mode)&&this.snack?.render(h,f,e,');
edit('uCe=`v18`','uCe=`v21 lab`');
code=glDensity(gpuDensity(channels(gl.patchGL(code))));
const ui=await readFile(new URL('./panel.mjs',import.meta.url),'utf8');
const bundle='assets/lab-'+hash(ui+code).slice(0,12)+'.js';
await mkdir(join(output,'assets'),{recursive:true});
await writeFile(join(output,bundle),'(()=>{'+ui+'})();\n'+code);
await writeFile(join(output,'lighting-lab.html'),index.replace(original,bundle).replace('<title>','<title>Light Lab · '));
if(await read('index.html')!==index||await read(pinned)!==js)throw Error('Release changed');
console.log(bundle);
