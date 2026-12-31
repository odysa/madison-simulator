/**
 * Original artwork and wayfinding for the Red Gym. No photograph,
 * logo, poster or image file is read. The elevations use the exterior
 * massing and the estimated chord profile in the room model.
 * node tests/redgym-art.mjs --write  (Inkscape, ImageMagick, Liberation)
 */
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {mkdirSync,mkdtempSync,writeFileSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {cells,outline as badgeShape} from '../src/redgym-print.js';

const sans='Liberation Sans',roman='Liberation Serif';
const ink='#241c22',paper='#f5e8cc',cream='#fff5e2',red='#992733',jade='#1b5654',ochre='#d19b41',near='#38292b';
const tau=Math.PI*2;
const {cos,sin}=Math;
let seed=71;
const rnd=()=>((seed=(Math.imul(seed,13837187)+924357631)>>>0)/4294967296);
const pick=list=>list[Math.floor(rnd()*list.length)];
const n=t=>Math.round(t*10)*.1;
const v=(x,y)=>n(x)+' '+n(y);
const loop=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
const g=(s,body)=>`<g ${s}>${body}</g>`;
const alpha=(a,body)=>g(`opacity="${a}"`,body);
const at=(x,y,body,a=0,w=1,h=w)=>g(`transform="translate(${v(x,y)}) rotate(${n(a)}) scale(${w} ${h})"`,body);
const paint=(c,b,w)=>`fill="${c}" stroke="${b}" stroke-width="${w}"`;
const shape=(d,c,b='none',w=1)=>`<path d="${d}" ${paint(c,b,w)}/>`;
const line=(d,c=ink,w=1)=>shape(d,'none',c,w);
const box=(x,y,w,h,c,b='none',a=1,r=0)=>`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" ${paint(c,b,a)}/>`;
const disc=(x,y,r,c,b='none',w=1,t=r)=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(t)}" ${paint(c,b,w)}/>`;
const text=(x,y,str,h,c=ink,font=sans,bold=false,space=0,anchor='middle')=>
  `<text text-anchor="${anchor}" x="${n(x)}" y="${n(y)}" font-family="${font}" font-weight="${bold?'bold':'normal'}" letter-spacing="${space}" font-size="${h}" fill="${c}">${str}</text>`;
const left=(x,y,str,h,c=ink,font=sans,bold=false,space=0)=>text(x,y,str,h,c,font,bold,space,'start');
const trim=(w,h,c=ink,k=6)=>box(k,k,w-2*k,h-2*k,'none',c,1.5);
function sky(w,h,a,b){
  let body='';
  const channel=(x,i)=>Number.parseInt(x.slice(1+2*i,3+2*i),16);
  for(let i=0;i<40;i++){
    const q=i/39;
    const c='#'+[0,1,2].map(j=>Math.floor((1-q)*channel(a,j)+q*channel(b,j)).toString(16).padStart(2,'0')).join('');
    body+=box(0,h*i/40,w,h/40+1,c)
  }
  return body
}
function water(w,h,y,colors){
  return box(0,y,w,h-y,colors[0])+loop(428,()=>{
    const x=rnd()*w,k=rnd(),u=k*k;
    return line('M'+v(x,y+u*(h-y))+'l'+v(2+rnd()*(8+45*u),rnd()*.41),pick(colors),.4+rnd()*1.38)
  })
}
function grain(w,h,count=190){
  const dots=loop(count,()=>{
    const x=rnd()*w,y=rnd()*h,r=1+rnd()*3;
    return 'M'+v(x,y)+'l'+v(r,rnd()-.5)
  });
  return alpha(.174,line(dots,ink,.61))
}
function foliage(x,y,r,warm=true){
  const clump=warm?['#8a3830','#942b22','#bc5434','#ce672d','#e3983b','#e5b442']:
    ['#153832','#153f38','#1d5144','#415b37','#677742','#7c8a4b'];
  return disc(x,y,r*.69,clump[0])+loop(61,()=>{
    const a=rnd()*tau,t=Math.sqrt(rnd())*.923;
    const k=(Math.cos(a-.63)*t*.5+.5)*4.53;
    const c=clump[Math.min(5,Math.max(0,Math.floor(k+1.85*rnd()-1)))];
    const v=.091+rnd()*.171;
    return disc(x+r*t*cos(a),y+r*t*sin(a),r*v,c,'none',0,r*v*.743)
  })
}
function tree(x,y,size,warm){
  const pts=[[-.221,-.561,.241],[.154,-.57,.201],[-.24,-.755,.178],[.19,-.724,.212],[-.07,-.869,.169],[.018,-.673,.216]];
  let t=pts.map(([a,b,r])=>foliage(a*size,b*size,size*r,warm)).join('');
  const point=(a,b)=>v(a*size,b*size);
  t+=shape('M'+point(-.033,0)+' Q'+point(.011,-.23)+' '+point(-.052,-.524)+' L'+point(-.047,-.832)+' Q'+point(-.029,-.515)+' '+point(.014,-.357)+' L'+point(.024,0)+'Z',near);
  for(const [a,b]of pts){
    const root=-.347+.112*rnd();
    t+=line('M'+point(-.018,root)+' Q'+point(a*.872,-.487)+' '+point(a,b),near,.009*size);
    t+=line('M'+point(-.012,root)+' Q'+point(a*.591,-.509)+' '+point(a-.114,b-.106),near,.004*size)
  }
  return at(x,y,t)
}

