// A longer lens can resolve a leaf on a branch well above the path.
// The CPU and the two overlapping representations share these cutoffs.
export function twigRadius(quality,lens,small=false){
  return (small?1.41+.744*quality:2+2.66*quality)+
    Math.min(11.6,Math.max(0,lens-1)*(small?2.11:3.32))*(quality<.5?.38:1)
}
export const twigDistance=`
float twigRadius(float q,float zoom,bool small){
  return (small?1.41+.744*q:2.+2.66*q)+
    min(11.6,max(0.,zoom-1.)*(small?2.11:3.32))*(q<.5?.38:1.);
}
`;
