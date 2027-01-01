import './badminton.css';
import {icon} from './interface.js';
import {SERVES,classify,clamp} from './badminton-flight.js';
import {Match,charge} from './badminton-sim.js';
import {BadmintonInput,KEYS,KINDS} from './badminton-input.js';
import {BadmintonSound} from './badminton-sound.js';
import {BadmintonView} from './badminton-view.js';
import {LABELS,LEVELS,SHOTS,calls,help,layout,paused,setup,summary,timing} from './badminton-ui.js';

const saveKey='madverse.badminton.v1';
const choices={mode:['cpu','pair','practice'],level:['easy','medium','hard'],target:[11,15,21],
  feed:KINDS,auto:[true,false],replays:[true,false],ends:[true,false],full:[true,false],rings:[true,false]};
// Rings start on, except against the hard computer. Choosing either one keeps
// that choice for every level.
const defaults={mode:'cpu',level:'easy',target:15,feed:'high',auto:true,replays:true,ends:true,full:false};
function load(){
  let save;
  try{save=JSON.parse(localStorage.getItem(saveKey))}catch{/* start fresh */}
  const set={...defaults},count=v=>Number.isSafeInteger(v)&&v>=0?v:0;
  for(const key in choices)if(choices[key].includes(save?.[key]))set[key]=save[key];
  return {
    set,wins:Object.fromEntries(choices.level.map(k=>[k,count(save?.wins?.[k])])),
    learned:Object.fromEntries(['hits','aims','serves'].map(k=>[k,Math.min(99,count(save?.learned?.[k]))]))
  }
}
const mph=speed=>Math.round(speed*2.23694);
const coarse=()=>matchMedia('(pointer:coarse)').matches;
const focus=el=>el?.focus({preventScroll:true});
// A match runs at 85% unless you ask for full speed. Clears otherwise leave a
// new player very little time.
const PACE=.85;

export class BadmintonSession{
  constructor({game,audio,mute,leave,reduce=()=>false}){
    Object.assign(this,{game,audio,mute,leave,reduce},load());
    this.fx=new BadmintonSound(audio);this.touching=coarse();
    this.input=new BadmintonInput(this);
    this.match=null;this.playing=false;this.side=1;
    this.paint=t=>this.frame(t)
  }
  // What the controls need to know.
  get pair(){return this.playing&&this.match.mode==='pair'}
  get live(){return this.playing&&!this.menu&&!this.waiting&&!this.changing}
  human(i){return this.playing&&!this.match.players[i].cpu}
  get rings(){
    const {mode,level}=this.match;
    return this.set.rings??(mode!=='cpu'||level!=='hard'||this.learned.hits<4)
  }
  // Two pairs of thumbs do not fit on a phone.
  get small(){
    return this.touching&&!matchMedia('(any-pointer:fine)').matches&&Math.min(innerWidth,innerHeight)<600
  }
  get names(){
    return this.match.mode==='pair'?['Left','Right']:['You',this.match.mode==='practice'?'Feeder':'Computer']
  }
  skip(){return !!this.view?.skip()}
  touch(on){
    // Two people may share a keyboard and a touch screen. Keep both in play.
    if(on===this.touching||!on&&(coarse()||this.pair||this.input.swipe||this.input.stick.id!==null))return;
    this.touching=on;
    if(this.pair)for(const p of this.match.players)p.auto=true;
    this.controls()
  }
  swing(i){
    const p=this.match.players[i];
    if(p.hit||this.match.phase==='serve')this.fx.whoosh(this.pan(p),p.hit?.power??.3)
  }
  pan({x=0,z=0}){return this.pair?-z/9:x/5}

