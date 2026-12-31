import {Batch,vec,plus,unit,cross,rgb,shade} from './mesh.js';
import {TAU} from './geo.js';

// A shoe and its pedal share a coordinate system. Local +Y runs from heel
// to toe, +Z through the instep towards the rider. Measurements below are
// in millimetres. The last is mirrored at the end for the left foot.
const platform=11,cleat=7,outsole=65;
export const cleatMount={
  inset:.005,ball:.115,stack:(outsole+cleat+platform)*.001
};
const rubber=6,satin=7,anodized=4;
const upper=20,tongue=21,lace=22,binding=23,keeper=24;
const cardinal=0xa51d2b,cream=0xf5f0e6,graphite=0x24252b;
const m3=p=>p.map(v=>v*.001);

// Heel to toe, centre shift across the last, half-width, top of the
// upper and bottom of the sole. The first metatarsal leads the others.
const profile=[
  [-68,0,2,-44,-62],[-65,0,15,6,-61],[-59,0,24,17,-62],
  [-51,0,32,19,-63],[-40,0,37,15,-64],[-37,0,38,14,-64],
  [-29,0,40,13,-63],[-16,0,42,11,-62],[0,0,43,10,-60],
  [16,0,44,15,-59],[29,0,45,18,-60],[37,0,45,19,-61],
  [41,0,45,19,-62],[51,.5,45,17,-63],[70,1,46,11,-64],
  [86,1,47,5,-65],[106,.5,49,-2,-65],[125,0,52,-8,-65],
  [144,-1,53,-13,-65],[161,-2,53,-16,-64],[177,-4,50,-18,-61],
  [189,-6,46,-19,-58],[201,-8,40,-20,-55],[211,-10,32,-21,-53],
  [218,-13,23,-23,-51],[222,-15,14,-26,-49],[224,-16,3,-29,-47]
];

function row(y){
  let i=0;
  while(i<profile.length-2&&profile[i+1][0]<y)i++;
  const a=profile[i],b=profile[i+1],f=(y-a[0])/(b[0]-a[0]);
  return a.map((k,j)=>k+f*(b[j]-k))
}
function height(x,[,c,w,top,base]){
  const u=(x-c)/w;
  return base+18+(top-base-18)*Math.pow(Math.max(0,1-u*u),.41)
}
const z=(x,y)=>height(x,row(y));
const tint=(color,f)=>f===1?rgb(color):shade(color,f);

// A small indexed grid used for both shaped panels and closed profiles.
// The closure is split only at the UV seam. Its normals remain continuous.
function grid(m,rows,columns,id,color,sample,loop=false){
  const first=m.tile.length,n=columns+1;
  const vertices=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++)vertices.push(sample(i,j));
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const k=i*n+j,cell=vertices[k],{p,uv=p}=cell;
    const l=j?k-1:loop?k+columns-1:k;
    const r=j<columns?k+1:loop?k-columns+1:k;
    const b=i?k-n:k,f=i<rows?k+n:k;
    const horizontal=vec(vertices[l].p,vertices[r].p);
    const vertical=vec(vertices[b].p,vertices[f].p);
    const normal=cell.n||unit(cross(horizontal,vertical));
    m.v(m3(p),normal,tint(cell.color||color,cell.shade??1),uv[0],uv[1],id);
    if(i&&j){
      const index=k+first;
      m.idx.push(index-n-1,index-n,index,index-n-1,index,index-1)
    }
  }
}

function shell(m){
  const hole=y=>35.7*Math.sqrt(Math.max(0,1-((y-.5)/40.5)**2));
  // The two quarters wrap around a real ankle opening. Elsewhere they
  // meet on a smooth shared centre line. Give the heel a darker counter.
  for(const s of [-1,1]){
    grid(m,profile.length-1,7,upper,cream,(i,j)=>{
      const r=profile[i],[y,c,w]=r;
      const start=hole(y)?Math.asin((s*hole(y)-c)/w):0;
      const edge=s*Math.PI/2;
      const t=s<0?1-j/7:j/7;
      const x=c+w*Math.sin(start+(edge-start)*t);
      const atCentre=t===0&&!hole(y);
      const n=atCentre?unit([z(x-.5,y)-z(x+.5,y),z(x,y-.5)-z(x,y+.5),1]):null;
      return {p:[x,y,height(x,r)],n,shade:1-.125*t*t-.14*(1-t)*hole(y)/35.7}
    })
  }

  // Carbon composite sole, a slim natural-colour welt and the rolled
  // edge of the upper. The forefoot stays level against the cleat.
  const border=profile.map(row=>[row,1]).concat(profile.map(row=>[row,-1]).reverse());
  function band(levels,color,id){
    grid(m,levels.length-1,border.length,id,color,(i,j)=>{
      const [[y,c,w,,base],s]=border[j%border.length];
      const [lift,r,tone]=levels[i];
      const x=c+s*r*w;
      return {p:[x,y,base+lift],uv:[y,lift],shade:tone}
    },true)
  }
  band([[0,.937,.56],[2,.992,.81],[6,1,1],[8,.99,.81]],graphite,rubber);
  band([[8,.99,.65],[10,1,.93],[13,1.006,1],[18,1,.86]],0xd4cbc0,binding);
  const end=(r,s)=>m3([r[1]+s*.937*r[2],r[0],r[4]]);
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i];
    m.quad(end(a,-1),end(b,-1),end(b,1),end(a,1),0x18191e,rubber)
  }

  // Bound ankle lip and a recessed lining. The knit sock enters beneath
  // the rolled edge, including at the most flexed point of the stroke.
  const ys=profile.filter(r=>r[0]>=-40&&r[0]<=41).map(r=>r[0]);
  const loop=ys.map(y=>[hole(y),y]).concat(ys.slice(1,-1).reverse().map(y=>[-hole(y),y]));
  const lip=[[5.5,-1,.48],[4,2,.8],[1.4,4.5,1],[-2,4,.83],[-4,-.6,.37],[-4,-49,.11]];
  grid(m,lip.length-1,loop.length,binding,cardinal,(i,j)=>{
    const [x,y]=loop[j%loop.length],[r,h,shade]=lip[i];
    const X=x+r*x/35.7,Y=y+r*(y-.5)/40.5;
    return {p:[X,Y,z(X,Y)+h],uv:[j*14,r+h],shade}
  },true);
  const lining=i=>[.038*Math.cos(i*TAU/14),.042*Math.sin(i*TAU/14),-.022];
  for(let i=0;i<14;i++)m.tri([0,0,-.022],lining(i),lining(i+1),0x19151a,rubber)
}

