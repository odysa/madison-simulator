// Keep the cost of new secondary rays independent of the user's monitor.
// Once a camera settles, more rays can resolve thin reflected branches
// without rescaling the primary surface or any of the interface.
export class RayBudget{
  constructor(){
    this.last=null;
    this.hold=0;this.debt=0;this.frames=0;
    this.level=2;this.cameraStill=false
  }
  update(camera,dt,enabled,automatic,software){
    if(!enabled){
      this.last=null;this.hold=0;this.cameraStill=false;
      this.level=2;this.debt=0;this.frames=0;
      return
    }
    const p=camera.position;
    if(!this.last)this.last={pos:p.clone(),look:camera.quaternion.clone(),fov:camera.fov};
    const {pos,look,fov}=this.last;
    const moving=p.distanceToSquared(pos)>.000003||Math.abs(camera.quaternion.dot(look))<.99999958||
      Math.abs(camera.fov-fov)>.003;
    this.hold=moving?0:this.hold+1;
    this.cameraStill=this.hold>=(software?4:11);
    pos.copy(p);look.copy(camera.quaternion);this.last.fov=camera.fov;
    if(!automatic||software){this.level=2;return}
    // Each frame counts once, however long. An isolated long frame, pipeline
    // compilation, a location jump or a suspended tab cannot reallocate
    // textures alone.
    if(dt<=.001)return;
    this.frames++;
    // Step down automatic ray quotas below ~43 FPS (23 ms) rather than waiting
    // until 25 FPS (39 ms) so large glass facades stay smooth in Auto mode.
    this.debt+=dt>.023?1:dt<.0185?-1:0;
    if(this.frames===52){
      if(this.debt>23)this.level=Math.max(0,this.level-1);
      else if(this.debt< -39)this.level=Math.min(2,this.level+1);
      this.frames=this.debt=0
    }
  }
  reflection(quality,compact,software,photo){
    if(compact)return photo?82000:29800;
    if(photo)return software?828000:1430000;
    const quota=software?[38000,62600,146000][quality]:[54000,158000,391000][quality];
    // Only expand settled reflection targets while at full budget headroom.
    return quota*[.40,.68,1][this.level]*(this.cameraStill&&this.level>1?1.92:1)
  }
  diffuse(quality,compact,software,photo){
    if(compact)return photo?21000:11520;
    if(photo)return software?89100:186000;
    const size=software?[15700,20736,32400][quality]:[16800,38000,78000][quality];
    return size*[.49,.741,1][this.level]
  }
}
