// UW-Madison Alumni Park & Langdon Street Welcome Plaza architecture.
// Builds the 3D elevated inverted-cone infinity-edge granite ripple fountain
// with its 360-deg cascading water veil, warm cream-limestone planting walls &
// entrance steps with recessed LED riser lights, bare-limestone "ALUMNI PARK"
// sign wall, stepped limestone terrace with terracotta mum planters & backlit
// weathered Corten-steel laser-cut campus mural, slender Alumni Way light poles,
// wayfinding pylon, four illuminated Wisconsin Idea story pylons, The Lantern
// spire, One Alumni Place plaque, and park benches in 3 meshes total.
import * as T from 'three';
import {Batch,shade} from './mesh.js';
import {PI,TAU,dist,random} from './geo.js';
import {common,material,objVert} from './light.js';
import {
  ALUMNI_CENTER,ALUMNI_SIGN_TILE,ALUMNI_GLOW_TILE,ALUMNI_WATERFALL_TILE,
  welcomeFountain,welcomeStairs,ALUMNI_PLANTERS,ALUMNI_TERRACE,ALUMNI_CORTEN_WALL,
  ALUMNI_POLES,WEST_RAMP_RAIL,ALUMNI_KIOSK,ALUMNI_PYLONS,ALUMNI_LANTERN,
  ALUMNI_ONE_PLACE,ALUMNI_BENCHES,welcomeTread,welcomeGrip
} from './alumni-park-site.js';

export {ALUMNI_SIGN_TILE,ALUMNI_GLOW_TILE,ALUMNI_WATERFALL_TILE};

const LIMESTONE=0xf0e6d2;
const LIMESTONE_WARM=0xe7dac2;
const COPING=0xf7efe0;
const COPING_EDGE=0xebe0cb;
const GRANITE_LIGHT=0xd2cec6;
const GRANITE_DARK=0x1b1e21;
const CORTEN_FRAME=0x56311d;
const TERRACOTTA=0xa25138;
const STEEL=0xcfd4d4;
const DARK_STEEL=0x2d3136;
const BRONZE=0x6e5942;
const CEDAR=0xa96f45;
const MULCH=0x443325;

// Draw the iconic UW-Madison Crest shield + crisp bold "W" onto a 2D canvas.
function drawUWCrest(g,cx,cy,r){
  g.save();
  g.translate(cx,cy);
  g.fillStyle='rgba(0,0,0,0.34)';
  g.beginPath();
  g.moveTo(0,-r*.82);
  g.bezierCurveTo(r*.68,-r*.82,r*.84,-r*.30,r*.70,r*.28);
  g.bezierCurveTo(r*.58,r*.66,r*.22,r*.88,0,r*.96);
  g.bezierCurveTo(-r*.22,r*.88,-r*.58,r*.66,-r*.70,r*.28);
  g.bezierCurveTo(-r*.84,-r*.30,-r*.68,-r*.82,0,-r*.82);
  g.closePath();
  g.save();g.translate(r*.04,r*.05);g.fill();g.restore();

  const gold=g.createLinearGradient(-r,-r,r,r);
  gold.addColorStop(0,'#e8cd7e');
  gold.addColorStop(.45,'#c9a450');
  gold.addColorStop(1,'#9e7b32');
  g.fillStyle=gold;
  g.beginPath();
  g.moveTo(0,-r*.84);
  g.bezierCurveTo(r*.72,-r*.84,r*.88,-r*.28,r*.72,r*.28);
  g.bezierCurveTo(r*.58,r*.68,r*.22,r*.88,0,r*.96);
  g.bezierCurveTo(-r*.22,r*.88,-r*.58,r*.68,-r*.72,r*.28);
  g.bezierCurveTo(-r*.88,-r*.28,-r*.72,-r*.84,0,-r*.84);
  g.closePath();
  g.fill();
  g.strokeStyle='#5c4518';
  g.lineWidth=Math.max(1.5,r*.035);
  g.stroke();

  g.strokeStyle='rgba(70,50,15,0.45)';
  g.lineWidth=Math.max(1,r*.026);
  for(const s of [-1,1]){
    g.beginPath();g.arc(s*r*.42,-r*.46,r*.17,0,TAU);g.stroke();
    g.beginPath();g.arc(s*r*.50,r*.12,r*.13,0,TAU);g.stroke();
  }

  const red=g.createLinearGradient(0,-r*.68,0,r*.76);
  red.addColorStop(0,'#d41322');
  red.addColorStop(.55,'#b80a16');
  red.addColorStop(1,'#8f0710');
  g.fillStyle=red;
  g.beginPath();
  g.moveTo(0,-r*.65);
  g.bezierCurveTo(r*.52,-r*.65,r*.64,-r*.20,r*.52,r*.24);
  g.bezierCurveTo(r*.40,r*.54,r*.16,r*.70,0,r*.77);
  g.bezierCurveTo(-r*.16,r*.70,-r*.40,r*.54,-r*.52,r*.24);
  g.bezierCurveTo(-r*.64,-r*.20,-r*.52,-r*.65,0,-r*.65);
  g.closePath();
  g.fill();
  g.strokeStyle='#f5dfa0';
  g.lineWidth=Math.max(1.2,r*.028);
  g.stroke();

  g.fillStyle='#ffffff';
  g.strokeStyle='rgba(60,0,0,0.35)';
  g.lineWidth=Math.max(1,r*.02);
  g.font=`900 ${Math.round(r*.94)}px "Georgia", "Times New Roman", serif`;
  g.textAlign='center';
  g.textBaseline='middle';
  g.save();
  g.transform(1,0,-.14,1,0,r*.04);
  g.strokeText('W',0,0);
  g.fillText('W',0,0);
  g.restore();
  g.restore();
}

// Single 2048x1024 procedural atlas shared by all Alumni Park signs, crest,
// backlit Corten silhouette mural, etched-glass story pylons, wayfinding blade,
// LED riser/pole lights, and Lantern glow lattice (zero overlap, 1 draw call).
const ATLAS_W=2048,ATLAS_H=1024;
const RECT={
  signWall:  [0,    0, 1280, 320],
  onePlace:  [0,  320,  448, 192],
  lantern:   [448,320,  224, 192],
  corten:    [672,320,  608, 192],
  crestDisc: [1280, 0,  512, 512],
  kiosk:     [1792, 0,  256, 472],
  warmLed:   [1792,472, 256,  40],
  spirit:    [0,   512, 512, 512],
  discover:  [512, 512, 512, 512],
  progress:  [1024,512, 512, 512],
  service:   [1536,512, 512, 512]
};

function uvOf(rect){
  const [px,py,pw,ph]=rect;
  return [px/ATLAS_W,1-(py+ph)/ATLAS_H,pw/ATLAS_W,ph/ATLAS_H]
}