function arch(x,y,w,h,c=ink){
  const stem=h-w/2;
  return shape(`M${x-w/2} ${y}v-${stem}a${w/2} ${w/2} 0 0 1 ${w} 0v${stem}z`,c,near,.55)
}
function tower(x,y,w,h){
  const shade='#78362c',mid='#ac4a31',light='#ce7249';
  let s=box(x-w*.5,y-h,w,h,mid,near,1.9);
  s+=box(x-w*.5,y-h,w*.367,h,shade);
  s+=box(x+w*.22,y-h,w*.18,h,light);
  s+=loop(200,()=>box(x+(rnd()-.5)*w*.889,y-rnd()*h,rnd()*5+.4,1,pick([mid,shade,light])));
  for(const a of [0,.153,.327,.834]){
    s+=disc(x,y-h+a*h,w*.512,a<.1?light:shade,near,1.1,w*.083);
    if(a>.1)s+=box(x-w*.495,y-h+a*h,w*.99,.076*h,a>.8?shade:mid)
  }
  s+=box(x-w*.56,y-h-4,w*1.12,7,shade,near,1.3);
  s+=loop(9,i=>box(x-w*.531+i*w*.12,y-h-11,w*.076,9,mid,near,.7));
  for(let i=0;i<3;i++){
    const u=x+(i-1)*w*.262;
    s+=arch(u,y-h*.721,5,17)+arch(u,y-h*.412,6,22);
    s+=box(u-.6,y-h*.412-18,1.33,14,paper)
  }
  s+=box(x-w*.48,y-h*.078,w*.96,h*.078,'#7f4932');
  return s
}

