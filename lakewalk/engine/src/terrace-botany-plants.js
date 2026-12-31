// Garden mums, autumn grasses, ornamental cabbage. The dimensions here are
// relative to one crown. Root positions and colours vary across the beds.
// https://union.wisc.edu/sites/default/files/image/2025-05/Fall2020Terrace.jpg
// https://news.wisc.edu/content/uploads/2026/11/Fall-central-campus-2026-10-23AD-3424.jpg
import {PI,TAU,random} from './geo.js';
import {Batch,cross,unit,plus,shade,rgb} from './mesh.js';

const up=[0,1,0],golden=2.39996323;
const radial=(a,r,h)=>[r*Math.cos(a),h,r*Math.sin(a)];
const rotate=(u,v,t)=>plus(u.map(x=>x*Math.cos(t)),v,Math.sin(t));
const blend=(a,b,t)=>a.map((c,i)=>c*(1-t)+b[i]*t);

// An individual ray flower is a cupped corolla rising from the end of a
// shoot. Fit the outer whorl around the pollen disk, then fold alternate
// parts down. Even seen edge-on the head occupies space and has a back.
function blossom(m,p,n,r,angle,tint,lod){
  const a=unit(cross(n,Math.abs(n[1])>.97?[1,0,0]:up)),b=cross(n,a);
  const u=rotate(a,b,angle),v=cross(n,u),start=m.tile.length;
  const tile=(lod===2?73:72)+Math.floor(4*angle/TAU)/16;
  if(lod===2){
    // One triangle contains the head out past the middle planting row.
    // The outer edge of the flower is clipped to a disk in the shader.
    for(let k=0;k<3;k++){
      const theta=TAU*k/3,dir=rotate(u,v,theta);
      const q=plus(plus(p,dir,1.92*r),n,.127*r);
      m.v(q,unit(plus(n,dir,1.696)),shade(tint,.974),
        .5+.968*Math.cos(theta),.5+.968*Math.sin(theta),tile);
    }
    m.idx.push(start,start+1,start+2);
    return
  }
  m.v(plus(p,n,.239*r),n,shade(tint,.916),.5,.5,tile);
  if(lod){
    // Retain the raised centre after the folded edges recede.
    for(let i=0;i<4;i++){
      const x=i<2?-1:1,y=i===0||i===3?-1:1;
      const dir=plus(u.map(q=>q*x),v,y);
      m.v(plus(plus(p,dir,r),n,-.157*r),unit(plus(n,dir,.571)),tint,.5+.5*x,.5+.5*y,tile);
      m.idx.push(start,start+1+(i+1)%4,start+1+i)
    }
    return
  }
  const count=6;
  for(let j=0;j<count;j++){
    const theta=TAU*j/count,dir=rotate(u,v,theta);
    const cos=.5*Math.cos(theta),sin=.5*Math.sin(theta);
    const loc=(out,h)=>plus(plus(p,dir,r*out),n,h*r);
    const down=(j%2?.143:-.093)+.127*Math.sin(angle+j*4.13);
    m.v(loc(.562,.329+down*.619),unit(plus(n,dir,.257)),tint,.5+cos*.561,.5+sin*.561,tile);
    m.v(loc(1.148,-.091+down),unit(plus(n,dir,1.247)),shade(tint,.936+.428*down),.5+cos*1.127,.5+sin*1.127,tile);
    const i=start+1+2*j,k=start+1+2*((j+1)%count);
    m.idx.push(start,i,k,i,i+1,k+1,i,k+1,k)
  }
  // Below the ray florets the sepals cup the underside. Connect the centre
  // of the whorl to the stalk even for a very low view from the next tier.
  const base=m.tile.length,sepals=3;
  m.v(plus(p,n,-.52*r),n,rgb(0x617035),.5,0,-1);
  for(let j=0;j<sepals;j++){
    const dir=rotate(u,v,TAU*j/sepals),end=plus(plus(p,dir,.457*r),n,.281*r);
    m.v(end,unit(plus(dir,n,-.138)),rgb(0x718643),j/sepals,1,-1);
    m.idx.push(base,base+1+j,base+1+(j+1)%sepals)
  }
}

