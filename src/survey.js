import * as T from 'three';
import {readCampus,RAD} from './geo.js';
import {loadPalette,Light} from './light.js';
import {initPlants,Drift} from './foliage.js';
import {Weather} from './weather.js';
import {WorldStream} from './stream.js';
import {Terrace} from "./terrace.js";
import {AlumniPark} from "./alumni-park.js";
import {PicnicPoint} from "./picnic-point.js";
import {Lake} from "./lake.js";

const start=performance.now();
const canvas=document.querySelector('#game');
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight);renderer.autoClear=true;renderer.info.autoReset=false;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,innerWidth/innerHeight,.073,10800);
const [world,palette]=await Promise.all([readCampus(),loadPalette()]);
const q=1,light=new Light(renderer,palette,q,world);
await initPlants(light);
const weather=new Weather(scene,world,light);
const stream=new WorldStream(scene,world,light,q);
const terrace=new Terrace(scene,world,light);
const alumniPark=new AlumniPark(scene,world,light);
const picnicPoint=new PicnicPoint(scene,world,light);
const lake=new Lake(scene,world,light);
const leaves=new Drift(scene,world,light);
console.log('Load',performance.now()-start);
function view(x,z,az=0,pitch=0,y=1.7,fov=65){
  camera.position.set(x,world.floor(x,z)+y,z);
  leaves.update(x,z,false);
  camera.rotation.set(pitch*RAD,-az*RAD,0,'YXZ');camera.fov=fov;camera.updateProjectionMatrix();
  terrace.update(x,z);
  alumniPark.update(x,z);
  picnicPoint.update(x,z);
  lake.update(12,camera);
  camera.updateMatrixWorld(true);
  stream.step(x,z,true,camera);
  console.log('Build',performance.now()-start,scene.children.length);
  frame(true);
}
function frame(force=false){
  renderer.info.reset();light.u.time.value=12;
  light.updateShadow(scene,camera.position,force);
  weather.reflect(renderer,scene,camera,12,q,force);
  renderer.render(scene,camera);console.log('Render',performance.now()-start,JSON.stringify(renderer.info.render));
}
window.engine={T,scene,light,stream,world,camera,renderer,weather,view,frame};
view(39,33,319,-3);
window.ready=true;

