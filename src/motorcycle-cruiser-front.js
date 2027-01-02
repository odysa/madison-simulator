// The parts of the chrome cruiser that both views share: the one from outside
// (motorcycle-cruiser-body.js) and the one from the seat
// (motorcycle-cruiser-seat.js). Each function draws into a Shape. Level 0 is
// the cheapest, 2 is for a machine close by and 3 for the parts right under the
// rider's eyes.
import {trimBand,gripRadius,flow,rod,paint,plastic,rubber,shellPaint,mirror,visor,amber} from './motorcycle-shape.js';
import {cruiser} from './motorcycle-cruiser.js';
import {turned,lens,bolt,oblong,capsule,loftRings,block,solid,pillow,leg,grips,shell,sweep,both,curve,net,whole,vec,plus,unit,cross,TAU,
  chrome,polished,brushed,oxblood,ink} from './motorcycle-cruiser-kit.js';

const sparse=list=>list.filter((_,i)=>i%2===0||i===list.length-1);
// Rows of half cross-sections, thinned out for the far levels.
export const thin=(rows,level)=>whole(level>1?rows:level?rows.map(sparse):sparse(rows).map(sparse));

// ---- The wide teardrop tank, front to back. Each half section runs from the
// middle of the top over the side to the middle of the bottom.
const tankRows=[
  [.3425,[0,.812],[.030,.811],[.050,.806],[.060,.798],[.062,.789],[.056,.778],[.040,.770],[.018,.767],[0,.767]],
  [.334,[0,.862],[.045,.861],[.085,.850],[.108,.826],[.113,.797],[.106,.765],[.080,.742],[.040,.733],[0,.732]],
  [.318,[0,.889],[.055,.888],[.105,.872],[.138,.838],[.145,.797],[.134,.750],[.098,.718],[.050,.708],[0,.706]],
  [.285,[0,.903],[.070,.901],[.130,.880],[.167,.842],[.174,.796],[.162,.738],[.120,.698],[.060,.688],[0,.687]],
  [.220,[0,.911],[.085,.909],[.152,.886],[.188,.846],[.197,.797],[.184,.735],[.140,.693],[.070,.683],[0,.683]],
  [.120,[0,.886],[.085,.884],[.155,.862],[.196,.826],[.207,.783],[.194,.728],[.150,.691],[.075,.683],[0,.683]],
  [.020,[0,.842],[.075,.840],[.138,.821],[.178,.790],[.188,.755],[.178,.712],[.140,.688],[.070,.683],[0,.683]],
  [-.060,[0,.791],[.060,.789],[.110,.773],[.142,.750],[.150,.727],[.140,.702],[.108,.688],[.055,.684],[0,.684]],
  [-.120,[0,.742],[.042,.740],[.078,.730],[.100,.717],[.106,.706],[.098,.695],[.072,.688],[.036,.686],[0,.686]],
  [-.145,[0,.712],[.028,.711],[.050,.707],[.063,.702],[.066,.698],[.060,.693],[.044,.690],[.022,.689],[0,.689]]]
  .map(([z,...half])=>half.map(([x,y])=>[x,y,z]));
export function tank(m,level=2){
  const rows=thin(tankRows,level),fine=level>1,[points,faces]=net(rows,fine?[1,1,2,2,2,2,2,1,1,2,2,2,2,2,1,1]:1,fine?[1,1,1,2,2,2,2,1,1]:1),n=fine?27:rows[0].length;
  // Both ends are closed. They lie behind the steering head and under the seat.
  faces.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>points.length-n+i));
  shell(m,points,faces,oxblood,paint,{crease:1,about:[0,.78,.10]})
}

