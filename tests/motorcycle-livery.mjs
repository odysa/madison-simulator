import {runtimeImports} from './runtime-imports.mjs';
// The decor of the lime motorcycle as its own shader draws it: the words read the
// right way round on both sides, everything else is the same left and right. Then the
// surfaces all motorcycles share, on small patches in the sun and in the shade, and the
// gloves of the riders.
import {existsSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {decor} from '../src/motorcycle-surface.js';
import {paint} from '../src/motorcycle-sport-paint.js';

const W=600,H=360;
const fragment=`#version 300 es
precision highp float;
out vec4 pixel;
uniform vec4 frame; // corner z,y and the step to the right as z,y
uniform vec4 more;  // the step upward as z,y, then side and pan
${decor}${paint}
void main(){
  vec2 q=frame.xy+gl_FragCoord.x*frame.zw+gl_FragCoord.y*more.xy;
  pixel=vec4(livery(more.w>.5?vec3(.106,.106,.114):vec3(.41,.82,.26),vec3(more.z*.16,q.y,q.x)),1.);
}`;
// Where each word lies: its middle as z,y and the width of a letter, left and right, then direction, height and slant.
const words={flank:{places:[[.427,.6335,.042],[.427,.6335,.042]],way:[.942,.335],h:.042,slant:.2,pan:0},
  pan:{places:[[.238,.2185,.061],[.221,.2235,.051]],way:[.932,.363],h:.030,slant:.12,pan:1}};
const jobs=[];
for(const [name,{places,way:[a,b],h,slant,pan}] of Object.entries(words))for(const side of [1,-1]){
  // Along the word as a viewer beside the machine reads it: to the rear on the left.
  const s=side,[z,y,w]=places[s>0?0:1],right=[-s*a*w/100,s*b*w/100],up=[b*h/100-s*slant*a*w/100,a*h/100+s*slant*b*w/100];
  jobs.push({name,side,pan,w:264,h:100,right,up,corner:[z-132*right[0]-50*up[0],y-132*right[1]-50*up[1]]})
}
for(const side of [1,-1])jobs.push({name:'all',side,pan:0,w:W,h:H,right:[1.7/W,0],up:[0,1.02/H],corner:[-.85,.05]});
// Along the lower front corner of the pan, where a black strip covers it.
for(const side of [1,-1])jobs.push({name:'corner',side,pan:1,w:60,h:1,right:[.001,0],up:[0,.001],corner:[.32,.163]});
// The gap between the tank and the cover under it, 5 mm to either side.
for(const side of [1,-1])jobs.push({name:'gap',side,pan:0,w:100,h:11,right:[-.0019,-.0019*.3505],up:[0,.001],corner:[.110,.7988]});

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--no-sandbox','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  const pictures=await page.evaluate(({fragment,jobs,W,H})=>{
    const gl=Object.assign(document.createElement('canvas'),{width:W,height:H}).getContext('webgl2',{preserveDrawingBuffer:true}),program=gl.createProgram();
    for(const [type,text] of [[gl.VERTEX_SHADER,'#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s)
    }
    gl.linkProgram(program);gl.useProgram(program);
    return jobs.map(j=>{
      gl.uniform4f(gl.getUniformLocation(program,'frame'),...j.corner,...j.right);
      gl.uniform4f(gl.getUniformLocation(program,'more'),...j.up,j.side,j.pan);
      gl.drawArrays(gl.TRIANGLES,0,3);
      const p=new Uint8Array(4*j.w*j.h);gl.readPixels(0,0,j.w,j.h,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p)
    })
  },{fragment,jobs,W,H});

  // K, R and T on five heights, from top to bottom. A mirrored word fails.
  const letters=['#.#.####.#####','##..#..#...#..','#...####...#..','##..###....#..','#.#.#..#...#..'];
  const across=[.12,.36,.60,.86].concat([.12,.36,.40,.68].map(x=>.92+x),1.80,[.06,.20,.40,.60,.74].map(x=>1.84+x));
  const all={};
  jobs.forEach(({name,side,w,h},i)=>{
    const picture=pictures[i],at=(x,y)=>picture.slice(4*(y*w+x),4*(y*w+x)+3);
    if(name==='all')return all[side]=picture;
    if(name==='corner'){
      const row=Array.from({length:w},(_,x)=>Math.min(...at(x,0)));
      return assert(row.slice(20,34).every(v=>v>200)&&row.slice(46).every(v=>v<60),'white of the pan shows through the strip in front of it')
    }
    if(name==='gap')return assert(Array.from({length:w*h},(_,k)=>picture.slice(4*k,4*k+3)).every(([r,g,b])=>g>1.5*Math.max(r,b)),'the fields on the tank keep off the gap under it');
    const seen=[.90,.70,.50,.30,.10].map(y=>across.map(x=>Math.max(...at(Math.round(100*x),Math.round(y*(h-1))))<120?'#':'.').join(''));
    assert.deepEqual(seen,letters,`the word on the ${name}, ${side>0?'left':'right'} side:\n${seen.join('\n')}`)
  });
  // White, yellow, black and lime cover the same places left and right. Only the words differ.
  const kinds={white:0,yellow:0,black:0,lime:0},boxes=[[.35,.52,.58,.69],[.27,.36,.56,.61]];
  for(let i=0;i<W*H;i++){
    const [r,g,b]=all[1].slice(4*i,4*i+3),z=-.85+(i%W+.5)*1.7/W,y=.05+(Math.floor(i/W)+.5)*1.02/H;
    kinds[Math.min(r,g,b)>200?'white':r>225&&b<90?'yellow':Math.max(r,g,b)<40?'black':'lime']++;
    if(boxes.some(([a,b,c,d])=>z>a&&z<b&&y>c&&y<d))continue;
    assert([0,1,2].every(k=>Math.abs(all[1][4*i+k]-all[-1][4*i+k])<3),`the two sides differ at z ${z.toFixed(2)}, y ${y.toFixed(2)}`)
  }
  assert(kinds.white>3500&&kinds.yellow>350&&kinds.black>1500&&kinds.lime>W*H*.8,'decor '+JSON.stringify(kinds));
  console.log('Motorcycle decor:',JSON.stringify(kinds));

  // ---- Surfaces. The page gets the game's own modules from here, no server and no network.
  const root=new URL('../',import.meta.url),home='http://motorcycle.test/',script={contentType:'text/javascript'};
  await page.route(home+'**',r=>{
    const path=r.request().url().slice(home.length);
    if(!path)return r.fulfill({contentType:'text/html',body:`<!DOCTYPE html>${runtimeImports}<canvas></canvas>`});
    if(/\.(gz|webp|glb)$/.test(path)){const data=readFileSync(new URL(path,root));return r.fulfill({body:path.endsWith('.gz')?gunzipSync(data):data})}
    r.fulfill({...script,...(path.endsWith('.json')?{contentType:'application/json'}:{}),body:readFileSync(new URL(path,root),'utf8')})
  });
  await page.addInitScript(()=>{
    // shadeOn below 0 puts everything in the shade, as beside a house.
    const P=WebGL2RenderingContext.prototype,put=P.shaderSource;
    P.shaderSource=function(s,t){return put.call(this,s,t.replace('if(shadeOn<.5)return 1.;','if(shadeOn<.5)return shadeOn<-.5?0.:1.;'))}
  });
  const wrong=[];page.on('console',m=>{if(m.type()==='error')wrong.push(m.text())});page.on('pageerror',e=>wrong.push(e.message));
  await page.goto(home);
  const shots=await page.evaluate(async home=>{
    const load=n=>import(home+'src/'+n+'.js'),T=await import('three');
    const [{Light},{Motorcycles},{bikeOf,BIKES},{MotorcycleShadow},S]=await Promise.all(['light','motorcycle','motorcycle-garage','motorcycle-shadow','motorcycle-shape'].map(load));
    const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true}),gl=renderer.getContext();
    renderer.outputColorSpace=T.LinearSRGBColorSpace;
    // Plain noise stands in for the pictures of the game, one blue for its sky.
    let seed=7;const noise=Uint8Array.from({length:76*64*64*4},()=>(seed=(seed*1103515245+12345)%2147483648)>>>16&255);
    const palette=new T.DataArrayTexture(noise,64,64,76),sky=new T.DataTexture(new Uint8Array([112,160,226,255]),1,1);
    palette.wrapS=palette.wrapT=T.RepeatWrapping;palette.magFilter=T.LinearFilter;palette.minFilter=T.LinearMipmapLinearFilter;palette.generateMipmaps=true;
    palette.needsUpdate=sky.needsUpdate=true;palette.userData={skies:sky};
    const light=new Light(renderer,palette,0);light.updateShadow(new T.Scene(),new T.Vector3(),true);
    const bike=bikeOf('sport'),{paint}=await bike.load(),scene=new T.Scene(),{front}=bike.wheels,out={};
    // A picture of what stands in the scene: w by h millimetres round a place, seen from a direction, k pixels each.
    const shoot=(name,at,from,w,h,k=2,draw)=>{
      const cam=new T.OrthographicCamera(-w/2000,w/2000,h/2000,-h/2000,.01,9);
      cam.position.set(...at).addScaledVector(new T.Vector3(...from),2);if(from[1]>.9)cam.up.set(0,0,1);cam.lookAt(...at);
      for(const shade of [0,1]){
        light.u.shadeOn.value=-shade;
        renderer.setSize(w*k,h*k);renderer.setClearColor(0xffffff);renderer.clear();draw?draw():renderer.render(scene,cam);
        const p=new Uint8Array(4*w*h*k*k);gl.readPixels(0,0,w*k,h*k,gl.RGBA,gl.UNSIGNED_BYTE,p);
        out[name+(shade?' in the shade':'')]={w:w*k,h:h*k,k,p:btoa(Array.from(p,v=>String.fromCharCode(v)).join(''))}
      }
    };
    const patch=(name,make,turn=0,...view)=>{
      const m=new S.Shape();make(m);
      const shop=new Motorcycles(light,bike,{machine:()=>m.build(),paint}),own=shop.create();
      own.root.rotation.y=turn;scene.add(own.root);shoot(name,...view);own.dispose();shop.dispose()
    };
    // 200 by 100 mm on the left side, u from front to rear and v from bottom to top.
    const y=1.5,flat=(name,color,id,turn=0)=>patch(name,m=>S.shell(m,[[.2,y,.1],[.2,y,-.1],[.2,y+.1,-.1],[.2,y+.1,.1]],[[0,1,2,3]],color,id,{about:[0,y,0],uv:p=>[.5-5*p[2],10*(p[1]-y)]}),turn,
      [.2*Math.cos(turn),y+.05,-.2*Math.sin(turn)],[Math.cos(turn),0,-Math.sin(turn)],200,100);
    flat('candy',0x6e0a1c,S.paint);flat('dark red',0x3f1b1a,S.paint);flat('lime',S.lime,S.paint);
    flat('metal',0xb4b6b5,S.steel);flat('casting',0xb4b6b5,S.metal);flat('vinyl',0x1d1d1f,S.vinyl);flat('plate',0xe8e8e8,S.plate);
    patch('fins',m=>S.shell(m,[[-.1,y,.2],[.1,y,.2],[.1,y+.1,.2],[-.1,y+.1,.2]],[[0,1,2,3]],0x55585b,S.fins,{about:[0,y,0]}),0,[0,y+.05,.2],[0,0,1],190,90);
    for(let i=0;i<8;i++)flat('glass '+i,0xffffff,S.mirror,i*Math.PI/4);
    for(const [name,color] of [['disc',0xc9cbca],['dark disc',0x747b82],['bright disc',0xf4f5f4]])
      patch(name,m=>S.rotor(m,front,.1,.15,.11,1,1,color),0,[.1,front.y,front.z],[1,0,0],320,320);
    patch('chain',m=>S.block(m,[.1,y,0],[.010,.012,.2],0,0x8d8f90,S.chain),0,[.1,y,0],[1,0,0],180,16,5);
    patch('tire',m=>S.tire(m,front,2,.22),0,[0,front.y,front.z],[0,0,1],100,240);
    // The same paint from the seat: a wall of it before the rider's eyes, no hands and no screen in its middle.
    const [{MotorcycleCockpit},{Engine},{MotorcycleMirrors}]=await Promise.all(['motorcycle-cockpit','motorcycle-engine','motorcycle-mirrors'].map(load)),{fixed,screen,...model}=await bike.load();
    // Bright castings lean back and look at the sky, first a plain one, then one of white and blue stripes like sharp clouds.
    const striped=new T.DataTexture(Uint8Array.from({length:64*4},(_,i)=>i>>2&2?255:[112,160,226,255][i&3]),64,1);striped.needsUpdate=true;
    for(const [name,color,id=S.paint,lean=0,above=sky] of [['candy',0x6e0a1c],['dark red',0x3f1b1a],['lime',S.lime],['casting',0xb4b6b5,S.metal,1.5],['casting under stripes',0xb4b6b5,S.metal,1.5,striped]]){
      light.u.skyDome.value=above;
      const seat=new MotorcycleCockpit(light,new Engine(bike),bike,{...model,steered(){},fixed:m=>S.shell(m,[[-3,-2,1-lean],[3,-2,1-lean],[3,4,1+lean],[-3,4,1+lean]],[[0,1,2,3]],color,id,{about:[0,1,2]})},new MotorcycleMirrors(undefined,bike.mirrorsOnBars));
      const cam=new T.PerspectiveCamera(70,1,.05,99),still={state:{mode:'moto',yaw:0,pitch:-4,x:0,z:0,foot:0},speed:0,ride:{}};
      cam.position.set(0,1.5,0);cam.updateMatrixWorld(true);seat.raising=1;
      shoot(name+' from the seat',[0,1.5,0],[0,0,1],200,200,1,()=>seat.render(renderer,cam,still,0,false,true));seat.dispose()
    }
    light.u.skyDome.value=sky;
    // The inner end of a grip on every motorcycle, rolled out on the wall once round.
    for(const machine of BIKES){
      const seat=new MotorcycleCockpit(light,new Engine(bike),bike,{...model,...await machine.load().then(({paint,gauge})=>({paint,gauge})),steered(){},
        fixed:m=>S.shell(m,[[-3,-2,1],[3,-2,1],[3,4,1],[-3,4,1]],[[0,1,2,3]],0x222326,S.rubber,{about:[0,1,2],uv:p=>[p[0]/1.4,.07]})},new MotorcycleMirrors(undefined,bike.mirrorsOnBars));
      const cam=new T.PerspectiveCamera(70,1,.05,99),still={state:{mode:'moto',yaw:0,pitch:-4,x:0,z:0,foot:0},speed:0,ride:{}};
      cam.position.set(0,1.5,0);cam.updateMatrixWorld(true);seat.raising=1;
      shoot('collar '+machine.id,[0,1.5,0],[0,0,1],200,200,1,()=>seat.render(renderer,cam,still,0,false,true));seat.dispose()
    }
    // The left hand of every character on its own, first as on foot, then as a rider: 60 mm round the wrist and the fingers.
    const [{People,animateStudent},{decodeVisitors},{CHARACTERS,characterStyle},{Helmet,seatRider},{imageFromBlob},{decodeHeroGLB}]=await Promise.all(['people','visitor-library','characters','motorcycle-rider','game-assets','hero-avatars'].map(load));
    light.visitors=decodeVisitors(await (await fetch(home+'public/world/visitors.gz')).arrayBuffer());
    for(const [id,visitor] of light.visitors)for(const [key,name] of [['map',id],['detail',id+'-surface']]){
      visitor[key]=new T.Texture(await imageFromBlob(await (await fetch(home+'art-source/compact/visitors/'+name+'.webp')).blob()));visitor[key].needsUpdate=true
    }
    const people=new People(new T.Scene(),{walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0},light),riders=[];
    const path={line:[{x:0,z:0,s:0},{x:0,z:0,s:10000}],length:10000},shop=new Motorcycles(light,bike,{machine:()=>new S.Shape().build(),paint}),own=shop.create(),helmet=new Helmet(own,bike);
    // Once with the packed figures and once with the newer ones, whose arms hang lower.
    const packed=light.visitors,newer=new Map();
    for(const {id} of CHARACTERS)newer.set(id,{...await decodeHeroGLB(await (await fetch(home+`public/art/hero-avatars/${id}-low.glb`)).arrayBuffer()),id,low:true});
    for(const [set,mark] of [[packed,''],[newer,' new']])for(const {id} of CHARACTERS){
      light.visitors=set;
      const style=characterStyle(id),agent={style,character:id,seed:1,scale:1,idle:true,ride:false,recumbent:false,paddling:true,seated:false,coffee:false,speed:1.352,lane:0};
      const actor=people.outfit(agent,2),entry={x:0,z:0,y:0,d:1,dx:0,dz:1,travel:30,grade:0,fade:1,ride:false,agent,steer:0,path},[x,y,z]=bike.pose.hand;
      actor.manner.paired=false;people.dress(actor,2);scene.add(actor.mesh);animateStudent(actor,entry,{floor:()=>0},1);seatRider(actor,bike);actor.mesh.position.set(0,0,0);actor.mesh.rotation.set(0,0,0);
      for(const gloves of [0,1]){if(gloves)helmet.wear(actor);actor.visitor.update(actor,0);shoot(`hand ${id}${mark} ${gloves}`,[x,y-.01,z+.05],[.2,.9,.3],80,80)}
      // The side of the hips, over the top of the thigh.
      const [,hip,back]=bike.pose.hips;shoot(`hips ${id}${mark}`,[.15,hip+.03,back-.06],[1,0,0],60,60,1);
      actor.mesh.removeFromParent();riders.push(id+mark)
    }
    out.riders=riders;out.bikes=BIKES.map(b=>b.id);own.dispose();shop.dispose();
    // The shadow of the machine from above, with and without a foot on the road.
    light.sun.set(0,1,0);
    const cast=new MotorcycleShadow(scene,light,bike),[x,,z]=bike.pose.rest;
    for(const resting of [0,1]){cast.place({floor:()=>0},{x:0,z:0,dx:0,dz:1,grade:0,resting});shoot('foot '+resting,[x+.02,0,z+.07],[0,1,0],100,100)}
    cast.dispose();return out
  },home);
  assert.deepEqual(wrong.filter(t=>!/favicon/.test(t)),[],'the page reports a fault');
  // Pixels as [r,g,b] from 0 to 1, from the bottom left.
  const mean=v=>v.reduce((a,b)=>a+b,0)/v.length,middle=v=>[...v].sort((a,b)=>a-b)[v.length>>1],spread=v=>Math.sqrt(mean(v.map(x=>(x-mean(v))**2)));
  const gray=c=>.3*c[0]+.59*c[1]+.11*c[2],average=c=>[0,1,2].map(k=>mean(c.map(q=>q[k]))),blue=c=>{const [r,,b]=average(c);return b/r};
  const picture=name=>{const {w,h,k,p}=shots[name],b=Buffer.from(p,'base64');return {w,h,k,at:(x,y)=>[0,1,2].map(i=>b[4*(y*w+x)+i]/255)}};
  const pixels=name=>{const {w,h,at}=picture(name);return Array.from({length:w*h},(_,i)=>at(i%w,Math.floor(i/w)))};
  const dusk=' in the shade',most=(name,limit,what)=>{const c=pixels(name),m=middle(c.map(gray)),b=blue(c.filter(q=>gray(q)>=m));assert(b<limit,`${name} is ${what}: ${b.toFixed(3)}`)};
  // The shade is blue, and still no red turns purple and no metal blue. The lime stays lime.
  for(const n of ['candy','dark red','candy from the seat','dark red from the seat']){const k=blue(pixels(n+dusk))/blue(pixels(n));assert(k<1.1,`${n} turns purple in the shade: ${k.toFixed(3)}`)}
  for(const n of ['metal','casting','plate'])most(n+dusk,1.12,'blue');
  for(const n of ['vinyl','fins','tire'])most(n+dusk,1.2,'blue');
  for(const n of ['lime','lime'+dusk,'lime from the seat','lime from the seat'+dusk]){const [r,g,b]=average(pixels(n));assert(g>1.7*r&&g>1.7*b,n+' is not lime')}
  // Castings have a satin polish: from the seat too they mirror no sharp cloud.
  {
    const [plain,stripes]=['casting from the seat','casting under stripes from the seat'].map(n=>pixels(n).map(gray)),apart=Math.max(...plain.map((v,i)=>Math.abs(v-stripes[i])));
    assert(apart<.02,'clouds on satin metal '+apart.toFixed(3))
  }
  // Only the lime machine has slots round the inner end of its grips.
  for(const id of shots.bikes){
    const {w,h,at}=picture('collar '+id),row=Array.from({length:w},(_,x)=>mean(Array.from({length:40},(_,y)=>gray(at(x,h-60+y))))),m=middle(row);
    const slots=row.filter((v,x)=>v<.8*m&&!(row[x-1]<.8*m)).length;
    assert(id==='sport'?slots>=14&&slots<=18:!slots,`${slots} slots round the grip of ${id}`)
  }
  // Glass of the mirrors: a pale sky, wherever it points.
  for(let i=0;i<8;i++)for(const by of ['',dusk]){const c=average(pixels('glass '+i+by));assert(gray(c)>.4&&c[2]>=c[0],`mirror glass ${45*i} degrees round${by}: ${c.map(v=>v.toFixed(2))}`)}
  // Vinyl has no blotches a centimetre wide. A radiator has lines that lie, none that stand.
  {
    const {w,h,at}=picture('vinyl'),fields=[];
    for(let y=0;y<h;y+=20)for(let x=0;x<w;x+=20)fields.push(mean(Array.from({length:400},(_,i)=>gray(at(x+i%20,y+Math.floor(i/20))))));
    assert(spread(fields)/mean(fields)<.015,'blotches on vinyl '+spread(fields)/mean(fields));
    const f=picture('fins'),rows=Array.from({length:f.h},(_,y)=>Array.from({length:f.w},(_,x)=>gray(f.at(x,y))));
    assert(spread(rows.map(mean))>.03&&Math.max(...rows.map(spread))<.01,'the fins of a radiator are crossed')
  }
  // Brake discs are bright with small dark holes, whatever their tint, and gray in the shade.
  const face={};
  for(const n of ['disc','dark disc','bright disc'])for(const by of ['',dusk]){
    const {w,h,k,at}=picture(n+by),ring=[];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const r=Math.hypot(x+.5-w/2,y+.5-h/2)/k;if(r>114&&r<141)ring.push([y*w+x,at(x,y)])}
    const m=face[n+by]=middle(ring.map(([,c])=>gray(c))),dark=new Set(ring.filter(([,c])=>gray(c)<.6*m).map(([i])=>i)),holes=[];
    for(const i of dark){
      const go=[i];let size=0;dark.delete(i);
      while(go.length){const q=go.pop();size++;for(const d of [1,-1,w,-w])if(dark.delete(q+d))go.push(q+d)}
      if(size>8)holes.push(2*Math.sqrt(size/Math.PI)/k)
    }
    assert(holes.length>35&&holes.length<130&&middle(holes)>4&&middle(holes)<7.5,`${n+by} has ${holes.length} holes of ${middle(holes)} mm`);
    const b=blue(ring.map(([,c])=>c).filter(c=>gray(c)>.8*m));assert(b<1.12,`${n+by} is blue: ${b.toFixed(3)}`)
  }
  for(const by of ['',dusk])assert(face['dark disc'+by]>.65*face['bright disc'+by],'a dark tint makes a dark disc'+by);
  assert(face['dark disc']>.45,'a dull disc in the sun');
  // The chain has links that taper between their pins, every other one behind its neighbors.
  {
    const {w,h,k,at}=picture('chain'),line=y=>Array.from({length:w},(_,x)=>gray(at(x,Math.round(h/2+y*k)))),edge=line(5.2),core=line(0);
    const again=(v,mm)=>{const d=Math.round(mm*k),a=v.slice(0,-d),b=v.slice(d),p=mean(a),q=mean(b);return mean(a.map((x,i)=>(x-p)*(b[i]-q)))/spread(a)/spread(b)};
    assert(Math.min(...edge)<.3*Math.max(...edge),'the chain is a band');
    assert(again(core,31.8)>.9&&again(core,15.9)<.7,'the links of the chain are all alike')
  }
  // Tires: dark rubber, a tenth of it cut away in the middle.
  {
    const {w,h,at}=picture('tire'),v=[];for(let y=0;y<h;y++)for(let x=60;x<w-60;x++)v.push(gray(at(x,y)));
    const m=middle(v),cut=mean(v.map(x=>+(x<.6*m)));assert(m<.11&&cut>.05&&cut<.16,`tire ${m.toFixed(3)}, cut ${cut.toFixed(3)}`)
  }
  // The number plate is white with dark ink, no color.
  {
    const c=pixels('plate'),m=middle(c.map(gray)),ink=mean(c.map(q=>+(gray(q)<.5*m)));
    assert(m>.8&&ink>.05&&ink<.25&&c.every(q=>q[0]<1.4*q[1]),`the plate is colored or empty: ${m.toFixed(2)}, ink ${ink.toFixed(2)}`)
  }
  // Every rider wears black gloves, as in the view from the seat. The same hand shows skin on foot.
  for(const id of shots.riders)for(const by of ['',dusk]){
    const [bare,gloved]=[0,1].map(k=>{const hand=pixels(`hand ${id} ${k}${by}`).filter(q=>Math.min(...q)<.97);assert(hand.length>4000,'no hand of '+id);return [mean(hand.map(q=>+(q[0]>1.25*q[2]&&q[0]>.2))),mean(hand.map(gray))]});
    assert(bare[0]>.35,`${id} has no bare hand to begin with: ${bare}`);assert(gloved[0]<.01&&gloved[1]<.2,`${id} rides with bare hands${by}: ${gloved}`)
  }
  // The jacket of the newer figures is dark down to the hips, whatever they wear under it.
  for(const id of shots.riders.filter(id=>id.endsWith(' new'))){
    const c=pixels('hips '+id).filter(q=>Math.min(...q)<.97),m=mean(c.map(gray)),tint=mean(c.map(q=>Math.max(...q)-Math.min(...q)));
    assert(c.length>2500&&m<.2&&tint<.06,`${id} has no jacket over the hips: ${c.length} px, ${m.toFixed(3)}, tint ${tint.toFixed(3)}`)
  }
  // Nothing touches the road beside a machine that nobody holds up.
  const road=n=>gray(average(pixels('foot '+n)));
  assert(road(0)>.9&&road(1)<.5,`shadow of a foot: ${road(0).toFixed(2)} without, ${road(1).toFixed(2)} with one`);
  console.log('Motorcycle surfaces: red, metal, glass, vinyl, fins, discs, chain, tires, plate, gloves and the shadow of a foot')
}finally{await browser.close()}