  open(){
    if(this.root)return;
    // Another tab may have played since. A match in progress keeps its settings.
    if(!this.playing)this.set=load().set;
    const root=this.root=document.createElement('dialog');
    root.id='badminton';root.setAttribute('aria-labelledby','bd-title');
    root.innerHTML=layout;
    this.$=q=>root.querySelector(q);
    this.field=this.$('.bd-field');this.shade=this.$('.bd-shade');
    this.boxes=[...root.querySelectorAll('.bd-score>div')];
    this.events=new AbortController();
    const {signal}=this.events;
    root.addEventListener('cancel',e=>{e.preventDefault();this.back()});
    root.addEventListener('close',()=>{if(this.root===root)this.close()});
    root.addEventListener('contextmenu',e=>e.preventDefault());
    root.addEventListener('click',e=>{
      if(e.target===this.shade)this.back();
      else this.action(e.target.closest('button'))
    });
    root.addEventListener('keydown',e=>this.key(e));
    root.addEventListener('keyup',e=>{if(this.playing)this.input.key(e,false)});
    this.input.bind({stick:this.$('.bd-stick'),field:this.field,buttons:root.querySelectorAll('[data-kind]')});
    addEventListener('blur',()=>this.hold(),{signal});
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now();
      if(document.hidden)this.hold();
      else this.request()
    },{signal});
    document.body.append(root);root.showModal();
    const view=this.view=new BadmintonView(this.game,this.reduce);
    // Losing the campus canvas ends the visit. Losing our own only ends the game.
    view.renderer?.domElement.addEventListener('webglcontextlost',()=>this.close(!!this.game.native),{signal});
    view.onStep=(i,speed)=>this.fx.step(this.pan(this.match.players[i]),speed,i===1);
    view.onNeighbor=(d,side)=>this.fx.hit(d.speed*.8,{x:side*.75,far:true,soft:true,volume:.34});
    view.onReplayHit=d=>this.fx.hit(d.speed*.7);
    view.onReplay=()=>this.replayed();
    this.observer=new ResizeObserver(()=>{
      if(this.root!==root)return;
      this.measure=true;view.resize();this.request();
      // A smaller window can hide the focused button, or leave no room for two.
      if(this.menu==='menu'&&this.small&&this.draft.mode==='pair')this.show('menu');
      else if(this.menu&&document.activeElement.matches('.bd-main,#bd-title'))this.attend()
    });
    this.observer.observe(this.field);
    view.resize();this.sound();
    this.last=performance.now();
    if(this.playing)this.resume();
    else this.lobby();
    this.request()
  }
  close(resume=true){
    if(!this.root)return;
    const root=this.root;
    this.input.release();this.settle();this.save();
    this.root=this.menu=this.draft=null;
    cancelAnimationFrame(this.queued);this.queued=0;
    this.events?.abort();this.observer?.disconnect();
    this.input.unbind();this.fx.close();this.view?.dispose();
    root.close();root.remove();
    this.view=this.field=this.shade=this.boxes=this.events=this.observer=this.$=this.caps=this.guards=null;
    if(!this.playing)this.match=null;
    if(resume)this.leave()
  }
  // Every tab writes this save. Add to what is there, and write only the
  // settings that someone just chose here.
  save(chosen={},won){
    const last=load(),{wins,learned}=this;
    for(const k in wins)wins[k]=Math.max(wins[k],last.wins[k])+(k===won?1:0);
    for(const k in learned)learned[k]=Math.max(learned[k],last.learned[k]);
    try{localStorage.setItem(saveKey,JSON.stringify({...last.set,...chosen,wins,learned}))}catch{/* play without a save */}
  }

  // The menu runs over a match between two hard computers.
  lobby(){
    this.playing=false;this.waiting=this.over=0;
    this.input.release();
    this.match=new Match({mode:'watch',level:'hard',target:21,seed:Math.random()*2**32});
    this.match.onEvent=(type,d)=>this.event(type,d);
    this.stage('behind',1);this.view.score(0,0);
    this.choose()
  }
  stage(mode,side){
    this.side=side;this.turning=this.changing=this.cue=null;
    this.view.setMode(mode);this.view.setEnds(side);this.view.reset();
    this.root.classList.toggle('bd-pair',mode==='side');
    this.root.classList.remove('bd-replaying','bd-changing');
    for(const q of ['.bd-call','.bd-speed','.bd-tip','.bd-rally','.bd-skip'])this.$(q).hidden=true;
    for(const e of this.root.querySelectorAll('.bd-timing'))e.hidden=true
  }
  // The menu edits a draft, so backing out of it changes nothing.
  choose(){
    this.draft={...this.set};this.show('menu')
  }
  start(rematch=false){
    if(!rematch){Object.assign(this.set,this.draft);this.save(this.set)}
    const {set}=this,old=this.match,{mode}=set;
    // The first server is random. In a rematch the winner serves.
    const server=mode==='practice'?1:rematch&&old?.score.winner!=null?old.score.winner:+(Math.random()<.5);
    this.input.release();
    const m=this.match=new Match({...set,seed:Math.random()*2**32,server,
      auto:set.auto||mode==='pair'&&this.touching});
    m.onEvent=(type,d)=>this.event(type,d);m.aimOf=i=>this.input.aim(i);
    this.playing=true;this.draft=this.shown=null;this.waiting=this.over=this.freeze=0;
    this.stats={rally:0,players:Array.from({length:mode==='pair'?2:1},()=>({fastest:0,clean:0,hits:0}))};
    this.stage(mode==='pair'?'side':'behind',1);
    this.controls();this.tally();this.dismiss()
  }
  // Come back to a match left earlier in this visit.
  resume(){
    this.stage(this.match.mode==='pair'?'side':'behind',this.side);
    this.shown=null;this.controls();this.tally();
    if(this.match.phase==='over'||this.over)this.finish();
    else this.show('pause')
  }

  show(which){
    this.$('.bd-hud').inert=this.field.inert=true;
    if(which==='help')this.under=this.menu;
    this.menu=which;this.input.release();
    this.fx.rest(which!=='menu'||this.playing);
    const {set,touching:touch,small}=this,title=this.$('#bd-title'),copy=this.$('.bd-copy');
    if(which==='menu'){
      if(small&&this.draft.mode==='pair')this.draft.mode='cpu';
      title.textContent='Badminton';copy.innerHTML=setup(this.draft,{touch,small})
    }
    else if(which==='help'){title.textContent='How to play';copy.innerHTML=help(touch)}
    else if(which==='pause'){title.textContent='Paused';copy.innerHTML=paused({...set,rings:this.rings})}
    else{
      const {score,mode,level}=this.match,n=this.wins[level];
      title.textContent=mode==='pair'?this.names[score.winner]+' player wins':
        score.winner?'Computer wins':'You win!';
      copy.innerHTML=summary(score,this.names,this.stats,mode==='cpu'&&n?LEVELS[level]+' games won · '+n:'')
    }
    this.root.dataset.menu=which;
    this.shade.hidden=false;this.shade.scrollTop=0;
    this.attend();this.request()
  }
  // On a short screen the main button can start below the edge. Focus the
  // title then, so the keyboard never points at something out of sight.
  attend(){
    const main=this.shade.querySelector('.bd-main');
    focus(main.getBoundingClientRect().bottom>innerHeight?this.$('#bd-title'):main)
  }
  dismiss(){
    this.menu=null;delete this.root.dataset.menu;
    this.shade.hidden=true;this.$('.bd-hud').inert=this.field.inert=false;
    this.fx.rest(false);focus(this.field);
    this.last=performance.now();this.request()
  }
  hold(){
    if(this.playing&&!this.menu&&this.root)this.show('pause')
  }
  play(){
    this.dismiss();
    // Nobody can return a smash the moment the menu closes.
    if(this.match.phase==='rally'&&!this.view.replay){this.waiting=this.last+900;this.call('Ready')}
  }
  back(){
    const {menu}=this;
    if(menu==='help'){this.show(this.under)}
    else if(menu==='pause')this.play();
    else if(menu==='menu'&&this.playing&&this.match.phase!=='over')this.show('pause');
    else if(menu)this.close();
    else if(!this.skip())this.hold()
  }
  finish(){
    this.over=0;this.match.phase='over';this.show('result')
  }
  action(button){
    if(!button||button.disabled)return;
    const {bd,pick,value,set}=button.dataset;
    if(pick){
      this.draft[pick]=choices[pick].find(v=>String(v)===value);
      this.show('menu');
      focus(this.$(`[data-pick="${pick}"][data-value="${value}"]`))
    }else if(set){
      const on=button.getAttribute('aria-checked')!=='true';
      this.set[set]=on;button.setAttribute('aria-checked',String(on));this.save({[set]:on});
      if(set==='rings')this.request()
    }else switch(bd){
      case 'leave':this.close();break;
      case 'mute':this.mute();this.sound();if(!this.menu)focus(this.field);break;
      case 'pause':this.hold();break;
      case 'resume':this.play();break;
      case 'back':this.back();break;
      case 'skip':this.skip();break;
      case 'start':this.start();break;
      case 'again':this.start(true);break;
      case 'menu':this.choose();break;
      case 'help':this.show('help')
    }
  }
  key(e){
    if(e.defaultPrevented||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='Escape'){
      e.preventDefault();
      if(!e.repeat)this.back();
      return
    }
    if(this.menu||e.target.closest?.('nav')&&(e.code==='Enter'||e.code==='Space'))return;
    // Swallow repeats too, or a held arrow key scrolls the page.
    if(e.repeat){if(e.code.startsWith('Arrow'))e.preventDefault();return}
    if(this.input.key(e,true))e.preventDefault()
  }
  sound(){
    const b=this.$('[data-bd=mute]'),on=this.audio.enabled;
    b.setAttribute('aria-label',b.title=on?'Mute sound':'Enable sound');
    b.innerHTML=icon(on?'Volume2':'VolumeX',20);
    this.fx.rest(!!this.menu&&this.playing)
  }

  // Labels follow the shuttle, so Hard reads Smash, Drive or Net kill.
  controls(){
    if(!this.root)return;
    const {root,touching}=this,pair=!!this.pair,box=this.$('.bd-keys');
    root.classList.toggle('bd-touch',touching);
    box.replaceChildren(...KEYS[pair?'two':'one'].map(({caps})=>{
      const group=document.createElement('div');
      group.innerHTML=caps.map(k=>`<div><i></i><kbd>${k}</kbd><span></span></div>`).join('');
      return group
    }));
    this.caps=[];
    [...box.children].forEach((group,i)=>[...group.children].forEach((el,j)=>
      this.caps.push({el,label:el.lastChild,i,kind:KINDS[j]})));
    for(const el of root.querySelectorAll('[data-kind]')){
      const {player,kind}=el.dataset;
      if(pair||player==='0')this.caps.push({el,label:el.lastElementChild,i:+player,kind,small:true})
    }
    this.guards=[...root.querySelectorAll('[data-kind],.bd-stick,.bd-keys>div,.bd-tip')].map(el=>({el}));
    this.measure=true
  }
  labels(){
    const m=this.match;
    for(const c of this.caps){
      const p=m.players[c.i],serving=m.phase==='serve'&&m.score.server===c.i;
      const t=m.phase==='rally'&&m.turn===c.i?p.plan:null;
      const text=serving?SHOTS[SERVES[c.kind]]:t?SHOTS[classify(c.kind,t.y,Math.abs(t.sz))]:
        c.small?'':LABELS[c.kind];
      if(c.text!==text)c.label.textContent=c.text=text;
      const {load,hit}=p,on=load?.kind===c.kind||hit?.kind===c.kind;
      const power=on?load?charge(m.time-load.at):hit.power:0;
      if(c.on!==on)c.el.classList.toggle('bd-on',c.on=on);
      if(c.power!==power)c.el.style.setProperty('--power',(c.power=power).toFixed(3))
    }
  }
  // Fade a control while a player or the shuttle passes behind it.
  clear(){
    if(this.measure){
      for(const g of this.guards)g.rect=g.el.getBoundingClientRect();
      this.measure=false
    }
    const m=this.match,points=[];
    if(m.phase==='rally'&&!this.view.replay){
      points.push(this.view.project(m.b.x,m.b.y,m.b.z));
      for(const p of m.players)points.push(this.view.project(p.x,0,p.z),this.view.project(p.x,1.5,p.z))
    }
    for(const {el,rect:r} of this.guards){
      const near=r.width>0&&points.some(([x,y])=>
        x>r.left-20&&x<r.right+20&&y>r.top-18&&y<r.bottom+18);
      el.classList.toggle('bd-faint',near)
    }
  }
  // Only for the first few shots someone ever plays here.
  tip(){
    const m=this.match,{learned,touching:t}=this,el=this.$('.bd-tip');
    let text='';
    if(m.mode!=='pair'&&!this.view.replay){
      if(m.phase==='serve'&&m.score.server===0&&learned.serves<2)
        text=t?'Tap Soft for a low serve':'Press K for a low serve';
      else if(m.phase==='rally'&&m.turn===0&&!m.dead){
        if(learned.hits<4)text=(t?'Hold High':'Hold J')+', let go '+
          (this.rings?'when the rings meet':'as the shuttle arrives');
        else if(learned.aims<3)text=t?'Push the stick to aim':'Hold A or D to aim'
      }
    }
    if(el.textContent!==text){el.textContent=text;el.hidden=!text;this.measure=true}
  }

  tally(bump){
    const {points,server}=this.match.score,practice=this.match.mode==='practice';
    this.boxes.forEach((el,i)=>{
      el.children[1].textContent=this.names[i];
      el.lastElementChild.textContent=practice?'':points[i];
      el.classList.toggle('bd-serving',server===i);
      if(bump===i)this.flash(el,'bd-bump')
    });
    this.view.score(...points)
  }
  // Restart a CSS animation.
  flash(el,name){
    el.classList.remove(name);void el.offsetWidth;el.classList.add(name)
  }
  call(title,note='',strong=false){
    const el=this.$('.bd-call');
    el.children[0].textContent=title;el.children[1].textContent=note;
    el.classList.toggle('bd-strong',strong);
    el.hidden=true;void el.offsetWidth;el.hidden=false
  }
  brief(el,text,time){
    el.hidden=true;void el.offsetWidth;el.hidden=false;
    if(text!=null)el.textContent=text;
    el.until=performance.now()+time
  }
  event(type,d){
    if(!this.root)return;
    const m=this.match,x=this.pan(d.contact||d),{fx,view}=this;
    if(type==='hit'){
      const big=d.type==='smash'||d.type==='kill',far=!this.pair&&d.by===1;
      fx.hit(d.speed,{x,far,soft:['net','drop','block','short'].includes(d.type),clean:d.sweet});
      view.hit(d,big);
      if(big&&!this.reduce())this.freeze=far?.03:.055;
      if(this.playing)this.scored(d,big)
    }else if(type==='miss'){
      fx.whoosh(x,.8);
      if(this.human(d.by)){this.input.struck(d.by);this.grade(d.by,'Missed')}
    }else if(type==='floor')fx.floor(x,d.speed);
    else if(type==='net'){fx.net(x);view.ripple(d.x,m.b.y,d.speed||12)}
    else if(type==='tape'){fx.tape(x);view.ripple(d.x,1.5,8)}
    else if(type==='point'&&this.playing)this.point(d)
  }
  grade(i,text,clean=false){
    const el=this.root.querySelector(`.bd-timing[data-side="${i}"]`);
    el.classList.toggle('bd-clean',clean);this.brief(el,text,750)
  }
  scored(d,big){
    const m=this.match,{learned}=this;
    if(this.human(d.by)){
      const own=this.stats.players[d.by];
      if(m.service){if(m.mode!=='pair')learned.serves++}
      else{
        own.hits++;
        if(d.sweet)own.clean++;
        if(d.type==='smash')own.fastest=Math.max(own.fastest,mph(d.speed));
        if(m.mode!=='pair'){
          learned.hits++;
          if(Math.abs(this.input.aim(d.by).x)>.3)learned.aims++
        }
        if(timing[m.word])this.grade(d.by,timing[m.word],m.word==='clean')
      }
      this.input.struck(d.by)
    }
    if(big){
      const el=this.$('.bd-speed');
      el.firstElementChild.textContent=mph(d.speed);this.brief(el,null,1300)
    }
    if(m.strokes>5){
      const el=this.$('.bd-rally');
      el.textContent=m.strokes+' shots';el.hidden=false
    }
  }
  point(d){
    const m=this.match,practice=m.mode==='practice',winner=m.score.winner,name=this.names[d.winner];
    const won=m.mode==='pair'||d.winner===0,good=d.why==='floor';
    this.input.lower();
    this.stats.rally=Math.max(this.stats.rally,d.strokes);this.tally(practice?undefined:d.winner);
    if(d.strokes>=12||winner!==null)this.fx.clap(d.strokes>18||winner!==null?2:1);
    if(!practice)this.fx.point(won);
    const why=good?SHOTS[d.shot.type]:calls[d.why];
    if(winner!==null){
      this.over=performance.now()+1900;
      if(m.mode==='cpu'&&winner===0)this.save({},m.level);
      this.call(name==='You'?'You win!':name+' wins',m.score.points.join(' – '),true)
    }else if(practice)this.call(good?d.winner===0?'Good shot':'Missed it':why,d.strokes>2?d.strokes+' shots':'');
    else this.call(name==='You'?'Your point':'Point · '+name,why);
    this.$('.bd-live').textContent=this.$('.bd-call').innerText.replace(/\n+/g,', ')+
      (practice?'':'. '+this.names.map((n,i)=>n+' '+m.score.points[i]).join(', '));
    // Replay a winning smash and any long rally that ended with a good shot.
    const flight=m.time-m.struck,kill=['smash','kill'].includes(d.shot.type);
    if(this.set.replays&&!practice&&good&&flight<1.7&&
      (d.strokes>=12||kill&&(this.human(d.winner)||d.strokes>=8)))
      this.cue={at:m.time+.42,from:m.struck-.42,to:m.time+.22,shot:{...d.shot,at:m.struck}};
    this.turning=d.ends&&this.set.ends;
    m.pause=!!(this.cue||this.turning)
  }
  replayed(){
    this.root.classList.remove('bd-replaying');this.$('.bd-skip').hidden=true;
    this.match.pause=!!this.turning;this.shown=null;
    if(this.over)this.over=performance.now();
    else if(this.match.phase==='point')this.$('.bd-call').hidden=false;
    focus(this.field)
  }
  // Go dark for half a second while the players walk around the net.
  turn(real){
    const {classList}=this.root;
    if(!this.changing){
      this.changing={t:0};classList.add('bd-changing');this.call('Change ends');return
    }
    const c=this.changing;
    c.t+=real;
    if(c.t>.35&&!c.done){c.done=true;this.side*=-1;this.view.setEnds(this.side)}
    if(c.t<.6)return;
    this.settle()
  }
  // Finish a change of ends at once, for example when someone leaves halfway.
  settle(){
    if(this.turning&&!this.changing?.done)this.side*=-1;
    this.turning=this.changing=this.cue=null;
    this.root.classList.remove('bd-changing');
    if(this.match)this.match.pause=false
  }
  announce(){
    const m=this.match,{phase,score,mode}=m;
    if(phase===this.shown)return;
    this.shown=phase;
    if(phase==='rally'||mode==='practice'&&phase==='serve')this.$('.bd-call').hidden=true;
    if(phase!=='serve')return;
    this.$('.bd-rally').hidden=true;this.tally();
    if(mode==='practice')return;
    const name=this.names[score.server],game=score.gamePoint;
    const serve=name==='You'?'Your serve':name+' to serve';
    if(game===null)this.call(serve);
    else this.call(score.points[0]===score.points[1]?'Next point wins':
      'Game point · '+this.names[game],serve,true)
  }
  shoes(){
    // A quick change of direction squeaks.
    this.match.players.forEach((p,i)=>{
      const w=(this.was??=[{x:0,z:0},{x:0,z:0}])[i],x=p.vx-w.x,z=p.vz-w.z;
      if(Math.hypot(x,z)>.17&&Math.hypot(p.vx,p.vz)>1.3&&p.vx*x+p.vz*z<0&&Math.random()<.22)
        this.fx.squeak(this.pan(p),i===1);
      w.x=p.vx;w.z=p.vz
    })
  }

  request(){
    if(this.root&&!this.queued&&!document.hidden)this.queued=requestAnimationFrame(this.paint)
  }
  frame(t){
    this.queued=0;
    if(!this.root||document.hidden)return;
    const real=clamp((t-this.last)/1000,0,.1),m=this.match,{view}=this;
    this.last=t;
    // The match behind the first menu keeps going, unless motion is reduced.
    const demo=!this.playing&&!this.reduce(),go=this.playing?!this.menu&&t>=(this.waiting||0):demo;
    let dt=0;
    if(go){
      if(this.waiting){this.waiting=0;this.$('.bd-call').hidden=true}
      if(this.freeze>0)this.freeze-=real;
      else{
        dt=real*(this.playing&&this.set.full?1:PACE);
        if(this.playing)this.input.poll();
        m.step(dt);this.shoes();
        if(!this.playing&&m.phase==='over')m.restart()
      }
      if(this.cue&&m.time>=this.cue.at){
        const {from,to,shot}=this.cue;
        this.cue=null;
        if(view.start(from,to,shot)){
          this.root.classList.add('bd-replaying');
          this.$('.bd-skip').hidden=false;this.$('.bd-call').hidden=true
        }else m.pause=!!this.turning
      }
      const free=!this.cue&&!view.replay;
      if(this.over&&t>this.over&&free)return this.finish();
      if(this.turning&&free&&m.phase==='point'&&m.clock>1.5)this.turn(real);
      if(this.playing){this.announce();this.labels();this.tip()}
    }
    for(const el of this.root.querySelectorAll('.bd-speed,.bd-timing'))if(t>el.until)el.hidden=true;
    view.render(m,{dt,real:go?real:0,look:go?real:0,rings:this.rings,menu:!this.playing,
      you:!this.playing?[]:this.pair?[0,1]:[0],aim:this.playing?i=>this.input.aim(i):null});
    if(this.playing&&go)this.clear();
    if(this.playing?!this.menu:demo)this.request()
  }
}