// ---- One chrome shell from fork cover to fork cover, with a big lamp in it.
// Half outlines from the top to the bottom: the inside of the lip round the
// lamp, the lip, the hollow behind it and the line where it meets the covers.
const shellRows=[
  [[0,.9465,.6055],[.048,.9445,.6035],[.0745,.9385,.6025],[.0850,.9215,.6010],[.0858,.8900,.5990],[.0820,.8560,.5960],[.0680,.8190,.5920],[.0385,.7895,.5890],[0,.7790,.5880]],
  [[0,.9550,.6105],[.052,.9520,.6070],[.0815,.9450,.6060],[.0930,.9260,.6050],[.0935,.8900,.6020],[.0893,.8530,.5985],[.0740,.8130,.5945],[.0420,.7815,.5910],[0,.7700,.5900]],
  [[0,.9785,.5420],[.056,.9750,.5420],[.0975,.9630,.5440],[.1130,.9370,.5480],[.1125,.8930,.5540],[.1030,.8480,.5610],[.0880,.8010,.5680],[.0600,.7630,.5800],[0,.7530,.5820]],
  [[0,.9860,.4340],[.062,.9835,.4340],[.1120,.9730,.4480],[.1385,.9550,.4800],[.1310,.9000,.5140],[.1190,.8500,.5390],[.1010,.8000,.5480],[.0960,.7540,.5660],[0,.7470,.5720]]];
export function shellLamp(m,level=2){
  const fine=level>1,rows=whole(fine?shellRows:(level?[1,2,3]:[1,3]).map(i=>sparse(shellRows[i]))),[points,faces]=net(rows,level>2?[1,1,2,2,2,2,2,2,2,2,2,2,2,2,1,1]:fine?[1,1,2,2,2,2,1,1,1,1,2,2,2,2,1,1]:1,level>2?[1,2,3]:fine?[1,2,2]:1);
  const k=level>2?28:fine?24:8,ring=points.slice(0,k);
  shell(m,points,faces,polished,chrome,{crease:.95,about:[0,.86,.40]});
  // From the lip into the bowl, down to a ring round the lamp.
  const [y,z,r]=[.864,.584,.0805],bowl=[ring,ring.map(([x,q])=>{const l=Math.hypot(x,q-y);return [x/l*r,y+(q-y)/l*r,z]})],faces2=Array.from({length:k},(_,i)=>[i,(i+1)%k,k+(i+1)%k,k+i]);
  shell(m,bowl.flat(),faces2,polished,chrome,{crease:1,about:[0,y,-6]});
  lens(m,[0,y,z-.001],[0,0,1],r+.001,fine?28:level?14:8,0xf2f4f6,level>1?.09:0);
  // The back is seen from behind, over the tank.
  shell(m,...net(whole([[[0,.966,.424],[.060,.962,.436],[.096,.955,.470]],[[0,.850,.470],[.060,.850,.486],[.094,.850,.522]],[[0,.752,.548],[.040,.754,.552],[.074,.762,.566]]]),level>1?[1,1,1,1]:1,1),0x121314,plastic,{about:[0,.86,.60]})
}

// ---- Fork: a leg, a cover on it and the wide upper cover with a flat lid.
export function fork(m,level=2){
  const n=[4,7,12,18][level];
  both(s=>{
    const at=[s*.142,.316,leg(.316)],axis=vec(at,[s*.139,.951,leg(.951)]);
    // From the seat only the wide covers and their lids can be seen.
    if(level>2){turned(m,at,axis,[[.036,.290],[.036,.494],[.036,.494],[.0420,.496],[.042,.737],[.0385,.7435],[.0230,.7450],[.0230,.7450],[.0215,.7525],[0,.7560]],n,polished,chrome);return}
    turned(m,at,axis,[[.0262,.004],[.027,.362]],n,brushed,chrome);
    turned(m,at,axis,[[.0345,.3615],[.036,.3655],[.036,.494],[.036,.494],[.0420,.496],[.042,.737],[.0385,.7435],[.0230,.7450],[.0230,.7450],[.0215,.7525],[0,.7560]].slice(0,level?11:8),n,polished,chrome);
    // Foot round the axle, with the hollow end of the axle in it.
    turned(m,[s*.113,.316,leg(.316)],[s,0,0],[[.0280,0],[.0290,.052],[.0275,.0570],[.0275,.0570],[.0125,.0570],[.0110,.047,.12],[0,.047,.12]].slice(0,level>1?7:4),level?Math.min(n,11)-2:4,brushed,chrome);
    if(!level)return;
    // Amber reflector on the side of the leg.
    solid(m,capsule([.7585,.4265],.0665,.0088,-1.024),s*.160,s*.1722,0xd98a2e,amber,{bevel:.002});
    // Lugs that carry the fender.
    if(level>1)for(const [y,z] of [[.512,.749],[.467,.678]]){
      rod(m,[s*.108,y,z],[s*.132,y,leg(y)],.0125,brushed,chrome,5,.0125,false);
      turned(m,[s*.094,y,z],[s,0,0],[[.0165,0],[.0155,.030],[0,.032]],8,brushed,chrome)
    }
  })
}

