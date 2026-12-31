/**
 * Our own illustrated tavern. No source photographs, copies of historic
 * wall paintings or scanned marks enter this sheet. The room, subjects,
 * colours and some short sign names are based on the references in
 * docs/rathskeller.md. The scratched initials are fictional as well.
 *
 * Rebuild with: RATH_FONTS=/path/with/PirataOne-Regular.ttf \
 *               node tests/rathskeller-art.mjs --write
 * Inkscape with Fontconfig, DejaVu, Pirata One and ImageMagick 7.
 */
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {writeFileSync,mkdirSync,copyFileSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {paintings} from '../src/rathskeller-print.js';

const out=fileURLToPath(new URL('../public/inside/',import.meta.url));
const count=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const pair=f=>f(-1)+f(1),choose=(a,i)=>a[i%a.length];
function dice(seed){
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return (seed>>>8)/16777216
  }
}
const colors={
  ink:'#45261d',rust:'#98322a',rust2:'#b85834',earth:'#875331',foxy:'#cc933e',
  butter:'#efc378',linen:'#f2ce87',moss:'#56603c',clay:'#a15037',brown:'#794629',
  indigo:'#394758',lake:'#415956',smoke:'#564243',sky:'#77999c',mid:'#7d734f'
};
const {ink,rust,earth,foxy,butter,moss,brown,indigo,lake,smoke,sky}=colors;
const sans='DejaVu Sans',serif='DejaVu Serif',script='Pirata One';
const sq=x=>Math.round(x*100)/100;
const paint=(fill='none',stroke='none',line=1)=>`fill="${fill}" stroke="${stroke}" stroke-width="${line}"`;
const tag=(s,body)=>`<g ${s}>${body}</g>`;
const alpha=(a,body)=>tag(`opacity="${a}"`,body);
const at=(x,y,body,a=0,u=1,v=u)=>tag(`transform="translate(${sq(x)} ${sq(y)}) rotate(${sq(a)}) scale(${u} ${v})"`,body);
const shift=(x,y,s,body,a=0)=>at(x,y,body,a,s);
const line=(d,c=ink,w=2)=>`<path d="${d}" ${paint('none',c,w)}/>`;
const shape=(d,c,b=ink,w=2.36)=>`<path d="${d}" ${paint(c,b,w)}/>`;
const box=(x,y,d,w,f,b='none',n=2,r=0)=>`<rect x="${x}" y="${y}" width="${d}" height="${w}" rx="${r}" ${paint(f,b,n)}/>`;
const dot=(x,y,r,f,b='none',n=1,q=r)=>`<ellipse cx="${sq(x)}" cy="${sq(y)}" rx="${sq(r)}" ry="${sq(q)}" ${paint(f,b,n)}/>`;
const letters=(x,y,s,t,c=ink,f=script,weight='normal',space=0,anchor='middle')=>
  `<text x="${x}" y="${y}" font-size="${s}" font-family="${f}" text-anchor="${anchor}" font-weight="${weight}" letter-spacing="${space}" fill="${c}" stroke="none">${t}</text>`;
const arcText=(r,spacing,size,text,c=ink,f=script,center=0)=>{
  const width=m=>spacing*('ijl .,!'.includes(m)?.47:'WM'.includes(m)?1.28:1);
  let x=-Array.from(text).reduce((x,m)=>x+width(m),0)/2;
  return count(text.length,i=>{
    const w=width(text[i]),a=center+(x+w*.5)/r*180/Math.PI;x+=w;
    return at(0,0,letters(0,-r,size,text[i],c,f),a)
  })
};
const tint=(id,a,b,horizontal=false)=>`<linearGradient id="${id}" x2="${horizontal?1:0}" y2="${horizontal?0:1}">`+
  `<stop offset="0%" stop-color="${a}"/><stop offset="100%" stop-color="${b}"/></linearGradient>`;
const defs=tint('dawn','#f6d593','#d6975a')+tint('paper','#f6d790','#d09952')+tint('olden','#ffc66d','#945638')+
  tint('ochre','#ffedb3','#c2833e',true)+tint('field','#778469','#b6a667')+tint('tin','#f0d791','#987d49',true)+
  tint('mount','#829087','#48503d')+tint('water','#93bbc0','#447275')+tint('sky','#9cabb2','#fee8b1')+
  tint('sky2','#8a9684','#ffdc89')+tint('cloth','#844637','#462017')+tint('wear','#b78958','#896941')+
  tint('food','#ffdf97','#e79944')+tint('slate','#374a4e','#233236')+tint('stein','#bfc3ad','#87795b',true)+
  `<pattern id="lines" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" fill="none" stroke="#3f211a" opacity=".69" stroke-width="1.16"/></pattern>`;

