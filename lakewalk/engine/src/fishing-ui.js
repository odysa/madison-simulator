import {clamp} from './geo.js';
import {fish,lures,tackleById,inches,centimeters} from './fishing-catch.js';
import {symbol,lureArt,fishArt} from './fishing-icons.js';

const metre=n=>n.toFixed(1)+' m';
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
const key=k=>`<kbd aria-hidden="true">${k}</kbd>`;
const tabs=[['lures','Lures','FishingHook'],['log','Catch log','BookOpen'],
  ['guide','How to','CircleHelp'],['spots','Spots','MapPin']];
const title={lures:'Tackle box',log:'Catch log',guide:'How to fish',spots:'Choose a spot'};
const shortName={blade:'Spinner',crank:'Crankbait',jig:'Jig',spoon:'Spoon',minnow:'Minnow',popper:'Popper'};
const firstPull={
  blade:'Hold to reel steadily',jig:'Let the jig sink · Tap to lift',
  crank:'Hold to dive · Pause to rise',spoon:'Hold to pull · Pause for a flutter',
  popper:'Tap to pop · Pause for a strike',minnow:'Tap twice, then pause'
};
function tactics(f){
  const phase=f.phase;
  const reel=f.held?'Reeling':'Reel';
  if(f.hintTime>0)return [phase==='retrieve'?reel:'Cast',f.hint];
  switch(phase){
    case 'ready':
      if(!f.lane)return ['Aim','Turn toward open water'];
      return ['Cast',f.casts?'Hold to cast farther':'Drag to aim · Hold, then release to cast'];
    case 'charging':return ['Release','Release to cast'];
    case 'flight':return ['Casting','Hold to reel when the lure lands'];
    case 'retrieve':{
      const nearBottom=f.water.depth-f.depth<.096;
      const action=f.lure.id;
      if(f.chase>.713)return [reel,'A fish is following'];
      if(f.profile.reach<.46&&f.age>1.87){
        if(f.lure.sink>.19)return [reel,f.held?'Pause to reach deeper fish':'Let the lure sink'];
        return [reel,'Deep water · Try a jig or spoon']
      }
      if(!f.pulls&&f.depth>2.55&&f.profile.reach>.68){
        if(action==='jig')return [reel,'At depth · Tap to lift'];
        if(action==='spoon')return [reel,'At depth · Hold to pull']
      }
      if(!f.pulls)return [reel,firstPull[action]];
      if(f.held&&f.pullAge>1.26&&action!=='blade'){
        const cue=action==='crank'?'Pause to rise':action==='spoon'?'Pause for a flutter':'Pause between pulls';
        return [reel,cue]
      }
      if(!f.held&&nearBottom&&action!=='popper')return [reel,'On the bottom · Reel to lift'];
      if(f.held&&action==='blade')return [reel,'Steady retrieve'];
      return [reel,f.lure.action]
    }
    case 'strike':return ['Strike!',f.held?'Let go and press again':'Press now to set the hook'];
    case 'fight':{
      if(f.tension>.81)return f.held?['Let go','Line tight · Ease off']:['Wait','Let tension drop'];
      if(f.tension<.17)return f.held?[reel,'Keep reeling to take up slack']:['Reel now','Slack · Hold to reel'];
      if(f.running&&f.tension>.52)return [f.held?'Let go':'Wait','Fish running · Let it pull'];
      return [reel,f.energy<.21?'Reel into the net':'Keep tension in the green']
    }
    case 'lifting':return ['Landing','Into the net'];
    case 'landed':return ['Release',''];
    case 'release':return ['Released','Back to Lake Mendota'];
    default:return ['','']
  }
}

