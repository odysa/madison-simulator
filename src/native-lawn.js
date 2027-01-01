import {nativeKernels} from './walk-bridge.js';
import {instanceKernel} from './mesh-kernel.js';

// A swatch can contain dozens of blades. Reject the entire instance before
// vertex fetch, retaining the original order and the GPU's per-blade fade.
// Only short turf uses this range. Tall beds live out to 59 m.
export function packLawn(o,eye,quality,planes,out,start,wasm){
  const a=o.instanceMatrix.array,t=o.instanceColor;
  // Longest strip, without the shader's random shortening. The final
  // smoothstep drops below .063 at .90 of reach. Leave extra margin.
  const short=o.name==='Lawn';
  const reach=short?.91*(6.27+quality*1.54+1.17):59,r2=reach*reach;
  if(!short&&!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
  const sphere=o.geometry.boundingSphere;
  const extent=short?0:sphere.radius+sphere.center.length();
  const radius=o.geometry.userData.radius;
  // A far patch often rejects every root in the JS distance test. Use
  // its first root only to choose the packer, never to discard geometry.
  // Extended beds and small batches retain the low-overhead scalar loop.
  if(wasm===undefined&&o.count>=64){
    const near=short&&(a[12]-eye.x)**2+(a[14]-eye.z)**2<=169;
    wasm=nativeKernels(near?'turf':'beds')
  }
  const packed=wasm&&instanceKernel(wasm,o,t,3,planes,eye,r2,short?radius:extent);
  if(packed){
    out.set(packed,start);
    return start+packed.length
  }
  let j=start;
  outer:for(let i=0;i<o.count;i++){
    const k=i*16,x=a[k+12],y=a[k+13],z=a[k+14];
    if((x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2>r2)continue;
    // Include wind, tip growth and a vertical guard for the resampled
    // ground under each root (the terrain grid has 2 m cells).
    // Extended beds collapse to their roots. Bound every transformed
    // vertex by the matrix Frobenius norm including any baked slope.
    const scale2=a[k]**2+a[k+2]**2;
    const pad=short?radius*Math.sqrt(scale2)+.14:
      extent*Math.sqrt(2*scale2+a[k+1]**2+a[k+5]**2+a[k+9]**2)+.25;
    for(const plane of planes){
      const n=plane.normal;
      if(x*n.x+y*n.y+z*n.z+plane.constant < -pad-(short?2.5*Math.abs(n.y):0))continue outer;
    }
    for(let l=0;l<16;l++)out[j+l]=a[k+l];
    out[j+16]=t.getX(i);out[j+17]=t.getY(i);out[j+18]=t.getZ(i);out[j+19]=1;
    j+=20
  }
  return j
}
