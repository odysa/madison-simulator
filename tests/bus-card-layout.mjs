// The card at a bus stop in the real HUD, with the real chat, voice buttons and
// Prop Hunt card and the stored timetable, without WebGL. It must not cover anything that a visitor needs.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync} from 'node:fs';
const url=process.env.URL||'http://127.0.0.1:5174/',out=process.env.OUT;
const sizes=[[375,812],[812,375],[768,1024],[1280,720],[390,844],[844,390],[430,932],
  [360,740],[667,375],[740,360],[740,470],[1024,500],[1280,539],[1024,768],[990,650],[1366,600],[1366,768],[1440,900]];
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--no-sandbox','--disable-webgl','--disable-gpu','--disable-dev-shm-usage']});
if(out)mkdirSync(out,{recursive:true});
// Where a small window has no room for the card beside chat or route bar.
const small=(w,h,what)=>{
  const chat=what.includes('chat'),nav=what.includes('nav'),room=/idle|lobby|over/.test(what);
  // The hint goes after seven seconds.
  if(what.includes('hint')&&(w>h?h<=390:chat&&w<665))return true;
  if(room&&w>665&&(chat&&h<680||h<540&&what.includes('hint')))return true;
  return w<h?w<665&&h<730&&chat:h<540?w<790?chat||nav:chat&&(w<850||what!=='chat'):
    h<680&&chat&&nav
};
const errors=[],problems=[];let count=0;
try{
  // A class day, a holiday, and a break after the last printed date: the longest texts.
  for(const day of [['bus-class','2027-01-20'],['bus-holiday','2027-01-18'],['bus-break','2027-07-13']])for(const touch of [true,false]){
    const page=await browser.newPage({hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(day=>{window.requestIdleCallback=()=>0;window.day=day},day);
    await page.routeWebSocket(/.*/,()=>{});
    await page.goto(url);await page.waitForSelector('#where svg');
    await page.addStyleTag({content:'#hint{transition:none!important}'});
    await page.evaluate(async touch=>{
      const [{WorldChat},{StopCard},{network},{readPlan},{unpack},{VoiceHUD},{PropHunt}]=await Promise.all(
        ['world-chat','bus-board','bus-net','bus-plan','geo','voice-ui','prop-hunt'].map(n=>import('/src/'+n+'.js')));
      const words=async n=>JSON.parse(new TextDecoder().decode(await unpack(n)));
      const $=q=>document.querySelector(q),hud=$('#hud');
      $('#title').hidden=true;hud.hidden=false;$('#speed').hidden=false;
      for(const what of ['pause','friends','chat'])$('#tools [data-do='+what+']').hidden=false;
      document.body.classList.add('playing','still');
      $('#hint').innerHTML=touch?'Drag the stick to move · Swipe to look':
        '<span><kbd>WASD</kbd> Move</span><span>Drag to look</span><span><kbd>H</kbd> Controls</span>';
      const mini=document.createElement('canvas');mini.className='atlas-mini';$('#map-thumb').prepend(mini);
      $('#visited').textContent='12 / 17 visited';$('#area').textContent='Memorial Union Terrace';
      $('#nav-info').textContent='Materials Science and Engineering Building · 1.3 km';
      const chat=new WorldChat({status:'live',seat:1,peers:new Map()});
      const net=network(await words('bus-lines'),await words('bus-times'));
      const plan=readPlan(await unpack(day[0]),net),card=new StopCard(net);
      // What Public Campus shows as well. ptt has the widest voice buttons.
      const voice={active:true,mode:'ptt',preferredMode:'ptt'},room={status:'live',id:'1'};
      const talk=new VoiceHUD(voice,hud),hunt=Object.assign(Object.create(PropHunt.prototype),
        {friends:{hud,room,game:{state:{x:0,z:0,mode:'walk'}}}});
      let step=0;
      window.bus={net,plan,card,
        // phase: of a round of Prop Hunt, joined: the visitor plays along
        room(phase,joined){
          voice.active=!!phase;talk.render();
          room.hunt=phase&&{phase,x:0,z:0,seconds:119,seeker:0,
            players:{...joined&&{1:0},...Object.fromEntries(Array.from({length:11},(_,i)=>[i+2,1]))}};
          hunt.render()
        },
        // Two updates half a second apart, d metres from each other.
        at(id,second,d=0,near=[]){
          const o=net.stop.get(id);step=1-step;second+=step*.5;
          for(const k of [0,1])card.update({x:o.x+2+k*d,z:o.z},
            {clock:{date:day[1],second:second+k*.5},duties:plan.duties,near});
          return !card.card.hidden&&card.card.getBoundingClientRect().height>0
        },
        talk(){for(let i=2;i<=6;i++)chat.receive({from:i,chat:'Can I play the next round?'})}
      };
      window.press=mode=>{for(const b of document.querySelectorAll('#hud .modes button'))
        b.setAttribute('aria-pressed',b.dataset.do===mode)};
      press('walk');await document.fonts.ready;
      for(let i=0;i<100&&getComputedStyle(card.card).position!=='absolute';i++)
        await new Promise(r=>setTimeout(r,50))
    },touch);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      // Five buses, the longest names, and a night without buses.
      for(const [id,second] of [['0432',43200],['2502',60000],['0010',99600]])
      for(const what of ['','nav','chat','nav chat','hint','hint chat','hint nav',
        'idle','idle nav','idle chat','idle hint','lobby','lobby chat','over']){
        const found=await page.evaluate(([id,second,what,small])=>{
          const $=q=>document.querySelector(q),list=[],has=k=>what.includes(k);
          $('#nav').hidden=!has('nav');$('#hint').classList.toggle('visible',has('hint'));
          bus.room(['idle','lobby','over'].find(has));
          if(has('chat'))bus.talk();$('#chat-preview').hidden=!has('chat');
          const seen=bus.at(id,second),card=$('#bus-card');
          if(!seen)return small?[]:['not to be seen'];
          const box=o=>o.getBoundingClientRect(),r=box(card);
          if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)list.push('leaves the screen');
          for(const o of card.querySelectorAll('*'))if(o.scrollWidth>o.clientWidth+1&&o.clientWidth||
            box(o).right>r.right)list.push('text spills: '+o.textContent);
          for(const o of document.querySelectorAll('#hud button,#map-thumb,#nav,#compass,#speed,#tools,#stick,'+
            '#chat-preview,.location,.shortcuts,#hud .modes,#hint,#prop-hunt')){
            const q=box(o),v=getComputedStyle(o);if(!q.width||v.visibility==='hidden'||v.opacity==='0')continue;
            if(q.left<r.right&&q.right>r.left&&q.top<r.bottom&&q.bottom>r.top)
              list.push('covers '+(o.id||o.dataset.do||o.className))
          }
          return list
        },[id,second,what,small(width,height,what)]);
        count++;
        if(found.length)problems.push([day[0],width,height,touch?'touch':'mouse',id,what,...new Set(found)].join(' '));
        if(out&&(what===''||what==='nav chat')&&sizes.findIndex(o=>o[0]===width&&o[1]===height)<4)
          await page.screenshot({path:`${out}/${width}-${touch?'touch':'mouse'}-${id}-${what.replace(' ','-')}.jpg`,quality:80})
      }
    }
    await page.setViewportSize({width:1280,height:720});
    const rules=await page.evaluate(()=>{
      const $=q=>document.querySelector(q),hud=$('#hud'),got={},noon=43200;
      const shown=(...a)=>bus.at('0010',noon,...a);
      $('#nav').hidden=true;$('#chat-preview').hidden=true;
      for(const name of ['inside','flying','fishing','sail','kayak']){
        hud.classList.add(name);got[name]=shown();hud.classList.remove(name)
      }
      $('#photo').hidden=false;got.photo=shown();$('#photo').hidden=true;
      const dialog=document.createElement('dialog');document.body.append(dialog);
      dialog.showModal();got.dialog=shown();dialog.remove();
      hud.hidden=true;got.hud=shown();hud.hidden=false;
      for(const mode of ['walk','bike','recumbent'])
        {press(mode);got[mode]=shown(3)}                     // 6 m/s
      press('');got.standing=shown();got.driving=shown(3);press('walk');
      got.far=(()=>{const {x,z}=bus.net.stop.get('0010');
        bus.card.update({x:x+60,z:z-90},{clock:{date:day[1],second:noon+9},duties:bus.plan.duties});
        return !bus.card.card.hidden})();
      const {x,z}=bus.net.stop.get('0010'),here={x:x+2,z};
      bus.card.update(here,{clock:{date:day[1],second:noon+12},duties:[]});
      got.empty=!bus.card.card.hidden;
      return got
    });
    assert.deepEqual(rules,{inside:false,flying:false,fishing:false,sail:false,kayak:false,photo:false,
      dialog:false,hud:false,walk:true,bike:true,recumbent:true,standing:true,driving:false,far:false,empty:false});
    // A screen reader hears the stop once, and each bus that opens its doors.
    const voice=await page.evaluate(()=>{
      const {x,z}=bus.net.stop.get('0010'),said=[];let last='';
      const v=document.querySelector('#bus-voice');
      const go=(second,far=0)=>{
        bus.card.update({x:x+2+far,z},{clock:{date:day[1],second},duties:bus.plan.duties});
        if(v.textContent&&v.textContent!==last)said.push(v.textContent);last=v.textContent
      };
      go(35000,100);
      for(let t=35040;t<36000;t+=.5)go(t);
      return {said,role:v.getAttribute('role'),focus:bus.card.card.querySelectorAll('a,button,input,[tabindex]').length,
        clicks:getComputedStyle(bus.card.card).pointerEvents,label:bus.card.card.getAttribute('aria-label')}
    });
    if(out)console.log(voice.said.join('\n'));
    assert.match(voice.said[0],/^Langdon at N Park\. 80 to /);
    assert(voice.said.length>2&&voice.said.length<9,'not chatty: '+voice.said.length);
    assert(voice.said.slice(1).every(t=>/^80 to .*: Here now/.test(t)));
    assert.deepEqual([voice.role,voice.focus,voice.clicks,voice.label],['status',0,'none','Bus stop']);
    await page.close()
  }
  if(problems.length)console.log(problems.join('\n'));
  assert.deepEqual(problems,[]);assert.deepEqual(errors,[]);
  console.log(`bus card: ${count} layouts in ${sizes.length} sizes, clear of the HUD`)
}finally{await browser.close()}
