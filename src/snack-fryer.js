import {Surface as S,Part,bead,ease,flake,grain,strand,surface,tau,turn} from './snack-geometry.js';
import {plus,unit} from './mesh.js';
import {citrus,chunk} from './snack-garnish.js';
import {boat,wrap,fry,dip} from './snack-sides.js';
import {grip} from './snack-hand.js';

const {cos,sin,PI,sqrt,abs,pow,min,max}=Math;

// The primary shape follows the long fibres and tapers at both ends.
// Small overlapping plates of seasoned batter break up its silhouette.
export function breaded(m,center,length,w,d,rotation,style='chicken',detail=false){
  const fish=style==='fish',wing=style==='wing',crisp=style==='curd'||style==='tot';
  const nx=detail?25:12,ny=detail?34:8;
  const seed=m.random(1.,721.),k=m.random(-1.,1.);
  const mat=wing?S.barbecue:S.fry;
  const coat=wing?0xca4a16:fish?0xdd902d:style==='tot'?0xe7a434:0xe29532;
  const shape=(a,v)=>{
    const x=cos(a),z=sin(a),h=v-.5;
    const ridges=grain(x*3.171+seed,v*11.783,z*4.71);
    const curve=grain(x*1.541,v*3.663+seed,z*1.523);
    const taper=pow(max(.000001,1.-(h*2.)**(fish||crisp?6:4)),.414);
    const waist=fish?1.+.134*cos(3.*v):wing?1.+.312*sin(v*7.11-.017):.843+.284*v;
    // Press the base into a paper cuff. The loose fried tip keeps
    // its full width and irregular torn shoulders above the fold.
    const pressure=detail?.722+.278*ease(.294,.587,v):1.;
    const shoulder=detail?1.+.069*sin(23.76*v+1.321*cos(a))
      +.046*sin(41.711*v+sin(4*a))+.049*cos(7.*a+v*13.431):1.;
    const radius=(1.+.243*curve+.174*ridges)*taper*waist*pressure*shoulder;
    const offset=crisp?0.:w*(.216*k*sin(v*7.01)+.128*cos(v*6.71));
    const u=w*radius*x+offset*pressure;
    const y=length*h+radius*(2.147*ridges+1.979*curve)*min(1.,length/28.7);
    const f=d*(radius*z+(crisp?0.:.137*sin(v*6.16+k)*pressure));
    const tone=.978+.193*ridges+.142*curve-.157*smoothTop(h)-.046*x;
    return [u,y,f,tone]
  };
  function smoothTop(h){return ease(.447,.5,abs(h))}
  m.place(center,rotation,()=>{
    const grid=[];
    surface(m,ny,nx,coat,mat,(u,v)=>{
      const p=shape(tau*u,v);
      grid.push(p);
      return [...p,u*tau*w,v*length]
    });
    // Follow the actual rendered facets of the batter. Sampling the
    // continuous field between two sparse vertices can suspend a flake
    // several millimetres off the smaller tenders at the back of a tray.
    const contact=(a,v)=>{
      const x=nx*a/tau,y=ny*v,u=x%1,t=y%1,row=nx+1;
      const j=Math.floor(y)*row+Math.floor(x);
      const A=grid[j],C=grid[j+row+1],B=grid[j+(u>t?1:row)];
      const along=abs(u-t),low=min(u,t);
      return [0,1,2].map(i=>A[i]+(C[i]-A[i])*low+(B[i]-A[i])*along)
    };
    const flakes=detail?(wing?184:fish?532:681):crisp?13:37;
    for(let j=0;j<flakes;j++){
      const a=m.random(0,tau),v=m.random(detail?.422:.033,.971);
      if(detail&&sin(a)<-.41&&j%2)continue;
      const p=contact(a,v);
      const n=unit([cos(a),.43*(v-.5)+.464*(v<.128?-1:v>.869?1:0),sin(a)*1.191]);
      const size=m.random(.532,detail?3.215:1.689);
      const w=size*m.random(.812,1.541),d=size*m.random(.444,1.083);
      const h=size*m.random(.511,1.384);
      const color=wing?m.pick([0x933811,0xe56924,0xd55016]):
        m.pick([0xe09937,0xefa134,0xedb44e,0xeea936,0xb95a16,0xe08b28,0xffc559]);
      flake(m,plus(p,n,-.26),n,w,d,h,m.random(0,tau),color,mat)
    }
  })
}

