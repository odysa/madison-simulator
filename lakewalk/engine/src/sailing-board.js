import {Batch} from './mesh.js';
import {lakeDepth} from './mendota-depth.js';
import {clamp,TAU} from './geo.js';
import {alloy,chrome,graphite,line,loft,rubber,sides,steel,timber} from './sailing-forms.js';

// The pivot pin is visible on both sides of the centerboard trunk.
// Full projection draws 1 m. In its upper stop the foil still projects
// just below the keel so the boat can hold a course in the shallows.
export const pivotY=.165,pivotZ=-.425;
export const boardAngle=extension=>-Math.acos(.32+.68*clamp(extension));
export const allowedBoard=depth=>clamp((depth-.36)/.94);
// Sample the shared survey a few times per metre. Raise quickly on the
// approach to a bank, reserving clearance for the keel and waves. Let
// the board drop back gradually as we stand out into deeper water.
export class Sounding{
  constructor(){
    this.depth=this.x=this.z=Infinity;
    this.extension=this.target=this.pace=1
  }
  update(world,x,z,dt=0){
    const water=world?.waterways;
    if(!dt||water!==this.water||(x-this.x)**2+(z-this.z)**2>.0625){
      this.water=water;this.x=x;this.z=z;
      this.depth=water?.contains&&water.shore?lakeDepth(world,x,z):Infinity;
      this.target=allowedBoard(this.depth)
    }
    if(!dt)this.extension=this.target;
    else if(this.target!==this.extension){
      const offset=this.extension-this.target;
      const gain=offset>0?9.8:2.81;
      this.extension=this.target+Math.min(.105,offset*Math.exp(-gain*dt));
      if(Math.abs(offset)<.0001)this.extension=this.target
    }
    // Even on a shoal the sailor can bear away and get back to the bay.
    this.pace=.755+.245*this.extension
  }
}
export function boardGeometry(remote=false){
  const m=new Batch();
  const foil=[[-1.164,.054,.113],[-1.156,.025,.14],[-1.116,-.008,.154],
    [-.973,-.022,.176],[-.782,-.026,.202],[-.402,-.033,.239],
    [-.117,-.031,.248],[.038,-.028,.173],[.093,.012,.111]];
  loft(m,foil.map(([y,front,back])=>{
    const row=[];
    for(let i=0;i<10;i++){
      const a=TAU*i/10,t=.5+.5*Math.cos(a);
      row.push([.017*Math.sin(a)*(1.26-.612*t),y,front+(back-front)*t])
    }
    return row
  }),0x878d8d,alloy,true);
  // The real handle travels along the slot with the board. Its top
  // remains above the red cap in both positions.
  const low=[0,.109,.148],grip=[0,.233,.329];
  line(m,[0,0,0],low,.013,0x757b7e,alloy);
  line(m,low,grip,.011,steel,chrome,8,true);
  const end=x=>[x,grip[1],grip[2]];
  line(m,end(-.049),end(.049),.015,0x9f532e,timber,10,true);
  for(const s of sides){
    line(m,end(.011*s),end(.017*s),.016,graphite,rubber,8,true);
    if(!remote)line(m,end(.043*s),end(.052*s),.014,steel,alloy,8,true)
  }
  return m.geometry()
}
