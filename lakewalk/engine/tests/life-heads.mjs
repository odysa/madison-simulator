// Render multiple close camera angles into a single lightweight atlas
// without streaming a campus scene. The materials are the live game shaders.
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
const directory=resolve('../scratch');
mkdirSync(directory,{recursive:true});
const [suffix='check',styles='3,10,4,9,12,17',angles='0,52,95',quality='2',scale='1',side='1']=process.argv.slice(2);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:480,height:320}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{
 if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text());
 if(!/stall|vite/.test(m.text()))console.log(m.text().slice(0,1800))
});
try{
  await page.route('**/@vite/client',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.route(/\/survey\.html(\?.*)?$/,r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html><canvas></canvas>'}));
  await page.goto((process.env.GAME_URL||'http://127.0.0.1:5174')+'/survey.html');
  const result=await page.evaluate(async({styles,angles,quality,scale,side})=>{
    const runtime=await (await fetch('/src/people.js')).text();
    const path=runtime.match(/from\s+["']([^"']*three\.js[^"']*)["']/)?.[1];
    const [{People},{Light,loadPalette},T,{jacketLength}]=await Promise.all([
      import('/src/people.js'),import('/src/light.js'),
      import(/* @vite-ignore */path||'/node_modules/.vite/deps/three.js'),import('/src/life-tailor.js')
    ]);
    const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true});
    const palette=await loadPalette();
    const light=new Light(renderer,palette,quality);
    const w={floor(){return 0},walls:[]},scene=new T.Scene();
    const people=new People(scene,w,light);
    light.updateShadow(scene,new T.Vector3(0,0,0),true);
    light.u.shadeOn.value=0;
    light.sun.set(.654*side,.602,.458*side).normalize();
    const W=scale===1?252:323,H=scale===1?300:369,count=styles.length;
    renderer.setSize(W*count,H*angles.length);renderer.setClearColor(0x79818a);
    renderer.autoClear=false;renderer.clear();
    const cam=new T.PerspectiveCamera(28,W/H,.03,10);
    cam.position.set(0,.108,.814*scale);cam.lookAt(0,.095,0);
    for(const [i,n] of styles.entries()){
      const style=n%24,ride=n>=24;
      const actor=people.outfit({style,ride,scale:1,coffee:false,seated:style===3||style===10},quality);
      const {mesh,matrices:m}=actor;
      for(const bone of Object.values(m))bone.makeTranslation(0,-2,0);
      m.head.identity();m.body.makeTranslation(0,-.621*jacketLength(style),-.006);
      for(const [j,s] of ['l','r'].entries())m[s+'arm'].makeRotationX(Math.PI).setPosition((j?1:-1)*.197,-.112,.01);
      actor.u.expression.value.set(0,.51);
      const g=mesh.geometry,head=g.attributes.joint.array;
      let faces=0;
      for(let j=0;j<g.index.count;j+=3)if(head[g.index.array[j]]===2)faces++;
      console.log('style',n,'head',faces,'total',g.index.count/3);
      for(const [j,a] of angles.entries()){
        renderer.setViewport(i*W,(angles.length-j-1)*H,W,H);
        mesh.rotation.y=a*Math.PI/180;
        renderer.render(scene,cam)
      }
      mesh.visible=false
    }
    console.log(JSON.stringify(renderer.info.render));
    return renderer.domElement.toDataURL('image/jpeg',.968).split(',')[1]
  },{styles:styles.split(',').map(Number),angles:angles.split(',').map(Number),quality:Number(quality),scale:Number(scale),side:Number(side)});
  if(errors.length)throw Error(errors.join('\n'));
  writeFileSync(resolve(directory,'life-heads-'+suffix+'.jpg'),Buffer.from(result,'base64'))
}finally{await browser.close()}