// Draw in measured wall proportions. The packer scales these logical
// units independently onto each cell in the print sheet.
function panel(id,w,h,s){
  const [x,y,u,v]=paintings[id];
  return `<defs><clipPath id="cp${id}"><rect x="0" y="0" width="${w}" height="${h}"/></clipPath></defs>`+
    at(x+2,y+2,tag('clip-path="url(#cp'+id+')"',s),0,(u-4)/w,(v-4)/h)
}
const engraving=(d,fill,c=ink,w=2.8)=>shape(d,fill,c,w)+alpha(.36,shape(d,'url(#lines)','none'));
function ring(x,y,r,w=2.1,c=ink){return dot(x,y,r,'none',c,w)}
function bloom(o=rust){
  return count(7,i=>at(0,0,dot(0,-10.2,5.1,o,ink,1.4,7.6)+dot(0,-11,1.6,butter),i*360/7))+
    dot(0,0,5.8,'url(#paper)',ink,1.42)
}
function leaf(c=moss){
  return shape('M0,0Q-4,-5 -14,-13Q-8,-14 -11,-20Q-20,-25 -16,-35Q-7,-35 -1,-44Q0,-40 9,-35Q5,-31 13,-27Q19,-21 10,-16Q7,-14 13,-10Q8,-5 0,0Z',c,ink,1.57)+
    line('M0 4Q3 -18 -1 -41M1 -9L-10 -26M1 -13L10 -26M1 -22L-5 -33',butter,1.27)
}
function scrollEnd(right=false){
  return line('M0,0C-30,-24 -14,-49 17,-67C74,-101 106,-39 69,-17C36,2 19,-40 44,-44C60,-48 61,-32 49,-33',ink,4.1)+
    line('M-4,-13C-20,-77 84,-95 67,-44',earth,2.7)+
    shift(17,-66,.76,leaf(right?foxy:moss),-16)+shift(0,-55,.65,leaf(),-52)+
    shift(71,-62,.88,leaf(),39)+shift(60,-71,.69,leaf(earth),6)+shift(78,-32,.61,leaf(earth),121)+
    shift(43,-41,.48,bloom(right?moss:rust))
}
function vines(seed,n=8){
  const r=dice(seed);
  let s='',x=0,y=0;
  for(let i=0;i<n;i++){
    const u=(r()-.5)*33,v=y-19-r()*18;
    s+=line(`M${sq(x)},${sq(y)} Q${sq(x-3)},${sq((y+v)/2)} ${sq(u)},${sq(v)}`,ink,2.83);
    s+=shift(u,v,.62+r()*.57,leaf(i%2?moss:earth),i%2?66:302);
    if(i%4===0)s+=shift(u,v,.712,bloom(i%3?rust:foxy),21);
    x=u;y=v
  }
  return s
}
function emblem(which){
  const d='M0,-70Q39,-68 56,-56V7C55,41 29,55 0,69Q-55,50 -56,9V-56Q-22,-70 0,-70Z';
  const fill=which?lake:rust;
  let s=shape(d,'url(#paper)',ink,3)+shift(0,-1,.876,shape(d,fill,ink,2));
  s+=pair(a=>shift(33*a,-37,.41,bloom(foxy)));
  if(which===2){
    s+=letters(0,24,69,'W',butter,serif,'bold')
  }else if(which){
    for(const x of [-27,27,0])s+=at(x,x===0?15:-12,
      shape('M-12,-7H12L8,8Q0,15 -8,8ZM0,12V22M-8,22H8',butter,ink,1.8))
  }else{
    s+=line('M-34 -11q8 -4 17 0t17 0t17 0t17 0 M-34 0q8 -4 17 0t17 0t17 0t17 0',butter,4);
    s+=shift(0,26,.81,bloom(butter))
  }
  return s
}
function stein(){
  return shape('M11,-27 Q34,-36 30,-17Q28,0 13,-2L13,-8Q24,-11 24,-19Q26,-25 13,-21Z','url(#tin)')+
    shape('M-13,0L-11,-36H13L15,0Z','url(#stein)')+
    box(-14,-5,31,5,'url(#paper)',ink,1.8)+box(-13,-35,28,5,'url(#paper)',ink,1.8)+
    shape('M-13,-33Q-19,-41 -11,-44Q-4,-50 1,-42Q11,-47 14,-37Q17,-29 10,-32Q3,-26 -4,-34Q-11,-30 -13,-33Z','#f7dcab',ink,1.94)+
    dot(1,-18,8,sky,ink,1.8,10)+shift(1,-18,.38,bloom(butter))
}
function quill(){
  return engraving('M-6,-17Q-20,-67 5,-95L9,-76L13,-98Q22,-114 25,-129C43,-92 26,-63 10,-59L18,-57Q-1,-29 -6,-17Z','url(#paper)')+
    line('M-13 22L20 -101',ink,3)
}
function book(){
  return shape('M0,-14Q-29,-28 -62,-21L-66,27Q-30,20 0,36Q20,21 65,24L55,-19Q27,-24 0,-14Z',rust,ink,4)+
    shape('M0,-18Q-25,-35 -57,-26L-62,20Q-32,16 0,29Q25,17 61,20L54,-26Q25,-32 0,-18Z','url(#paper)',ink,2.3)+
    line('M0 -18V27M-57 -20V18M56 -20V17',earth,2.2)+
    pair(a=>count(6,i=>at(0,i*5.1,line('M7 -13Q27 -21 49 -19',ink,1.32),0,a,1)))
}
function hands(x,y,thing,raise=0){
  return at(x,y,thing+shape('M-16,-10Q-6,-18 1,-16Q4,-11 -4,-6Q9,-9 6,-5Q8,-1 3,3Q-2,10 -18,6Z','#d59158',ink,2.22)+
    line('M-4 -2H5M-4 3L3 2',brown,1.25),raise)
}

// Half-length figures. Every face has its own profile, locks, expression,
// cap, hand pose and sash. Outline in umber before laying in the highlights.
const coats=[lake,rust,'#a9743b',smoke,'#6c7244','#944633',indigo,'#77552f','#59352b'];
function scholar(i,c,head=0){
  const curl=choose([ink,brown,earth,'#cbc09a','#712f1f'],i),moustache=i%4!==2;
  const cheek=choose(['#e3a963','#d09563','#edae77','#c4884e'],i);
  const cap=choose(coats,i+3);
  const chin=i%2===0?'Q26,17 15,23Q6,30 -11,16L-16,2':'Q30,18 14,25Q6,29 -10,18L-12,10';
  const linework='M-16 13Q-26 2 -18 -18Q-3 -35 18 -24Q25 -20 23 -7L31 -1Q32 3 24 4L23 9'+chin+'Z';
  let face=shape(linework,cheek,ink,2.5);
  face+=alpha(.56,dot(11,4,6,'#b94936','none',1,4));
  face+=line('M13 -14Q19 -17 24 -12M16 -8L23 -7',ink,2.1)+dot(20,-7,1.92,ink);
  face+=line('M25 4L21 2M13 16L19 15',brown,1.45);
  face+=shape('M10 8Q16 11 25 8Q17 17 10 8Z',rust,ink,1.7);
  face+=alpha(.63,line('M18 -4L17 2M12 20L8 17M16 22L13 19M8 -10L4 -7',butter,1.12));
  face+=shape('M-10 7C-5 24 -21 24 -26 17Q-34 15 -30 6Q-36 5 -29 -7Q-31 -25 -13 -30Q1 -34 19 -26Q21 -12 7 -15Q9 -6 0 -6Q0 3 -10 -2Z',curl,ink,1.76);
  for(const [x,y] of [[-23,13],[-21,4],[-8,-11],[-19,-9],[-29,-3]]){
    face+=at(x,y,line('M-3 0C-2 -8 10 -5 5 1Q3 4 1 0',ink,1.5)+line('M-4 -1Q-3 -7 3 -6',foxy,1.1))
  }
  face+=shape('M-4 6Q-11 -6 -1 -4L2 3L2 8Q-4 12 -4 6Z',cheek,ink,1.62)+line('M-5 -1L-2 5',brown,1.5);
  if(moustache)face+=shape('M19,5Q24,3 27,7Q18,6 15,10Q9,12 3,6Q9,9 13,5Q16,3 19,5Z',i===3?'#b5ad90':ink,ink,1.51);
  if(i===3||i===8)face+=engraving('M0,6Q8,15 18,18Q26,17 26,12Q34,29 21,39L17,31Q10,35 5,31L7,27C-4,21 0,17 0,6Z',curl,ink,2);
  if(i%3===0)face+=ring(17,-7,8,1.77,ink)+line('M9 -7L2 -4',ink,2);
  if(i%4===0){
    face+=engraving('M-40 -26L-28 -35Q-13 -36 -4 -61Q7 -46 17 -35L35 -22Q11 -12 -40 -26Z',cap)+
      shape('M-26,-29L-25,-37L13,-34L22,-26Q5,-22 -26,-29Z',butter,ink,2)+shift(-23,-31,.31,quill(),-36)
  }else if(i%4===1){
    face+=engraving('M-23,-24L-28,-35L-46,-43L-2,-54L42,-39L23,-34L20,-23Q-10,-28 -23,-24Z',indigo)+
      line('M-29 -36L8 -33L39 -39M30 -39V-19',butter,2.33)+dot(30,-17,3,foxy,ink)
  }else{
    face+=engraving('M-25 -20Q-42 -23 -28 -38Q-22 -44 4 -39Q33 -37 25 -23Q9 -15 -25 -20Z',cap,ink,2.5);
    face+=shape('M-23,-19L-19,-28Q10,-23 27,-27L22,-20L32,-16L3,-14Z',c,ink,2);
    face+=line('M-18 -25Q-4 -22 22 -24',butter,1.8)+shift(-19,-28,.46,bloom('#d89037'))
  }
  return shift(0,-83,1.04,face,head)
}
function bunting(x,y,c){
  return at(x,y,shape('M0 0Q19 -8 34 0L41 34L23 27L8 38Z',c)+
    shape('M-2 0Q18 17 39 -3L30 13Q20 25 8 14Z','url(#paper)')+
    dot(16,3,7.6,foxy,ink,2)+line('M12 3L16 8L21 -2',ink,2))
}
function guest(i,toast=true,leader=false){
  const c=choose(coats,i),trim=choose([butter,'#c66539',foxy,sky],i+1),gesture=toast||i%2;
  const long=leader||i%3===0;
  let a=gesture?
    engraving('M18,-48Q35,-52 49,-47L62,-81L88,-82C83,-34 69,-13 46,-13L19,-19Z',c)+
    shape('M58,-76L59,-89L89,-88L89,-77Q72,-73 58,-76Z',butter)+
    hands(80,-94,toast?stein():shift(0,0,.418,quill(),13),7):
    engraving('M6,-52Q46,-54 64,-22L84,-14L70,6Q6,3 -2,-28Z',c);
  a+=engraving('M-53,31L-48,-23Q-59,-47 -30,-58L-16,-66L9,-63Q40,-52 33,-17L43,34Z',c)+
    shape('M-13,-55L-11,-68L7,-69L10,-52Z','#cf8f4d')+
    shape('M-9,-57Q8,-51 18,-59L30,-17L13,-29L21,-18L10,-27Z','url(#paper)')+
    shape('M-24,-60L-12,-71L1,-49L19,-5L-5,-25L-3,-36L-17,-39Z',trim,ink,2);
  a+=count(5,j=>dot(28+.67*j,-34+j*11,2.77,foxy,ink,1.2));
  a+=shape('M-34,-54L22,33H40L-23,-61Z',long?butter:rust,ink,1.74)+
    line('M-24 -54L30 29',long?rust:butter,3.2)+line('M-31 -53L21 29',long?lake:butter,1.75);
  a+=line('M28 -36Q37 -17 32 9M-44 17L-32 11M-44 23L-35 17',ink,1.56);
  a+=scholar(i,c,-14+i%4*6);
  if(leader||!gesture){
    a+=engraving('M-31,-46C-51,-59 -73,-17 -48,-2Q-35,12 -3,6L-7,-21L-36,-24Z',c)+
      shape('M-18,-23L-7,-26L0,6H-12Z',butter)+
      hands(11,-11,leader&&!toast?shift(23,0,.675,book(),-8):'')
  }else{
    a+=engraving('M-35,-46Q-53,-53 -59,-11Q-66,15 -22,21L5,10L-5,-8L-34,-9Q-19,-32 -35,-46Z',c)+
      line('M-48 -15L-31 -10M-45 -33L-38 -29M-56 1Q-41 10 -32 8',trim,1.9)+
      shape('M-13,-9L-3,-13L9,10L-5,15Z',butter)+hands(12,-5,'',-13)
  }
  return a+bunting(-22,-34,trim)
}