function building(){
  const wall='#b95636',sun='#db7b47',rust='#7a342a';
  let body=sky(680,386,'#718e93','#e4d3a8')+disc(459,116,85,'#f8e8b8');
  body+=loop(80,()=>line('M'+v(rnd()*680,33+rnd()*197)+'h'+n(3+rnd()*71),'#b2b5a4',rnd()*1.373));
  body+=box(0,329,680,119,'#e5c082')+box(110,286,459,57,'#876846');
  body+=tree(106,344,197,false)+tree(587,344,241,false);
  let wallArt=box(197,147,284,212,wall,near,2);
  let roof='M221 147v-20';
  for(let i=0;i<6;i++)roof+='h17v-11';
  roof+='h34';
  for(let i=0;i<6;i++)roof+='v11h17';
  roof+='v20Z';
  wallArt+=shape(roof,wall,near,2.15);
  wallArt+=box(207,229,262,129,sun,near,1.2);
  wallArt+=loop(1444,()=>{
    const x=209+rnd()*261,y=147+rnd()*207;
    return box(x,y,1+rnd()*5,.916,pick([sun,rust,wall]))
  });
  wallArt+=box(202,344,263,15,'#925c40',near,.97);
  wallArt+=loop(5,i=>arch(288+i*25.5,207,5.6,27));
  wallArt+=loop(6,i=>arch(246+i*17.1,275,5.3,14));
  wallArt+=loop(9,i=>box(287+i*12.3,218,5.681,11,rust,near,.36));
  wallArt+=loop(16,i=>box(223+i*14.69,228,5,14,rust,near,.6));
  wallArt+=box(225,280,126,4,rust,near,1.13);
  for(let j=-1;j<=1;j+=2){
    for(let i=0;i<3;i++)wallArt+=box(339+j*(30+i*11),100,4.9,24,near);
    wallArt+=tower(339+j*99,222,22,109)
  }
  for(const [x,y,w,h]of [[370,297,24,31],[414,310,25,29],[414,271,20,14]]){
    wallArt+=arch(x,y,w,h);
    wallArt+=line('M'+v(x,y)+'v-'+(h-.984),'#ad8457',2.39);
    wallArt+=line('M'+v(x-w*.5,y-h*.489)+'h'+w,'#ad8457',1.7)
  }
  wallArt+=arch(278,358,61,58,rust)+arch(278,358,52,51,near)+arch(278,358,34,38,'#b37940');
  wallArt+=line('M278 322V358M262 333H294M262 349H294',near,1.94);
  wallArt+=box(355,313,33,27,'#ae6844',near,.9)+text(371,330,'1894',9,near,roman,true);
  wallArt+=tower(339,151,24,102);
  for(const s of [-1,1])wallArt+=tower(339+s*133,359,81,203);
  body+=alpha(.927,disc(340,360,228,'#985832','none',0,9))+wallArt;
  body+=tree(491,356,122,true)+tree(128,365,279,true)+tree(627,366,228,true);
  body+=box(0,376,680,72,paper)+box(0,373,680,3,rust);
  body+=text(340,406,'ARMORY AND GYMNASIUM',25,near,roman,true,2.29);
  body+=text(340,430,'UNIVERSITY OF WISCONSIN   •   MADISON   •   1894',13.4,rust,sans,true,2);
  return body+grain(680,448,660)+trim(680,448,near)
}

function blueprint(){
  const navy='#173d4f',cyan='#cfddcc',aqua='#638f98';
  let body=box(0,0,680,448,navy);
  body+=alpha(.46,loop(35,i=>line('M'+20*i+' 0v448',aqua,.57))+loop(23,i=>line('M0 '+20*i+'h680',aqua,.57)));
  body+=text(340,45,'THE DRILL HALL',23,cream,roman,true,3.16);
  body+=text(340,69,'RIVETED STEEL   /   RED GYM',13.8,cyan,sans,true,1.479);
  const arch=(x,y,h,r,t)=>v(x+r*sin(t),y-h*cos(t));
  for(const side of [-1,1]){
    const x=340+side*286;
    body+=box(x-6.5,113,13,205,aqua,cyan,1.563);
    body+=box(x-13,287,26,31,navy,cyan,1.418);
    body+=box(x-23,318,46,8,aqua,cream,1.322);
    for(let i=0;i<14;i++){
      const a=Math.PI*.5*i/14,b=Math.PI*.5*(i+1)/14;
      const low=t=>arch(340,298,146,280*side,t);
      const hi=t=>arch(340,237,113,280*side,t);
      const path='M'+low(a)+'L'+hi(a)+'L'+low(b)+'L'+hi(b)+'L'+hi(a)+'M'+low(a)+'L'+low(b);
      body+=line(path,cyan,1.51);
      if(!(i%2))body+=line('M'+hi(a)+'V106',aqua,1.513);
      if(i%2)body+=disc(340+280*side*sin(a),298-146*cos(a),2.77,ochre)
    }
    const f=side>0?633:47;
    for(let i=0;i<25;i++)body+=line('M'+v(f,120+i*7.88)+'l'+v(side*7,-5),aqua,1.378);
  }
  body+=line('M48 112H632M48 104H632M30 327H650M30 333H650',cyan,1.836);
  body+=line('M81 351H599M81 345V357M599 345V357',ochre,1.23);
  body+=box(302,337,76,27,navy)+text(340,358,'93 ft',18,cream,roman,true,1);
  body+=text(340,398,'UNIVERSITY OF WISCONSIN',14.39,cream,roman,true,4.43);
  body+=text(340,421,'MADISON     1894',12.84,cyan,roman,true,3.36);
  return body+grain(680,448,441)+trim(680,448,cyan)+box(13,13,654,422,'none',aqua,.772)
}

