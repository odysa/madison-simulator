// Stone and iron motifs share two rows with the inscription atlas.
// Preserve transparency along the openwork edges.
export function reliefMasks(g){
  function cell(i){
    if(i)g.restore();
    g.save();
    g.translate((2+i)%8*128,i<6?384:512);
    g.beginPath();
    g.rect(0,0,128,128);
    g.clip()
  }
  function tone(v){
    return `rgb(${v} ${v} ${v})`
  }
  function line(path,shade,width){
    g.strokeStyle=tone(shade);
    g.lineWidth=width;
    g.stroke(new Path2D(path))
  }
  function disc(x,y,r,shade){
    g.fillStyle=tone(shade);
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()
  }
  function swirl(x,y,r,s){
    g.save();g.translate(x,y);g.scale(s,1);
    const stem=`M0 0 C-${r*1.2} -${r*.91} ${r*.42} -${r*1.42} ${r*.58} -${r*.68} Q${r*.67} -${r*.23} ${r*.156} -${r*.511}`;
    line(stem,72,9);line(stem,235,5);
    g.restore()
  }
  // W crest. Thin scalloped swags join oval medallions along the parapet.
  cell(0);
  g.lineCap='round';
  for(const i of [-1,1]){
    g.save();g.translate(64,0);g.scale(i,1);
    for(let j=0;j<3;j++){
      const h=49+j*13;
      const path=`M18 ${h} Q40 ${h+42} 69 ${h+32}`;
      line(path,71,18);line(path,166,13);line(path,235,3)
    }
    for(let j=0;j<8;j++)disc(23+j*5.8,67+17*Math.sin(j*.19),2,231);
    g.restore()
  }
  g.save();g.translate(64,56);g.scale(.71,1);
  for(const [r,c] of [[40,84],[38,223],[31,92],[26,164]])disc(0,0,r,c);
  g.restore();
  line('M45 43 L56 74 L64 52 L71 74 L82 43',79,7);
  line('M45 42 L56 72 L64 50 L71 72 L82 42',234,4);
  line('M42 97 L85 97 M37 107 L91 107 M-3 118 L131 118',185,10);
  line('M42 94 L85 94 M37 104 L91 104 M-3 114 L131 114',245,3);

  // Dentil shelf and egg-and-dart band.
  cell(1);
  g.fillStyle=tone(85);g.fillRect(0,0,128,128);
  for(const [h,c,w] of [[8,211,10],[69,157,8],[75,241,5],[121,228,9]]){
    line(`M0 ${h} H128`,c,w)
  }
  for(let i=0;i<2;i++){
    const x=i*64;
    g.fillStyle=tone(179);g.fillRect(x+13,18,39,45);
    g.fillStyle=tone(232);g.fillRect(x+11,17,36,36);
    g.fillStyle=tone(135);g.fillRect(x+47,18,5,43);
    for(const u of [16,48]){
      disc(x+u,96,13,173);disc(x+u,93,9,224);
      line(`M${x+u-13} 93 l3 14 10 5 10 -5 3 -14`,229,2)
    }
  }

  // A winged staff fills the blind tympanum over the pavilion windows.
  cell(2);
  line('M3 119 A62 105 0 0 1 125 119',104,5);
  for(const s of [-1,1]){
    g.save();g.translate(64,0);g.scale(s,1);
    for(let i=0;i<6;i++){
      const x=9+i*5;
      const wing=`M${x} 106 Q${x-8} ${65+i*11} ${x+4} ${57+i*8} L${x+12} ${45+i*10} Q${x+8} 81 ${x+14} 101 Z`;
      line(wing,80,9);line(wing,186,6);line(wing,222,2)
    }
    g.restore()
  }
  line('M64 117 V41',83,14);line('M64 116 V41',208,9);
  disc(64,39,12,89);disc(63,37,9,222);
  line('M3 117 H125 M42 65 H86',196,6);
  swirl(34,112,16,1);swirl(94,112,16,-1);

  // Turned baluster, used where the viewer cannot inspect the backs.
  cell(3);
  const grad=g.createLinearGradient(26,0,102,0);
  for(const [at,l] of [[0,106],[.23,159],[.56,243],[.85,195],[1,141]])grad.addColorStop(at,tone(l));
  g.fillStyle=grad;
  g.fill(new Path2D('M29 4H99V15H86 C112 43 96 45 79 69 S110 91 91 106 V115 H103V125H25V115H37V106 C18 91 66 92 49 69 S16 43 42 15 H29 Z'));
  for(const i of [14,66,73,108,113]){
    const a=i<60||i>100?27:19;
    line(`M${64-a} ${i}h${a*2}`,106,4);line(`M${64-a} ${i-2}h${a*2}`,222,2)
  }

  // Painted scrollwork in the shaded soffits of the five-arch gallery.
  cell(4);
  for(const s of [-1,1])for(const v of [-1,1]){
    g.save();g.translate(64,64);g.scale(s,v);
    line('M0 0 C3 21 31 28 35 63 M0 0 Q40 50 59 20 M6 18 Q13 47 37 46',176,3);
    swirl(29,34,18,-1);swirl(13,51,15,1);
    for(let j=0;j<4;j++)disc(30+j*6,16+j*2.1,1.8,221);
    g.restore()
  }
  disc(64,64,10,187);disc(64,64,6,222);

  // Forged iron panel with mirrored scrolls beneath the handrail.
  cell(5);
  for(const x of [6,64,122])line(`M${x} 0 V128`,185,4);
  for(const s of [-1,1]){
    g.save();g.translate(64,0);g.scale(s,1);
    line('M0 69 C46 53 2 8 30 8 C48 8 51 33 33 26 M1 63 C48 67 3 113 33 114 Q50 110 40 96',202,4);
    disc(32,33,4,145);disc(39,96,4,145);g.restore()
  }
  // Ionic scrolls, viewed from the outward side of the colonnade.
  cell(6);
  g.lineCap='round';
  const band='M27 17 C49 19 75 19 101 17';
  line(band,74,14);line(band,222,6);
  for(const s of [-1,1]){
    g.save();g.translate(64,0);g.scale(s,1);
    for(const [r,c] of [[22,97],[20,220],[18,158]])disc(38,42,r,c);
    const spiral='M0 21 H38 C68 21 67 65 40 65 C12 65 10 28 35 28 C55 28 58 54 39 54 C24 54 25 34 38 34 C48 34 49 48 39 48 Q32 48 36 41';
    line(spiral,78,4.4);line(spiral,224,2.6);
    disc(38,41,3,240);
    for(let j=1;j<6;j++)disc(j*3,29,1.5,225);
    g.restore()
  }
  // Acanthus scrolls frame an elongated stone cartouche. Hand-drawn
  // ridges and their shadows keep the carving visible at grazing angles.
  cell(7);
  for(const s of [-1,1]){
    g.save();g.translate(64,0);g.scale(s,1);
    for(const path of ['M10 35 Q47 44 56 24 Q40 23 35 17 Q27 14 18 29',
      'M3 117 Q44 112 40 87 Q32 78 45 44 Q30 78 25 87 Q14 106 3 117',
      'M0 13 Q8 9 10 24 Q22 4 29 7 L20 23 Q32 16 54 33',
      'M21 50 Q39 30 54 42 Q60 53 48 56 Q43 59 47 48']){
      line(path,84,8);line(path,181,6);line(path,235,1.8)
    }
    swirl(36,104,14,s);swirl(42,69,14,1);
    g.restore()
  }
  g.save();g.translate(64,62);g.scale(.73,1);
  for(const [r,c] of [[39,95],[36,225],[33,116],[30,181],[26,142],[23,172]])disc(0,0,r,c);
  g.restore();
  for(let j=0;j<7;j++)disc(49+5*j,103-Math.abs(j-3),2.4,227);
  // Greek fret beneath the reading room balcony.
  cell(8);
  g.fillStyle=tone(139);g.fillRect(0,0,128,128);
  const key='M-5 19 H109 V100 H48 V69 H82 V50 H18 V119 H134';
  line(key,85,22);line(key,189,14);line(key,229,4);
  // Rosette in the coffered vault over the entrance.
  cell(9);
  g.fillStyle=tone(84);g.fillRect(0,0,128,128);
  for(let i=0;i<16;i++){
    g.save();g.translate(64,64);g.rotate(i*Math.PI/8);
    line('M0 0 Q-15 29 0 49 Q15 29 0 0',202,4);
    line('M0 8 V43',162,3);
    g.restore()
  }
  for(const [r,c] of [[17,106],[15,195],[12,112],[10,217]])disc(64,64,r,c);
  line('M6 6 H122 V122 H6 Z',181,5);
  // Each leaf of the Armory doors has a pair of wrought-iron straps.
  // Scrolls diminish in diameter from the hinge to the latch.
  cell(10);
  g.lineCap='round';
  line('M1 64 H119 M9 53 V75',113,9);
  line('M6 62 H119',216,1.7);
  for(const s of [-1,1]){
    g.save();g.translate(0,64);g.scale(1,s);
    for(const [path,stem] of [
      ['M1 0 C15 0 -2 52 24 54 C47 56 52 13 27 12 C10 11 9 42 25 43 C36 43 38 24 29 24 Q23 24 23 33','M18 0 Q35 0 39 22'],
      ['M33 0 C57 0 39 38 61 38 C80 38 83 6 64 7 C52 7 52 28 61 27 Q69 27 67 17','M65 0 Q76 0 77 16'],
      ['M72 0 Q82 0 86 16 Q91 35 103 25','M106 0 Q113 0 116 9']]){
      line(stem,128,4.9);
      line(path,108,5.1);line(path,211,1.46)
    }
    g.restore()
  }
  disc(120,64,4.3,165);
  for(const u of [11,29,49,67,101])disc(u,64,2.7,223);
  // One course of the projecting triangles below each tower parapet.
  cell(11);
  g.fillStyle=tone(65);g.fillRect(0,0,128,128);
  for(let j=0;j<9;j++){
    const y=124-j*14;
    g.fillStyle=tone(137+j*3);
    g.fillRect(0,y-11,125-j*3.5,10);
    g.fillStyle=tone(205);
    g.fillRect(0,y-10,125-j*3.5,1.8)
  }
  // Date carved into the stone tablet at the entrance.
  cell(12);
  g.save();
  g.translate(64,70);g.scale(.94,1.761);
  g.fillStyle=tone(102);g.textAlign='center';
  g.font='bold 51px Georgia, "Liberation Serif", serif';
  g.fillText('1893',0,14);g.restore();
  g.restore()
}
