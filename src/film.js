// Recording keeps a fixed pixel budget throughout a take. Never stretch
// other aspect ratios to 16:9, chase a slow frame or scale with monitor DPR.
export const filmFPS=30;
export const filmMs=1000/filmFPS;

export function filmHeight(value){
  return value==='1080'?1080:value==='1440'?1440:2160
}

export function filmScale(w,h,height){
  return Math.min(height*16/9/Math.max(w,h),height/Math.min(w,h))
}

// Compare refresh timestamps to an absolute schedule. Counting refreshes
// drifts at 59.94 Hz and undershoots 30 fps on 75/144 Hz monitors.
export class FilmClock{
  reset(){this.next=undefined}
  ready(now){
    if(this.next===undefined||now-this.next>=filmMs){
      this.next=now+filmMs;
      return true
    }
    if(now+.5<this.next)return false;
    this.next+=filmMs;
    return true
  }
}
