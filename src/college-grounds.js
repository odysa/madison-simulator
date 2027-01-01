import {Batch} from './mesh.js';
import {random,TAU} from './geo.js';
import {identity} from './foliage.js';
import {treetop} from './treeline.js';
import {science} from './landmark-east.js';
import {waterScience} from './district-water-science.js';
import {union} from './landmark-union.js';
import {sailing,docks} from './college-sails.js';
import {details} from './college-courtyard.js';
import {bank} from './college-bank.js';
import {floor,local} from './college-plan.js';

// Keep the existing survey away from the indoor slab. The west façade
// sits below the uphill run of Observatory Drive. Let the ground rise
// toward the pavement again on the outer side of the clear window wells.
function ground(w,x,z){
  const [u,v]=local(x,z);
  const y=w.altitude(x,z);
  if(v>18.4&&v<70.881&&u> -52.23&&u< -11.29)return Math.min(floor-.483,y);
  if(v< -1.05||u>42.31||u< -53.6||v>68.21)return y;
  const recess=v>40.46&&v<51.89&&u< -42.37;
  const dist=Math.max(0,(recess?-43.4:-47.91)-u,v-63.);
  const top=floor-.29+dist*1.263;
  return Math.min(y,top)
}
function axis(steps,compact){
  const out=[steps[0]];
  for(let i=1;i<steps.length;i+=2){
    const a=steps[i-1],b=steps[i+1];
    const n=Math.ceil((b-a)/(steps[i]*(compact?1.43:1)));
    for(let j=1;j<=n;j++)out.push(a+(b-a)*j/n)
  }
  return out
}
function grade(b,w,compact){
  const x=axis([-304,18,-184,2.65,-150,5.8,-67,2.42,-39,8,71],compact);
  const z=axis([-71,12,-38,2.539,7.5,3.763,61.48,2.417,87,8,189],compact);
  const points=z.map(v=>x.map(u=>[u,ground(w,u,v)-.051,v]));
  for(let j=1;j<z.length;j++)for(let i=1;i<x.length;i++){
    const p=points[j-1][i-1],q=points[j-1][i],r=points[j][i],s=points[j][i-1];
    if(Math.max(p[1],q[1],r[1],s[1])<0)continue;
    // The upper facade already fills this part of the surveyed footprint.
    if(p[0]>-145&&q[0]< -69&&p[2]>9&&s[2]<34)continue;
    b.tri(s,q,p,0xffffff,207);
    b.tri(s,r,q,0xffffff,207)
  }
}

function elevation(b,entry,c,top){
  const ring=entry[6][0],high=entry[3]+top;
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    const x=ring[j],z=ring[j+1],u=ring[i],v=ring[i+1];
    const y=entry[3]-1.18;
    const n=Math.max(1,Math.round(Math.hypot(x-u,z-v)/3.341));
    b.quad([x,y,z],[u,y,v],[u,high,v],[x,high,z],c,204,n,Math.max(1,Math.round(top/4.632)))
  }
  b.flat(entry[6],high,0x776d65,206)
}

function neighbors(b,w,compact){
  // Reuse the surveyed gables, roof towers, auditorium and ironwork.
  // The models only receive read-only terrain functions, never the
  // gameplay world or its mutable collision grids.
  b.buildingLod=compact?2:1;
  const archive=w.buildings.find(v=>v[0]===37749299);
  const theatre=w.buildings.find(v=>v[0]===-19355831);
  const hall=w.buildings.find(v=>v[0]===37723611);
  if(archive){
    // A standing reader at the north glass can be just 14 m from
    // the Water Science loading door. Keep its sign and the arched
    // glazing, and use the reduced model on the smaller display.
    waterScience(b,archive,w,compact?1:0);
    b.at()
  }
  if(hall){
    elevation(b,hall,0x9e5140,18.68);
    science(b,hall,w,2);
    b.at()
  }
  if(theatre){
    const start=b.idx.length;
    union(b,theatre,w,b.buildingLod);
    b.at();
    let k=start;
    for(let i=start;i<b.idx.length;i+=3){
      if(b.pos[b.idx[i]*3]>-4&&b.pos[b.idx[i+1]*3]>-4&&b.pos[b.idx[i+2]*3]>-4)continue;
      b.idx[k++]=b.idx[i];b.idx[k++]=b.idx[i+1];b.idx[k++]=b.idx[i+2]
    }
    b.idx.length=k;
    b.box(-26.97,5.968,32.4,23.218,7.33,48.35,0x78604c,202);
    b.box(-25.157,5.616,56.966,23.288,6.961,19.33,0xa9977f,202)
  }
  for(const o of w.buildings){
    if([37723613,37749302,37751914,37804099,37804098].includes(o[0]))
      elevation(b,o,o[0]===37723613||o[0]===37804098?0x9c5c48:0xc9b8a1,o[4])
  }
}

