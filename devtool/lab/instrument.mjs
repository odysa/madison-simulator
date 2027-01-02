// A renderer change must not silently disable a diagnostic.
export function patch(file,source){
  function edit(search,value,expected=1){
    const parts=source.split(search);
    if(parts.length!==expected+1)throw Error(file+' expected '+expected+' matches for '+search+', got '+(parts.length-1));
    source=parts.join(value);
  }
  return {
    edit,
    after:(search,value)=>edit(search,search+'\n'+value),
    before:(search,value)=>edit(search,value+'\n'+search),
    result:()=>source
  }
}
