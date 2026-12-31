import {Surface as S,Part,surface,turn,strand,tau,clip,ease,mix,bead,rim,grain} from './snack-geometry.js';
import {grip} from './snack-hand.js';
const {abs,sin,cos,sqrt,max}=Math;

// A folded paper boat, scored at the corners. The lining is a single
// piece of checked greaseproof paper turning up the two long sides.
export function boat(m,green=false,box=false){
  const sx=box?1.113:1.,sz=box?1.218:1.;
  const stamp=green?0x204d41:0xb82d24;
  function shell(x,z,t){
    const width=73.1+16.32*t,depth=34.88+15.114*t;
    const edge=abs(x)**4+.419*abs(z)**5;
    return [sx*width*x,33.7*t-17.133+edge*t*.86,z*depth*sz]
  }
  for(const side of [-1,1]){
    surface(m,3,7,0xf2deba,S.paper,(u,v)=>[...shell(2*u-1,side,v),.833+.166*v],false,side===1);
    surface(m,3,6,0xddc7a3,S.paper,(u,v)=>[...shell(side,2*u-1,v),.891+.097*v],false,side<0);
    for(const h of [.881,.982]){
      const stripe=stamp;
      surface(m,1,7,stripe,S.enamel,(u,v)=>{
        const p=shell(2*u-1,side,h+.032*v);p[2]+=side*.131;return p
      },false,side===1)
    }
    const edge=shell(side,1,1),foot=shell(side,1,0),flap=shell(side,.679,1);
    surface(m,2,4,0xffe6c9,S.paper,(u,v)=>{
      const y=mix(.007,1.,v);
      const px=mix(mix(foot[0],flap[0],y),mix(foot[0],edge[0],y),u)+side*.34;
      return [px,mix(foot[1],flap[1],y),mix(foot[2],mix(flap[2],edge[2],u),y)]
    },false,side<0)
  }
  surface(m,2,4,0xd1bd9e,S.paper,(u,v)=>shell(2*u-1,2*v-1,0),false,true);
  const lining=(u,v)=>{
    const a=(u-.5)*192,b=(v-.5)*119;
    const edge=ease(27.,53.,abs(b)),end=ease(63.,92.,abs(a));
    const roll=sin(a*.237+b*.123)*2.721+sin(a*.39-b*.26)*1.74;
    const t=clip(edge+end);
    // A second fold raises the floor of the lining under the fries.
    // It meets the base of the sauce cup and falls away near the sides.
    const pad=(6.831+.817*cos(.19*a+.13*b)+1.419*sin(.31*b-.08*a))*(1.-t);
    const h=-14.9+pad+(35.3+.09*abs(a))*edge+(34.6+.14*abs(b))*end*(1-edge*.866)
      +t*(4.51*grain(.084*a,.14*b,.119*a)+roll);
    return [sx*(a+.457*t*roll),h,sz*(b+.686*t*roll),.693+.244*t,a*sx,b*sz]
  };
  surface(m,18,37,stamp,S.wrap,lining,false);
  return {kind:'boat',hand:{...grip(16.3),support:'tray'},center:[-72.372*sx,.416,17.911*sz]}
}

// Follow the folded paper at the same angular samples used by the
// mesh. Only the portion squeezed inside the cuff is compressed. This
// keeps batter, seeds and curved buns from poking through the folds.
function paperAt(profile,bottom,x,y,z){
  const theta=48*(1+Math.atan2(z,x)/tau);
  const c=Math.floor(theta),u=theta-c;
  const A=20*(c%48),B=20*((c+1)%48);
  const lip=mix(profile[A+18],profile[B+18],u);

  let last=bottom,h=bottom,i=0;
  while(i<9&&(i===0||h<=y)){
    i++;last=h;h=mix(profile[A+2*i],profile[B+2*i],u)
  }
  const f=clip((y-last)/max(.001,h-last));
  const j=2*i+1;
  const a=mix(profile[A+j-2],profile[B+j-2],u),b=mix(profile[A+j],profile[B+j],u);
  return [mix(a,b,f),lip]
}