export const posts=[[-54.885,17.86],[-54.57,43.632],[-54.94,73.67],
  [-121.28,77.864],[-142.04,78.065],[-164.21,60.61],[-167.27,32.44]];
function lamps(b,w){
  // Observatory Drive and North Park Street are seen at a shallow
  // angle through the southern and eastern windows.
  for(const [x,z] of posts){
    const y=ground(w,x,z);
    b.cyl(x,y+.319,z,.146,.94,0x393a3a,7,.112);
    b.cyl(x,y+3.128,z,.073,5.13,0x3b3d3e,8,.048);
    b.cyl(x,y+5.773,z,.116,.263,0x383637,8,.231);
    b.cyl(x,y+6.056,z,.199,.512,0xd4c499,8,.218,218);
    b.cyl(x,y+6.407,z,.288,.232,0x2d3337,8,.054)
  }
}
function vegetation(b,trees,w,hasMap,compact){
  const list=[];
  for(const tree of w.trees){
    const [x,z,H]=tree;
    if(x< -273||x>67||z< -62||z>163)continue;
    const y=ground(w,x,z);
    if(y<.27)continue;
    const traits=identity(tree),r=random(traits.s);
    const model=hasMap&&Math.abs(x+106)<159;
    const near=x> -178&&x< -42&&z<99&&z> -34;
    if(compact&&!near&&Math.hypot(x+102,z-38)>115&&r()<.42)continue;
    list.push(tree);
    if(model){
      const k=trees.tile.length;
      treetop(trees,tree,y,traits);
      if(near)for(let i=k;i<trees.tile.length;i++)trees.tile[i]+=2
    }
    if(!near&&model)continue;
    const a=r()*TAU,lean=H*(r()-.51)*.131,h=H*(.946+.123*r());
    r();
    const thickness=H*(.013+.008*r()),fork=h*(.18+.142*r());
    const offset=(d,t)=>[x+lean*d*Math.sin(a),y+t,z+lean*d*Math.cos(a)];
    const root=offset(.58,fork),co=0x604e3f;
    b.tube([x,y-.45,z],root,thickness*1.24,thickness*.768,co,near?8:5,11,fork);
    b.tube(root,offset(1.09,h*.654),thickness*.801,.039,co,near?6:4,11,h*.615);
    if(near){
      for(let i=0;i<6;i++){
        const t=a+i*2.395,L=traits.wide*(.427+.314*r());
        const dx=Math.sin(t)*L,dz=Math.cos(t)*L;
        const base=offset(.629,fork+i*.022*h);
        const branch=[base[0]+.62*dx,base[1]+h*.123,base[2]+.62*dz];
        const tip=[base[0]+dx,base[1]+h*(.196+.091*r()),base[2]+dz];
        b.tube(base,branch,thickness*.495,thickness*.284,co,5,11,h*.182);
        b.tube(branch,tip,thickness*.286,.011,co,4,11,h*.156)
      }
    }
    if(!model)b.oval(x,y+.589*h,z,traits.wide,h*.366,traits.wide,traits.co,8,4,213)
  }
  return list
}

const yieldThread=()=>new Promise(done=>setTimeout(done,0));
export async function grounds(world,compact,hasMap){
  const w={
    buildings:world?.buildings||[],piers:world?.piers||[],swimPier:world?.swimPier,trees:world?.trees||[],
    altitude:(x,z)=>world?.altitude?.(x,z)??Math.max(-.27,Math.min(9.41,(z+20)*.41)),
    floor:(x,z)=>world?.floor?.(x,z)??floor,circle(){}
  };
  const scenery=new Batch(),court=new Batch(),trees=new Batch(),water=new Batch(),trail=new Batch();
  // Keep the shared waterfront between the summer and autumn piers
  // in one index buffer. A change in Settings only shifts the draw range.
  const seasons=world?.otherPiers&&world.mooredPier&&world.octoberPier&&world.swimPier;
  if(seasons){
    docks(scenery,[world.mooredPier,world.swimPier],world.swimPier);
    w.piers=world.otherPiers
  }
  const start=scenery.idx.length;
  grade(scenery,w,compact);
  await yieldThread();
  neighbors(scenery,w,compact);
  lamps(scenery,w);
  await yieldThread();
  details(court,compact);
  bank(court,compact);
  sailing(scenery,water,trail,w);
  await yieldThread();
  const cast=vegetation(scenery,trees,w,hasMap,compact);
  const end=scenery.idx.length;
  if(seasons)docks(scenery,[world.octoberPier]);
  return {scenery,court,water,trees,trail,cast,start,end}
}
