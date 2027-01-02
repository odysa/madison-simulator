// ATLAS_URL=http://127.0.0.1:5209 ATLAS_SHOTS=... node tests/directory-ui.mjs
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const origin=process.env.ATLAS_URL||process.env.URL||'http://127.0.0.1:5174';
const out=process.env.ATLAS_SHOTS;
if (out) mkdirSync(out,{recursive:true});

const standalone=`
  import '/src/style.css';
  import { Atlas } from '/src/atlas.js';
  import { PLACES } from '/src/places.js';
  import { TEACHING } from '/src/destinations.js';
  import { readCampus } from '/src/geo.js';
  import { Terrace } from '/src/terrace.js';
  import { Street } from '/src/street.js';
  document.body.replaceChildren();
  const world=await readCampus();
  new Terrace({add(){}},world,{u:{}});
  new Street({add(){}},world,{solid:{}});
  const state={
    ...PLACES[0],visited:new Set(['terrace','library','redgym']),mode:'walk',target:null,
  };
  const food=[
    {id:'test-bakery',name:'Bakery',icon:'Croissant',category:'food',aliases:['pastry'],
      action:{label:'View menu',run:p=>window.lastAction=p.id},
      x:49,z:116.4,yaw:8,pitch:1,radius:2,address:'800 Langdon St.',
      note:'A sample listing for testing the map.'},
    {id:'test-shop',name:'Campus Store',icon:'ShoppingBag',category:'shop',
      x:150.34,z:223.23,yaw:88,pitch:3,radius:3,note:'A sample shop.'},
  ];
  const atlas=new Atlas(world,{
    destinations:food,
    onGame(id){window.chosenGame=id},
    onTarget(p){state.target=p;atlas.routeTo(p,state)},
    onTravel(p){state.target=null;Object.assign(state,{x:p.x,z:p.z,yaw:p.yaw});window.lastTravel=p.id},
    onClose(){atlas.draw(state)},
    onPeer(p){window.peerClicked=p.id},
  });
  Object.assign(window,{state,world,atlas,food,places:PLACES,buildings:TEACHING});
  document.body.append(atlas.mini);
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyM'||e.key==='Escape') atlas.close();
  });
  await document.fonts.ready;
  atlas.draw(state);
  window.ready=true;
`;

