import {clamp,mix} from './geo.js';
import {lakeDepth} from './mendota-depth.js';
import {linePoint} from './fishing-water.js';

// The DNR's Lake Mendota overview and Wisconsin fish profiles inform the
// roster. Size distributions, weights and game-day activity are simulated.
// Length is total length, in millimetres.
export const fish=[
  {id:'perch',name:'Yellow perch',min:154,max:358,fight:.28,splash:.15,
    mark:'Dark vertical bars and amber fins',habit:'Travels in schools near the bottom.'},
  {id:'gill',name:'Bluegill',min:119,max:264,fight:.21,splash:.16,
    mark:'Black ear flap and a copper throat',habit:'Forages near shallow cover.'},
  {id:'small',name:'Smallmouth bass',min:254,max:535,fight:.78,splash:.94,
    mark:'Bronze flanks with vertical bands',habit:'Hunts over gravel and rocky slopes.'},
  {id:'large',name:'Largemouth bass',min:261,max:566,fight:.69,splash:.76,
    mark:'Dark lateral stripe and broad jaw',habit:'Ambushes prey at the edge of weed beds.'},
  {id:'walleye',name:'Walleye',min:296,max:744,fight:.61,splash:.11,
    mark:'Glassy eyes and a white tail tip',habit:'Follows minnows into shallower water in low light.'},
  {id:'pike',name:'Northern pike',min:448,max:984,fight:.86,splash:.46,
    mark:'Light spots on an olive body',habit:'Strikes at flashing prey in cool water.'},
  {id:'musky',name:'Muskellunge',min:703,max:1186,fight:1,splash:.54,
    mark:'Long snout and dark bars on pale sides',habit:'A rare, solitary hunter near cover.'},
];

// Reach, depth and speed are in metres and seconds. Match scores follow
// the fish order above, and combine with the local depth and retrieve.
export const lures=[
  {id:'blade',name:'Copper spinner',kind:'Inline blade',weight:'¼ oz',reach:34,
    sink:.36,dive:.61,speed:1.71,match:[1.05,.39,.98,.76,.42,.42,.008],
    tip:'Reel steadily to spin the blade. Pause briefly to work deeper.',
    action:'Reel steadily',targets:'Perch · Bass'},
  {id:'jig',name:'Chartreuse grub',kind:'Curly-tail jig',weight:'⅛ oz',reach:26,
    sink:.58,dive:.16,speed:1.16,match:[1.38,1.4,.47,.19,.86,.08,0],
    tip:'Let it sink. Make short lifts and pause to bounce off the bottom.',
    action:'Lift, then pause',targets:'Bluegill · Perch'},
  {id:'crank',name:'Perch crank',kind:'Diving plug',weight:'⅜ oz',reach:36,
    sink:-.48,dive:2.48,speed:1.72,match:[.14,.01,1.32,.72,.86,.43,.036],
    tip:'Reel to dive. Pause to float clear when the bill ticks bottom.',
    action:'Crank, then pause',targets:'Smallmouth · Walleye'},
  {id:'spoon',name:'Red stripe spoon',kind:'Wobbling spoon',weight:'½ oz',reach:46,
    sink:.69,dive:.83,speed:1.91,match:[.033,0,.31,.39,.59,1.54,.13],
    tip:'Run it past cover. Let it flutter down between long pulls.',
    action:'Long pulls, then pause',targets:'Pike · Musky'},
  {id:'popper',name:'Bone popper',kind:'Surface plug',weight:'¼ oz',reach:30,
    sink:0,dive:0,speed:1.49,match:[.11,.78,.88,1.33,.02,.31,.013],
    tip:'Tap to pop the surface. Wait a beat for a strike between splashes.',
    action:'Pop, then wait',targets:'Bluegill · Largemouth'},
  {id:'minnow',name:'Silver minnow',kind:'Suspending plug',weight:'⅜ oz',reach:39,
    sink:.014,dive:1.62,speed:1.63,match:[.28,.04,.63,.46,1.47,.66,.056],
    tip:'Make two quick pulls. Pause to hang the minnow in the water column.',
    action:'Twitch twice, then wait',targets:'Walleye · Pike'},
];
export const tackleById=id=>lures.find(l=>l.id===id)||lures[0];
export const inches=mm=>(mm/25.4).toFixed(1)+' in';
export const centimeters=mm=>(mm/10).toFixed(1)+' cm';

const bell=(x,width)=>Math.exp(-.5*(x/width)**2);
const {sin,cos}=Math;

// The soundings describe the basin. Patches of cover, gravel and the
// schools moving between them are game conditions, not survey records.
export function waterAt(world,lane,distance,side=0,time=0){
  if(!lane)return null;
  const {x,z}=linePoint(lane,distance,side);
  const depth=lakeDepth(world,x,z);
  const ahead=lakeDepth(world,x+6*lane.u,z+6*lane.v);
  const back=lakeDepth(world,x-6*lane.u,z-6*lane.v);
  const slope=clamp(Math.max(Math.abs(ahead-depth),Math.abs(depth-back))*.96);
  const patch=.5+.25*sin(x*.127-z*.194+.6)+.25*cos(z*.112+x*.068+2.1);
  const cover=bell(depth-1.4,1.64)*(.16+.84*patch);
  const school=clamp(1.3*(.48+.24*sin(x*.224+z*.092+time*.072)+.28*cos(z*.316-time*.104-x*.084))-.25);
  const rock=clamp(.2+.36*cos(z*.096-x*.14)+slope*.54);
  const name=depth>9?'Open basin':slope>.76&&depth>1.3?'Drop-off':depth<.48?'Shallows':
    cover>.6?'Weed line':rock>.59?'Gravel bar':depth<2.75?'Shallow shelf':depth<5.8?'Outer shoal':'Deep shelf';
  return {x,z,depth,slope,cover,rock,school,name}
}