function drawMotif(g,cx,cy,r,motif,accent){
  g.save();
  g.translate(cx,cy);
  g.strokeStyle=accent;
  g.fillStyle=accent;
  g.lineWidth=4;
  if(motif==='crest'){
    drawUWCrest(g,0,0,r*.92);
  }else if(motif==='compass'){
    g.beginPath();g.arc(0,0,r*.78,0,TAU);g.stroke();
    g.beginPath();g.arc(0,0,r*.56,0,TAU);g.globalAlpha=.45;g.stroke();g.globalAlpha=1;
    for(let i=0;i<8;i++){
      const a=i*PI/4,long=i%2===0?r*.86:r*.46;
      g.beginPath();
      g.moveTo(Math.cos(a-.18)*r*.14,Math.sin(a-.18)*r*.14);
      g.lineTo(Math.cos(a)*long,Math.sin(a)*long);
      g.lineTo(Math.cos(a+.18)*r*.14,Math.sin(a+.18)*r*.14);
      g.closePath();g.fill();
    }
    g.fillStyle='#ffffff';g.beginPath();g.arc(0,0,r*.11,0,TAU);g.fill();
  }else if(motif==='horizon'){
    g.beginPath();g.arc(0,r*.18,r*.42,PI,TAU);g.fill();
    for(let i=0;i<9;i++){
      const a=PI+(i+.5)*PI/9;
      g.beginPath();
      g.moveTo(Math.cos(a)*r*.50,r*.18+Math.sin(a)*r*.50);
      g.lineTo(Math.cos(a)*r*.84,r*.18+Math.sin(a)*r*.84);
      g.stroke();
    }
    g.lineWidth=5;
    for(let j=0;j<3;j++){
      const yy=r*(.32+j*.18),hw=r*(.82-j*.16);
      g.beginPath();g.moveTo(-hw,yy);g.lineTo(hw,yy);g.stroke();
    }
  }else{
    g.lineWidth=5;
    g.beginPath();g.arc(0,r*.08,r*.72,PI*.18,PI*.82);g.stroke();
    g.beginPath();g.moveTo(-r*.16,r*.58);g.lineTo(-r*.08,-r*.08);g.lineTo(r*.08,-r*.08);g.lineTo(r*.16,r*.58);g.closePath();g.fill();
    g.fillRect(-r*.26,-r*.14,r*.52,r*.10);
    g.fillStyle='#c5050c';
    g.beginPath();
    g.moveTo(0,-r*.82);
    g.bezierCurveTo(r*.32,-r*.46,r*.28,-r*.18,0,-r*.14);
    g.bezierCurveTo(-r*.28,-r*.18,-r*.32,-r*.46,0,-r*.82);
    g.fill();
  }
  g.restore();
}

// Weathered Corten-steel laser-cut campus silhouette art panel (backlit golden at dusk/night).
function drawCortenMural(g,x,y,w,h){
  const r=random(11877);
  const bg=g.createLinearGradient(x,y,x,y+h);
  bg.addColorStop(0,'#462413');
  bg.addColorStop(.5,'#572e19');
  bg.addColorStop(1,'#3a1d0f');
  g.fillStyle=bg;g.fillRect(x,y,w,h);
  // Subtle vertical weathered Corten rust patina streaks
  for(let i=0;i<90;i++){
    const px=x+r()*w,pw=2+r()*12;
    g.fillStyle=r()>.5?'rgba(98,52,24,0.28)':'rgba(40,18,8,0.32)';
    g.fillRect(px,y,pw,h);
  }
  // Intricate laser-cut golden backlit UW-Madison campus iconography (SCUP art wall!)
  g.save();
  g.translate(x,y);
  g.strokeStyle='#ffde8a';
  g.fillStyle='#ffe49e';
  g.lineWidth=2.6;
  g.lineJoin='round';g.lineCap='round';

  const drawArch=(cx,by,aw,ah)=>{
    g.beginPath();
    g.moveTo(cx-aw*.5,by);g.lineTo(cx-aw*.5,by-ah*.62);
    g.arc(cx,by-ah*.62,aw*.5,PI,TAU);
    g.lineTo(cx+aw*.5,by);g.stroke();
  };
  // 1. Memorial Union Terrace Sunburst Chair silhouette (left)
  {
    const cx=66,cy=112;
    g.beginPath();g.arc(cx,cy-18,22,0,TAU);g.stroke();
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      g.beginPath();g.moveTo(cx+Math.cos(a)*8,cy-18+Math.sin(a)*8);
      g.lineTo(cx+Math.cos(a)*20,cy-18+Math.sin(a)*20);g.stroke();
    }
    g.strokeRect(cx-24,cy+6,48,14);
    g.beginPath();g.moveTo(cx-20,cy+20);g.lineTo(cx-26,cy+52);
    g.moveTo(cx+20,cy+20);g.lineTo(cx+26,cy+52);g.stroke();
  }
  // 2. Bascom Hall Dome & Portico columns
  {
    const cx=168,by=162;
    g.strokeRect(cx-46,by-48,92,48);
    for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(cx+i*15,by);g.lineTo(cx+i*15,by-48);g.stroke();}
    g.beginPath();g.moveTo(cx-52,by-48);g.lineTo(cx,by-70);g.lineTo(cx+52,by-48);g.closePath();g.stroke();
    g.beginPath();g.arc(cx,by-72,22,PI,TAU);g.stroke();
    g.beginPath();g.moveTo(cx,by-94);g.lineTo(cx,by-112);g.stroke();
  }
  // 3. Lake Mendota Sailboats & Wave Ripples
  {
    const cx=276,by=156;
    for(const [ox,sc] of [[-22,1],[18,.78]]){
      g.beginPath();
      g.moveTo(cx+ox,by-18);g.lineTo(cx+ox,by-18-62*sc);g.lineTo(cx+ox+28*sc,by-22);g.closePath();g.stroke();
      g.beginPath();
      g.moveTo(cx+ox-4,by-18);g.lineTo(cx+ox-4,by-18-48*sc);g.lineTo(cx+ox-20*sc,by-22);g.closePath();g.stroke();
      g.beginPath();g.moveTo(cx+ox-24*sc,by-14);g.lineTo(cx+ox+26*sc,by-14);g.lineTo(cx+ox+18*sc,by-6);g.lineTo(cx+ox-16*sc,by-6);g.closePath();g.stroke();
    }
    for(let j=0;j<3;j++){
      g.beginPath();
      for(let s=0;s<=8;s++){
        const px=cx-44+s*11,py=by+2+j*8+Math.sin(s*1.4+j)*2.5;
        if(s===0)g.moveTo(px,py);else g.lineTo(px,py);
      }
      g.stroke();
    }
  }
  // 4. Wisconsin Idea Sunburst / Crest Medallion centerpiece
  {
    const cx=378,cy=96;
    g.beginPath();g.arc(cx,cy,32,0,TAU);g.stroke();
    for(let i=0;i<14;i++){
      const a=i*TAU/14;
      g.beginPath();g.moveTo(cx+Math.cos(a)*35,cy+Math.sin(a)*35);
      g.lineTo(cx+Math.cos(a)*(i%2?48:56),cy+Math.sin(a)*(i%2?48:56));g.stroke();
    }
    g.font='900 38px "Georgia", serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText('W',cx,cy+2);
  }
  // 5. Red Gym / Armory Turrets & Arches
  {
    const cx=480,by=162;
    g.strokeRect(cx-38,by-62,76,62);
    for(const s of [-1,1]){
      g.strokeRect(cx+s*38-12,by-92,24,92);
      for(let b=0;b<3;b++)g.strokeRect(cx+s*38-12+b*8,by-100,6,8);
    }
    for(const ox of [-16,0,16])drawArch(cx+ox,by-12,12,24);
    for(const ox of [-16,0,16])drawArch(cx+ox,by-40,10,16);
  }
  // 6. Carillon Tower & Stars (right)
  {
    const cx=566,by=162;
    g.strokeRect(cx-14,by-108,28,108);
    g.beginPath();g.moveTo(cx-18,by-108);g.lineTo(cx,by-134);g.lineTo(cx+18,by-108);g.closePath();g.stroke();
    drawArch(cx,by-78,14,22);
    drawArch(cx,by-42,12,18);
  }
  // Decorative laser-cut sparks, birds & botanical sprigs across the upper frieze
  for(let i=0;i<36;i++){
    const sx=20+r()*(w-40),sy=18+r()*(h-40),sr=1.6+r()*2.6;
    g.beginPath();g.arc(sx,sy,sr,0,TAU);g.fill();
  }
  // Delicate baseline filigree border
  g.lineWidth=2;
  g.beginPath();g.moveTo(14,h-14);g.lineTo(w-14,h-14);g.stroke();
  g.restore();
}

