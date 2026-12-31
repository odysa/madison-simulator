// Two-sided red wall at z=3, green ceiling at y=5. A camera at (0,2,0)
// looking down -Z cannot see the wall directly. +Y and +Z hit, -Z misses.
export function rayFixture(T,u,buildField){
  const quad=(position,tint)=>({
    position:new Float32Array(position),tint:new Float32Array(Array(4).fill(tint).flat()),
    index:new Uint16Array([0,1,2,2,3,0]),kind:'solid'
  });
  const wall=quad([-6,-1,3,6,-1,3,6,5,3,-6,5,3],[.8,.22,.15]);
  const ceiling=quad([-6,5,3,6,5,3,6,5,-30,-6,5,-30],[.24,.72,.14]);
  const {data,end,width,rows}=buildField([wall,ceiling],[0,2,0],100,30,1);
  const atlas=new T.DataTexture(data,width,rows,T.RGBAFormat,T.FloatType);
  atlas.userData.generation=1;
  atlas.minFilter=atlas.magFilter=T.NearestFilter;
  atlas.generateMipmaps=false;
  atlas.needsUpdate=true;
  u.rayAtlas.value=atlas;
  u.rayMoving.value.set(0,0);
  u.rayHeader.value.set(end,0,2,0);
  return atlas
}
