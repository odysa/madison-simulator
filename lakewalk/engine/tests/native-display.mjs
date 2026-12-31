import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  for(const [width,height,dpr,phone] of [[393,852,3,true],[852,393,3,true],[1280,720,1,false],[1536,864,1.25,false],[1920,1080,2,false]]){
    const p=await b.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:phone,isMobile:phone});
    await p.route('**/src/main.js*',r=>r.fulfill({contentType:'text/javascript',body:"import './style.css';import './hud.css';"}));
    await p.routeWebSocket(()=>true,()=>{});
    await p.goto(process.env.URL||'http://127.0.0.1:5174/');
    const actual=await p.evaluate(async()=>{
      const {Runtime}=await import('/src/runtime.js');
      const canvas=document.querySelector('#game');
      const g=new Runtime(canvas,{}, {quality:'2'}, {},()=>{});
      g.size(.033,false,false,false);
      const gl=canvas.getContext('webgl2');
      return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getError()];
    });
    await p.close();
    console.log(width,height,dpr,actual);
    assert.deepEqual(actual,[Math.round(width*dpr),Math.round(height*dpr),0])
  }
}finally{await b.close()}