// ---- Bars, grips, switches, levers and the clamps
const barLine=[[0,1,.385],[.085,1,.385],[.124,1.005,.380],[.165,1.030,.352],[.195,1.057,.322],[.213,1.064,.305],[.235,1.057,.270],[.260,1.048,.245],[.318,1.028,.198]];
const {lever}=cruiser;
// One riser from the side, in z and y.
const riser=[[.4060,.964],[.4125,1.004],[.4120,1.020],[.4085,1.0320],[.4000,1.0400],[.3860,1.0430],[.3710,1.0415],[.3620,1.0355],[.3575,1.0250],[.3560,1.010],[.3580,.985],[.3630,.944]];
// The same from the seat: a cap over the bar and a jaw under it.
const cap=[[.4090,1.0020],[.4125,1.0060],[.4125,1.0250],[.4095,1.0345],[.4010,1.0410],[.3860,1.0440],[.3710,1.0415],[.3625,1.0355],[.3590,1.0260],[.3590,1.0060],[.3625,1.0020]];
const jaw=[[.4110,1],[.4075,.9740],[.4000,.9580],[.3700,.9580],[.3625,.9740],[.3600,1]];
export function handlebars(m,level=2,levers){
  const fine=level>1,round=[4,5,8,16][level];
  sweep(m,[...barLine.slice(1).reverse().map(([x,y,z])=>[-x,y,z]),...barLine],.0150,polished,chrome,[6,14,20,34][level],[3,4,7,14][level]);
  // Top yoke, square to the steering head: x and how far ahead on the plate, h above it.
  const lay=(x,v,h)=>[x,.960+h*.863+v*.505,.418-h*.505+v*.863];
  const deck=(k,h)=>oblong([.112-k,.036-k,.020]).filter((_,i)=>level>1||i%3!==1).map(([x,v])=>lay(x,v,h));
  if(level)loftRings(m,[deck(0,-.010),deck(0,.005),deck(.004,.009)].slice(level>1?0:1),polished,chrome,.5);
  if(fine){
    // A narrow tongue runs back from it to the nut. Its front end stays below the plate.
    const half=[[.037,-.024],[.037,-.036],[.031,-.060],[.022,-.078],[.010,-.086]],tongue=(k,h)=>[...half,...[...half].reverse().map(([x,v])=>[-x,v])].map(([x,v])=>lay(x-Math.sign(x)*k,v<-.05?v+k:v,v>-.03?h-.006:h));
    loftRings(m,[tongue(0,-.012),tongue(0,.005),tongue(.004,.009)],polished,chrome,.5);
    turned(m,[0,.930,.3560],[0,.863,-.505],[[.0215,0],[.0215,.007],[.0190,.0095],[.0190,.0095],[.0120,.0085],[.0110,.0120],[0,.0130]],level>2?20:10,polished,chrome)
  }
  both(s=>{
    // Tall risers with a rounded cap over the bar.
    if(level<2)block(m,[s*.044,1.004,.3845],[.050,.078,.042],-.12,polished,chrome);
    else if(level<3)for(const k of [1,-1])solid(m,sparse(riser),s*.044,s*.044+k*.0265,polished,chrome,{bevel:.0045});
    else{
      // Rounded all over, so that they mirror sky and street in bands.
      for(const k of [1,-1])for(const part of [cap,jaw])pillow(m,part,s*.044,[[0,.0195],[.0015,.0242],[.0060,.0265]].map(([i,x])=>[i,s*.044+k*x]),polished,chrome);
      solid(m,[[.3610,.9990],[.4100,.9990],[.4100,1.0030],[.3610,1.0030]],s*.0680,s*.0200,0x3a3c40,plastic);
      turned(m,[s*.044,.944,.3845],[0,1,0],[[.0190,0],[.0175,.006],[.0170,.018]],12,polished,chrome);
      // The rear bolts sit in lobes of their own, with a dark socket in each head.
      const up=[0,.993,-.12],dark=.12;
      turned(m,[s*.044,1.0030,.3625],up,[[.0110,0],[.0122,.0025],[.0122,.0285],[.0104,.0330],[.0076,.0342],[.0076,.0342,dark],[.0063,.0342,dark],[.0063,.0342],[.0060,.0372],[.0034,.0378],[.0034,.0378,dark],[0,.0376,dark]],14,polished,chrome);
      turned(m,[s*.044,.9720,.3650],up,[[.0095,0],[.0115,.0050],[.0115,.0275]],12,polished,chrome);
      turned(m,[s*.044,1.0390,.4035],up,[[.0066,0],[.0062,.0038],[0,.0052]],10,polished,chrome)
    }
    if(fine)rod(m,[s*.044,.968,.4130],[s*.044,1.0415,.4035],.0085,polished,chrome,8,.0085,false);
    if(level===2)for(const [y,z] of [[1.0428,.3995],[1.0398,.3700]])turned(m,[s*.044,y-.002,z],[0,.993,-.12],[[.0085,0],[.0080,.005],[0,.005]],6,0xc6c7c7,chrome);
    const [a,b]=grips.map(([x,y,z])=>[s*x,y,z]),along=unit(vec(a,b)),up=unit(plus([0,1,0],along,-along[1])),back=cross(up,along).map(v=>v*s);
    const on=(u,v=0,w=0)=>plus(plus(plus(a,along,u),up,v),back,w);
    rod(m,a,b,gripRadius,0x1c1c1e,rubber,round,gripRadius,!level);
    if(level){
      turned(m,on(-.004),along,[[.0205,0],[.0205,.012],[gripRadius,.0145]],round,0x1a1a1c,plastic);
      turned(m,on(.1395),along,[[gripRadius,-.001],[.0212,.003],[.0212,.0135],[.0185,.0160],[.0185,.0160],[0,.0165]],round,0x1a1a1c,plastic)
    }
    // Switches in a round black housing at the inner end of the grip.
    const box=(u,w,h,c,oy=0,oz=0)=>oblong([w,h,c],[oz,oy]).filter((_,i)=>level>2||(level?i%3!==1:i%3===1)).map(([p,q])=>on(u,q,p));
    loftRings(m,fine?[box(-.088,.020,.021,.012),box(-.080,.028,.030,.016,.001),box(-.030,.034,.036,.018,.001),box(-.004,.026,.027,.015)]:[box(-.080,.030,.032,.016),box(-.004,.028,.030,.016)],ink,plastic);
    if(fine){
      // Two rockers and a bar under the thumb, with white marks as seen from the seat: cruise
      // and ride mode on the left, hazard lights and engine on the right, the turn signal below.
      const front=(u,q,d)=>on(u,q,.0373+.12*Math.min(0,u+.031)+d);
      const key=(u,q,w,h,...marks)=>{
        loftRings(m,[[1,-.006],[.82,0]].map(([k,d])=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>front(u+i*w*k,q+j*h*k,d))),0x2c2e33,plastic);
        if(level>2)for(const mark of marks)shell(m,mark.map(([i,j])=>front(u+i,q+j,.0003)),[mark.map((_,i)=>i)],0xd9dcdf,plastic,{about:front(u,q,-1)})
      };
      const bar=(y,w,h=.0009)=>[[-w,y-h],[w,y-h],[w,y+h],[-w,y+h]],roof=(y,h)=>[[-h,y-h],[h,y-h],[0,y+h]];
      key(-.058,.004,.0095,.0165,...s>0?[bar(.007,.0034),bar(-.006,.0034)]:[roof(.007,.0032),bar(-.007,.0032,.0022)]);
      key(-.031,.004,.0095,.0165,...s>0?[bar(.006,.0024,.0024)]:[bar(.007,.0036),roof(-.007,.0030)]);
      key(-.046,-.0215,.0185,.0062,[[.0040,-.0036],[.0095,0],[.0040,.0036]],[[-.0020,-.0014],[.0040,-.0014],[.0040,.0014],[-.0020,.0014]])
    }
    // Clamp and lever.
    block(m,[s*.262,1.046,.268],[.034,.034,.060],-.35,s<0?ink:0x2a2c30,plastic,level>2?.007:0);
    const from=m.tile.length,end=lever.at(-1);
    sweep(m,lever.map(([x,y,z])=>[s*x,y,z]),t=>.0085-.0022*Math.min(1,t*1.6),polished,chrome,[2,3,6,16][level],[3,3,5,10][level]);
    if(fine)turned(m,[s*end[0],end[1],end[2]],unit([s*.8,-.12,-.1]),[[0,-.0095],[.0072,-.0062],[.0095,0],[.0072,.0062],[0,.0095]],level>2?14:7,polished,chrome);
    levers?.push([from,m.tile.length,s]);
    if(!level)return;
    // Turn signal: a chrome bullet, open to the front.
    const sig=[s*.355,.990,.255],k=[0,5,10,18][level];
    turned(m,sig,[0,0,1],[[0,-.003],[.0115,.002],[.0225,.032],[.0268,.074],[.0268,.074,.09,plastic],[.0268,.0850,.09,plastic],[.0250,.0870,.09,plastic],[.0250,.0870,.09,plastic],[.0210,.0870,.09,plastic]],k,polished,chrome);
    lens(m,[sig[0],sig[1],sig[2]+.0835],[0,0,1],.0222,k,0xffffff,level>2?.12:0);
    if(fine)rod(m,[s*.338,1.000,.285],[s*.300,1.030,.268],.0075,polished,chrome,6,.0075,false)
  });
  // Brake fluid on the right.
  const well=[-.259,1.082,.284];
  if(!fine){block(m,well,[.070,.036,.058],-.16,ink,plastic);return}
  const pot=(w,d,c,h)=>oblong([w,d,c]).map(([x,z])=>[well[0]+x,well[1]+h*.987+z*.16+x*.10,well[2]+z*.987-h*.16]);
  loftRings(m,[pot(.0315,.0255,.012,-.026),pot(.0365,.0300,.012,-.021),pot(.0370,.0305,.012,.012)],0x232427,plastic,.7,1);
  loftRings(m,[pot(.0382,.0317,.012,.012),pot(.0382,.0317,.012,.0175),pot(.0340,.0280,.012,.0212)],0x2d2e32,plastic,.7,1);
  both(s=>bolt(m,[well[0]+s*.026,well[1]+.0219+s*.0026,well[2]-.0035],[-.10,.982,-.16],.0042));
  const hose=(path,r)=>sweep(m,path,r,0x141516,plastic,level>2?18:9,level>2?6:3);
  // The clutch cable arches ahead of the bar and over the clamps.
  hose([[.262,1.052,.300],[.215,1.050,.390],[.150,1.030,.440],[.085,1.004,.450],[.040,.985,.438],[.034,.960,.418]],.0052);
  hose([[-.250,1.066,.314],[-.222,1.030,.365],[-.185,.975,.378],[-.135,.900,.398],[-.080,.830,.440],[-.030,.765,.530]],.0045)
}

