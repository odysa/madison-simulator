import {rendererChoice} from '../renderer-choice.js';

const state=window.__madverseRenderer=rendererChoice(location.search,true);
const status=document.querySelector('#status');
function fallback(reason){
  if(state.fallingBack)return;
  state.fallingBack=true;
  console.warn('Returning to the WebGL2 game',reason?.stack||reason);
  const url=new URL('./',location.href);
  url.search=location.search;
  url.hash=location.hash;
  url.searchParams.delete("capture");
  url.searchParams.set('renderer','webgl');
  location.replace(url)
}
async function boot(){
  if(state.active!=='webgpu')return fallback(state.reason||'WebGL requested');
  const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if(!adapter)return fallback('No WebGPU adapter');
  status.textContent='Loading campus…';
  const {start}=await import('./terrace.js');
  window.madverseLab=await start({state,adapter,status,fallback})
}
boot().catch(fallback);