// Habitat and motion matter separately. A jig held near the bottom can
// entice a perch in a pocket where a floating plug would hunt for bass.
export function fishAt(water,lure,y,late){
  const {depth:d,cover,school,slope,rock}=water;
  const bottom=bell(y-d+.14,.55+.12*d);
  const near=bell(d-1.25,1.66),edge=bell(d-3.48,2.76);
  const deep=1-near,dim=late?1:0;
  const scores=[
    (.22+1.4*school)*(.42+.58*bottom)*(.86*bell(d-2.9,3.4)+.14),
    (.32+.54*school+cover)*(.25+.75*near)*(.22+.78*bell(y-.65,1.47)),
    (.34+rock+.64*slope)*(.21+.79*edge)*(.54+.46*bottom),
    (.21+cover+.2*school)*(.34+.66*near)*(.33+.67*bell(y-.84,1.68)),
    (.21+.36*school+.62*deep+.5*dim)*(.32+.68*bell(d-(late?2.2:5),3.68))*(.24+.76*bottom),
    (.18+.78*cover+.28*slope+.28*edge)*(.52+.48*bell(y-1.54,2.54)),
    (.14+.58*edge+.34*cover)*(.61+.39*bell(y-1.42,1.27)),
  ];
  // The pelagic water beyond the drop-off has little shallow cover.
  // A sinking lure can still reach schools of suspended baitfish. The
  // feeding band is a game approximation, not a thermocline survey.
  const offshore=clamp((d-4.6)/6.5);
  const suspended=bell(y-Math.min(.614*d,8.46),1.19+.113*d);
  const band=Math.max(suspended,bottom);
  const reach=mix(1,clamp(.086+.183*school+.91*band),offshore);
  scores[0]+=offshore*(.057+.34*school)*(.34+band);
  scores[1]*=1-.982*offshore;
  scores[2]*=1-(.954-.38*rock*slope)*offshore;
  scores[3]*=1-.99*offshore;
  scores[4]*=1+offshore*(.23+1.36*band);
  scores[5]*=1-(.64-.25*school)*offshore;
  scores[6]*=1-.68*offshore;
  let total=0,best=0;
  for(let i=0;i<scores.length;i++){
    total+=scores[i]*=lure.match[i];
    if(scores[i]>scores[best])best=i
  }
  return {total,scores,best:fish[best],reach}
}

export function pickFish(profile,random){
  let i=0,r=random()*profile.total;
  while(i<fish.length-1&&r>profile.scores[i])r-=profile.scores[i++];
  const species=fish[i];
  const percentile=Math.pow((random()+random()+random())/3,1.38);
  const mm=Math.round(mix(species.min,species.max,percentile));
  return {species,mm,strength:species.fight*(.74+.48*percentile),best:false}
}

// No saved coordinates or identity. A damaged entry or disabled storage
// must never keep a visitor from playing, catching or releasing.
const logKey='mendota.fishing.v1';
const habitatNames=new Set(['Open basin','Drop-off','Shallows','Weed line','Gravel bar',
  'Shallow shelf','Outer shoal','Deep shelf']);

// Save a small field note at the strike. Water column and lure depths
// are tenths of a metre. Accept only known names from a stored record.
export function fieldNote(water,depth,late){
  const dm=Math.round(10*water.depth);
  const down=Math.round(clamp(depth*10,0,dm));
  return {name:water.name,dm,down,late:!!late}
}
function readNote(note){
  if(!note)return;
  const {name,dm,down,late}=note;
  if(habitatNames.has(name)&&Number.isInteger(dm)&&dm>0&&dm<=300&&
    Number.isInteger(down)&&down>=0&&down<=dm&&typeof late==='boolean'){
    return {name,dm,down,late}
  }
}
export class AnglerLog{
  constructor(storage){
    this.entries={};this.total=0;this.lure=lures[0];
    let raw;
    try{
      this.storage=storage===undefined?globalThis.localStorage:storage;
      raw=this.storage?.getItem(logKey)
    }catch{
      this.storage=null;return
    }
    try{
      const data=JSON.parse(raw||'{}');
      this.lure=tackleById(data?.lure);
      for(const {id,min,max} of fish){
        const entry=data?.entries?.[id];
        if(!entry)continue;
        const {mm,count,lure}=entry;
        if(Number.isInteger(mm)&&mm>=min&&mm<=max&&Number.isSafeInteger(count)&&count>0&&count<1e8){
          this.entries[id]={mm,count,lure:tackleById(lure).id,note:readNote(entry.note)};
          this.total+=count
        }
      }
    }catch{/* Replace a malformed record at the next save. */}
  }
  write(){
    try{
      this.storage?.setItem(logKey,JSON.stringify({lure:this.lure.id,entries:this.entries}))
    }catch{this.storage=null}
  }
  select(lure){this.lure=lure;this.write()}
  landed(catchInfo){
    const id=catchInfo.species.id;
    const entry=this.entries[id]||{count:0,mm:0};
    catchInfo.best=catchInfo.mm>entry.mm;
    if(catchInfo.best){
      entry.mm=catchInfo.mm;entry.lure=this.lure.id;entry.note=readNote(catchInfo.note)
    }
    entry.count++;
    this.entries[id]=entry;this.total++;
    this.write()
  }
}
