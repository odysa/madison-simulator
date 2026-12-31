// node tests/motorcycle-racer.mjs
// What makes the white sport motorcycle recognisable, beside what motorcycle.mjs asks of
// every motorcycle. The numbers here were read from the data sheet and from photos of the
// real machine, not from its files. Meters, +z forward, +y up, +x the rider's left.
import assert from 'node:assert/strict';
import {bikeOf} from '../src/motorcycle-garage.js';
import {Engine} from '../src/motorcycle-engine.js';
import {Shape,paint,plastic,metal,steel,brake,vinyl,lamp,amber,plate,disc,chain,tread,mirror,visor,shellPaint} from '../src/motorcycle-shape.js';

const near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,`${what}: ${a}, not ${b}`);
const bike=bikeOf('racer'),model=await bike.load();

// ---- Triangles with their surface, joint and color, and what a straight look meets
function read({position,tint,tile,joint},index,scale=1){
  return Array.from({length:index.length/3},(_,k)=>{
    const i=index[3*k],p=[0,1,2].map(e=>[0,1,2].map(a=>position[3*index[3*k+e]+a]));
    return {p,id:tile[i],joint:joint?.[i]??0,color:[0,1,2].map(a=>tint[3*i+a]/scale)}
  })
}
const arrays=g=>Object.fromEntries(['position','tint','tile','joint'].map(k=>[k,g.attributes[k]?.array]));
const g=model.machine(2),solid=read(arrays(g),g.index.array,255),pane=model.glazing(2),glass=read({...arrays(pane),tile:[]},pane.index.array,255);
const cockpit=new Shape();model.fixed(cockpit);const front=read({position:cockpit.pos,tint:cockpit.col,tile:cockpit.tile},cockpit.idx);
const bars=new Shape();model.steered(bars);const turned=read({position:bars.pos,tint:bars.col,tile:bars.tile},bars.idx);
const points=(test,list=solid)=>list.filter(test).flatMap(t=>t.p),span=(list,axis)=>{const v=list.map(p=>p[axis]);return [Math.min(...v),Math.max(...v)]};
const minus=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function look(from,way,list=solid){
  let best=null;
  for(const t of list){
    const [a,b,c]=t.p,e=minus(b,a),f=minus(c,a),h=cross(way,f),q=dot(e,h);if(Math.abs(q)<1e-12)continue;
    const s=minus(from,a),w=cross(s,e),u=dot(s,h)/q,v=dot(way,w)/q,far=dot(f,w)/q;
    if(u>=0&&v>=0&&u+v<=1&&far>0&&!(far>best?.far))best={far,...t,at:from.map((n,i)=>n+far*way[i])}
  }
  return best
}
// The numbers are a hair beside the round ones, so that no look runs along an edge.
const beside=(s,z,y)=>look([s*2,y+.0003,z+.0003],[-s,0,0]),ahead=(x,y)=>look([x+.0003,y+.0003,3],[0,0,-1]),above=(x,z)=>look([x+.0003,3,z+.0003],[0,-1,0]);
const white=t=>!!t&&[paint,shellPaint].includes(t.id)&&Math.min(...t.color)>.85,dark=t=>!!t&&Math.max(...t.color)<.2;

