import {finish} from './scenery-build.js';
import {Batch,shade,unit} from './mesh.js';
import {random,PI,TAU} from './geo.js';
import {flights,topOfStairs} from './waterfront.js';
import {Planting} from './terrace-botany.js';
import {brassica,sedge,redSpray} from './terrace-botany-plants.js';
import {stonePlanter,dressStone} from './terrace-botany-stone.js';

// Follow the low, overlapping bands in the two October Terrace photographs
// (references in terrace-botany-plants.js). The open aisles, planter extents
// and all mapped collisions remain independent of the plant arrangement.
const colors={
  R:0xfc792d, W:0xfffaff, M:0xb92145, Y:0xffbd3b, P:0xae418c
};
// T and G are tawny and green grasses, D a red-leaved shrub,
// K a rosette of blue-green ornamental cabbage among the chrysanthemums.
const beds=[
  [0,10.07,16.76,'TGDYYGDGT'], [0,31.27,38.43,'TYRWWKPMM'],
  [0,41.95,50.44,'RWMMYYPWTRR'], [0,53.01,62.77,'DGGTYTDDGGTYG'],
  [1,19.44,28.01,'GTDDGTYYGTD'], [1,30.69,38.43,'YPWRRWMMYY'],
  [1,41.95,54.06,'RWYPRKWRMMYYTPWRR'], [1,56.88,62.86,'TGDYGGTG'],
  [2,22.89,30.74,'TYKWRRWMMP'], [2,34.03,38.43,'GDTTG'],
  [2,41.95,51.36,'DGTGDTYYGKTDG'], [2,54.24,62.76,'WMMYYPWRRWK']
];
const flagstone=0xf9f1dc,steel=0xa3a69e;

function foliage(m,x,y,z,height,width,tile,r,n){
  const tint=tile===41?0xb2c6a1:0xd3b39d;
  const spin=r()*TAU;
  for(let j=0;j<n;j++){
    const theta=j*TAU/n+spin+.426*r(),s=Math.sin(theta),c=Math.cos(theta);
    const h=height*(.842+.328*r()),lean=(r()-.5)*.106;
    const start=m.tile.length;
    // Curve the spray across its full width. Rollover at both outside
    // corners leaves no tall, straight edge when viewed from a higher tier.
    for(let axis=0;axis<=2;axis++)for(let k=0;k<=4;k++){
      const t=axis*.5,v=k*.5-1;
      const side=width*(.331+.117*t)*v;
      const out=width*(.056+.271*t*t-.224*v*v*t);
      const p=[x+out*s+side*c,y-.048+h*t*(1.-.118*v*v+lean*v),z+out*c-side*s];
      const normal=unit([s+v*.484*c,.753+t*.642,c-v*.484*s]);
      m.v(p,normal,shade(tint,.852+t*.211+lean*v),k*.25,t,tile);
      const l=start+axis*5+k;
      if(axis&&k)m.idx.push(l-6,l-5,l,l-6,l,l-1)
    }
  }
}

function grass(plants,x,y,z,width,height,r,tawny){
  // The broader leaves shade the ground even beyond the range of
  // the much finer arching blades and seed-bearing stalks.
  sedge(plants.boughs,x,y,z,height*.964,width*1.118,r,22,tawny);
  plants.grass(x,y,z,width*.872,height,r()*TAU)
}

function planter(stone,plants,w,tier,left,right,palette){
  const f=flights[tier],width=right-left,depth=f.run*f.n-.114;
  const low=tier?flights[tier-1].top:topOfStairs;
  const x=(left+right)*.5,z=f.z+f.run*f.n*.5,y=f.top+.362;
  const seed=8256+Math.round(left*527.+right*631.);
  const r=random(seed),edgePlants=random(seed+189),b=plants.boughs;
  const roots=[];
  const rad=depth*.467,steps=Math.ceil((width-2*rad)/.432);
  for(let i=0;i<=steps;i++)w.circle(left+rad+(width-2*rad)*i/steps,z,rad,'planter');
  const n=palette.length,gap=(width-.694)/n,soil=y-.076;
  for(let i=0;i<n;i++){
    const kind=palette[i],u=left+.347+(i+.5)*gap+.08*(r()-.5);
    let v=z+(tier===2?.297:.139)*(r()-.5);
    // Two mapped hardwoods emerge through the elevated beds. Leave the
    // trunk flare open by easing the fine grasses to its outside edge.
    if((tier===1&&Math.abs(u-61.7)<.32)||(tier===2&&Math.abs(u-37.4)<.32))v=z+.266;
    roots.push([u,v,gap*(colors[kind]?.671:kind==='K'?.526:.419),kind==='T'||kind==='G']);
    if(colors[kind]){
      const radius=gap*(.551+.108*r());
      const height=radius*(.738+.244*r());
      plants.flower(u,soil,v,radius,height,r()*TAU,colors[kind],r);
      // Small tufts and a few uncut seed heads remain between the mounds.
      if(i%4===1)grass(plants,u-.333,soil,z-.209,.293,.314+.164*r(),edgePlants,true);
    }else if(kind==='K'){
      brassica(b,u,soil,v,.318+.086*r(),r);
      sedge(b,u-.217,soil,v+.054,.243,.428,edgePlants)
    }else if(kind==='T'||kind==='G'){
      const tawny=kind==='T';
      grass(plants,u,soil,v,gap*(.793+.162*r()),(tawny?.583:.348)+.126*r(),edgePlants,tawny);
    }else{
      const h=.632+.132*r();
      foliage(b,u,soil,v,h*.841,gap*1.228,75,r,3);
      redSpray(b,u,soil,v,h,gap,edgePlants);
      foliage(b,u-.073,soil,v+.014,.371,.651,41,r,2)
    }
    if(i%2){
      const side=(i+tier)%4===1?-1:1;
      const edge=depth*.5-.422;
      sedge(b,u-.298,soil,z+edge*side,.193+.105*edgePlants(),.401,edgePlants)
    }
    if(tier===2&&i%3===0){
      sedge(b,u+.112,soil,z+.359,.246+.104*edgePlants(),.491,edgePlants)
    }
  }
  stonePlanter(stone,b,x,z,y,width,depth,low-.121,seed+6713,roots)
}

