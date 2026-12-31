// Check the actual renderbuffer formats. A GPU can filter a floating
// texture without being able to render the required number of samples to it.
export function highlightSupport(renderer,compact){
  const fallback={single:false,multi:false,two:false};
  if(compact||typeof renderer?.getContext!=='function')return fallback;
  const gl=renderer.getContext();
  if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))
    return fallback;
  const available=gl.getInternalformatParameter?.(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
  const multi=available?.includes(4)||false;
  // Three uses D24 for our UnsignedInt depth texture. Both attachments
  // must support 2x or the driver can round them to different counts.
  const two=multi&&available.includes(2)&&
    !!gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES)?.includes(2);
  return {single:true,multi,two}
}
export function keepHighlights(support,width,height,samples,quality){
  if(quality<1)return false;
  // 2x MSAA halves renderbuffer storage versus 4x, keeping Retina High
  // (up to 5.0M px) inside the same HDR VRAM budget as 4x at 4.45M px.
  if(width*height>(samples===2?5.2e6:4.45e6))return false;
  return samples===0?support.single:samples===2?support.two:support.multi
}

// Preserve a display-referred midtone curve. Curved highlight rolloff
// takes place after glow, lens scatter, metering and colour temperature.
// For very bright areas gently converge chroma toward the light source.
export const highlightCurve=`
vec3 shoulder(vec3 s) {
  // Even 8-bit fallback targets have some highlight latitude from the
  // additive light transport in the final pass.
  s=max(vec3(.0),s);
  float peak=max(s.r,max(s.g,s.b));
  if(peak<.844)return s;
  float range=.156;
  vec3 end=min(vec3(.844),s)+range*(1.-exp(-max(s-.844,vec3(0.))/range));
  float luminant=.844+range*(1.-exp(-max(.0,peak-.844)/range));
  vec3 hueSafe=s*(luminant/max(.001,peak));
  float fade=smoothstep(.887,1.51,peak);
  return mix(hueSafe,end,.63+.257*fade);
}
`;