// ---- Outline: a low nose, a tall screen, a short tail that rises high over the wheel
near(span(points(()=>true),2)[1]-span(points(()=>true),2)[0],2.08,.012,'length from tire to tire');
near(span(points(t=>white(t)),2)[1],.866,.012,'tip of the nose');
const middle=glass.flatMap(t=>t.p).filter(p=>Math.abs(p[0])<.004).sort((p,q)=>p[1]-q[1]).filter((p,i,all)=>!i||p[1]>all[i-1][1]+1e-4);
for(const [z,y] of [[.786,.868],[.746,.940],[.696,1.014],[.615,1.112],[.552,1.180],[.512,1.205]]){
  const i=Math.max(1,middle.findIndex(p=>p[1]>=y-.001)),[p,q]=[middle[i-1],middle[i]];
  near(p[2]+(q[2]-p[2])*(y-p[1])/(q[1]-p[1]),z,.012,'the screen at height '+y)
}
near(middle.at(-1)[1],1.205,.004,'top of the screen');
{ // Its flared ears end far behind and beside the bubble.
  const [z0]=span(glass.flatMap(t=>t.p),2),ear=glass.flatMap(t=>t.p).find(p=>p[2]===z0);
  near(Math.abs(ear[0]),.210,.01,'ear of the screen, sideways');near(ear[1],1.045,.012,'ear of the screen, height');near(z0,.335,.012,'ear of the screen')
}
for(const [z,y,id,what] of [[.27,.985,paint,'tank cover'],[0,1.022,paint,'tank'],[-.05,1.0,paint,'tank'],[-.15,.92,paint,'end of the tank'],[-.27,.832,vinyl,'seat'],[-.42,.853,vinyl,'seat'],[-.60,1.0,vinyl,'pad on the hump'],[-.788,1.023,paint,'tail'],[-.857,1.029,paint,'end of the tail']]){
  const t=above(0,z);near(t.at[1],y,.012,what);assert.equal(t.id,id,'surface of the '+what)
}
{ // From above the tank is broad between the knees and narrow at the seat. Half widths of its paint, read from
  // a photo taken from behind and above, with heights from the side photo. The filler cap lies far back on it.
  const edge=z=>{let x=.06;while(white(above(x,z)))x+=.002;return x};
  for(const [z,x] of [[.187,.160],[.123,.212],[.079,.195],[.028,.171],[-.029,.146],[-.088,.121]])near(edge(z),x,.012,'half width of the tank at '+z);
  const cap=Array.from({length:120},(_,i)=>.0+i*.002).filter(z=>above(0,z).id===metal);near((cap[0]+cap.at(-1))/2,.088,.012,'place of the filler cap');near(cap.at(-1)-cap[0],.110,.008,'size of the filler cap')
}
assert(!beside(1,-.728,.70)&&!beside(1,-.86,.75),'air between the rear tire and the tail');
near(span(points(t=>t.id!==tread&&t.joint!==2),2)[0],-.998,.012,'the plate arm ends before the tire');
{const [y0,y1]=span(points(t=>t.id===plate),1);near((y0+y1)/2,.86,.01,'license plate')}

// ---- Face: wide wings that are open boxes, two lamps far apart, a tall slot between them
{
  const wing=points(t=>white(t)&&t.p.every(p=>p[1]<.72&&p[2]>.55)),[x0,x1]=span(wing,0);
  near(x1,.297,.006,'left wing tip');near(x0,-.297,.006,'right wing tip');
  for(const s of [-1,1]){
    assert(!(look([s*.260,.6183,3],[0,0,-1])?.at[2]>0),'the wing is closed at one end');
    assert(white(look([s*.260,.6183,.70],[s,0,0])),'the wing has no outer plate');assert(white(look([s*.260,.6183,.70],[0,1,0])),'the wing has no top');
    const inside=ahead(s*.19,.63).color;assert(s>0?inside[2]>2*inside[0]:inside[0]>2*inside[2],'inside the wings it is blue on the left and red on the right');
    const under=look([s*.260,.6183,.70],[0,-1,0]);assert(white(under)&&under.at[1]>.55,'the wing has no floor')
  }
  assert(x1>span(points(t=>t.id===paint&&t.p.every(p=>p[1]>.78&&p[2]>.4)),0)[1]+.03,'the wings are wider than the fairing');
  const lamps=points(t=>t.id===lamp&&t.p[0][2]>0);
  for(const s of [-1,1]){
    const one=lamps.filter(p=>p[0]*s>0),[y0,y1]=span(one,1),x=one.map(p=>p[0]*s);
    near(Math.min(...x),.063,.006,'inner end of a headlamp');near(Math.max(...x),.172,.006,'outer end of a headlamp');near(y0,.705,.008,'headlamp, low');near(y1,.778,.008,'headlamp, high')
  }
  for(const y of [.78,.80,.82,.84,.86])assert(dark(ahead(0,y)),'the slot between the lamps is not black at '+y);
  assert(white(ahead(-.10,.86))&&white(ahead(.10,.86)),'the nose beside the slot is white under its decor')
}

