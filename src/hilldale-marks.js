/** The simple figures that stand beside or instead of a name on the signs at
 * Hilldale: a bullseye, two arches, a star. They are drawn here from plain
 * shapes, so that a shop can be known from the street. No artwork of a brand
 * is copied. Each mark is centered on (x,y), h high. `wide` is its width for
 * a height of one. */
import {shape} from './hilldale-signs.js';

const TAU=Math.PI*2;
const round=(x,y,r,n=20,ry=r)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(TAU*i/n),y+ry*Math.sin(TAU*i/n)]);
// A band of even width along part of a circle.
function band(x,y,r,w,a,b,n=14){
  const arc=(r,a,b)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return [x+r*Math.cos(t),y+r*Math.sin(t)]});
  return [...arc(r,a,b),...arc(r-w,b,a)]
}
const mark=(wide,draw)=>Object.assign(draw,{wide});

const target=[round(0,0,50,28),round(0,0,34,24),round(0,0,17,18)];
export const bullseye=mark(1,(m,x,y,z,h,tint=0xcc1f2c,o)=>shape(m,target,x,y,z,h,tint,o));

// Two steep curves that share the middle leg.
const arch=(c,half,top,a,b,n=14)=>Array.from({length:n+1},(_,i)=>{
  const t=a+(b-a)*i/n;return [c+half*t,top*(1-Math.abs(t)**2.5)]
});
const arches=[[...arch(25,25,100,-1,.84),...arch(67,25,100,-.84,1),...arch(67,16,93,1,-1),...arch(25,16,93,1,-1)]];
export const goldenArches=mark(.92,(m,x,y,z,h,tint=0xffc21a,o)=>shape(m,arches,x,y,z,h,tint,o));

const fruit=[[[50,74],[42,76.5],[34,78],[25,76],[16,69],[10.5,58],[9,45],[12,30],[20,14],[29,3],[36,0],[43,1.5],[50,3],[57,1.5],[64,0],[72,4],[80,14],[86.5,27],[80,32],[75.5,40],[74.5,49],[77,59],[84,66.5],[78,73.5],[70,77.5],[62,77.5],[55,75.5]],
  [[50,80],[51,87],[56,94],[63,98.5],[68,99.5],[67,92],[63,85],[57,80.5]]];
export const apple=mark(.78,(m,x,y,z,h,tint=0xffffff,o)=>shape(m,fruit,x,y,z,h,tint,o));

const points=(r,inner)=>[Array.from({length:10},(_,i)=>{const t=TAU*(i/10+.25),q=i%2?inner:r;return [q*Math.cos(t),q*Math.sin(t)]})];
const five=points(50,20);
export const star=mark(1,(m,x,y,z,h,tint=0xd0202e,o)=>shape(m,five,x,y,z,h,tint,o));

const wings=[[[0,60],[24,63],[50,60],[76,63],[100,60],[100,36],[88,30],[79,13],[67,3],[56,6],[50,13],[44,6],[33,3],[21,13],[12,30],[0,36]]];
export const batwing=mark(1.66,(m,x,y,z,h,tint=0xc41230)=>shape(m,wings,x,y,z,h,tint));

const disc=[round(0,0,50,24)],omega=[band(0,2,30,7,-.95,Math.PI+.95)];
export const circled=mark(1,(m,x,y,z,h,tint=0xd31334,ink=0xffffff)=>{
  shape(m,disc,x,y,z,h,tint);
  if(!m.buildingLod)shape(m,omega,x,y+h*.02,z+.012,h*.56,ink)
});
export const dot=mark(1,(m,x,y,z,h,tint)=>shape(m,disc,x,y,z,h,tint));
const egg=[round(0,0,80,24,50)];
export const oval=mark(1.6,(m,x,y,z,h,tint)=>shape(m,egg,x,y,z,h,tint));

const bun=[[...band(0,38,50,7,0,Math.PI)],[[-50,30],[-34,23],[-17,30],[0,23],[17,30],[34,23],[50,30],[50,22],[34,15],[17,22],[0,15],[-17,22],[-34,15],[-50,22]],[[-50,8],[50,8],[46,-6],[-46,-6]]];
export const burger=mark(1.06,(m,x,y,z,h,tint=0x62b146,o)=>shape(m,bun,x,y,z,h,tint,o));

const eight=[[[30,0],[70,0],[100,30],[100,70],[70,100],[30,100],[0,70],[0,30]],[[34,34],[66,34],[66,66],[34,66]]];
export const octagon=mark(1,(m,x,y,z,h,tint=0x1f6ab3)=>shape(m,eight,x,y,z,h,tint));

const love=[[[50,0],[18,30],[3,52],[2,68],[9,82],[22,89],[36,87],[46,78],[50,70],[54,78],[64,87],[78,89],[91,82],[98,68],[97,52],[82,30]]];
export const heart=mark(1.1,(m,x,y,z,h,tint=0xcc1f2c)=>shape(m,love,x,y,z,h,tint));

const insect=[[[-3,-50],[3,-50],[5,30],[4,46],[-4,46],[-5,30]],[[6,24],[34,44],[58,46],[56,34],[30,20],[6,16]],[[6,12],[36,10],[50,0],[40,-6],[18,-2],[6,6]],
  [[-6,24],[-34,44],[-58,46],[-56,34],[-30,20],[-6,16]],[[-6,12],[-36,10],[-50,0],[-40,-6],[-18,-2],[-6,6]]];
export const dragonfly=mark(1.2,(m,x,y,z,h,tint)=>shape(m,insect,x,y,z,h,tint));

const three=[[[0,0],[100,50],[0,100]]];
export const triangle=mark(1,(m,x,y,z,h,tint)=>shape(m,three,x,y,z,h,tint));

const dish=[[...band(0,0,50,50,Math.PI,TAU).slice(0,15)],[[-58,8],[58,8],[58,2],[-58,2]]];
export const bowl=mark(2,(m,x,y,z,h,tint)=>shape(m,dish,x,y,z,h,tint));

const blade=[[[0,0],[26,8],[48,26],[58,52],[56,86],[30,74],[10,50],[2,24]]];
export const leaf=mark(.68,(m,x,y,z,h,tint)=>shape(m,blade,x,y,z,h,tint));