function sail(x,y,s,c=cream){
  const hull=shape('M-30 -6L39 -6L28 0H-19Z',ink);
  const sails=shape('M-27 -11Q-24 -72 1 -100V-14Z',c,near,.924)+shape('M5 -89L39 -13H5Z','#e6cea6',near,.759);
  const rail=line('M3 -103V-4M-26 -10L32 -10',ink,1.114);
  const ripple=loop(11,()=>line('M'+v(-27+rnd()*36,1+rnd()*22)+'h'+n(3+rnd()*21),c,.433+rnd()));
  return at(x,y,hull+sails+rail+ripple,0,s)
}
function lake(){
  let s=sky(688,239,'#526f81','#f1b775');
  s+=disc(447,122,69,'#fbd488');
  for(let i=0;i<11;i++){
    const x=54+rnd()*550,y=33+rnd()*76;
    s+=alpha(.48,line('M'+v(x,y)+'l'+v(11+rnd()*65,-2),'#e8d5aa',.673+2*rnd()))
  }
  s+=shape('M0 184Q102 164 201 187T470 187Q622 164 711 168V236H0Z','#979577');
  s+=shape('M0 201Q169 178 330 202T718 184V239H0Z','#546c62');
  s+=loop(222,()=>{
    const x=rnd()*688,y=198+6.33*sin(.029*x);
    return disc(x,y,2+rnd()*9,pick(['#405049','#44594f','#4f5b51','#906b4b']))
  });
  s+=water(688,448,211,['#446f7b','#1e464f','#266073','#869891','#b4a47c']);
  s+=loop(112,()=>{
    const d=rnd()*214,y=211+d,x=425+(rnd()-.5)*(118-d*.343);
    return line('M'+v(x,y)+'l'+v(3+rnd()*18,.683),pick(['#cf9d64','#edc791','#fff4bb']),.68+1.42*rnd())
  });
  s+=sail(295,239,.316)+sail(422,247,.428)+sail(508,257,.387,'#bf4334')+sail(361,315,.981);
  s+=shape('M0 302Q35 288 80 302T198 356L259 389L0 397Z','#343f34');
  s+=tree(47,334,315,true)+tree(124,341,224,false)+tree(137,363,164,true);
  s+=box(0,386,688,62,paper)+text(344,419,'LAKE MENDOTA',22.2,jade,roman,true,5.79);
  s+=line('M97 408H199M489 408H591',jade,1.3);
  return s+grain(688,448,701)+trim(688,448,ink)
}

