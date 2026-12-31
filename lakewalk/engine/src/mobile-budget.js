// Keep the display grid and temporal history fixed. Move only the primary
// shading grid when slow frames persist. A long recovery window prevents
// a warm phone from constantly re-allocating targets at a tier boundary.
const scales=[.8,.7,.62,.56];
export class MobileBudget {
  constructor(){
    this.tier=0;this.elapsed=this.frames=this.lock=0
  }
  sample(dt){
    if(dt<=0||dt>.18||!Number.isFinite(dt)){
      this.frames=this.elapsed=0
    }else if(this.lock>0)this.lock-=dt;
    else{
      this.elapsed+=dt;this.frames++;
      if(this.elapsed>=1.25&&this.frames>=12){
        const mean=this.elapsed/this.frames;
        if(mean>.021&&this.tier<scales.length-1){
          this.tier++;this.lock=1.4
        }else if(mean<.0177&&this.tier>0){
          if(this.elapsed<9)return scales[this.tier];
          this.tier--;this.lock=3
        }
        this.elapsed=this.frames=0
      }
    }
    return scales[this.tier]
  }
}
