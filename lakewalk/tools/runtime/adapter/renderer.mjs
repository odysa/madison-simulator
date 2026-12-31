import {startRenderer} from '../../../engine/src/renderer-start.js';

// Adapt the hash-pinned V18 input before either the lab or player is built.
// Keep its own BRDF, metering and shader constants. The engine project and
// the hosted build share the backend selection policy.
export function renderer(source){
  function at(key){
    const i=source.indexOf(key);
    if(i<0||source.lastIndexOf(key)!==i)throw Error('Renderer anchor changed: '+key);
    return i
  }
  function edit(key,value){
    const i=at(key);
    source=source.slice(0,i)+value+source.slice(i+key.length)
  }
  function range(begin,end,replace=''){
    const i=at(begin),j=at(end);
    if(i>=j)throw Error('Renderer anchor order: '+begin);
    const value=typeof replace==='function'?replace(source.slice(i,j)):replace;
    source=source.slice(0,i)+value+source.slice(j)
  }

  range('let t,n=IQ.get(`renderer`);','O(l$,AQ,i$),y(l$,AQ,i$)',
    'l$=await ('+startRenderer.toString()+')(IQ.get(`renderer`),async()=>{cCe();return rCe.openNative(OQ)},native=>new y9e(OQ,n$,JQ,r$,k$,native).prepare(e));');
  edit('IQ.get(`renderer`)===`webgl`?`webgl`:`webgpu`','IQ.get(`renderer`)===`webgl2`?`webgl2`:`webgpu`');
  edit('s=a?`webgpu`:`webgl`,c=new Set','s=a?`webgpu`:`webgl2`,c=new Set');
  edit('t.searchParams.set(`renderer`,`webgl`)','t.searchParams.set(`renderer`,`webgl2`)');
  edit('async function iCe(e,t=!1)','async function iCe(e)');
  edit('if(!n||!t&&(n.info?.isFallbackAdapter||n.isFallbackAdapter))return null','if(!n)return null');
  edit('return new sCe(e,i,n.info)','try{return new sCe(e,i,n.info)}catch(err){i.destroy();throw err}');
  edit('e.reason!==`destroyed`&&this.recover(e.message)',
    'this.loss=e.message||e.reason;if(this.context&&!this.game?.cancelled)this.recover(this.loss)');
  edit('if(this.context=this.domElement.getContext(`webgpu`)',
    'if(this.loss)throw Error(this.loss);if(this.context=this.domElement.getContext(`webgpu`)');

  // Remove the spare GL probe and use the actual fallback driver.
  range('this.software=function(){let e=document.createElement(`canvas`);','let t=e.getContext(`webgl2`,{');
  edit('alpha:this.gpuRequested,premultipliedAlpha:!this.gpuRequested','alpha:!1');
  edit('this.software=this.software||/swiftshader','this.software=/swiftshader');
  edit('new y_({canvas:e,context:t,premultipliedAlpha:!this.gpuRequested})',
    'new y_({canvas:e,context:t}),e.dataset.backend=`webgl2`');
  edit('if(a.software=this.software,Ahe(a)','a.software=this.software,Ahe(a)');
  range('this.optics.game=this,this.gpuRequested','await Me(),this.threaded=r','this.optics.game=this;');
  edit('this.optics.gpu?.hide(),','');

  // WebGL renders the complete scene, particles and its own temporal resolve.
  range('let u=this.gpu?.active','this.rays.render(t,r,i),o.bloomStrength.value=',
    'this.districtView.draw(a,e,t,this.game?.stream),this.clusters.update(this.game,t,this.image.width,this.image.height),');
  range('o.storeDepth.value=!!this.temporal.buffers,u)',
    'this.layer.material=this.local?this.localFinish:this.final,a.setRenderTarget(this.temporal.',
    'o.storeDepth.value=!!this.temporal.buffers;');

  // Drop the old second canvas, its temporal shader and intermediate passes.
  range(',d9e,f9e=e((()=>{d9e=', 'dpe(),n(),X1()', ';');
  range('async function i9e(e,t=!1){let n=AZ(t)','var a9e,o9e,s9e,kZ,AZ,jZ,MZ=');
  // Retain the native classifier, emitter and depth-based precipitation.
  range('AZ=e=>','`,jZ=`fn irradiance',s=>s.replace('AZ=e=>','AZ=()=>')
    .replace(/\$\{e\?`[^`]*`:`([^`]*)`\}/g,'$1'));
  edit('code:AZ(!1)','code:AZ()');
  range('NZ=(e=!1)=>','`,NZ()}));async function l9e',s=>s.replace('NZ=(e=!1)=>','NZ=()=>')
    .replace(/\$\{e\?`([^`]*)`:`[^`]*`\}/g,'$1'));
  edit('`,NZ()}));async function l9e(e,t,n=!1)','`}));async function l9e(e,t)');
  edit('sampleType:n?`depth`:`float`','sampleType:`depth`');
  edit('code:NZ(n)','code:NZ()');
  edit('l9e(e,`rgba16float`,!0)','l9e(e,`rgba16float`)');

  edit('let g=e.native||e.optics.gpu?.presenting,_=e.native','let g=e.native,_=e.native');
  range('t.className=`fps-meter`;let n=', 't.textContent=`— FPS`,t.setAttribute','t.className=`fps-meter`;');
  range('if(t.textContent=(a<1?`<1`','r=i=0}}(AQ)',
    't.textContent=(a<1?`<1`:a.toFixed(+(a<10)))+` FPS`+(document.getElementById(`game`).dataset.backend===`native`?` · WebGPU`:` · WebGL 2`);');
  return source
}