function leaf(x,y,a,scale,c){
  const outline='M0 0C-8 -13 -17 -11 -51 -9L-48 -18L-78 -47L-60 -49L-63 -72L-28 -52L-42 -112L-22 -100L0 -146L21 -98L37 -109L28 -52L63 -72L60 -49L78 -48L46 -18L50 -8Q12 -15 0 0Z';
  let s=shape(outline,c,near,1.126);
  s+=alpha(.237,shape('M0 -146L21 -98L37 -109L28 -52L63 -72L60 -49L78 -48L46 -18L50 -8Q12 -15 0 0Z',ink));
  for(const j of signs){
    s+=line('M0 -14L'+v(j*57,-59)+'M0 -14L'+v(j*50,-19)+'M0 -17L'+v(j*29,-98),near,1.497);
    for(let i=0;i<4;i++)s+=line('M0 '+(-41-i*19)+'l'+v(j*(16-i*2),-27),near,1.27)
  }
  s+=line('M-7 42Q4 -22 0 -132',near,2.592);
  return at(x,y,s,a,scale)
}
const signs=[-1,1];
function spring(){
  let out=sky(336,424,'#183f46','#4b7560')+disc(217,103,53,paper);
  for(let j=0;j<5;j++){
    const x=51+j*62,y=117+rnd()*52+j*17;
    out+=line('M'+v(x,y)+'q'+v(-34+j*19,149)+' '+v(-31+j*9,322),'#e5bc64',3.31);
    for(let i=0;i<5;i++){
      out+=at(x,y,shape('M0 0Q-36 -42 -14 -60L0 -76L10 -62Q39 -49 0 0',pick(['#f9d999','#e9b56c','#cf7261','#fcdfa8']),near,1.04),i*72+j*15,.483+j*.051)
    }
    out+=disc(x,y,9,ochre,near,1.71)
  }
  for(let i=0;i<28;i++){
    const x=rnd()*336;
    out+=at(x,427,shape('M0 0Q-42 -82 0 -153Q33 -89 0 0',pick(['#315741','#4e8865','#6c8b5b','#b69f4e']),near,1.48),88*rnd()-44,.491+rnd()*.763)
  }
  return out
}
function autumn(){
  let out=box(0,0,336,424,paper);
  out+=loop(9,i=>line('M36 '+(70+34*i)+'H300','#e5cb9b',.783));
  out+=disc(161,178,133,'#e3c078');
  out+=leaf(105,156,-35,.62,'#83552b')+leaf(205,196,20,.924,'#e69033');
  out+=leaf(145,286,-8,1.344,'#bd4830')+leaf(242,283,37,.419,'#546f3a');
  out+=text(168,363,'Acer saccharum',24,jade,roman,true,.239);
  out+=text(168,389,'SUGAR MAPLE',11.79,ink,sans,true,3.264);
  return out
}
function current(){
  let b=sky(336,424,'#0f293d','#15484e')+disc(171,146,82,'#ead495');
  b+=disc(201,117,72,'#152f40');
  b+=loop(49,()=>disc(28+282*rnd(),12+171*rnd(),.57+1.769*rnd(),paper));
  for(let j=0;j<14;j++){
    const y=188+18*j;
    const path='M-50 '+y+'Q19 '+(y-75)+' 98 '+y+'T230 '+y+'T390 '+y+'V500H-50Z';
    b+=shape(path,pick(['#1c524e','#347477','#315362','#277c7d','#d97e35']),paper,1.673)
  }
  return b
}
function dance(){
  let b=box(0,0,336,424,'#b63e2a')+disc(171,214,132,'#e7ad61');
  for(let j=0;j<6;j++){
    const c=pick([ink,paper,jade,'#a43f24','#143446']);
    b+=at(168,206,shape('M0 -22Q-50 -59 -92 -19Q-61 -83 0 -57T73 -130Q62 -57 19 -33L38 14L19 24Z',c)+disc(-9,-81,19,c),60*j)
  }
  b+=disc(168,206,24,paper)+disc(168,206,14,ink);
  return b
}
function oak(){
  let b=sky(336,424,'#d99455','#e7d397')+disc(216,146,73,'#ffdc8b');
  b+=shape('M0 231Q139 170 336 252V434H0Z','#ae7042');
  b+=shape('M0 313Q115 232 336 263V434H0Z','#2a5351');
  b+=tree(150,347,319,false)+tree(227,299,91,true);
  for(let i=0;i<8;i++)b+=line('M-17 '+(350+i*11)+'Q165 '+(351+i*15)+' 388 '+(271+i*21),'#e2b85e',1.19);
  return b
}
function lantern(){
  let b=sky(368,424,'#283040','#a54634')+disc(122,141,77,'#e2ab58');
  for(let i=0;i<18;i++){
    const x=rnd()*369,y=248+rnd()*54;
    b+=box(x,y,33,207,'#352c37');
    b+=loop(18,k=>box(x+6+(k%3)*8,y+4+12*Math.floor(k/3),3,6,pick(['#f1ce92','#875234','#262235'])))
  }
  b+=line('M201 459V186Q193 127 120 159M201 186Q216 126 276 159',ink,9);
  for(const x of [120,276]){
    b+=disc(x,161,43,cream,ink,6,63)+disc(x,173,29,'#ffd185','none',0,47);
    b+=line('M'+v(x-31,129)+'h62M'+v(x-36,181)+'h72',near,3.43);
    b+=box(x-17,87,34,13,ink)+disc(x,76,9,ochre)
  }
  return b
}
function original(piece,w=336){
  return piece()+grain(w,424,291)+trim(w,424,paper,8)+trim(w,424,ink,4)
}