function createAlumniAtlas(){
  if(typeof document==='undefined'){
    const data=new Uint8Array(4*4*4);
    data.fill(235);
    const t=new T.DataTexture(data,4,4,T.RGBAFormat);
    t.needsUpdate=true;
    return t
  }
  const c=document.createElement('canvas');
  c.width=ATLAS_W;c.height=ATLAS_H;
  const g=c.getContext('2d');
  g.clearRect(0,0,ATLAS_W,ATLAS_H);

  // 1. East Limestone Entrance Sign Wall: Transparent alpha cutout so ONLY the
  // dimensional UW Crest medallion, crimson "ALUMNI", and charcoal "PARK" letters
  // sit directly on the bare warm cream Indiana limestone wall.
  {
    const [x,y,w,h]=RECT.signWall;
    const cx=x+176,cy=y+h*.50,cr=88;
    g.fillStyle='#2a241d';
    g.beginPath();g.arc(cx+5,cy+6,cr*.94,0,TAU);g.fill();
    g.fillStyle='#24211e';
    g.beginPath();g.arc(cx,cy,cr*.92,0,TAU);g.fill();
    g.strokeStyle='#c9ad68';g.lineWidth=4;g.stroke();
    drawUWCrest(g,cx,cy,cr*.88);

    g.textBaseline='middle';g.textAlign='left';
    g.font='800 138px "Helvetica Neue", "Arial Narrow", "Liberation Sans", sans-serif';
    const baseY=y+h*.52,startX=x+306;
    const alumniW=g.measureText('ALUMNI').width;
    g.fillStyle='#3b2c24';
    g.fillText('ALUMNI',startX+4,baseY+5);
    g.fillStyle='#121315';
    g.fillText('PARK',startX+alumniW+30+4,baseY+5);

    g.fillStyle='#b30c18';
    g.fillText('ALUMNI',startX,baseY);
    g.fillStyle='#1e2023';
    g.fillText('PARK',startX+alumniW+30,baseY);
  }

  // 2. Welcome Plaza Fountain Central Circular UW Crest Medallion
  {
    const [x,y,w,h]=RECT.crestDisc;
    const cx=x+w*.5,cy=y+h*.5,rad=w*.47;
    const bg=g.createRadialGradient(cx-rad*.20,cy-rad*.24,rad*.08,cx,cy,rad);
    bg.addColorStop(0,'#2b3036');
    bg.addColorStop(.55,'#14171a');
    bg.addColorStop(1,'#090b0d');
    g.fillStyle=bg;
    g.beginPath();g.arc(cx,cy,rad,0,TAU);g.fill();
    g.strokeStyle='#d4d8da';g.lineWidth=14;
    g.beginPath();g.arc(cx,cy,rad-10,0,TAU);g.stroke();
    g.strokeStyle='#5a6066';g.lineWidth=4;
    g.beginPath();g.arc(cx,cy,rad-22,0,TAU);g.stroke();
    drawUWCrest(g,cx,cy,rad*.79);
    g.save();
    g.beginPath();g.arc(cx,cy,rad-24,0,TAU);g.clip();
    const sheen=g.createLinearGradient(x,y,x+w*.8,y+h*.8);
    sheen.addColorStop(0,'rgba(220,238,255,0.22)');
    sheen.addColorStop(.38,'rgba(255,255,255,0.04)');
    sheen.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=sheen;g.fillRect(x,y,w,h);
    g.restore();
  }

  // 3. Wayfinding Pylon Vertical Blade
  {
    const [x,y,w,h]=RECT.kiosk;
    g.fillStyle='#f3efe6';g.fillRect(x,y,w,h);
    g.fillStyle='#b80c18';g.fillRect(x,y,w,24);
    g.fillStyle='#24272b';g.fillRect(x+w-14,y,14,h);
    g.fillStyle='#b80c18';g.font='800 30px "Helvetica Neue", sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    g.fillText('ALUMNI',x+(w-14)*.5,y+64);
    g.fillStyle='#222528';
    g.fillText('PARK',x+(w-14)*.5,y+96);
    g.fillStyle='#d8e4ec';g.fillRect(x+22,y+126,w-58,144);
    g.fillStyle='#89a9c4';g.fillRect(x+22,y+126,w-58,32);
    g.strokeStyle='#b80c18';g.lineWidth=4;
    g.beginPath();g.moveTo(x+96,y+264);g.lineTo(x+122,y+162);g.stroke();
    g.fillStyle='#c5050c';g.beginPath();g.arc(x+98,y+252,8,0,TAU);g.fill();
    g.fillStyle='#3c3f42';g.font='600 15px "Helvetica Neue", sans-serif';g.textAlign='left';
    for(const [idx,label] of ['Welcome Plaza','One Alumni Place','Alumni Way','Progress Point','Lake Mendota'].entries()){
      g.fillText('• '+label,x+24,y+294+idx*22);
    }
    g.fillStyle='#b80c18';g.fillRect(x,y+h-68,w-14,68);
    drawUWCrest(g,x+44,y+h-34,22);
    g.fillStyle='#ffffff';g.font='700 16px "Helvetica Neue", sans-serif';
    g.fillText('WISCONSIN',x+78,y+h-42);
    g.font='500 12px "Helvetica Neue", sans-serif';
    g.fillText('ALUMNI ASSOC.',x+78,y+h-22);
  }

  // 4. Warm Golden LED Strip / Pole Luminaire Swatch
  {
    const [x,y,w,h]=RECT.warmLed;
    const led=g.createLinearGradient(x,y,x,y+h);
    led.addColorStop(0,'#fff8e6');
    led.addColorStop(.5,'#ffe1a6');
    led.addColorStop(1,'#f2bc68');
    g.fillStyle=led;g.fillRect(x,y,w,h);
  }

  // 5. One Alumni Place Architectural Bronze Plaque
  {
    const [x,y,w,h]=RECT.onePlace;
    const bg=g.createLinearGradient(x,y,x+w,y+h);
    bg.addColorStop(0,'#2c2621');bg.addColorStop(.5,'#3a3129');bg.addColorStop(1,'#241f1b');
    g.fillStyle=bg;g.fillRect(x,y,w,h);
    g.strokeStyle='#c9ab6b';g.lineWidth=5;g.strokeRect(x+10,y+10,w-20,h-20);
    drawUWCrest(g,x+62,y+h*.5,42);
    g.fillStyle='#f7f0e2';g.textAlign='left';g.textBaseline='middle';
    g.font='700 30px "Georgia", serif';
    g.fillText('ONE ALUMNI PLACE',x+116,y+h*.40);
    g.fillStyle='#d4b679';g.font='600 14px "Helvetica Neue", sans-serif';
    g.fillText('WISCONSIN ALUMNI ASSOCIATION · 1861',x+116,y+h*.72);
  }

  // 6. The Lantern Perforated Architectural Glow Lattice
  {
    const [x,y,w,h]=RECT.lantern;
    const grad=g.createLinearGradient(x,y,x,y+h);
    grad.addColorStop(0,'#fff3d4');
    grad.addColorStop(.5,'#f4d59c');
    grad.addColorStop(1,'#d9a962');
    g.fillStyle=grad;g.fillRect(x,y,w,h);
    g.fillStyle='rgba(58,42,28,0.38)';
    for(let row=0;row<10;row++){
      const yy=y+row*(h/10);
      g.fillRect(x,yy,w,3);
      for(let col=0;col<14;col++){
        if((row+col)%3===0)continue;
        g.beginPath();g.arc(x+(col+.5)*(w/14),yy+h/20,2.8,0,TAU);g.fill();
      }
    }
  }

  // 7. Weathered Corten-Steel Laser-Cut Silhouette Mural Wall
  drawCortenMural(g,...RECT.corten);

  // 8. Four Illuminated Etched Frosted-Glass Wisconsin Idea Story Pylons
  for(const pylon of ALUMNI_PYLONS){
    const [x,y,w,h]=RECT[pylon.id];
    const grad=g.createLinearGradient(x,y,x,y+h);
    grad.addColorStop(0,'#f6f2e8');
    grad.addColorStop(.55,'#e7e4dc');
    grad.addColorStop(1,'#d5d1c7');
    g.fillStyle=grad;g.fillRect(x,y,w,h);
    g.strokeStyle='rgba(60,65,72,0.28)';g.lineWidth=4;
    g.strokeRect(x+18,y+18,w-36,h-36);
    g.fillStyle=pylon.accent;
    g.fillRect(x+18,y+18,w-36,22);
    drawMotif(g,x+w*.5,y+168,84,pylon.motif,pylon.accent);
    g.fillStyle='#1f2226';g.textAlign='center';g.textBaseline='middle';
    g.font='800 44px "Helvetica Neue", "Liberation Sans", sans-serif';
    g.fillText(pylon.title,x+w*.5,y+300);
    g.fillStyle=pylon.accent;
    g.fillRect(x+w*.5-76,y+334,152,4);
    g.fillStyle='#45484c';
    g.font='600 22px "Georgia", serif';
    g.fillText(pylon.sub,x+w*.5,y+374);
    g.fillStyle='rgba(68,72,78,0.22)';
    for(let i=0;i<3;i++)g.fillRect(x+74+i*18,y+414+i*16,w-148-i*36,5);
    g.fillStyle='#6c665c';
    g.font='700 15px "Helvetica Neue", sans-serif';
    g.fillText('UW–MADISON ALUMNI PARK',x+w*.5,y+474);
  }

  const tex=new T.CanvasTexture(c);
  tex.anisotropy=4;
  tex.needsUpdate=true;
  return tex
}

