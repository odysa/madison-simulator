// URL=http://127.0.0.1:5197/ OUT=../foliage-qa node tests/tree-far-live.mjs
// Pass optional name,late,quality triplets or use the camera defaults.
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {launch} from './screen.mjs';

const phone=process.env.MOBILE==='1';
const tag=process.env.TAG||'test',folder=process.env.OUT||'../scratch';
const prefix=folder+'/tree-far-'+tag+'-';
const save=(name,jpeg)=>writeFileSync(prefix+name+'.jpg',Buffer.from(jpeg.split(',')[1],'base64'));
const poses={
  lakeshore:{id:'lakeshore'}, slope:{id:'lakeshore',yaw:247,pitch:7,zoom:1.48},
  crest:{id:'lakeshore',yaw:189,pitch:11,zoom:1.56},
  shoreline:{id:'mendota',yaw:91,pitch:1.2,zoom:1.65},
  observatory:{id:'observatory',yaw:339,pitch:-2},
  mendota:{id:'mendota',yaw:263,pitch:2},
  bank:{id:'boathouse',yaw:106,pitch:6,zoom:1.57},
  gardens:{id:'garden',yaw:40,pitch:5},
  picnic:{id:'picnic',yaw:152,pitch:2,zoom:2.7},
  dorms:{id:'mendota',yaw:278,pitch:3,zoom:2.43}
};
const frames=process.argv.slice(2);
const {browser,page,errors}=await launch(...(phone?[384,708,true]:[1088,612]));
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  // Optional before-and-after benchmark. Keep all other materials,
  // near geometry, camera, postprocessing and time identical.
  const before=process.env.BEFORE;
  if(before){
    const raw=readFileSync(before+'.js','utf8');
    const meta=readFileSync('src/treeline.json','utf8');
    const source=raw.replace("'three'","'/scripts/three.mjs'")
      .replace(/import profiles.*;/,'const profiles='+meta+';')
      .replace(/await getImage\([^)]+\)/,'window.benchmarkImage');
    await page.route('**/src/tree-far-baseline.js',route=>
      route.fulfill({contentType:'application/javascript',body:source}));
  }
  const prepare=async late=>{
    const old=before?'data:image/webp;base64,'+
      readFileSync(before+(late?'-late':'')+(phone?'-compact':'')+'.webp').toString('base64'):null;
    const info=await page.evaluate(async ({old,late})=>{
      const g=tour.game;
      await g.setAfternoon(late);
      const light=g.light;
      window.baseline?.material.uniforms.crowns.value.dispose();
      window.baseline?.material.dispose();
      if(old){
        const oldTree=await import('/src/tree-far-baseline.js');
        window.benchmarkImage=new Image();benchmarkImage.src=old;await benchmarkImage.decode();
        window.baseline={material:await oldTree.loadCrowns(light),add:oldTree.treetop}
      }
      const image=light.crowns.uniforms.crowns.value.image;
      return [g.compact,light.afternoon,image.width,image.height]
    },{old,late});
    assert.deepEqual(info,[phone,late,...(phone?[1280,832]:[2560,1664])])
  };
  const compare=async late=>{
    const sheets=await page.evaluate(async ()=>{
      const T=await import('/scripts/three.mjs');
      const {stand,identity}=await import('/src/foliage.js');
      const {Batch,release}=await import('/src/mesh.js');
      const {renderer:r,light:l}=tour.game,gl=r.getContext();
      const scene=new T.Scene(),prior=r.getRenderTarget();
      // The gallery can run before the player takes a first step. Allocate
      // both actual depth targets so the comparison samplers are complete.
      l.updateShadow(scene,new T.Vector3(0,4,0),true);
      // Isolate the art from unrelated building shadows and illumination
      // at the temporary model row. Restore both before gameplay shots.
      const shade=l.u.shadeOn.value,probe=l.u.probeRect.value.z;
      l.u.shadeOn.value=0;l.u.probeRect.value.z=0;
      const width=1134,height=306,aspect=width/height;
      const target=new T.WebGLRenderTarget(width,height,{samples:4});
      const bg=new T.Color();
      r.getClearColor(bg);
      const ba=r.getClearAlpha();
      r.setClearColor(0,0);
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d');
      const camera=new T.PerspectiveCamera(12.8,aspect,.05,700);
      const pixels=new Uint8Array(width*height*4);
      const result=[];
      // Six open-grown trees, without sky or ground masking their edges.
      const samples=[7941,2004,2802,8592,4269,13046];
      for(const mode of [...(window.baseline?['before']:[]),'current','live']){
        for(const n of mode==='current'?[0,1,2,3,4,5,6,7,8]:[0,4,8]){
          const theta=(n-4)*Math.PI/32-.3927;
          const x=Math.sin(theta),z=Math.cos(theta);
          const trees=samples.map((id,i)=>{
            const lateral=(i-2.5)*16.88,t=[z*lateral-800,-x*lateral-80,14.1,i===3?1:0];
            t.id=id;return t
          });
          let node;
          if(mode==='before'){
            const batch=new Batch();
            for(const t of trees)baseline.add(batch,t,0,identity(t));
            node=batch.mesh(baseline.material,false);
            node.frustumCulled=false
          }else node=stand(trees,{altitude:()=>0},l,mode==='current'?2:1);
          scene.add(node);
          camera.position.set(x*125-800,7.45,z*125-80);camera.lookAt(-800,7.45,-80);
          r.setRenderTarget(target);
          r.render(scene,camera);
          r.readRenderTargetPixels(target,0,0,width,height,pixels);
          const image=ctx.createImageData(width,height),out=image.data;
          let area=0,norm=0,dark=0,saturation=0,mean=0,edges=0;
          const groups=[0,0,0,0,0,0];
          for(let y=0;y<height;y++)for(let u=0;u<width;u++){
            const k=(y*width+u)*4,j=((height-1-y)*width+u)*4;
            const alpha=pixels[k+3]/255,fill=1-alpha;
            out[j]=pixels[k]+170*fill;
            out[j+1]=pixels[k+1]+193*fill;
            out[j+2]=pixels[k+2]+211*fill;
            out[j+3]=255;
            if(alpha>.39){
              area++;groups[Math.floor(u/(width/6))]++;
              const a=pixels[k],b=pixels[k+1],c=pixels[k+2];
              saturation+=(Math.max(a,b,c)-Math.min(a,b,c))/alpha;
              mean+=(.25*a+.67*b+.08*c)/alpha;
              dark+=a+b+c<70*alpha;
              edges+=pixels[k+7]<99;edges+=pixels[k+4*width+3]<99
            }
            if(pixels[k+3]===255)norm++
          }
          ctx.putImageData(image,0,0);
          result.push({mode,n,area,norm,dark,groups,edges,gl:gl.getError(),
            color:+(saturation/area).toFixed(1),mean:+(mean/area).toFixed(1),
            jpeg:n%4===0?canvas.toDataURL('image/jpeg',.985):null});
          release(node)
        }
      }
      r.setRenderTarget(prior);r.setClearColor(bg,ba);target.dispose();l.u.shadeOn.value=shade;l.u.probeRect.value.z=probe;
      return result
    });
    let last;
    for(const {mode,n,area,norm,groups,dark,color,edges,mean,jpeg,gl} of sheets){
      assert.equal(gl,0);
      if(jpeg)save('specimens-'+mode+'-'+(+late)+'-'+n,jpeg);
      if(n%4===0)console.log('Specimens',mode,n,{area,edges,color,mean,dark});
      assert(groups.every(v=>v>840)&&area>11900&&area<176000);
      assert(mean>23&&mean<213&&norm>5500);
      if(mode==='current'){
        if(last)assert(Math.abs(1-area/last)<.22,'Abrupt change in crown area');
        last=area
      }
    }
  };
  let late;
  for(const item of frames.length?frames:['slope,0,0','lakeshore,0,1','bank,1,1']){
    const [name,flag='0',q=phone?'0':'1']=item.split(',');
    if(late!==!!Number(flag)){
      late=!!Number(flag);await prepare(late);
      if(!process.env.SKIP_SPECIMENS)await compare(late)
    }
    if(name==='specimens')continue;
    const pose=poses[name];assert(pose);
    const scene=await page.evaluate(async ({pose,q})=>{
      const {game:g,atlas,settings}=tour;
      const {Batch}=await import('/src/mesh.js');
      const {identity}=await import('/src/foliage.js');
      const p=atlas.pins.find(p=>p.place.id===pose.id).place;
      settings.quality=q;g.time=12;g.relocate({...p,...pose});
      function shot(){
        g.render(0,{force:true,photo:true,zoom:pose.zoom||1});
        return g.canvas.toDataURL('image/jpeg',.981)
      }
      const now=shot(),restore=[];
      let trees=0;
      for(const f of g.stream.forests.values()){
        const b=new Batch();
        for(const tile of f.tiles.values())for(const t of tile){
          trees++;
          if(window.baseline)baseline.add(b,t,g.world.altitude(t[0],t[1]),identity(t))
        }
        if(!window.baseline)continue;
        const mesh=f.node.children[0];
        restore.push([mesh,mesh.geometry,mesh.material]);
        mesh.geometry=b.geometry();mesh.geometry.boundingSphere.radius+=16;
        mesh.material=baseline.material
      }
      const prior=window.baseline?shot():null;
      for(const [mesh,geo,mat] of restore){
        mesh.geometry.dispose();mesh.geometry=geo;mesh.material=mat
      }
      return {trees,now,prior,q:g.q,late:g.light.afternoon,error:g.renderer.getContext().getError()}
    },{pose,q});
    const file=name+'-'+flag+'-q'+q;
    save(file,scene.now);
    if(scene.prior)save(file+'-before',scene.prior);
    console.log(file,scene.trees,'distant trees',scene.error,'GL error value');
    assert.equal(scene.q,Number(q));assert.equal(scene.late,late);
    assert(scene.trees>50&&scene.now.length>28500);
    assert.equal(scene.error,0);assert.deepEqual(errors,[])
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
