// A wave must lift the hand beside the head with the palm to the viewer.
// Real visitor skins, an artificial clock and a flat floor.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {CHARACTERS} from '../src/characters.js';
import {People} from '../src/people.js';
import {Company} from '../src/room-avatars.js';
import {decodeVisitors} from '../src/visitor-library.js';

const raw=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.61,.64,.48),visitors};
const world={floor:()=>0,walls:[]};
const game={scene,light,world,settings:{},life:{people:new People(scene,world,light)}};
const company=new Company(game,1),peer={id:'friend',name:'Visitor',seat:3};
const draw=(since,mode='walk')=>{
  company.begin();
  company.draw(peer,{mode,x:0,z:0,y:0,yaw:180,forward:0,side:0,interior:0},since,5,.04,3,2);
  company.end();
  return company.records.get(peer.id).actor
};
const point=(bone,length=0)=>new T.Vector3(0,length,0).applyMatrix4(bone);
// The left hand's joints, from the palm bones of the exported mesh.
function palm(actor){
  const {asset,pose}=actor.visitor;
  const at=name=>new T.Vector3(...asset.joints['L '+name]).applyMatrix4(pose[14]);
  const wrist=at('Hand'),fingers=at('Finger2').sub(wrist).normalize();
  const across=at('Finger4').sub(at('Finger1'));
  return {fingers,normal:across.cross(fingers).normalize()}
}
const END=1.87,STEP=.02,RAISED=.95;
const stats={speed:0,elbow:9,face:9,forward:1,up:1};
for(const {id} of CHARACTERS)for(const mode of ['walk','bike','recumbent','kayak']){
  peer.character=id;
  const rest=draw(Infinity,mode).matrices.rfore.clone();
  let last,left=Infinity,right=-Infinity;
  for(let t=0;t<END;t+=STEP){
    const actor=draw(t,mode),{rarm,rfore,head}=actor.matrices,name=`${id} ${mode} ${t.toFixed(2)}`;
    const shoulder=point(rarm),elbow=point(rfore),wrist=point(rfore,.279);
    assert(elbow.distanceTo(point(rarm,.31))<1e-5,name+' separated elbow');
    stats.elbow=Math.min(stats.elbow,elbow.x-shoulder.x);
    assert(elbow.x>shoulder.x-.03,name+' elbow crosses the body');
    // The elbow and the middle of the forearm swing past the face.
    for(const p of [elbow,point(rfore,.14),wrist]){
      const gap=p.distanceTo(point(head,.1));
      stats.face=Math.min(stats.face,gap);
      assert(gap>.2,name+' arm across the face')
    }
    if(last)stats.speed=Math.max(stats.speed,wrist.distanceTo(last)/STEP);
    last=wrist;
    if(actor.wave<RAISED)continue;
    const {fingers,normal}=palm(actor);
    stats.up=Math.min(stats.up,fingers.y);stats.forward=Math.min(stats.forward,normal.z);
    assert(elbow.x>shoulder.x+.12,name+' elbow away from the head');
    assert(elbow.y<shoulder.y,name+' shoulder stays down');
    assert(fingers.y>.8,name+' fingers point up '+fingers.y);
    assert(normal.z>.8,name+' palm faces forward '+normal.z);
    left=Math.min(left,wrist.x);right=Math.max(right,wrist.x)
  }
  assert(right-left>.14,`${id} ${mode} hand moves from side to side`);
  assert(draw(END,mode).matrices.rfore.equals(rest),'arm returns to rest')
}
assert(stats.speed<3.6,'arm snaps '+stats.speed);
light.visitors=null;company.remove(peer.id);
assert(draw(.9).u.pose.value.every(m=>m.elements.every(Number.isFinite)));
company.dispose();
console.log('Waves: every character, on foot and riding',stats);