// ---- Mirrors on their rods. The head's outline as the rider sees the left one:
// outward and up from its middle.
const headAt=[.421,1.122,.193],rim=[[.062,.012],[.055,.023],[.032,.030],[.003,.039],[-.023,.042],[-.042,.039],[-.056,.028],[-.065,.009],[-.061,-.010],[-.053,-.026],[-.038,-.038],[-.024,-.042],[.002,-.042],[.033,-.037],[.053,-.030],[.062,-.019],[.065,-.003]];
export function mirrors(m,level=2){
  both(s=>{
    sweep(m,[[.299,1.052,.262],[.300,1.074,.260],[.306,1.090,.258],[.326,1.100,.256],[.360,1.111,.252],[.393,1.122,.246],[.408,1.126,.232],[.412,1.127,.205]].map(([x,y,z])=>[s*x,y,z]),.0052,polished,chrome,[2,4,8,11][level],[3,3,4,8][level]);
    const line=level>2?rim.flatMap((p,i)=>[p,curve(rim[(i+16)%17],p,rim[(i+1)%17],rim[(i+2)%17],.5)]):rim.filter((_,i)=>level>1?i%4!==2:i%3===0),[x,y,z]=headAt;
    // Turned a little toward the rider.
    const ring=(k,d)=>line.map(([a,b])=>[s*(x+a*k),y+b*k,z-a*.10+d]);
    loftRings(m,[...(level>2?[ring(.95,-.0125)]:[]),ring(.99,-.0120),...(level>1?[ring(1.005,-.002)]:[]),...(level>2?[ring(.95,.0065)]:[]),...(level?[ring(.80,.0115)]:[]),ring(level?.42:.6,.0155)],polished,chrome,1.3);
    // The glass holds the whole picture, from edge to edge.
    const glass=ring(.945,-.0132),[left,low]=[Math.max(...glass.map(q=>q[0])),Math.min(...glass.map(q=>q[1]))],[wide,tall]=[left-Math.min(...glass.map(q=>q[0])),Math.max(...glass.map(q=>q[1]))-low];
    if(level>2){
      // Narrow black seal between the mirror and its rolled chrome edge.
      trimBand(m,glass,ring(.982,-.0137),[s*x,y,z+.2],0x1b1b1c,plastic)
    }
    shell(m,glass,[line.map((_,i)=>i)],0xb9c6cf,mirror,{about:[s*x,y,z+.2],uv:q=>[(left-q[0])/wide,(q[1]-low)/tall]})
  })
}

