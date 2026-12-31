// Numbers of the white sport motorcycle with the split face, a machine of 999 cc,
// from its data sheet and measured in photos. Its shapes, paint and dash are in
// motorcycle-racer-model.js. See motorcycle-frame.js for the axes and for what
// follows from the numbers.
import {motorcycle} from './motorcycle-frame.js';
import {RAD} from './geo.js';

export const racer=motorcycle({
  id:'racer',name:'BMW S 1000 RR',note:'White, blue and red · 4 cylinders',
  performance:{hp:205,sixty:3.2,top:188},
  color:'#2459a8',
  load:()=>import('./motorcycle-racer-model.js'),
  // Width over the mirrors, and without them over the ends of the bars.
  size:{length:2.073,width:.848,body:.727,height:1.205,wheelbase:1.456,seat:.832,rake:23.6*RAD,lock:27*RAD,circle:3.45},
  nose:1.03,tail:1.055,
  // Axle height, place, tire radius and half the tire's width.
  wheels:{front:{y:.3,z:.728,r:.3,w:.06},rear:{y:.326,z:-.728,r:.326,w:.1}},
  trail:.0998,
  // Left side, inner and outer end. The right side is the mirror image.
  grips:[[.205,.913,.416],[.322,.873,.352]],
  pegs:[[.185,.412,-.292],[.27,.415,-.299]],pegRadius:.012,
  // The second point lies where the index finger rests.
  lever:[[.170,.940,.470],[.2431,.8982,.4584],[.290,.879,.449],[.352,.850,.438]],
  mirrorsOnBars:false,
  eye:{y:1.434,z:.185},
  // The figure seen from outside, folded forward with the feet under the hips.
  pose:{hips:[0,.888,-.36],lean:.82,tuck:1.18,
    foot:[.228,.521,-.335],toe:[.19,.12],knee:.345,
    rest:[.33,.083,-.13],kneeRest:.26,
    hand:[.265,.945,.308],arm:.30},
  elbow:[.265,.987,.046],shoulder:[.308,1.0,-.454],
  view:{y:1.40,z:-.023,down:[11.7,16.3],back:.482,pivot:.28,end:[.90,-.18],shade:[.78,1]},
  // Lower x,y,z, upper x,y,z, half width, half length. Rider included.
  shadow:[[0,.18,.04,0,.96,.06,.17,.40],[0,.45,.55,0,1.04,.47,.20,.24],[0,.72,-.50,0,.99,-.78,.12,.19],
    [0,.47,-.20,0,1.36,-.36,.27,.13],[0,1.28,-.32,0,1.69,-.30,.11,.15],[.35,.01,-.1,.1,1.2,-.15,.06,.10]],
  dash:[512,277],
  helmet:{color:0xe9e7e1,stripe:0x2f6fc2},
  // Crank turns for one turn of the wheel [o]: 1.652, the six gears, 46 to 17 teeth. Dyno chart of a
  // stock US bike of 2025, by a tuner [m]. gearCut: as delivered in the US, for the noise rule, the
  // engine gives only this share of it in second and third gear. Second is from the same tuner [m],
  // third is taken to be alike [e].
  engine:{idle:1270,redline:14600,limiter:[14600,14600],ratios:[11.834,9.348,7.722,6.706,6.08,5.637],shift:[24,38,52,66,80],
    best:13900,gap:.06,quick:true,clutch:[9000,.35,.3],fuel:[3000,2000],inertia:[.0065,5],flap:[6000,9000],
    torque:[[1270,49.5],[2000,61.4],[2500,67.4],[3000,73],[3500,75.8],[4000,77.9],[4500,85.7],[5000,94.5],
      [5500,100.4],[6000,102.3],[6500,101.7],[7000,98.5],[7500,101.3],[8000,102.7],[8500,105.1],[9000,109.2],
      [9500,111.1],[10000,110.4],[10500,110.6],[11000,110.1],[11500,107],[12000,107.1],[12500,105.5],
      [12750,103.7],[13000,100.9],[13500,95.5],[13900,92.7],[14100,82.5],[14300,59.7],[14450,36.2],[14600,0]],
    shut:[[2000,10],[6000,16],[10000,24],[14000,34]],
    gearCut:{gears:[2,3],share:[[2500,.93],[3000,.9],[3500,.87],[4000,.81],[4500,.8],[5000,.75],[5500,.67],[6000,.6],[6500,.53],
      [7000,.47],[7125,.46],[7500,.48],[8000,.55],[8500,.66],[9000,.75],[9500,.77],[10000,.8],[10500,.83],
      [11000,.86],[11500,.9],[12000,.93],[12500,.96],[13900,.96],[14600,1]]}},
  // Four even pulses in two turns of the crank, almost of one strength.
  sound:{fire:[[0,1],[.25,.879],[.5,.951],[.75,.734]],width:16,floor:36,peaks:[[900,.8,6],[180,1.1,4]],
    open:[400,.14,2600],drive:[.40,.5],clip:1.5,hiss:[900,.12],level:[-27.9,15],horn:[405,510]},
  // What the numbers mean stands in motorcycle-sport.js.
  voice:{
    pipes:[[.53,0,2],[.403,1,3]],back:.3,box:[[77.2,1.17,4.02],[432,2.19,4.09],[443,1.71,3.12],[833,1.51,-5.68]],
    rise:[14.9,.668],snap:.0818,crack:[.093,.285],push:.402,loose:.108,rush:[.246,.215],
    dull:[4850,3140],tone:[7.5,-2.96,-2.09,-.938,-8.46,-10,-19.2],
    intake:{length:.28,air:[[66,1.2,4]],rush:.25,level:-12},
    metal:{ring:[[1250,1],[2100,.9],[3300,.8],[5200,.4]],tick:1,whine:[[92,.07]],rustle:.028,level:-17},
    loud:{idle:-38.9,climb:2.1,full:-22.3,fall:3.6},
    starter:{rpm:280,whine:1150,sing:.25,grind:.3,breath:.6,give:.12,level:2},
    clunk:{heavy:.95,bright:1.1,level:1.1},final:{mesh:23,rattle:.5,level:.055},
    limit:{hz:10,deep:.85,soft:.005},flap:{shut:1500,open:6000,loss:2.5},
    crackle:2.5,screen:.9
  },
  // 0 to 60 mph and brakes from Cycle World's test of the 2020 US bike [m].
  ride:{mass:198,front:.504,height:.68,radius:.318,wheels:10.4,air:[.37,.45],roll:[.014,3e-6],
    down:.0326,grip:1.1,side:1.43,lift:.82,brake:[.875,.15],lean:55,tip:[45,90]}
});
