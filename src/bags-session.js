import {turnMenu} from './turn-menu.js';
import './bags-session.css';
import {icon} from './interface.js';
import {BagGame,BOARD,aim,clamp,drift,flight,pitch,value} from './bags-sim.js';
import {BagsView} from './bags-view.js';
export {BAGS_SPOT} from './bags-sim.js';

const modes={cpu:'Vs. computer',pair:'Two players',solo:'Solo practice'};
const button=(key,title,body)=>`<button data-bags="${key}" title="${title}" aria-label="${title}">${body}</button>`;
const mark=i=>`<i aria-hidden="true" class="bag-mark bag-side-${i}"></i>`;
const centerIcon=`<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"
  fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
  <circle cx="12" cy="12" r="8"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>
  <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>`;
const score=i=>`<div class="bag-side bag-side-${i}">${mark(i)}<div><b></b><div class="bag-pips"></div></div><strong></strong></div>`;
const arrow=(high=false)=>`<svg width="25" height="17" viewBox="0 0 25 17" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" aria-hidden="true">
  <path d="${high?'M2 14Q12 -10 22 14 M16 14H22V8':'M2 14Q10 4 22 13M17 15l5-2-2-5'}"/></svg>`;
const html=`
 <div class="bag-page">
  <header>
   <div class="bag-title">${button('leave','Back to Alumni Park',icon('ChevronLeft',21))}
     <div><small>Alumni Park</small><h1 id="bag-name">Cornhole</h1></div></div>
   <div class="bag-score">${score(0)}${score(1)}</div>
   <div class="bag-menu">
    ${button('mode','Choose a game or restart','<span></span>'+icon('ChevronDown',16))}
    ${button('help','How to play',icon('CircleHelp',21))}
   </div>
  </header>
  <div class="bag-field" tabindex="0" aria-label="Cornhole board" role="application" aria-describedby="bag-keys bag-aim">
    <svg class="bag-line" aria-hidden="true"><path/><path/></svg>
    <div class="bag-marker" aria-hidden="true"></div>
  </div>
  <div class="bag-call" aria-hidden="true" hidden></div>
  <div class="bag-sr" id="bag-keys">Arrows aim, Shift for smaller steps. C centers on the hole. L changes the throw. Space tosses. Escape leaves.</div>
  <div class="bag-sr" id="bag-aim" aria-live="polite"></div>
  <footer>
    <div class="bag-now"><strong role="status"></strong><span></span></div>
    <div class="bag-controls">
      <div class="bag-breeze"><small>Drift</small><b></b></div>
      <div class="bag-styles" role="group" aria-label="Throw style">
        ${button('slide','Slide along the board',arrow()+'Slide')}
        ${button('lob','Lob over other bags',arrow(true)+'Lob')}
      </div>
      ${button('center','Aim at the hole (C)',centerIcon)}
      <button data-bags="toss" aria-keyshortcuts="Space">Toss <kbd>Space</kbd></button>
    </div>
  </footer>
 </div>
 <div class="bag-shade" hidden>
   <section role="dialog" aria-modal="true" aria-labelledby="bag-heading">
    ${button('resume','Back to the game',icon('X'))}
    <small>Alumni Park</small>
    <h2 id="bag-heading"></h2>
    <div class="bag-copy"></div>
   </section>
 </div>`;
const how=`
  <p><b>Take turns.</b> Each side has four bags. Land on the board for one point or sink a bag for three. A bag on the ground scores zero.</p>
  <p><b>Aim the ring.</b> Tap the board or drag to aim. The crosshair button centers the ring on the hole. If the breeze carries a bag right, aim a little left.</p>
  <p><b>Choose a throw.</b> Slide into another bag to push it. Lob over a blocker to land softly. You can knock in a rival’s bag, too.</p>
  <p><b>Finish.</b> Only the final positions count. Equal points cancel. Win by the difference, or play one bag each to break a tie. Solo players aim for 12.</p>
  <p><b>Keyboard.</b> Arrows aim. Hold Shift to fine-tune. Press C to center, L to swap throws, Space to toss and Esc to go back.</p>`;

function personal(n=0){
  const key='madverse.bags.solo';
  try{
    const v=Number(localStorage.getItem(key));
    const best=Number.isInteger(v)&&v>0&&v<=12?v:0;
    if(n>best)localStorage.setItem(key,String(n));
    return Math.max(n,best)
  }catch{return n}
}

