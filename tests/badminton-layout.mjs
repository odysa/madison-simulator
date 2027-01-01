// Run against a Vite dev server. Controls, menus, saves and the match are live.
// Only the GL presentation is replaced, so whole games finish in seconds.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--disable-webgl','--disable-gpu','--disable-dev-shm-usage','--no-sandbox']});
const errors=[];
const view=`export class BadmintonView{
  constructor(){this.replay=null;this.ends=[]}
  resize(){} setMode(mode){this.mode=mode} setEnds(side){this.ends.push(side)} reset(){}
  score(...points){this.points=points} ripple(){} hit(){} project(){return [0,0]}
  render(){this.frames=(this.frames||0)+1} dispose(){}
  start(){this.replay={};return true}
  skip(){if(!this.replay)return false;this.replay=null;this.onReplay();return true}
}`;
const fixture=`
 import '/src/style.css';
 import '/src/hud.css';
 import '/src/panels.css';
 import {BadmintonSession} from '/src/badminton-session.js';
 import {SWING} from '/src/badminton-reach.js';
 let seed=1;
 Math.random=()=>(seed=seed*16807%2147483647)/2147483647;
 const audio={enabled:false};
 window.visit=()=>new BadmintonSession({game:{},audio,mute(){audio.enabled=!audio.enabled},leave(){window.left=true}});
 window.court=visit();
 // Play by dispatching the same events a person would, on a faster clock. The
 // right-hand player gives up on long rallies, so points end. Every run deals
 // the same match again, whatever the menu did with the random numbers before.
 window.finish=(touch,limit=40000)=>{
   const s=court,moves=[{high:'KeyJ',soft:'KeyK',hard:'KeyL'},{high:'KeyF',soft:'KeyG',hard:'KeyH'},
     {high:'Comma',soft:'Period',hard:'Slash'}],held=[null,null];
   seed=20270104;s.start(true);s.view.ends=[];
   cancelAnimationFrame(s.queued);
   s.request=()=>{};
   const send=(i,kind,down)=>{
     if(!touch)return s.root.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',
       {code:moves[s.pair?i+1:0][kind],bubbles:true,cancelable:true}));
     const b=s.root.querySelector('[data-kind='+kind+'][data-player="'+i+'"]'),r=b.getBoundingClientRect();
     b.setPointerCapture=()=>{};
     b.dispatchEvent(new PointerEvent(down?'pointerdown':'pointerup',{pointerId:7+i,pointerType:'touch',
       clientX:r.x+r.width/2,clientY:r.y+r.height/2,bubbles:true,cancelable:true}))
   };
   let t=s.last=performance.now()+5000,frames=0;
   for(;s.menu!=='result'&&frames<limit;frames++){
     const m=s.match;
     if(s.view.replay)s.root.querySelector('.bd-skip').click();
     if(s.live)m.players.forEach((p,i)=>{
       if(p.cpu)return;
       if(m.phase==='serve'&&m.score.server===i&&!m.served){
         if(!s.input.held[i]){held[i]=frames%2?'high':'soft';send(i,held[i],true)}
         else if(p.load&&m.time-p.load.at>.12)send(i,held[i],false)
       }else if(m.phase==='rally'&&m.turn===i&&p.plan&&!p.hit&&!(i&&m.strokes>5)){
         const due=m.due(p)-SWING;
         if(!s.input.held[i]&&m.time>due-.3){held[i]=p.plan.y>2.1?'hard':frames%3?'high':'soft';send(i,held[i],true)}
         else if(p.load&&m.time>=due)send(i,held[i],false)
       }
     });
     s.frame(t+=1000/60)
   }
   delete s.request;s.last=performance.now();
   return {frames,menu:s.menu,points:s.match.score.points,winner:s.match.score.winner,ends:s.view.ends}
 };
 court.open();
 document.fonts.ready.then(()=>window.ok=true)
`;
const sizes=[
  [320,568],[360,640],[375,667],[390,844],[428,926],[480,854],[540,705],
  [660,816],[667,833],[744,1080],[820,1180],[1024,768],[1440,850],
  [320,320],[428,313],[480,320],[568,320],[623,338],[640,360],[661,414],[740,360],[844,390],
  [936,430],[768,665],[845,545],[981,768],[1270,650]
];
async function open(touch){
  const page=await browser.newPage({hasTouch:touch,isMobile:touch,deviceScaleFactor:1,
    viewport:touch?{width:390,height:844}:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(e.message));
  await page.routeWebSocket('**/*',()=>{});
  await page.route('**/*',route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(request.resourceType()==='document')return route.fulfill({contentType:'text/html',
      body:'<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1">'+
        '<body><script type=module>'+fixture+'</script></body></html>'});
    if(path==='/src/badminton-view.js')return route.fulfill({contentType:'text/javascript',body:view});
    return route.continue()
  });
  await page.goto(url.href);
  await page.waitForFunction(()=>window.ok);
  return page
}
const layout=page=>page.evaluate(()=>{
  const problems=[],rect=o=>o.getBoundingClientRect(),{root}=court;
  const overlap=(a,b)=>a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
  const shown=q=>[...root.querySelectorAll(q)].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible');
  const label=e=>e.dataset.bd||e.dataset.kind&&e.dataset.kind+e.dataset.player||e.className||e.textContent.trim();
  const check=state=>{
    const items=shown('.bd-hud button,.bd-stick,.bd-score,.bd-keys>div');
    for(const [i,a] of items.entries()){
      const r=rect(a);
      if(r.left<-.2||r.top<-.2||r.right>innerWidth+.2||r.bottom>innerHeight+.2)problems.push(state+' outside '+label(a));
      if(a.tagName==='BUTTON'){
        const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(!a.contains(hit))problems.push(state+' unavailable '+label(a));
        if(Math.min(r.width,r.height)<38)problems.push(state+' small '+label(a))
      }
      for(const b of items.slice(i+1)){
        const round=a.dataset.kind&&b.dataset.kind,q=rect(b);
        // Round buttons may share a corner of their boxes, never their circles.
        if(round?Math.hypot(r.left+r.right-q.left-q.right,r.top+r.bottom-q.top-q.bottom)<r.width+q.width-1:
          overlap(r,q))problems.push(state+' overlap '+label(a)+' / '+label(b))
      }
    }
    for(const e of shown('.bd-score span,.bd-pad span,.bd-keys span,.bd-call'))
      if(e.scrollWidth>e.clientWidth+1)problems.push(state+' clips '+e.textContent)
  };
  for(const mode of ['cpu','practice',...(court.small?[]:['pair'])]){
    court.draft={...court.set,mode};court.start();court.labels();check(mode);
    // The longest names a button ever shows.
    for(const c of court.caps)c.label.textContent=c.kind==='hard'?'Flick serve':'High serve';
    court.call('Next point wins','Computer to serve',true);check(mode+' busy');
    const call=rect(root.querySelector('.bd-call'));
    if(call.left<0||call.right>innerWidth)problems.push(mode+' call is cut off');
    if(overlap(call,rect(root.querySelector('.bd-score')))||overlap(call,rect(root.querySelector('nav'))))
      problems.push(mode+' call covers the score or menu');
    Object.assign(court.match.score,{points:[21,19],winner:0});
    for(const menu of ['menu','pause','help','result']){
      if(menu==='menu')court.choose();else court.show(menu);
      const {shade}=court;
      if(shade.scrollWidth>shade.clientWidth+1)problems.push(menu+' too wide');
      const at=rect(document.activeElement);
      if(at.top<0||at.bottom>innerHeight)problems.push(menu+' puts the focus out of sight');
      for(const b of shade.querySelectorAll('button')){
        b.scrollIntoView({block:'center'});
        const r=rect(b),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(!b.contains(hit))problems.push(menu+' cannot reach '+b.textContent);
        if(b.scrollWidth>b.clientWidth+1)problems.push(menu+' clips '+b.textContent)
      }
    }
    court.dismiss()
  }
  return [...new Set(problems)]
});
async function layouts(touch){
  const page=await open(touch);
  for(const [width,height] of sizes){
    if(!touch&&width<560)continue;
    await page.setViewportSize({width,height});
    const problems=await layout(page);
    if(problems.length)errors.push({touch,width,height,problems})
  }
  await page.close()
}

