// The banner designs, redrawn here as simple shapes from photographs of the
// real cloth. No photograph or official artwork file is used.
export const WIDE=100,TALL=225;
const red='#c5050c',white='#f6f5f2',black='#201c1d';

const fill=(g,color,path)=>{g.fillStyle=color;g.fill(new Path2D(path))};
const line=(g,color,width,path)=>{g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(path))};
const cover=(g,color)=>{g.fillStyle=color;g.fillRect(0,0,WIDE,TALL)};
const polygon=(g,color,...p)=>{
  g.fillStyle=color;g.beginPath();
  for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.closePath();g.fill()
};
// Draw in the coordinates of a photographed panel.
function measured(g,[x,y,w,h],draw){
  g.save();g.scale(WIDE/w,TALL/h);g.translate(-x,-y);draw();g.restore()
}

// One W across all three panels, with scraps of campus pictures along it.
const LETTER=[
  {frame:[45,60,355,795],
    stroke:'M140 60H396C392 95 380 112 366 122C372 180 392 230 392 280L402 856H390L215 240C205 160 190 140 150 128C142 110 140 90 140 60Z',
    lines:['M108 60V145C150 160 165 190 178 215L365 856'],
    scraps:[['#e58f97',180,205,206,205,215,240,190,236],['#b9b6b6',200,300,232,297,241,335,212,345],
      [black,218,347,243,340,270,435,236,412],['#dcdada',290,572,311,568,328,630,299,632],
      ['#e58f97',341,768,368,757,381,808,354,806]]},
  {frame:[560,55,377,797],
    stroke:'M608 55H907C905 90 890 120 850 130C850 200 915 330 915 400L940 856H882L725 350L705 400L565 856H560V690L690 285C685 190 665 130 615 120C608 100 608 80 608 55Z',
    lines:['M578 55C580 110 590 140 620 150C645 170 655 210 660 235L583 500','M708 400L857 856'],
    scraps:[[black,645,180,678,200,688,232,660,235],['#b9b6b6',661,236,688,232,681,287,650,283],
      ['#dcdada',634,332,658,342,645,374,622,368],[black,606,440,632,445,595,548,581,512],
      ['#e58f97',749,521,777,513,791,559,764,562],['#e58f97',819,733,845,716,871,808,848,800]]},
  {frame:[1080,50,385,805],
    stroke:'M1135 50H1332V100C1300 105 1285 110 1278 130L1175 480L1105 780L1100 500L1200 180C1205 130 1190 115 1140 105C1136 90 1135 75 1135 50Z',
    lines:['M1108 50C1110 110 1130 125 1160 130C1180 150 1172 190 1165 220L1120 340L1105 470'],
    scraps:[[black,1110,50,1134,50,1137,103,1116,96],[black,1155,262,1172,260,1163,292,1147,290],
      ['#e58f97',1130,360,1148,352,1118,455,1108,440]]}
];
function letter(g,i){
  cover(g,red);
  const {frame,stroke,lines,scraps}=LETTER[i];
  measured(g,frame,()=>{
    fill(g,white,stroke);
    for(const [color,...corners] of scraps)polygon(g,color,...corners);
    for(const path of lines)line(g,white,4,path)
  })
}

