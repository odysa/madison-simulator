import {Uint8BufferAttribute} from 'three';
import {Course} from './snack-geometry.js';
import {pour} from './snack-drink.js';
import {corn,tenders} from './snack-fryer.js';
import {brat,burger} from './snack-bakery.js';
import {pizza} from './snack-pizza.js';
import {cone,bowl} from './snack-bowl.js';
import {bindHand} from './snack-hand.js';

// Construct only the portion in the player's hands. No model catalogue
// or prebuilt objects are kept alive after the bag selection changes.
export function serving(info){
  let seed=4319;
  for(const c of info.flavor)seed=(Math.imul(seed,16777619)^c.charCodeAt(0))>>>0;
  const m=new Course(seed),glass=new Course(seed+1);
  const spec=info.action==='Drink'?pour(m,glass,info):
    ({tender:tenders,brat,burger,corn,pizza,cone,cream:bowl,basket:bowl,bowl})[info.kind](m,info);
  const counters={ingredients:m.tile.length};
  bindHand(m,1,spec.hand);
  if(spec.side)bindHand(m,-1,spec.side.hand);
  const opaque=m.geometry(),clear=glass.idx.length?glass.geometry():null;
  opaque.setAttribute('enclosure',new Uint8BufferAttribute(m.tile.length,1,true));
  counters.faces=(m.idx.length+glass.idx.length)/3;
  return {info,spec,opaque,clear,counters,dispose(){opaque.dispose();clear?.dispose()}}
}