async function keyboard(){
  // A whole game with keys. The players change ends once, at six.
  const page=await open(false),state=(code,value)=>page.evaluate(code,value);
  assert.equal(await state(()=>court.menu),'menu');
  await page.click('[data-value="11"]');await page.keyboard.press('Tab');
  await page.click('[data-bd=start]');
  const game=await state(()=>finish(false));
  assert.equal(game.menu,'result',JSON.stringify(game));assert.equal(Math.max(...game.points),11);
  assert.deepEqual(game.ends,[-1]);
  assert.equal(await state(()=>JSON.parse(localStorage.getItem('madverse.badminton.v1')).target),11);
  assert.match(await page.textContent('.bd-final'),new RegExp(game.points.join('.+')));
  // Two players on one keyboard, then leave and come back to the same score.
  await page.click('[data-bd=menu]');await page.click('[data-value=pair]');await page.click('[data-bd=start]');
  assert.equal(await state(()=>court.view.mode),'side');
  const half=await state(()=>finish(false,5000));
  assert(half.points[0]+half.points[1]>0);
  await page.keyboard.press('Escape');assert.equal(await state(()=>court.menu),'pause');
  const time=await state(()=>court.match.time);
  await page.waitForTimeout(120);assert.equal(await state(()=>court.match.time),time);
  await page.click('.bd-options [data-bd=leave]');
  assert(await state(()=>window.left&&!court.root&&!document.querySelector('dialog')));
  await state(()=>court.open());
  assert.deepEqual(await state(()=>[court.menu,court.match.score.points,court.view.mode]),['pause',half.points,'side']);
  // Looking at the menu does not touch the match. Losing focus pauses it and
  // drops every key.
  await page.click('[data-bd=menu]');await page.click('[data-value=practice]');await page.keyboard.press('Escape');
  assert.deepEqual(await state(()=>[court.menu,court.match.mode,court.set.mode]),['pause','pair','pair']);
  await page.click('[data-bd=resume]');await page.keyboard.down('KeyD');
  assert(await state(()=>court.input.keys.has('KeyD')));
  await state(()=>window.dispatchEvent(new Event('blur')));
  assert.deepEqual(await state(()=>[court.menu,court.input.keys.size]),['pause',0]);
  await page.keyboard.up('KeyD');
  await page.click('[data-set=ends]');
  assert.equal(await page.getAttribute('[data-set=ends]','aria-checked'),'false');
  await page.click('[data-set=ends]');
  // Leave, or start over, at any moment of a change of ends. The players still
  // change once, the lights come back and somebody can serve.
  for(const frames of [1,12,26])for(const exit of ['leave','menu']){
    const after=await state(({frames,exit})=>{
      const s=court;
      s.draft={...s.set,mode:'pair',target:11,replays:false};s.start();
      cancelAnimationFrame(s.queued);s.request=()=>{};
      const m=s.match;
      m.score.points=[5,1];m.serveUp();
      Object.assign(m,{phase:'rally',last:0,service:false,shot:{type:'smash'},struck:m.time});
      m.b.z=-3;m.ground();
      let t=s.last=performance.now()+9000;
      const run=n=>{for(let i=0;i<n;i++)s.frame(t+=1000/60)};
      for(let i=0;i<400&&!s.changing;i++)run(1);
      if(!s.changing)return 'never changed ends';
      run(frames);s.hold();
      if(exit==='leave'){s.close();s.open();s.play()}
      else{s.choose();s.start()}
      cancelAnimationFrame(s.queued);
      t=s.last=performance.now()+30000;s.waiting=0;run(240);
      const out=[s.live,s.root.classList.contains('bd-changing'),!!s.match.pause,s.side,s.match.phase];
      delete s.request;
      return out
    },{frames,exit});
    assert.deepEqual(after,[true,false,false,exit==='leave'?-1:1,'serve'],exit+' after '+frames);
  }
  // Two tabs share the save. Neither one takes back what the other has won.
  assert.deepEqual(await state(()=>{
    const wins=()=>JSON.parse(localStorage.getItem('madverse.badminton.v1')).wins.easy,before=wins();
    const other=visit(),out=[];
    court.save({},'easy');out.push(wins()-before);
    other.save();out.push(wins()-before);
    other.save({},'easy');out.push(wins()-before);
    return out
  }),[1,1,2]);
  // A switch on the pause screen saves itself, not the rest of this match.
  await state(()=>{court.hold();visit().save({level:'hard',target:21})});
  await page.click('[data-set=ends]');
  assert.deepEqual(await state(()=>{
    const {level,target,ends}=JSON.parse(localStorage.getItem('madverse.badminton.v1'));
    return [level,target,ends,court.set.target]
  }),['hard',21,false,11]);
  await state(()=>{localStorage.setItem('madverse.badminton.v1','{"target":12,"level":7,"wins":{"easy":-1}}')});
  await page.reload();await page.waitForFunction(()=>window.ok);
  assert.deepEqual(await state(()=>[court.set.target,court.set.level,court.wins.easy]),[15,'easy',0]);
  await page.close();
  return game.points
}