function hearthArt(cheers){
  // 820 × 800. Keep the fire opening clear below y = 545. The old ceiling
  // lamp crosses the painting in front of the top of the arch.
  let a='';
  const title=cheers?'Es lebe die Freundschaft!':'Mit Feder und Tinte';
  const leader=cheers?0:3;
  a+=shape('M50 433A360 360 0 0 1 770 433L755 438A345 345 0 1 0 65 438Z',earth,ink,3);
  a+=line('M56 432A354 354 0 0 1 764 432',butter,3);
  a+=pair(s=>at(410,487,
    shape('M217 -263L278 -218L310 -162L266 -165L254 -128L207 -212Z','url(#paper)')+
    shape('M215 -272L247 -251L234 -209Z',earth)+
    line('M236 -238L292 -182L260 -185L249 -161',rust,2),0,s,1));
  a+=shape('M161 261A337 337 0 0 1 659 261L600 292A275 275 0 0 0 220 292Z','url(#paper)',brown,2.8);
  a+=line('M165 261A334 334 0 0 1 655 261M219 285A280 280 0 0 1 601 285',rust,2.4);
  a+=at(410,488,arcText(289,19.35,45.1,title,ink));
  for(const s of [-1,1]){
    a+=at(410,0,shift(296,715,1.05,vines(353+s,11),4)+
      shift(291,490,.8,scrollEnd(true),-63)+shift(224,659,.51,emblem(s>0?1:0),17)+
      shift(270,697,.8,cheers?stein():quill(),-23),0,s,1);
  }
  a+=at(410,351,guest(leader,cheers,true),cheers?-8:5,cheers?-1.037:1.022,1.033);
  for(let i=0;i<3;i++)for(const s of [-1,1]){
    const z=.565+i*.156,j=1+i+(s>0?4:0);
    a+=at(410+s*(109+i*51),363+i*42,guest(j,cheers),s*(i*8-3),-s*z,z)
  }
  a+=shape('M316 360H504L588 457Q518 486 410 472Q296 487 232 452Z','url(#wear)',ink,3.7);
  a+=line('M323 367H500L550 448M349 367L303 444M418 368L420 459M480 370L521 451',brown,1.8);
  a+=line('M316 375Q388 417 443 401M303 423L369 428M369 441L398 445',foxy,2);
  if(cheers){
    for(const [u,v,q] of [[377,392,1.17],[432,423,1.33],[443,384,.91],[310,436,1.09]])a+=shift(u,v,q,stein());
    a+=shift(490,410,.661,bloom())
  }else{
    a+=shift(419,419,1.21,book(),7)+shift(328,409,.651,book(),-13)+
      dot(495,431,25,ink,'none',1,14)+shift(496,426,.83,quill(),26)
  }
  for(const s of [-1,1]){
    a+=at(410,0,shape('M-7 456Q46 420 93 451Q130 467 183 452Q249 422 272 456Q209 456 230 490Q163 470 149 557Q115 516 67 517Q37 494 -10 507Z','#ab673b',ink,3)+
      line('M1 476C78 469 136 440 200 478Q142 476 152 521Q75 503 11 496',ink,3.3)+
      shift(28,490,.94,scrollEnd(true),52)+shift(126,487,.79,scrollEnd(),38)+
      shift(104,484,.734,bloom(earth))+shift(195,470,.78,bloom(moss)),0,s,1)
  }
  a+=shift(410,477,1.74,bloom(cheers?rust:lake),-10);
  return alpha(.862,a)
}