function plate(w,h,bg,c,body){
  return box(0,0,w,h,bg)+trim(w,h,c,8)+body
}
function station(w,h,name,sub,c=paper,bg=red){
  return plate(w,h,bg,c,text(w*.5,h*.491,name,h*.269,c,roman,true,.337)+text(w*.5,h*.771,sub,h*.115,c,sans,true,1.176))
}
function entry(){
  let s=box(0,0,656,360,cream)+box(0,0,656,97,red);
  s+=left(34,56,'Red Gym',41,paper,roman,true)+left(35,79,'ARMORY AND GYMNASIUM',12.811,paper,sans,true,1.287);
  s+=text(622,59,'716 Langdon Street',17,paper,sans,false,.411,'end');
  for(let i=0;i<2;i++){
    const y=136+i*89;
    s+=disc(66,y+19,30,red)+text(66,y+32,String(i+1),36,paper,roman,true);
    s+=left(119,y+17,i?'Multicultural Student Center':'Entrance Hall',25,ink,sans,true);
    s+=left(119,y+43,i?'Art Gallery   /   MSC Lounge':'Langdon Street doors',18.6,near);
    if(!i)s+=line('M32 206H624','#bca87a',1.65)
  }
  s+=box(0,303,656,57,'#342a29')+text(328,338,'UNIVERSITY OF WISCONSIN–MADISON',15,cream,sans,true,2.312);
  return s+trim(656,360,paper,7)
}
function badge(){
  const rim='M'+badgeShape.map(([x,y])=>v(x,y)).join('L')+'Z';
  let s=box(0,0,384,360,near)+shape(rim,'#f2e8d4',near,14.489);
  s+=at(11.52,10.8,line(rim,red,3.731),0,.94);
  // A plain typeset initial in an original circular, inlaid medallion.
  s+=disc(192,105,74,ochre,ink,2.641)+disc(192,105,64,red,cream,3.33);
  s+=text(192,135,'W',88,cream,roman,true);
  s+=text(192,235,'Multicultural',46,ink,roman,true,-.871);
  s+=text(192,286,'Student Center',46,ink,roman,true,-1.012);
  s+=line('M115 311H269',red,3.142);
  return s
}
function clock(){
  let s=box(0,0,244,248,near)+disc(122,124,120,'#eee7d2',near,1.724);
  for(let i=0;i<60;i++){
    const a=i*tau/60;
    s+=at(122,124,line(i%5?'M0 -109V-103':'M0 -112V-97',ink,i%5?1.737:4.146),i*6);
    if(i%5===0)s+=text(122+79*sin(a),133-79*cos(a),String(i?i/5:12),26.5,ink,sans,true)
  }
  return s+disc(122,124,6.36,near)
}
function history(){
  let s=box(0,0,520,300,'#49362a')+trim(520,300,'#d7af72',11);
  s+=left(29,54,'Armory and Gymnasium',30,paper,roman,true);
  s+=line('M30 69H491',ochre,1.867);
  const lines=['Architects Conover and Porter designed the Red Gym,','which opened in 1894. Its wide front stair could','accommodate a formation marching four abreast.',
    'The upper drill hall hosted a political convention in','1904. Students began registering for classes here','in 1928. The building reopened in 1998 after a','major restoration.'];
  for(let i=0;i<lines.length;i++)s+=left(30,101+24*i+(i>=3?14:0),lines[i],18.06,paper,sans);
  return s
}
function card(i,w=188,h=268){
  const colors=[
    ['#222f49','#d4cfad','#ea6539'],['#ffe3be','#7c2040','#2f796b'],
    ['#ecb54e','#281b21','#a54e3e'],['#8b2738','#f7e0ac','#172945'],
    ['#d5d4a6','#32423e','#c3643c'],['#2f5b61','#f0ce72','#bc4535'],
    ['#793b2f','#f4dcc3','#e2ac32'],['#dedacc','#2d3949','#a53431']
  ];
  const titles=[['Study','together'],['Meet in','the lounge'],['Make','something'],['Red Gym','Art Gallery'],
    ['Write','a postcard'],['Welcome','to campus'],['Share','your story'],['Draw','from life']];
  const [bg,c,b]=colors[i];
  let s=box(0,0,w,h,bg)+line('M13 28H'+(w-13),c,1.5);
  s+=left(14,21,'UW–MADISON',8.69,c,sans,true,1);
  const big=i%2?29.292:34.287;
  s+=left(13,67,titles[i][0],big,c,roman,true,-.5);
  s+=left(13,98,titles[i][1],i===2||i===3||i===5?24.07:26.13,c,roman,true,-.57);
  const x=w*.5;
  if(i===0){
    s+=box(x-3,137,6,69,b);
    for(const j of signs){
      s+=at(x,137,shape('M0 0Q-26 -31 -62 -21V58Q-28 42 0 70Z',c),0,-j,1);
      s+=loop(4,k=>line('M'+v(x+j*12,149+k*11)+'q'+v(18*j,-10)+' '+v(36*j,-8),bg,1.761))
    }
  }else if(i===1||i===5){
    for(let j=0;j<4;j++){
      const u=31+j*43;
      s+=disc(u,145+(j%2)*10,18,j%2?b:c);
      s+=shape('M'+v(u-21,211)+'v-18a21 21 0 0 1 42 0v18Z',j%2?b:c)
    }
  }else if(i===3||i===6){
    s+=at(x+8,196,leaf(0,0,-27,.623,b));
    s+=at(x-1,191,leaf(0,0,23,.568,c))
  }else if(i===4){
    s+=at(x,166,box(-68,-39,136,78,paper,c,2)+line('M7 -29V32M21 7H57M21 16H57M21 25H57',c,1.21)+box(34,-31,24,29,b)+leaf(-27,13,-9,.305,b),-7.6)
  }else{
    for(let j=0;j<7;j++)s+=at(x,163,shape('M0 0Q4 -16 3 -50Q25 -32 31 -50L11 -15Z',j%2?b:c),j*360/7)
  }
  s+=line('M13 231H'+(w-13),c,1.5)+text(x,251,i===3?'SECOND FLOOR':'RED GYM',10.4,c,sans,true,1.254);
  return s+grain(w,h,104)
}
function note(){
  let s=box(0,0,200,268,paper)+box(0,0,9,268,'#74523a');
  for(let i=0;i<16;i++){
    const y=i*15+26;
    s+=line('M13 '+y+'H198','#9fada6',.897);
    if(i>=11||i%6===0)continue;
    let x=21;
    for(let j=0;j<5;j++){
      let d='M'+v(x,y-2);
      for(let k=0;k<8;k++){
        d+='q'+v(4,-9*rnd())+' '+v(.933,0)+'l'+v(2,-rnd()*.38)
      }
      s+=line(d,'#38445a',.97);
      x+=24+7*rnd()
    }
  }
  return s+leaf(139,233,-11,.37,'#cc8c58')
}
function laptop(){
  let s=box(0,0,364,248,'#5b665a')+box(15,9,334,218,'#e2ddce',ink,.74,5);
  s+=box(15,9,334,18,ink);
  for(let i=0;i<3;i++)s+=disc(27+i*10,17,2.656,cream);
  s+=box(22,33,193,186,paper);
  s+=left(34,56,'Observations',15.61,ink,roman,true);
  for(let i=0;i<12;i++)s+=box(34,67+10.913*i,117+40*rnd(),2.148,'#786963');
  s+=box(221,33,122,104,'#d3af67');
  s+=leaf(282,119,8,.509,'#b3432f');
  s+=loop(5,i=>box(235,153+10*i,61+28*rnd(),2.753,near));
  return s
}
function sheet(){
  const designs={
    armory:building(),iron:blueprint(),lake:lake(),spring:original(spring),autumn:original(autumn),
    current:original(current),dance:original(dance),oak:original(oak),lantern:original(lantern,368),
    badge:badge(),entry:entry(),clock:clock(),history:history(),
    screen:plate(688,360,red,cream,
      text(344,104,'UNIVERSITY OF WISCONSIN–MADISON',20,cream,sans,true,2.13)+
      text(344,195,'Multicultural Student Center',44,cream,roman,true,-.447)+
      text(344,261,'RED GYM    /    SECOND FLOOR',21.363,cream,sans,true,1.786)),
    push:box(0,0,76,248,'#392c26')+trim(76,248,cream,4.327)+
      loop(4,i=>text(38,62+i*49,'PUSH'[i],41,paper,sans,true,1.272)),
    exit:box(0,0,320,112,'#fffef4')+text(160,95,'EXIT',106,'#e11611',sans,true,4),
    exhibit:plate(528,300,'#182e34',paper,text(264,68,'THE RED GYM',38,cream,roman,true,2.443)+
      loop(11,i=>line('M'+(80+i*4)+' 211 Q264 '+(6+i*5.18)+' '+(448-i*4)+' 211',ochre,1.939))+
      text(264,259,'A HISTORY IN STEEL',19.971,paper,roman,true,3.062)),
    lounge:station(476,144,'MSC Lounge','MULTICULTURAL STUDENT CENTER'),
    gallery:station(476,156,'Art Gallery','SECOND FLOOR',cream,'#412b23'),
    way:station(524,144,'Main Stair','LANGDON STREET',cream,'#462e27'),
    stair:plate(524,156,red,cream,left(32,67,'Art Gallery',36,cream,roman,true)+
      left(31,118,'MSC Lounge',38,cream,roman,true)+line('M396 79H478M447 48L479 79L447 110',cream,9.163)+
      text(311,92,'2',61,cream,sans,true)+text(311,117,'FLOOR',13.3,cream,sans,true)),
    study:card(0),meet:card(1),make:card(2),visit:card(3),light:card(4),welcome:card(5),event:card(6,180),sheet:card(7,184),
    notepad:note(),computer:laptop(),
    open:box(0,0,356,118,near)+text(178,75,'BOTTLE FILLER',29,paper,sans,true,1.126),
    letters:station(356,150,'MSC','UW–MADISON',cream,red),
    room:station(388,124,'Room 249','MSC LOUNGE',cream,near),
    trash:plate(388,124,cream,ink,text(194,79,'LANDFILL',37,ink,sans,true)),
    small:plate(276,248,paper,near,text(138,59,'RED GYM',25,red,roman,true,1.348)+
      text(138,104,'Armory and Gymnasium',19,ink,roman,true)+line('M28 123H248',red,1.31)+
      text(138,154,'716 Langdon Street',17,near)+text(138,186,'Madison, Wisconsin',17,near)),
    floor:plate(292,248,red,paper,text(146,158,'2',127,cream,roman,true)),
    water:box(0,0,184,248,cream)+loop(3,i=>at(92,92,shape('M-53 -7L-27 -51Q-17 -65 -4 -51L22 -14L38 -25L31 10L-7 5L6 -4L-13 -34L-33 -5Z','#1a4b71'),120*i))+
      text(92,181,'MIXED',23,'#1a4b71',sans,true)+text(92,216,'RECYCLING',22,'#1a4b71',sans,true),paper:at(0,0,note(),0,188/200,248/268),
    calendar:plate(356,248,cream,red,text(178,42,'OCTOBER',19.34,red,sans,true,2)+
      loop(31,i=>text(45+44*(i%7),85+31*Math.floor(i/7),String(i+1),16,near,sans)))
  };
  const rows=Object.entries(cells).map(([key,[x,y,w,h]])=>{
    const d=designs[key];
    if(!d)throw Error('Missing illustration '+key);
    return `<g transform="translate(${x} ${y})"><clipPath id="c-${key}"><rect width="${w}" height="${h}"/></clipPath><g clip-path="url(#c-${key})">${d}</g></g>`
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" stroke-linecap="round" stroke-linejoin="round"><rect width="2048" height="2048" fill="#f1e7d8"/>${rows.join('')}</svg>`
}

export function art({folder,write=false}={}){
  seed=71;
  const work=resolve(folder||mkdtempSync(join(tmpdir(),'redgym-illustrations-')));
  mkdirSync(work,{recursive:true});
  const env={...process.env,HOME:work,XDG_CACHE_HOME:join(work,'cache'),XDG_CONFIG_HOME:join(work,'config'),OMP_NUM_THREADS:'1',MAGICK_THREAD_LIMIT:'1'};
  const run=(program,args)=>execFileSync(program,args,{cwd:work,env,stdio:'inherit'});
  writeFileSync(join(work,'gallery.svg'),sheet());
  run('inkscape',['gallery.svg','--export-width=4096','--export-filename=gallery.png']);
  run(env.MAGICK||'magick',['gallery.png','-resize','2048x2048!','-unsharp','0x.46+.6+.032','-strip','-quality','91','redgym-prints.webp']);
  if(write){
    mkdirSync('public/inside',{recursive:true});
    copyFileSync(join(work,'redgym-prints.webp'),'public/inside/redgym-prints.webp')
  }
  console.log('Original illustrations at',work)
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--write')||process.argv.includes('--inspect')){
    art({folder:process.env.REDGYM_OUT,write:process.argv.includes('--write')})
  }else console.log('Use --write to regenerate the gallery illustrations.')
}
