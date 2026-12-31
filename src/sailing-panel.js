import {clamp,RAD} from './geo.js';
import {eased,idealSheet,tight} from './sailing-rules.js';
import {canDock} from './sailing-chart.js';
import './sailing.css';

const points=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const marks=Array.from({length:24},(_,i)=>'<path transform="rotate('+15*i+' 50 50)" d="M50 4v'+(i%3===0?8:4)+'"/>').join('');
const face=`
<div class="sail-readings">
  <svg viewBox="0 0 100 100" role="img" id="wind-dial" aria-label="Wind relative to the bow">
    <title>Wind comes from the arrow. Keep the bow outside the red sector.</title>
    <circle cx="50" cy="50" r="48" fill="#0c1e22" fill-opacity=".71" stroke="#fff9ed77"/>
    <g id="wind-side">
      <path d="M50 50 23.6 11.1 A47 47 0 0 1 76.4 11.1Z" fill="#d53f39" fill-opacity=".62"/>
      <path d="M50 1 43 19 50 16 57 19Z" fill="#ffcd70"/>
    </g>
    <g stroke="#fff9ed" stroke-opacity=".73" stroke-width="1.55">${marks}</g>
    <path d="M50 23Q34 37 41.5 73Q50 75 58.5 73Q66 37 50 23Z" fill="#fff9ed" stroke="#181d1c" stroke-width="1.4"/>
    <path d="M50 38V68" stroke="#201e18" stroke-width="1.5" stroke-dasharray="2.25 2"/>
    <g id="boom-side"><path d="M50 40V72" stroke="#352d20" stroke-width="6" stroke-linecap="round"/>
    <path d="M50 40V72" stroke="#ffc568" stroke-width="3.5" stroke-linecap="round"/></g>
    <circle cx="50" cy="40" r="4" fill="#342d24"/>
  </svg>
  <div class="sail-numbers">
    <div><b id="sail-speed">0.0</b> kn</div>
    <strong id="sail-point">Ready</strong>
    <span id="wind-reading"></span>
    <span id="sail-depth" title="Estimated depth from the 1981 lake chart. The centerboard lifts automatically in shallow water."></span>
  </div>
  <button data-sail="dock" title="Step onto the nearest bank or pier" hidden>Dock</button>
</div>
<div class="sail-buttons">
  <button data-sail="go" title="Set sail (W)">Set sail</button>
  <button data-sail="tack" title="Turn through the wind onto the other tack (T)">Tack</button>
  <button data-sail="view" title="Switch to chase view (C)">View</button>
</div>
<div class="sail-trim">
  <button data-sail="auto" aria-pressed="true" title="Automatic sheet trim (R)">Auto</button>
  <span><input type="range" id="sail-sheet" aria-label="Mainsheet angle" min="5" max="84" step="1"
    title="Mainsheet · Z to tighten, X to ease"><i id="sheet-target"></i></span>
  <output for="sail-sheet" id="sheet-angle">25°</output>
</div>`;
const keyboard={KeyT:'tack',KeyC:'view',KeyR:'assist'};
const set=(el,label)=>{if(el.textContent!==label)el.textContent=label};
const rotate=(el,a,x=50,y=50)=>el.setAttribute('transform','rotate('+a.toFixed(1)+' '+x+' '+y+')');

