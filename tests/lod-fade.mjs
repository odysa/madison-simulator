import {runtimeImports,runtimeModule} from './runtime-imports.mjs';
// Draw both representations through a shared material. A bad mask lets
// sky through, and invalid gradients turn the red/green test card black.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('**/*',route=>{
    const p=new URL(route.request().url()).pathname;
    if(p==='/')return route.fulfill({contentType:'text/html',
      body:runtimeImports});
    if(!runtimeModule(p)&&!/^\/(src|node_modules\/three\/build)\/[\w.-]+\.(js|json)$/.test(p))return route.abort();
    return route.fulfill({path:fileURLToPath(new URL('..'+p,import.meta.url))})
  });
  await page.goto('http://localhost/');
  const states=await page.evaluate(async()=>{
    const T=await import('three'),{treeMaterial,TreeFades}=await import('/src/tree-fade.js');
    const r=new T.WebGLRenderer(),scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,20);
    r.setSize(96,96);r.setClearColor(0x0000ff);
    const gl=r.getContext(),bytes=new Uint8Array(96*96*4);
    const m=treeMaterial(new T.ShaderMaterial({
      vertexShader:'varying vec3 tone; void main(){tone=normal;gl_Position=vec4(position,1.);}',
      fragmentShader:`varying vec3 tone;
        void main(){
          vec2 gradient=fwidth(gl_FragCoord.xy);
          gl_FragColor=vec4(tone*min(1.,gradient.x*gradient.y),1.);
        }`
    }));
    function tile(x,y){
      const g=new T.PlaneGeometry(2,2);
      for(let i=0;i<4;i++)g.attributes.normal.setXYZ(i,x,y,0);
      const o=new T.Mesh(g,m);
      o.layers.enable(1);o.frustumCulled=false;scene.add(o);return o
    }
    const old=tile(1,0),next=tile(0,1),fade=new TreeFades();
    fade.start('t',old,next);
    const passes=[];
    for(let i=0;i<=14;i++){
      fade.update(i?.03:0);
      r.render(scene,cam);
      gl.readPixels(0,0,96,96,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      let red=0,green=0;
      for(let j=0;j<bytes.length;j+=4){red+=bytes[j]/255;green+=bytes[j+1]/255}
      passes.push([red,green,scene.children.length,old.layers.isEnabled(1),m.uniforms.treeCoverage.value,gl.getError()])
    }
    r.dispose();return passes
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(states[0],[9216,0,2,false,0,0]);
  assert(Math.abs(states[7][0]-4608)<50);
  assert.deepEqual(states.at(-1),[0,9216,1,true,0,0]);
  states.forEach(([red,green,,,coverage,error],i)=>{
    assert.equal(red+green,9216);
    assert.equal(coverage,0);assert.equal(error,0);
    if(i)assert(green>=states[i-1][1])
  });
  console.log('Incoming coverage over 15 frames',states.map(s=>s[1]))
}finally{await browser.close()}
