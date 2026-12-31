import {pi,turn,sides,row} from './rathskeller-plan.js';
import {shade,oak,porcelain,pewter,ceramic} from './rathskeller-frame.js';
import {random} from './geo.js';

// Varied stoneware, pewter and glazed steins. A continuous cylindrical
// unwrap carries the small painted medallions clear around the handle.
function stein(m,rng){
  const ceramicBody=rng()>.138,v=rng(),h=.149+.156*v,r=.041+.02*rng()+.013*v;
  const lip=r*(.744+.187*rng()),lid=rng()>.327;
  const tones=[0xd8c08c,0x8c7055,0xdac99c,0xddd0a4,0xb3bcb7,0x75878a,0xd5bd89,0xe5d7b9];
  const c=ceramicBody?tones[Math.floor(rng()*tones.length)]:0x9e9278;
  const tag=rng()*8|0;
  const p=(y,R,t)=>[R*Math.sin(t),y,R*Math.cos(t)];
  const n=t=>[Math.sin(t),.068,Math.cos(t)];
  for(let j=0;j<7;j++){
    const a=j*turn/7,b=(j+1)*turn/7;
    m.quad(p(0,r,a),p(0,r,b),p(h,lip,b),p(h,lip,a),c,ceramicBody?porcelain:pewter,
      [j/7,tag,1/7,.999],[n(a),n(b),n(b),n(a)])
  }
  if(lid){
    m.lathe(0,0,[[h-.002,lip*1.084],[h+.027,lip*.722],[h+.073,.001]],0xafa389,pewter,7)
  }else{
    m.lathe(0,0,[[h,lip],[h,0]],0x38281b,ceramic,7)
  }
  const C=shade(c,.864);
  const shape=[[r*.84,h*.261],[r*1.45,h*.29],[r*1.626,h*.73],[lip*.935,h*.811]];
  for(let j=1;j<shape.length;j++){
    m.rod([...shape[j-1],0],[...shape[j],0],.009,C,ceramicBody?ceramic:pewter,4)
  }
}
function collection(m,x,y,z,w,seed,rail=true){
  const r=random(seed);
  if(rail){
    m.box(x,y-.027,z-.047,w,.063,.253,0x875331,oak);
    for(const s of sides)m.box(x+s*w*.36,y-.093,z-.046,.084,.172,.139,0x673720,oak)
  }
  const n=Math.floor(w/.191);
  for(let i=0;i<n;i++){
    if(r()<.061)continue;
    m.at(x+((i+.5)/n-.5)*w,y+.004,z-r()*.042,r()*2.36-.988,()=>stein(m,r))
  }
}

export function collections(m){
  m.batch('Rathskeller steins');
  for(const s of sides)m.side(s*8.663,0,s*pi/2,()=>{
    for(let i=0;i<3;i++){
      const x=(row[i]+row[i+1])*.5*s;
      collection(m,x,3.285,.657,row[i+1]-row[i]-.843,51+i+s*4,false);
      m.lamp(x,3.379,.754,.41,0xffd17b,.134,0,1.684)
    }
  });
  m.batch('Stiftskeller steins');
  m.side(-17.383,0,-pi/2,()=>{
    collection(m,-1.359,2.622,.151,2.739,611);
    collection(m,.693,2.411,.139,.976,622);
    m.lamp(-1.317,2.831,.311,.324,0xffce85,.161,0,2.788)
  });
  m.along(-17.383,-1.345,-9.151,-1.773,()=>{
    for(const [i,x,w] of [[0,-3.553,.958],[1,-1.266,.903],[2,1.016,.856],[3,3.462,1.028]]){
      collection(m,x,2.542,.19,w,67+i)
    }
  });
  m.side(-9.151,0,pi/2,()=>{
    collection(m,1.57,2.654,.181,2.526,719,false);
    collection(m,11.754,2.654,.181,2.526,733,false)
  })
}
