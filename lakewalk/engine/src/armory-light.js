import {unpack} from './geo.js';

// The material already reaches the sampler limit on mobile. Keep the
// transfer in the unused extension of the lettering canvas, sampled only
// on the Red Gym. CanvasTexture flips Y at upload.
export async function loadArmoryTransfer(texture){
  const context=texture.image.getContext('2d');
  const map=context.createImageData(1024,960);
  const bytes=new Uint8Array(await unpack('armory','lighting'));
  if(bytes.length!==1024*960*3)throw Error('Invalid Red Gym transfer');
  for(let y=0;y<960;y++){
    let i=y*3072,j=(959-y)*4096;
    for(let x=0;x<1024;x++){
      map.data[j++]=bytes[i++];map.data[j++]=bytes[i++];map.data[j++]=bytes[i++];map.data[j++]=255
    }
  }
  context.putImageData(map,0,0);
  texture.needsUpdate=true
}

export const armoryTransfer=`
vec3 armoryIrradiance(vec3 p,vec3 n){
  vec3 q=p-vec3(126.92,2.86,105.46);
  mat2 local=mat2(.999872,-.0159993,.0159993,.999872);
  q.xz=local*q.xz+vec2(0.,29.);
  vec2 axis=local*n.xz;
  bool side=abs(axis.x)>abs(axis.y);
  float depth=side?q.x*sign(axis.x):q.z*sign(axis.y);
  float u=side?q.z/68.+.5:q.x/96.+(axis.y>0.?.25:.75);
  float row=side?(axis.x<0.?0.:1.):2.;
  vec2 st=vec2(u,.4+.2*(row+(q.y+2.)/32.));
  vec3 vis=textureLod(letterMask,st,0.).rgb;
  // Reject the wrong elevation behind protruding towers and recessed
  // wings. Decay towards the campus probe outside the capture.
  float valid=(1.-smoothstep(.17,.52,abs(depth-(vis.b*68.-34.))))*
    smoothstep(.35,.85,length(axis))*(1.-smoothstep(64.,122.,length(p-cameraPosition)));
  vec2 blocked=vis.rg*valid;
  float occlusion=min(.85,dot(blocked,vec2(1.24,.44)));
  // Most indirect light reaches the wall from above. Ground-facing
  // obstructions replace a little of that cool fill with warm brick bounce.
  return vec3(1.-occlusion)+vec3(.24,.092,.041)*(blocked.y+.33*blocked.x);
}
`;