function addBoardQuad(m,a,b,c,d,rect,tile){
  const [u,v,uw,vh]=uvOf(rect);
  m.quad(a,b,c,d,0xffffff,tile,uw,vh,u,v)
}

// 1. Welcome Plaza 3D Elevated Inverted-Cone Infinity-Edge Granite Ripple Fountain
//    + 360-deg Silky Cascading Waterfall Veil (matching /tmp/alumni-park-scup.jpg!).
function buildWelcomeFountain(solid,signs,veil){
  const {x,y,z,apron,radius,rimRadius,rimHeight,baseRadius,crownRadius,crownTop,bezelOuter,tile,waterfallTile}=welcomeFountain;
  solid.at(x,y,z);
  const seg=64;
  const pt=(i,r,h)=>[Math.sin(TAU*i/seg)*r,h,Math.cos(TAU*i/seg)*r];

  // Flush light-granite plaza perimeter curb & dark recessed catch-basin wall
  for(let i=0;i<seg;i++){
    const c=i%4<2?GRANITE_LIGHT:shade(GRANITE_LIGHT,.97);
    solid.quad(pt(i,apron,.010),pt(i+1,apron,.010),pt(i+1,radius,.012),pt(i,radius,.012),c,37,.4,.4,i*.25,0,[0,1,0]);
    solid.quad(pt(i,apron,-.08),pt(i+1,apron,-.08),pt(i+1,apron,.010),pt(i,apron,.010),0x9e9a92,37,.4,.15);
    solid.quad(pt(i,radius,.012),pt(i+1,radius,.012),pt(i+1,radius,-.025),pt(i,radius,-.025),GRANITE_DARK,0);
    // Flush recessed circular catch-basin water pool beneath the overhanging bowl
    solid.quad(pt(i,radius,-.012),pt(i+1,radius,-.012),pt(i+1,baseRadius,-.012),pt(i,baseRadius,-.012),0xffffff,tile,1,1,i/seg,0,[0,1,0]);
  }

  // Sculpted inverted-cone pedestal underside: tapers boldly from baseRadius (0.68 m)
  // outward & upward to the razor-sharp overhanging infinity-edge rim (2.02 m at h=0.86 m).
  const coneRings=12;
  const coneProfile=[];
  for(let k=0;k<=coneRings;k++){
    const t=k/coneRings; // 0 = base in catch basin, 1 = sharp overhanging rim
    const h=-.015+(rimHeight+.015)*t;
    // Gently curved architectural bowl underside flaring to a crisp knife-edge rim
    const r=baseRadius+(rimRadius-baseRadius)*Math.pow(t,.76);
    coneProfile.push([r,h])
  }
  const coneStart=solid.tile.length;
  for(let k=0;k<=coneRings;k++){
    const [r,h]=coneProfile[k];
    const [r0,h0]=coneProfile[Math.max(0,k-1)],[r1,h1]=coneProfile[Math.min(coneRings,k+1)];
    const dr=r1-r0,dh=h1-h0;
    // Outward-downward normal (ny < 0) so shader cleanly detects the inverted-cone underside!
    const nr=dh,ny=-dr;
    const inv=1/Math.hypot(nr,ny)||1;
    for(let i=0;i<=seg;i++){
      const ang=TAU*i/seg,sa=Math.sin(ang),ca=Math.cos(ang);
      solid.v([sa*r,h,ca*r],[sa*nr*inv,ny*inv,ca*nr*inv],[1,1,1],i/seg,tOr(k,coneRings),tile);
      if(k&&i){
        const idx=coneStart+k*(seg+1)+i;
        solid.idx.push(idx-seg-2,idx,idx-1,idx-seg-2,idx-seg-1,idx)
      }
    }
  }

  // Gently-sloped carved concentric 4-ripple top surface (bezelOuter -> rimRadius, h: 0.945 -> 0.86 m).
  const topRings=32;
  const topProfile=[];
  for(let k=0;k<=topRings;k++){
    const t=k/topRings; // 0 = inner stainless collar, 1 = sharp outer infinity rim
    const r=bezelOuter+(rimRadius-bezelOuter)*t;
    const baseH=crownTop*(1-t)+rimHeight*t;
    const env=Math.sin(t*PI);
    const wave=.016*env*Math.cos(t*4*TAU-.55);
    topProfile.push([r,baseH+wave])
  }
  const topStart=solid.tile.length;
  for(let k=0;k<=topRings;k++){
    const [r,h]=topProfile[k];
    const [r0,h0]=topProfile[Math.max(0,k-1)],[r1,h1]=topProfile[Math.min(topRings,k+1)];
    const dr=r1-r0,dh=h1-h0;
    const nr=-dh,ny=dr;
    const inv=1/Math.hypot(nr,ny)||1;
    for(let i=0;i<=seg;i++){
      const ang=TAU*i/seg,sa=Math.sin(ang),ca=Math.cos(ang);
      solid.v([sa*r,h,ca*r],[sa*nr*inv,ny*inv,ca*nr*inv],[1,1,1],i/seg,k/topRings,tile);
      if(k&&i){
        const idx=topStart+k*(seg+1)+i;
        solid.idx.push(idx-seg-2,idx-1,idx,idx-seg-2,idx,idx-seg-1)
      }
    }
  }

  // Thin brushed stainless-steel collar ring encircling the flush central UW Crest medallion
  solid.ring(0,crownTop+.010,0,crownRadius+.022,.018,STEEL,52,8,'xz');
  solid.cyl(0,crownTop-.006,0,bezelOuter+.010,.032,0x494e52,48,bezelOuter,0,true);
  solid.at();

  // Large central glossy-black UW-Madison Crest medallion (uses ALUMNI_GLOW_TILE so it
  // stays crisp crimson & gold in daylight and glows softly warm golden at dusk/night!).
  signs.at(x,y+crownTop+.014,z);
  const [u0,v0,uw,vh]=uvOf(RECT.crestDisc);
  const base=signs.tile.length;
  signs.v([0,0,0],[0,1,0],[1,1,1],u0+uw*.5,v0+vh*.5,ALUMNI_GLOW_TILE);
  const discSeg=44;
  for(let i=0;i<=discSeg;i++){
    const ang=TAU*i/discSeg,dx=Math.cos(ang),dz=Math.sin(ang);
    signs.v([dx*crownRadius,0,dz*crownRadius],[0,1,0],[1,1,1],u0+uw*(.5+.47*dx),v0+vh*(.5-.47*dz),ALUMNI_GLOW_TILE);
    if(i)signs.idx.push(base,base+i+1,base+i)
  }
  signs.at();

  // 360-deg Silky Cascading Infinity-Edge Waterfall Veil curling gently over the
  // overhanging rim (r = 2.025 m, h = 0.865 m) down into the catch basin (r = 2.19 m, h = -0.01 m).
  veil.at(x,y,z);
  const vRings=10,vStart=veil.tile.length;
  for(let k=0;k<=vRings;k++){
    const v=k/vRings; // 0 = basin splash bottom, 1 = overhanging infinity lip top
    const drop=1-v;
    const h=-.010+(rimHeight+.006)*v;
    // Crisp, sleek outward-angled cascading water curtain (matches SCUP photo!)
    const r=rimRadius+.004+.15*drop;
    for(let i=0;i<=seg;i++){
      const ang=TAU*i/seg,sa=Math.sin(ang),ca=Math.cos(ang);
      veil.v([sa*r,h,ca*r],[sa*.97,.22,ca*.97],[1,1,1],i/seg,v,waterfallTile);
      if(k&&i){
        const idx=vStart+k*(seg+1)+i;
        veil.idx.push(idx-seg-2,idx,idx-1,idx-seg-2,idx-seg-1,idx)
      }
    }
  }
  veil.at()
}

