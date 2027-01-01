// G already starts or stops route following, M opens the campus map, and V opens Friends.
// Use T ("Talk") as the proximity mic toggle (yielding to sailing's T-to-tack while aboard a sailboat).
export const MIC_CODE='KeyT';
export const MIC_LABEL='T';

// Panels that stay live over gameplay so opening Settings or Friends never
// pauses the world or interrupts proximity voice.
export function isLivePanel(name,{pause=false,racing=false}={}){
  return !pause&&!racing&&(name==='options'||name==='friends'||name==='pause')
}

export function toggleMicKey(event,voice){
  if(event.code!==MIC_CODE||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.isComposing||
    event.target?.tagName==='INPUT'||event.target?.tagName==='TEXTAREA'||
    event.target?.tagName==='SELECT'||event.target?.isContentEditable)return false;
  if(!voice?.active||(voice.room?.public&&voice.room.voiceSupported===false))return false;
  event.preventDefault();
  if(!event.repeat)voice.toggle?.();
  return true
}