function tuck(m,profile,{bottom,top,r0,depth,cx,cz,square,lean}){
  const angular=x=>square===1?x:Math.sign(x)*abs(x)**(1/square);
  for(let j=0;j<m.tile.length;j++){
    const part=Math.floor(m.tile[j]/64)%8;
    if(part!==Part.dish&&part!==Part.mouthful)continue;
    const k=3*j,y=m.pos[k+1]*1000;
    if(y>top+abs(lean)+16||y<bottom)continue;
    const x=angular(m.pos[k]*1000-cx),z=angular((m.pos[k+2]*1000-cz)/depth);
    const r=(x*x+z*z)**(.5*square);
    if(r<r0-6.4)continue;
    const [paper,lip]=paperAt(profile,bottom,x,y,z);
    if(y>lip+9.)continue;
    const limit=paper-1.736;
    if(r<=limit)continue;
    const scale=mix(limit/r,1,ease(0.,9.,y-lip));
    m.pos[k]=mix(cx*.001,m.pos[k],scale);
    m.pos[k+2]=mix(cz*.001,m.pos[k+2],scale)
  }
}

// Transform each glove pad into the paper's local frame. The empty
// wrapper has an asymmetric edge. Retain only the 48×10 contact profile.
function paperPressure(profile,bottom,depth,gripY){
  const a=cos(.855),b=sin(.855);
  return (u,v,w)=>{
    const x=a*v+b*w,z=(a*w-b*v)/depth;
    const [r]=paperAt(profile,bottom,x,gripY-u,z);
    return r*Math.hypot(v,w)/max(.001,Math.hypot(x,z))+1.013
  }
}

// A paper grip with a loose folded upper edge, fitted to a sandwich or
// the narrow end of a fried tender. UVs are in millimetres.
export function wrap(m,{bottom,top,r0,r1,depth=1,cx=0,cz=0,green=false,cut=0,lean=0,square=1,gripY=null}){
  const color=green?0x225a4c:0xb32c20;
  const compress=t=>square===1?t:Math.sign(t)*abs(t)**square;
  const shell=(u,v)=>{
    const a=tau*u;
    const folds=ease(cut>29?.371:.571,1.,v),lip=3.446*sin(5.*a+.621)+2.671*sin(8.*a-.713)+1.427*cos(a*13.);
    const dip=-cut*.5*(sin(a)+1);
    const edge=mix(bottom,top,v)+(dip+lip+lean*cos(a))*folds;
    const d=mix(r0,r1,v)+folds*(2.53*sin(a*6.+1.6*v)+1.17*cos(a*11.-v)+.816*sin(a*18.))
      +.851*cos(4.*a-v*1.361);
    return [cx+compress(cos(a))*d,edge,cz+depth*d*compress(sin(a)),.861+.128*v-.071*sin(6*a+v),tau*r1*u,edge,d]
  };
  const sections=Array.from({length:49},(_,j)=>Array.from({length:10},(_,i)=>shell(j/48,i/9)));
  const profile=new Float64Array(48*20);
  for(let j=0;j<48;j++)for(let i=0;i<10;i++){
    profile[20*j+2*i]=sections[j][i][1];
    profile[20*j+2*i+1]=sections[j][i][6]
  }
  tuck(m,profile,{bottom,top,r0,depth,cx,cz,square,lean});
  surface(m,9,48,color,S.wrap,(u,v,i,j)=>sections[j][i]);
  surface(m,1,48,0xefe4ce,S.paper,(u,v)=>{
    const p=shell(u,0),t=.0007+.9993*v;
    return [mix(cx,p[0],t),bottom,mix(cz,p[2],t),.772+.112*t]
  });
  const fold=[];
  for(let j=0;j<=32;j++){
    const p=shell(j/32,1);fold.push([p[0],p[1],p[2],.373])
  }
  strand(m,fold,0xeee0c5,S.paper,4);
  if(gripY===null)return;
  // The empty cuff remains in view between picking up two tenders.
  // The inside of the folded sheet is unprinted and slightly darker.
  surface(m,9,48,0xf1d7a3,S.paper,(u,v,i,j)=>{
    const [x,y,z,c,,,d]=sections[j][i],t=1.-(.167+.81*(1.-v**6))/d;
    return [x*t,y,z*t,c*(.517+.448*v)]
  },true,true);
  return paperPressure(profile,bottom,depth,gripY)
}