function crispyFries(m,style,count=10,box=false){
  const crinkle=style==='crinkle'||style==='cod';
  for(let i=0;i<count;i++){
    const x=m.random(box?-19.3:-54.,box?13.771:12.),y=m.random(-1.17,10.36)-(style==='cod'?3.711:0.),z=m.random(14.,box?36.:28.);
    const len=m.random(39.,63.);
    fry(m,[x,y,z],len,[.181+sin(i)*.47,m.random(-.37,.41),m.random(1.211,1.971)],crinkle)
  }
}
function waffle(m,p,angle){
  const colors=[0xeeb349,0xfbce67,0xd28824];
  m.place(p,[.73,angle,.19],()=>{
    for(const dir of [-1,1])for(let j=-2;j<=2;j++){
      const length=sqrt(1.-(j*.39)**2)*18.781;
      const center=dir>0?[j*7.12,.1,1.681]:[0,j*7.12,-1.677];
      chunk(m,center,dir>0?[2.267,length,2.21]:[length,2.267,2.21],
        m.pick(colors),S.crisp,6,.042,.341)
    }
  })
}

// A little paper cup of slaw. The curved strips have broad, pale
// cut faces and the irregular orange flecks of julienned carrot.
function slaw(m){
  m.place([-62.13,-8.9,21.27],[.014,.27,.056],()=>{
    turn(m,0,0,[[0,.03,.62],[.43,13.871,.72],[1.221,14.973,.84],
      [25.831,17.716],[27.31,18.168],[28.14,17.74],[28.173,16.683],
      [27.377,16.472],[22.817,16.173,.61]],0xfff8da,S.paper,24);
    bead(m,[0,22.677,0],[16.44,7.084,16.277],0xe5dfa0,S.pastry,16,5);
    for(let i=0;i<46;i++){
      const a=2.399*i,r=13.744*sqrt(m.random()),x=r*cos(a),z=r*sin(a);
      const h=30.071-.022*r*r+m.random(-.641,1.24);
      const color=m.pick([0xf8e8ac,0xc8d26d,0xf6eeac,0xcf641b,0xe4e199,0xb3c568,0xe5902e]);
      const length=m.random(5.39,10.673),width=m.random(.568,1.723);
      m.place([x,h,z],[m.random(-.33,.63),a*1.83,m.random(-.48,.461)],()=>{
        surface(m,1,4,color,S.leaf,(u,v)=>{
          const d=.59*sin(5.81*u+a)+.74*cos(3.11*v);
          return [length*(u-.5),d,width*(2*v-1)+sin(3.37*u+a),.93+.071*d]
        },false)
      })
    }
  })
}

function tenderBasket(m,item){
  const {flavor,portions}=item,wing=flavor==='wing',fish=flavor==='hash'||flavor==='cod';
  const caniac=item.key==='canes/caniac',box=item.key==='canes/box'||caniac;
  const holder=boat(m,flavor==='southern'||fish,box);
  if(box)slaw(m);
  if(flavor==='hash'){
    for(let i=0;i<13;i++){
      const y=i*.521,x=i*4.81-49;
      m.place([x,y,22.217],[.033*i,.054*i,.311],
        ()=>chunk(m,[0,0,0],[9.719,7.613,10.117],i%2?0xd99123:0xffb944,S.cheese,6))
    }
  }else if(wing){
    for(let k=0;k<4;k++)m.place([-23.53,1.231+3.731*k,18.87+k*3.337],[0,.116*k,.126-.054*k],()=>{
      chunk(m,[0,0,0],[34.626,3.662,4.149],k%2?0x9ab341:0xb8d77b,S.leaf,8)
    })
  }else if(flavor==='waffle'){
    for(let i=0;i<3;i++)waffle(m,[-51.16+i*26.274,7.+i*1.936,21.335],.216*i)
  }else crispyFries(m,flavor,caniac?5:fish?7:box?10:9,box);
  const level=wing?[3.,3.,3.,19.,18.]:[4.273,5.682,22.45,24.61,40.15];
  for(let i=0;i<portions-1;i++)m.when(i+2,()=>{
    const row=wing?i%3:i%2;
    const z=wing?-21.+14.242*row:-21.+22.16*row;
    const x=wing?-28.+8.*i:fish?-11.638:-20.761+7.179*(i%3);
    const length=wing?72.482:fish?111.731:99.635;
    breaded(m,[x,level[i],z],length,wing?11.127:13.54,10.493,
      [1.496+.066*sin(i),.145*sin(i),1.478+.196*cos(i)],fish?'fish':wing?'wing':'chicken')
  });
  dip(m,box?58.1:55.156,-8.317,box?18.71:13.35,21.297,27.61,flavor==='crinkle'?'house':'ranch');
  if(fish)citrus(m,[41.092,4.266,-21.658],19.517,[-.467,.393,-.434]);
  if(flavor==='crinkle'){
    m.place([box?55.3:47.3,12.741,box?-23.3:-19.3],[-.31,-.153,-.156],()=>{
      chunk(m,[0,0,0],[24.117,19.917,11.384],0xb96522,S.bread,12,.081,.247);
      chunk(m,[.42,.47,3.83],[21.731,17.528,9.941],0xf6ce78,S.inside,14,.049,.277)
    })
  }
  return holder
}