export class SailingPanel{
  constructor({hud,player,guide,game,activity,active,focus,dock,viewed}){
    Object.assign(this,{player,guide,game,activity,active,focus,dock,viewed});
    const panel=this.panel=document.createElement('section');
    panel.id='sail-panel';
    panel.className='glass';
    panel.setAttribute('aria-label','Sailing controls');
    panel.innerHTML=face;hud.append(panel);
    // Keep the stern above the mode strip. On a phone in portrait the
    // panel itself sets that limit. Give the space back in photo mode.
    if(typeof ResizeObserver!=='undefined'){
      const modes=hud.querySelector('.modes'),nav=hud.querySelector('#nav');
      const coverage=b=>b?.height?clamp(1-b.top/innerHeight):0;
      this.layout=new ResizeObserver(()=>{
        const rect=panel.getBoundingClientRect(),route=nav?.getBoundingClientRect();
        const inset=coverage(rect),strip=coverage(modes?.getBoundingClientRect());
        const right=rect.width?clamp(1-rect.left/innerWidth):0;
        const top=route?.height&&route.left<.55*innerWidth?clamp(route.bottom/innerHeight):0;
        const s=player.sail;
        if(s.inset!==inset||s.strip!==strip||s.right!==right||s.top!==top){
          Object.assign(s,{inset,strip,right,top});
          if(s.chase)game.force=true
        }
      });
      for(const el of [panel,hud,modes,nav])if(el)this.layout.observe(el)
    }
    const get=q=>panel.querySelector(q);
    this.buttons=Object.fromEntries(Array.from(panel.querySelectorAll('button'),b=>[b.dataset.sail,b]));
    this.wind=get('#wind-side');this.boom=get('#boom-side');
    this.speed=get('#sail-speed');this.point=get('#sail-point');
    this.sounding=get('#sail-depth');
    this.breeze=get('#wind-reading');this.readout=get('#sheet-angle');
    this.trim=get('#sheet-target');
    this.lastX=this.lastZ=Infinity;
    const range=this.range=get('#sail-sheet');
    range.addEventListener('input',()=>{
      if(!active()||player.state.mode!=='sail')return;
      activity();player.sail.setTrim(Number(range.value)*RAD);
      this.update()
    });
    for(const event of ['pointerup','pointercancel'])range.addEventListener(event,()=>focus());
    panel.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(b){this.action(b.dataset.sail);focus()}
    })
  }
  key(code){
    const command=keyboard[code];
    if(!command)return false;
    this.action(command);return true
  }
  action(command){
    if(!this.active()||this.player.state.mode!=='sail')return;
    const {player,game}=this,s=player.sail,started=s.engaged;
    if(command==='view'){
      this.viewed?.(s.camera());
      game.optics.temporal.reset();game.optics.rays.reset();
      game.force=true
    }else{
      this.activity();
      if(command==='dock'){
        if(this.alongside)this.dock();
        return
      }
      if(command==='tack')s.tack();
      if(command==='go'){if(started)s.brake();else s.go()}
      if(command==='assist')s.auto=true;
      if(command==='auto')s.auto=!s.auto
    }
    this.update()
  }
  checkLanding(){
    const {world:w,state:{x,z}}=this.player;
    const docks=w.waterways;
    if(this.docks===docks&&Math.hypot(x-this.lastX,z-this.lastZ)<.47)return;
    this.docks=docks;this.lastX=x;this.lastZ=z;
    this.alongside=canDock(w,x,z);
    this.buttons.dock.hidden=!this.alongside
  }
  update(){
    const {sail:s,state}=this.player;
    if(state.mode!=='sail')return;
    this.checkLanding();
    const degrees=s.air.trueAngle/RAD;
    rotate(this.wind,degrees);rotate(this.boom,-s.boom/RAD,50,40);
    const name=points[Math.round(s.wind.from/(RAD*22.5))%16];
    set(this.speed,(state.speed*1.94384).toFixed(1));
    set(this.breeze,name+' wind · '+(s.wind.speed*1.94384).toFixed(1)+' kn');
    const label=s.board>.97?'down':s.board<.05?'up':Math.round(100*s.board)+'%';
    set(this.sounding,Number.isFinite(s.depth)?'≈'+s.depth.toFixed(1)+' m · Board '+label:'Board '+label);
    this.sounding.classList.toggle('raised',s.board<.94);
    const free=s.engaged&&!s.scull&&!s.hold?.direction&&!this.guide.active;
    const warning=free&&Math.abs(degrees)<34;
    const manual=free&&!s.auto&&Math.abs(s.sheet-idealSheet(s.air.angle))>6*RAD;
    const point=warning?'Turn away':manual?s.trimTip:s.point;
    set(this.point,point);
    this.point.classList.toggle('caution',warning||manual);
    const angle=Math.round(s.sheet/RAD);
    if(+this.range.value!==angle)this.range.value=String(angle);
    this.range.setAttribute('aria-valuetext',angle+' degrees, '+s.trimTip);
    const ideal=clamp((idealSheet(s.air.angle)-tight)/(eased-tight));
    this.trim.style.left='calc('+100*ideal+'% + '+(7.5-15*ideal)+'px)';
    set(this.readout,angle+'°');
    const {go,view,auto}=this.buttons;
    set(go,s.engaged?'Stop':'Set sail');
    go.title=s.engaged?'Ease and stop (S or Space)':'Set sail (W)';
    view.title=s.chase?'Return to the helm (C)':'Switch to chase view (C)';
    view.setAttribute('aria-pressed',String(s.chase));
    auto.setAttribute('aria-pressed',String(s.auto));
    auto.title=s.auto?'Automatic trim · switch to manual':'Restore automatic trim (R)'
  }
}