async function laptop(){
  // A laptop with a touch screen: a finger brings up the buttons for both
  // players, and a key does not take them away again.
  const hybrid=await open(false);
  await hybrid.click('[data-value=pair]');await hybrid.click('[data-value=false]');await hybrid.click('[data-bd=start]');
  const touched=await hybrid.evaluate(()=>{
    const pads=()=>court.root.querySelectorAll('.bd-pad')[1].offsetWidth>0,out=[pads()];
    court.field.dispatchEvent(new PointerEvent('pointerdown',{pointerId:5,pointerType:'touch',clientX:300,clientY:300}));
    out.push(pads(),court.match.players.every(p=>p.auto));
    court.root.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyF',bubbles:true}));
    out.push(pads());
    return out
  });
  assert.deepEqual(touched,[false,true,true,true]);
  await hybrid.close()
}

async function shrinking(){
  // Shrinking the window keeps the focus in sight.
  const resized=await open(false),focused=()=>resized.evaluate(()=>{
    const {top,bottom}=document.activeElement.getBoundingClientRect();
    return [document.activeElement.className||document.activeElement.id,top>=0&&bottom<=innerHeight]
  });
  assert.deepEqual(await focused(),['bd-main',true]);
  await resized.setViewportSize({width:640,height:320});
  await resized.waitForFunction(()=>document.activeElement.id==='bd-title',null,{timeout:5000});
  assert.deepEqual(await focused(),['bd-title',true]);
  await resized.close();
}

