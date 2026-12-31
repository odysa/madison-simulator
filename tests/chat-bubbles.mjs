// Run with the Vite dev server. The real chat and HUD receive synthetic
// public messages and already-projected head coordinates. No WebGL or room.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';

const url=process.env.URL||'http://127.0.0.1:5174/';
const out=process.env.CHAT_SHOTS;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl']});
const errors=[];
const fixture=`
import '/src/style.css';
import '/src/hud.css';
import '/src/activities.css';
import '/src/panels.css';
import '/src/atlas.css';
import '/src/room-ui.css';
import '/src/drone.css';
import '/src/gestures.css';
import {SailingPanel} from '/src/sailing-panel.js';
import '/src/indoors.css';
import {decorate,$} from '/src/interface.js';
import {WorldChat} from '/src/world-chat.js';
decorate();
document.body.classList.add('playing','still');
$('#title').hidden=true;
$('#game').style.background='url(/art/terrace.webp) center/cover';
$('#hud').hidden=false;
$('#map-thumb').insertAdjacentHTML('afterbegin','<span class="atlas-mini"></span>');
$('#visited').textContent='4 / 17 visited';
new SailingPanel({hud:$('#hud'),player:{sail:{}}});
$('#hud').insertAdjacentHTML('beforeend','<div id="door-actions"><button id="door" hidden><span>Enter</span></button><button class="market-visit" hidden><small>Order</small></button></div>');
$('#wind-reading').textContent='11 kn WSW';
$('#sail-depth').textContent='Approx. 8 m';
$('#tools [data-do=options]').hidden=true;
$('#tools [data-do=pause]').hidden=$('#tools [data-do=friends]').hidden=false;
const room=window.room={public:true,status:'live',seat:2,peers:new Map(),chat(text){this.sent=text;return true}};
for(const seat of [1,3,4,5])room.peers.set(String(seat),{seat});
const chat=window.chat=new WorldChat(room);
$('#tools [data-do=chat]').onclick=()=>chat.mount();
window.anchor=(id='3',x=Math.round(innerWidth*.58),y=Math.round(innerHeight*.51))=>{
  const label=$('.friend-label')||document.createElement('span');
  label.className='friend-label';
  label.textContent='Mei';
  label.style.setProperty('--friend','#f4ad3e');
  label.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)';
  $('#hud').append(label);
  chat.project([{id,x,y,half:33}])
};
window.say=(from,chat,name)=>room.onChat({from,chat,name});
window.ready=true;
`;