function tOr(k,n){return k/n}

// 2. Broad Cast-Limestone Entrance Steps, Stainless Handrails & Warm Recessed LED Step-Riser Lights.
function buildWelcomeSteps(solid,signs){
  const {x,z,angle,halfWidth,first,run,rise,count,start,end,rails,railStart,railEnd}=welcomeStairs;
  solid.at(x,0,z,angle);

  const apronSlab=(u0,u1)=>{
    const y0=welcomeTread(u0),y1=welcomeTread(u1);
    solid.quad([u1,y1,halfWidth],[u1,y1,-halfWidth],[u0,y0,-halfWidth],[u0,y0,halfWidth],LIMESTONE,37,halfWidth*2,u1-u0);
    solid.quad([u0,y0-.25,-halfWidth],[u0,y0-.25,halfWidth],[u0,y0,halfWidth],[u0,y0,-halfWidth],LIMESTONE_WARM,37,halfWidth*2,.25);
  };
  apronSlab(start,first);
  apronSlab(first+count*run,end);

  const segs=4,wStep=(halfWidth*2)/segs;
  signs.at(x,0,z,angle);
  for(let i=0;i<count;i++){
    const u0=first+i*run,u1=u0+run+.01,y=welcomeStairs.low+(i+1)*rise;
    for(let j=0;j<segs;j++){
      const v0=-halfWidth+j*wStep,v1=v0+wStep;
      solid.quad([u0,y,v1],[u1,y,v1],[u1,y,v0],[u0,y,v0],shade(COPING,.97+.04*((i+j)%2)),37,run,wStep,u0,v0);
      if(j)solid.quad([u0,y+.002,v0+.004],[u1,y+.002,v0+.004],[u1,y+.002,v0-.004],[u0,y+.002,v0-.004],0x9e9586)
    }
    solid.quad([u0-.012,y-rise,-halfWidth],[u0-.012,y-rise,halfWidth],[u0-.012,y-.012,halfWidth],[u0-.012,y-.012,-halfWidth],LIMESTONE_WARM,37,halfWidth*2,rise);
    solid.quad([u0-.012,y-.012,-halfWidth],[u0-.012,y-.012,halfWidth],[u0,y,halfWidth],[u0,y,-halfWidth],COPING_EDGE,0);
    for(const s of [-1,1]){
      const v=s*halfWidth;
      if(s>0)solid.quad([u0,y-.6,v],[u1,y-.6,v],[u1,y,v],[u0,y,v],LIMESTONE,37,run,.6);
      else solid.quad([u1,y-.6,v],[u0,y-.6,v],[u0,y,v],[u1,y,v],LIMESTONE,37,run,.6);
    }
    // Warm recessed LED under-nosing step lights on the left & right stair edges (SCUP photo!)
    for(const s of [-1,1]){
      const va=s>0?halfWidth-.46:-halfWidth+.05,vb=s>0?halfWidth-.05:-halfWidth+.46;
      addBoardQuad(signs,
        [u0-.016,y-.042,va],[u0-.016,y-.042,vb],
        [u0-.016,y-.015,vb],[u0-.016,y-.015,va],
        RECT.warmLed,ALUMNI_GLOW_TILE
      );
    }
  }
  signs.at();

  for(const v of rails){
    const topU=first+count*run;
    solid.tube([railStart,welcomeGrip(railStart),v],[topU,welcomeGrip(topU),v],.024,.024,STEEL,10);
    solid.tube([topU,welcomeGrip(topU),v],[railEnd,welcomeGrip(railEnd),v],.024,.024,STEEL,10);
    for(const u of [railStart,first+1.5*run,first+4.5*run,topU,railEnd]){
      const y=welcomeTread(u),h=welcomeGrip(u);
      solid.cyl(u,y+.012,v,.064,.022,0x7d8284,10,.056);
      solid.tube([u,y+.015,v],[u,h,v],.021,.021,STEEL,8)
    }
    for(const u of [railStart,topU,railEnd])solid.oval(u,welcomeGrip(u),v,.025,.025,.025,STEEL,8,4)
  }
  solid.at()
}

