// Numbers of the chrome cruiser. Its shapes, paint and dash are in
// motorcycle-cruiser-model.js. Measured on photos of the 2027 machine, see
// motorcycle-frame.js for the axes and for what follows from the numbers.
import {motorcycle} from './motorcycle-frame.js';
import {RAD} from './geo.js';

export const cruiser=motorcycle({
  id:'cruiser',name:'Harley-Davidson Fat Boy',note:'Dark red and chrome · 2 cylinders',
  performance:{hp:103,sixty:3.9,top:118},
  color:'#3f1b1a',
  load:()=>import('./motorcycle-cruiser-model.js'),
  // Its maker says 2.365 m and 1.12 m. On the maker's own photos it is 2.29 m
  // from tire to tire, and the mirrors reach 1.165 m. The levers are nearly as
  // wide as the mirrors. The seat is lower with a rider on it.
  size:{length:2.288,width:.972,body:.958,height:1.165,wheelbase:1.652,seat:.658,rake:30*RAD,lock:36*RAD,circle:3.1},
  nose:1.145,tail:1.145,
  wheels:{front:{y:.318,z:.826,r:.318,w:.08},rear:{y:.318,z:-.826,r:.318,w:.115}},
  trail:.104,
  grips:[[.315,1.029,.200],[.425,.986,.118]],
  // The ball of the foot rests on the floorboard along this line.
  pegs:[[.265,.273,.262],[.360,.273,.262]],pegRadius:.012,
  // It passes under the resting finger and then swings out to its ball end.
  lever:[[.264,1.0425,.282],[.3048,1.0326,.2625],[.3606,1.0142,.2377],[.4201,.9955,.2080],[.470,.9880,.2010]],
  mirrorsOnBars:true,
  eye:{y:1.50,z:-.205},
  pose:{hips:[0,.775,-.41],lean:.20,tuck:.28,
    foot:[.300,.3535,.150],toe:[-.18,.16],knee:.27,
    rest:[.335,.083,-.02],kneeRest:.30,
    hand:[.350,1.066,.096],arm:.42},
  elbow:[.324,.854,-.160],shoulder:[.167,.701,-.688],
  // The gauge stands on the tank, lower than on other machines. So the camera
  // looks further down, over the bars and the lamp. Downhill it hardly sinks, or
  // the buttons at the foot of a wide screen would cover the speed.
  view:{y:1.48,z:-.395,down:[11,11],downhill:.05,back:.646,pivot:.28,end:[.75,-.13],shade:[.50,.80]},
  // Lower x, y, z, upper x, y, z, half the width and half the length. Rider included.
  shadow:[[0,.16,-.09,0,.7,.15,.26,.44],[0,.7,.04,0,.93,.19,.18,.23],[0,.48,-.69,0,.78,-.63,.15,.38],
    [0,.6,.88,0,.65,.8,.09,.19],[0,.61,.68,0,1,.46,.19,.07],[0,.58,-.22,0,1.35,-.38,.27,.13],
    [0,1.17,-.37,0,1.64,-.28,.06,.14],[.34,.01,.07,.16,.81,-.05,.07,.11]],
  dash:[512,512],
  helmet:{color:0x141416,stripe:0xb9bcc0},
  // Overall ratios of the real gearbox [o], shifting where its maker advises: 15, 25, 35, 45 and 55
  // mph [o]. Dyno chart of a stock 2025 one, Cycle World [m], below 2,000 a smooth line [e].
  engine:{idle:850,redline:5600,limiter:[5683,5683],ratios:[9.311,6.454,4.793,3.882,3.307,2.79],shift:[24,40,56,70,86],
    best:5300,gap:.3,quick:false,clutch:[3000,1.6,.4],fuel:[2300,1800],inertia:[.11,4],
    torque:[[850,95],[1000,105],[1250,118],[1500,128],[1750,136],[2003,142.6],[2184,145.4],[2288,146],[2495,148.2],
      [2755,149.6],[2936,150.6],[3040,149.3],[3143,151],[3247,149],[3428,150.6],[3636,147.8],[3739,148.5],
      [3921,145.9],[4024,143.7],[4232,141.5],[4439,138.5],[4620,135.4],[4828,132.5],[4983,128.1],[5113,121.2],
      [5190,118.2],[5294,111.8],[5449,107.9],[5553,104.8],[5605,89.3],[5657,74.2],[5683,70.1],[5800,0]],
    shut:[[1500,24],[3000,31],[5000,43]]},
  // Two cylinders on one crank pin fire 315 and 405 degrees apart: a slow, uneven
  // beat, deep through two long mufflers.
  sound:{fire:[[0,1],[.4375,.945]],width:30,floor:14,peaks:[[75,.9,6],[180,1.1,4],[38,.9,3]],
    open:[200,.06,900],drive:[.5,.4],clip:1.9,hiss:[350,.10],level:[-30.5,5.7],horn:[370,440]},
  // What the numbers mean stands in motorcycle-sport.js.
  voice:{
    pipes:[[.928,0],[.665,1]],back:.382,box:[[124,1.26,3],[74.2,1,3.51]],
    rise:[14.8,.804],snap:.187,crack:[.0766,.77],push:.337,loose:.0874,rush:[.295,.151],
    dull:[860,2190],tone:[-1.8,-4.81,1.91,-5.35,-10.9,-13.1,-8.85],
    intake:{length:.25,air:[[120,1.2,3]],rush:.2,level:-9.6},
    metal:{ring:[[700,1],[1300,.9],[2400,.8],[4100,.7],[6200,.4]],tick:1,whine:[[68,.018]],rustle:.193,level:-5.57},
    loud:{idle:-42.2,climb:3.7,full:-25.6,fall:3.4},
    starter:{rpm:225,whine:400,sing:.3,grind:.4,breath:.8,give:.2,level:3},
    clunk:{heavy:1.6,bright:.8,level:2.4},final:{mesh:33,rattle:.02,level:.004},
    limit:{hz:8,deep:.6,soft:.02},
    crackle:.15,screen:1
  },
  // The floorboards scrape at 25.6 degrees [o]. cap: its electronics hold 190 km/h [o], here in m/s.
  // Nobody has timed this one. Clutch, air and brakes follow from tests of its sisters, Cycle World [e].
  ride:{mass:315,front:.435,height:.57,radius:.317,wheels:14,air:[.58,.62],roll:[.015,1e-6],
    grip:1.1,lift:1,brake:[.8,.2],lean:25.6,tip:[20,25],cap:52.8}
});
