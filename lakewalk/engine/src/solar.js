// Equinox solar path in Madison. Local solar time, not a civil clock.
// +X east and +Z south. Opposite the sun we place a full moon.
const latitude=43.076*Math.PI/180;
const cosine=Math.cos(latitude),sine=Math.sin(latitude);
export function solarDirection(hour,out){
  const a=(hour-12)*Math.PI/12,c=Math.cos(a);
  return out.set(-Math.sin(a),cosine*c,sine*c)
}
export function solarHour(mode,seconds,hour=12,offset=0,afternoon=false){
  const h=mode==='night'?22:mode==='cycle'?16+seconds/50+offset:
    mode==='manual'?hour:afternoon?16:9;
  return (h%24+24)%24
}
