// Pause the world between the shutter opening and closing. A player can
// still walk, aim or adjust the lens. Let temporal AA converge after the
// last adjustment, then keep the composed image on screen without drawing.
export class PhotoSession{
  reset(){this.pose=null}
  next(now,view,eye,force,software){
    const {x,z,yaw,pitch}=view,old=this.pose;
    const w=innerWidth,h=innerHeight,dpr=devicePixelRatio;
    if(force||!old||old.x!==x||old.z!==z||old.yaw!==yaw||old.pitch!==pitch||
      old.w!==w||old.h!==h||old.dpr!==dpr||Math.abs(old.eye-eye)>.00012){
      this.pose={x,z,yaw,pitch,w,h,dpr,eye};
      this.moved=now;
      this.samples=software?1:8;
      this.finish=true;
      return {photo:true,moveLens:true}
    }
    // Complete deferred regions just once, after the drag has stopped.
    if(this.samples>0&&now-this.moved>=90){
      this.samples--;
      const settle=this.finish;this.finish=false;
      return {photo:true,settle}
    }
    return null
  }
}
