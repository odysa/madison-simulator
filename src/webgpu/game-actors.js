// Original materials retain their uniforms, including active animation
// state, when the renderer borrows a WebGPU material for the current draw.
import {BufferAttribute,DynamicDrawUsage,InterleavedBuffer,InterleavedBufferAttribute,MeshStandardNodeMaterial,StaticDrawUsage} from 'three/webgpu';
import {lights} from 'three/tsl';
import {cycleMaterial} from './actor-cycles.js';
import {interiorContact,motorContact,roadContact,visitorContact} from './actor-contacts.js';
import {mealEffect,mealMaterial} from './actor-meal.js';
import {motorMaterial} from './actor-motor.js';
import {motorView} from './actor-motor-view.js';
import {fieldNet,tracks} from './actor-roadside.js';
import {snackMaterial} from './actor-snacks.js';
import {streetMaterial,streetSign} from './actor-street.js';
import {studentMaterial} from './actor-students.js';
import {trafficMaterial} from './actor-traffic.js';
import {visitorMaterial} from './actor-visitors.js';

// Joint IDs and cockpit controls already form uint8x4 vertices. Three widens
// ordinary integer BufferAttributes to uint32x4 on upload. A strided view
// keeps the original bytes and the same vec4<u32> shader input. Reuse the
// view for the near and distant index buffers and the helmet variant.
const views=new WeakMap();
function byte4(source){
  if(source.isInterleavedBufferAttribute||source.usage!==StaticDrawUsage||source.normalized||
      source.itemSize!==4||!(source.array instanceof Uint8Array))return source;
  let view=views.get(source);
  if(!view){
    view=new InterleavedBufferAttribute(new InterleavedBuffer(source.array,4),4,0);
    views.set(source,view)
  }
  return view
}

// The visitor archive shares each vertex stream between the near and
// distant index lists. Keep that sharing when adapting three-byte normals
// and one-byte region IDs to WebGPU's aligned vertex strides. Shaders
// use xyz of snorm8x4 (normals) or unorm8x4 (motorcycle tints). Region IDs
// stay non-normalized. Leave mutable buffers to the versioned adapter.
function alignedBytes(source){
  if(source.usage!==StaticDrawUsage||source.isInterleavedBufferAttribute)return source;
  const bytes=source.array;
  if(!(bytes instanceof Uint8Array||bytes instanceof Int8Array))return source;
  let view=views.get(source);
  if(!view){
    if(source.normalized&&source.itemSize===3){
      const data=new bytes.constructor(source.count*4);
      for(let i=0,j=0;i<bytes.length;i+=3,j+=4){
        data[j]=bytes[i];data[j+1]=bytes[i+1];data[j+2]=bytes[i+2]
      }
      view=new BufferAttribute(data,4,true)
    }else if(!source.normalized&&source.itemSize===1){
      view=new BufferAttribute(new Float32Array(bytes),1)
    }else return source;
    views.set(source,view)
  }
  return view
}

export function prepareActorGeometry(g,mesh){
  const a=g.attributes;
  if(a.jointIds){
    g.setAttribute('jointIds',byte4(a.jointIds));
    if(a.normal&&a.region&&a.weights&&a.mimic){
      g.setAttribute('normal',alignedBytes(a.normal));
      g.setAttribute('region',alignedBytes(a.region))
    }
  }
  if(mesh?.material?.userData?.motorcycle){
    if(a.rig)g.setAttribute('rig',byte4(a.rig));
    if(a.tint)g.setAttribute('tint',alignedBytes(a.tint))
  }
  // Footprints, TableContacts, RoadShadows, CoachShadows and
  // MotorcycleShadow mark each changed attribute on flush/place.
  // Three r188 uploads dynamic data unconditionally on each render,
  // including unused rows after the first pass consumed the dirty ranges.
  if(a.actor||a.who||a.footprint||mesh?.material?.userData?.motorcycleShadow){
    for(const attr of Object.values(a))if(attr.usage===DynamicDrawUsage)attr.setUsage(StaticDrawUsage)
  }
}

// Authored outdoor standard materials see no Three lights in WebGL.
// The vehicle glass should only attenuate its background in both views.
const isolated=new WeakMap();
export function isolatedVehicleMaterial(src){
  let m=isolated.get(src);
  if(m)return m;
  m=new MeshStandardNodeMaterial().copy(src);
  m.lightsNode=lights([]);
  isolated.set(src,m);
  function release(){
    src.removeEventListener('dispose',release);
    isolated.delete(src);
    m.dispose()
  }
  src.addEventListener('dispose',release);
  return m
}

export function actorMaterial(mesh,src){
  const a=mesh.geometry.attributes,u=src.uniforms;
  const bike=src.userData?.motorcycle,outline=src.userData?.motorcycleShadow;
  if(outline)return motorContact(src,outline);
  if(a.tile&&u.poses&&u.snackVP&&u.liquid)return mealMaterial(src);
  if(mesh.name==='Steam and crumbs'&&u.hot)return mealEffect(src);
  if(bike&&u.moves)return motorMaterial(src,bike);
  if(bike&&u.rider)return motorView(src,bike,!a.rig);
  if(a.joint&&a.tint&&a.tile&&u.pose?.value?.length&&u.expression&&u.focus&&u.anchors&&u.motion)return studentMaterial(src);
  if(a.jointIds&&a.weights&&a.mimic&&a.region&&u.skin?.value?.length&&u.wardrobe?.value&&u.detailMap?.value){
    return visitorMaterial(src)
  }
  if(a.lever&&u.steering&&u.braking&&u.rolling)return cycleMaterial(src,false);
  if(a.tile&&u.bikeFrame&&u.joints)return cycleMaterial(src,true);
  if(a.axis&&a.tile&&u.ride&&u.shape&&u.bodyColor)return trafficMaterial(src);
  if(a.tile&&src.fragmentShader?.includes('float ridge(vec2 uv)'))return snackMaterial(src);
  if(mesh.name==='Madison railroad tracks'&&a.tile&&u.reliefMap?.value&&u.closeTex?.value)return tracks(src);
  if(a.tile&&src.transparent&&src.fragmentShader?.includes('varying vec2 grid;'))return fieldNet(src);
  if(a.tile&&u.campusSignals&&u.stopPlate)return streetMaterial(src);
  if(a.tile&&u.plates)return streetSign(src,true);
  if(a.tile&&u.signs&&!u.ride)return streetSign(src,false);
  if(a.footprint&&src.transparent)return roadContact(src,!!(a.mate&&a.hull));
  if((a.actor||a.who)&&u.bodies?.value)return visitorContact(src,!!a.actor);
  if(mesh.name==='Soft interior contacts')return interiorContact(src);
  return null
}