function fasten(m){
  // Raised knit tongue with a padded top behind the lace keeper.
  const tongueRows=[
    [32,9,1.4],[37,16,4.5],[45,19,3.3],[57,20,2.3],[73,19,2],
    [90,18,1.9],[106,17,2],[123,16,1.8],[141,15,1.5],[149,13,.25],[154,10,-1]
  ];
  grid(m,tongueRows.length-1,6,tongue,0x43464a,(i,j)=>{
    const [y,w,r]=tongueRows[i],u=j/3-1,x=u*w;
    return {p:[x,y,z(x,y)+r-2.1*u*u],shade:1-.34*u*u}
  });

  // A woven flat lace follows the curved vamp between staggered eyelets.
  // Alternate the over/under crossings, tuck both ends under an elastic
  // band and leave the toe end threaded straight across.
  const hole=(s,i)=>[s*(23-1.12*i),53+18*i];
  function span(from,to,over){
    const d=[to[0]-from[0],to[1]-from[1]];
    const len=Math.hypot(...d),dx=d[1]/len,dy=-d[0]/len;
    grid(m,6,6,lace,0xeee8d9,(i,j)=>{
      const t=i/6,a=j*TAU/6,across=2.53*Math.sin(a);
      const x=from[0]+d[0]*t+dx*across,y=from[1]+d[1]*t+dy*across;
      const rise=Math.sin(Math.PI*t);
      const crown=3.58*rise+(over?2.97*rise**4:0);
      const h=z(x,y)+crown+1.02*Math.cos(a)-.51+1.01*rise;
      return {p:[x,y,h],uv:[j*2.1,t*len],shade:.51+.29*rise+.195*Math.cos(a)}
    },true)
  }
  for(let i=0;i<5;i++)for(const s of [-1,1]){
    span(hole(s,i),hole(-s,i+1),s===(i%2?-1:1))
  }
  span(hole(-1,5),hole(1,5),false);
  // Keeper and the two tucked ends at its edges.
  for(const s of [-1,1])span(hole(s,0),[s*4,42],false);
  const edges=[-26,-22,-16,-8,0,8,16,22,26];
  grid(m,3,edges.length-1,keeper,cardinal,(i,j)=>{
    const x=edges[j],y=38+i*4+.0036*x*x;
    const h=7.52-8.3*(Math.abs(x)/26)**4;
    return {p:[x,y,z(x,y)+h],shade:.76+.23*Math.cos(x*.069)}
  })
}

export function buildFoot(s){
  const m=new Batch();
  shell(m);fasten(m);
  const {inset,ball,stack}=cleatMount;
  // The cleat is mounted slightly inboard. Its lower face is coplanar
  // with the pedal deck when seated, without sinking into the spindle.
  m.box(-inset,ball,-stack+.001*(platform+cleat/2),.047,.049,.001*cleat,graphite,anodized);
  if(s<0){
    for(let k=0;k<m.pos.length;k+=3){m.pos[k]*=-1;m.ns[k]*=-1}
    for(let i=0;i<m.idx.length;i+=3){
      const j=m.idx[i+1];m.idx[i+1]=m.idx[i+2];m.idx[i+2]=j
    }
  }
  return m.geometry()
}

export function buildPedal(){
  const m=new Batch();
  const deck=[[-29,-38],[29,-38],[49,-27],[53,-10],[53,10],[46,29],
    [24,38],[-24,38],[-46,29],[-53,10],[-53,-10],[-49,-27]];
  const shape=[[.865,-9,.49],[1,-4,.74],[1,5,1],[.914,platform,.69]];
  grid(m,3,deck.length,anodized,0x414348,(i,j)=>{
    const [x,y]=deck[j%deck.length],[r,h,shade]=shape[i];
    return {p:[r*x,r*y,h],shade}
  },true);
  for(const i of [0,3]){
    const [r,h]=shape[i];
    const at=j=>m3([deck[j][0]*r,deck[j][1]*r,h]);
    for(let j=2;j<deck.length;j++)m.tri(at(0),at(i?j-1:j),at(i?j:j-1),graphite,rubber)
  }
  m.tube([-.054,0,0],[.054,0,0],.009,.009,0x9fa2a1,10,satin,1,true);
  for(const s of [-1,1]){
    // Exposed cheeks sit just inside the crank-end bosses. Recessed
    // fasteners retain the binding and stay clear of the sole.
    m.box(s*.048,0,.008,.006,.033,.004,0x565554,satin);
    for(const y of [-.014,.014]){
      m.tube([s*.046,y,.01],[s*.046,y,.013],.0032,.0027,0xbeb9ae,6,satin,1,true)
    }
    m.box(0,s*.028,.0125,.041,.006,.007,0x696b6a,satin);
    m.box(0,s*.03,.010,.047,.007,.005,0x26292c,anodized)
  }
  return m.geometry()
}