// ---- Body: white upper parts, a black pan with a pointed front, the engine in between
for(const s of [-1,1]){
  for(const [z,y,x,what] of [[.35,.69,.243,'side panel'],[.50,.69,.240,'side panel'],[.10,.74,.207,'panel under the tank'],[-.06,.74,.155,'panel under the tank'],[-.65,.94,.183,'tail']]){
    const t=beside(s,z,y);assert(white(t),what+' is not white');near(t.at[0]*s,x,.015,what)
  }
  for(const [z,y,what] of [[.30,.30,'pan'],[.40,.20,'point of the pan'],[.15,.88,'pad beside the tank'],[-.70,.90,'side of the tail']])assert(dark(beside(s,z,y)),what+' is not black')
}
assert(white(beside(-1,.305,.625))&&!white(beside(1,.305,.625)),'the lower panel reaches farther back on the right');
assert(!beside(1,.415,.30)&&!beside(1,.415,.37)&&beside(1,.385,.30),'the pan starts just behind the front wheel');
{ // Round black covers: the clutch high on the right, the generator low on the left. Silver cylinders over them.
  const right=beside(-1,.014,.50),left=beside(1,.112,.413);
  assert(right.id===metal&&dark(right)&&left.id===metal&&dark(left),'black engine covers');
  near(right.at[0],-.225,.02,'clutch cover');near(left.at[0],.19,.02,'generator cover');
  const head=s=>points(t=>t.joint===0&&t.id===metal&&Math.min(...t.color)>.4&&t.p.every(p=>p[0]*s>.12&&p[1]>.47&&p[1]<.65&&p[2]>.10&&p[2]<.33));
  assert(head(1).length>30&&head(-1).length>30,'silver cylinders behind the gap in the fairing')
}
{ // One short silver silencer on the right that rises to the rear, and a steel box under the engine.
  const pipe=points(t=>t.joint===0&&[steel,metal].includes(t.id)&&t.p.every(p=>p[0]<-.155&&p[2]<-.43&&p[1]>.34&&p[1]<.66)),low=pipe.filter(p=>p[2]>-.52),high=pipe.filter(p=>p[2]<-.65);
  const mid=list=>[1,2].map(k=>span(list,k).reduce((a,b)=>a+b)/2),[a,b]=[mid(low),mid(high)];
  near(Math.atan2(b[0]-a[0],a[1]-b[1])*180/Math.PI,35,9,'the silencer rises');near(span(pipe,2)[0],-.722,.02,'end of the silencer');near(span(pipe,1)[1],.632,.02,'top of the silencer');
  assert(!points(t=>t.joint===0&&t.id===steel&&t.p.every(p=>p[0]>.155&&p[2]<-.5&&p[1]>.45)).length,'a silencer on the left');
  const box=points(t=>t.joint===0&&[steel,metal].includes(t.id)&&t.p.every(p=>Math.abs(p[0])<.13&&p[2]<-.08&&p[2]>-.36&&p[1]<.29));near(span(box,1)[0],.145,.012,'steel box under the engine')
}