function addPlanterFoliage(solid,corners,soilY,seed,skipPoint){
  const r=random(seed);
  const count=corners===ALUMNI_PLANTERS[0].corners?22:18;
  for(let i=0;i<count;i++){
    const u=.14+r()*.72,v=.14+r()*.72;
    const p0=corners[0],p1=corners[1],p2=corners[2],p3=corners[3];
    const x=(1-u)*(1-v)*p0[0]+u*(1-v)*p1[0]+u*v*p2[0]+(1-u)*v*p3[0];
    const z=(1-u)*(1-v)*p0[1]+u*(1-v)*p1[1]+u*v*p2[1]+(1-u)*v*p3[1];
    if(skipPoint&&Math.hypot(x-skipPoint[0],z-skipPoint[1])<.95)continue;
    const kind=i%3;
    if(kind===0){
      const blades=6,h=.46+r()*.36;
      const grassCol=r()>.35?0xbda16a:0x76854d;
      for(let k=0;k<blades;k++){
        const a=r()*TAU,lean=.22+r()*.26,w=.042;
        const dx=Math.cos(a),dz=Math.sin(a),px=-dz*w,pz=dx*w;
        solid.tri([x-px,soilY,z-pz],[x+px,soilY,z+pz],[x+dx*lean,soilY+h,z+dz*lean],shade(grassCol,.88+.24*r()),0)
      }
    }else if(kind===1){
      const col=[0x4d6b38,0x8b2c2a,0x587241,0xa83634][Math.floor(r()*4)];
      const rx=.24+r()*.18,ry=.22+r()*.18,rz=.24+r()*.18;
      solid.oval(x,soilY+ry*.62,z,rx,ry,rz,shade(col,.92+.20*r()),7,4,41);
    }else{
      const blades=5,h=.34+r()*.26;
      const grassCol=r()>.4?0xc4a975:0x667942;
      for(let k=0;k<blades;k++){
        const a=r()*TAU,lean=.18+r()*.22,w=.038;
        const dx=Math.cos(a),dz=Math.sin(a),px=-dz*w,pz=dx*w;
        solid.tri([x-px,soilY,z-pz],[x+px,soilY,z+pz],[x+dx*lean,soilY+h,z+dz*lean],shade(grassCol,.9+.2*r()),0)
      }
    }
  }
}

// 3. Raised Cream-Limestone Planting Walls, Bare-Stone "ALUMNI PARK" Sign Wall,
//    Stepped Limestone Terrace Tiers, Terracotta Mum Planters & Backlit Corten Mural Wall.
function buildPlantersAndSignWall(solid,signs,w){
  for(let idx=0;idx<ALUMNI_PLANTERS.length;idx++){
    const {corners,base,top,signWall}=ALUMNI_PLANTERS[idx];
    const copeH=.14,wallTop=top-copeH,lip=.048;

    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[(i+1)%4];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      const nx=-dz/len,nz=dx/len;
      let cx=0,cz=0;for(const p of corners){cx+=p[0];cz+=p[1]}cx/=4;cz/=4;
      const mx=(a[0]+b[0])*.5,mz=(a[1]+b[1])*.5;
      const flip=(mx-cx)*nx+(mz-cz)*nz<0?-1:1;
      const ox=nx*flip,oz=nz*flip;
      const [p0,p1]=flip>0?[a,b]:[b,a];

      solid.quad([p0[0],base,p0[1]],[p1[0],base,p1[1]],[p1[0],wallTop,p1[1]],[p0[0],wallTop,p0[1]],
        LIMESTONE,37,len/1.35,(wallTop-base)/1.35,0,0,[ox,0,oz]);

      const q0=[p0[0]+ox*lip,p0[1]+oz*lip],q1=[p1[0]+ox*lip,p1[1]+oz*lip];
      const i0=[p0[0]-ox*.34,p0[1]-oz*.34],i1=[p1[0]-ox*.34,p1[1]-oz*.34];
      solid.quad([q0[0],wallTop,q0[1]],[q1[0],wallTop,q1[1]],[q1[0],top,q1[1]],[q0[0],top,q0[1]],
        COPING_EDGE,37,len/1.1,.16,0,0,[ox,0,oz]);
      solid.quad([q0[0],top,q0[1]],[q1[0],top,q1[1]],[i1[0],top,i1[1]],[i0[0],top,i0[1]],
        COPING,37,len/1.2,.42,0,0,[0,1,0]);
      solid.quad([p0[0],wallTop,p0[1]],[p1[0],wallTop,p1[1]],[q1[0],wallTop,q1[1]],[q0[0],wallTop,q0[1]],
        0xb3a894,37,len,.08,0,0,[0,-1,0]);

      if(signWall&&i===0){
        const inset=.08,pad=.018;
        const s0=[p0[0]+(p1[0]-p0[0])*(inset/len)+ox*pad,p0[1]+(p1[1]-p0[1])*(inset/len)+oz*pad];
        const s1=[p1[0]-(p1[0]-p0[0])*(inset/len)+ox*pad,p1[1]-(p1[1]-p0[1])*(inset/len)+oz*pad];
        const yBot=base+.30,yTop=wallTop-.04;
        addBoardQuad(signs,
          [s0[0],yBot,s0[1]],[s1[0],yBot,s1[1]],
          [s1[0],yTop,s1[1]],[s0[0],yTop,s0[1]],
          RECT.signWall,ALUMNI_SIGN_TILE
        );
      }
    }

    const soilY=top-.095;
    solid.quad([corners[0][0],soilY,corners[0][1]],[corners[1][0],soilY,corners[1][1]],
      [corners[2][0],soilY,corners[2][1]],[corners[3][0],soilY,corners[3][1]],
      MULCH,37,2.4,2.4,0,0,[0,1,0]);
    addPlanterFoliage(solid,corners,soilY,11820+idx*97,idx===1?[72.8,101.5]:null)
  }

  // Stepped Cream-Limestone Terrace Seating Tiers (east of "ALUMNI PARK" wall)
  for(const tier of ALUMNI_TERRACE.tiers){
    const {corners,base,top}=tier;
    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[(i+1)%4];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      const nx=-dz/len,nz=dx/len;
      let cx=0,cz=0;for(const p of corners){cx+=p[0];cz+=p[1]}cx/=4;cz/=4;
      const flip=((a[0]+b[0])*.5-cx)*nx+((a[1]+b[1])*.5-cz)*nz<0?-1:1;
      const ox=nx*flip,oz=nz*flip;
      const [p0,p1]=flip>0?[a,b]:[b,a];
      solid.quad([p0[0],base,p0[1]],[p1[0],base,p1[1]],[p1[0],top,p1[1]],[p0[0],top,p0[1]],
        LIMESTONE,37,len/1.25,(top-base)/1.25,0,0,[ox,0,oz]);
    }
    solid.quad([corners[0][0],top,corners[0][1]],[corners[1][0],top,corners[1][1]],
      [corners[2][0],top,corners[2][1]],[corners[3][0],top,corners[3][1]],
      COPING,37,3.2,1.2,0,0,[0,1,0]);
  }
  // Four terracotta flower planters with purple/crimson autumn mums on the upper step
  const stepY=ALUMNI_TERRACE.tiers[1].top;
  for(const pl of ALUMNI_TERRACE.planters){
    solid.cyl(pl.x,stepY+.13,pl.z,.31,.26,TERRACOTTA,14,.42,0,true);
    solid.cyl(pl.x,stepY+.25,pl.z,.43,.04,shade(TERRACOTTA,1.08),14,.44,0,true);
    solid.oval(pl.x,stepY+.35,pl.z,.44,.22,.44,pl.bloom,10,5,41);
    solid.oval(pl.x+.12,stepY+.38,pl.z-.06,.24,.16,.24,shade(pl.bloom,1.16),7,4,41);
  }

  // Backlit Weathered Corten-Steel Laser-Cut Silhouette Art Wall (matching SCUP photo!)
  {
    const {a,b,base,top}=ALUMNI_CORTEN_WALL;
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const angle=Math.atan2(dz,dx),h=top-base;
    const mx=(a[0]+b[0])*.5,mz=(a[1]+b[1])*.5;
    solid.at(mx,base,mz,angle);
    solid.box(0,h*.5,0,len,h,.14,CORTEN_FRAME,0,0,true);
    solid.box(0,h+.025,0,len+.06,.05,.18,DARK_STEEL);
    solid.at();

    // Front south-facing backlit laser-cut mural face
    const nx=-dz/len,nz=dx/len;
    const flip=nz<0?-1:1;
    const ox=nx*flip,oz=nz*flip;
    const [p0,p1]=flip>0?[a,b]:[b,a];
    const pad=.085;
    addBoardQuad(signs,
      [p0[0]+ox*pad,base+.04,p0[1]+oz*pad],[p1[0]+ox*pad,base+.04,p1[1]+oz*pad],
      [p1[0]+ox*pad,top-.03,p1[1]+oz*pad],[p0[0]+ox*pad,top-.03,p0[1]+oz*pad],
      RECT.corten,ALUMNI_GLOW_TILE
    );
  }

  // Brushed stainless-steel double handrail along the West Accessibility Ramp
  const [ax,az]=WEST_RAMP_RAIL.a,[bx,bz]=WEST_RAMP_RAIL.b;
  const posts=5;
  for(let i=0;i<=posts;i++){
    const t=i/posts,px=ax+(bx-ax)*t,pz=az+(bz-az)*t,py=w.altitude(px,pz);
    solid.cyl(px,py+.015,pz,.055,.022,0x7d8284,8,.048);
    solid.tube([px,py+.015,pz],[px,py+.94,pz],.020,.020,STEEL,8);
    if(i>0){
      const pt=(i-1)/posts,ox=ax+(bx-ax)*pt,oz=az+(bz-az)*pt,oy=w.altitude(ox,oz);
      solid.tube([ox,oy+.93,oz],[px,py+.93,pz],.022,.022,STEEL,8);
      solid.tube([ox,oy+.62,oz],[px,py+.62,pz],.014,.014,STEEL,6)
    }
  }
}

