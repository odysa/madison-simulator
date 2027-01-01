import {turnMenu} from './turn-menu.js';
import './bowling.css';
import {icon} from './interface.js';
import {BowlingGame,defaults,clamp,track,lineFor,speedFor,HALF} from './bowling-sim.js';
import {BowlingView} from './bowling-view.js';
import {BowlingSound} from './bowling-sound.js';
import {screen,scores,instructions,choices,summary} from './bowling-ui.js';

const board=HALF*2/39;
const quarter=n=>Math.round(n*4)/4;
const fmt=(n,unit='')=>n===0?'Center':Math.abs(n)+unit+(n<0?' L':' R');
const mph=p=>(speedFor(p)*2.23694).toFixed(1)+' mph';

export class BowlingSession{
  constructor({game,room,audio,mute,leave,reduce=()=>false}){
    this.room=room;
    this.game=game;this.audio=audio;this.mute=mute;this.leave=leave;this.reduce=reduce;
    this.sim=new BowlingGame();
    this.shots=[defaults(),defaults()];
    this.fx=new BowlingSound(audio);this.best={};
    this.paint=t=>this.frame(t)
  }
  get ready(){return this.root&&!this.menu&&this.sim.phase==='ready'}
  get shot(){return this.shots[this.sim.phase==='ready'?this.sim.turn:this.sim.player]}
  open(){
    if(this.root)return;
    const root=this.root=document.createElement('dialog');
    root.id='bowling';root.setAttribute('aria-labelledby','bowling-title');
    root.innerHTML=screen;
    this.$=q=>root.querySelector(q);
    this.btn=key=>this.$('[data-bowling="'+key+'"]');
    this.field=this.$('.bn-field');this.shade=this.$('.bn-shade');
    this.inputs=Array.from(root.querySelectorAll('[data-line]'));
    this.targets=Array.from(root.querySelectorAll('[data-pin]'));
    this.events=new AbortController();
    const {signal}=this.events;
    root.addEventListener('cancel',e=>{e.preventDefault();this.back()});
    root.addEventListener('close',()=>{if(this.root===root)this.close()});
    root.addEventListener('click',e=>{
      if(e.target===this.shade)this.back();
      else this.action(e.target.closest('button'))
    });
    root.addEventListener('input',e=>{
      if(!this.ready||!e.target.dataset.line)return;
      const key=e.target.dataset.line;
      const k=key==='aim'?board:1;
      this.shot[key]=Number(e.target.value)*k;
      this.adjust()
    });
    root.addEventListener('keydown',e=>this.key(e));
    this.field.onpointerdown=e=>{
      if(!this.ready||this.drag||e.target!==this.field||e.button!==0)return;
      this.field.focus({preventScroll:true});
      this.field.setPointerCapture(e.pointerId);
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,initial:this.shot.aim}
    };
    this.field.onpointermove=e=>{
      const d=this.drag;
      if(!this.ready||!d||d.id!==e.pointerId)return;
      const delta=e.clientX-d.x;
      if(Math.abs(delta)>2)d.moved=true;
      if(!d.moved)return;
      this.shot.aim=clamp(d.initial+delta/Math.min(500,this.view.width*.73),-.78,.78);
      this.adjust()
    };
    this.field.onpointerup=e=>{
      const d=this.drag;
      if(!d||d.id!==e.pointerId)return;
      this.drag=null;
      if(this.ready&&!d.moved&&Math.hypot(d.x-e.clientX,d.y-e.clientY)<8)
        this.aimAt(this.view.pick(e.clientX,e.clientY))
    };
    this.field.onpointercancel=this.field.onlostpointercapture=e=>{
      if(e.pointerId===this.drag?.id)this.drag=null
    };
    this.field.oncontextmenu=e=>e.preventDefault();
    document.body.append(root);root.showModal();
    this.match=turnMenu(this,'bowling',this.room?.(),()=>this.start(2,3),([aim,power,hook])=>{
      this.shots[this.sim.player]={aim,power,hook};
      this.drag=null;this.last=performance.now();this.refresh();this.request()
    });
    this.view=new BowlingView(this.game);
    this.camera(!!this.wide);
    this.last=performance.now();
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now();
      if(document.hidden)this.fx.mute();
      else this.request()
    },{signal});
    this.observer=new ResizeObserver(()=>{
      if(this.root===root){
        this.view.resize(this.field);
        this.request()
      }
    });
    this.observer.observe(this.field);
    this.field.focus({preventScroll:true});
    this.refresh();
    this.view.resize(this.field);
    this.view.render(this.sim,this.shot,this.reduce());
    this.sim.onEvent=(...args)=>this.fx.play(...args);
    if(this.sim.finished)this.show('result');
    this.request()
  }
  close(resume=true){
    this.match?.close();
    this.match=null;
    if(!this.root)return;
    const root=this.root;
    this.root=this.drag=this.menu=null;
    this.sim.onEvent=null;this.fx.mute();
    cancelAnimationFrame(this.queued);this.queued=0;
    this.events?.abort();this.observer?.disconnect();
    this.view?.dispose();
    root.close();root.remove();
    this.field=this.view=this.shade=this.inputs=this.targets=this.events=this.observer=this.$=this.btn=null;
    if(resume)this.leave()
  }
  start(players,frames){
    this.sim.reset(players,frames);
    this.shots=[defaults(),defaults()];
    this.dismiss();this.refresh();this.request()
  }
  back(){
    if(!this.menu||this.menu==='result')this.close();
    else if(this.sim.finished)this.show('result');
    else this.dismiss()
  }
  show(which){
    const {card}=this.sim;
    this.drag=null;this.fx.mute();
    if(which==='menu'&&this.menu!==which){this.players=card.players;this.frames=card.frames}
    this.menu=which;
    const title=this.$('#bn-heading'),copy=this.$('.bn-copy');
    if(which==='help'){
      title.textContent='How to bowl';copy.innerHTML=instructions
    }else if(which==='scores'){
      title.textContent='Scorecard';
      copy.innerHTML='<div class="bn-details">'+scores(card,card.turn,card.frame,true)+'</div>'+
        '<p>Each frame shows your total so far. A strike or spare waits for its bonus.</p>'+
        '<button data-bowling="back" class="bn-main">Back to the lane</button>'
    }else if(which==='menu'){
      title.textContent='New game';copy.innerHTML=choices(this.players,this.frames)
    }else{
      const n=card.total(0);
      if(card.players===1)this.best[card.frames]=Math.max(this.best[card.frames]||0,n);
      title.textContent=card.players===1?(n===30*card.frames?'Perfect game!':n+' point'+(n===1?'':'s')):
        card.winner===null?'Tie game':'Player '+(1+card.winner)+' wins';
      copy.innerHTML=summary(this.sim,this.best[card.frames])
    }
    if(which==='menu'||which==='result')this.match?.menu(copy);
    this.shade.hidden=false;
    this.$('header').inert=this.field.inert=this.$('footer').inert=true;
    this.shade.scrollTop=0;
    this.shade.querySelector('.bn-main').focus({preventScroll:true})
  }
  dismiss(){
    this.menu=this.drag=null;
    this.shade.hidden=true;
    this.$('header').inert=this.field.inert=this.$('footer').inert=false;
    this.field.focus({preventScroll:true});
    this.last=performance.now();this.request()
  }
  action(button){
    if(!button||button.disabled)return;
    const {bowling,players,frames,pin}=button.dataset;
    if(pin!==undefined&&this.ready){
      this.aimAt(this.sim.pins[+pin].p.x);
      this.field.focus({preventScroll:true})
    }else if(players||frames){
      if(players)this.players=+players;
      if(frames)this.frames=+frames;
      this.show('menu');
      this.$(players?'[data-players="'+players+'"]':'[data-frames="'+frames+'"]').focus({preventScroll:true})
    }else if(bowling==='camera')this.camera(!this.wide);
    else if(bowling==='back')this.back();
    else if(bowling==='leave')this.close();
    else if(bowling==='mute'){
      this.mute();
      if(!this.audio.enabled)this.fx.mute();
      this.sound()
    }else if(bowling==='start'){this.match?.end();this.start(this.players,this.frames)}
    else if(bowling==='again'){this.match?.end();this.start(this.sim.card.players,this.sim.card.frames)}
    else if(bowling==='bowl')this.bowl();
    else if(['help','menu','scores'].includes(bowling))this.show(bowling)
  }
  camera(wide){
    this.wide=this.view.wide=wide;
    const button=this.btn('camera');
    button.setAttribute('aria-pressed',String(wide));
    button.setAttribute('aria-keyshortcuts','V');
    button.title=wide?'Return to lane view (V)':'Show the full approach (V)';
    this.view.readyPins=null;
    this.field.focus({preventScroll:true});
    this.request()
  }
  key(e){
    if(e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
    const key=e.code;
    if(key==='Escape'){
      e.preventDefault();if(!e.repeat)this.back();return
    }
    if(this.menu)return;
    if(key==='KeyH'||e.key==='?'){e.preventDefault();if(!e.repeat)this.show('help');return}
    if(!this.ready)return;
    if(key==='KeyV'){e.preventDefault();if(!e.repeat)this.camera(!this.wide);return}
    if(key==='Space'||key==='Enter'){
      if(e.target.closest('button'))return;
      e.preventDefault();if(!e.repeat)this.bowl();
      return
    }
    if(e.target.tagName==='INPUT'&&key.startsWith('Arrow')&&!e.shiftKey)return;
    const d=key==='ArrowRight'||key==='KeyD'||key==='ArrowUp'?1:-1;
    if(key==='ArrowRight'||key==='ArrowLeft'){
      this.shot.aim=clamp(this.shot.aim+d*board*(e.shiftKey?.25:1),-.78,.78)
    }else if(key==='ArrowUp'||key==='ArrowDown'){
      this.shot.power=clamp(this.shot.power+d*(e.shiftKey?1:4),0,100)
    }else if(key==='KeyA'||key==='KeyD'){
      this.shot.hook=clamp(this.shot.hook+d*5,-100,100)
    }else return;
    e.preventDefault();this.adjust()
  }
  aimAt(x){
    this.shot.aim=lineFor(x,this.shot);this.adjust()
  }
  adjust(){
    this.controls();this.request()
  }
  controls(){
    const s=this.shot;
    for(const input of this.inputs){
      const key=input.dataset.line;
      const value=key==='aim'?quarter(s.aim/board):s[key];
      const text=key==='power'?mph(value):key==='hook'&&value===0?'None':fmt(value);
      input.value=value;
      input.setAttribute('aria-valuetext',text.replace(/ L$/,' left').replace(/ R$/,' right'));
      const t=clamp((+input.value-input.min)/(input.max-input.min))*100;
      input.style.setProperty('--mark',t+'%');
      input.previousElementSibling.querySelector('output').value=text
    }
    const goal=track(s,1);
    for(const target of this.targets){
      const p=this.sim.pins[+target.dataset.pin];
      target.classList.toggle('bn-pick-pin',p.live&&Math.abs(goal-p.p.x)<.035)
    }
  }
  sound(){
    const b=this.btn('mute');
    b.setAttribute('aria-label',b.title=this.audio.enabled?'Mute sound':'Enable sound');
    b.innerHTML=icon(this.audio.enabled?'Volume2':'VolumeX',18)
  }
  refresh(){
    const {card,phase,result}=this.sim;
    const reporting=phase==='sweep'||phase==='finished';
    const turn=reporting?result.turn:card.turn,frame=reporting?result.frame:card.frame;
    const shot=reporting?result.shot:card.next;
    const player=card.players===2?'P'+(turn+1)+' · ':'';
    this.root.dataset.phase=phase;
    this.root.dataset.side=turn;
    this.btn('scores').innerHTML=scores(card,turn,frame);
    this.btn('menu').querySelector('span').textContent=card.players+' player'+(card.players===1?'':'s');
    this.$('.bn-turn strong').textContent=player+'Frame '+(1+frame)+' of '+card.frames+' · Ball '+shot;
    const tip=this.$('.bn-turn span');
    const resultBox=this.$('.bn-result');
    resultBox.hidden=!reporting;
    if(reporting){
      const {mark,count,gutter,left}=result;
      const label=mark==='X'?'Strike!':mark==='/'?'Spare!':gutter?'Gutter ball':
        count===0?'No pins':count+' pin'+(count===1?'':'s');
      const status=card.finished?'Game complete':result.fresh?
        card.turn!==turn?'Pass to Player '+(card.turn+1):'Fresh rack':
        left.length+' standing';
      resultBox.querySelector('strong').textContent=label;
      resultBox.querySelector('span').textContent=status;
      tip.textContent=status
    }else if(phase==='rolling')tip.textContent='Rolling · '+mph(this.shot.power);
    else if(card.left!==10||shot>1&&!card.bonus)tip.textContent=card.left+' standing';
    else if(shot>1)tip.textContent='Bonus roll';
    else if(turn!==result?.turn&&card.players>1&&result)tip.textContent='Player '+(turn+1)+' to bowl';
    else tip.textContent='Drag to aim';
    this.$('.bn-live').textContent=this.$('.bn-turn strong').textContent+'. '+
      (reporting?resultBox.querySelector('strong').textContent+' '+tip.textContent:tip.textContent);
    for(const target of this.targets){
      const p=this.sim.pins[+target.dataset.pin];
      target.disabled=!p.live;
    }
    this.$('.bn-rack').hidden=phase!=='ready';
    this.btn('camera').hidden=phase!=='ready';
    for(const input of this.inputs)input.disabled=phase!=='ready';
    const btn=this.btn('bowl');
    btn.disabled=phase!=='ready'||!!this.match?.host&&!this.match.ready;
    if(this.match?.host&&phase==='ready'){
      this.$('.bn-turn strong').textContent=this.match.status;
      tip.textContent=player+'Frame '+(1+frame)+' · Ball '+shot;
      this.$('.bn-live').textContent=this.match.status+'. '+tip.textContent
    }
    btn.querySelector('span').textContent=phase==='ready'?'Bowl':phase==='rolling'?'Rolling':'Reset';
    this.controls();this.sound()
  }
  bowl(){
    if(!this.ready||this.drag)return;
    this.audio.init?.();
    if(this.match?.host){
      const {aim,power,hook}=this.shot;
      return this.match.submit([aim,power,hook])
    }
    if(!this.sim.roll(this.shot))return;
    this.field.focus({preventScroll:true});
    this.refresh();this.last=performance.now();
    this.request()
  }
  request(){
    if(this.root&&!this.queued&&!document.hidden)this.queued=requestAnimationFrame(this.paint)
  }
  frame(t){
    this.queued=0;
    if(!this.root||document.hidden)return;
    const dt=Math.max(0,Math.min(.16,(t-this.last)/1000));
    this.last=t;
    const s=this.sim,reduced=this.reduce();
    if(s.moving&&!this.menu){
      const impact=s.phase==='rolling'&&s.impact!==null&&s.touched&&s.time-s.impact<.43;
      s.step(dt*(impact&&!reduced?.64:1))
    }
    if(this.root.dataset.phase!==s.phase)this.refresh();
    this.view.render(s,this.shot,reduced);
    if(this.menu)return;
    if(s.finished)this.show('result');
    else if(s.moving)this.request()
  }
}
