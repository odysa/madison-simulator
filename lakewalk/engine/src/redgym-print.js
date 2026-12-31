// Pixel coordinates in the original illustrations sheet. A two-pixel
// overlap in the bake keeps paper edges clean when seen at an angle.
import {C,M,frame,signs,shade} from './redgym-kit.js';

export const cells={
  armory:[0,0,680,448],iron:[680,0,680,448],lake:[1360,0,688,448],
  spring:[0,448,336,424],autumn:[336,448,336,424],current:[672,448,336,424],
  dance:[1008,448,336,424],oak:[1344,448,336,424],lantern:[1680,448,368,424],
  entry:[0,872,656,360],badge:[656,872,384,360],screen:[1040,872,688,360],
  exit:[1728,872,320,112],clock:[1728,984,244,248],push:[1972,984,76,248],
  history:[0,1232,520,300],exhibit:[520,1232,528,300],
  lounge:[1048,1232,476,144],gallery:[1048,1376,476,156],
  stair:[1524,1232,524,156],way:[1524,1388,524,144],
  study:[0,1532,188,268],meet:[188,1532,188,268],make:[376,1532,188,268],
  visit:[564,1532,188,268],light:[752,1532,188,268],welcome:[940,1532,188,268],
  notepad:[1128,1532,200,268],event:[1328,1532,180,268],sheet:[1508,1532,184,268],
  open:[1692,1532,356,118],letters:[1692,1650,356,150],
  room:[0,1800,388,124],trash:[0,1924,388,124],
  calendar:[388,1800,356,248],small:[744,1800,276,248],
  computer:[1020,1800,364,248],floor:[1384,1800,292,248],
  water:[1676,1800,184,248],paper:[1860,1800,188,248]
};
// Pixel coordinates around the raised shoulders of the MSC plaque.
// The shaped front and the edge return share the same drawn border.
export const outline=[[2,307],[2,84],[18,81],[31,65],[35,45],[99,45],[122,37],[137,22],
  [163,9],[192,4],[221,9],[247,22],[262,37],[285,45],[349,45],[353,65],
  [366,81],[382,84],[382,307],[369,314],[364,329],[364,354],[20,354],[20,329],[15,314]];
export function badge(m,x,y,z){
  const [u,v,w,h]=cells.badge;
  const xyz=([a,b],d)=>[x+(a/w-.5)*.964,y+(.5-b/h)*1.121,z+d];
  const uv=([a,b])=>[(u+a)/2048,(v+b)/2048];
  const o=[192,176];
  for(let i=0;i<outline.length;i++){
    const p=outline[i],q=outline[(i+1)%outline.length];
    m.tri(xyz(o,.058),xyz(q,.058),xyz(p,.058),C.paper,M.art,[...uv(o),...uv(q),...uv(p)]);
    m.quad(xyz(p,0),xyz(q,0),xyz(q,.058),xyz(p,.058),C.rail,M.oak)
  }
}
export const posters=['study','meet','make','visit','light','welcome','event','sheet'];
export function rect(name){
  const [x,y,w,h]=cells[name];
  return [(x+3)/2048,(y+h-3)/2048,(w-6)/2048,(6-h)/2048]
}
export function art(m,name,x,y,z,w,h,material=M.paper,tint=C.paper){
  m.face(x,y,z,w,h,tint,material,rect(name))
}
export function leaflet(m,name,x,y,z,w,h,a=0,tint=C.paper){
  const [u,v,s,t]=rect(name);
  m.at(x,y,z,a,()=>m.flat(0,0,0,w,h,tint,M.paper,[u,v,s,t]))
}
export function hang(m,name,x,y,z,w,h,edge=C.panel,pad=.058){
  const W=w+pad*2+.055,H=h+pad*2+.055;
  m.box(x,y,z+.025,W,H,.058,edge,M.oakY,3);
  m.face(x,y,z+.045,W-.044,H-.044,0xeee6d4,M.plaster);
  art(m,name,x,y,z+.048,w,h,M.art);
  frame(m,x,y,z+.063,W,H,.029,.061,edge);
  frame(m,x,y,z+.059,W-.055,H-.055,.007,.024,shade(edge,1.25),M.brass,M.brass);
  m.pane(x,y,z+.065,W-.069,H-.069,0xf1ece5)
}
export function plaque(m,name,x,y,z,w,h,c=C.iron){
  m.box(x,y,z+.014,w+.018,h+.018,.034,c,M.enamel,2);
  art(m,name,x,y,z+.032,w,h);
  for(const s of signs)for(const t of signs){
    m.face(x+s*(w*.5-.016),y+t*(h*.5-.016),z+.034,.005,.005,C.steel,M.steel)
  }
}
export function exitSign(m,x,y,z,depth=.074){
  m.box(x,y,z,.405,.16,depth,0xefe8d8,M.enamel,2);
  m.box(x,y,z+.5*depth,.387,.139,.014,0x902c26,M.paint,2);
  art(m,'exit',x,y,z+.5*depth+.008,.37,.127,M.exit);
  for(const a of signs)m.box(x+.146*a,y-.075,z,.032,.025,depth*.44,C.red,M.red)
}
