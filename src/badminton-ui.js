import {icon} from './interface.js';
import {KEYS,KINDS} from './badminton-input.js';

export const SHOTS={clear:'Clear',lift:'Lift',drop:'Drop',net:'Net shot',block:'Block',smash:'Smash',
  kill:'Net kill',drive:'Drive',push:'Push',long:'High serve',short:'Low serve',flick:'Flick serve'};
export const LABELS={high:'High',soft:'Soft',hard:'Hard'};
export const LEVELS={easy:'Easy',medium:'Medium',hard:'Hard'};
export const calls={ace:'Ace',net:'In the net',out:'Out',wide:'Outside the post',service:'Service fault'};
export const timing={clean:'Clean',early:'Early',late:'Late',stretch:'Stretched'};

const button=(action,glyph,title,extra='')=>`<button type="button" data-bd="${action}"
  aria-label="${title}" title="${title}" ${extra}>${icon(glyph,20)}</button>`;
const pad=player=>`<div class="bd-pad" data-pad="${player}">${KINDS.map(kind=>`
  <button type="button" tabindex="-1" data-kind="${kind}" data-player="${player}" aria-label="${LABELS[kind]}">
    <i></i><b>${LABELS[kind]}</b><span></span>
  </button>`).join('')}</div>`;
export const layout=`
  <div class="bd-field" role="region" tabindex="0" aria-label="Court seven"></div>
  <div class="bd-hud">
    <div class="bd-score">${[0,1].map(i=>
      `<div data-side="${i}"><i></i><span></span><strong>0</strong></div>`).join('')}</div>
    <p class="bd-rally" hidden></p>
    <p class="bd-tip" hidden></p>
    <nav>
      ${button('leave','ChevronLeft','Leave badminton')}
      ${button('mute','Volume2','Mute sound')}
      ${button('pause','Pause','Pause (Esc)','aria-keyshortcuts="Escape"')}
    </nav>
    <div class="bd-call" hidden><strong></strong><span></span></div>
    <div class="bd-speed" hidden><b></b><span>mph</span></div>
    <p class="bd-timing" data-side="0" hidden></p><p class="bd-timing" data-side="1" hidden></p>
    <div class="bd-keys"></div>
    <div class="bd-stick"><i></i></div>
    ${pad(0)}${pad(1)}
    <button type="button" class="bd-skip" data-bd="skip" hidden>Replay <em>Skip</em></button>
  </div>
  <div class="bd-dark"></div>
  <div class="bd-shade" hidden>
    <section role="region" aria-labelledby="bd-title">
      ${button('back','X','Close')}
      <small>The Nick · Court 7</small>
      <h2 id="bd-title" tabindex="-1"></h2><div class="bd-copy"></div>
    </section>
  </div>
  <span class="bd-live" role="status" aria-live="polite"></span>`;

const pick=(name,label,options,value)=>`<div class="bd-row" role="group" aria-label="${label}">
  <span>${label}</span><div>${options.map(([key,text])=>
    `<button type="button" data-pick="${name}" data-value="${key}" aria-pressed="${key===value}">${text}</button>`
  ).join('')}</div></div>`;
const check=(name,label,on)=>`<button type="button" class="bd-switch" role="switch" data-set="${name}"
  aria-checked="${on}">${label}<i></i></button>`;
const main=(action,text,glyph='ArrowRight')=>
  `<button type="button" data-bd="${action}" class="bd-main">${text}${icon(glyph,18)}</button>`;
const list=(...options)=>`<div class="bd-options">${options.map(([action,text])=>
  `<button type="button" data-bd="${action}">${text}</button>`).join('')}</div>`;
const cap=k=>`<kbd>${k}</kbd>`;

// Who does what, right where people choose a game.
function controls(set,touch){
  const run=set.auto?'aim':'run and aim';
  if(set.mode==='pair'){
    if(touch)return `<p class="bd-how">Each player gets three buttons. Hold one, slide it toward your
      target and let go to swing.</p>`;
    return KEYS.two.map((k,i)=>`<p class="bd-how"><b>${i?'Right':'Left'}</b>${i?'Arrow keys':'WASD'} to ${run} ·
      ${k.caps.map(cap).join('')} high, soft, hard</p>`).join('')
  }
  const keys=touch?'<b>High</b>, <b>Soft</b> or <b>Hard</b>':KEYS.one[0].caps.map(cap).join('')+' high, soft or hard';
  return `<p class="bd-how">Hold ${keys}. Let go as the rings meet.<br>${
    touch?'Use the stick':'Use the arrow keys'} to ${run}.</p>`
}
export const setup=(set,{touch,small})=>`
  ${pick('mode','Play',[['cpu','Computer'],...(small?[]:[['pair','2 players']]),['practice','Practice']],set.mode)}
  ${set.mode==='cpu'?pick('level','Level',Object.entries(LEVELS),set.level):''}
  ${set.mode==='practice'?pick('feed','Feed',Object.entries(LABELS),set.feed):
    pick('target','Points',[[11,'11'],[15,'15'],[21,'21']],set.target)}
  ${touch&&set.mode==='pair'?'':pick('auto','Footwork',[[true,'Automatic'],[false,'You run']],set.auto)}
  ${controls(set,touch)}
  ${main('start','Play')}
  ${list(['help','How to play'],['leave','Leave'])}`;
export const paused=set=>`
  ${main('resume','Resume','Play')}
  ${check('rings','Timing and landing rings',set.rings)}
  ${check('replays','Replays',set.replays)}
  ${check('ends','Change ends',set.ends)}
  ${check('full','Full match speed',set.full)}
  ${list(['menu','New game'],['help','How to play'],['leave','Leave'])}`;
export const help=touch=>`
  <p>Hold a button to draw your racket back, then let go to swing. The outer ring closes on the shuttle.
    Let go when the rings meet for a <b>clean</b> hit.</p>
  <p><b>High</b> sends the shuttle to the back. <b>Soft</b> drops it over the net. <b>Hard</b> smashes a
    high shuttle and drives a lower one. A longer hold adds power, but the computer may read it.</p>
  <p>${touch?`Push the stick or slide off a button to aim. You can also swipe the court: up for high, down
    for hard, tap for soft.`:'Hold a direction when you hit to aim. Left and right pick a side. Toward the net plays shorter.'}</p>
  <p>Win a rally to score and serve. Lines are in. Standard games go to 15, by two points, with 21 as the
    limit. Players change ends when someone reaches 8.</p>
  <p>Smash from near the net. A smash from the back line is easier to return.</p>
  ${main('back','Back')}`;
export function summary({points,winner},names,stats,note){
  const cell=v=>v||'–',players=stats.players;
  const row=(title,value)=>`<tr><th scope="row">${title}</th>${
    players.map(p=>`<td>${cell(value(p))}</td>`).join('')}</tr>`;
  return `<p class="bd-final">${points[0]} – ${points[1]}</p>
    <table>${players.length>1?`<thead><tr><td></td>${
      names.map(n=>`<th scope="col">${n}</th>`).join('')}</tr></thead>`:''}
      <tbody>
        ${row('Fastest smash',p=>p.fastest&&p.fastest+' mph')}
        ${row('Clean hits',p=>p.hits&&Math.round(p.clean/p.hits*100)+'%')}
        <tr><th scope="row">Longest rally</th><td colspan="${players.length}">${stats.rally} shots</td></tr>
      </tbody></table>
    ${note?`<p class="bd-note">${note}</p>`:''}
    ${main('again','Play again','RotateCcw')}
    ${list(['menu','New game'],['leave','Leave'])}`
}
