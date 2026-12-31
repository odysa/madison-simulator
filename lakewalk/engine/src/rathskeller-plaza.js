// A lightweight second use of the actual Terrace geometry. Its positions
// are all in game space. Never register outdoor obstacles a second time.
import {Batch,shade} from './mesh.js';
import {random,PI,TAU} from './geo.js';
import {kiosk,stands} from './landmark-kiosks.js';
import {union} from './landmark-union.js';
import {redGym} from './landmark-armory.js';
import {pavilion} from './bandstand.js';
import {shorePaving} from './quay.js';
import {flights,waterline,waterfrontHeight} from './waterfront.js';
import {table} from './terrace-seats.js';
import {identity} from './foliage.js';
import {treetop} from './treeline.js';
import {grow} from './arbor.js';
import {sailing} from './rathskeller-horizon.js';
import {park,balcony} from './rathskeller-park.js';

function buildings(b,w){
  // Use the west theatre and upper lake-facing wings of the same exterior
  // model. Drop the complete outdoor floorplate over the old high vault
  // and the low outer window proxies that would seal the real openings.
  b.buildingLod=1;
  const original=w.buildings.find(a=>a[0]===-19355831);
  if(original){
    union(b,original,w,1);
    let n=0;
    for(let i=0;i<b.idx.length;i+=3){
      let high=Infinity,east=-Infinity,west=Infinity,south=-Infinity;
      for(let j=0;j<3;j++){
        const k=b.idx[i+j]*3;
        high=Math.min(high,b.pos[k+1]);
        east=Math.max(east,b.pos[k]);
        west=Math.min(west,b.pos[k]);
        south=Math.max(south,b.pos[k+2])
      }
      const external=east< -6.84||high>8.739||high>7.799&&(west>27.91||south<53.02);
      if(!external||south>84)continue;
      for(let j=0;j<3;j++)b.idx[n++]=b.idx[i+j]
    }
    b.idx.length=n;
    b.at()
  }
  balcony(b);
  // West turn below the theatre. The tall end stage tower and glass
  // above are already included in the upper model.
  b.box(-26.97,5.968,32.4,23.218,7.33,48.35,0x705e4d);
  b.box(-25.157,5.616,56.966,23.288,6.961,19.33,0xa9977f);
  for(const station of stands)kiosk(b,[station.id],w,1);
  b.at();
  const gym=w.buildings.find(a=>a[0]===37804098);
  if(gym)redGym(b,gym,w,1);
  // Less prominent buildings beyond Alumni Park use the campus footprints.
  const walls=new Set([37965574,-18858953,37749300,37749299]);
  for(const [id,,,ground,h,,poly] of w.buildings){
    if(!walls.has(id))continue;
    const p=poly[0],top=ground+h;
    for(let j=p.length-2,i=0;i<p.length;j=i,i+=2){
      const x=p[j],z=p[j+1],X=p[i],Z=p[i+1],span=Math.hypot(x-X,z-Z);
      b.quad([x,0,z],[X,0,Z],[X,top,Z],[x,top,z],0xb49776,206,span/3.518,top/4.327)
    }
    b.flat(poly,top,0x837a68)
  }
}

function courtyard(b,w){
  const at=(x,z)=>[x,Math.min(x< -10?5.23:x>71.401?5.66:4.245,w.altitude(x,z)-.014),z];
  const cover=(left,right,top,bottom,id,color,step)=>{
    const nx=Math.ceil((right-left)/step),nz=Math.ceil((bottom-top)/step);
    const dx=(right-left)/nx,dz=(bottom-top)/nz;
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const x=left+dx*i,z=top+dz*j,X=x+dx,Z=z+dz;
      b.quad(at(x,Z),at(X,Z),at(X,z),at(x,z),color,id)
    }
  };
  cover(-24,64,39.985,68,203,0xfbf8ed,3);
  // Shared edge samples close both sides of Lake Lane, without a
  // second strip fighting with Alumni Park's surface at eye level.
  cover(64,71.4,10.183,72,203,0xe2d9c7,2.83);
  cover(71.4,121,10.183,72,207,0xa3ab78,2.83);
  cover(121,178,10.183,72,207,0xa3ab78,5.475);
  cover(64,178,72,99,207,0xa3ab78,6.321);
  cover(-151,-23.964,-5.51,82,207,0xc0b778,5.41);
}
function substituteTables(w){
  const r=random(5794),color=()=>[0xffb820,0xfa5c14,0x21935d][Math.floor(r()*3)],a=[];
  for(const z of [19.84,25.91,31.966,34.303,39.131,43.41,48.1,53.76]){
    const right=z>41?25:64;
    for(let x=12+r();x<right;x+=4.077+r()*2.26){
      if(x>37&&x<41&&z>35)continue;
      const seats=[];
      for(let j=0;j<4;j++){
        const f=j*PI*.5+x;
        seats.push([x+.786*Math.sin(f),z-.786*Math.cos(f),f,color()])
      }
      a.push({x,y:w.altitude(x,z),z,co:color(),seats})
    }
  }
  return a
}