// Wall emblems are deliberately grouped around, rather than under, each
// sconce. A little of the plaster shows through the washes.
function lyre(){
  return engraving('M0 41Q-55 87 -53 35Q-47 -5 0 -21Q33 -11 46 18Q56 42 35 56Q17 68 0 41Z','url(#olden)')+
    shape('M-4 -1L-7 -120H8L3 2Z',earth,ink,2)+dot(-2,15,17,ink,brown,2)+ring(-2,15,19,1.4,butter)+
    box(-18,37,35,5,ink,brown,2)+box(-7,-134,15,32,rust,ink,2,4)+
    count(4,i=>line(`M${-5+i*3.25} -123V39`,butter,1.08))+
    count(6,i=>dot(i%2===0?-11:11,-130+i*4,2.9,butter,ink,1.38))
}
function owl(){
  let s=engraving('M-58,-55L-69,-89Q-22,-76 0,-70L67,-87L58,-48Q64,0 49,45L23,89H-19L-47,43Q-73,-27 -58,-55Z',earth);
  s+=shape('M-40,15Q-28,-12 0,1Q33,-7 38,12L18,78Q6,83 -22,79Z',butter);
  for(const u of [-1,1]){
    s+=at(0,0,engraving('M37,-2Q68,-14 71,13Q69,45 51,58Q48,67 26,68L31,55L21,58Q47,23 37,-2Z',lake)+
      dot(25,-29,30,'url(#paper)',ink,2.9)+dot(22,-27,16,foxy,ink,2.27)+
      dot(22,-27,9.5,ink)+dot(17,-30,3.2,butter)+
      line('M7,-48Q29,-70 57,-41M49,11Q52,30 36,45',butter,2.4),0,u,1)
  }
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=(j-1)*(17-i),y=15+i*14;
    s+=at(x,y,line('M-6,-2L0,2L6,-2',earth,2))
  }
  return s+shape('M-10,-15Q-2,-21 10,-15L0,4Z',foxy)+
    shift(0,91,.94,book())+pair(u=>count(3,j=>dot(u*(11+j*6),78,3.7,foxy,ink,1.9,8)))
}
function trophy(){
  return pair(u=>at(0,0,engraving('M35,28Q23,57 -12,56C-99,46 -86,-56 -41,-64Q-32,-66 -34,-58Q-46,-49 -50,-32C-61,17 -14,38 27,5Z','url(#olden)')+
    shape('M25,29L10,2L38,-16L54,22Z','url(#tin)',ink,2)+
    line('M-54,-41Q-64,-2 -35,19M-29,25Q-3,42 20,30',butter,3.4),0,u,1))+
    shift(0,-2,.541,emblem(0))
}
function keg(){
  const barrel=engraving('M-49,-74Q-75,-6 -49,67Q-7,82 49,67Q72,0 49,-74Q-6,-58 -49,-74Z','url(#wear)');
  return barrel+dot(0,-73,49,earth,ink,2,9)+
    count(7,i=>line(`M${(i-3)*13} -65Q${(i-3)*22} 0 ${(i-3)*13} 70`,ink,1.52))+
    count(3,i=>at(0,-55+i*52,shape('M-57,-6Q2,11 57,-6V6Q3,21 -57,6Z','url(#stein)',ink,2)))+
    shift(0,4,.513,emblem(1))+shift(-51,79,1.51,stein(),-7)+shift(57,82,1.615,stein(),7)
}
function sailor(){
  return shape('M-93,25Q-32,35 94,21L58,53H-48Z',lake,ink,2.6)+
    count(3,i=>at(-96+i*19,56+i*11,line('M0,0Q16,6 32,0T64,0T96,0T128,0T160,0',indigo,2.9)))+
    line('M4,29V-113',ink,4)+
    engraving('M14,-98L80,14Q43,3 13,16Q39,-15 14,-98Z','url(#paper)')+
    engraving('M-7,-79Q-23,-21 -66,0Q-29,1 -6,11Z','#e0cda1')+
    shape('M6,-119L43,-108L7,-101Z',rust,ink,2.3)+line('M-13,-56L-26,-8M30,-52L57,6',rust,2.1)
}
function alcove(which){
  const symbols=[lyre,owl,keg,sailor,()=>quill()+shift(21,44,1.17,book(),6),trophy];
  const signs=['Die Musik','Die Weisheit','Gemütlichkeit','Am See','Die Bücher','Das Fest'];
  let a=at(150,115,symbols[which](),which===0?29:0,.811);
  a+=pair(u=>at(150,138,shift(67,57,.70,scrollEnd(),-29)+
    shift(109,36,.46,vines(188+which+u,7),5)+shift(58,25,.63,leaf(),48)+
    shift(74,9,.74,bloom(which%2?earth:moss)),0,u,1));
  a+=shape('M13 299Q150 365 286 299L268 363Q148 427 32 359Z','url(#paper)',earth,2.6);
  a+=line('M21 310Q156 373 278 310M31 353Q157 413 269 353',rust,2);
  a+=at(150,62,arcText(-313,19,39,signs[which],ink));
  a+=at(150,401,line('M-77 -15Q-64 15 -20 1L0 -3L18 1Q66 18 73 -19',brown,2.8)+shift(0,0,.65,bloom(moss)));
  return alpha(.863,a)
}

function ballad(singer){
  const i=singer?6:8;
  const coat=choose(coats,i);
  let a=at(187,248,pair(s=>at(0,0,shape('M-40 -9H-1L-3 57L-10 74L-31 71L-38 48Z',coat)+
    shape('M-35,68L-6,70L-3,121L-31,120Z','url(#paper)')+
    engraving('M-29,106L-8,107L6,133Q-31,148 -52,133L-50,126L-29,119Z',earth)+
    shape('M-38 81H-4L-6 91L-39 89Z',rust),0,s,1))+
    engravedLegs()+guest(i,!singer,true)+
    (singer?shift(41,19,.868,lyre(),53):shift(-39,-10,.625,sailor(),-9)),singer?-6:5,1.21);
  a+=pair(u=>at(186,336,shift(96,42,1.022,scrollEnd(u<0),16)+
    shift(135,-7,.72,vines(684+u,8),u*7),0,u,1));
  a+=at(182,257,arcText(196,19,41,singer?'Der Sänger':'Der Segler',ink));
  a+=pair(u=>at(182,249,shift(126,-123,.88,bloom(rust),13)+shift(121,-129,.83,leaf(moss),29),0,u,1));
  return alpha(.817,a)
}
function engravedLegs(){
  return shape('M-50,6Q0,10 42,-1L39,15Q-6,23 -51,18Z',earth)+box(-16,3,27,19,foxy,ink,2,4)+box(-10,7,16,11,earth)
}
function largeScroll(){
  // A scrolling parchment with low crests hangs across the long west wall.
  let a='';
  for(const side of [-1,1]){
    a+=at(714,148,
      shift(94,-62,1.02,scrollEnd(true),-16)+shift(59,45,.51,emblem(side>0?1:0),-4)+
      shift(41,51,1.11,scrollEnd(),69)+shift(203,42,.84,scrollEnd(),133)+
      shift(252,-61,1.16,scrollEnd(),23)+shift(395,52,.94,scrollEnd(true),102)+
      shift(453,-11,.87,scrollEnd(),-14)+shift(476,39,.79,emblem(side>0?0:1),-5)+
      at(583,54,guest(side>0?5:7,side>0),4,-.83,.83)+
      shift(589,116,.64,scrollEnd(true),77),0,side,1)
  }
  a+=pair(side=>at(714,148,shape('M75,-32Q147,-11 185,-70Q219,-103 276,-55L313,-17Q351,21 418,-3L424,28Q365,65 304,23L262,-8Q225,-33 199,2Q165,55 68,22Z','url(#paper)')+
    shape('M419,-3Q446,-17 436,-57Q425,-70 399,-57Q425,-45 419,-3Z',earth)+
    shape('M404,-58L448,-58L479,-34L469,-75L492,-90Q436,-108 404,-58Z','url(#paper)')+
    line('M78 -26Q149 -4 193 -65Q221 -97 272 -51L310 -13Q351 24 413 5',rust,2.14)+
    line('M76 16Q168 38 191 5Q222 -38 264 -16L306 17Q354 53 416 24',earth,1.8),0,side,1));
  const inscriptions=['Gemeinsam am See','Unter einem Dach'];
  for(let i=0;i<2;i++){
    const s=i?1:-1,phrase=inscriptions[i];
    a+=count(phrase.length,j=>{
      const x=i?97+20.2*j:397-20*j;
      const wave=u=>-3.2-48*Math.exp(-(((u-223)*.0154)**2))+22*Math.exp(-(((u-378)*.0109)**2));
      const y=wave(x);
      return at(714+s*x,161+y,letters(0,0,30,phrase[j],ink),s*Math.atan((wave(x+5)-wave(x-5))*.1)*57.29578)
    })
  }
  a+=dot(714,134,83,'url(#dawn)',ink,3.6)+ring(714,134,77,5,rust)+ring(714,134,69,2.2,brown)+
    shift(714,132,.90,emblem(2))+shift(714,239,.56,emblem(0));
  a+=pair(u=>at(714,134,shift(62,44,.514,bloom(foxy))+shift(62,-42,.55,bloom(rust)),0,u,1));
  return alpha(.914,at(0,15,a,0,1,.898))
}


