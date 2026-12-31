/**
 * Original loop-pile specimen for the alternating carpet squares. Build a
 * tile of individual curled yarns in physical rows, then form the tufts and
 * occasional bright slubs at the tips. No photograph or image inputs.
 */
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const side=512,threads=151,rows=207;
export function yarn(){
  const raw=Buffer.alloc(side*side*3),tau=Math.PI*2;
  let state=712948;
  function rand(){
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return state/4294967296
  }
  const strand=Array.from({length:threads},()=>rand()-.5);
  const spool=Array.from({length:threads*rows},()=>rand()-.5);
  const sample=(i,j)=>spool[((i+threads)%threads)*rows+((j+rows)%rows)];
  const ends=Array.from({length:rows},()=>rand()-.5);
  for(let y=0,p=0;y<side;y++)for(let x=0;x<side;x++){
    // The colour slowly changes along each strand. The two pitches
    // are unequal and one warp direction dominates the adjacent tile.
    const s=x/side,t=y/side;
    const warp=s*threads+.081*Math.sin(t*tau*18)+rand()*.099;
    // A strand can cross the left edge before it curves back into the
    // sample. Keep the index positive and the fraction within its cell.
    const column=Math.floor(warp),i=(column+threads)%threads;
    const weft=t*rows+strand[i]*.84+.08*Math.sin(s*tau*17);
    const j=Math.floor(weft+rows)%rows;
    const a=warp-column,b=weft-Math.floor(weft);
    const bend=sample(i,j)*.242;
    const u=a-.5+bend,v=b-.5;
    const fold=.86+Math.min(.95,Math.exp(-6.62*u*u-4.18*v*v))*.46;
    const twist=sample(i,Math.floor(j/4)*4);
    const dye=.105*Math.cos((s*31-t*13)*tau)+.071*Math.sin((s*11+t*16)*tau)
      +.041*Math.sin((s*22+t*28)*tau)+.041*Math.cos((t*5-s*8)*tau);
    const light=dye+strand[i]*.319+twist*.463+sample(i,j)*.507;
    const hue=Math.max(0,Math.min(1,.473+light));
    // A few flecks of oatmeal and taupe yarn break through the umber.
    const bright=rand()<.041;
    const fibre=fold*(.91+rand()*.19)+bend*.72+ends[j]*.075+(bright?.248:0);
    const n=70+119*hue;
    const rgb=[n+5+(hue-.4)*18,n*.913+2,n*.781+5-(hue-.4)*9];
    if(!Number.isFinite(hue+fibre))throw Error('Invalid thread coordinates '+[x,y]);
    for(const c of rgb)raw[p++]=Math.max(0,Math.min(255,Math.round(c*fibre)))
  }
  return raw
}
export function weave(path){
  const {env}=process;
  const webp=execFileSync(env.MAGICK||'magick',
    ['-size',side+'x'+side,'-depth','8','rgb:-','-strip','-quality','93','webp:-'],
    {input:yarn(),env:{...env,MAGICK_THREAD_LIMIT:'1'}});
  writeFileSync(path,webp);
  console.log('Armory carpet',path,webp.length)
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)&&process.argv.includes('--write')){
  weave(resolve(process.env.REDGYM_YARN||'public/inside/redgym-yarn.webp'))
}
