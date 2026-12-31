// Build a maximum depth pyramid. The final cell in an odd row/column
// also consumes the remaining texel, including clear depth at silhouettes.
export function reduceDepth(first){
  return /* wgsl */`
@group(0) @binding(0) var src: ${first?'texture_depth_2d':'texture_2d<f32>'};
@group(0) @binding(1) var dst: texture_storage_2d<r32float, write>;

@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id: vec3u){
  let size = textureDimensions(dst);
  if(any(id.xy >= size)){return;}
  let end = select(2u*id.xy + 2u, textureDimensions(src,0), id.xy+1u == size);
  var depth = 0.;
  for(var y = 2u*id.y; y<end.y; y++){
    for(var x = 2u*id.x; x<end.x; x++){
      depth = max(depth, textureLoad(src, vec2u(x,y), 0)${first?'':'.r'});
    }
  }
  textureStore(dst,id.xy,vec4f(depth));
}`
}

const shared=/* wgsl */`
struct Params {
  vp: mat4x4f,
  lo: vec4f,
  hi: vec4f,
  // viewport width, height, LOD threshold (pixels), occlusion enabled
  screen: vec4f,
}
struct Instance {
  model: mat4x4f,
  color: vec4f,
}
@group(0) @binding(0) var<uniform> p: Params;
@group(0) @binding(1) var<storage,read> objects: array<Instance>;
`;

export const visibility=shared+/* wgsl */`
// drawIndexedIndirect layout. Instance counts are the compaction counters.
struct Draw {
  indices: u32, count: atomic<u32>, firstIndex: u32, base: i32, firstInstance: u32
}
@group(0) @binding(2) var<storage,read_write> draws: array<Draw>;
@group(0) @binding(3) var<storage,read_write> visible: array<u32>;
@group(0) @binding(4) var hiz: texture_2d<f32>;

fn occluded(lo: vec2f,hi: vec2f,nearest: f32)->bool{
  let extent = hi-lo;
  // Level zero covers 2x2 full-resolution pixels. Choose a cell size at
  // least as large as the span, then cover every overlapped cell.
  let level = min(u32(max(0.,ceil(log2(max(1.,max(extent.x,extent.y))))-1.)),
                  textureNumLevels(hiz)-1u);
  let last = textureDimensions(hiz,level)-1u;
  let span = 2u << level;
  let a = min(vec2u(lo)/span,last);
  let b = min(vec2u(hi)/span,last);
  for(var y=a.y; y<=b.y; y++){
    for(var x=a.x; x<=b.x; x++){
      if(textureLoad(hiz,vec2u(x,y),level).r >= nearest-.00002){return false;}
    }
  }
  return true;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u){
  let i = id.x;
  let n = arrayLength(&objects);
  if(i>=n){return;}
  let model = objects[i].model;
  var outside = 63u;
  var lo = p.screen.xy;
  var hi = vec2f(0.);
  var nearest = 1.;
  var crossesNear = false;
  // Reject only when all eight corners lie beyond the same clip plane.
  // Crossing the eye or near plane invalidates projected bounds. Keep it.
  for(var k=0u; k<8u; k++){
    let corner = select(p.lo.xyz,p.hi.xyz,(vec3u(k)&vec3u(1,2,4))!=vec3u(0));
    let c = p.vp*(model*vec4f(corner,1.));
    outside &= select(0u,1u,c.x < -c.w) | select(0u,2u,c.x > c.w) |
               select(0u,4u,c.y < -c.w) | select(0u,8u,c.y > c.w) |
               select(0u,16u,c.z < 0.) | select(0u,32u,c.z > c.w);
    if(c.z<=0. || c.w<=0.){crossesNear=true;continue;}
    let pixel = (.5+vec2f(.5,-.5)*c.xy/c.w)*p.screen.xy;
    nearest = min(nearest,c.z/c.w);
    lo = min(lo,pixel);
    hi = max(hi,pixel);
  }
  if(outside!=0u){return;}
  var lod = 0u;
  if(!crossesNear){
    if(p.screen.w>0. && occluded(max(lo-1.,vec2f(0.)),min(hi+1.,p.screen.xy),nearest)){return;}
    if(max(hi.x-lo.x,hi.y-lo.y)<p.screen.z){lod=1u;}
  }
  lod += 2u*u32(objects[i].color.w);
  let slot = atomicAdd(&draws[lod].count,1u);
  visible[lod*n+slot]=i;
}`;

export const paint=shared+/* wgsl */`
override vertexTint: bool = false;
struct Varyings {
  @builtin(position) clip: vec4f,
  @location(0) normal: vec3f,
  @location(1) color: vec3f,
  @location(2) uvTile: vec3f,
}
@vertex fn vertex(@location(0) point: vec3f, @location(1) normal: vec3f,
                  @location(2) uvTile: vec3f, @location(3) id: u32)->Varyings{
  let obj=objects[id];
  var result: Varyings;
  result.clip=p.vp*(obj.model*vec4f(point,1.));
  result.normal=(obj.model*vec4f(normal,0.)).xyz;
  result.color=obj.color.rgb*select(vec3f(1.),uvTile,vertexTint);
  result.uvTile=select(uvTile,vec3f(0.),vertexTint);
  return result;
}

// Match the lance-shaped holes in stamp.js, with a simpler daylight model.
@fragment fn fragment(v: Varyings, @builtin(front_facing) front: bool)->@location(0) vec4f{
  let q=v.uvTile.xy-.5;
  let footprint=max(length(dpdx(q)),length(dpdy(q)));
  if(v.uvTile.z>29.5){
    let r=length(q);
    if(r>.499){discard;}
    if(max(v.color.r,max(v.color.g,v.color.b))<.04){
      let grid=abs(fract(vec2f(q.x+q.y,q.x-q.y)*34.)-.5);
      if(r<.454 && max(grid.x,grid.y)+.373*smoothstep(.0032,.0088,footprint)<.357){discard;}
    }else{
      let seat=v.uvTile.z>30.5;
      let rays=select(22.,16.,seat);
      let angle=atan2(q.y,q.x+.000001)*.15915494*rays;
      let d=abs(fract(angle+.5)-.5)*6.28318531/rays*r;
      let t=clamp((r-select(.151,.164,seat))/select(.312,.263,seat),0.,1.);
      if(r<.006 || d<(.016+.009*t)*pow(4.*t*(1.-t),.708)){discard;}
    }
  }
  let n=normalize(select(-v.normal,v.normal,front));
  let direct=max(dot(n,normalize(vec3f(.45,.8,.33))),0.);
  return vec4f(v.color*(.38+.15*n.y+.8*direct),1.);
}`;
