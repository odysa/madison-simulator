import {Frustum,Matrix4,PerspectiveCamera,Plane,Sphere,Vector3,Vector4} from 'three';
import {water} from './pond-site.js';
import {reflect} from './native-water.js';

// The garden pool sits above Lake Mendota. Reusing the lake's camera would
// put the reflections of the red bridge and the stones below their bases.
export function gardenMirror(device){
  const mirror=new PerspectiveCamera(),forward=new Vector3(),target=new Vector3();
  const clip=new Plane(),plane=new Vector4(),corner=new Vector4();
  const vp=new Matrix4(),frustum=new Frustum(),bounds=new Sphere(new Vector3(-1108,water,29),13);
  let color,depth,view,z;
  return {
    view:null,
    update(r,g,scene,cam){
      this.view=null;
      if(cam.position.y<=water||cam.position.distanceToSquared(bounds.center)>65*65)return;
      vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
      if(!frustum.setFromProjectionMatrix(vp).intersectsSphere(bounds))return;
      mirror.copy(cam);
      mirror.position.y=2*water-cam.position.y;
      cam.getWorldDirection(forward);forward.y*=-1;
      mirror.up.set(0,1,0).applyQuaternion(cam.quaternion);mirror.up.y*=-1;
      mirror.lookAt(target.copy(mirror.position).add(forward));
      mirror.updateMatrixWorld(true);
      // Oblique near plane. Ripples should never sample submerged geometry.
      clip.normal.set(0,1,0);clip.constant=-water-.01;
      clip.applyMatrix4(mirror.matrixWorldInverse);
      const n=clip.normal,m=mirror.projectionMatrix.elements;
      plane.set(n.x,n.y,n.z,clip.constant);
      corner.set((Math.sign(n.x)+m[8])/m[0],(Math.sign(n.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
      const dot=plane.dot(corner);
      if(dot<.001)return;
      plane.multiplyScalar(2/dot);
      m[2]=plane.x;m[6]=plane.y;m[10]=plane.z+1;m[14]=plane.w;
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
      const width=g.q>1?640:384;
      if(color?.width!==width){
        this.destroy();
        const size=[width,width*9/16],usage=GPUTextureUsage.RENDER_ATTACHMENT;
        color=device.createTexture({label:'Garden pond',size,format:'rgba16float',usage:usage|GPUTextureUsage.TEXTURE_BINDING});
        depth=device.createTexture({size,format:'depth24plus',usage});
        view=color.createView();z=depth.createView()
      }
      // Disable sampling the attachment until the mirror pass has ended.
      reflect(r,scene,mirror,g,view,z,'pond');
      this.view=view
    },
    destroy(){color?.destroy();depth?.destroy();color=depth=this.view=null}
  }
}

export const pondWGSL=`
@group(1) @binding(12) var pondMirror:texture_2d<f32>;
fn pondColor(p:vec3f,view:vec3f,screen:vec2f,bottom:vec3f)->vec3f{
  let xz=p.xz+vec2f(1112.,28.);
  let t=frame.eyeTime.w;
  var wave=paletteAt(31,xz*vec2f(.517,1.24)+t*vec2f(.012,.037)).rg-.5;
  wave+=paletteAt(31,xz.yx*vec2f(1.4,.448)-t*vec2f(.025,.008)).gb-.5;
  let n=normalize(vec3f(wave.x*.073,1.,wave.y*.119));
  let ray=reflect(-view,n);
  let sky=campusSky(ray)*mix(vec3f(1.),vec3f(.063,.113,.246),frame.climate.w);
  var outside=sky;
  // Only Allen Centennial Garden owns the planar target. At the Botany
  // Garden binding 12 holds a sky dome, not a screen-space reflection.
  // Use the same local wall and tree grids as the WebGL pond material.
  if(abs(p.y-${water})>.01){
    let range=distance(frame.eyeTime.xyz,p);
    let detail=select(1.-smoothstep(42.,91.,range),.52*(1.-smoothstep(12.,36.,range)),frame.lawnInfo.w<.5);
    outside=facadeReflection(p,n,view,detail);
  }else if(textureDimensions(pondMirror).x>1u&&frame.counts.w==0.){
    // Reflecting the camera up vector reverses handedness on X.
    let uv=vec2f(1.-screen.x,screen.y)+wave*vec2f(.019,.057);
    let pixel=textureSampleLevel(pondMirror,clamped,uv,0.);
    let border=min(uv,1.-uv);
    let fade=smoothstep(0.,.025,min(border.x,border.y));
    outside=mix(sky,sqrt(max(pixel.rgb,vec3f(0.))),fade*pixel.a);
  }
  let grazing=pow(1.-saturate(dot(view,n)),3.);
  let result=mix(sqrt(max(bottom,vec3f(0.))),outside*vec3f(.78,.854,.754),.141+.754*grazing);
  return result*result;
}`;
