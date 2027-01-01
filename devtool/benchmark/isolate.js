// Loaded before game modules. Reject even a temporary context on the wrong
// API. Retain the attempt in case a caller catches the rejection.
(()=>{
  const gl=new URLSearchParams(location.search).get('renderer')==='webgl2';
  const count=globalThis.routeContexts={webgl2:0,webgpu:0,violations:[]};
  function reject(api){
    count.violations.push(api);
    throw Error('Unexpected renderer API: '+api)
  }
  for(const C of [HTMLCanvasElement,globalThis.OffscreenCanvas]){
    if(!C)continue;
    const get=C.prototype.getContext;
    C.prototype.getContext=function(type,...args){
      if(/webgl|webgpu/i.test(type)){
        if(type!==(gl?'webgl2':'webgpu'))reject(type);
        const context=get.call(this,type,...args);
        if(context)count[type]++;
        return context
      }
      return get.call(this,type,...args)
    }
  }
  if(gl&&navigator.gpu)navigator.gpu.requestAdapter=()=>reject('requestAdapter');
})();
