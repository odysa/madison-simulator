// Nine real spherical harmonics per side, fitted to the two 64 × 32
// prefiltered linear views of the Terrace. The polynomial is common to
// both backends and doesn't need a new texture unit on mobile.
const harmonics=`mix(vec3(0.1489164,0.1548302,0.2003609),vec3(0.1552823,0.1581561,0.2057750),t)*(1.)+
    mix(vec3(-0.0000429,-0.0069643,-0.0021389),vec3(0.0061474,-0.0012815,-0.0008021),t)*(x)+
    mix(vec3(-0.0109705,0.0229884,0.1224990),vec3(-0.0434261,-0.0059415,0.1204362),t)*(y)+
    mix(vec3(-0.0541983,-0.0802506,-0.1117770),vec3(-0.0379932,-0.0629709,-0.0963264),t)*(z)+
    mix(vec3(0.0166848,0.0042633,0.0211079),vec3(0.0093551,0.0089310,0.0176779),t)*(x*y)+
    mix(vec3(0.0326385,0.0046739,-0.0139733),vec3(0.0093764,-0.0168638,-0.0542316),t)*(y*z)+
    mix(vec3(0.0213235,0.0320952,0.0346190),vec3(-0.0093103,-0.0176123,-0.0397239),t)*(x*z)+
    mix(vec3(-0.0203920,-0.0255352,-0.0241087),vec3(-0.0044588,-0.0087356,0.0028157),t)*(3.*y*y-1.)+
    mix(vec3(-0.0206906,-0.0377265,-0.0528304),vec3(-0.0014545,-0.0188401,-0.0372528),t)*(x*x-z*z)`;

export const terraceGL=`
vec3 terraceField(vec3 dir,float t){
  float x=dir.x,y=dir.y,z=dir.z;
  return max(vec3(0.),${harmonics});
}
`;

export const terraceWGSL=`
fn terraceField(dir:vec3f,t:f32)->vec3f{
  let x=dir.x;let y=dir.y;let z=dir.z;
  return max(vec3f(0.),${harmonics.replaceAll('vec3(', 'vec3f(')});
}
`;
