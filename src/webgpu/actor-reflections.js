// Surveyed walls are the common reflector in landmark glazing, vehicle
// windows and polished bodywork. See landmark-reflections.js facingWall().
import {wgslFn} from 'three/tsl';

export const reflectionHash=wgslFn(`
fn windowHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}`);
export const wallProbe=wgslFn(`
fn reflectedWall(source:vec3f,p:vec3f,ray:vec3f,horizontal:vec2f,detail:f32,
  sun:vec3f,late:f32,origin:vec2f,pitch:f32,walls:texture_2d<f32>)->vec3f{
  var outdoor=source;
  let extent=vec2i(textureDimensions(walls));
  let slope=ray.y/max(.1,length(ray.xz));
  for(var i=0;i<10;i++){
    if(i>=6&&detail<.42){break;}
    let along=6.4+f32(i)*6.9;
    let cell=vec2i(floor((p.xz+along*horizontal-origin)/pitch));
    if(any(cell<vec2i(0))||any(cell>=extent)){break;}
    let data=floor(textureLoad(walls,cell,0)*255.+.5);
    if(data.a<.5){continue;}
    let turn=data.r*.0245436926;
    let normal=vec2f(cos(turn),sin(turn));
    let forward=dot(normal,horizontal);
    if(abs(forward)<.179){continue;}
    let plane=(vec2f(cell)+.5)*pitch+origin+normal*(data.g-128.)*.05;
    let dist=dot(normal,plane-p.xz)/forward;
    if(abs(dist-along)>6.1||dist<3.2){continue;}
    let y=p.y+slope*dist;
    let bottom=floor(data.b*.5)*.5;
    let top=data.a*.5;
    if(y<bottom-.546||y>top+.151){continue;}
    let u=dot(p.xz+dist*horizontal,vec2f(normal.y,-normal.x));
    let uv=vec2f(u*.342,(y-bottom)*.259);
    let pane=1.-smoothstep(vec2f(.155,.249),vec2f(.204,.311),abs(fract(uv)-.5));
    let sunward=dot(normal*sign(-forward),sun.xz);
    var stone=mix(vec3f(.62,.515,.394),vec3f(.457,.226,.153),data.b%2.);
    stone*=.616+max(0.,sunward)*.39;
    if(late>.01){stone*=mix(vec3f(.916,.927,.962),vec3f(1.184,.982,.819),saturate(sunward));}
    stone*=.826+.096*cos(y*14.)+.058*cos(y*6.58);
    let dark=mix(vec3f(.099,.118,.125),vec3f(.188,.243,.309),windowHash(floor(uv)));
    var face=mix(stone,dark,pane.x*pane.y);
    if(abs(top-y-.27)<.16){face*=1.186;}
    outdoor=mix(outdoor,face,.86*smoothstep(.13,.39,abs(forward))*(1.-.0056*dist));
    break;
  }
  return outdoor;
}`,[reflectionHash]);

// Height fields are expressed in metres. Rebuild the same tangent frame as
// light.js using derivatives of the world (or first-person) position.
export const actorNormal=wgslFn(`
fn actorNormal(pos:vec3f,n:vec3f,h:f32,strength:f32)->vec3f{
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  let a=cross(dy,n);
  let b=cross(n,dx);
  let determinant=dot(a,dx);
  let displacement=(dpdx(h)*a+dpdy(h)*b)*strength*sign(determinant);
  return normalize(n-displacement/max(abs(determinant),.000001));
}`);
