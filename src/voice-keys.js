// G already starts or stops route following. Keep voice on the key left of 1.
export const TALK_CODE='Backquote';
export const TALK_LABEL='`';

export function holdToTalk(event,voice){
  if(event.code!==TALK_CODE||event.ctrlKey||event.metaKey||event.altKey||event.isComposing||
    event.target?.tagName==='INPUT'||event.target?.tagName==='TEXTAREA'||
    event.target?.tagName==='SELECT'||event.target?.isContentEditable)return false;
  if(event.shiftKey){
    if(!voice?.active||voice.deafened||(voice.mode!=='ptt'&&voice.mode!=='open'))return false;
    event.preventDefault();
    if(!event.repeat)voice.toggleTalkMode?.();
    return true
  }
  if(!voice?.pttReady)return false;
  event.preventDefault();
  if(!event.repeat)voice.setPtt(true);
  return true
}
