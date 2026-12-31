// Masked legacy casters still share this fragment helper. Both light
// atlases now consume only hardware depth. Skip the unused RG packing.
export const writeBlocker=`
vec4 blockerDepth(float leaf){return vec4(0.);}
`;