// ---- Wheels: 120/70 and a very wide 200/55 of 17 inches, seven spokes, tape in three colors
for(const [joint,r,w,z,many,large] of [[1,.300,.060,.728,2,.160],[2,.326,.100,-.728,1,.110]]){
  const tire=points(t=>t.joint===joint&&t.id===tread),[x0,x1]=span(tire,0),[y0,y1]=span(tire,1),[z0,z1]=span(tire,2),y=(y0+y1)/2;
  near((y1-y0)/2,r,.003,'tire radius');near((x1-x0)/2,w,.003,'half width of the tire');near((z0+z1)/2,z,.003,'axle');
  const plates=points(t=>t.joint===joint&&t.id===disc);
  assert.equal(new Set(plates.map(p=>Math.sign(p[0]))).size,many,'brake discs on one wheel');near(Math.max(...plates.map(p=>Math.hypot(p[1]-y,p[2]-z))),large,.003,'brake disc');
  if(joint===1)near(Math.max(...points(t=>t.joint===1&&t.id===disc&&dark(t)).map(p=>Math.hypot(p[1]-y,p[2]-z))),.050,.002,'slotted ring of the speed sensor');
  // Halfway out, a look along the axle meets a spoke or goes between two.
  const wheel=solid.filter(t=>t.joint===joint&&![disc,tread].includes(t.id)),n=360,ring=Array.from({length:n},(_,i)=>!!look([3,y+.185*Math.sin(2*Math.PI*(i+.37)/n),z+.185*Math.cos(2*Math.PI*(i+.37)/n)],[-1,0,0],wheel));
  assert.equal(ring.filter((v,i)=>v&&!ring[(i+n-1)%n]).length,7,'spokes of a wheel')
}
near(span(points(t=>t.joint===2&&t.id===disc),0)[1],-.0775,.008,'the rear disc is on the right');
{const [x0,x1]=span(points(t=>t.id===chain),0);near((x0+x1)/2,.095,.006,'the chain is on the left')}
for(const s of [-1,1]){const t=beside(s,.574,.351);assert(t.color[2]>2*t.color[0]&&t.color[2]>.4,'the front calipers are blue')}