export class TackleUI{
  constructor(owner){
    this.owner=owner;
    this.hud=document.querySelector('#hud');
    const entry=this.entry=document.createElement('button');
    entry.id='go-fishing';entry.className='glass';entry.hidden=true;
    entry.title='Fish Lake Mendota (J)';entry.setAttribute('aria-label',entry.title);
    entry.setAttribute('aria-keyshortcuts','J');
    entry.innerHTML=`${symbol('FishingRod',21)}<span>Fish</span>${key('J')}`;
    entry.addEventListener('click',()=>owner.toggle());
    this.hud.querySelector('.shortcuts').prepend(entry);
    const el=this.el=document.createElement('section');
    el.id='fishing-hud';el.hidden=true;el.setAttribute('aria-label','Fishing');
    el.innerHTML=`
      <div class="depth-sounder glass">
        <i>${symbol('Waves',19)}</i>
        <div><strong></strong><span></span></div>
      </div>
      <div class="line-marker" aria-hidden="true"><i></i><b></b></div>
      <div class="tackle-deck">
        <div class="fish-call glass" hidden>
          <strong></strong><span></span><small></small>
          <button id="catch-photo" data-do="photo" aria-keyshortcuts="P"
            title="Photograph your catch (P)" aria-label="Photograph your catch">${symbol('Camera',21)}</button>
        </div>
        <div class="line-cue glass"><span></span><div class="strain" hidden>
          <div></div><i></i></div>
        </div>
        <div class="tackle-bar glass">
          <button id="fishing-tackle" title="Lures and catch log (L)" aria-haspopup="dialog" aria-keyshortcuts="L">
            <i></i><span><strong></strong><small>Lures &amp; log</small></span>${symbol('ChevronUp',15)}
          </button>
          <button id="fishing-action" aria-keyshortcuts="Space" aria-describedby="fishing-tip">
            <span></span>${key('Space')}
          </button>
          <button id="fishing-stop" title="Put away the rod (J)" aria-label="Put away the rod" aria-keyshortcuts="J">
            ${symbol('X',19)}
          </button>
        </div>
      </div>
      <div class="fishing-announce" id="fishing-tip" role="status"></div>
      <div class="fishing-announce" role="alert"></div>`;
    this.hud.append(el);
    const node=selector=>el.querySelector(selector);
    this.tackle=node('#fishing-tackle');this.action=node('#fishing-action');
    this.exit=node('#fishing-stop');
    this.cue=node('.line-cue');this.message=node('.line-cue span');
    this.sounder=node('.depth-sounder');this.waterName=node('.depth-sounder strong');
    this.reading=node('.depth-sounder span');this.marker=node('.line-marker');
    this.range=node('.line-marker b');this.label=this.action.querySelector('span');
    this.gauge=node('.strain');this.progress=node('.strain div');this.needle=node('.strain i');
    this.card=node('.fish-call');this.live=node('[role=status]');this.alert=node('[role=alert]');
    this.exit.addEventListener('click',()=>owner.stow(true));
    this.tackle.addEventListener('click',()=>owner.menu(owner.line.inNet?'log':owner.line.hooked?'guide':'lures'));
    this.action.addEventListener('pointerdown',e=>{
      if(e.button||this.pointer!=null)return;
      e.preventDefault();this.pointer=e.pointerId;
      this.action.setPointerCapture(e.pointerId);owner.press('pad')
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      this.action.addEventListener(type,e=>{
        if(e.pointerId!==this.pointer)return;
        this.pointer=null;owner.release('pad',type!=='pointerup')
      })
    }
    this.action.addEventListener('contextmenu',e=>e.preventDefault());
    // Virtual clicks from keyboards and screen readers have no duration.
    this.action.addEventListener('click',e=>{if(!e.detail)owner.tap()});
    const box=this.box=document.createElement('dialog');
    box.id='fishing-box';box.setAttribute('aria-labelledby','fishing-title');
    document.body.append(box);
    box.addEventListener('click',e=>this.dispatch(e));
    box.addEventListener('close',()=>owner.menuClosed())
  }
  show(on){
    this.hud.classList.toggle('fishing',on);
    this.el.hidden=!on;
    if(!on)this.marker.hidden=true;
    else this.update(this.owner.line,true)
  }
  point(p){
    const visible=p&&p.z<1&&p.z> -1&&Math.abs(p.x)<.945&&p.y>-.82&&p.y<.86;
    this.marker.hidden=!visible;
    if(visible)this.marker.style.transform=
      `translate(${((p.x+1)*innerWidth*.5).toFixed(2)}px,${((1-p.y)*innerHeight*.5).toFixed(2)}px)`
  }
  labelLure(lure){
    this.current=lure;
    this.tackle.querySelector('i').innerHTML=lureArt(lure.id);
    const tag=this.tackle.querySelector('strong');
    tag.innerHTML=`<b>${lure.name}</b><em>${shortName[lure.id]}</em>`
  }
  landed(f){
    const {species,mm,best}=f.fish;
    if(this.caught===f.fish)return;
    this.caught=f.fish;
    this.card.querySelector('small').innerHTML=best?symbol('Trophy',15)+' Personal best':'Landed';
    text(this.card.querySelector('strong'),species.name);
    text(this.card.querySelector('span'),centimeters(mm)+' · '+inches(mm))
  }
  update(f,force=false){
    if(!f.active)return;
    const phase=f.phase,landed=phase==='landed',fight=f.hooked;
    if(!force&&this.phase===phase&&f.clock<this.next)return;
    this.next=f.clock+.043;this.phase=phase;
    if(this.el.dataset.phase!==phase)this.el.dataset.phase=phase;
    if(this.current!==f.lure)this.labelLure(f.lure);
    this.marker.classList.toggle('floating',f.floating);
    const [verb,instruction]=tactics(f);
    text(this.label,verb);
    text(this.message,instruction);
    this.card.hidden=!landed;this.cue.hidden=landed;
    this.sounder.hidden=!f.lane||!f.water||f.inNet;
    if(!this.sounder.hidden){
      const water=f.water,d=f.aiming?f.projected:f.distance;
      text(this.waterName,water.name+' · '+metre(water.depth));
      text(this.range,Math.round(d)+' m');
      let hint='Try for '+f.profile.best.name.toLowerCase();
      if(water.school>.731)hint='Baitfish schooling';
      if(f.profile.reach<.46)hint=f.lure.sink>.19?'Let the lure sink':'Try a sinking lure';
      if(phase==='retrieve'||phase==='strike'){
        hint=f.depth<.035?'Lure at surface':'Lure '+metre(f.depth)+' down'
      }else if(fight){
        hint=f.fish.species.name
      }
      text(this.reading,hint)
    }
    this.gauge.hidden=!(fight||phase==='charging'||phase==='strike');
    if(!this.gauge.hidden){
      const v=fight?f.tension/1.105:phase==='charging'?f.power:f.biteLeft;
      const percent=(clamp(v)*100).toFixed(1)+'%';
      this.needle.style.left=percent;this.progress.style.width=percent;
      this.gauge.classList.toggle('at-risk',fight&&!f.safe)
    }
    if(landed)this.landed(f);
    const title=landed?'View catch log':f.hooked?'Fishing guide':'Lures and catch log';
    const actionable=!!f.lane&&!['lifting','release'].includes(phase);
    this.tackle.setAttribute('aria-label',f.lure.name+'. '+title);
    this.action.setAttribute('aria-pressed',String(f.held));
    this.action.setAttribute('aria-disabled',String(!actionable));
    this.action.classList.toggle('urgent',fight&&(f.tension>.81&&f.held||f.tension<.17&&!f.held));
    text(this.tackle.querySelector('small'),landed?'Catch log':fight?'How to fish':'Lures & log');
    if(landed){
      text(this.live,f.fish.species.name+', '+centimeters(f.fish.mm)+'. '+
        (f.fish.best?'A personal best. ':'')+'Press to release.')
    }else if(phase==='strike')text(this.alert,'Strike! '+instruction);
    else{text(this.alert,'');text(this.live,instruction)}
  }
  lurePage(f){
    const note=f.phase==='retrieve'||f.phase==='flight'?
      'Changing lures brings your line in.':'Choose a lure to match the fish you’re after.';
    return `<p class="fish-note">${note}</p><div class="lure-tray">${lures.map(l=>`
      <button class="bait-pick" data-bait="${l.id}" aria-pressed="${f.lure.id===l.id}">
        <i>${lureArt(l.id)}</i>
        <span><strong>${l.name}</strong><small>${l.weight} · ${l.targets}</small>
          <b>${l.action}</b></span>${symbol('Check',15)}
      </button>`).join('')}</div>
      ${f.canRecall?`<button class="fish-reset" data-fishing="recall">${symbol('RotateCcw',16)} Bring line in</button>`:''}`
  }
  logPage(f){
    const {entries,total}=f.log;
    const ordered=[...fish].sort((a,b)=>Number(!!entries[b.id])-Number(!!entries[a.id]));
    return `<div class="log-totals">
        <span>${Object.keys(entries).length} of ${fish.length} species</span>
        <b>${total} landed</b></div>
      <ul class="catch-list">${ordered.map(type=>{
        const best=entries[type.id];
        const sub=best?`${best.count} landed · Best on ${tackleById(best.lure).name.toLowerCase()}`:type.habit;
        const measure=best?`<em>${centimeters(best.mm)}<small>${inches(best.mm)}</small></em>`:'';
        const idx=fish.indexOf(type);
        const suggested=lures.reduce((a,b)=>a.match[idx]>=b.match[idx]?a:b);
        let field=suggested.name+' · '+suggested.tip;
        if(best?.note){
          const n=best.note,where=n.late?'Afternoon':'Morning';
          const depth=n.down?'Lure '+metre(n.down/10)+' down':'Lure at the surface';
          field=where+' · '+n.name+' · '+metre(n.dm/10)+' deep · '+depth
        }
        return `<li><details>
          <summary>${fishArt(type.id)}
            <span><strong>${type.name}</strong><small>${sub}</small></span>${measure}
            ${symbol('ChevronDown',15)}
          </summary>
          <div class="field-note">
            ${type.mark}. ${best?type.habit:''}
            <small>${field}</small>
          </div>
        </details></li>`
      }).join('')}</ul>
      <p class="log-note">${f.log.storage?'Best lengths are saved in this browser.':'Catch records last for this session.'} All fish are released.</p>`
  }
  guidePage(f){
    const steps=[
      ['Aim over open water','Drag the view or use the arrows. Hold Cast to build range, then let go. A tap casts a medium distance.'],
      ['Work the lure',f.lure.tip+' Hold the button to reel. Release to pause.'],
      ['Set the hook','When Strike appears, let go and press again before the timer runs out.'],
      ['Play the fish','Reel to take up slack. Ease off as tension climbs into red. Aim for green until the fish reaches the net.'],
      ['Keep a photo','Use the camera beside your catch before releasing it. In photo mode, use Catch to hide or show the net.']
    ];
    return `<ol class="fish-guide">${steps.map(([name,info],i)=>`<li>
      <i>${i+1}</i><span><strong>${name}</strong><small>${info}</small></span></li>`).join('')}</ol>
      <div class="fish-keys">${key('Space')} Cast or reel ${key('L')} Tackle ${key('J')} Put rod away</div>
      <p class="fish-touch">Tap the lure for tackle. Tap × to put the rod away.</p>
      <p class="log-note">Depths are approximate. Fish activity and catches are simulated.</p>`
  }
  spotPage(){
    this.spots=this.owner.spots();
    return `<p class="fish-note">Fish from shore, a pier or a kayak at rest.</p>
      <div class="fish-spots">${this.spots.map((spot,i)=>`
        <button data-spot="${i}"><i>${symbol(spot.icon,22)}</i>
          <span><strong>${spot.name}</strong><small>${spot.detail}</small></span>
          ${symbol('ChevronRight',17)}</button>`).join('')}</div>`
  }
  page(name){
    const box=this.box,f=this.owner.line;
    if((f.hooked||f.inNet||f.phase==='strike')&&(name==='lures'||name==='spots'))name=f.inNet?'log':'guide';
    let available=tabs;
    if(f.hooked||f.inNet||f.phase==='strike')available=tabs.slice(1,3);
    const content=name==='lures'?this.lurePage(f):name==='log'?this.logPage(f):
      name==='guide'?this.guidePage(f):this.spotPage();
    const focus=box.open;
    box.dataset.page=name;
    box.innerHTML=`<div class="panel-inner"><header>
        <div><small>${symbol('FishingRod',16)} Lake Mendota</small><h2 id="fishing-title">${title[name]}</h2></div>
        <button data-fishing="close" title="Close" aria-label="Close">${symbol('X',18)}</button>
      </header>
      <div class="tabs" role="group" aria-label="Fishing">
        ${available.map(([id,label,icon])=>`<button data-section="${id}" aria-pressed="${id===name}">
          ${symbol(icon,16)}${label}</button>`).join('')}
      </div><div class="fishing-content">${content}</div></div>`;
    if(!focus)box.showModal();
    box.scrollTop=0;
    box.querySelector(focus?'[aria-pressed=true]':'[data-fishing=close]')?.focus({preventScroll:true})
  }
  dispatch(e){
    const btn=e.target.closest('button'),box=this.box;
    if(!btn){
      if(e.target===box){
        const b=box.getBoundingClientRect();
        if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)box.close()
      }
      return
    }
    const d=btn.dataset,f=this.owner.line;
    if(d.section)this.page(d.section);
    if(d.fishing==='close')box.close();
    if(d.fishing==='recall'){f.recall();box.close()}
    if(d.bait&&f.select(d.bait)){
      if(f.active)box.close();else this.page('spots')
    }
    if(d.spot!==undefined){
      box.close();this.owner.travel(this.spots[Number(d.spot)])
    }
  }
}