// Cloth, settling kernels and the plywood thud, through the game's
// existing audio context. No downloads or additional background loops.
function impact(audio,kind){
  const a=audio?.ctx;
  if(!audio?.enabled||!a||a.state!=='running'||document.hidden)return;
  const land=kind==='land',swish=kind==='throw',drop=kind==='in';
  const n=Math.ceil(a.sampleRate*(drop?.32:.208));
  const b=a.createBuffer(1,n,a.sampleRate),v=b.getChannelData(0);
  let last=0;
  for(let i=0;i<n;i++){
    const t=i/a.sampleRate,noise=Math.random()*2-1;
    last+=(noise-last)*(swish?.048:.32);
    const d=t-(drop?.109:0);
    const knock=d<=0||swish?0:(land?.25:.132)*Math.exp(-d*27)*
      (Math.sin(d*734)+.57*Math.sin(d*1231)+.723*last);
    v[i]=knock+last*(swish?.143:.201)*Math.sin(Math.PI*i/n)*Math.exp(-t*(swish?7:12))
  }
  const source=a.createBufferSource();source.buffer=b;
  source.connect(audio.mix||a.destination);source.start()
}
const cm=d=>Math.round(d*100);
const name=(g,i)=>g.mode==='pair'?'Player '+(i+1):i?'Computer':'You';
function bonus(g){
  // A bag already on the board can tip in or fall off during either turn.
  const {side,extra,other}=g.outcome;
  const delta=(i,v)=>v?name(g,i)+(v<0?' −':' +')+Math.abs(v):'';
  return [delta(side,extra),delta(1-side,other)].filter(Boolean).join(' · ')
}