const beds=[
  [0,10.07,16.76,'TGDYYGDGT'], [0,31.27,38.43,'TYRWWKPMM'],
  [0,41.95,50.44,'RWMMYYPWTRR'], [0,53.01,62.77,'DGGTYTDDGGTYG'],
  [1,19.44,28.01,'GTDDGTYYGTD'], [1,30.69,38.43,'YPWRRWMMYY'],
  [1,41.95,54.06,'RWYPRKWRMMYYTPWRR'], [1,56.88,62.86,'TGDYGGTG'],
  [2,22.89,30.74,'TYKWRRWMMP'], [2,34.03,38.43,'GDTTG'],
  [2,41.95,51.36,'DGTGDTYYGKTDG'], [2,54.24,62.76,'WMMYYPWRRWK']
];
const flower={R:0xfe7330,W:0xfefaef,M:0xba2445,Y:0xffbf4a,P:0xc55296};
function pots(b){
  const r=random(257);
  for(const [k,l,u,seq] of beds){
    const f=flights[k],z=f.z+f.n*f.run*.5,top=f.top+.362;
    const x=(l+u)*.5,w=u-l,d=f.n*f.run-.114;
    b.box(x,top-.569,z,w,1.076,d,0xb9ad9e);
    b.box(x,top-.045,z,w+.026,.086,d+.03,0xeee4c9);
    b.box(x,top,z,w-.197,.015,d-.237,0x55432c);
    for(let j=0;j<seq.length;j++){
      const c=seq[j],key=flower[c];
      const tile=key?73:c==='G'?40:c==='K'?41:c==='D'?75:74;
      const tint=key||0xefe9cf;
      const X=l+w*(j+.5)/seq.length,Y=top-.03;
      const a=r()*6.2,H=(key?.498:c==='T'?.721:.634)*(.838+.29*r());
      for(let n=0;n<6;n++){
        const alpha=a+n*2.399,x=X+.22*Math.sin(alpha),q=z+.268*Math.cos(alpha);
        b.at(x,Y,q,alpha+.447*r());
        b.panel(0,H*.46,0,H*(1.22+.541*r()),H,shade(tint,.895+.157*r()),tile);
        if(n<3)b.panel(.014,H*.32,.16,.61,.541,0xa2b278,41)
      }
      b.at()
    }
    for(const X of [l-.069,u+.079]){
      const n=[X,top-.726,z-d*.44],p=[X,top-.098,z+d*.441];
      b.tube(n,p,.023,.023,0x887b64,4)
    }
  }
}

// The sunny side of the windows is very close to mature maples. Use the
// actual fork and foot from the standing tree and allow the crown texture
// to take over above the sill, even with the observer close to a trunk.
function grove(crown,b,w,compact){
  const trees=w.trees.filter(([x,z])=>x> -143&&x<188&&z<82&&z> -30);
  for(const tree of trees){
    const [x,z,H]=tree,traits=identity(tree),y=w.altitude(x,z);
    const near=x> -7&&x<77&&z>=12&&z<56,seed=traits.s;
    if(near){
      const r=random(seed),a=r()*TAU,lean=H*(r()-.51)*.131,h=H*(.946+.123*r());
      r();
      const T=H*(.014+.008*r()),fork=h*(.18+.142*r());
      const p=(angle,d,v)=>[x+lean*d*Math.sin(angle),y+v,z+lean*d*Math.cos(angle)];
      const stem=[[x,y-.43,z],[x,y,z],p(a+1.7,.049,h*.025),p(a+1.7,.134,h*.065),p(a+.33,.38,fork*.6),
        p(a,.58,fork),p(a,.64,h*.469),p(a,1.1,h*.616)];
      grow(b,stem,[1.72,1.447,1.168,1.063,1.022,.913,.678,.247].map(q=>T*q),seed,compact?7:11,1,true,11);
      const root=stem[5];
      for(let j=0;j<5;j++){
        const beta=a+2.39*j,L=traits.wide*(.39+r()*.23),dx=Math.sin(beta)*L,dz=Math.cos(beta)*L;
        const bend=[root[0]+dx*.512,root[1]+h*.101,root[2]+dz*.512];
        const tip=[root[0]+dx,root[1]+h*(.21+r()*.16),root[2]+dz];
        b.tube(root,bend,T*.437,T*.31,0x615043,5,11);
        b.tube(bend,tip,T*.31,T*.105,0x625041,5,11)
      }
      b.cyl(x,y+.013,z,.86,.026,0x645547,11,.842,0,true)
    }
    const start=crown.tile.length;
    treetop(crown,tree,y,traits);
    // The vertex shader reads the preexisting lean values in [-.2,.2].
    if(near)for(let j=start;j<crown.tile.length;j++)crown.tile[j]+=2
  }
  return trees
}

export function promenade(group,world,solids,compact){
  const w={
    floor:(x,z)=>world?.floor?.(x,z)??4.26,
    altitude:(x,z)=>world?.altitude?.(x,z)??waterfrontHeight(x,z,z<waterline(x)?-.5:4.26),
    buildings:world?.buildings||[],trees:world?.trees||[],piers:world?.piers||[],
    circle(){}
  };
  const b=new Batch(),shell=new Batch(),green=new Batch();
  const sets=world?.terraceSeats||substituteTables(w);
  courtyard(b,w);pavilion(b,w);sailing(b,w);
  if(world)park(b,world,compact);
  buildings(shell,w);
  const lower=[];
  shorePaving({add(mesh){lower.push(mesh)}},w,{u:{},solid:solids});
  for(const mesh of lower){
    if(mesh.material!==solids){
      mesh.material.dispose();
      mesh.material=solids;
      const field=mesh.geometry.getAttribute('tile');
      for(let i=0;i<field.count;i++)field.setX(i,field.getX(i)+200)
    }
    group.add(mesh)
  }
  for(const spot of sets){
    const near=spot.z>40||spot.x>26&&spot.z>36;
    table(b,w,spot,near&&!compact?1:2)
  }
  pots(b);
  const trees=grove(green,b,w,compact);
  const terrace=b.mesh(solids,false),buildingsMesh=shell.mesh(solids,false);
  terrace.name='Promenade and U-shaped seating stairs';
  buildingsMesh.name='Union and Armory exterior elevations';
  group.add(terrace,buildingsMesh);
  return {green,sets,trees}
}
