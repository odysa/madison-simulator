// Run on a Vite dev server. Use real HUD controls with an empty canvas
// so this can run concurrently with a render job.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';

const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.searchParams.set('mode','walk');
const bin=process.env.CHROME||'/usr/bin/chromium';
const browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
const out=process.env.OUT;
if(out)mkdirSync(out,{recursive:true});
const sizes=[[804,475],[1366,768],[1440,900],[1101,760],[991,661],[872,621],[751,571],[812,1120],
  [390,844],[375,667],[320,568],[360,740],[430,932],[844,390],[740,360],[667,375],[568,320],
  [786,768],[466,548],[412,915],[540,720],[915,412],[1024,600],[356,316],[492,338],[466,322],[468,360],[520,498],[512,546],[699,545],[710,579],[667,541],[1024,560],[600,653],[850,535]];
const meal=process.env.HOLD==='1';
const bad=[],errors=[];
try{
  for(const touch of [false,true]){
    const context=await browser.newContext({isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
    context.on('weberror',e=>errors.push(e.error().message));
    await context.addInitScript(()=>{window.requestIdleCallback=()=>0});
    const page=await context.newPage();
    await page.routeWebSocket(u=>u.hostname==='localhost'||u.hostname==='127.0.0.1',()=>{});
    await page.goto(url.href,{timeout:60000});
    await page.waitForSelector('#where svg');
    await page.evaluate(async meal=>{
      const [{Indoors},{Counters},{findSite},{TackleUI}]=await Promise.all([
        import('/src/indoors.js'),import('/src/counters.js'),import('/src/indoor-sites.js'),import('/src/fishing-ui.js')]);
      const get=q=>document.querySelector(q),hud=get('#hud');
      hud.hidden=false;get('#title').hidden=true;
      document.body.classList.add('playing');
      get('#speed').hidden=true;get('#visited').textContent='Campus map';
      get('[data-do=options]').hidden=true;get('[data-do=pause]').hidden=false;
      const mini=document.createElement('canvas');mini.className='atlas-mini';get('#map-thumb').prepend(mini);
      const atlas={mini},state={mode:'walk'},game={state};
      const room=findSite('union'),friends={};
      const counters=new Counters({game,state,atlas});
      const indoors=new Indoors({game,hud,state,audio:{},atlas,friends,counters});
      const fish=new TackleUI({}).entry;
      if(meal){
        hud.classList.add('carrying');
        const bar=get('#serving');
        bar.hidden=false;
        bar.querySelector('.take').textContent='Drink';
        bar.querySelector('.amount').innerHTML='<i class="full"></i>'.repeat(6)
      }
      window.nTap=0;
      hud.addEventListener('click',e=>{
        if(!e.target.closest('#door,#chair,.market-visit'))return;
        window.nTap++;e.stopImmediatePropagation()
      },true);
      window.demo=type=>{
        game.player={chair:type==='chair'||type==='patio'?{at:{}}:null};
        game.outdoorChairs={id:0,grid:{get(){return [{}]}}};
        const interior=type==='counter'||type==='chair';
        Object.assign(state,room.entries[0],{foot:room.floor});
        game.interior=interior?{...room,entry:0,exits:room.entries,
          counters:[{...state,id:'rathskeller'}],floorplan:{draw(){}}}:null;
        hud.classList.toggle('inside',interior);
        if(type==='door')Object.assign(state,room.entries[3]);
        fish.hidden=type!=='door'&&type!=='patio';
        counters.update();indoors.update();
        get('#area').textContent='Der Rathskeller'
      };
      await document.fonts.ready
    },meal);
    // The Vite dev server injects raw CSS. Repeat the same interactions
    // with the actual shipped sheet, including its minifier and rule order.
    if(process.env.STYLES){
      const dir=process.env.STYLES,styles=readdirSync(dir).filter(p=>p.endsWith('.css'));
      assert.equal(styles.length,1,'Expected a single production CSS bundle');
      await page.evaluate(()=>document.querySelectorAll('style,link[rel=stylesheet]').forEach(s=>s.remove()));
      await page.addStyleTag({content:readFileSync(join(dir,styles[0]),'utf8')})
    }
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      for(const type of ['pair','door','counter','chair','patio']){
        const problems=await page.evaluate(async ([type,meal])=>{
          window.demo(type);
          await document.fonts.ready;
          const issues=[],get=q=>document.querySelector(q);
          const controls=[...(meal?['#serving [data-do="taste"]','#serving [data-do="pack"]']:[]),'#door',type==='chair'||type==='patio'?'#chair':'.market-visit','#hud .modes','.shortcuts','#go-fishing','#stick','#map-thumb','#tools'];
          const overlaps=(a,b)=>a.width&&b.width&&a.left+.2<b.right&&a.right>b.left+.2&&a.bottom>b.top+.2&&a.top+.2<b.bottom;
          for(let i=0;i<(meal?4:2);i++){
            const id=controls[i],el=get(id),a=el.getBoundingClientRect();
            if(!a.width&&(id==='.market-visit'&&type==='door'||id==='#door'&&type==='patio'))continue;
            if(!a.width||a.left<-.2||a.top<-.2||a.right>innerWidth+.2||a.bottom>innerHeight+.2)issues.push(id+' clipped');
            if(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)?.closest('button')!==el)issues.push(id+' not clickable');
            for(const name of controls.slice(i+1)){
              const b=get(name).getBoundingClientRect();
              if(overlaps(a,b))issues.push(id+' overlaps '+name);
            }
          }
          return issues
        },[type,meal]);
        if(touch&&width===390){
          let calls=await page.evaluate(()=>window.nTap);
          for(const sel of type==='door'?['#door']:type==='patio'?['#chair']:type==='chair'?['#chair','#door']:['.market-visit','#door']){
            await page.locator(sel).tap({timeout:5000});
            const num=await page.evaluate(()=>window.nTap);
            if(num===calls)problems.push(sel+' tap missed');
            calls=num
          }
        }
        if(problems.length)bad.push({touch,width,height,type,problems});
        if(out&&((width===1366&&!touch)||(width===390&&touch)||problems.length))
          await page.screenshot({path:out+'/'+type+'-'+width+'-'+Number(touch)+'.jpg',quality:94})
      }
    }
    await context.close()
  }
}finally{await browser.close()}
assert.deepEqual(errors,[]);
assert.deepEqual(bad,[]);
console.log(10*sizes.length,meal?'meal and interior HUD checks passed.':'interior HUD checks passed.');
