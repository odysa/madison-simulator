// Imported inside the development browser by snack-switch.mjs. Hold a
// completed world frame fixed so a moving shadow, wave or visitor cannot
// get mistaken for a ghost hand when comparing two overlay states.
import * as T from 'three';
import {Snack} from '../src/snack.js';

export class SnackFrames{
  constructor(game){
    this.game=game;
    this.view=new Snack(game);
    const {canvas,renderer}=game;
    this.gl=renderer.getContext();
    this.width=canvas.width;this.height=canvas.height;
    // The opaque default WebGL framebuffer exposes RGB on some browsers.
    // Use the same RGBA readback as the pixel comparisons instead of
    // relying on a copy between incompatible RGB and RGBA attachments.
    this.clean=this.pixels();
    this.background=new T.DataTexture(new Uint8Array(this.clean.buffer),this.width,this.height);
    this.background.needsUpdate=true;
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{original:{value:this.background}},
      vertexShader:'void main(){gl_Position=vec4(position,1.);}',
      fragmentShader:'uniform sampler2D original;void main(){gl_FragColor=texelFetch(original,ivec2(gl_FragCoord.xy),0);}',
      depthTest:false,depthWrite:false
    }));
    this.quad.frustumCulled=false;
    this.camera=new T.Camera()
  }
  reset(){this.game.renderer.render(this.quad,this.camera)}
  draw(dt=0,options={}){
    this.reset();
    const {renderer,camera}=this.game;
    return this.view.render(renderer,camera,dt,options)
  }
  pixels(){
    const {width,height,gl}=this;
    const rgba=new Uint8Array(width*height*4);
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return new Uint32Array(rgba.buffer)
  }
  delta(a,b=this.clean){
    let count=0;
    for(let i=0;i<a.length;i++)if(a[i]!==b[i])count++;
    return count
  }
  dispose(){
    this.view.dispose();this.background.dispose();
    this.quad.geometry.dispose();this.quad.material.dispose()
  }
}
