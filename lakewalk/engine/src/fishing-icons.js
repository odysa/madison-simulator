import {createElement,FishingRod,FishingHook,BookOpen,MapPin,ChevronDown,
  ChevronRight,ChevronUp,Check,X,Waves,WavesLadder,Footprints,Kayak,
  CircleHelp,RotateCcw,Trophy,Camera,Anchor} from 'lucide';
import {forms} from './fishing-anatomy.js';

const marks={FishingRod,FishingHook,BookOpen,MapPin,ChevronDown,ChevronRight,ChevronUp,
  Check,X,Waves,WavesLadder,Footprints,Kayak,CircleHelp,RotateCcw,
  Trophy,Camera,Anchor};
export const symbol=(name,size=18)=>
  createElement(marks[name],{width:size,height:size,'stroke-width':1.85,'aria-hidden':'true'}).outerHTML;

// Small, original tackle illustrations. Every hook, eyelet and split ring
// remains part of the silhouette as the same art scales down into the HUD.
let serial=0;
function grad(id,colors,diag=false){
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${diag?1:0}" y2="1">${colors.map((c,i)=>
    `<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`
}
const split=(x,y)=>`<circle cx="${x}" cy="${y}" r="2.4" stroke="#373530" stroke-width="1.7" fill="none"/>
  <path d="M${x-2} ${y}q0-4 4-1" stroke="#d3ccc3" fill="none" stroke-width=".87"/>`;
const eye=(x,y)=>`<circle cx="${x}" cy="${y}" r="4.1" fill="#fdf1b1" stroke="#543f1f"/>
  <circle cx="${x-.66}" cy="${y+.25}" r="2.84" fill="#201f21"/>
  <circle cx="${x-1.5}" cy="${y-.8}" r=".82" fill="#f7fff9"/>`;
const hook=(x,y,a=0)=>`<g transform="translate(${x} ${y}) rotate(${a})" fill="none">
  <path d="M0 0v10q0 7-5 7t-4-9m9 2q1 7 5 7t4-9m-17 3-1-3-2 3m18 0 2-3 1 4" stroke="#33312d" stroke-width="1.9"/>
  <path d="M.3 0v12m1 2q6 7 8-1M-1 14q-5 7-8-1" stroke="#caced0" stroke-width=".82"/>
  ${split(0,0)}</g>`;
