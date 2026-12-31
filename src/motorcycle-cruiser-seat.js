// The chrome cruiser as its rider sees it: tank, gauge and console stay, and
// all from the bars to the lamp turns.
import {tank,clocks,handlebars,shellLamp,fork,mirrors} from './motorcycle-cruiser-front.js';
import {fender,fenders} from './motorcycle-cruiser-body.js';
import {neck} from './motorcycle-cruiser-engine.js';
import {block} from './motorcycle-cruiser-kit.js';
import {rod,plastic} from './motorcycle-shape.js';

export function fixed(m){tank(m,2);clocks(m,3);neck(m,1)}
export function steered(m,levers){
  handlebars(m,3,levers);shellLamp(m,3);fork(m,3);mirrors(m,3);
  // What is dark down between the forks, and the fender below it.
  rod(m,[0,.930,.446],[0,.7385,.557],.030,0x161618,plastic,8,.030,false);
  block(m,[0,.7385,.557],[.200,.020,.060],-.53,0x232427,plastic);
  fender(m,fenders.front,0)
}
