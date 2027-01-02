// node scripts/sign-letters.mjs — letters of the shop signs at Hilldale.
// Writes src/hilldale-letters.js from the DM Sans and Fraunces files that the
// game already ships (SIL Open Font License, see public/credits.txt).
// macOS only. The result is committed, so a build does not need this.
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {simplify} from '../src/hilldale-outline.js';

const at=path=>fileURLToPath(new URL('../'+path,import.meta.url));
const sans=at('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-standard-normal.woff2');
const serif=at('node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2');
const italic=at('node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-italic.woff2');
// Each face holds only the characters its signs use.
const faces={
  light:{file:sans,axes:{wght:230,opsz:40},words:"macy's bluemercury blended EVEREVE gorjana"},
  sans:{file:sans,axes:{wght:540,opsz:24},words:'FORAGE KITCHEN INDOCHINO SHAKE SHACK ULLA EYEWEAR WARBY PARKER JAXEN GREY Smile Doctors dumplinghaus lululemon SEPHORA CAFE HOLLANDER CRESCENDO WISCONSIN DESIGN TEAM THE ART & SOUL OF COOKING 0123456789 HILLDALE NORTH SOUTH GARAGE grocery pickup'},
  bold:{file:sans,axes:{wght:830,opsz:24},words:"UNTUCKit Spectrum LOVESAC Levi's [solidcore] MURAMOTO sweetgreen CHASE CVSpharmacy Parking target McDonald's LUSH NORTH ITALIA bartaco UNIVERSITY BOOK STORE P SPRINGHILL SUITES CAVA"},
  serif:{file:serif,axes:{wght:600,opsz:48,SOFT:0,WONK:0},words:"WHOLE FOODS MARKET KENDRA SCOTT J.McLaughlin L.L.Bean PAPER SOURCE WHITE HOUSE | BLACK MARKET FAHERTY MFG CO. MADISON-WI ROWAN ANTHROPOLOGIE twigs title nine MORGAN'S SHOES FreshFin BAMBU Chocolate Shoppe LaserAway"},
  script:{file:italic,axes:{wght:520,opsz:144,SOFT:100,WONK:1},words:"Madewell Sur la table Metcalfe's free people Fannie May"}
};
const job=Object.fromEntries(Object.entries(faces).map(([name,{file,axes,words}])=>
  [name,{file,axes,chars:[...new Set(words.replaceAll(' ',''))].sort().join('')}]));
const glyphs=JSON.parse(execFileSync('swift',[at('scripts/sign-letters.swift')],{input:JSON.stringify(job),maxBuffer:1<<26}));

// Curves become chords within 1% of an em, under 1 cm on a letter 60 cm high.
function rings(path){
  const list=[];
  let ring;
  for(const [type,...q] of path){
    if(type===0)list.push(ring=[q]);
    else if(type===1)ring.push(q);
    else if(type!==4){
      const hull=[ring.at(-1)];
      for(let i=0;i<q.length;i+=2)hull.push([q[i],q[i+1]]);
      for(let n=1;n<=16;n++){
        let p=hull;
        while(p.length>1)p=p.slice(1).map((b,i)=>p[i].map((a,k)=>a+(b[k]-a)*n/16));
        ring.push(p[0])
      }
    }
  }
  return list.map(ring=>simplify(ring,10)).filter(ring=>ring.length>2)
}
let text=`/** Letters of the shop signs, written by scripts/sign-letters.mjs from DM Sans
 * and Fraunces (SIL Open Font License, see public/credits.txt). Do not edit.
 * Each glyph is its advance and its outlines, in thousandths of an em. */
export const letters={\n`;
for(const name of Object.keys(faces)){
  text+=`  ${name}:{\n`;
  for(const [char,{advance,path}] of Object.entries(glyphs[name]))
    text+=`    ${JSON.stringify(char)}:[${Math.round(advance)},${rings(path).map(r=>`'${r.flat().map(Math.round).join(' ')}'`).join(',')}],\n`;
  text=text.slice(0,-2)+'\n  },\n'
}
writeFileSync(at('src/hilldale-letters.js'),text.slice(0,-2)+'\n};\n');
console.log('letters',Object.values(glyphs).reduce((n,g)=>n+Object.keys(g).length,0),'bytes',text.length);
