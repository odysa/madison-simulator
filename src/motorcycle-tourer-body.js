// Geometry of the red touring motorcycle seen from outside, at three levels of
// detail: 0 far, 1 across the street, 2 close by. The parts are in the other
// motorcycle-tourer files. Shapes and sizes follow photos and drawings of the
// real machine: luggage in one block behind, a flat six beside the shins, a
// pointed face with two wide lamps and mirrors like small wings.
import * as T from 'three';
import {Shape,joints} from './motorcycle-shape.js';
import {tourer} from './motorcycle-tourer.js';
import {fairing,mirrors,screen} from './motorcycle-tourer-fairing.js';
import {clocks} from './motorcycle-tourer-dash.js';
import {tank,pulpit,luggage} from './motorcycle-tourer-luggage.js';
import {engine,exhaust,chassis} from './motorcycle-tourer-engine.js';
import {wheel,fork,arms} from './motorcycle-tourer-wheels.js';
import {bars} from './motorcycle-tourer-bars.js';

const reach=new T.Sphere(new T.Vector3(0,.70,-.12),1.62);
function finish(m){const g=m.build();g.boundingSphere=reach.clone();return g}
export function machine(level=2){
  const m=new Shape(),{front,rear}=tourer.wheels;
  m.on(joints.body,()=>{for(const part of [fairing,mirrors,clocks,tank,pulpit,luggage,engine,exhaust,chassis,arms])part(m,level)});
  m.on(joints.steer,()=>{bars(m,level);fork(m,level)});
  m.on(joints.front,()=>wheel(m,front,true,level));
  m.on(joints.rear,()=>wheel(m,rear,false,level));
  return finish(m)
}
export function glazing(level=2){
  const m=new Shape();m.on(joints.body,()=>screen(m,level));return finish(m)
}
