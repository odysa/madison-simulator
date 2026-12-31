// The first-person pass writes display RGB directly. World passes use the
// same RGB in the campus attachment before exposure and temporal filtering.
import {tackle,filament} from './minigame-water-gear.js';
import {splash} from './minigame-water-splash.js';
import {caughtFish} from './minigame-water-fish.js';
import {buoy,waterline} from './minigame-water-course.js';
import {dinghy} from './minigame-water-sail.js';
import {actorSurface} from './actor-lighting.js';
import {cameraProjectionMatrix,cameraViewMatrix,float,modelWorldMatrix,positionGeometry,vec4} from 'three/tsl';

// Depth only. Clamp the cockpit floor above even the tallest lake wave
// after heel and pitch, matching sailing-hull.js dryWell().
function waterMask(src){
  const m=actorSurface(src);
  const p=modelWorldMatrix.mul(vec4(positionGeometry,1)),up=modelWorldMatrix.element(1).xyz;
  const lift=float(.022).sub(p.y).div(up.y).max(0);
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(p.add(vec4(up.mul(lift),0)));
  m.colorWrite=false;
  return m
}

export function waterGameMaterial(mesh,src){
  const u=src.uniforms;
  if(u.rig&&u.curve&&u.shaftTravel&&u.bail)return tackle(src);
  if(u.eyePose&&u.screenSize&&mesh.geometry.attributes.signSide)return filament(src);
  if(u.eyePose&&u.species&&u.onWater&&u.flecks)return caughtFish(src);
  if(u.mirrorCenter&&u.mirrorAxis&&u.mark)return splash(src);
  if(u.markTime&&u.numbers&&u.finishGate)return buoy(src);
  if(u.markTime&&mesh.name==='Mendota Cup waterline')return waterline(src);
  if(u.sailPrint&&u.sailNo&&u.toHull)return dinghy(src);
  if(!src.colorWrite&&mesh.name==='Cockpit water mask')return waterMask(src);
  return null
}
