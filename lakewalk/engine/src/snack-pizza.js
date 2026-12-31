import {Surface as S,bead,ease,flake,grain,mix,strand,surface,tau} from './snack-geometry.js';
import {macaroni} from './snack-sides.js';
import {herb,chunk} from './snack-garnish.js';
import {grip} from './snack-hand.js';
const {abs,sin,cos,PI,sqrt,pow,max,min}=Math;

const length=173.717;
const width=f=>72.33*(1-f)+.751;
const center=f=>-4.296*f-3.617*sin(f*2.798);
const crustEdge=x=>-9.771+.0014*x*x;
const cuts=[.001,.421,.643,.824,1.];
// The slice separates along the same curved tooth marks as the new
// strand-covered face. The unbroken slice still has one smooth top.
function torn(f,q){
  if(f<.2||f>.91||abs(q)>=1)return f;
  const x=q*width(f),arc=sqrt(1.-q*q);
  return f-arc*(.044+.024*cos(.187*x+.844)+.012*sin(.44*x+2.41*f)+.006*sin(.93*x))
}
function portion(x,t){
  let k=1;
  while(k<4&&t>torn(cuts[k],(x-center(cuts[k]))/width(cuts[k])))k++;
  return k
}
function plane(x,f){
  const y=mix(crustEdge(x),length,f);
  return [x,y,-.046*y+.00161*x*x-11.78*f**5+1.728*sin(f*6.261+.026*x)]
}
function top(x,f){
  const p=plane(x,f);
  return p[2]+8.317+1.929*grain(x*.13,f*24.13,.478)
}
function finish(x,f,y,q){
  const oil=grain(x*.182,y*.179,1.361),edge=ease(.942,1,abs(q));
  return top(x,f)-edge*.932+.477*oil
}
function section(m,a,b,flavor,gate){
  // Keep the same vertices at either side of a bite boundary. The
  // exposed face then meets both the crumb and topping without a crack.
  const rows=gate===1?13:6,cols=21;
  const red=flavor==='hearth'||flavor==='buffalo';
  const base=flavor==='spinach'?0xdbce78:red?0xf0b251:0xffbd43;
  // A ragged, browned raft of cheese over sauce and an aerated crumb.
  surface(m,rows,cols,base,S.cheese,(u,v)=>{
    const q=u*2-1,f=mix(torn(a,q),torn(b,q),v),x=center(f)+width(f)*q;
    const y=plane(x,f)[1];
    const oil=grain(x*.182,y*.179,1.361);
    const edge=ease(.942,1,abs(q));
    return [x,y,finish(x,f,y,q),.968+.112*oil-.11*edge,x,y]
  },false,true);
  surface(m,rows,cols,0xc57d30,S.bread,(u,v)=>{
    const q=u*2-1,f=mix(torn(a,q),torn(b,q),v),x=center(f)+q*width(f);
    const p=plane(x,f);p[2]-=3.17;return p
  },false);
  for(const s of [-1,1]){
    // Every exposed layer shares its samples on both sides of a seam.
    // At the edge the melted cheese curls back under the toasted top.
    const side=layer=>(u,v)=>{
      const f=mix(a,b,u),x=center(f)+s*width(f),p=plane(x,f),h=finish(x,f,p[1],s);
      const melt=grain(.137*x,.217*p[1],1.241);
      const cut=2.711+.743*melt+.313*sin(.41*p[1]);
      const sauce=Math.min(h-p[2]-.641,cut+.917+.253*melt);
      const t=[-3.17,cut,sauce,sauce+.292,h-p[2]];
      const z=p[2]+mix(t[layer],t[layer+1],v);
      const curled=.881+.692*melt;
      const edge=[0,.213,curled*.481,curled,0];
      return [x+s*mix(edge[layer],edge[layer+1],v),p[1],z,.924+.061*v+.138*melt,p[1],z]
    };
    surface(m,1,rows,0xe0a353,S.inside,side(0),false,s===1);
    surface(m,1,rows,red?0xc44618:0xdc8714,S.sauce,side(1),false,s===1);
    surface(m,1,rows,0xfdf0cb,S.cheese,side(2),false,s===1);
    surface(m,1,rows,base,S.cheese,side(3),false,s===1)
  }
  // A browned blister or a fleck of seasoning can land at a cut edge.
  for(let i=0;i<(gate===1?41:16);i++){
    const q=m.random(-.934,.941),f=m.random(torn(a,q),torn(b,q)),x=center(f)+q*width(f),p=plane(x,f);
    const scale=min(m.random(.72,2.711),width(f)*.5);
    flake(m,[x,p[1],top(x,f)+.111],[0,0,1],scale,scale*.684,.494,m.random(0,tau),
      m.pick([0xbf5715,0xa83d0a,0xce7317,0xe49824,0xf3d46f]),S.char)
  }
}
function endFace(m,t,bitten){
  surface(m,5,21,bitten?0xffdc9a:0xcb7b2a,S.inside,(u,v)=>{
    const q=u*2-1,f=torn(t,q),x=center(f)+q*width(f),[,y,h]=plane(x,f);
    const tooth=bitten?1.978*(sin(u*6*PI)*.66+.421*grain(x,v*3,9.477)):0.;
    const z=mix(h-3.17,finish(x,f,y,q),v);
    return [x,y+tooth*sin(v*PI),z,.864+.135*v,x,z]
  },false);
  if(!bitten)return;
  for(let k=0;k<8;k++){
    const q=m.random(-.81,.843),f=torn(t,q),x=center(f)+q*width(f);
    const y=plane(x,f)[1],z=top(x,f)-1.387;
    const d=m.random(1.73,5.712);
    strand(m,[[x,y-2.86,z,1.42],[x-.082,y+1.084,z-.691,1.052],[x+1.29,y+d,z-2.271,.273]],
      0xf7c661,S.cheese,5)
  }
}

