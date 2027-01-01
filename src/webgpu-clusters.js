// WebGPU light classification. The forward material pass reads the bit sets.
// Frame: 96 bytes (column-major camera.matrixWorld, projection[0,5,8,9],
// then uint32 width, height, active emitters, padding). Emitters use the same
// three vec4s as ClusterLight.values, ordered independently of the CPU bins.
// Each cluster has 6 x 32 bits, so dense streets need no per-cell truncation.
const X=16,Y=12,Z=12,words=6;
export const maxEmitters=words*32;
export const clusterWGSL=`
struct Frame {eye:mat4x4f, lens:vec4f, size:vec4u}
struct Light {origin:vec4f, sash:vec4f, kind:vec4f}
@group(0) @binding(0) var<uniform> frame:Frame;
@group(0) @binding(1) var<storage,read> lights:array<Light>;
@group(0) @binding(2) var<storage,read_write> bins:array<u32>;
const grid=vec2u(${X},${Y});
const words=${words}u;
fn rotation()->mat3x3f{
  return mat3x3f(frame.eye[0].xyz,frame.eye[1].xyz,frame.eye[2].xyz);
}
// One invocation owns one mask word. Intersect light spheres with each
// cluster's six planes, including off-centre projection and near crossings.
@compute @workgroup_size(64)
fn classify(@builtin(global_invocation_id) id:vec3u){
  let word=id.x%words;
  let cell=id.x/words;
  let slice=cell/(grid.x*grid.y);
  if(slice>=${Z}u){return;}
  let base=word*32u;
  let end=min(min(frame.size.z,arrayLength(&lights)),base+32u);
  var bits=0u;
  if(base<end){
    let tile=vec2f(vec2u(cell%grid.x,(cell/grid.x)%grid.y));
    let span=vec2f(2.)/vec2f(grid);
    let lo=(tile*span-vec2f(1.)+frame.lens.zw)/frame.lens.xy;
    let hi=lo+span/frame.lens.xy;
    let a=sqrt(vec2f(1.)+lo*lo);
    let b=sqrt(vec2f(1.)+hi*hi);
    let nearZ=select(3.*exp2(.5*f32(slice)),0.,slice==0u);
    let farZ=min(122.,3.*exp2(.5*f32(slice+1u)));
    for(var i=base;i<end;i++){
      let light=lights[i];
      let p=(light.origin.xyz-frame.eye[3].xyz)*rotation();
      let r=select(6.,12.,light.kind.y>.5);
      let z=-p.z;
      if(z+r<nearZ||z-r>farZ){continue;}
      if(any(p.xy<lo*z-r*a)||any(p.xy>hi*z+r*b)){continue;}
      bits|=1u<<(i-base);
    }
  }
  bins[id.x]=bits;
}
`;

export const emitterWGSL=`fn irradiance(l:Light,p:vec3f,n:vec3f)->f32{
  let d=p-l.origin.xyz;
  let r2=dot(d,d);
  if(l.kind.y>.5){
    if(r2>=144.){return 0.;}
    let dir=-d*inverseSqrt(max(.001,r2));
    let cone=select(1.,smoothstep(.37,.60,dir.y),l.kind.y>1.5);
    let fall=1.-r2/144.;
    // The street pool pass already covers level ground.
    return l.origin.w*cone*max(0.,dot(n,dir))*fall*fall*
      (1.-smoothstep(.18,.8,n.y))*min(1.,32./(r2+6.));
  }
  let s=l.sash;
  let z=dot(s.xy,d.xz);
  if(r2>=36.||z<=.04){return 0.;}
  let t=1.6/(1.6+z);
  let q=vec2f(dot(vec2f(s.y,-s.x),d.xz)*t,mix(l.kind.x,p.y,t)-l.origin.y+.5*s.w);
  let pen=vec2f(.043)+(1.-t)*vec2f(min(.94,.31*s.z),.19);
  let visible=smoothstep(-pen,pen,.5*s.zw-abs(q));
  let dir=vec3f(-d.x-1.6*s.x,l.kind.x-p.y,-d.z-1.6*s.y);
  let fall=1.-r2/36.;
  return l.origin.w*max(0.,dot(n,normalize(dir)))*visible.x*visible.y*fall*fall*min(1.,17./dot(dir,dir));
}
`;