// A thin central railing on the longer flights. The returned ends are
// clear of the public walking aisle, including the principal viewpoint.
function flightRail(m,w,x,index){
  const f=flights[index],run=f.run*f.n,a=f.z+.126,b=f.z+run-.141;
  const lo=w.altitude(x,a),hi=f.top;
  // A single bent tube runs up and back. Following the centreline
  // through the turns closes the old air gaps at the welded joints.
  const path=[],slope=(hi-lo)/(b-a);
  for(const [z,y,s] of [[b,hi,1],[a,lo,-1]]){
    m.cyl(x,y+.479,z,.024,1.004,steel,9,.024,5,false);
    m.cyl(x,y+.017,z,.072,.041,0x63665a,9,.072,5);
    m.cyl(x,y+.039,z,.047,.018,steel,9,.033,5,false);
    w.circle(x,z,.069,'railing');
    const h=y+.842+s*.156;
    path.push([z-s*.043,h-s*.043*slope],[z,h],[z+s*.041,h]);
    for(let j=0;j<=10;j++){
      const v=j*PI/10;
      path.push([z+s*(.183+.156*Math.sin(v)),y+.842+s*.156*Math.cos(v)])
    }
    path.push([z+s*.041,h-s*.312],[z,h-s*.312],[z-s*.043,h-s*(.312+.043*slope)])
  }
  const count=path.length,start=m.tile.length,sides=8;
  for(let j=0;j<count;j++){
    const [z,y]=path[j],prev=path[(j+count-1)%count],next=path[(j+1)%count];
    const dz=next[0]-prev[0],dy=next[1]-prev[1],L=Math.hypot(dz,dy);
    for(let i=0;i<sides;i++){
      const theta=TAU*i/sides,t=Math.sin(theta)/L;
      const n=[Math.cos(theta),dz*t,-dy*t];
      const p=[x+n[0]*.028,y+n[1]*.028,z+n[2]*.028];
      m.v(p,n,shade(steel,1.),i/sides,j/count,5);
      const l=start+j*sides,k=start+((j+1)%count)*sides,o=(i+1)%sides;
      m.idx.push(l+i,k+i,k+o,l+i,k+o,l+o)
    }
  }
}

// Low continuous seat walls in Alumni Park. Follow the surveyed endpoints
// in elevation as well as plan, with a joined stone cap over each segment.
function seatWalls(m,w){
  for(const [type,p] of w.walls){
    if(type!==0||p[0]<70||p[0]>141||p[1]>46)continue;
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],z=p[i-1],a=p[i]-x,b=p[i+1]-z,L=Math.hypot(a,b),n=Math.ceil(L/1.412);
      if(L<.017)continue;
      for(let j=0;j<n;j++){
        const u=x+a*j/n,v=z+b*j/n,X=u+a/n,Z=v+b/n;
        const y=w.altitude(u,v)+.486,Y=w.altitude(X,Z)+.486;
        m.at(u,0,v,Math.atan2(b,a));
        const len=L/n;
        for(const [width,top,low,co,tile] of [[.209,-.125,-.984,0xd5cbb5,46],[.249,0,-.127,flagstone,37]]){
          const pos=(s,d,t)=>[t?len-.001:.001,(t?Y:y)+d,s*width];
          for(const s of [-1,1]){
            m.quad(pos(s,low,0),pos(s,low,1),pos(s,top,1),pos(s,top,0),co,tile,len/1.389,(top-low)/1.389,0,0,[0,0,s]);
            const t=s<0?0:1;
            m.quad(pos(1,low,t),pos(-1,low,t),pos(-1,top,t),pos(1,top,t),co,tile,.385,(top-low)/1.389,0,0,[s,0,0])
          }
          m.quad(pos(1,top,0),pos(1,top,1),pos(-1,top,1),pos(-1,top,0),co,tile,len/1.329,.395)
        }
      }
    }
  }
  m.at()
}

export function garden(root,w,light,m){return finish(gardenSteps(root,w,light,m))}
export function* gardenSteps(root,w,light,m){
  const plants=new Planting(),stone=new Batch();
  m.at();
  for(const data of beds){
    planter(stone,plants,w,...data);
    yield
  }
  for(const [u,k] of [[18.933,0],[52.71,0],[17.996,1],[56.331,1],[22.057,2],[53.498,2]])flightRail(stone,w,u,k);
  seatWalls(m,w);
  dressStone(root,stone,light);
  yield;
  return yield* plants.grow(root,light)
}