function blisters(m){
  // Small cream-colored islands with browned, bubbled edges fill the
  // spaces between the tubes of pasta, chicken and herbs.
  for(let k=0;k<26;k++){
    const f=m.random(.063,.949),x=center(f)+width(f)*m.random(-.89,.891);
    const [,y]=plane(x,f),w=min(width(f)*.61,m.random(1.927,5.419));
    const gate=portion(x,f);
    const color=m.pick([0xf6dfa1,0xf9e1a1,0xeba64b,0xe49929,0xffdc92,0xe59639]);
    m.when(gate,()=>{
      bead(m,[x,y,top(x,f)-.514],[w,w*.834,1.411],color,S.cheese,7,4,
        (p,u,v,z)=>{p[2]+=.63*sin(3.149*u+1.719*v);p[3]=.972+.101*z;return p})
    })
  }
}

function cornicione(m){
  // The rim follows a shallow arc. Larger gas pockets lift individual
  // parts of the crust. A thin toasted skin collects near the high spots.
  const crust=(q,a)=>{
    const s=2*q-1,x=s*74.681;
    const b=pow(max(.00001,1-s**8),.314);
    const field=grain(.105*x,1.828*cos(a),2.473*sin(a));
    const r=(1.+.184*field+.083*cos(.216*x))*b;
    return [x,crustEdge(x)+r*14.217*cos(a),7.713+.00164*x*x+r*12.068*sin(a),
      .971+.183*field+.081*sin(a),x,a*13.]
  };
  surface(m,43,18,0xdd8a37,S.bread,(u,v)=>crust(v,u*tau),true,true);
  for(let i=0;i<48;i++){
    const q=m.random(.048,.944),a=m.random(.83,3.88),p=crust(q,a);
    const w=m.random(.991,4.241);
    bead(m,p.slice(0,3),[w,w*.832,w*.618],m.pick([0xc97d29,0xd99a49,0x945015,0xe7a24a]),
      S.bread,7,4)
  }
}