// 4. Slender Vertical Architectural Light Poles along Alumni Way (SCUP photo!)
function buildAlumniPoles(solid,signs,w){
  for(const p of ALUMNI_POLES){
    const y=w.altitude(p.x,p.z);
    solid.at(p.x,y,p.z);
    solid.cyl(0,.04,0,.11,.08,0x75797c,10,.09);
    solid.cyl(0,p.height*.5,0,.048,p.height,STEEL,10,.036);
    solid.cyl(0,p.height+.04,0,.068,.07,DARK_STEEL,10,.060);
    solid.at();
    // Glowing warm-white architectural luminaire head on all 4 sides
    signs.at(p.x,y+p.height-.03,p.z);
    const r=.056,h=.11;
    for(const ang of [0,PI*.5,PI,PI*1.5]){
      const c=Math.cos(ang),s=Math.sin(ang);
      const q=(u,vy)=>[u*c-r*s,vy,u*s+r*c];
      addBoardQuad(signs,q(-r,0),q(r,0),q(r,h),q(-r,h),RECT.warmLed,ALUMNI_GLOW_TILE);
    }
    signs.at();
  }
}

// 5. Slender Brushed-Steel Alumni Park Wayfinding Pylon.
function buildWayfindingKiosk(solid,signs,w){
  const {x,z,yaw}=ALUMNI_KIOSK;
  const y=w.altitude(x,z);
  solid.at(x,y,z,yaw);
  solid.cyl(0,.03,0,.15,.06,0x7a7e80,14,.13);
  solid.cyl(0,1.78,0,.062,3.56,STEEL,14,.056);
  for(const s of [-1,1]){
    solid.box(s*.14,2.84,0,.16,.055,.06,DARK_STEEL);
    solid.cyl(s*.21,2.81,0,.034,.08,DARK_STEEL,8,.028)
  }
  solid.box(-.22,1.82,0,.44,1.62,.042,DARK_STEEL);
  solid.at();

  signs.at(x,y,z,yaw);
  addBoardQuad(signs,[-.43,1.03,.024],[-.01,1.03,.024],[-.01,2.61,.024],[-.43,2.61,.024],RECT.kiosk,ALUMNI_GLOW_TILE);
  addBoardQuad(signs,[-.01,1.03,-.024],[-.43,1.03,-.024],[-.43,2.61,-.024],[-.01,2.61,-.024],RECT.kiosk,ALUMNI_GLOW_TILE);
  signs.at()
}

// 6. Four Illuminated Etched-Glass & Limestone Alumni Story Pylons along Alumni Way.
function buildStoryPylons(solid,signs,w){
  for(const p of ALUMNI_PYLONS){
    const y=w.altitude(p.x,p.z);
    solid.at(p.x,y,p.z,p.yaw);
    solid.box(0,.26,0,1.14,.54,.44,LIMESTONE,37,1.1,true);
    solid.box(0,.555,0,1.20,.065,.50,COPING,37,1.2,true);
    for(const s of [-1,1])solid.box(s*.51,1.44,0,.075,1.72,.20,DARK_STEEL);
    solid.box(0,2.31,0,1.12,.09,.24,DARK_STEEL);
    solid.box(0,.615,0,1.04,.05,.20,DARK_STEEL);
    solid.box(0,1.45,0,.92,1.62,.07,0x2a2d30);
    solid.at();

    signs.at(p.x,y,p.z,p.yaw);
    const rect=RECT[p.id];
    addBoardQuad(signs,[-.46,.65,.046],[.46,.65,.046],[.46,2.24,.046],[-.46,2.24,.046],rect,ALUMNI_GLOW_TILE);
    addBoardQuad(signs,[.46,.65,-.046],[-.46,.65,-.046],[-.46,2.24,-.046],[.46,2.24,-.046],rect,ALUMNI_GLOW_TILE);
    signs.at()
  }
}

// 7. The Iconic Alumni Park Lantern Spire ("The Lantern") + Curved Stone Gathering Bench.
function buildTheLantern(solid,signs,w){
  const {x,z,plinthRadius,spireHeight,benchRadius}=ALUMNI_LANTERN;
  const y=w.altitude(x,z);
  solid.at(x,y,z);
  solid.cyl(0,.14,0,plinthRadius,.30,LIMESTONE,28,plinthRadius,37,true);
  solid.cyl(0,.31,0,plinthRadius+.04,.06,COPING,28,plinthRadius+.02,37,true);
  solid.cyl(0,.37,0,.62,.09,DARK_STEEL,16,.58);

  const ribs=8,rBot=.56,rTop=.15,hBot=.40,hTop=.40+spireHeight;
  for(let i=0;i<ribs;i++){
    const a=TAU*i/ribs,sa=Math.sin(a),ca=Math.cos(a);
    solid.tube([sa*rBot,hBot,ca*rBot],[sa*rTop,hTop,ca*rTop],.034,.020,DARK_STEEL,6)
  }
  for(const f of [.22,.48,.74,1.0]){
    const r=rBot+(rTop-rBot)*f,h=hBot+(hTop-hBot)*f;
    solid.ring(0,h,0,r,.022,DARK_STEEL,24,5,'xz')
  }
  solid.cyl(0,hTop+.08,0,.16,.12,BRONZE,12,.04,0,true);

  const segs=8,a0=PI*.56,a1=PI*1.14;
  for(let i=0;i<segs;i++){
    const t0=a0+(a1-a0)*i/segs,t1=a0+(a1-a0)*(i+1)/segs,tm=(t0+t1)*.5;
    const len=benchRadius*(t1-t0)+.02;
    const bx=Math.cos(tm)*benchRadius,bz=Math.sin(tm)*benchRadius;
    solid.at(x+bx,y,z+bz,tm+PI*.5);
    if(i%3===0||i===segs-1)solid.box(0,.20,0,.22,.42,.44,LIMESTONE,37,.4,true);
    solid.box(0,.44,0,len,.065,.48,CEDAR,12,.6,true);
    solid.box(0,.39,0,len,.04,.34,DARK_STEEL)
  }
  solid.at();

  signs.at(x,y,z);
  const sides=8,irBot=.46,irTop=.11,ihBot=.46,ihTop=hTop-.12;
  const [u0,v0,uw,vh]=uvOf(RECT.lantern);
  for(let i=0;i<sides;i++){
    const ang0=TAU*i/sides,ang1=TAU*(i+1)/sides;
    const p0=[Math.sin(ang0)*irBot,ihBot,Math.cos(ang0)*irBot];
    const p1=[Math.sin(ang1)*irBot,ihBot,Math.cos(ang1)*irBot];
    const p2=[Math.sin(ang1)*irTop,ihTop,Math.cos(ang1)*irTop];
    const p3=[Math.sin(ang0)*irTop,ihTop,Math.cos(ang0)*irTop];
    signs.quad(p0,p1,p2,p3,0xffffff,ALUMNI_GLOW_TILE,uw/sides,vh,u0+(i/sides)*uw,v0)
  }
  signs.at()
}