// Two original scenic panels. The first looks inland toward a fictitious
// hill town. The second looks across a windy blue lake to a distant shore.
function roof(x,y,w,h,c='#ae5933'){
  return at(x,y,shape(`M${-w*.55} 0L${-w*.44} ${-h}H${w*.359}L${w*.54} 0Z`,c,'#703724',1.2)+
    line(`M${-w*.28} ${-h*.97}H${w*.296}`,'#ffa550',1.34))
}
function abbey(seed,castle=false){
  const r=dice(seed);
  let a='';
  const house=(x,y,w,h,tower=false)=>{
    const m=tower?w*.5:w*.2;
    let o=box(0,-h,w,h,tower?'#ceab70':'#e5bb70','#64503b',1.5)+box(0,-h,m*.6,h,'#98754f');
    if(tower){
      o+=engraving(`M-2 ${-h}L${w/2} ${-h-w*1.61}L${w+2} ${-h}Z`,castle?lake:rust,ink,1.51);
      o+=line(`M${w/2} ${-h-w*1.42}v-20`,ink,1.6);
      o+=dot(w/2,-h-w*1.69,2.6,butter,ink,1)
    }else o+=roof(w/2,-h,w,9+r()*24,r()<.33?'#8d4c32':'#ba6734');
    const n=Math.max(1,Math.floor(w/12)),k=Math.floor(h/17);
    for(let j=0;j<k;j++)for(let i=0;i<n;i++){
      const u=w*(i+.5)/n;
      o+=box(u-2.14,-h+5+16*j,4.8,tower?10:6.78,r()<.17?butter:ink,'none',1,2.1)
    }
    return at(x,y,o)
  };
  for(let j=0;j<18;j++){
    const u=(r()-.5)*257;
    a+=house(u,Math.abs(u)*.37+11,16+44*r(),29+r()*26)
  }
  a+=house(-66,14,127,45);
  a+=house(-49,11,22,76,true);
  a+=house(-15,5,30,93,true);
  a+=house(31,16,24,74,true);
  for(let j=0;j<12;j++){
    const u=(r()-.5)*198;
    a+=house(u,Math.abs(u)*.27+22,16+44*r(),18+r()*23)
  }
  return a
}
function grove(seed,w,n,scale=1,trees=false){
  const r=dice(seed);
  const c=['#96522c','#5f5e30','#8d6629','#3c4d33','#7e7337','#d08a37'];
  return count(n,i=>{
    const x=w*r(),y=r()*16,h=(8+r()*26)*scale;
    let a='';
    if(trees)a+=line(`M0 3L${sq(1.1*r())} ${sq(-h*1.01)}`,ink,1.45);
    const color=c[r()*c.length|0];
    a+=dot(0,-h*.51,h*.39,color,'#3f4429',1,h*.55);
    a+=dot(-h*.28,-h*.48,h*.261,color,'none',1,h*.39);
    a+=dot(h*.23,-h*.49,h*.223,color,'none',1,h*.361);
    for(let j=0;j<6;j++)a+=alpha(.56,dot((r()-.5)*h*.626,-h*(.537+r()*.37),h*r()*.154,'#c5a04b'));
    a+=alpha(.65,line(`M0 -1L0 ${sq(-h*.52)}M0 ${sq(-h*.19)}l${sq(-h*.217)} ${sq(-h*.164)}`,ink,.75));
    return at(x,y,a)
  })
}
function bird(){
  return shape('M0 0Q-11 -13 -25 -7Q-9 -8 0 4Q9 -8 24 -7Q10 -13 0 0Z',ink,ink,1.12)
}
function landscape(blue=false){
  const W=1140,H=blue?558:390,r=dice(773);
  let s=box(0,0,W,H,blue?'url(#sky)':'url(#sky2)');
  s+=alpha(.84,dot(719,151,51,'#ffe7ac'));
  for(let i=0;i<19;i++){
    const x=r()*1190,y=26+r()*134;
    s+=alpha(.34,at(x,y,shape('M-121 1Q-96 -2 -63 -9Q-57 -23 -18 -19Q-2 -5 25 -13Q55 -5 118 5Z',blue?'#fff1d3':'#f2e4ac','none'),-2,r()*1.4+.6,r()*.89+.51))
  }
  s+=shape('M0 151Q60 122 179 189Q289 153 372 162Q461 117 544 172Q657 185 754 167Q859 115 912 174Q978 194 1144 147V406H0Z','#93966e','none');
  s+=shape('M0 202Q142 147 257 210Q439 153 510 198Q569 231 631 208Q683 177 741 194Q940 252 1149 139V435H0Z',blue?'#708074':'url(#mount)','none');
  if(blue){
    s+=shift(0,214,1,grove(111,1140,149,.73));
    s+=box(0,225,1140,360,'url(#water)')+box(0,225,1140,3,'#badae3');
    for(let i=0;i<620;i++){
      const x=r()*1150,y=228+r()*346;
      s+=alpha(.08+r()*.481,box(sq(x),sq(y),sq(4+r()*37),sq(.8+r()*2.52),i%3===0?lake:'#e3e8cf'))
    }
    const sail=(x,y,z,flip)=>{
      const mast=shape('M0 -163L-97 -6Q-58 -13 0 -7Z','#f2e3bb',ink,2)+
        shape('M8 -128Q26 -54 93 -13Q64 -15 9 -11Z','#ffe8cb',ink,1.72)+
        line('M0 -182V-1',ink,3.11)+shape('M1 -189L39 -179L2 -169Z',rust)+
        line('M-3 -80L-46 -80M-3 -87L-43 -87',rust,4)+
        shape('M-87 -4Q27 5 103 -13L73 17H-67Z',lake)+
        dot(14,-19,6,brown)+box(8,-16,14,11,rust);
      return at(x,y,alpha(.31,at(12,38,mast,5,1,-.42))+mast,5,flip*z,z)
    };
    s+=sail(663,265,.35,-1)+sail(854,315,.53,-1)+sail(431,372,1.28,1)+sail(138,317,.736,1);
    s+=at(916,387,grove(373,270,26,3.91,true))+shape('M888 421Q1077 367 1141 380V559H652Z','#766637','none');
    s+=at(932,429,grove(46,211,15,5.16));
    s+=pair(a=>at(568,224,shift(478,281,1.26,vines(209+a,6),19),0,a,1))
  }else{
    s+=shape('M0 198Q181 151 317 233Q446 269 596 195Q751 258 902 220Q1022 190 1160 163V401H0Z','url(#field)','none');
    s+=at(35,224,grove(879,1006,151,.98,true));
    s+=at(242,221,abbey(794),0,1.02)+at(832,193,abbey(259,true),0,.799);
    s+=at(56,249,grove(426,968,166,.784,true))+at(519,258,abbey(121),0,.42);
    s+=shape('M0 283Q171 238 278 258Q391 290 565 279Q685 254 807 273Q1078 203 1140 211V390H0Z','#ad8f45',moss,2);
    s+=shape('M0 263Q113 208 288 280T676 297Q898 284 951 258Q1034 236 1140 287V411H0Z','#7f7837',moss,1.4);
    s+=at(-4,279,grove(49,410,48,1.61))+at(751,282,grove(9,390,52,1.31));
    s+=shape('M413 390Q581 305 790 312Q991 257 1161 273V412Z','#987835',moss,2.1);
    s+=shape('M516 389C673 289 447 327 512 288C507 320 730 303 626 389Z','#e0b669',brown,1.7);
    for(let j=0;j<17;j++){
      const x=36+j*64;
      s+=line(`M${x} 396Q${sq(x*.82+112)} 337 ${sq(x*.67+196)} ${sq(296+r()*16)}`,'#55572d',3)
    }
    s+=at(-21,367,grove(188,464,127,1.161))+at(724,367,grove(533,420,136,1.343));
    s+=pair(a=>at(570,0,shift(433,357,1.14,vines(489+a,7),-8)+shift(407,347,1.372,scrollEnd(),21),0,a,1));
    s+=shape('M0 321C124 -46 999 -47 1141 321V-3H0Z','url(#paper)',rust,8);
    s+=line('M0 287C197 -50 976 -42 1140 295',brown,4);
    s+=pair(a=>at(570,0,shift(454,102,1.21,scrollEnd(true),-11)+shift(501,112,1.42,bloom(earth)),0,a,1));
    s+=at(570,910,arcText(804,22,44,'Zwischen den Hügeln',brown));
  }
  for(let i=0;i<8;i++)s+=shift(333+r()*604,98+r()*61,r()*.51+.232,bird(),-22+r()*34);
  return s+box(5,5,W-10,H-10,'none',brown,9)+box(14,14,W-28,H-28,'none',butter,3.89)
}