function pepperoni(m,r){
  surface(m,5,18,0xb72c0f,S.sausage,(u,v)=>{
    const a=u*tau,d=r*(1.013-v),h=.734*cos(4*a)+.34*sin(a*3);
    return [cos(a)*d,sin(a)*d,2.43+.361*cos(3*a)+(1-v)**4*(1.83+h),.911+.081*cos(a*2.)]
  },true,true);
  for(let j=0;j<19;j++){
    const a=2.399*j,d=r*m.random(.21,.904);
    flake(m,[d*cos(a),d*sin(a),2.661],[0,0,1],.98,.717,.246,a,
      j%5?0xe17242:0x7c210b,S.sausage)
  }
}

function scatter(m,flavor){
  const mac=flavor==='mac',spinach=flavor==='spinach',buffalo=flavor==='buffalo';
  const step=mac?13.743:spinach?18.437:buffalo?17.143:26.711;
  for(let y=19.;y<length-6.;y+=step){
    const f=y/length,span=width(f)-5.316;
    const n=max(1,Math.floor(2*span/step+.465));
    for(let j=0;j<n;j++){
      const x=center(f)+mix(-span,span,(j+m.random(.236,.779))/n);
      const t=f+m.random(-.029,.028),k=portion(x,t);
      const p=plane(x,t),size=m.random(.771,1.03);
      const point=[x,p[1],top(x,t)];
      const rotation=[m.random(-.292,.316),m.random(-.287,.324),m.random(0,tau)];
      m.when(k,()=>{
        if(mac){
          point[2]+=m.random(1.83,3.076);
          macaroni(m,point,rotation,size);
        }else if(spinach){
          if(m.random()>.121){
            herb(m,[x,p[1],point[2]+.731],m.random(16,25),
              [1.48,rotation[2],-.236],m.pick([0x335012,0x516212,0x667321]))
          }
          m.place(point,rotation,
            ()=>chunk(m,[0,0,1.817],[5.082,4.282,3.861],0xfff1d5,S.pastry,7,.131,.611))
        }else if(buffalo){
          m.place(point,rotation,()=>{
            chunk(m,[0,0,1.71],[8.171*size,5.372*size,4.731],m.pick([0xc94118,0xe45a1e,0xdc4a11]),
              S.barbecue,8,.274,.494);
            for(let k=0;k<3;k++){
              flake(m,[m.random(-4.,3.),m.random(-3.,2.),5.94],[0,0,1],2.877,1.842,1.941,
                m.random(0,1.8),m.pick([0xd9531e,0xeb7523,0xd06525]),S.barbecue)
            }
          });
          if(m.random()<.209)herb(m,[x-3.61,p[1]+3.27,point[2]+1.231],8.233,[1.419,.777,.631]);
          chunk(m,[x-4.616,p[1]+5.351,point[2]+1.467],[3.14,2.771,2.216],0xffefd1,S.cheese,6,.191,.649)
        }else{
          const r=min(13.18*size,width(f)-.441);
          m.place(point,rotation,()=>pepperoni(m,r))
        }
      })
    }
  }
}

export function pizza(m,item){
  for(let i=1;i<=4;i++){
    m.when(i,()=>section(m,cuts[i-1],cuts[i],item.flavor,i));
    m.when(i+6,()=>endFace(m,cuts[i],i<4))
  }
  cornicione(m);
  scatter(m,item.flavor);
  blisters(m);
  // Reach the exposed filling on each curved boundary. Its position
  // changes both along the slice and through its bend as the tip goes.
  const tips=cuts.slice(1).map(t=>{
    const q=1./21,f=torn(t,q),x=center(f)+width(f)*q;
    const [,y,z]=plane(x,f);
    return [x,y,z+2.917]
  });
  return {pose:'slice',hand:{...grip(14.479),support:'slice'},center:[17.113,-11.213,6.739],
    tips,crumb:true}
}
