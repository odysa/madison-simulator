import * as T from 'three';
import {ROOM_SIZE} from './room-wire.js';

// On a direct room link the outdoor shadow maps have never been drawn.
// Omit their samplers at compilation, including on the first frame.
export function indoorVisitor(actor){
  if(actor.visitor)actor.visitor.shader.defines.INDOOR_VISITOR=1;
  if(actor.props)actor.props.visible=false
}

// Soft contact under each foot and the torso. The ceiling and wall lamps
// replace the long outdoor sun shadow while visiting another player.
export class IndoorShadows{
  constructor(scene,capacity=ROOM_SIZE){
    const material=new T.ShaderMaterial({
      vertexShader:`
        varying vec2 foot;
        void main(){
          foot=position.xy*2.;
          gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 foot;
        void main(){
          float d=dot(foot,foot);
          gl_FragColor=vec4(.062,.024,.014,.47*(1.-smoothstep(0.,1.,d)));
        }`,
      transparent:true,depthWrite:false,side:T.DoubleSide});
    material.forceSinglePass=true;
    this.mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,capacity*3);
    this.mesh.frustumCulled=false;
    this.mesh.name='Soft interior contacts';
    this.count=0;scene.add(this.mesh);
    this.matrix=new T.Matrix4();
    this.v=new T.Vector3()
  }
  place(_,entry,actor){
    actor.mesh.updateMatrix();
    for(const [bone,x,z] of [[null,1.28,1.12],['lshoe',.317,.494],['rshoe',.317,.494]]){
      this.v.set(0,0,bone?.068:0);
      if(bone)this.v.applyMatrix4(actor.matrices[bone]);
      this.v.applyMatrix4(actor.mesh.matrix);
      this.v.y=entry.y+.012;
      this.matrix.makeRotationX(-Math.PI*.5);
      this.matrix.premultiply(actor.mesh.matrix).setPosition(this.v);
      this.matrix.scale(this.v.set(x,z,1));
      this.mesh.setMatrixAt(this.count++,this.matrix)
    }
  }
  flush(){
    this.mesh.visible=this.count>0;
    this.mesh.count=this.count;
    this.mesh.instanceMatrix.needsUpdate=true
  }
  dispose(){
    this.mesh.removeFromParent();
    this.mesh.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose()
  }
}