export function dip(m,x,y,z,r,h,kind='ranch'){
  const red=kind==='chili',sauce=red?0xb3200e:kind==='ranch'?0xffefcc:0xe28c58;
  const wall=[[0,.04,.41],[.4,r*.766,.737],[1.497,r*.897,.822],
    [h-2.312,r*.969],[h-.716,r],[h+.119,r-.867],[h-.675,r-1.347],[h-4.411,r-1.622,.769]];
  turn(m,x,z,wall.map(([d,w,k])=>[y+d,w,k]),0xfbf2da,S.paper,56,(p,a,i)=>{
    if(i>0&&i<5){p[0]+=.483*cos(28*a)*cos(a);p[2]+=.483*cos(28*a)*sin(a)}
    return p
  });
  rim(m,x,y+h,z,r-.268,.763,0xfbf7dc,S.paper,32,6);
  turn(m,x,z,[[y+h-4.56,r-1.491,.672],[y+h-3.114,r-1.782,.961],
    [y+h-3.589,r-3.161],[y+h-3.2,r*.539],[y+h-2.761,.046]],
    sauce,S.sauce,28,(p,a)=>{p[1]+=.399*sin(5.*a+p[2]);return p});
  for(let k=0;k<20;k++){
    const a=k*2.4,d=sqrt(m.random(.01,.738))*r,b=m.random(.284,.761);
    bead(m,[x+cos(a)*d,y+h-3.062+.23*sin(k),z+sin(a)*d],[b,.33,b],
      red?0xfac56a:m.pick([0x507423,0x542918,0x75420f]),S.seed,4,3)
  }
}

export function fry(m,center,len,rotation,crinkle=false,width=4.447){
  const phases=m.random(0,tau),rows=crinkle?22:6;
  const tone=m.pick([0xf1b041,0xe5a02c,0xe9bd51,0xffc255,0xeea928]);
  m.place(center,rotation,()=>{
    const curve=x=>Math.sign(x)*abs(x)**.416;
    surface(m,rows,8,tone,S.crisp,(u,v,i)=>{
      const a=tau*u,y=(v-.5)*len;
      const edge=abs(2*v-1),end=i===0||i===rows;
      const raised=crinkle?sin(v*tau*5+phases):cos(v*5.061)*.35;
      const r=width*(end?.01:1+.121*raised+.046*sin(13.42*v+a));
      const x=curve(cos(a))*r+.791*sin(5*v+phases);
      const z=curve(sin(a))*r+.882*cos(3.217*v-phases);
      return [x,y,z,1.+.059*raised-.137*edge**5,8*width*u,y]
    })
  })
}

// Bent hollow tubes. Dark, recessed ends remain visible on a single slice.
export function macaroni(m,p,rotation,size=1){
  const color=m.pick([0xf6c067,0xffce6e,0xffbc54,0xe8a649,0xf5b031]);
  const arc=m.random(.642,.939),r=9.661*size,w=3.892*size;
  m.place(p,rotation,()=>{
    const cuts=[[.219,.043,.316],[.041,.58,.594],[0,.611,.921],[0,1.,.985],
      [.252,1.],[.509,1.],[.752,1.],[1,1.],[1,.611,.896],[.962,.573,.483],[.801,.013,.317]];
    surface(m,cuts.length-1,7,color,S.pasta,(u,v,i)=>{
      const [t,radius,tone=1]=cuts[i],b=arc*(2*t-1),a=tau*u;
      const q=r+w*cos(a)*radius;
      return [q*sin(b),q*cos(b)-r,w*sin(a)*radius,tone*(.944+.071*sin(a)),tau*w*u,b*r]
    },true,true)
  })
}