export class BagsSession{
  constructor({game,room,audio,leave,mute,reduce=()=>false}){
    this.room=room;
    Object.assign(this,{game,audio,leave,mute,reduce});
    this.reset('cpu')
  }
  reset(mode='cpu',tie=false,seed){
    this.sim=new BagGame(mode,seed);
    this.previousBest=this.sim.solo?personal():0;
    if(tie)this.sim.reset(true);
    this.sim.onEvent=(type)=>impact(this.audio,type);
    this.targets=[aim(),aim()];
    this.plan=null;this.after=1;this.drag=null;
    this.panel=null;
    if(this.root)this.dismiss()
  }
  get target(){return this.targets[this.sim.turn]}
  get ready(){
    const g=this.sim;
    return !!this.root&&!g.playing&&!g.cpu&&!g.finished&&this.after>=1&&!this.panel
  }
  open(){
    if(this.root)return;
    const root=this.root=document.createElement('dialog');
    root.id='bags';root.setAttribute('aria-labelledby','bag-name');root.innerHTML=html;
    const $=q=>root.querySelector(q);
    this.btn=id=>$('[data-bags="'+id+'"]');
    this.page=$('.bag-page');this.field=$('.bag-field');this.header=$('header');this.footer=$('footer');
    this.marker=$('.bag-marker');this.line=$('.bag-line');this.call=$('.bag-call');
    this.words=$('#bag-aim');this.shade=$('.bag-shade');this.copy=$('.bag-copy');this.heading=$('h2');
    this.score=$('.bag-score');this.status=$('.bag-now strong');this.tip=$('.bag-now span');
    this.side=[...this.score.children];this.breeze=$('.bag-breeze b');
    root.addEventListener('cancel',e=>{e.preventDefault();this.back()});
    root.addEventListener('close',()=>{if(this.root===root)this.close()});
    root.addEventListener('click',e=>this.action(e.target.closest('button')?.dataset.bags));
    root.addEventListener('keydown',e=>this.key(e));
    this.field.onpointerdown=e=>{
      if(!this.ready||this.drag||e.button!==0)return;
      this.field.focus({preventScroll:true});
      this.field.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId};
      this.point(e)
    };
    this.field.onpointermove=e=>{if(e.pointerId===this.drag?.id)this.point(e)};
    this.field.onlostpointercapture=e=>{if(e.pointerId===this.drag?.id)this.drag=null};
    this.field.oncontextmenu=e=>e.preventDefault();
    document.body.append(root);root.showModal();
    this.match=turnMenu(this,'bags',this.room?.(),seed=>this.reset('pair',false,seed),([x,p,loft],caughtUp)=>{
      this.targets[this.sim.bags.at(-1).side]=aim(x,p,loft);
      this.after=caughtUp?1:0;this.drag=this.plan=null;
      this.last=performance.now();this.refresh();this.draw()
    });
    this.view=new BagsView(this.game);
    this.events=new AbortController();
    const {signal}=this.events;
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now();
      if(!document.hidden)this.draw()
    },{signal});
    this.observer=new ResizeObserver(()=>{
      if(this.root===root){
        this.view.resize(this.header,this.footer);
        this.draw()
      }
    });
    for(const el of [root,this.header,this.footer])this.observer.observe(el);
    this.field.focus({preventScroll:true});
    this.refresh();
    this.view.resize(this.header,this.footer);
    this.last=performance.now();
    if(this.sim.finished&&this.after>=1)this.show('result');
    this.draw()
  }
  close(resume=true){
    this.match?.close();
    this.match=null;
    if(!this.root)return;
    const root=this.root;
    this.root=null;this.panel=null;this.drag=null;
    this.events?.abort();this.observer?.disconnect();
    cancelAnimationFrame(this.frame);this.frame=0;
    this.view?.dispose();this.view=null;
    root.close();root.remove();
    for(const prop of ['page','field','header','footer','marker','line','call','words','shade','copy','heading',
      'score','status','tip','side','breeze','btn','events','observer'])this[prop]=null;
    if(resume)this.leave()
  }
  point(e){
    if(!this.ready||!this.view.half)return;
    this.set(this.view.pick(e.clientX,e.clientY,this.target.loft))
  }
  frameAim(){
    // A phone may rotate between turns. Recheck the player's previous
    // aim after the lens changes, even if they haven't dragged yet.
    const v=this.view,t=this.target;
    if(!v.half)return;
    const p=v.project(t.x,t.p),pad=clamp(.024*v.height,12.5,22.5)+2;
    const x=clamp(p.x,pad,v.width-pad);
    if(x!==p.x){
      this.targets[this.sim.turn]=v.pick(x,p.y,t.loft);
      return true
    }
  }
  set(next){
    this.targets[this.sim.turn]=next;
    this.frameAim();
    this.refresh();this.draw()
  }
  key(e){
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    const k=e.code;
    if(k==='Escape'){e.preventDefault();if(!e.repeat)this.back();return}
    if(this.panel)return;
    if(k==='KeyH'){e.preventDefault();this.show('help');return}
    if(!this.ready)return;
    const {x,p,loft}=this.target;
    const s=e.shiftKey?.006:.027;
    if(k.startsWith('Arrow')){
      e.preventDefault();
      this.set(aim(x+(k==='ArrowRight'?s:k==='ArrowLeft'?-s:0),p+(k==='ArrowUp'?s:k==='ArrowDown'?-s:0),loft))
    }else if(k==='KeyC'||k==='KeyL'){
      e.preventDefault();if(!e.repeat)this.action(k==='KeyC'?'center':loft?'slide':'lob')
    }else if((k==='Space'||k==='Enter')&&e.target===this.field){
      e.preventDefault();if(!e.repeat)this.action('toss')
    }
  }
  back(){
    if(this.panel&&this.panel!=='result')this.dismiss();
    else this.close()
  }
  dismiss(){
    this.panel=null;this.shade.hidden=true;this.page.inert=false;
    this.field.focus({preventScroll:true});
    this.last=performance.now();
    if(this.sim.finished&&this.after>=1)this.show('result');
    else{this.refresh();this.draw()}
  }
  show(kind){
    this.panel=kind;this.drag=null;
    this.page.inert=true;this.shade.hidden=false;
    const g=this.sim,mode=g.mode;
    let title,body,first;
    if(kind==='mode'){
      title='Choose a game';
      const best=personal();
      const solo=best&&best<12?'Four bags to beat your best of '+best+'.':'Sink four bags for a perfect 12.';
      body=Object.entries(modes).map(([key,label],i)=>
        `<button data-bags="${key}">${icon(['Gamepad2','UsersRound','UserRound'][i])}<span>${label}<em>${[
          'Four bags each. You throw first.','Pass this device after each toss.',solo][i]}</em></span>${icon('ChevronRight',16)}</button>`).join('')+
          (g.bags.length&&!g.finished?'<p>Choosing a game starts a fresh round.</p>':'')+
          (this.mute?`<button data-bags="mute">${icon(this.audio?.enabled?'Volume2':'VolumeX')}${this.audio?.enabled?'Mute sound':'Turn on sound'}</button>`:'');
      first='resume'
    }else if(kind==='help'){
      title='How to play';body=how;first='resume'
    }else{
      const tie=!g.solo&&g.winner===null;
      if(g.solo)title=g.points[0]===12?'Perfect round!':g.points[0]+' out of 12';
      else if(tie)title='All tied up';
      else title=name(g,g.winner)+(mode==='cpu'&&!g.winner?' win!':' wins!');
      const desc=g.solo?(g.points[0]>this.previousBest?'New personal best!':'Personal best · '+personal()+' of 12'):
        tie?'Equal points cancel. Each side gets one more bag.':
          'After cancellation, the margin is '+g.margin+(g.margin===1?' point.':' points.');
      body='<div class="bag-totals">'+this.score.innerHTML+'</div><p>'+desc+'</p>'+
        '<button class="bag-again" data-bags="'+(tie?'tie':mode)+'">'+icon('RotateCcw',18)+
          (tie?'Play tiebreak':'Play again')+'</button><button data-bags="mode">Choose a game</button>'+
        '<button data-bags="leave">Back to Alumni Park</button>';
      first=tie?'tie':mode
    }
    this.btn('resume').hidden=kind==='result';
    this.heading.textContent=title;this.copy.innerHTML=body;
    this.shade.querySelector('section').scrollTop=0;
    if(kind!=='help')this.match?.menu(this.copy);
    this.btn(first).focus({preventScroll:true})
  }
  action(key){
    if(!key)return;
    if(key==='leave'){this.close();return}
    if(key==='resume'){this.dismiss();return}
    if(key==='mode'||key==='help'){this.show(key);return}
    if(key==='mute'){this.mute?.();this.show('mode');this.btn('mute').focus();return}
    if(key==='tie'||Object.hasOwn(modes,key)){
      this.match?.end();
      this.reset(key==='tie'?this.sim.mode:key,key==='tie');return
    }
    if(!this.ready)return;
    this.field.focus({preventScroll:true});
    const {x,p,loft}=this.target;
    if(key==='toss')this.throw();
    else if(key==='center')this.set(aim(0,BOARD.hole,loft));
    else this.set(aim(x,p,key==='lob'))
  }
  throw(){
    if(this.match?.host){
      const {x,p,loft}=this.target;
      return this.match.submit([x,p,+loft])
    }
    if(!this.sim.toss(this.target))return;
    this.drag=null;this.after=0;this.plan=null;
    this.last=performance.now();
    this.refresh();this.draw()
  }
  refresh(){
    const g=this.sim;
    const inFlight=g.playing||this.after<1;
    const shot=inFlight&&g.bags.at(-1),t=shot||this.target;
    const active=shot?shot.side:g.turn;
    const result=inFlight&&g.outcome;
    const call=result&&(result.points===3?'In the hole! +3':result.points?'On the board +1':'Off the board');
    this.btn('mode').querySelector('span').textContent=modes[g.mode];
    for(let i=0;i<2;i++){
      const box=this.side[i];
      box.hidden=g.solo&&i===1;
      const team=name(g,i),points=g.points[i];
      box.classList.toggle('current',i===active&&!g.finished);
      box.querySelector('b').textContent=team;
      box.querySelector('strong').textContent=points;
      const bags=g.bags.filter(b=>b.side===i);
      box.querySelector('.bag-pips').innerHTML=Array.from({length:g.limit},(_,j)=>{
        const b=bags[j];
        return b?'<i class="thrown">'+(g.playing&&b===g.bags.at(-1)?'·':value(b))+'</i>':'<i></i>'
      }).join('');
      box.setAttribute('aria-label',team+', '+points+' points, '+(g.limit-bags.length)+' bags left')
    }
    const w=drift(t.loft,shot?shot.wind:g.wind);
    this.breeze.textContent=!w?'Calm':w<0?'← '+(-w)+' cm':w+' cm →';
    const movement=w?'Drift '+Math.abs(w)+' centimetres '+(w>0?'right':'left'):'Calm';
    this.breeze.setAttribute('aria-label',movement);
    this.btn('slide').setAttribute('aria-pressed',String(!t.loft));
    this.btn('lob').setAttribute('aria-pressed',String(t.loft));
    for(const k of ['toss','slide','lob','center'])this.btn(k).disabled=!this.ready;
    const n=Math.min(g.limit,g.bags.filter(b=>b.side===active).length+(inFlight?0:1));
    const who=g.solo?'Solo':name(g,active);
    this.status.textContent=g.finished&&!result?'Round complete':
      who+' · '+(g.tie?'Tiebreak':'Bag '+n+' of '+g.limit);
    this.tip.textContent=result?bonus(g):inFlight?'':
      g.cpu?'Lining up a throw…':!g.bags.length?'Tap the board or drag to aim':
      !w?'Calm air. Aim straight for the hole.':
      'Aim a little '+(w<0?'right':'left')+' to counter the drift';
    if(this.match?.host){
      this.tip.textContent=this.match.status;
      if(!this.match.ready)this.btn('toss').disabled=true
    }
    const x=cm(t.x),p=cm(t.p-BOARD.hole);
    this.words.textContent=this.ready?
      (t.loft?'Lob':'Slide')+', '+(!x&&!p?'centered on hole':
        [x?Math.abs(x)+' cm '+(x<0?'left':'right'):'',p?Math.abs(p)+' cm '+(p<0?'short':'long'):''].filter(Boolean).join(', '))+
        '. '+movement+'.':result?who+'. '+call+'. '+bonus(g):'';
    this.call.hidden=!result;
    if(result){
      this.call.innerHTML=mark(active)+call;
      this.call.classList.toggle('steady',this.reduce())
    }
  }
  advance(dt){
    const g=this.sim;
    if(g.playing){
      g.step(dt);
      if(!g.playing){
        if(g.solo&&g.finished)personal(g.points[0]);
        this.refresh()
      }
    }else if(this.after<1){
      this.after=clamp(this.after+dt,0,1);
      if(this.after>=1){
        this.refresh();
        if(g.finished)this.show('result')
      }
    }else if(g.cpu){
      if(!this.plan)this.plan={from:this.target,to:g.computer(),time:0};
      const p=this.plan;
      p.time+=dt;
      const k=this.reduce()?1:clamp(p.time/.514,0,1);
      this.targets[1]=aim(p.from.x+(p.to.x-p.from.x)*k,p.from.p+(p.to.p-p.from.p)*k,p.to.loft);
      if(p.time===dt)this.refresh();
      if(p.time>.89)this.throw()
    }
  }
  draw(){
    if(this.frame||!this.root||document.hidden)return;
    this.frame=requestAnimationFrame(now=>{
      this.frame=0;
      if(!this.root||document.hidden)return;
      const dt=clamp((now-this.last)*.001,0,.12);
      this.last=now;
      if(!this.panel)this.advance(dt);
      this.view.render(this.sim,this.after,this.reduce());
      this.guide();
      if(!this.panel&&!this.ready)this.draw()
    })
  }
  guide(){
    if(this.ready&&this.frameAim())this.refresh();
    const t=this.target,g=this.sim;
    if(!this.call.hidden){
      const above=(this.view.ceiling-.043)*this.view.height;
      this.call.style.top=(above+this.view.project(0,BOARD.length).y)*.5+'px'
    }
    const visible=this.ready||g.cpu&&!g.playing&&this.after>=1;
    this.marker.hidden=!visible;
    this.line.toggleAttribute('hidden',!visible);
    if(!visible)return;
    const b=pitch(t,g.turn,0),p=this.view.project(t.x,t.p);
    this.marker.style.left=p.x+'px';this.marker.style.top=p.y+'px';
    let d='';
    for(let i=0;i<=22;i++){
      const {x,p,y}=flight(b,b.t*(.91+.09*i/22));
      const v=this.view.project(x,p,y);
      d+=(i?'L':'M')+v.x.toFixed(1)+' '+v.y.toFixed(1)
    }
    d+='L'+p.x.toFixed(1)+' '+p.y.toFixed(1);
    for(const path of this.line.children)path.setAttribute('d',d)
  }
}