// ---- What stands on the tank: one round gauge, its console, the strap and the cap
const face=[0,.965,.200],out=[0,.809,-.588],high=[0,.588,.809];
const gaugeRadius=.052;
export function clocks(m,level=2){
  const n=[7,11,20,44][level],on=(x,v,h=0)=>plus(plus([x,face[1],face[2]],high,v),out,h);
  // The housing widens from the round gauge down to the front of the tank.
  const sides=level>1?n:level?10:8,pod=Array.from({length:2*sides},(_,i)=>{
    const a=(i%sides)*TAU/sides,s=Math.sin(a),c=Math.cos(a);
    return i<sides?on(.0640*s,.0640*c,-.002):[.0800*s,.888-(c>0?.020:-.004)*Math.abs(c),.220+(c>0?.100:.066)*c]
  });
  shell(m,pod,Array.from({length:sides},(_,i)=>[i,(i+1)%sides,sides+(i+1)%sides,sides+i]),polished,chrome,{crease:1,about:[0,.90,.215]});
  turned(m,face,out,[[.0640,-.004],[.0660,.003],[.0655,.0115],[.0620,.0145],[.0570,.0140],[.0530,.0085]],n,polished,chrome);
  if(level>2){
    // Black inner gasket and a fine warm pinstripe around the speedometer.
    turned(m,face,out,[[.0568,.0141],[.0536,.0096]],n,ink,plastic);
    turned(m,face,out,[[.060,.0146],[.0582,.0144]],n,0xba9255,chrome)
  }
  const first=Array.from({length:n},(_,i)=>on(gaugeRadius*1.03*Math.cos(i*TAU/n),gaugeRadius*1.03*Math.sin(i*TAU/n),.0083));
  shell(m,first,[first.map((_,i)=>i)],0x15171a,visor,{about:on(0,0,-1),uv:(p,i)=>[.5-.515*Math.cos(i*TAU/n),.5+.515*Math.sin(i*TAU/n)]});
  // Console: a flat back between two bevels, from the gauge down to the strap.
  const rows=[[.215,.950,.061,.895],[.165,.932,.060,.888],[.110,.899,.057,.874],[.055,.868,.054,.852],[.036,.857,.049,.845],[.031,.846,.045,.838]].filter((_,i)=>level>1||i%2===0)
    .map(([z,y,w,low])=>level>1?[[0,y,z],[w-.013,y,z],[w-.004,y-.005,z],[w,low,z+.004]]:[[0,y,z],[w-.009,y,z],[w,low,z+.004]]);
  shell(m,...net(whole(rows),1,1),polished,chrome,{crease:.45,about:[0,.80,.12]});
  // The strap runs on to the seat, over a black pad with four holes.
  const strap=flow([[.050,.8615],[.020,.8465],[-.030,.8155],[-.080,.7815],[-.135,.7360]],level>2?2:1),edge=level>1;
  shell(m,...net(strap.map(([z,y])=>edge?[[-.026,y-.0040,z],[-.0235,y-.0008,z],[0,y+.0010,z],[.0235,y-.0008,z],[.026,y-.0040,z]]:[[-.026,y,z],[.026,y,z]]),1,1),polished,chrome,{crease:.5,about:[0,.60,-.04]});
  if(level>1){
    const back=(z,y,dz,dy,r,lift,color,id,k)=>{const u=unit([0,dy,dz]),v=[0,u[2],-u[1]],c=plus([0,y,z],v,lift),q=Array.from({length:k},(_,i)=>plus(plus(c,[1,0,0],r*Math.cos(i*TAU/k)),u,r*Math.sin(i*TAU/k)));shell(m,q,[q.map((_,i)=>i)],color,id,{about:plus(c,v,-1)})};
    for(const [z,y] of [[-.004,.8320],[-.034,.8135],[-.064,.7930],[-.094,.7705]])back(z,y,1,.64,.0098,.0022,0x2a100f,plastic,level>2?18:10);
    // Insert with a notch round its bolt.
    const top=z=>z>.165?.932+(z-.165)*.36:z>.110?.899+(z-.110)*.60:.868+(z-.055)*.5636,plateAt=(x,z,d=.0012)=>[x,top(z)+d,z];
    shell(m,[[-.031,.152],[-.0135,.152],[-.0135,.118],[-.0085,.107],[.0085,.107],[.0135,.118],[.0135,.152],[.031,.152],[.030,.066],[.025,.060],[-.025,.060],[-.030,.066]].map(([x,z])=>plateAt(x,z)),[[0,1,2,11],[2,3,10,11],[3,4,9,10],[4,5,8,9],[5,6,7,8]],0x141518,shellPaint,{about:[0,0,.1]});
    turned(m,plateAt(0,.118,-.001),[0,.857,-.515],[[.0085,0],[.0080,.004],[0,.0045]],level>2?12:7,0xb9bcbd,chrome);
    // Two bolts hold the front end of the strap.
    if(level>2)for(const x of [.0125,-.0125])turned(m,[x,.8560,.0390],[0,.90,-.44],[[.0062,0],[.0058,.0040],[0,.0044]],8,0xb9bcbd,chrome)
  }
  // Fuel cap, on the right only.
  if(level)turned(m,[-.112,.900,.206],[-.34,.94,0],[[.026,.006],[.0335,.010],[.0345,.0135],[.0320,.0185],[.0200,.0225],[0,.0240]],[0,7,14,32][level],polished,chrome)
}