export function lureArt(id){
  const name='bait-'+(++serial);
  const steel=grad(name+'s',['#3c484a','#c1c5c7','#f8ffff','#727e7c','#292e2d']);
  const metal=`url(#${name}s)`,ink=`url(#${name})`;
  let art,colors,diag=false;
  const body=(path,co=ink,edge='#514125')=>
    `<path d="${path}" fill="${co}" stroke="${edge}" stroke-width="1.08"/>`;
  switch(id){
    case 'jig':
      colors=['#afce24','#f1f960','#bad917','#627512'];
      art=`<path d="M28 29H75C92 28 84 7 71 12L62 17l8-8-.4 4" fill="none" stroke="#38392e" stroke-width="2.6"/>
        ${body('M57 27C79 31 97 20 111 33C124 50 101 66 87 51Q81 42 90 37C86 48 100 50 103 44C108 34 97 32 81 35L57 37Z')}
        ${body('M24 20Q32 23 58 21Q72 22 69 31T54 40L26 39Z')}
        ${Array.from({length:8},(_,i)=>`<path d="M${31+i*4.16} 22q-4 7 0 16" stroke="#53660b" opacity=".52" stroke-width="1.4" fill="none"/>`).join('')}
        ${split(18,17)}
        <circle cx="22" cy="29" r="12" fill="#ed8622" stroke="#773a1d" stroke-width="1.24"/>
        <path d="M12 30q5 10 21 1q-3 11-12 10-8-1-9-11" fill="#ae4418"/>
        <path d="M14 24q4-7 12-4" stroke="#ffdd84" stroke-width="2.4" fill="none"/>${eye(19,27)}`;
      break;
    case 'spoon':
      colors=['#7b8a91','#dde4dd','#fff7eb','#e1ddd1','#848a89'];diag=true;
      art=`${split(14,30)}${hook(103,34,-52)}
        ${body('M14 28C27 15 57 7 84 16C100 21 107 35 97 43C78 59 38 51 14 34Q9 31 14 28Z',metal)}
        ${body('M15 28C33 15 66 9 88 21C104 30 100 40 91 44C69 54 39 46 15 33Z',ink,'#a58d67')}
        <path d="M38 18Q49 14 62 15L85 46Q75 50 60 48Z" fill="#bf2223"/>
        <path d="M25 26Q56 10 83 21M69 15Q87 16 96 27" stroke="#fff6e8" stroke-width="1.65" fill="none" opacity=".83"/>
        ${split(20,30)}${split(95,34)}`;
      break;
    case 'popper':
      colors=['#998354','#e6d1a0','#fff8d9','#e5dab5','#b58a51'];
      art=`${hook(53,39,5)}${hook(97,30,-37)}
        <path d="M95 32Q115 24 124 33L112 32L126 39L99 34L121 46Q104 42 95 32" fill="#cff4e8" stroke="#5a7268" stroke-width=".75"/>
        <path d="M96 32q23 0 29 15M96 32q24-6 26-2" stroke="#a83822" stroke-width="1.8" fill="none"/>
        ${body('M13 14Q36 12 73 21L96 27V33Q61 38 33 42H13Z')}
        <ellipse cx="13" cy="28" rx="5.1" ry="14" fill="#ab241e" stroke="#5a241e"/>
        <path d="M12 17q-5 10 0 23" fill="none" stroke="#f57743" stroke-width="2"/>
        <path d="M23 18Q44 16 68 23" stroke="#fffbed" stroke-width="2" fill="none"/>
        ${eye(27,24)}${split(8,28)}`;
      break;
    case 'crank':case 'minnow':{
      const crank=id==='crank';
      colors=crank?['#294738','#778c42','#c9c944','#f4da72','#e6851f']:
        ['#192f48','#557383','#ccd7cf','#fff7dd','#91978d'];
      const finish=crank?94:106;
      const hull=crank?'M24 24Q36 5 66 17L95 24L95 30Q70 29 56 38Q36 46 23 33Z':
        'M15 26C28 11 53 14 73 20L108 26V30Q82 31 59 35C38 38 21 33 15 29Z';
      art=`${hook(49,crank?40:36,-11)}${hook(finish,30,-41)}
        ${body(crank?'M32 33L11 55Q4 59 4 52L24 29Z':'M29 31L16 45L9 43L21 27Z','#b4c5c3aa','#868b85')}
        ${body(hull)}
        ${crank?[43,55,66,76].map((x,i)=>`<path d="M${x} ${14+i*1.7}l4 1-2 ${14-i*2}Z" fill="#28332a" opacity=".89"/>`).join(''):
          `<path d="M35 32l15-9-3 8 16-8-4 9 17-7-8 6" stroke="#758d8b" stroke-width="1.3" opacity=".7" fill="none"/>`}
        <path d="M29 21Q44 14 72 22" stroke="#fff3bf" stroke-width="1.57" fill="none" opacity=".86"/>
        <path d="M38 22q-6 6 0 13" stroke="#394347" fill="none" stroke-width="1.1"/>
        ${eye(crank?32:26,24)}${split(crank?22:14,28)}`;
      break
    }
    default:
      colors=['#572912','#ce6e32','#ffe4a7','#d98137','#884320','#edb96a'];diag=true;
      art=`${split(10,34)}
        <path d="M10 34H101" stroke="#45403a" stroke-width="2.1"/>
        <path d="M14 33.2H102" stroke="#fff3d6" stroke-width=".8"/>
        ${hook(99,34,-49)}
        ${body('M49 29Q73 24 91 30Q101 34 91 38Q77 44 49 39Z',metal)}
        ${[56,65,74,83].map(x=>`<path d="M${x} 29q-3 5 0 10" stroke="#a9221a" stroke-width="4.43" fill="none"/>`).join('')}
        <circle cx="42" cy="34" r="5.1" fill="${ink}" stroke="#723a19"/>
        <path d="M20 34L20 25L25 23" fill="none" stroke="#735034" stroke-width="2"/>
        ${body('M22 21C34 11 57 6 73 12C86 18 74 31 57 32C43 33 32 28 22 26Q17 24 22 21Z')}
        <path d="M30 20Q43 12 64 13" stroke="#fff4c1" stroke-width="2.13" fill="none"/>
        <path d="M35 27Q57 33 70 23" stroke="#693513" stroke-width="1.64" fill="none"/>
        ${split(25,23)}`
  }
  return `<svg class="bait" viewBox="0 0 132 64" aria-hidden="true"><defs>${steel}${grad(name,colors,diag)}</defs>
    <g stroke-linecap="round" stroke-linejoin="round" transform="rotate(-7 66 32)">${art}</g></svg>`
}
const tint=n=>'#'+n.toString(16).padStart(6,'0');
export function fishArt(id){
  const form=forms[id],key='catch-'+(++serial);
  const long=form.shape.length===15;
  const x=t=>6+114*t,y=h=>30-108*h;
  const k=tint(form.fin),p=tint(form.pelvic),body=grad(key,form.palette.map(tint));
  const panel=form.shape.map(([t,d])=>[x(t),y(d*form.height)]);
  panel.push(...form.shape.map(([t,,b])=>[x(t),y(b*form.height)]).reverse());
  const path='M'+panel.map(([a,b])=>a.toFixed(2)+' '+b.toFixed(2)).join('L')+'Z';
  const h=form.height*108;
  const fins=long?
    `<path d="M80 25q5-11 11-11l7 7-7 6M81 34q5 9 14 9l-3-9" fill="${k}"/>`:
    `<path d="M34 ${32-h}l3-7 2 1 3-4 2 2 3-3 2 3 3-1 2 4 2-1 6 5Q75 ${15-h} 87 ${31-h}L78 24L38 27Z" fill="${k}"/>
      <path d="M41 ${28+h}l10 10 10-3-9-9M64 ${25+h}q10 11 20 4l-8-9" fill="${p}"/>`;
  let pigment='';
  if(['perch','small','gill','musky'].includes(id)){
    pigment=[33,42,52,62,71,80,88].map((x,i)=>
      `<path d="M${x} 9l6 0-1 ${28-i}Z" fill="#283e27" opacity="${id==='perch'?.83:.47}"/>`).join('')
  }
  if(id==='pike')pigment=Array.from({length:21},(_,i)=>
    `<ellipse cx="${34+(i%7)*8+4*(i%2)}" cy="${25+4*Math.floor(i/7)}" rx="2" ry="1.26" fill="#e7dfa1"/>`).join('');
  if(id==='large')pigment='<path d="M34 27L93 30L67 32L45 31L36 34Z" fill="#253a28"/>';
  if(id==='gill')pigment+='<path d="M14 26L35 24L30 37L16 35Z" fill="#367381"/><ellipse cx="36" cy="28" rx="5" ry="2.6"/>';
  const tx=form.tail*113;
  const nose=x(form.eye[0]),cheek=x(form.head);
  return `<svg class="species" viewBox="0 0 126 60" aria-hidden="true"><defs>${body}
    <clipPath id="${key}clip"><path d="${path}"/></clipPath></defs>
    <g stroke="#4c472b" stroke-width=".72" stroke-linejoin="round">${fins}
      <path d="M95 28L119 ${30-tx}Q${119-form.fork*183} 30 119 ${30+tx}L95 32Z" fill="${k}"/>
      <path d="${path}" fill="url(#${key})"/>
      <g clip-path="url(#${key}clip)" stroke="none">${pigment}</g>
      <path d="M${cheek-5} ${30-h*.67}q9 8 0 ${h*1.31}M7 30q8 1 ${long?15:8} 2" fill="none" stroke="#433e23"/>
      <path d="M${cheek+1} 31l19 4-12 3-8-4Z" fill="${k}"/>
      <circle cx="${nose}" cy="27" r="${long?2.16:2.72}" fill="${tint(form.iris)}"/>
      <circle cx="${nose}" cy="27" r="1.46" fill="#182023"/>
      <circle cx="${nose-.58}" cy="26.1" r=".61" fill="white" stroke="none"/>
    </g></svg>`
}
