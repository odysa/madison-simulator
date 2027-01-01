import {turnMenu} from './turn-menu.js';
import './pool.css';
import {icon} from './interface.js';
import {PoolGame,HALF_X,HALF_Z,HEAD,RADIUS} from './pool-sim.js';
import {PoolView} from './pool-view.js';
import {planShot} from './pool-opponent.js';
import {PoolAudio} from './pool-audio.js';

const editions=[
  ['solo','Solo','Clear the rack in as few shots as you can.'],
  ['cpu','Vs. computer','You break. Play against a casual opponent.'],
  ['pair','Two players','Take turns on this device. Solids against stripes.'],
  ['quick','Quick practice','Three colors, then the 8. Try it in four shots.']
];
const hues=['','#c58b10','#1959ac','#b02924','#673a91','#cd540d','#205d42','#7e2319','#1c1c1c'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const saveKey=quick=>'madverse.pool.'+(quick?'practice':'solo');
function record(game){
  if(game.players===2)return;
  try{
    const n=Number(localStorage.getItem(saveKey(game.quick)));
    if(Number.isSafeInteger(n)&&n>0)return n
  }catch{}
}
const button=(key,name,symbol,text='')=>`<button data-pool="${key}" title="${name}" aria-label="${name}">${icon(symbol)}${text?'<span>'+text+'</span>':''}</button>`;
const html=`
  <header>
    ${button('leave','Back to Der Stiftskeller','ChevronLeft')}
    <div class="pool-title"><small>Der Stiftskeller</small><h1 id="pool-name">Eight-ball</h1></div>
    <div class="pool-progress"><b id="pool-player"></b><span id="pool-remaining"></span></div>
    <button data-pool="racks" aria-label="Choose a game or restart" title="Choose a game or restart"><span></span>${icon('ChevronDown',16)}</button>
    ${button('help','How to play','CircleHelp')}
  </header>
  <div class="pool-table"><canvas aria-label="Pool table. Tap or drag to aim. Left and right arrows adjust your aim." tabindex="0"></canvas></div>
  <footer>
    <div class="pool-feedback">
      <strong role="status"></strong>
      <span class="pool-tip"></span>
      <span class="pool-stats"></span>
    </div>
    <div class="pool-stroke">
      ${button('place','Move cue ball','MapPin','Place')}
      <div id="pool-aim" role="group" aria-label="Fine aim">
        ${button('ccw','Aim counterclockwise','ChevronLeft')}
        <span>Fine aim</span>
        ${button('cw','Aim clockwise','ChevronRight')}
      </div>
      <label for="pool-power">Power <input type="range" id="pool-power" min="4" max="100" step="1"><output for="pool-power"></output></label>
      <button data-pool="shoot" aria-keyshortcuts="Space"></button>
    </div>
  </footer>
  <div class="pool-shade" hidden><section aria-labelledby="pool-heading">
    ${button('back','Close menu','X')}
    <small>Der Stiftskeller</small><h2 id="pool-heading"></h2>
    <div class="pool-copy"></div>
  </section></div>`;
const rules=`
  <button data-pool="mute"></button>
  <p><b>Aim.</b> Tap the cloth or drag to point the cue. Tap a ball to aim at its center. Use the chevrons to adjust a cut. Set the power, then shoot.</p>
  <p><b>Break.</b> Sink a ball or drive four colored balls to a rail. An 8 on the break goes back on the table.</p>
  <p><b>Two players.</b> Pass the device on a miss or foul. The first legal pot after the break sets your group. Keep shooting while you sink your own balls. Solo players can play either group.</p>
  <p><b>Vs. computer.</b> You break. The computer plays the other group with the same cue and aiming rules.</p>
  <p><b>Fouls.</b> Hit a legal ball first. Then pocket a ball or send one to a rail. A foul or scratch gives the next player the cue ball to place.</p>
  <p><b>Finish.</b> Clear your group before shooting the 8. Any pocket counts. An early 8 or a foul while sinking it loses the game.</p>
  <p><b>Keyboard.</b> ← → aim, Shift for fine adjustments, ↑ ↓ power, Space to shoot. Press M to move the cue ball, arrows to position it, Enter to place. Esc goes back.</p>`;

export class PoolSession{
  constructor({game,room,audio,leave,mute,reduce=()=>false}){
    this.room=room;
    this.game=game;
    this.audio=new PoolAudio(audio);
    this.mute=mute;
    this.leave=leave;this.reduce=reduce;
    this.sim=new PoolGame();
    this.reset('solo')
  }
  reset(mode){
    this.mode=mode;
    this.sim.reset(mode==='pair'||mode==='cpu'?2:1,mode==='quick');
    this.plan=null;
    this.angle=0;
    if(this.sim.quick)this.aimAt(this.sim.balls[1]);
    this.power=this.sim.quick?38:100;
    this.best=record(this.sim);this.improved=false;this.pendingEnd=false;
    this.placing=false;this.drag=null;this.sunk=[];
    this.sim.onEvent=e=>{
      if(e.type==='pocket'&&e.id)this.sunk.push(e.id);
      const b=this.sim.balls[e.id];
      if(this.root)this.audio.play(e,this.view?.portrait?b.z:b.x)
    };
    if(this.root)this.refresh()
  }
  get opponent(){
    const g=this.sim;
    return this.mode==='cpu'&&g.turn===1&&!g.finished
  }
  get message(){
    const g=this.sim;
    if(this.mode!=='cpu'||!g.finished)return g.message;
    return g.message.replace('Player 1 wins','You win').replace('Player 2 wins','Computer wins')
  }
  // Wind up in simulation time. A menu, hidden tab or trip away from
  // the table suspends the entire turn, including the upcoming shot.
  opponentTurn(dt){
    const g=this.sim;
    if(!this.plan){
      const plan=planShot(g);
      if(g.inHand)g.place(plan.x,plan.z);
      const d=plan.angle-this.angle;
      this.plan={...plan,from:this.angle,offset:Math.atan2(Math.sin(d),Math.cos(d)),time:0};
      this.power=plan.power;
      this.refresh()
    }
    const p=this.plan;
    p.time+=dt;
    const t=this.reduce()?1:clamp(p.time/.8,0,1);
    this.angle=p.from+p.offset*t*t*(3-2*t);
    if(p.time>=1.48){
      this.plan=null;
      this.shoot()
    }
  }
  open(){
    if(this.root)return;
    const dialog=this.root=document.createElement('dialog');
    dialog.id='pool';dialog.setAttribute('aria-labelledby','pool-name');
    dialog.innerHTML=html;
    const find=q=>dialog.querySelector(q);
    this.btn=name=>find('[data-pool="'+name+'"]');
    this.canvas=find('canvas');this.input=find('input');this.output=find('output');
    this.shade=find('.pool-shade');
    this.feedback=find('[role=status]');this.tip=find('.pool-tip');this.stats=find('.pool-stats');
    this.header=find('header');this.footer=find('footer');
    this.ballRow=find('#pool-remaining');this.who=find('#pool-player');
    dialog.addEventListener('cancel',e=>{e.preventDefault();this.back()});
    dialog.addEventListener('close',()=>{if(this.root===dialog)this.close()});
    dialog.addEventListener('click',e=>this.action(e.target.closest('button')?.dataset.pool));
    dialog.addEventListener('keydown',e=>this.key(e));
    this.input.oninput=()=>this.setPower(this.input.valueAsNumber);
    this.canvas.onpointerdown=e=>this.down(e);
    this.canvas.onpointermove=e=>this.dragTo(e);
    this.canvas.onpointerup=e=>this.up(e);
    this.canvas.onlostpointercapture=e=>{if(this.drag?.id===e.pointerId)this.drag=null};
    this.canvas.oncontextmenu=e=>e.preventDefault();
    if(!this.game?.native)this.canvas.addEventListener('webglcontextlost',()=>{if(this.root===dialog)this.close()});
    document.body.append(dialog);
    dialog.showModal();
    this.match=turnMenu(this,'pool',this.room?.(),()=>{
      this.reset('pair');this.panel('')
    },input=>{
      this.placing=this.drag=null;this.sunk=[];
      if(input[0]){this.angle=input[1];this.power=input[2]}
      this.last=performance.now();this.refresh()
    });
    this.view=new PoolView(this.canvas,this.game?.native);
    this.events=new AbortController();
    const signal=this.events.signal;
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now();
      if(!document.hidden)this.draw()
    },{signal});
    this.observer=new ResizeObserver(()=>{this.view?.resize();this.draw()});
    this.observer.observe(this.canvas);
    this.canvas.focus({preventScroll:true});
    this.last=performance.now();
    this.refresh()
  }
  close(resume=true){
    this.match?.close();
    this.match=null;
    if(!this.root)return;
    const root=this.root;
    this.root=null;this.drag=null;
    this.events?.abort();this.observer?.disconnect();
    cancelAnimationFrame(this.frame);this.frame=0;
    this.view?.dispose();
    this.view?.renderer.forceContextLoss?.();
    this.view=null;
    root.close();root.remove();
    this.btn=this.canvas=this.input=this.output=this.shade=this.feedback=this.tip=this.stats=null;
    this.header=this.footer=this.ballRow=this.who=this.observer=null;
    this.menu='';
    if(resume)this.leave()
  }
  back(){
    if(this.menu)this.panel('');
    else if(this.placing&&!this.sim.inHand){this.placing=false;this.refresh()}
    else this.close()
  }
  panel(name){
    this.menu=name;
    this.drag=null;
    this.last=performance.now();
    for(const e of [this.header,this.footer,this.canvas])e.inert=!!name;
    this.shade.hidden=!name;
    if(!name){this.canvas.focus({preventScroll:true});this.draw();return}
    const {sim:g}=this;
    const result=g.finished&&name==='end';
    this.shade.querySelector('h2').textContent=name==='help'?'How to play':result?this.message:'Choose a game';
    this.shade.querySelector('.pool-copy').innerHTML=name==='help'?rules:
      (result?`<p>${g.shots} shots${this.improved?' · New personal best':this.best?' · Best '+this.best:''}</p>`:
      g.shots&&!g.finished?'<p>Starting a game replaces the current rack.</p>':'')+
      editions.map(([mode,title,sub])=>`<button data-pool="${mode}"><span><b>${title}</b><span>${sub}</span></span>${icon('ArrowRight',18)}</button>`).join('')+
      (result?'<button data-pool="leave">Back to Der Stiftskeller</button>':'');
    if(name==='help')this.soundLabel();
    else this.match?.menu(this.shade.querySelector('.pool-copy'));
    this.shade.querySelector('section').scrollTop=0;
    this.btn('back').focus({preventScroll:true})
  }
  soundLabel(){
    const on=this.audio.enabled;
    const b=this.btn('mute');
    b.innerHTML=(on?'Mute game sounds':'Enable game sounds')+icon(on?'Volume2':'VolumeX',19)
  }
  action(key){
    if(!key)return;
    if(key==='leave')return this.close();
    if(key==='back')return this.back();
    if(key==='mute'){this.mute();this.soundLabel();return}
    if(key==='racks'||key==='help')return this.panel(key);
    if(editions.some(([id])=>id===key)){this.match?.end();this.reset(key);this.panel('');return}
    if(this.opponent)return;
    if(key==='shoot'){
      if(this.sim.finished)this.panel('end');
      else if(this.placing)this.put();
      else this.shoot()
    }
    if(key==='place'&&this.sim.placing){
      if(this.placing&&!this.sim.inHand)this.placing=false;
      else this.beginPlace();
      this.refresh()
    }
    if(key==='ccw'||key==='cw')this.adjust((key==='ccw'?-1:1)*.0025);
    this.canvas.focus({preventScroll:true})
  }
  key(e){
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
    const key=e.code;
    if(key==='Escape'){e.preventDefault();if(!e.repeat)this.back();return}
    if(this.menu)return;
    if(this.opponent&&key!=='KeyH')return;
    if(key==='KeyH'||key==='KeyM'){if(!e.repeat)this.action(key==='KeyH'?'help':'place');return}
    if(key==='Space'||key==='Enter'){
      if(e.target.closest('button'))return;
      e.preventDefault();if(!e.repeat)this.action('shoot');return
    }
    if(e.target===this.input||!key.startsWith('Arrow'))return;
    e.preventDefault();
    if(this.sim.rolling||this.sim.finished)return;
    const dx=+(key==='ArrowRight')-(key==='ArrowLeft'),dz=+(key==='ArrowDown')-(key==='ArrowUp');
    if(this.placing){
      const d=e.shiftKey?.004:.023;
      this.move(this.placing.x+(this.view.portrait?-dz:dx)*d,this.placing.z+(this.view.portrait?dx:dz)*d)
    }else if(dx)this.adjust(dx*(e.shiftKey?.0015:.013));
    else this.setPower(this.power-dz*(e.shiftKey?1:3))
  }
  setPower(value){
    this.power=clamp(value,4,100);
    this.input.value=this.power;
    this.output.textContent=this.power+'%';
    this.input.style.setProperty('--power',(this.power-4)/.96+'%');
    this.draw()
  }
  aimAt(p){
    const cue=this.sim.balls[0],x=p.x-cue.x,z=p.z-cue.z;
    if(x*x+z*z>.0009)this.angle=Math.atan2(z,x)
  }
  adjust(amount){
    if(this.sim.rolling||this.sim.finished||this.placing)return;
    this.angle+=amount;this.draw()
  }
  beginPlace(){
    const g=this.sim;
    const cue=g.balls[0];
    if(!g.inHand)return this.move(cue.x,cue.z);
    for(let i=0;i<16;i++)if(g.canPlace(-HEAD+i*.061,0))return this.move(-HEAD+i*.061,0);
    this.move(0,0)
  }
  move(x,z){
    x=clamp(x,-HALF_X+RADIUS,this.sim.breaking?-HEAD:HALF_X-RADIUS);
    z=clamp(z,-HALF_Z+RADIUS,HALF_Z-RADIUS);
    this.placing={x,z,valid:this.sim.canPlace(x,z)};
    this.refresh()
  }
  put(){
    const p=this.placing;
    if(!p||!p.valid)return;
    if(this.match?.host)return this.match.submit([0,p.x,p.z]);
    if(!this.sim.place(p.x,p.z))return;
    this.placing=false;this.refresh()
  }
  down(e){
    if(this.opponent||e.button!==0||this.drag||this.sim.rolling||this.sim.finished||this.menu)return;
    const p=this.view.point(e.clientX,e.clientY);
    if(Math.abs(p.x)>HALF_X+.18||Math.abs(p.z)>HALF_Z+.15)return;
    this.canvas.setPointerCapture(e.pointerId);
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(this.placing)this.move(p.x,p.z);
    else{this.aimAt(p);this.draw()}
  }
  dragTo(e){
    if(!this.drag||e.pointerId!==this.drag.id)return;
    const p=this.view.point(e.clientX,e.clientY);
    if(this.placing)this.move(p.x,p.z);
    else{this.aimAt(p);this.draw()}
  }
  up(e){
    if(!this.drag||e.pointerId!==this.drag.id)return;
    const drag=this.drag;
    this.dragTo(e);this.drag=null;
    if(this.placing){this.put();return}
    // Snap a tap directly on a numbered ball. Dragging remains precise.
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)return;
    const p=this.view.point(e.clientX,e.clientY);
    const range=Math.max(RADIUS,9/this.view.scale);
    let best=range,ball;
    for(const b of this.sim.balls){
      if(!b.id||b.pocketed)continue;
      const d=Math.hypot(p.x-b.x,p.z-b.z);
      if(d<best){best=d;ball=b}
    }
    if(ball){this.aimAt(ball);this.draw()}
  }
  shoot(){
    if(this.menu||this.drag||this.sim.rolling||this.sim.finished||this.sim.inHand)return;
    if(this.match?.host)return this.match.submit([1,Math.atan2(Math.sin(this.angle),Math.cos(this.angle)),this.power]);
    this.sunk=[];
    const g=this.sim;
    this.last=performance.now();
    if(g.hit(Math.cos(this.angle),Math.sin(this.angle),this.power*.01))this.refresh()
  }
  refresh(){
    if(!this.root)return;
    const g=this.sim,move=this.placing,locked=g.rolling||g.finished||this.opponent;
    this.btn('racks').querySelector('span').textContent=editions.find(e=>e[0]===this.mode)[1];
    const role=this.mode==='cpu'?(g.turn?'Computer':'You'):'Player '+(g.turn+1);
    this.who.textContent=g.finished?this.message:g.players===2?role+(g.target==='open'?'':' · '+g.target):'On the table';
    const remaining=g.balls.filter(b=>b.id&&!b.pocketed);
    const ids=remaining.map(b=>b.id).join(', ');
    if(this.ballRow.dataset.ids!==ids){
      this.ballRow.dataset.ids=ids;
      this.ballRow.innerHTML=remaining.map(({id})=>`<i style="--hue:${hues[id>8?id-8:id]}" class="${id>8?'stripe':''}">${id}</i>`).join('');
      this.ballRow.setAttribute('aria-label','Remaining balls '+ids)
    }
    this.feedback.textContent=move&&!move.valid?'Move to an open spot':this.opponent&&!g.rolling?'Computer aiming…':this.message;
    this.tip.textContent=move?(g.breaking?'Place behind the line':'Tap a clear spot on the cloth'):
      locked?this.sunk.length?'Pocketed '+this.sunk.join(', '):'':'Tap or drag to aim';
    this.stats.textContent=g.shots+(g.shots===1?' shot':' shots')+(this.best?' · Best '+this.best:'');
    const place=this.btn('place'),shoot=this.btn('shoot');
    place.hidden=!g.placing||g.inHand||this.opponent;
    place.setAttribute('aria-pressed',String(!!move));
    shoot.disabled=g.rolling||this.opponent||!!move&&!move.valid;
    shoot.textContent=g.finished?'Play again':move?'Place ball':g.rolling?'Rolling…':this.opponent?'Aiming…':g.breaking?'Break':'Shoot';
    this.input.disabled=locked||!!move;
    this.btn('ccw').disabled=this.btn('cw').disabled=this.input.disabled;
    if(this.match?.host){
      if(!g.rolling&&!g.finished&&!this.match.ready){
        this.feedback.textContent=this.match.status;
        this.tip.textContent=''
      }else this.tip.textContent=this.match.status;
      if(!this.match.ready&&!g.finished)shoot.disabled=place.disabled=true;
      else place.disabled=false
    }else place.disabled=false;
    this.setPower(this.power)
  }
  draw(){
    if(this.frame||this.menu||!this.root||document.hidden)return;
    this.frame=requestAnimationFrame(now=>{
      this.frame=0;
      if(this.menu||!this.root||document.hidden)return;
      const dt=clamp((now-this.last)/1000,0,.1);
      this.last=now;
      const g=this.sim,wasRolling=g.rolling;
      g.step(dt);
      if(wasRolling&&!g.rolling){
        if(!g.quick)this.power=38;
        this.pendingEnd=g.finished;
        if(g.finished&&g.players===1&&g.winner===0&&(!this.best||g.shots<this.best)){
          this.best=Math.min(record(g)||Infinity,g.shots);this.improved=this.best===g.shots;
          try{localStorage.setItem(saveKey(g.quick),String(this.best))}catch{}
        }
        if(g.inHand&&!this.opponent)this.beginPlace();
        this.refresh()
      }else if(g.rolling&&this.sunk.length)this.tip.textContent='Pocketed '+this.sunk.join(', ');
      if(this.opponent&&!g.rolling)this.opponentTurn(dt);
      const dx=Math.cos(this.angle),dz=Math.sin(this.angle);
      const aim=!g.rolling&&!g.finished&&!this.placing;
      this.view.render(g,{dx,dz,power:this.power*.01,aim,preview:aim?g.preview(dx,dz):null,dt,placing:this.placing});
      if(g.rolling||this.view.animating||this.opponent)this.draw();
      else if(this.pendingEnd){this.pendingEnd=false;this.panel('end')}
    })
  }
}
