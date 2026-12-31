// Neutral inspection lighting for the rigged library, prior to motion.
// This is an asset QA image, not a rendered gameplay frame.
import {chromium} from 'playwright';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=process.env.URL||'http://127.0.0.1:5174/',output=process.env.OUT||'../scratch';
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,700))});
 await page.route('**/visitor-check',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}));
 await page.goto(new URL('visitor-check',root).href);
 for(const compact of [false,true]){
   const result=await page.evaluate(async compact=>{
     const T=await import('/scripts/three.mjs');
     const {loadVisitors}=await import('/src/visitor-library.js');
     const models=await loadVisitors(compact);
     const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
     const scene=new T.Scene();
     const camera=new T.OrthographicCamera(-1,1,1,-1,.01,15);
     const shots=[];
     for(const close of [false,true]){
       const w=close?240:242,h=close?256:350;
       renderer.setSize(7*w,2*h);
       renderer.setClearColor(0x6f7983,1);
       renderer.setScissorTest(false);
       renderer.clear();
       renderer.setScissorTest(true);
       let i=0;
       for(const {id,geometry,joints,map,detail} of models.values()){
         const mat=new T.ShaderMaterial({
           uniforms:{sheet:{value:map},relief:{value:detail}},
           side:T.DoubleSide,
           vertexShader:`attribute float region;
             varying vec2 coord;
             varying vec3 N;
             void main(){
               N=normalMatrix*normal;
               vec2 uv0=clamp(uv,vec2(.0015),vec2(.9985));
               coord=region<.5?vec2(uv0.x,(1.+2.*uv0.y)/3.):vec2((region-1.+uv0.x)*.5,uv0.y/3.);
               gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
             }`,
           fragmentShader:`uniform sampler2D sheet,relief;
             varying vec2 coord;
             varying vec3 N;
             void main(){
               vec4 c=texture2D(sheet,coord);
               if(c.a<.352)discard;
               vec3 n=normalize(N);
               float key=dot(n,normalize(vec3(-.563,.531,.66)));
               float direct=.71+.414*max(0.,key)+.071*n.y;
               gl_FragColor=vec4(c.rgb*direct,1.);
             }`
         });
         const obj=new T.Mesh(geometry,mat);
         obj.rotation.y=close?-.236:0;
         scene.add(obj);
         const a=close?.162:.987,center=close?joints.Head[1]+.043:.94;
         camera.position.set(0,center,3);
         camera.top=a;camera.bottom=-a;
         camera.left=-a*w/h;camera.right=-camera.left;
         camera.updateProjectionMatrix();
         renderer.setScissor((i%7)*w,(1-Math.floor(i/7))*h,w,h);
         renderer.setViewport((i%7)*w,(1-Math.floor(i/7))*h,w,h);
         renderer.render(scene,camera);i++;
         obj.removeFromParent();mat.dispose()
       }
       shots.push(renderer.domElement.toDataURL('image/jpeg',.972))
     }
     const gl=renderer.getContext().getError();
     renderer.dispose();
     return {count:models.size,gl,shots}
   },compact);
   assert.equal(result.gl,0);assert.equal(result.count,13);
   assert.deepEqual(errors,[]);
   for(const [i,d] of result.shots.entries())writeFileSync(output+'/visitors-'+(compact?'compact':'full')+'-'+i+'.jpg',Buffer.from(d.split(',')[1],'base64'));
   console.log('Inspected',result.count,'figures, compact',compact)
 }
}finally{await browser.close()}