// ---- Decor. Its outlines are in the text of the shader, as z and y or, from above, x and z.
{
  const ring=name=>[...model.paint.match(new RegExp(`float ${name}\\(vec2 q\\)\\{([^}]*)`))[1].matchAll(/ownEdge\(q,vec2\(([-\d.]+),([-\d.]+)\)/g)].map(m=>[+m[1],+m[2]]);
  const holds=(name,x,y)=>{let odd=false;ring(name).forEach(([a,b],i,all)=>{const [c,d]=all.at(i-1);if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd});return odd};
  const drawn=(name,color)=>{const line=model.paint.split('\n').find(l=>l.includes(`ownIn(${name}(`));assert(line?.includes('mix(b,'+color+','),`${name} is not ${color}`)};
  const tone=Object.fromEntries([...model.paint.matchAll(/(\w+)=vec3\(([\d.]+),([\d.]+),([\d.]+)\)/g)].map(m=>[m[1],m.slice(2).map(Number)]));
  assert(tone.hot[0]>4*tone.hot[1]&&tone.deep[2]>3*tone.deep[1]&&tone.cool[2]>.8&&tone.mid[2]<tone.cool[2]&&Math.max(...tone.ink)<.15,'red, navy, light blue, blue and black');
  // The bands swap their colors from side to side. Navy stays between white and color.
  drawn('ownStripe','left?hot:mid');drawn('ownTop','left?cool:hot');drawn('ownBand','deep');drawn('ownWedge','deep');drawn('ownFlash','deep');drawn('ownField','ink');
  for(const [name,z,y] of [['ownStripe',.30,.68],['ownStripe',.43,.67],['ownBand',.55,.69],['ownBand',.48,.70],['ownFlash',.62,.765],['ownTail',-.66,.948]]){
    assert(holds(name,z,y),`${name} does not reach ${z}, ${y}`);for(const s of [-1,1])assert(white(beside(s,z,y)),`${name} is not on white paint at ${z}, ${y}`)
  }
  // Large letters on a black field, on the left half of the nose alone.
  const field=model.paint.indexOf('ownIn(ownField('),before=model.paint.slice(0,field);assert(/if\(left&&p\.y<1\.\)\{[^}]*$/.test(before),'black on the left only');
  for(const [x,y] of [[.08,.82],[.14,.87],[.20,.90],[.22,.85]]){assert(holds('ownField',x,y),'the black field is too small');assert(white(ahead(x,y))&&white(ahead(-x,y)),'no paint for the black field at '+[x,y])}
  assert(/if\(!left&&[^{]*\{\s*\/\/ Three gills/.test(model.paint),'the gills are on the right only');
  assert(/if\(!left&&[^{]*\{\s*\/\/ Small letters/.test(model.paint)&&model.paint.split('ownIn(ownWord(').length===3,'small letters on the right, and on the nose');
  assert(holds('ownTank',0,.30)&&holds('ownTank',-.06,.29)&&model.paint.includes('ownIn(ownTank('),'a flash in three colors ahead of the filler cap')
}

// ---- Red leaves behind, clear signals in the backs of the mirrors
{
  const rear=points(t=>t.id===lamp&&t.p[0][2]<0);
  for(const s of [-1,1]){const x=rear.filter(p=>p[0]*s>0).map(p=>p[0]*s);near(Math.min(...x),.093,.012,'rear lamp, inside');near(Math.max(...x),.168,.012,'rear lamp, outside')}
  near((span(rear,1)[0]+span(rear,1)[1])/2,.942,.012,'height of the rear lamps');near(span(rear,1)[1]-span(rear,1)[0],.033,.01,'slim rear lamps');
  assert(!points(t=>t.id===brake).some(p=>p[1]>.76),'no third brake lamp');
  const signals=points(t=>t.id===amber&&t.p[0][1]>.9);for(const s of [-1,1])near(signals.filter(p=>p[0]*s>0).reduce((n,p,_,a)=>n+p[1]/a.length,0),1.085,.025,'signal in a mirror')
}

// ---- What the rider has in front of him
assert.equal(bike.mirrorsOnBars,false,'the mirrors stay with the fairing');
for(const s of [-1,1]){ // Flat shields with six corners, pointed at the outer end.
  const pane=points(t=>t.id===mirror&&t.p[0][0]*s>0,front),x=pane.map(p=>p[0]*s),[y0,y1]=span(pane,1);
  near(Math.max(...x)-Math.min(...x),.137,.010,'width of a glass');near(y1-y0,.087,.010,'height of a glass');near((Math.max(...x)+Math.min(...x))/2,.350,.012,'place of a mirror');near((y0+y1)/2,1.10,.015,'height of a mirror');
  const tip=pane.filter(p=>p[0]*s>Math.max(...x)-.012);assert(span(tip,1)[1]-span(tip,1)[0]<.6*(y1-y0),'the outer end is not pointed');
  near(Math.max(...points(t=>t.id===plastic&&t.p[0][1]>1.02,front).map(p=>p[0]*s)),.424,.004,'width over the mirrors');
  // Its six edges, read from a photo taken from the saddle, inner end first and then along the top.
  const six=[[.280,1.091],[.299,1.1225],[.390,1.137],[.418,1.1155],[.383,1.059],[.321,1.048]];
  six.forEach(([u,v],i)=>{const [a,b]=six[(i+1)%6],l=Math.hypot(a-u,b-v);near(Math.max(...pane.map(p=>((p[1]-v)*(a-u)-(p[0]*s-u)*(b-v))/l)),0,.007,'edge '+i+' of a mirror')})
}
{ // In a curve the rider's head moves aside and looks past the tank down into the machine, not at the road.
  const seen=[...front,...turned];
  for(const s of [1,-1])for(let z=.12;z<.405;z+=.02)for(let x=.10;x<.185;x+=.01){
    const from=[s*.1,bike.eye.y,bike.eye.z];
    assert(look(from,minus([s*x+.0003,.80,z+.0003],from),seen),`the road shows between tank and fairing at ${(s*x).toFixed(2)}, ${z.toFixed(2)}`)
  }
}
{ // A wide screen of 6.5 inches, far below the eye, that leans back.
  const face=points(t=>t.id===visor,front),[x0,x1]=span(face,0),[y0,y1]=span(face,1),[z0,z1]=span(face,2),tall=Math.hypot(y1-y0,z1-z0);
  near(Math.hypot(x1-x0,tall)/.0254,6.9,.5,'the screen in inches');near((x1-x0)/tall,1.85,.12,'shape of the screen');
  near(Math.atan2(z1-z0,y1-y0)*180/Math.PI,43,3,'the screen leans back');near((y0+y1)/2,.955,.025,'height of the screen');near((z0+z1)/2,.590,.025,'place of the screen');
  near(bike.dash[0]/bike.dash[1],(x1-x0)/tall,.02,'the picture fits the screen');
  assert(points(t=>t.id===visor&&t.p[0][1]>.9).length,'others see the screen too')
}
{ // Black yoke with a silver nut in the middle, yellow cap left, red cap right, a brown cup beside the red one.
  const color=(test,s)=>turned.filter(t=>test(t.color)&&t.p.every(p=>Math.abs(p[0]*s-.10)<.03&&p[1]>.95)).length;
  const yellow=([r,g,b])=>r>.4&&g>.35&&b<.25,red=([r,g,b])=>r>.4&&g<.25&&b<.25;
  assert(color(yellow,1)&&!color(yellow,-1)&&color(red,-1)&&!color(red,1),'fork caps, yellow left and red right');
  assert(points(t=>Math.min(...t.color)>.5&&t.p.every(p=>Math.hypot(p[0],p[2]-.41)<.03&&p[1]>.94),turned).length>20,'the silver nut in the middle');
  const cup=turned.filter(t=>t.color[0]>1.25*t.color[2]&&t.color[0]<.4&&t.p.every(p=>Math.abs(p[0]+.107)<.045&&p[1]>.97&&p[2]>.44)).flatMap(t=>t.p);assert(cup.length>12,'the brake fluid cup is missing on the right');
  assert(!turned.some(t=>t.p.every(p=>Math.abs(p[0]-.107)<.03&&p[1]>1.0)),'no cup on the left');
  const barrel=turned.filter(t=>t.p.every(p=>Math.hypot(p[0]-.031,p[2]-.473)<.03&&p[1]>.97));assert(barrel.length>12,'the key left of the middle, in the yoke')
}

// ---- The dash: what is written where, and what moves
function show(state){
  const [W,H]=bike.dash,words=[],c=new Proxy({},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>{t[k]=v;return true}});
  model.face(c,state,{W,H,text:(t,x,y,size,color)=>words.push({t:String(t),x:x/W,y:y/H,size,color}),box(){}});return words
}
{
  const words=show({mph:37,gear:4,limit:35,time:'9:41',trip:12.3}),find=t=>words.find(w=>w.t===t),speed=find('37'),[gear]=words.filter(w=>w.t==='4').sort((p,q)=>q.size-p.size);
  for(const t of ['TRIP','12.3 mi','mph','ROAD','LIMIT','35','9:41'])assert(find(t),'the dash does not show '+t);
  assert(speed.size>=1.5*gear.size&&speed.x<.5&&speed.y<.55,'the speed is largest, upper left');for(const w of words.filter(w=>/^\d+$/.test(w.t)&&w.size<speed.size/4))assert(w.x-.3*w.size/bike.dash[0]>speed.x||w.y-.75*w.size/bike.dash[1]>speed.y,`the ${w.t} on the scale touches the speed`);
  assert(find('TRIP').y<.15&&find('ROAD').y<.15&&find('ROAD').x>.9,'trip and mode in the top row');
  assert(gear.x>.8&&gear.y>.6&&find('9:41').y>gear.y&&find('9:41').x>.8,'gear lower right, the time under it');
  // The band starts flat at the lower left and climbs to the upper right, 0 to 14 thousand.
  const scale=[0,2,4,6,8,10,12,14].map(k=>words.filter(w=>w.t===String(k)).sort((p,q)=>p.size-q.size)[0]);assert(scale.every(Boolean),'numbers of the revs');
  scale.slice(1).forEach((w,i)=>assert(w.x>scale[i].x+.05&&w.y<=scale[i].y+.01,'the band does not climb at '+w.t));
  assert(scale[0].y>.6&&scale[1].y>.6&&scale[7].y<.35&&scale[3].y-scale[4].y>2*(scale[6].y-scale[7].y),'a curve that is steep in the middle');assert(scale[7].color!==scale[6].color,'red from 14 thousand');
  const still=show({mph:0,gear:0,limit:0,time:'1:00',trip:0}),n=still.find(w=>w.t==='N'),[,r,q]=n.color.match(/#(..)(..)/).map(v=>parseInt(v,16));assert(q>1.5*r,'N is green');assert(!still.some(w=>w.t==='LIMIT'),'no sign without a limit');
  const ink=(mph,limit)=>show({mph,gear:2,limit,time:'1:00',trip:0}).find(w=>w.t===String(mph)).color;
  assert(ink(27,25)===ink(60,0)&&ink(28,25)!==ink(27,25),'the speed changes color above the limit');
  assert([...model.gauge.matchAll(/k>([\d.]+)\?hot/g)].map(m=>+m[1]).every((k,_,all)=>all.length===2&&Math.abs(k-14)<.05),'the band is red from 14 thousand');
  const [,full,wide,from]=model.gauge.match(/pace\/([\d.]+)\*([\d.]+)-3\..*?q\.x-([\d.]+)\)/);assert(+full===200&&+from+ +wide===bike.dash[0]-from,'the speed line fills the width at 200 mph');
  for(const moves of ['revs','pace'])assert(new RegExp('\\b'+moves+'\\b').test(model.gauge),`nothing follows the ${moves}`)
}

// ---- An even four: a pulse every half turn, twice the pitch of a twin, and revs up to 14,600
{
  const {fire}=bike.sound;assert.equal(fire.length,4);fire.forEach(([at],i)=>near(at,i/4,1e-6,'a pulse every half turn'));
  const tone=k=>Math.hypot(...[Math.cos,Math.sin].map(f=>fire.reduce((n,[at,v])=>n+v*f(2*Math.PI*k*at),0)));
  for(const k of [1,2,3])assert(tone(k)<.15*tone(4),`tone ${k} breaks the hum`);
  near(4*bike.engine.idle/120,42.3,1,'hum at idle in Hz');assert.equal(bike.engine.redline,14600);assert(bike.sound.open[1]>=.12,'it opens up with the revs');
  // From the data sheet: 45, 46, 38, 33, 34 and 29 teeth on 17, 22, 22, 22, 25 and 23.
  [45/17,46/22,38/22,33/22,34/25,29/23].forEach((v,i)=>near(bike.engine.ratios[i],v*1.652*46/17,.02,'gear '+(i+1)));
  const motor=new Engine(bike),run=mph=>{for(let i=0;i<400;i++)motor.update({speed:mph*.44704,throttle:.3},.05);return motor};
  for(const [mph,gears,revs] of [[25,[2,3],2591],[45,[4,5],3673]]){const m=run(mph);assert(gears.includes(m.gear),`gear ${m.gear} at ${mph} mph`);near(m.rpm,revs,60,`revs at ${mph} mph`)}
}
console.log('The white sport motorcycle: outline, open wings, face, decor, engine, wheels, mirrors, dash and firing order are its own')
