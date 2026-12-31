import {shade} from './mesh.js';
import {hipRoof} from './landmark-kit.js';
import {SEAM_ROOF} from './building-masonry.js';

// A continuous metal seam or half-round tile covers each meeting of planes.
// Keep the same ridge footprint as the hipped roof at the cheaper LODs.
export function cappedHip(m,x,y,z,w,d,height,color,material,hip=.7){
  hipRoof(m,x,y,z,w,d,height,color,material,hip);
  if(m.buildingLod)return;
  const h=Math.min(w,d)*.493*hip;
  const a=w/2,b=d/2;
  const peak=s=>w>d?[x+s*(a-h),y+height,z]:[x,y+height,z+s*(b-h)];
  const metal=material===SEAM_ROOF;
  const radius=metal?.071:.102;
  const cap=shade(color,metal?.542:.589);
  for(const i of [-1,1])for(const j of [-1,1]){
    m.tube([x+i*a,y+.013,z+j*b],peak(w>d?i:j),radius,radius,cap,5,metal?-2:-8)
  }
  m.tube(peak(-1),peak(1),radius*1.31,radius*1.31,cap,6,metal?-2:-8)
}