function cap(){
  let s=box(0,0,330,235,'url(#cloth)');
  s+=pair(a=>at(165,121,shift(94,34,.724,scrollEnd(),-35)+shift(85,-52,.67,bloom(rust))+
    shift(121,92,.895,leaf(),-17),0,a,1));
  s+=dot(165,117,96,earth,ink,7)+dot(165,117,87,'url(#olden)',butter,3.65)+ring(165,117,75,3.1,brown);
  s+=letters(165,162,115,'W',brown,serif,'bold')+letters(164,156,115,'W',butter,serif,'bold');
  s+=pair(a=>at(165,117,shift(0,81*a,.62,bloom(earth))));
  return s
}
function illustrations(){
  return [
    ['vine',1428,296,largeScroll()],['bard',374,441,ballad(true)],['skipper',374,441,ballad(false)],
    ...['lute','owl','press','crew','book','horn'].map((name,i)=>[name,300,428,alcove(i)]),
    ['medal',330,235,cap()],['shield',130,150,shift(65,75,1.04,emblem(1))],
    ['shield2',130,150,shift(65,75,1.04,emblem(0))],
    ['fields',1140,390,landscape(false)],['regatta',1140,558,landscape(true)]
  ]
}


// Initials are laid as individual pen strokes, so their incised edges,
// crossing cuts, stains and grain breaks show even when read obliquely.
const scratches={
  A:'0a506a 2a7a 2767',B:'0a005173653565778a0a 0555',C:'904012090a8a',D:'0a006091a8890a',
  E:'90000a9a 0565',F:'90000a 0565',G:'90502105097a9a9555',H:'000a 909a 0595',I:'0080 404a 0a8a',
  J:'0070785a1907',K:'000a 9006949a',L:'000a8a',M:'0a0046909a',N:'0a009a90',O:'2180929a397a090221',
  P:'0a00609275050a',Q:'2180929a397a090221 659a',R:'0a0060927505 459a',S:'90200316869a0a',
  T:'0090 505a',U:'00074a8990',V:'004a90',W:'002a555a90',X:'009a 900a',Y:'004590 454a',Z:'00900a9a',
  0:'118092889a4a092011 1881',1:'03505a 1a8a',2:'0150a2090a9a',3:'02709185a8993a08 4584',
  4:'707a 700797',5:'900005869a5a08',6:'700307992605',7:'00902a',8:'1120832595983a0815629201',
  9:'91200786912a','+':'0595 5159','-':'0595','•':'4555'
};
function carveWord(word,r,weight,light){
  let path='';
  const dig=t=>parseInt(t,16);
  for(let j=0;j<word.length;j++){
    const n=word[j];
    if(n===' ')continue;
    for(const s of scratches[n].split(' ')){
      for(let i=0;i<s.length;i+=2){
        path+=(i?'L':'M')+sq(j*11+dig(s[i])+.41*r())+','+sq(dig(s[i+1])+.75*r())
      }
    }
  }
  return at(0,.641,line(path,light,weight*1.14))+line(path,'#3c2119',weight)+
    at(-.056,-.22,line(path,'#23140e',weight*.45))
}
function carving(seed){
  const r=dice(seed),gold='#dc9752',letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let a='';
  const mark=()=>letters[r()*26|0];
  // Knife nicks follow the grain. Cross-grain slashes are short.
  for(let i=0;i<530;i++){
    const x=sq(r()*800),y=sq(510*r()),u=r(),n=sq(4+u**4*143);
    const cut=`M0 0L${n} ${sq(r()*4-2)}`;
    a+=alpha(sq(.08+r()*.62),at(x,y,
      at(0,1.78,line(cut,gold,sq(r()*3)))+line(cut,ink,sq(.291+r()*2.39)),i%8===0?r()*113-43:r()*5.4-2.7))
  }
  const entries=[];
  for(let i=0;i<128;i++){
    const text=i%5===3?(1928+Math.floor(r()*96)).toString():mark()+mark()+(i%3?mark():'');
    entries.push([780*r()-20,466*r(),i<66?1.06+r()*.76:1.83+r()*1.55,text,r()*55-27])
  }
  if(seed===93)entries.push([103,69,4.7,'W+M',-9],[390,37,3.71,'SALT',8],[386,322,3.67,'19 75',-14],[37,423,4.713,'68',-18]);
  else entries.push([106,45,3.98,'H+A',14],[229,293,4.82,'1928',-8],[525,187,3.46,'ROW',23],[33,375,3.619,'D+B',-12]);
  for(const [x,y,n,t,angle] of entries){
    const v=sq(Math.min(1,.25+r()*.42+n*.063));
    a+=alpha(v,at(x,y,carveWord(t,r,sq(.414+.681*r()),gold),angle,sq(n*(.511+r()*.418)),sq(n)))
  }
  for(let i=0;i<7;i++){
    const h='M0 -12C-13 -46 -72 -29 -46 1Q-32 19 0 43Q38 12 47 -5C62 -33 20 -42 0 -12ZM-74 48L72 -47L54 -44M72 -47L59 -29';
    a+=alpha(.703,shift(75+r()*646,83+r()*350,.63+r()*.328,
      at(0,2,line(h,gold,2.94))+line(h,'#2d190f',2.3),r()*37-17))
  }
  return a
}


