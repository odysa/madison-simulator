// Numbers of the red touring motorcycle. Its shapes, paint and dash are in
// motorcycle-tourer-model.js. The fields are explained in motorcycle-sport.js,
// the axes and what follows from the numbers in motorcycle-frame.js.
import {motorcycle} from './motorcycle-frame.js';
import {RAD} from './geo.js';

export const tourer=motorcycle({
  id:'tourer',name:'Honda Gold Wing Tour',note:'Candy red · 6 cylinders',
  performance:{hp:125,sixty:4.2,top:112},
  color:'#8a1226',load:()=>import('./motorcycle-tourer-model.js'),
  size:{length:2.615,width:1.074,body:.905,height:1.44,wheelbase:1.695,seat:.745,rake:30.5*RAD,lock:30*RAD,circle:3.4},
  nose:1.17,tail:1.45,
  // Axle height, place, tire radius, half the tire's width.
  wheels:{front:{y:.319,z:.8475,r:.319,w:.065},rear:{y:.314,z:-.8475,r:.314,w:.1}},
  trail:.109,
  grips:[[.307,1.066,.140],[.420,1.042,.075]],
  // The real pegs slope a little more. A sole lies flat on these.
  pegs:[[.226,.248,-.05],[.350,.254,-.05]],pegRadius:.012,
  lever:[[.2505,1.0705,.2041],[.2846,1.065,.2036],[.3445,1.0541,.1848],[.4093,1.0438,.1558],[.443,1.036,.151]],
  mirrorsOnBars:false,
  eye:{y:1.54,z:-.278},
  pose:{hips:[0,.804,-.402],lean:.085,tuck:.17,foot:[.301,.346,-.124],toe:[0,.18],knee:.33,
    rest:[.36,.083,-.20],kneeRest:.2,hand:[.3585,1.107,.0325],arm:.30},
  elbow:[.2809,1.0038,-.2427],shoulder:[.309,1.0,-.826],
  view:{y:1.506,z:-.511,down:[-2.97,5.36],back:.644,pivot:.279,end:[.954,-.07],shade:[.80,1.02]},
  // Engine, fairing, screen, cases, trunk, seat and legs, back, helmet, waiting leg.
  shadow:[[0,.19,.07,0,.43,.32,.37,.33],[0,.54,.47,0,1.14,.38,.31,.31],[0,1.10,.67,0,1.31,.29,.24,.06],
    [0,.28,-.92,0,.77,-.89,.40,.31],[0,.81,-1.17,0,1.11,-1.05,.31,.24],[0,.20,-.55,0,.79,-.27,.31,.29],
    [0,.60,-.24,0,1.38,-.37,.29,.10],[0,1.20,-.37,0,1.65,-.31,.11,.13],[.36,.03,-.20,.12,.84,.20,.05,.07]],
  dash:[512,512],
  helmet:{color:0xd9dadc,stripe:0x9c1024},
  // A heavy crank that turns slowly: 1,600 to 1,900 a minute in town.
  // Dyno chart of a manual one, Cycle World 2018 [m], below 2,700 from the maker's own curve [o].
  engine:{idle:730,redline:6000,limiter:[6230,6230],ratios:[10.044,6.469,4.73,3.748,3.045,2.383],shift:[18,34,48,64,84],
    best:5900,gap:.35,quick:false,clutch:[3000,1.6,.4],fuel:[1500,1150],inertia:[.05,4],
    torque:[[730,111],[1000,119.4],[1500,130.6],[2000,134.1],[2300,137.7],[2700,142],[2900,140.5],[3100,138],
      [3350,139.2],[3530,137.3],[3800,141.8],[4000,142],[4200,141.5],[4500,140.7],[4700,138.3],[4870,135.2],
      [5000,132.3],[5200,130.7],[5350,128],[5550,125.5],[5700,121.3],[5850,118.4],[6000,111.7],[6100,105.3],
      [6160,96.5],[6200,83.7],[6230,59.7],[6240,0]],
    shut:[[1000,22],[2000,25],[3000,29],[4000,34],[5000,40],[6000,47]]},
  // Six even beats in two turns. Cylinders 2 and 3, fourth and fifth in turn, have
  // narrower pipes: a soft throb in the hum. Two and three times the beat stay
  // strong, because small loudspeakers cannot play its 36 Hz at idle.
  sound:{fire:[[0,1],[1/6,.961],[2/6,1],[3/6,.608],[4/6,.671],[5/6,.963]],width:13,floor:30,peaks:[[350,.9,3],[180,.9,2],[73,1,3]],
    open:[250,.06,500],drive:[.40,.34],clip:1.2,hiss:[500,.10],level:[-34.6,16.6],horn:[340,425]},
  // What the numbers mean stands in motorcycle-sport.js.
  voice:{
    pipes:[[.399,0,3],[.362,1,4],[.227,2,5]],back:.455,box:[[131,2.23,9.71],[350,2.74,-7.15],[603,5,-6.85],[1080,2.69,-7.35]],
    rise:[31.5,.253],snap:.3,crack:[.0771,.581],push:1.16,loose:.0473,rush:[.65,.442],
    dull:[440,880],tone:[.141,3.24,-4.34,-9.28,-6.96,-15.2,-14.4],
    intake:{length:.35,air:[[80,1.2,5]],rush:.15,level:-16},
    metal:{ring:[[900,1],[1500,.8],[2600,.7],[4300,.5]],tick:.7,whine:[[88,.03]],rustle:.112,level:-14.6},
    loud:{idle:-44.6,climb:3.3,full:-28.9,fall:3.7},
    starter:{rpm:280,whine:373,sing:.35,grind:.06,breath:.7,give:.04,level:0},
    clunk:{heavy:1.2,bright:.4,level:1},final:{mesh:17.7,rattle:.05,level:.015},
    limit:{hz:12,deep:.4,soft:.03},
    crackle:0,screen:.6
  },
  // cap: its electronics hold 180 km/h [o], here in m/s. Brakes from Cycle World's test of 2020 [m].
  ride:{mass:383,front:.435,height:.57,radius:.306,wheels:12,air:[.6,.6],roll:[.016,1e-6],
    grip:1.1,lift:1,brake:[.825,.2],lean:33,tip:[30,45],cap:50}
});