function samosa(m){
  const r=46.2,h=84.17;
  const side=(u,v)=>{
    const a=tau*u;
    const w=.121+sqrt(1-v)*.879;
    const q=grain(1.19*cos(a),4.711*v,1.31*sin(a));
    return [w*r*cos(a)+11.44*v,14.118+h*v+q*1.624,w*27.611*sin(a)*(1+.12*q),
      1.+.177*q,a*r,v*h]
  };
  surface(m,18,29,0xdc8924,S.fry,side);
  for(const edge of [0,Math.PI,.261*tau]){
    const strip=[];
    for(let i=0;i<=18;i++){
      const v=i/18,[x,y,z]=side((edge+.096*sin(v*4.381))/tau,v),w=2.07+.713*sin(i*2.414);
      strip.push([x,y,z,w])
    }
    strand(m,strip,0xeeaa4e,S.pastry,7)
  }
  bead(m,[11.57,98.182,-.127],[6.416,2.668,4.532],0xc37b1b,S.fry,10,4);
  wrap(m,{bottom:-43.,top:29.,r0:17.,r1:54.,depth:.689,cut:8.,green:true});
  return {pose:'wrap',hand:grip(30.617,.415,'samosa'),center:[0,-6.,0],tip:[11.,99.,2.]}
}

export function tenders(m,item){
  const {flavor}=item;
  if(flavor==='samosa')return samosa(m);
  const fish=flavor==='cod'||flavor==='hash',wing=flavor==='wing';
  let side;
  m.using(Part.side,()=>{side=tenderBasket(m,item)});
  const length=wing?119.:fish?161.473:156.462;
  const t=wing?90.75:fish?106.:103.611;
  const style=fish?'fish':wing?'wing':'chicken';
  m.using(Part.mouthful,()=>breaded(m,[0,t-length*.5,0],length,fish?26.314:wing?22.31:22.686,
    fish?16.373:18.492,[0,0,0],style,true));
  if(wing){
    strand(m,[[0,-51.,0,5.841],[-1.349,-42.131,0,7.611],[1.421,-13.097,0,7.713]],
      0xe7cba6,S.meat,9)
  }
  // The paper takes finger pressure off the crust. Its open edge shows
  // both the batter and the thickness of the portion in the main hand.
  const y=-21.133;
  const edge=wrap(m,{gripY:y,bottom:-58.,top:26.741,r0:17.916,r1:26.837,depth:.92,
    cut:6.38,lean:-6.781,green:fish||flavor==='southern'});
  const hand=grip(21.441,.075,edge);
  return {pose:'pair',hand,center:[0,y,0],
    tip:[0,t,1.671],side,crumb:!wing}
}

export function corn(m){
  const start=-35.61,r=17.717,total=18,rows=18,spacing=8.061;
  turn(m,0,0,[[start-6.,.04,.44],[start-3.,r-.37],[start+.43,r],
    [start+spacing*rows-7.,r-.718],[start+spacing*rows-3.,r-4.18],[start+spacing*rows-1.61,.11]],
    0xe6b469,S.pastry,25);
  for(let i=0;i<rows;i++)for(let j=0;j<total;j++){
    const a=tau*(j/total+.017*i/rows),h=start+spacing*i;
    const y=h+1.61*sin(a+.031*i)+m.random(-.45,.411),d=r+.479;
    const q=cos(.72*i+1.493*sin(3*a));
    const tone=m.pick(q>.791?[0xbd6b0d,0x8b4915,0xffb426]:[0xf7c331,0xf4ae16,0xffd453,0xffc321]);
    m.when(i<11?1:i<15?2:3,()=>m.place([d*cos(a),y,d*sin(a)],[0,PI/2-a,0],()=>{
      bead(m,[0,0,0],[3.6,4.17,5.137],tone,S.glaze,6,4,(p,x,y,z)=>{
        const f=x=>Math.sign(x)*pow(abs(x),.493);
        return [3.6*f(x),4.17*f(y),5.137*f(z),.841+.161*z]
      })
    }))
  }
  wrap(m,{bottom:-62.,top:18.,r0:19.,r1:25.,cut:5.,green:true});
  return {pose:'wrap',hand:grip(22.117,.061),center:[0,-12.171,0],tip:[0,110.,0],crumb:false}
}