const browser=await chromium.launch({
  executablePath:process.env.CHROME||process.env.CHROMIUM||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage'],
});
const errors=[];
const size=(w,h)=>({width:w,height:h});
async function run(mobile) {
  const viewport=mobile?size(390,844):size(1365,835);
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile});
  // A busy or slowly drawing computer can need many seconds for one step.
  page.setDefaultTimeout(30000);
  await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
  await page.route(u=>u.pathname==='/src/main.js',req=>req.fulfill({
    contentType:'application/javascript',body:standalone,
  }));
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,350))});
  await page.goto(origin);
  await page.waitForFunction(()=>window.ready,null,{timeout:30000});
  const steady=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const shot=async(name,el=page)=>{
    await steady();
    if (out) await el.screenshot({path:out+'/directory-'+name+'.jpg',quality:94});
  };
  const find=s=>page.locator(s);
  const click=async s=>mobile?find(s).tap():find(s).click();
  const act=k=>click('[data-action="'+k+'"]');
  const entry=id=>click('.atlas-results [data-destination="'+id+'"]');
  const key=k=>page.keyboard.press(k);
  const input=find('.atlas-input input');
  const selected=()=>page.evaluate(()=>atlas.selected?.id);
  const open=async()=>{
    await page.evaluate(()=>atlas.open(state));
    await steady();
  };
  const list=async()=>{if(mobile)await act('list')};
  const type=async q=>{await input.fill(q);await steady()};
  const checkCard=async()=>{
    await steady();
    const rect=await find('.atlas-card').boundingBox();
    const {width,height}=page.viewportSize();
    assert(rect&&rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1);
    assert(await find('[data-action=route]').isVisible());
    assert(await find('[data-action=travel]').isVisible());
  };
  const device=mobile?'mobile':'desktop';
  // Hilldale lies past the edge of every overview. Its marker waits there, clear
  // of the landmarks, and the arrow in front of its name points to the mall.
  const district=async(turn,at)=>{
    await steady();
    const pin=await page.evaluate(()=>{
      const b=document.querySelector('.atlas-site[data-destination=hilldale]');
      if(!b||b.hidden)return;
      const r=b.querySelector('i').getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      return {named:!b.lastChild.hidden,turn:parseFloat(b.style.getPropertyValue('--turn')),
        open:document.elementFromPoint(x,y)?.closest('.atlas-site')===b};
    });
    assert(pin,'no Hilldale marker '+at);
    assert(pin.open&&pin.named,'Hilldale is covered or has no name '+at);
    const off=Math.abs(pin.turn-turn)%360;
    assert(Math.min(off,360-off)<25,`arrow at ${pin.turn} degrees ${at}`);
  };

  await open();
  for(const [w,h] of mobile?[[320,568],[768,375],[390,844]]:[[1920,1080],[1365,835]]){
    await page.setViewportSize(size(w,h));
    await page.evaluate(()=>atlas.overview(false));
    await district(180,`on the overview at ${w} by ${h}`);
  }
  for(const [side,turn] of [['minZ',90],['maxZ',-90]]){
    await page.evaluate(side=>{atlas.view={x:-4284,z:world[side],k:1.2};atlas.request()},side);
    await district(turn,'seen from '+side);
  }
  await page.evaluate(()=>atlas.overview(false));
  await steady();
  await shot(device);
  assert.equal(await find('.atlas-pin').count(),17);
  assert.equal(await find('.atlas-track i').count(),17);
  assert.equal(await find('[data-key=visited]').textContent(),'3 of 17 visited');
  if (mobile) await list();
  await act('group-games');
  assert.equal(await find('.atlas-result.games').count(),8); // Stand-in menu has no pool table.
  assert(await find('.atlas-tabs').evaluate(row=>row.scrollWidth<=row.clientWidth+1));
  await shot(device+'-games');
  await click('.atlas-result[data-game=reach]');
  assert.equal(await selected(),'terrace');
  assert.equal(await find('.atlas-result.games[aria-pressed=true]').count(),1);
  assert.equal(await find('.atlas-card [data-play]').first().getAttribute('data-play'),'reach');
  await list();
  await entry('alumni-park');
  assert.equal(await selected(),'alumni-park');
  await checkCard();
  assert(await find('[data-play=bags]').isVisible());
  await shot(device+'-green');
  await click('[data-play=bags]');
  assert.equal(await page.evaluate(()=>window.chosenGame),'bags');
  assert(await find('.atlas-overlay').isHidden());
  await open();
  await list();
  await type('field goals');
  await entry('stadium');
  assert.equal(await selected(),'stadium');
  await checkCard();
  assert.equal(await find('[data-play]').count(),1);
  await click('[data-play=fieldgoal]');
  assert.equal(await page.evaluate(()=>window.chosenGame),'fieldgoal');
  await open();
  await list();
  await type('badminton');
  await entry('nick');
  assert.equal(await selected(),'nick');
  await checkCard();
  await click('[data-play=badminton]');
  assert.equal(await page.evaluate(()=>window.chosenGame),'badminton');
  await open();
  await list();
  await type('sailing');
  await entry('terrace');
  await checkCard();
  assert.equal(await find('[data-play]').count(),2);
  await shot(device+'-sailing');
  await click('[data-play=reach]');
  assert.equal(await page.evaluate(()=>window.chosenGame),'reach');
  await open();
  await list();
  if(await input.inputValue()) await act('clear-search');
  await act('group-academic');
  assert.equal(await find('.atlas-result').count(),123);
  await shot(device+'-buildings');
  if (mobile) await act('hide-list');
  await act('fit');
  await shot(device+'-campus');
  assert(await page.evaluate(()=>{
    const {x,z,k}=atlas.view;
    return buildings.every(b=>Math.abs(b.labelX-x)*k<atlas.w/2&&Math.abs(b.labelZ-z)*k<atlas.h/2);
  }),'All listed academic buildings should fit');
  if (mobile) await list();
  await act('classrooms');
  assert.equal(await find('.atlas-result').count(),38);
  await act('classrooms');
  if (!mobile) {
    await find('.atlas-map').focus();
    // Plain keys zoom the map. With Ctrl or Cmd they zoom the page.
    await page.evaluate(()=>window.addEventListener('keydown',e=>{window.lastKey=e},true));
    const zoom=()=>page.evaluate(()=>atlas.view.k),start=await zoom();
    for (const k of ['Control+=','Control+-','Control+0','Meta+=','Meta+-','Meta+0']) {
      await key(k);
      assert(!await page.evaluate(()=>lastKey.defaultPrevented),k+' must reach the browser');
      assert.equal(await zoom(),start,k+' must not zoom the map');
    }
    await key('=');
    assert(await zoom()>start);
    await key('/');
    assert(await input.evaluate(el=>el===document.activeElement));
  }
  await input.focus();
  await input.pressSequentially('Chem B-344');
  assert(await find('.atlas-overlay').isVisible(),'Typing M must not close the map');
  assert.match(await find('.atlas-result').first().innerText(),/Offline/i);
  await shot(device+'-offline-list');
  if (mobile) await entry('uw-363-rb344');
  else {
    await key('ArrowDown');
    await key('Enter');
  }
  assert.equal(await selected(),'uw-363-rb344');
  await checkCard();
  await shot(device+'-offline');
  assert.match(await find('.atlas-rooms span').innerText(),/Offline/);
  assert.equal(await find('.atlas-room-current').innerText(),'Room B344 · 146 seats');
  assert(await find('.atlas-room-current').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await act('route');
  assert.equal(await page.evaluate(()=>state.target.id),'uw-363','Offline room must route to the exterior');
  await shot(device+'-mini',find('.atlas-mini'));
  await open();
  await act('route');
  assert.equal(await page.evaluate(()=>state.target),null);
  await open();
  await list();
  await type('VAN VLECK');
  await entry('uw-482');
  await find('.atlas-rooms select').selectOption('B115');
  assert.equal(await selected(),'uw-482-rb115');
  await checkCard();
  await shot(device+'-room');
  await act('link');
  await page.waitForFunction(()=>!atlas.card.querySelector('.atlas-url').hidden||
    atlas.action('link').getAttribute('aria-label')==='Link copied');
  if (await find('.atlas-url').isVisible()) {
    assert.match(await find('.atlas-url').inputValue(),/start=uw-482-rb115/);
  }
  await act('route');
  assert.equal(await page.evaluate(()=>state.target.id),'uw-482-rb115');
  await open();
  assert.equal(await selected(),'uw-482-rb115');
  // The room picker keeps its letters but not Escape.
  await find('.atlas-rooms select').focus();
  await key('m');
  assert(await find('.atlas-overlay').isVisible(),'M in the room picker must not close the map');
  await key('Escape');
  assert(await find('.atlas-overlay').isHidden(),'Escape must close the map after picking a room');
  await open();
  await act('route');
  await open();
  await list();
  await type('Bardeen 140');
  await entry('uw-515-r140');
  assert.match(await find('.atlas-card p').textContent(),/Medical Sciences Center/);
  await act('travel');
  assert.equal(await page.evaluate(()=>window.lastTravel),'uw-515-r140');
  assert.equal(await page.evaluate(()=>state.visited.size),3);
  await open();
  await list();
  await type('Chem 344');
  assert.match(await find('.atlas-empty').innerText(),/letter before/);
  assert.equal(await find('.atlas-result').first().getAttribute('data-destination'),'uw-363-rb344');
  await type('Chem 9999');
  assert.match(await find('.atlas-empty').innerText(),/No listed room/);
  await act('clear-search');
  await act('group-food');
  await entry('test-bakery');
  await checkCard();
  assert(await find('.atlas-card [data-action=route]').isEnabled());
  await shot(device+'-store');
  await act('extra');
  assert.equal(await page.evaluate(()=>window.lastAction),'test-bakery');
  await act('dismiss');
  await list();
  await act('group-academic');
  await act('scene-labels');
  assert(await page.evaluate(()=>atlas.directory.sceneLabels));
  if (mobile) await act('hide-list');
  await page.evaluate(()=>{
    atlas.view={k:2.3,x:-343,z:207};
    atlas.request();
  });
  await shot(device+'-zoom');
  assert(await find('.atlas-site.academic:visible').count()>2);
  const pin=find('.atlas-site.academic:visible').first();
  const pinId=await pin.getAttribute('data-destination');
  if (mobile) await pin.tap(); else await pin.click();
  assert.equal(await selected(),pinId);
  await act('dismiss');
  // Buildings without room for a name are dots until somebody chooses one.
  await page.evaluate(()=>{
    atlas.view={k:.9,x:-343,z:207};
    atlas.request();
  });
  await steady();
  const dot=find('.atlas-site.compact:visible').first();
  const dotId=await dot.getAttribute('data-destination');
  if (mobile) await dot.tap(); else await dot.click();
  await steady();
  assert.equal(await selected(),dotId);
  assert(await find('.atlas-site.active:visible').evaluate(b=>!b.classList.contains('compact')),'A chosen building must not stay a dot');
  await act('dismiss');

  await page.evaluate(()=>{
    atlas.view={k:2.3,x:-343,z:207};
    atlas.setPeers([{id:'friend',name:'Oak',x:-358,z:131,yaw:40,color:'#534799'}]);
    atlas.request();
  });
  await shot(device+'-peer');
  await click('[data-peer=friend]');
  assert.equal(await page.evaluate(()=>window.peerClicked),'friend');
  await page.evaluate(()=>{
    const {x,z}=state;
    atlas.view={x,z,k:1.5};
    atlas.setPeers([{id:1,name:'Oak',x,z},{id:2,name:'Birch',x,z}]);
  });
  await steady();
  assert.equal(await find('[data-peer]:visible').count(),2,'Friends can share a spawn');
  for (const k of [.35,.51,.95,1.5,2.5]) {
    await page.evaluate(k=>{
      const {x,z}=places[0];
      atlas.view={x:x-150/k,z,k};
      atlas.setPeers([{id:1,name:'Blue Jay',x,z},{id:2,name:'Cardinal',x:x+3,z:z+1}]);
    },k);
    await steady();
    assert.deepEqual(await page.evaluate(()=>{
      const overlaps=[];
      for (const el of document.querySelectorAll('button[data-peer]:not([hidden])')) {
        const box=el.lastChild.getBoundingClientRect();
        if (!box.width) continue;
        for (const pin of document.querySelectorAll('button[data-pin]:not([hidden])')) {
          const p=pin.getBoundingClientRect();
          if (box.left<p.right&&box.right>p.left&&box.top<p.bottom&&box.bottom>p.top)
            overlaps.push([el.title,pin.dataset.pin]);
        }
      }
      return overlaps;
    }),[],'A landmark covered a friend label at zoom '+k);
  }
  await page.evaluate(()=>atlas.setPeers([]));
  assert.equal(await find('[data-peer]').count(),0);
  await list();
  await act('map-labels');
  if (mobile) await act('hide-list');
  await steady();
  assert.equal(await find('.atlas-site:visible').count(),0);
  await list();
  await act('map-labels');
  await act('group-places');
  if (mobile) await act('hide-list');
  await act('close');
  await page.evaluate(()=>{
    atlas.setDestinations([]);
    Object.assign(state,{x:41.15,z:30.75,yaw:359,mode:'walk',target:null});
  });
  await open();
  await shot(device+'-base');
  if (mobile) {
    await page.setViewportSize(size(768,375));
    await steady();
    await list();
    await type('Engineering Hall 1209');
    await shot('landscape-search');
    await entry('uw-378-r1209');
    await shot('landscape-card');
    await checkCard();
    await act('dismiss');
    await page.setViewportSize(size(320,568));
    await steady();
    await list();
    await type('comp s & st 1221');
    await entry('uw-366-r1221');
    await shot('narrow');
    await checkCard();
  } else {
    // Every building should be reachable from the roof label's real hit area.
    const audit=await page.evaluate(()=>{
      const misses=[];
      atlas.view={k:3,x:-250,z:140};
      for (const b of buildings) {
        const x=atlas.w/2+(b.labelX-atlas.view.x)*3;
        const y=atlas.h/2+(b.labelZ-atlas.view.z)*3;
        if (atlas.layer.hit(x,y)?.id!==b.id) misses.push(b.id);
      }
      // Give each roof the center of the map in turn and verify that even
      // adjacent teaching wings keep their individual captions at street scale.
      atlas.directory.group='academic';
      atlas.directory.show();
      const ctx=document.createElement('canvas').getContext('2d'),k=4.2;
      for (const b of buildings) {
        atlas.view={k,x:b.labelX,z:b.labelZ};
        const pos={x:atlas.w*.5-b.labelX*k,y:atlas.h*.5-b.labelZ*k};
        atlas.markers(ctx,pos,k,pos.x+state.x*k,pos.y+state.z*k,null);
        const button=atlas.layer.nodes.get(b.id);
        if (!button||button.hidden||button.lastChild.hidden) misses.push('caption '+b.id);
      }
      atlas.directory.group='places';
      atlas.directory.show();
      return misses;
    });
    assert.deepEqual(audit,[]);
    await page.evaluate(()=>{
      atlas.view={k:2.9,x:-350,z:189};
      atlas.request();
    });
    await steady();
    const point=await page.evaluate(()=>{
      const {left,top}=atlas.map.getBoundingClientRect();
      for (let i=0;i<40;i++) for (let j=0;j<40;j++) {
        const x=atlas.w/2+(i-20)*6,y=atlas.h/2+(j-20)*6;
        if (atlas.layer.hit(x,y)?.id==='uw-348'&&document.elementFromPoint(left+x,top+y)===atlas.map)
          return [left+x,top+y];
      }
    });
    assert(point,'Bascom roof unavailable');
    await page.mouse.click(...point);
    assert.equal(await selected(),'uw-348');
    await shot('roof-click');
  }
  await page.close();
  console.log(device,'directory controls passed');
}

try {
  if (!process.env.ONLY_MOBILE) await run(false);
  if (!process.env.ONLY_DESKTOP) await run(true);
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