// Pinnate dark leaves on a bent, tapered flower stalk. The central ridge
// runs from the stem to the leaf tip, with lobes alternating on each side.
function shoot(m,p,normal,direction,size,r){
  const a=plus(plus(p,normal,-size*.329),up,-size*.017);
  const b=plus(plus(a,direction,-.123),up,-.202);
  const side=cross(up,direction);
  const k=m.tile.length;
  const color=0x73713e;
  m.v(plus(b,side,-.009),direction,shade(color,.651),0,0,0);
  m.v(plus(b,side,.009),direction,shade(color,.732),1,0,0);
  m.v(plus(a,side,.006),direction,shade(color,.925),1,1,0);
  m.v(plus(a,side,-.006),direction,rgb(color),0,1,0);
  m.idx.push(k,k+1,k+2,k,k+2,k+3);
  if(r()<.286)return;
  const main=rotate(direction,side,(r()-.5)*2.618),across=cross(up,main);
  const origin=blend(b,a,.243+.299*r()),extent=.138+r()*.112;
  const tip=plus(plus(origin,main,extent),up,(r()-.482)*.218);
  const fold=plus(blend(origin,tip,.578),up,.069);
  const green=shade(r()<.375?0x516629:0x304622,.662+.382*r());
  for(const sign of [-1,1]){
    const ridge=plus(fold,across,sign*extent*.296);
    const edge=plus(ridge,up,-.038);
    const notch=plus(plus(edge,main,.059),across,-sign*.021);
    const k=m.tile.length;
    const n=unit(plus(up,across,.657*sign));
    m.v(origin,direction,shade(green,.671),.5,0,1);
    m.v(edge,n,green,sign<0?0:1,.494,1);
    m.v(fold,up,shade(green,1.115),.5,.58,1);
    m.v(notch,n,green,sign<0?.157:.843,.781,1);
    m.v(tip,direction,shade(green,.895),.5,1,1);
    m.idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
}

// A bent, leafy core behind the flowering stems, with an irregular plan
// and a closed top. Unlike crossed shrubs it can be seen directly overhead
// from the landing without exposing any of its inner planes.
function crownLeaves(m,lod){
  const distant=lod===3;
  const count=lod===0?16:lod===1?12:8,rows=distant?3:lod===2?4:5;
  const start=m.tile.length;
  for(let i=0;i<=rows;i++){
    const t=i/rows;
    const phase=(t-.18)*1.916;
    const height=i===0?-.163:.193+(distant?.807:.633)*Math.sin(phase);
    const reach=i===0?.524:(distant?.997:.805)*Math.cos(phase);
    for(let j=0;j<=count;j++){
      const a=TAU*j/count,crinkle=.053*Math.sin(5*a+t*3.153);
      const p=radial(a,i===rows?.003:reach+crinkle,height+.037*(1.-t)*Math.sin(3*a));
      const n=unit(radial(a,1.-t*t,.082+t));
      const col=shade(0xacc3a8,.61+.381*t+.074*Math.cos(7*a));
      if(distant)m.v(p,n,shade(0xffffff,.684+.36*t),j*4/count+.117,1.45*t+.226,6);
      else m.v(p,n,col,j/count,t,5);
      if(i&&j){
        const k=start+i*(count+1)+j;
        m.idx.push(k-count-2,k-1,k,k-count-2,k,k-count-1)
      }
    }
  }
}

function button(m,p,n,u,v,h){
  const start=m.tile.length,count=5;
  const foot=plus(p,n,-h*.932);
  m.v(foot,n,shade(0x414a26,.839),.5,0,-3);
  for(let j=0;j<count;j++){
    const dir=rotate(u,v,j*TAU/count);
    const q=plus(p,dir,h*.839),t=plus(plus(p,n,h*.543),dir,h*.521);
    m.v(q,dir,shade(0x879356,.824+.18*Math.cos(2*j)),j/count,.497,-3);
    m.v(t,unit(plus(dir,n,1.24)),shade(0x859356,1.063),j/count,.567,-3);
    const i=start+1+2*j,k=start+1+2*((j+1)%count);
    m.idx.push(start,i,k,i,i+1,k,i+1,k+1,k);
  }
  // A partly exposed, coloured tip just within the curved sepals.
  const b=m.tile.length;
  m.v(plus(p,n,.816*h),n,rgb(0xe7ab64),.5,.5,-2);
  for(let j=0;j<count;j++){
    const dir=rotate(u,v,j*TAU/count);
    m.v(plus(plus(p,n,h*.534),dir,h*.519),unit(plus(n,dir,.662)),rgb(0xc99162),0,1,-2);
    m.idx.push(b,b+1+j,b+1+(j+1)%count)
  }
}

export function chrysanthemum(lod){
  const m=new Batch(),r=random(22516),stem=random(342);
  crownLeaves(m,lod);
  if(lod===3)return m.geometry();
  const count=127;
  for(let i=0;i<count;i++){
    const angle=i*golden+.492*r(),twist=r()*TAU;
    const y=1.-(i+.163+.821*r())/count;
    const reach=Math.sqrt(1.-y*y);
    const density=.881+.153*r()+.032*Math.sin(3*angle+y);
    const a=radial(angle,1,0);
    const center=radial(angle,reach*density,
      .263+y*.673+.038*Math.sin(3*angle+4*y)+.203*(r()-.482));
    const normal=unit(radial(angle+.623*(r()-.5),.943*reach,.395+y*.756+.713*(r()-.5)));
    const diameter=.159+.114*r();
    const color=shade([1,.872+.19*r(),.802+.259*r()],(.726+.379*r())*(.888+y*.172));
    if(!lod)shoot(m,center,normal,a,diameter*.5,stem);
    blossom(m,center,normal,diameter*.5,twist,color,lod)
  }
  if(lod===0){
    // A few taller stems with buttons still tucked into their green calyx.
    for(let i=0;i<9;i++){
      const a=i*golden+1.53,reach=.27+r()*.71;
      const y=.876-Math.pow(reach,3)*.447+.198*r();
      const p=radial(a,reach,y),n=unit(radial(a,.526,1));
      const u=cross(radial(a,1,0),up),v=cross(n,u);
      const h=.021+.019*r();
      shoot(m,p,n,radial(a,1,0),h,stem);
      button(m,p,n,u,v,h)
    }
  }
  return m.geometry()
}

// Narrow blades with curved spines. A flattened arc puts the long outer
// leaves over the retaining stone. Shorter tips turn up among the plumes.
export function switchgrass(){
  const m=new Batch(),r=random(67105);
  for(let j=0;j<55;j++){
    const theta=j*golden+.912*r(),f=j/55;
    const span=.125+.461*f+.091*r(),h=.657-.176*f+.231*r();
    const start=.024+.184*f,width=.009+.023*r();
    const col=r()<.342?0x899033:r()<.502?0xe4ad57:0xaa713b;
    const c=shade(col,.728+.448*r());
    const tip=theta+.703*(r()-.5),k=m.tile.length;
    for(let i=0;i<=4;i++){
      const t=i/4,angle=theta*(1-t)+tip*t;
      const p=radial(angle,start+span*t*t,h*t*(1.-t*t*.91*f)-.042);
      const side=radial(angle+PI/2,width*(1.-t),0);
      const n=unit(radial(angle,-1+t*1.554*f,.431+t*.779));
      const color=shade(c,.438+.673*Math.sqrt(t));
      m.v(plus(p,side),n,color,1,t,2);
      if(i<4)m.v(plus(p,side,-1),n,shade(color,.792),0,t,2);
      if(!i)continue;
      const l=k+(i-1)*2;
      m.idx.push(l,l+1,l+2);
      if(i<4)m.idx.push(l+1,l+2,l+3)
    }
  }
  for(let i=0;i<7;i++){
    const phi=i*golden+.426,a=.123+r()*.19,h=.846+.26*r();
    const A=radial(phi,.051,-.023),B=radial(phi,a,h*.684),C=radial(phi,a*1.668,h);
    const s=radial(phi+PI/2,.0063,0),c=0xb58743;
    m.quad(plus(A,s),plus(A,s,-1),plus(B,s,-1),plus(B,s),c);
    m.tri(plus(B,s),plus(B,s,-1),C,c);
    // Alternate slender, luminous awns around an arched stalk.
    for(let j=0;j<9;j++){
      const t=j/11,n=phi+j*2.34;
      const a=blend(B,C,t),side=radial(n+.84,.012*(1.-.52*t),0);
      const d=plus(a,radial(n,.038*(1.-t),.051+.038*r()));
      const wid=blend(a,d,.386);
      m.quad(a,plus(wid,side),d,plus(wid,side,-1),shade(0xf5d893,.739+.296*r()),3,1,1,0,0,unit(radial(n,.872,.522)))
    }
  }
  return m.geometry()
}

// The small, low clumps framing each bank of blooms are visible almost
// directly from above. Each leaf makes its own arc from the same plug.
export function sedge(m,x,y,z,height,width,r,count=9,bronze=false){
  const start=r()*TAU;
  for(let i=0;i<count;i++){
    const f=i/count,a=start+i*golden+.686*r();
    const spread=width*(.097+.387*f+.117*r());
    const length=height*(.524+.456*r());
    const side=radial(a+PI*.5,.007+.014*r(),0);
    const at=(t,s)=>plus(plus([x,y-.051,z],
      radial(a,spread*(.071+t*t),length*t*(1.-t*t*f*.787))),side,s);
    const normal=unit(radial(a,-1.+f*1.116,.317+f));
    const base=bronze?(i%3?0xbc873e:0x90713b):(i%3?0x576e23:0x939938);
    const color=shade(base,.683+.432*r());
    const k=m.tile.length;
    m.v(at(0,-.294),normal,shade(color,.517),0,0,2);
    m.v(at(0,.294),normal,shade(color,.682),1,0,2);
    m.v(at(.578,-1.),normal,shade(color,.827),0,.578,2);
    m.v(at(.578,1.),normal,color,1,.578,2);
    m.v(at(1,0),up,shade(color,1.309),.5,1,2);
    m.idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
  }
}

// Opposite leaves line the red autumn sprays. Keep the twigs visible
// above the overlapping garden foliage, especially along the outer edge.
export function redSpray(m,x,y,z,height,width,r){
  const start=r()*TAU,root=[x,y-.062,z];
  for(let i=0;i<9;i++){
    const f=i/9,a=start+i*golden+.563*r();
    const arm=width*(.136+.286*f+.104*r());
    const length=height*(.971-.31*f+.183*r());
    const tangent=radial(a+PI/2,1,0);
    const top=plus(root,radial(a,arm,length));
    const q=plus(root,radial(a,.036,0));
    m.quad(plus(q,tangent,.006),plus(q,tangent,-.006),
      plus(top,tangent,-.0017),plus(top,tangent,.0017),
      0x6e432b,0,1,1,0,0,unit(radial(a,1,.19)));
    const colors=[0xb43621,0xe0512c,0xaa4926,0xf67a24,0x8e521f,0xaa2f1e];
    for(let j=0;j<6;j++){
      const t=.457+.101*j;
      const p=blend(q,top,t);
      const angle=a+(j%2?1:-1)*(.276+r()*1.416);
      const side=radial(angle+PI/2,1,0);
      const spread=.096+r()*.086;
      const dir=radial(angle,spread,(t-.65)*.127+.154*(r()-.493));
      const leaf=shade(colors[Math.floor(colors.length*r())],(.634+.421*r())*(.392+.693*t));
      const center=plus(plus(p,dir,.51),up,.039);
      const n=unit(radial(angle,-dir[1],spread));
      const k=m.tile.length;
      m.v(p,n,shade(leaf,.644),.5,0,1);
      m.v(center,n,shade(leaf,1.082),.5,.51,1);
      m.v(plus(p,dir),n,shade(leaf,.964),.5,1,1);
      for(const s of [-1,1]){
        const slant=unit(plus(n,side,s*.621)),j=m.tile.length;
        const edge=(f,v)=>plus(plus(plus(p,dir,f),side,s*spread*v),up,.011+.023*r());
        m.v(edge(.31,.219),slant,leaf,s<0?.039:.961,.31,1);
        m.v(edge(.667,.207),slant,shade(leaf,1.101),s<0?.074:.926,.667,1);
        m.idx.push(k,j,k+1,k+1,j,j+1,k+1,j+1,k+2)
      }
    }
  }
}

// A low fluted brassica photographed between clumps of autumn colour.
// Successive scalloped leaves overlap, from dusty outer green to a pale
// ribbed centre. Curl and the change in angle are part of the geometry.
export function brassica(m,x,y,z,radius,r){
  const offset=r()*TAU;
  for(let i=0;i<18;i++){
    const f=i/18,theta=offset+i*golden;
    const color=shade(i>13?0xcdd0ac:i>8?0x76937a:0x526f5d,.774+.23*r());
    const len=radius*(.824+.251*r());
    const outward=.948-.904*f,peak=.463+.354*f;
    const axis=radial(theta,1,0),side=radial(theta+PI/2,1,0),start=m.tile.length;
    const origin=[x,y-.044,z];
    for(let j=0;j<=5;j++){
      const v=j/5,half=(.052+.374*(1.-f*.537)*Math.pow(Math.sin(v*3.018),.669));
      for(let k=-2;k<=2;k++){
        const s=k*.5,t=v*(1.-.094*s*s*v);
        const spread=t*outward+.107*Math.sin(3.46*t)+.045;
        const height=peak*t+.234*Math.sin((1.32-.564*f)*PI*t);
        const cup=s*s*(.146+.115*Math.sin(12.61*t+theta+3.*k))*v;
        const edge=half*s*(1.-.103*v+.144*(r()-.524));
        const p=plus(plus(plus(origin,axis,spread*len),side,edge*len),up,(height+cup)*len);
        const n=unit(plus(plus(up,axis,outward*(t-.393)-f),side,-s*(.512+1.294*cup)));
        const tint=shade(color,.479+.584*Math.sqrt(v)+(k?.0:.076));
        m.v(p,n,tint,(s+1)*.5,v,4);
        if(!j||k===-2)continue;
        const i=start+j*5+k+2;
        m.idx.push(i-6,i-1,i,i-6,i,i-5)
      }
    }
  }
}