const red='#832519',espresso='#3c2119',cream='#f7dfa4',lamp='#ffedbd';
function framedSign(text,w,h,fnt=script,size=65){
  return box(0,0,w,h,'url(#paper)')+box(5,5,w-10,h-10,'none',brown,3,7)+box(10,10,w-20,h-20,'none',rust,1.4,3)+
    pair(s=>shift(w*.5+s*(w*.5-26),h*.51,.695,bloom(earth)))+
    letters(w/2,h*.5+size*.354,size,text,espresso,fnt)
}
function labels(){
  const badge=box(0,0,300,184,'#34373b')+ring(150,76,50,2.4,'#dca964')+
    count(24,i=>at(150,76,line('M0 15V41','#dca964',4),i*15))+dot(150,76,9,'#dca964')+
    letters(150,162,18,'W I S C O N S I N   U N I O N',butter,sans,'bold');
  const note=box(0,0,150,228,'url(#paper)')+box(5,5,140,218,'none',rust,2.6)+
    shift(75,64,.675,emblem(0))+letters(75,147,31,'Wisconsin',ink)+letters(75,176,32,'Union',ink)+
    letters(75,207,12,'M A D I S O N',rust,sans,'bold');
  const badgeText=(title,w,h,color,fg,size)=>box(0,0,w,h,color)+letters(w/2,h*.506+size*.364,size,title,fg,sans,'bold',1.3);
  return [
    ['der',542,129,framedSign('Der Rathskeller',542,129,script,68)],
    ['stift',617,132,framedSign('Der Stiftskeller',617,132,script,76)],
    ['banner',682,140,framedSign('Rathskeller',682,140,script,92)+
      pair(s=>shift(341+s*232,71,.829,emblem(s>0?0:1)))],
    ['kitchen',510,69,letters(253,49,24,'MEMORIAL UNION TERRACE',ink,sans,'bold',2.76)],
    ['arrow',453,85,letters(244,55,42,'Der Rathskeller',ink)+shape('M84 28H50V16L24 41L50 63V51H84Z',earth)],
    ['lakesign',704,81,letters(352,57,36,'LAKEVIEW LOUNGE',ink,sans,'bold',6.7)],
    ['order',401,114,framedSign('Order Here',401,114,script,57)],
    ['pickup',401,114,framedSign('Pick Up',401,114,script,62)],
    ['note',150,228,note],['badge',300,184,badge],
    ['label',280,73,badgeText('C O L D   D R I N K S',280,73,'#88362a','#fff2ce',16)],
    ['shelf',359,74,badgeText('WISCONSIN UNION',359,74,cream,earth,24)],
    ['mark',241,78,badgeText('B E V E R A G E S',241,78,'#2d5563',lamp,19)],
    ['exit',276,118,badgeText('EXIT',276,118,'#f9e2ba','#bb100b',96)]
  ]
}
function pretzel(){
  return [39,32,22].map((n,j)=>line('M-80 40C-19 32 100 -124 123 -8C147 104 -144 105 -120 -12Q-105 -69 -53 -27Q8 29 74 43',
    [espresso,'#b66a28','#e79540'][j],n)).join('')+
    count(12,i=>box(-99+i*18,63-i*i*.46,4,5,cream))
}
function burger(){
  return shape('M-123 36H123Q121 65 82 67H-80Q-122 65 -123 36Z','url(#food)',ink,4)+
    box(-118,6,236,31,earth,ink,3,14)+shape('M-120 5L-72 25L-55 9L39 25L108 11L133 8L131 -4L-120 -8Z','#efb137',rust)+
    box(-127,-16,243,15,'#b53022',ink,3,7)+shape('M-133 -16Q-118 -34 -93 -20Q-66 -25 -56 -17Q-18 -35 24 -19Q56 -33 72 -16Q119 -26 134 -13L105 -29L-65 -36L-130 -26Z',moss)+
    shape('M-121 -25Q-107 -88 4 -86Q113 -87 124 -24Q47 -17 -121 -25Z','url(#food)',ink,4)+
    count(17,i=>dot(i*11.4-90,-51+Math.sin(i*6.14)*16,3.15,cream,earth,1.22,2.11))
}
function fries(){
  return count(11,i=>at(-67+i*14,12,box(-7,-74-Math.sin(i)*14,14,105,'url(#food)',brown,2.2,2),i*4-20))+
    shape('M-104 -31Q0 6 101 -31L71 78Q5 92 -74 78Z','url(#cloth)',ink,4)+
    shift(0,30,1.72,bloom(butter))
}
function soup(){
  const steam=line('M-4 0C-24 -17 15 -23 -4 -44',earth,4)+line('M2 0C-18 -17 21 -23 2 -44',lamp,3);
  return dot(0,62,129,'url(#paper)',ink,4,22)+
    dot(0,64,97,'none',rust,2,14)+
    shape('M-105 -17Q-89 62 -39 66L41 66Q91 60 105 -17Z','url(#paper)',ink,4)+
    line('M-98 3Q-7 36 98 3',rust,4)+shift(0,41,1.68,bloom(red))+
    dot(0,-17,106,cream,ink,4,28)+dot(0,-14,92,'#bf5d26',earth,2,19)+
    count(5,i=>dot(i*29-55,-14+Math.sin(i*4)*6,8,i%2?moss:butter,brown,1.25,4))+
    at(0,-52,steam)+pair(s=>at(38*s,-42,steam))
}
function curds(){
  const chunk=shape('M-19 6Q-29 -13 -9 -16Q0 -23 14 -15Q29 -16 26 0Q21 15 6 14Q-13 22 -19 6Z',
    'url(#food)',brown,3)+line('M-13 -6Q-1 -15 7 -8',lamp,3)+dot(-7,6,2,earth);
  let s=shape('M-118 -23L-61 -49H64L118 -23V37H-118Z','#9d3f23',ink,3);
  for(let j=0;j<3;j++){
    const n=3+j;
    for(let i=0;i<n;i++)s+=at((i-(n-1)*.5)*42,-55+24*j+7*Math.cos(i+j),chunk,i*65+j*31)
  }
  s+=shape('M-122 -21L-88 67H75L119 -24L94 26H-92Z',red,ink,4)+
    shape('M-95 24H96L73 74H-72Z','url(#paper)',ink,3)+
    line('M-81 33H81M-64 65H64',rust,2)+shift(-31,48,1.23,bloom(red));
  return s+shape('M38 22L42 69Q71 79 105 69L111 22Z',cream,ink,3)+
    dot(74,22,37,lamp,ink,3,11)+dot(74,24,29,'#ac5e2c',earth,2,7)
}
function menu(){
  let s=box(0,0,1150,526,espresso);
  const items=[['From the Grill','Pub burger','A Rath classic'],['House-made','Soup of the day','By the bowl'],
    ['Wisconsin','Cheese curds','With Rath sauce'],['Sides','French fries','By the basket']];
  for(const [i,list] of items.entries()){
    let a=shape('M4 519V50Q134 -33 272 50V519Z','url(#paper)',earth,4)+
      line('M13 507V57Q144 -18 263 57V507Z',rust,2)+
      letters(139,89,34,list[0],ink)+box(44,114,187,2,red);
    a+=shift(137,222,.794,[burger,soup,curds,fries][i]());
    a+=line('M61 332H215',red,2);
    for(let j=0;j<2;j++){
      a+=letters(138,386+j*53,j?19:22,list[j+1],j?earth:ink,sans,j?'normal':'bold',.16)
    }
    a+=shift(137,480,.87,bloom(rust));
    s+=at(7+i*285,2,a)
  }
  return s
}
function taps(){
  const groups=[
    ['Tap Beer','Wisconsin beer','Rotating tap','Ask at the bar'],
    ['Wine','White wine','Red wine','By the glass'],
    ['Soft Drinks','Soda','Fountain drinks','Water'],
    ['Snacks','Pretzels','Salty snacks','Ask at the bar']
  ];
  let s=box(0,0,906,302,'url(#paper)')+box(6,7,894,289,'none',earth,2)+
    letters(454,63,52,'Beverages on Tap',espresso);
  for(const [j,items] of groups.entries()){
    let a=box(4,90,218,34,espresso)+letters(113,114,20,items[0],cream,sans,'bold');
    for(let i=1;i<items.length;i++){
      a+=letters(14,118+31*i,18,items[i],ink,sans,'normal',0,'start')+
        line('M14 '+(127+31*i)+'H210',earth,.74)
    }
    s+=at(7+223*j,0,a)
  }
  s+=letters(458,280,15,'D E R   S T I F T S K E L L E R',rust,sans,'bold');
  const column=soft=>box(0,0,200,204,'url(#paper)')+
    box(5,5,190,194,'none',earth,2.45)+
    letters(100,39,24,soft?'Cold Drinks':'Der Stiftskeller',ink)+
    line('M28 53H172',brown,1)+
    (soft?shift(99,143,1.542,stein()):shift(100,108,.509,pretzel()))+
    letters(100,176,20,soft?'On Tap':'Snacks',rust);
  return [['menu',1150,526,menu()],['taps',906,302,s],
    ['tapsLeft',200,204,column(false)],['tapsRight',200,204,column(true)]]
}
function drinks(){
  let board=box(0,0,716,195,'url(#slate)');
  const categories=[
    ['Fish Fry','Battered cod','Fridays'],['On Tap','Wisconsin','Draft beer'],['Sides','Crinkle fries','Hashbrowns']
  ];
  for(const [j,items] of categories.entries()){
    board+=at(5+235*j,0,box(2,1,232,190,'none','#e7d7aa',2)+
      letters(118,39,28,items[0],lamp,serif)+line('M30 52H205',cream,1.72)+
      letters(118,84,19,items[1],cream,sans)+letters(118,113,19,items[2],cream,sans)+
      line('M30 151H86M150 151H205',cream,1.48)+ring(118,151,19,1.32,cream)+
      count(18,i=>at(118,151,line('M0 -5V-15',cream,1.95),i*20))+dot(118,151,2,cream))
  }
  let chalk=box(0,0,302,490,'#425967')+box(5,5,292,480,'none','#bfcabb',2.1)+
    pair(a=>line('M'+(151+a*51)+' 58h'+(73*a),'#d5dcd7',1.9))+ring(151,58,34,2.31,'#dcc9a5')+
    count(24,i=>at(151,58,line('M0 -11V-28','#ead9b5',2.9),i*15))+dot(151,58,3,cream);
  for(const [y,size,gap,txt] of [[171,61,8,'TAPS'],[244,51,4,'APPS &amp;'],[280,19,4,'FAMILY STYLE'],[351,62,5,'PIZZA']]){
    chalk+=letters(151,y,size,txt,'#f2ecdd',serif,'normal',gap)
  }
  chalk+=box(27,382,248,2,'#e8d2a6')+letters(151,432,17,'LAKEVIEW LOUNGE','#f2ecdd',sans,'normal',2.71);
  return [['drink',302,490,chalk],['lake',716,195,board]]
}
function screen(){
  const field=box(0,0,560,315,'url(#sky)')+at(7,109,grove(331,546,45,.73))+
    box(0,103,560,212,'url(#field)')+shape('M-10 313L162 109H482L594 316Z','#58834c',lamp,1.58);
  let s=field;
  for(let i=0;i<10;i++)s+=line(`M${18+i*63} 311L${178+i*31} 109`,'#eff6d4',i%2===0?1.8:.94);
  s+=line('M38 249H525M91 195H498M141 138H482','#eaebd8',1.4);
  const r=dice(4908);
  for(let i=0;i<22;i++){
    const x=180+r()*192,y=(i%2===0?193:159)+r()*36-18;
    s+=dot(x,y,7,i%2?rust:lamp,ink,1,12)+dot(x,y-13,5,cream)
  }
  s+=box(16,275,528,23,'#29343c')+box(37,275,178,23,'#84271c')+
    letters(126,292,16,'FOOTBALL',lamp,sans,'bold',2.17)+letters(387,291,14,'SATURDAY',lamp,sans,'bold',2.3);
  return s
}
function decor(){
  return [...labels(),...taps(),...drinks(),['pool',560,315,screen()],
    ['carving1',800,510,carving(93)],['carving2',800,510,carving(186)]]
}