// 8. One Alumni Place Architectural Monument Plaque & Alumni Way Seating Benches.
function buildOneAlumniPlaceAndBenches(solid,signs,w){
  const {x,z,yaw}=ALUMNI_ONE_PLACE;
  const y=w.altitude(x,z);
  solid.at(x,y,z,yaw);
  solid.box(0,.34,0,1.52,.72,.32,LIMESTONE,37,1.2,true);
  solid.box(0,.73,0,1.58,.075,.38,COPING,37,1.2,true);
  solid.box(0,.42,.165,1.40,.46,.025,0x27221d);
  solid.at();
  signs.at(x,y,z,yaw);
  addBoardQuad(signs,[-.68,.20,.182],[.68,.20,.182],[.68,.64,.182],[-.68,.64,.182],RECT.onePlace,ALUMNI_SIGN_TILE);
  signs.at();

  for(const b of ALUMNI_BENCHES){
    const by=w.altitude(b.x,b.z);
    solid.at(b.x,by,b.z,b.yaw);
    for(const s of [-.66,.66])solid.box(s,.21,0,.22,.44,.48,LIMESTONE,37,.45,true);
    solid.box(0,.40,0,1.82,.045,.36,DARK_STEEL);
    for(const d of [-.17,0,.17])solid.box(0,.46,d,1.90,.055,.135,CEDAR,12,.7,true);
    solid.at()
  }
}

function createSignMaterial(light,atlas){
  return material({...light.u,board:{value:atlas}},objVert,common+`
  uniform sampler2D board;
  varying vec3 vP,vN;
  varying vec2 vUv;
  varying float vTile;
  void main(){
    vec4 texel=texture2D(board,vUv);
    if(texel.a<.4)discard;
    vec3 ink=texel.rgb;
    vec3 n=normalize(vN);
    float id=floor(vTile+.5);
    float dusk=climate.y;
    if(id==${ALUMNI_SIGN_TILE}.){
      nightGlow=ink*vec3(1.,.91,.76)*(.02+.24*dusk);
    }else if(id==${ALUMNI_GLOW_TILE}.){
      nightGlow=ink*vec3(1.,.92,.78)*(.06+.52*dusk);
    }
    vec3 litCol=litAt(ink,n,visibility(vP,n),vP);
    if(id==${ALUMNI_GLOW_TILE}.)litCol=mix(litCol,ink*vec3(1.,.97,.91),.12+.16*dusk);
    gl_FragColor=vec4(fogged(litCol,vP),1.);
  }`)
}

// WebGL 2 shader for the 360-deg silky cascading waterfall veil (mirrors native-surface.js WGSL).
function createWaterfallMaterial(light){
  return material(light.u,objVert,common+`
  varying vec3 vP,vN;
  varying vec2 vUv;
  void main(){
    float frozen=max(smoothstep(.04,.16,climate.z),smoothstep(.45,.75,foliageYear.x));
    if(frozen>.92)discard;
    float clock=fountainTime*(1.-frozen);
    vec2 fallUv=vec2(vUv.x*8.,vUv.y*2.4+clock*1.9);
    vec2 fineUv=vec2(vUv.x*18.,vUv.y*4.8+clock*3.4);
    float s1=tex(31.,fallUv).r;
    float s2=tex(31.,fineUv).g;
    float ribbon=.55+.45*sin(vUv.x*150.79645+s1*3.8);
    float streak=clamp(.38+.42*s1+.30*s2*ribbon,0.,1.);
    vec3 V=normalize(VIEW_EYE-vP);
    vec3 n=normalize(vN);
    if(dot(n,V)<0.)n=-n;
    float edge=pow(1.-sat(dot(n,V)),2.1);
    vec3 skyCol=skybox(reflect(-V,n));
    vec3 daySheet=mix(vec3(.74,.82,.88),skyCol+vec3(.22,.24,.26),.45+.4*edge)*(.76+.34*streak);
    vec3 nightSheet=vec3(1.,.84,.58)*(.52+.58*streak)*(.72+.48*smoothstep(.85,0.,vUv.y));
    vec3 col=mix(daySheet*(.68+.32*(1.-climate.y)),nightSheet*.92,climate.y);
    float topFade=smoothstep(1.,.93,vUv.y);
    float botSplash=.88+.28*smoothstep(.18,0.,vUv.y);
    // Crystal-clear in the middle so the bold dark granite inverted cone shows through,
    // silky & translucent along the grazing silhouette edges (matches SCUP photo!).
    float alpha=clamp((.07+.46*edge+.14*streak*(.25+.75*edge))*botSplash*(.45+.55*topFade)*(1.-frozen),0.,.72);
    gl_FragColor=vec4(fogged(col,vP),alpha);
  }`,{transparent:true,depthWrite:false})
}

export class AlumniPark{
  constructor(scene,w,light){
    this.scene=scene;
    this.w=w;
    this.light=light;
    this.root=new T.Group();
    this.root.name='Alumni Park';

    const solid=new Batch(),signs=new Batch(),veil=new Batch();
    buildWelcomeFountain(solid,signs,veil);
    buildWelcomeSteps(solid,signs);
    buildPlantersAndSignWall(solid,signs,w);
    buildAlumniPoles(solid,signs,w);
    buildWayfindingKiosk(solid,signs,w);
    buildStoryPylons(solid,signs,w);
    buildTheLantern(solid,signs,w);
    buildOneAlumniPlaceAndBenches(solid,signs,w);

    this.atlas=createAlumniAtlas();
    this.solidMesh=solid.mesh(light.solid);
    this.solidMesh.name='Alumni Park masonry & fountain';
    this.signMaterial=createSignMaterial(light,this.atlas);
    this.signMesh=signs.mesh(this.signMaterial,false);
    this.signMesh.name='Alumni Park signage & exhibits';
    this.waterfallMaterial=createWaterfallMaterial(light);
    this.waterfallMesh=veil.mesh(this.waterfallMaterial,false);
    this.waterfallMesh.name='Alumni Park waterfall veil';
    this.waterfallMesh.renderOrder=4;

    this.root.add(this.solidMesh,this.signMesh,this.waterfallMesh);
    scene.add(this.root);
    this.update(ALUMNI_CENTER.x,ALUMNI_CENTER.z)
  }
  update(x,z){
    const d=dist(x,z,ALUMNI_CENTER.x,ALUMNI_CENTER.z);
    this.root.visible=d<ALUMNI_CENTER.cullRadius;
    return this.root.visible
  }
}