// A close view of a badger's face, wide enough to need all three panels.
const BADGER=[
  {frame:[45,38,365,812],draw(g){
    fill(g,red,'M45 38H410V60Q260 100 130 50L45 44Z');
    fill(g,black,'M45 42Q130 45 200 70Q300 92 410 52V92Q300 140 200 118Q120 90 45 85Z');
    fill(g,black,'M45 115Q120 125 200 148Q300 160 375 130L388 138L410 122V228Q330 215 240 214Q130 200 45 115Z');
    fill(g,black,'M55 175Q105 225 165 245Q125 260 100 292Q60 240 55 175Z');
    fill(g,black,'M272 268Q205 285 97 388L118 410Q90 440 72 478Q120 540 188 575L175 605Q260 640 410 673V624Q310 570 262 480Q215 370 272 268Z');
    fill(g,red,'M45 640Q150 700 262 730L410 775V850H45Z');
    fill(g,black,'M45 548Q80 580 110 598L98 628Q200 680 325 705L322 735Q360 742 410 742V786Q330 778 265 768L262 740Q150 710 45 655Z')
  }},
  {frame:[555,45,380,805],draw(g){
    fill(g,black,'M555 100Q600 80 640 78Q740 180 785 400Q740 415 700 385Q650 300 555 250Z');
    fill(g,black,'M808 72L890 82L893 68H935V330H922Q925 180 808 72Z');
    fill(g,black,'M555 300Q620 330 690 395Q760 460 820 410Q810 480 760 490Q700 490 650 430Q610 380 555 350Z');
    eye(g,618,470,45);
    fill(g,black,'M935 485Q850 480 782 525L790 543L705 562L710 578L632 585Q660 630 740 632Q820 640 860 672Q890 685 935 685Z');
    fill(g,white,'M935 575Q870 570 868 620Q872 645 885 640Q895 615 935 628Z');
    fill(g,black,'M555 650Q600 675 638 690L555 682Z');
    fill(g,black,'M935 712Q880 712 810 728Q785 750 800 775Q860 785 935 750Z');
    fill(g,red,'M555 780L690 790Q700 830 740 850H555Z');
    fill(g,white,'M608 780H634L640 850H616ZM662 780H684L704 850H684Z');
    fill(g,black,'M555 750Q640 762 690 764Q700 740 722 735Q705 790 740 810Q780 825 825 805Q830 835 860 850H735Q700 830 686 798L555 785Z')
  }},
  {frame:[1078,40,369,817],draw(g){
    fill(g,black,'M1078 85Q1180 80 1260 40H1370Q1330 100 1285 125Q1160 160 1085 305H1078Z');
    fill(g,black,'M1298 148Q1350 120 1375 68Q1375 130 1350 165Z');
    fill(g,black,'M1415 40H1447V205Q1410 180 1375 170Q1410 120 1415 40Z');
    fill(g,black,'M1278 205Q1340 215 1412 238L1400 268L1447 285V500Q1350 590 1220 620Q1330 560 1372 450Q1410 310 1278 205Z');
    fill(g,black,'M1078 335Q1130 265 1200 270Q1245 285 1238 345Q1200 300 1150 330Q1110 360 1078 415Z');
    eye(g,1152,435,49);
    fill(g,black,'M1078 530L1115 535L1110 548L1185 555Q1150 590 1078 607Z');
    fill(g,red,'M1180 745Q1300 695 1447 640V857H1140Q1180 800 1180 745Z');
    fill(g,white,'M1210 735L1236 722Q1240 790 1264 857H1234Q1212 800 1210 735ZM1170 857Q1182 838 1186 805L1196 857Z');
    line(g,black,34,'M1285 700Q1318 740 1297 780Q1308 820 1318 857');
    fill(g,black,'M1447 560L1408 592L1418 615Q1330 670 1240 690Q1190 700 1165 715Q1160 660 1115 635Q1135 680 1128 720Q1160 790 1140 815Q1110 830 1078 820V857H1150Q1180 800 1180 750Q1300 700 1447 645Z')
  }}
];
function eye(g,x,y,r){
  g.fillStyle=black;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  polygon(g,white,x-12,y-r-4,x+2,y-6,x+18,y-r+2)
}
function badger(g,i){
  cover(g,white);
  measured(g,BADGER[i].frame,()=>BADGER[i].draw(g))
}

function forward(g,i){
  cover(g,red);
  if(i!==1){
    for(const y of [66,100,134]){
      fill(g,white,`M0 ${y+8}C28 ${y+18} 42 ${y-4} 70 ${y-3}Q88 ${y-2} 100 ${y}V${y+17}Q88 ${y+15} 70 ${y+14}C42 ${y+13} 28 ${y+35} 0 ${y+25}Z`)
    }
    return
  }
  g.save();g.translate(15.5,60);
  fill(g,white,'M0 0H25V9H20L26 33L32 4H41L47 33L51 9H46V0H69V9H63L53 54H41L36.5 32L31 54H18L6 9H0Z');
  g.restore();
  g.fillStyle=white;g.textAlign='center';
  g.font='bold 13px "Rockwell","Roboto Slab",Georgia,serif';g.fillText('ALL WAYS',50,134,70);
  g.font='900 17px "Verlag","Montserrat","Arial Black",sans-serif';g.fillText('FORWARD',50,150,86);
  g.fillRect(42,159,16,1.6)
}

const DESIGNS={letter,badger,forward};
export const designs=Object.keys(DESIGNS);
export function paintBanners(canvas,design,scale){
  canvas.width=WIDE*3*scale;canvas.height=TALL*scale;
  const g=canvas.getContext('2d');
  for(let i=0;i<3;i++){
    g.save();
    g.scale(scale,scale);g.translate(i*WIDE,0);
    g.beginPath();g.rect(0,0,WIDE,TALL);g.clip();
    DESIGNS[design](g,i);
    g.restore()
  }
}