function sheet(){
  return '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="0 0 2048 2048" stroke-linecap="round" stroke-linejoin="round">'+
    '<defs>'+defs+'</defs>'+[
      ['toast',820,800,hearthArt(true)],['lecture',820,800,hearthArt(false)],
      ...illustrations(),...decor()
    ].map(a=>panel(...a)).join('')+'</svg>'
}

export function art({fontDir,folder,write}){
  const work=folder?resolve(folder):mkdtempSync(join(tmpdir(),'rath-art-'));
  mkdirSync(work,{recursive:true});
  const fontconfig=join(work,'fonts.conf');
  const env={...process.env,HOME:work,XDG_CACHE_HOME:join(work,'cache'),XDG_CONFIG_HOME:join(work,'config'),FONTCONFIG_FILE:fontconfig};
  const fonts=fontDir?'<dir>'+resolve(fontDir)+'</dir>':'';
  writeFileSync(fontconfig,'<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">\n<fontconfig><include>/etc/fonts/fonts.conf</include>'+fonts+'<cachedir>'+work+'/cache</cachedir></fontconfig>');
  const run=(name,args)=>execFileSync(name,args,{env,cwd:work,encoding:'utf8'});
  if(!run('fc-match',['-f','%{family}',script]).includes(script))throw Error('Install Pirata One or set RATH_FONTS');
  writeFileSync(join(work,'prints.svg'),sheet());
  run('inkscape',['prints.svg','--export-width=4096','--export-filename=prints.png']);
  run('magick',['prints.png','-resize','2048x2048!','-unsharp','0x.48+.57+.033','-strip','-quality','86','-define','webp:alpha-quality=72','rath-prints.webp']);
  if(write){
    mkdirSync(out,{recursive:true});
    copyFileSync(join(work,'rath-prints.webp'),join(out,'rath-prints.webp'))
  }
  console.log('Wrote prints to',work)
}

if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--write')||process.argv.includes('--inspect')){
    art({fontDir:process.env.RATH_FONTS,folder:process.env.RATH_OUT,write:process.argv.includes('--write')})
  }else console.log('Use --write to regenerate the indoor prints.')
}
