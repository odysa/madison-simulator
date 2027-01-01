// Record only architectural surfaces whose analytic parent plane is known.
// Unrelated wings, lettering and custom roofs keep their own topology.
// Coordinates are in the shared world frame, before mesh partitioning.
// A pending panel has one layer code per vertex before its positions
// exist. Reading the positions themselves would flush every page to JS.
export const wallCursor=m=>m.tile?3*m.tile.length:m.pos.length;
export function flattenToWall(m,first,x,z,nx,nz,top=Infinity){
  const end=wallCursor(m);
  if(first===end)return;
  (m.wallTargets??=[]).push([first,end,x,z,nx,nz,top])
}

// Signed bytes give ~2 mm steps over the 22 cm reveal depth, no data on
// ordinary meshes. The worker transfers the attribute with the rest.
export function wallDeltas(m){
  const data=new Int8Array(m.pos.length);
  for(const [first,end,x,z,nx,nz,top] of m.wallTargets){
    for(let i=first;i<end;i+=3){
      const d=(x-m.pos[i])*nx+(z-m.pos[i+2])*nz;
      if(Math.abs(d)>.25)continue;
      data[i]=Math.round(508*d*nx);
      data[i+1]=Math.round(508*Math.max(-.25,Math.min(0,top-m.pos[i+1])));
      data[i+2]=Math.round(508*d*nz)
    }
  }
  return data
}

// Move the rasterized vertex, retaining authored world coordinates for
// pane identity, cached shadows, material projection and interior lighting.
export function facadeMorph(mat){
  mat.defaultAttributeValues.wallDelta=[0,0,0];
  mat.uniforms.wallBlend={value:0};
  mat.vertexShader='attribute vec3 wallDelta; uniform float wallBlend;\n'+
    mat.vertexShader.replace('gl_Position=', 'p.xyz+=.25*wallBlend*wallDelta;gl_Position=')
}

// Distance is measured to the same 128 m cell edge as the streamer.
// The time limit releases the second mesh if a rider stops on a boundary.
// Limit velocity if a delayed worker reply arrives halfway through a band.
export function buildingBand(job,from,size){
  const {x,z,lod,d}=job;
  const direction=Math.sign(lod-from),width=Math.min(lod,from)===0?12:24;
  let t=0;
  return {finer:lod<from?1:-1,advance(px,pz,elapsed,dt){
    const distance=Math.hypot(Math.max(0,x-px,px-x-size),Math.max(0,z-pz,pz-z-size));
    const desired=Math.max(elapsed/1.65,direction*(distance-d)/width);
    t=Math.min(1,t+dt*2.4,Math.max(t,desired));
    return t
  }}
}