async function fingers(){
  // Touch: a game with the round buttons, a swipe, and two on a tablet.
  const phone=await open(true),on=code=>phone.evaluate(code);
  assert.equal(await phone.locator('[data-value=pair]').count(),0);
  await phone.tap('[data-value="11"]');await phone.tap('[data-bd=start]');
  const tapped=await on(()=>finish(true));
  assert.equal(tapped.menu,'result',JSON.stringify(tapped));
  await phone.tap('[data-bd=again]');
  assert.deepEqual(await on(()=>{
    // Swipe up and to the right, against a serve waiting for you.
    const m=court.match,f=court.field,out=[];
    m.score.server=0;m.serveUp();m.step(.2);m.step(.2);
    f.setPointerCapture=()=>{};
    const point=(type,x,y)=>f.dispatchEvent(new PointerEvent(type,{pointerId:3,pointerType:'touch',clientX:x,clientY:y}));
    point('pointerdown',200,500);out.push(m.players[0].load.kind);
    point('pointermove',240,420);out.push(m.players[0].load.kind);
    point('pointerup',240,420);out.push(m.served.kind,m.served.aim.x>.4);
    return out
  }),['soft','high','high',true]);
  await phone.setViewportSize({width:1024,height:768});
  await on(()=>court.choose());
  await phone.tap('[data-value=pair]');await phone.tap('[data-bd=start]');
  assert.deepEqual(await on(()=>[court.pair,court.match.players.every(p=>p.auto)]),[true,true]);
  // Slide off a button to aim. The right player's far sideline is up the screen.
  assert(await on(()=>{
    const b=court.root.querySelector('[data-kind=high][data-player="1"]'),m=court.match;
    m.score.server=1;m.serveUp();m.step(.2);m.step(.2);
    b.setPointerCapture=()=>{};
    const point=(type,y)=>b.dispatchEvent(new PointerEvent(type,{pointerId:4,pointerType:'touch',clientX:900,clientY:y}));
    point('pointerdown',600);point('pointermove',530);
    const {x}=court.input.aim(1);
    point('pointerup',530);
    return x<-.9&&m.served.kind==='high'
  }));
  const shared=await on(()=>finish(true));
  assert.equal(shared.menu,'result',JSON.stringify(shared));
  // Turned back into a phone, the menu drops the choice of two players.
  await on(()=>court.choose());
  assert.equal(await on(()=>court.draft.mode),'pair');
  await phone.setViewportSize({width:390,height:844});
  await phone.waitForFunction(()=>court.draft.mode==='cpu'&&!court.root.querySelector('[data-value=pair]'),null,{timeout:5000});
  await phone.close();
  return [tapped.points,shared.points]
}

// Each part has its own page and its own save, so they run side by side.
try{
  const [keys,[touch,shared]]=await Promise.all([keyboard(),fingers(),laptop(),shrinking(),layouts(true),layouts(false)]);
  console.log(JSON.stringify({layouts:sizes.length,keys,touch,shared,errors}));
  assert.deepEqual(errors,[])
}finally{await browser.close()}
