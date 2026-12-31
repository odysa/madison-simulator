// Run against the existing Vite dev server, e.g. ATLAS_URL=http://127.0.0.1:5174 node tests/atlas.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.env.ATLAS_URL || 'http://127.0.0.1:5174';
const shots=process.env.ATLAS_SHOTS;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
try {
  const page=await browser.newPage({viewport:{width:1365,height:835}});
  // Keep this test stable while the development server reloads other modules.
  await page.routeWebSocket(u=>u.origin===url.replace(/^http/,'ws'),()=>{});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',msg=>{if(msg.type()==='error')console.log(msg.text())});
  // Isolate the map in this tab with the game's actual styles and collisions.
  await page.route(u=>u.pathname==='/src/main.js',req=>req.fulfill({contentType:'application/javascript',body:`
      import '/src/style.css';
      import { Atlas } from '/src/atlas.js';
      import { PLACES } from '/src/places.js';
      import { readCampus } from '/src/geo.js';
      import { Terrace } from '/src/terrace.js';
      import { Street } from '/src/street.js';
      document.body.replaceChildren();
      const world=await readCampus();
      new Terrace({add(){}},world,{u:{}});
      new Street({add(){}},world,{solid:{}});
      const state={...PLACES[0],visited:new Set(['terrace','library','redgym']),mode:'walk',target:null};
      const atlas=new Atlas(world,{
        onTarget(p){state.target=p;atlas.routeTo(p,state)},
        onTravel(p){state.target=null;Object.assign(state,{x:p.x,z:p.z,yaw:p.yaw});state.visited.add(p.id)},
        onClose(){atlas.draw(state)}
      });
      Object.assign(window,{atlas,state,world,places:PLACES});
      document.body.append(atlas.mini);
      await document.fonts.ready;
      atlas.draw(state);
      window.ok=true;
  `}));
  await page.goto(url);
  await page.waitForFunction(()=>window.ok,null,{timeout:15000});
  const steady=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const shot=async(name,mini=false)=>{
    await steady();
    if (!shots) return;
    const target=mini?page.locator('.atlas-mini'):page;
    await target.screenshot({path:shots+'/atlas-'+name+'.jpg',quality:94});
  };
  const open=async()=>{
    await page.evaluate(()=>atlas.open(state));
    await steady();
  };
  const action=name=>page.locator(`[data-action="${name}"]`).click({timeout:2500});
  const place=name=>page.locator(`[data-place="${name}"]`).click({timeout:2500});
  const pin=name=>page.locator(`[data-pin="${name}"]`).click({timeout:2500});
  await shot('mini',true);
  await open(); await shot('desktop');
  const initial=await page.evaluate(()=>({...atlas.view}));
  await page.keyboard.press('ArrowRight');
  assert(await page.evaluate(x=>atlas.view.x>x,initial.x));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('=');
  assert(await page.evaluate(k=>atlas.view.k>k,initial.k));
  await page.keyboard.press('-');
  await steady();
  await pin('bascom'); await shot('desktop-card');
  await action('in'); await page.waitForFunction(()=>!atlas.zooming);
  await shot('zoom');
  await action('route');
  assert.equal(await page.evaluate(()=>state.target.id),'bascom');
  await shot('mini-route',true);
  await open(); await shot('active');
  await action('route');
  assert(await page.evaluate(()=>!state.target && atlas.el.hidden));
  await open();
  await action('fit'); await shot('overview');
  const before=await page.evaluate(()=>({...atlas.view}));
  await page.mouse.move(870,205);
  await page.mouse.down();
  await page.mouse.move(806,236,{steps:5});
  await page.mouse.up();
  assert(await page.evaluate(({x,z})=>atlas.view.x>x && atlas.view.z<z,before));
  await page.mouse.wheel(0,-125);
  await page.waitForFunction(k=>atlas.view.k>k,before.k,{timeout:2000});
  await action('locate');
  await place('carillon'); await action('travel');
  assert(await page.evaluate(()=>state.visited.has('carillon') && atlas.el.hidden && !state.target));
  await page.setViewportSize({width:390,height:844});
  await open(); await shot('mobile');
  await action('list'); await shot('places');
  await place('lakeshore'); await shot('mobile-card');
  await action('travel');
  await shot('mini-lakeshore',true);
  await page.setViewportSize({width:768,height:375});
  await open(); await shot('landscape');
  await action('list'); await place('observatory'); await shot('landscape-card');
  await action('close');

  if (!process.env.ATLAS_QUICK) {
    const walk=await page.evaluate(()=>{
      const origin=places[0],target=places[1];
      const player={...state,x:origin.x,z:origin.z,mode:'walk',target};
      let nav=atlas.routeTo(target,player);
      for (let i=0;i<2500;i++) {
        if (Math.hypot(player.x-target.x,player.z-target.z)<target.radius) return true;
        if (i===130) player.mode='bike';
        const bearing=nav.bearing*Math.PI/180;
        const step=Math.min(player.mode==='bike' ? .71 : .34,Math.hypot(nav.next.x-player.x,nav.next.z-player.z));
        player.x+=step*Math.sin(bearing); player.z-=step*Math.cos(bearing);
        if (world.collide(player.x,player.z,.302)) return false;
        nav=atlas.follow(player);
      }
      return false;
    });
    assert(walk,'Failed to follow directions on foot and by bike');
    const stats=await page.evaluate(()=>{
      let worst=0,count=0,missing=[];
      const checked=new Set(),obstructions=[];
      const blocked=places.filter(p=>world.collide(p.x,p.z,.34)).map(p=>p.name);
      for (const mode of ['walk','bike']) for (const a of places) for (const b of places) {
        if (a===b) continue;
        const t=performance.now();
        const route=atlas.routeTo(b,{...state,x:a.x,z:a.z,mode});
        worst=Math.max(worst,performance.now()-t);
        if (!route?.path?.length || !Number.isFinite(route.distance) || !Number.isFinite(route.bearing)) missing.push([a.id,b.id,mode]);
        // Probe each distinct segment at a finer spacing than the planner,
        // including near tables, benches, shoreline, monuments and steps.
        for (let i=1;i<route.path.length;i++) {
          const [x,z]=route.path[i-1], [u,v]=route.path[i];
          const id=[x,z,u,v].join();
          if (checked.has(id)) continue;
          checked.add(id);
          const n=Math.ceil(Math.hypot(u-x,v-z)/.14);
          for (let j=1;j<=n;j++) {
            const obstacle=world.collide(x+(u-x)*j/n,z+(v-z)*j/n,.302);
            if (obstacle) { obstructions.push([a.id,b.id,id,obstacle]); break; }
          }
        }
        count++;
      }
      return {worst,count,missing,blocked,segments:checked.size,obstructions};
    });
    console.log(stats);
    assert.deepEqual(stats.blocked,[]);
    assert.deepEqual(stats.missing,[]);
    assert.deepEqual(stats.obstructions,[]);
  }
  assert.deepEqual(errors,[]);
  console.log('Atlas controls passed');
} finally {
  await browser.close();
}

