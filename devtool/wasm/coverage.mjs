// Exhaustive terrain validation independent of the replay timings.
import {terrainGeo} from '../../src/ground.js';
import {terrain} from '../../src/henry.js';
import {specialTile} from './bridge.mjs';
import {sameTerrain,levels,places,identical,check} from './verify.mjs';
import {WalkField} from '../../src/walk-surface.js';
import {WalkField as Adapted} from './dist/walk-surface.mjs';

export function coverage(w,kit){
  const [west,north,east,south]=w.bounds;
  const counts={tiles:0,empty:0,native:0,special:0,vertices:0,triangles:0,patches:0};
  const names=Object.keys(kit).filter(k=>k!=='js');
  // The streamer uses the full Henry mesh bounds, wider than the walkable district.
  for(let x=west;x<(w.east?terrain.east:east);x+=128){
    for(let z=north;z<south;z+=128){
      if(x>=east && (z<terrain.north||z>=terrain.south))continue;
      for(const [step,scale] of levels){
        const args=[w,x,z,step,scale],a=terrainGeo(...args);
        counts.tiles++;
        counts[specialTile(w,x,z)?'special':'native']++;
        if(a){
          counts.vertices+=a.attributes.position.count;
          counts.triangles+=a.index.count/3;
        }else counts.empty++;
        for(const key of names){
          const b=kit[key].terrain(...args);
          sameTerrain(a,b,key+' '+[x,z,step].join(','));
          b?.dispose();
        }
        a?.dispose();
      }
    }
  }
  const a=new WalkField();
  const checks=names.map(key=>({key,walk:new Adapted(),method:kit[key].paint}));
  for(const {x,z} of places){
    const X=Math.round(x/8)*8,Z=Math.round(z/8)*8;
    const steps=[X];
    for(let i=1;i<=8;i++)steps.push(X+8*i+.25);
    for(let i=7;i>=0;i--)steps.push(X+8*i-.25);
    for(const p of steps){
      const changed=a.update(w,p,Z);
      if(changed)counts.patches++;
      for(const {key,walk,method} of checks){
        check(walk.update(w,p,Z,method)===changed,key+' timing');
        identical(walk.data,a.data,key+' x strip '+p);
      }
    }
  }
  return counts;
}