async function exercise(touch){
  const page=await browser.newPage({isMobile:touch,hasTouch:touch,viewport:{width:1280,height:720}});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  await page.routeWebSocket(u=>u.protocol==='ws:',ws=>{if(ws.url().includes('/api/'))errors.push('unexpected room connection')});
  await page.route(u=>u.pathname==='/src/main.js',r=>r.fulfill({body:fixture,contentType:'application/javascript'}));
  await page.clock.install();
  await page.goto(url);
  await page.waitForFunction(()=>window.ready);
  await page.evaluate(()=>document.fonts.ready);
  const shot=async name=>{if(out)await page.screenshot({path:out+'/'+name+'.jpg',quality:94})};
  const feed=page.locator('#chat-preview'),badge=page.locator('#tools .chat-count');
  const checkIcon=async()=>{
    const [button,icon]=await page.locator('#tools [data-do=chat]').evaluate(el=>
      [el,el.querySelector('svg')].map(node=>{
        const r=node.getBoundingClientRect();
        return [r.x+r.width/2,r.y+r.height/2]
      }));
    assert(icon.every((v,i)=>Math.abs(v-button[i])<.5),
      `chat icon at ${icon} is off center in button at ${button}`)
  };
  const bubble=page.locator('.chat-bubble.shown'),rows=page.locator('#chat-preview li');
  const sizes=touch?[[320,480],[320,568],[375,667],[390,844],[430,932],[768,1024],[844,390],[667,375],[512,330],[568,320]]:
    [[747,574],[965,650],[1280,720],[1440,900]];
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>chat.hud.read());
    await checkIcon();
    const fits=await page.evaluate(()=>{
      chat.mount();
      const r=chat.view.getBoundingClientRect(),stick=document.querySelector('#stick').getBoundingClientRect();
      const modes=document.querySelector('#hud .modes').getBoundingClientRect();
      const fits=r.bottom<=modes.top&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
        (r.left>=stick.right||r.bottom<=stick.top)&&chat.view.scrollWidth<=chat.view.clientWidth+1;
      chat.close();
      return fits
    });
    assert(fits,'Chat obscures controls at '+width+'x'+height);
    await page.evaluate(()=>{
      anchor();
      say(9,'Anyone biking to Picnic Point?');
      say(4,'I’m at the red chairs.','Sam');
      say(3,'Meet by the water?','Mei');
    });
    // The clock above is simulated, so two of its frames can pass before the
    // browser draws. The bubble is placed only when it does, and goes after
    // 6.8 seconds. If none comes, the check below names the window's size.
    await bubble.waitFor({timeout:6000}).catch(()=>{});
    await checkIcon();
    const issues=await page.evaluate(()=>{
      const box=s=>document.querySelector(s)?.getBoundingClientRect();
      const clash=(a,b)=>b?.width&&b.height&&a.right>b.left+.5&&b.right>a.left+.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
      const problems=[],feed=box('#chat-preview'),bubble=box('.chat-bubble.shown');
      const anchors=['#map-thumb','#tools','#stick','#run-button','#jump-button','#view-button','#hud .modes','.shortcuts','#drone-button'];
      for(const s of anchors)if(clash(feed,box(s)))problems.push('feed overlaps '+s);
      if(feed.left<0||feed.right>innerWidth||feed.top<0||feed.bottom>innerHeight)problems.push('off screen');
      if(!bubble||clash(bubble,feed)||clash(bubble,box('.friend-label')))problems.push('speech missing or covered');
      const doors=document.querySelector('#door-actions'),hud=document.querySelector('#hud');
      const check=s=>{
        const preview=box('#chat-preview');
        for(const other of ['#map-thumb','#stick','#run-button',s]){
          if(clash(preview,box(other))){
            const b=box(other);
            problems.push(s+' feed y '+preview.top+'..'+preview.bottom+' overlaps '+other+' y '+b.top+'..'+b.bottom)
          }
        }
      };
      doors.className='joint';
      for(const b of doors.children)b.hidden=false;
      check('#door-actions');
      doors.className='';
      for(const b of doors.children)b.hidden=true;
      hud.classList.add('sail');
      check('#sail-panel');
      hud.classList.remove('sail');
      return problems
    });
    if(issues.length)errors.push(width+'x'+height+' '+issues.join(', '));
    if([1280,390,844,568].includes(width))await shot('chat-'+width)
  }
  assert.equal(await rows.count(),3);
  assert.equal(await badge.textContent(),'3');
  await page.evaluate(()=>say(4,'🌊'.repeat(150),'林'.repeat(20)));
  assert(await feed.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'an unbroken name or message escaped');
  assert.equal(await badge.textContent(),'4');
  await page.locator('.chat-close').click();
  assert(await feed.isVisible());
  assert.equal(await rows.count(),0);
  assert(await badge.isVisible());
  await page.evaluate(()=>say(3,'<em>您好 🌊</em>','Mei'));
  await bubble.waitFor();
  assert.equal(await bubble.textContent(),'<em>您好 🌊</em>');
  assert.equal(await page.locator('#hud em').count(),0);
  // Pressing the message itself opens the chat beside the game.
  const rect=await rows.last().boundingBox();
  const point=[rect.x+rect.width*.55,rect.y+rect.height/2];
  if(touch)await page.touchscreen.tap(...point);else await page.mouse.click(...point);
  await page.locator('#world-message:focus').waitFor();
  assert(!await badge.isVisible());
  assert.equal(await page.locator('#panel[open]').count(),0);
  const dock=await page.locator('#world-chat').boundingBox();
  assert(dock.x+dock.width<640&&dock.height<=350);
  const log=page.locator('#world-chat-log');
  assert.equal(await log.locator('li:last-child strong').textContent(),'Mei');
  if(!touch){
    await page.evaluate(()=>{for(let i=0;i<12;i++)say(3,'叫李什么的','巧克力当饭后dessert')});
    const visible=await log.evaluate(el=>{
      const {top,bottom}=el.getBoundingClientRect();
      return [...el.children].filter(row=>{
        const b=row.getBoundingClientRect();
        return b.top>=top-1&&b.bottom<=bottom+1
      }).length
    });
    assert(visible>=12,'Expected twelve complete short messages on desktop, got '+visible);
    await log.evaluate(el=>el.scrollTop=0);
    await page.evaluate(()=>say(3,'complicated','巧克力牛奶享受者'));
    assert.equal(await log.evaluate(el=>el.scrollTop),0);
    await log.evaluate(el=>el.scrollTop=el.scrollHeight)
  }
  await log.locator('li:last-child button').click();
  await page.evaluate(()=>{say(3,'blocked','Mei');chat.close()});
  assert(await feed.isVisible());
  assert.equal(await page.locator('[data-sender="3"]').count(),0);
  await page.evaluate(()=>{
    say(2,'Anyone home?');
    chat.project([{id:'2',x:Math.round(innerWidth*.65),y:180,self:true}])
  });
  await bubble.waitFor();
  assert.equal(await bubble.textContent(),'Anyone home?');
  assert(!await badge.isVisible());
  if(touch){await page.close();return}
  await page.evaluate(()=>{
    chat.project([]);
    say(7,'From across campus','Mei')
  });
  assert.equal(await bubble.count(),0);
  assert.equal(await badge.textContent(),'1');
  await page.locator('.chat-open').press('Enter');
  await page.locator('#world-message:focus').waitFor();
  await page.fill('#world-message','Nice day');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>room.sent),'Nice day');
  await page.evaluate(()=>say(2,'Nice day'));
  assert.equal(await page.inputValue('#world-message'),'');
  await page.locator('.chat-exit').click();
  assert.equal(await rows.last().locator('bdi').textContent(),'Nice day');
  assert(await feed.isVisible());
  await page.evaluate(()=>{
    chat.close();
    say(1,'The Union is on your right','Ari');
    say(4,'Over here by the steps','Ari');
    chat.project([{id:'1',x:503,y:346,half:33},{id:'4',x:631,y:345,half:33}])
  });
  await page.waitForFunction(()=>document.querySelectorAll('.chat-bubble.shown').length===2);
  const tails=await bubble.evaluateAll(nodes=>nodes.map(node=>{
    const box=node.getBoundingClientRect();
    return {id:node.dataset.sender,x:box.left+parseFloat(node.style.getPropertyValue('--tail')),left:box.left,right:box.right}
  }));
  assert.equal(tails[0].x,503);
  assert.equal(tails[1].x,631);
  assert(tails[0].right+3<tails[1].left,'nearby speakers collided');
  await page.evaluate(()=>{
    say(1,'湖'.repeat(160),'Nora');
    anchor('1',85,280)
  });
  await page.locator('.chat-bubble.shown[data-sender="1"]').waitFor();
  assert.match(await bubble.textContent(),/^湖{85}…$/);
  assert(await bubble.evaluate(el=>el.getBoundingClientRect().left>=8));
  assert.equal(await log.locator('bdi').last().textContent(),'湖'.repeat(160));
  await page.evaluate(()=>anchor('5',85,280));
  assert.equal(await bubble.count(),0,'another seat inherited a message');
  await page.evaluate(()=>{
    room.peers.delete('1');chat.sync();
    room.peers.set('1',{seat:1});anchor('1',85,280)
  });
  assert.equal(await bubble.count(),0,'a returning seat inherited a message');
  await page.evaluate(()=>{
    say(1,'Welcome back!');document.getElementById('photo').hidden=false
  });
  assert(!await feed.isVisible());
  assert(!await bubble.isVisible());
  await page.evaluate(()=>document.getElementById('photo').hidden=true);
  await page.clock.fastForward(10000);
  assert.equal(await rows.count(),3);
  assert(await feed.isVisible());
  assert.equal(await page.locator('.chat-bubble').count(),0);
  assert(await badge.isVisible());
  await page.evaluate(()=>{for(let i=0;i<110;i++)say(4,'Hello '+i)});
  assert.equal(await page.locator('#world-chat-log li').count(),50);
  assert.equal(await rows.count(),3);
  assert.equal(await badge.textContent(),'99+');
  await page.evaluate(()=>{room.status='reconnecting';chat.sync()});
  assert.equal(await rows.count(),0);
  assert.equal(await page.locator('#world-chat-log li,.chat-bubble').count(),0);
  assert(!await badge.isVisible());
  await page.evaluate(()=>{room.status='live';room.seat=12;chat.sync();say(3,'Hello again');anchor()});
  await bubble.waitFor();
  await page.evaluate(()=>chat.dispose());
  assert.equal(await page.locator('#chat-preview,#chat-bubbles,.chat-count').count(),0);
  assert(!await page.locator('#tools [data-do=chat]').isVisible());
  assert(await page.evaluate(()=>room.onChat===null));
  await page.close()
}
try{
  await exercise(false);await exercise(true);
  assert.deepEqual(errors,[]);
  console.log('Public chat projections, previews, unread counts, mute, re-entry, timers, cleanup and 14 HUD sizes passed.')
}finally{await browser.close()}
