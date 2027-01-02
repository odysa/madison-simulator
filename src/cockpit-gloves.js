import {vec,unit,cross,plus,shade} from './mesh.js';
import {PI,TAU,clamp} from './geo.js';

// Millimetres in the plane of a grip. +u follows the bar toward its
// end cap, +v is up, +w comes back toward the rider's elbow. The wrist
// bends back into line with the forearm as it clears the swept-back bar.
const finger=9,shell=10,knit=11,dorsum=15,thumb=16,strap=17;
const curve=(x,w)=>Math.exp(-x*x/(w*w));
const positive=x=>Math.max(0,x);
function point(s,[u,v,w]){
  const x=345+.921*u-.388*w+.214*positive(w)+.175*positive(w-45);
  return [s*x*.001,(-167+.055*u+v)*.001,(-683+.388*u+.921*w)*.001]
}

// Each surface gets continuous metric UVs. Average edge directions on
// the actual loft, including folds and joint bulges, for soft reflections.
function loft(m,s,rows,n,id,radius,sample,place=point){
  const first=m.tile.length,positions=[],colors=[],uv=[];
  for(let i=0;i<rows.length;i++){
    const row=rows[i];
    for(let j=0;j<n;j++){
      // Concentrate rings on the visible knuckles and their hollows.
      const t=TAU*j/n-PI;
      const a=id===dorsum?t-.621*Math.sin(t):id===shell?t-.221*Math.sin(t):t;
      const [position,tint,tone,v]=sample(row,a,i);
      positions.push(place(s,position));
      colors.push(shade(tint,tone));
      uv.push([a*radius,v]);
    }
  }
  const dir=s*(id===finger||id===thumb?-1:1);
  for(let i=0;i<rows.length;i++)for(let j=0;j<=n;j++){
    const col=j%n,k=i*n+col;
    const side=vec(positions[i*n+(col+n-1)%n],positions[i*n+(col+1)%n]);
    const axis=vec(positions[i>0?k-n:k],positions[i+1<rows.length?k+n:k]);
    const normal=unit(dir>0?cross(axis,side):cross(side,axis));
    m.v(positions[k],normal,colors[k],j<n?uv[k][0]:PI*radius,uv[k][1],id);
    if(i&&j){
      const p=first+i*(n+1)+j;
      if(dir>0)m.idx.push(p-n-2,p,p-n-1,p-n-2,p-1,p);
      else m.idx.push(p-n-2,p-n-1,p,p-n-2,p,p-1)
    }
  }
}

// Transport the seam down a bent digit. Glove gussets compress on the
// inside of each joint. The fingertip rounds under the lever or grip.
function digit(m,s,control,id,n,place){
  let outward=[0,1,0],length=0;
  const sections=control.map(([u,v,w,r,tone=1],i)=>{
    const p=[u,v,w],last=control[i-1],next=control[i+1];
    const axis=unit(vec(last||p,next||p));
    if(last)length+=Math.hypot(...vec(last,p));
    const side=unit(cross(axis,outward));
    outward=unit(cross(side,axis));
    return {p,r,tone,side,up:outward,length}
  });
  loft(m,s,sections,n,id,id===thumb?13:11,({p,r,tone,side,up,length},a)=>{
    const h=Math.sin(a),k=Math.cos(a);
    const q=plus(plus(p,side,r*h),up,r*k*(k>0?1:.91));
    // The bell-side thumb lies slightly farther inboard on the grip.
    if(id===thumb&&s<0&&!place)q[0]-=5.2*clamp((length-15)/50);
    const c=id===thumb?0x424448:0x484d53;
    const shade=tone*(.779+.221*k)*(1-.115*h*h);
    return [q,c,shade,length]
  },place)
}

// The extended index curls over the brake. Its distal pad follows
// the lever when squeezed while its knuckle stays part of the hand.
const overHood=[
  [-30,32,8,11.9,.75],[-33,34,-6,11.9],[-38,34,-20,11.4],
  [-46,32,-36,10.9],[-53,30.4,-49,10.8,.94],[-60,30,-59,11.2],
  [-68,29,-70,10.6],[-74,26,-79,10.3],[-80,20,-86,10.3],
  [-84,11,-90,10],[-84,3,-90,9.6],[-83,-3,-88,8.5,.93],
  [-82,-7,-86,5.9,.9],[-81,-9.5,-84,1,.84]
];
function glove(m,s,moving,place,index=overHood){
  const first=m.tile.length;
  if(moving)digit(m,s,index,finger,12,place);
  if(moving)moving.push([first,m.tile.length,s]);
  // The cascade from middle finger to little finger shortens both the
  // knuckle line and the amount of grip covered under the bar.
  // On a paddle the index finger curls back beside the middle one.
  for(let i=moving?1:0;i<4;i++){
    const x=[-33.2,-11,11.4,31.7][i],h=[1.8,0,1.7,4.8][i],r=[11,11.8,11,9.7][i];
    const curl=[1.7,0,3,8.5][i];
    digit(m,s,[
      [x,33-h,7+curl,r,.72],[x,35.7-h,-7+curl,r*1.05],
      [x,32.8-h,-17+curl,r],[x,27-h*.85,-25+curl*.55,r*.981],
      [x,18-h*.43,-30+curl*.24,r*.96,.89],[x,8,-32.6,r*.948],
      [x,0,-33,r*.91],[x,-10,-31.4,r*.897,.914],
      [x,-21+curl*.33,-25.3-curl*.222,r*.849],
      [x,-28+curl*.46,-17.7-curl*.423,r*.84],
      [x,-31+curl*.31,-6.6-curl*.924,r*.77],
      [x,-31+curl*.12,-.3-curl*1.122,r*.5,.9],
      [x,-30+curl*.09,2.8-curl*1.14,1,.81]
    ],finger,8,place)
  }
  digit(m,s,[
    [-17,2,49,16,.69],[-24,7,46.5,18,.814],[-31,9,44.5,19],
    [-37,8.4,40.4,17.7],[-43,4.3,36.8,16.5],[-48,-2,34.8,14.4,.93],
    [-51,-10.6,32.7,13.3],[-53,-18,28.3,12.9],
    [-53,-24.7,21.6,11.3,.92],[-51,-29.2,11.5,10.4],
    [-47,-30.3,.7,9.5],[-43,-29.5,-6.3,8.3],[-39,-27.3,-11.8,4.8],
    [-37,-26.4,-14.1,.93]
  ],thumb,12,place);
  // Cross sections from the knuckles to the carpal bones. Padding is
  // broad over the metacarpals and gathers in the hollows between them.
  loft(m,s,[
    [-19,32,35,8,0,.74],[-14,34,41,9.9,0,.871],
    [-8,35,44.1,11.7],[1,35,46.4,13.1],[10,32,47,14.4],
    [19,26,46.7,16.7],[29,19.1,46,20.8,-1],
    [41,10,44.5,25.1,-1],[53,3,42.5,27.2,-1,.992],
    [62,-1,40,28,-1,.926],[68,-4,38.8,27,-1,.775],[79,-9,37,27,-1,.68]
  ],30,dorsum,43,([w,y,rx,ry,offset=0,tone=1],a)=>{
    const h=Math.sin(a),k=Math.cos(a);
    const u=offset+h*rx;
    const pad=positive(k)*curve(w+6,26);
    const joint=.5-.5*Math.cos((u-1)*TAU/22.5);
    const pinky=positive(h)**2*curve(w+5,23);
    const gusset=positive(-h)*curve(w-34,21);
    const v=y+ry*Math.sign(k)*Math.abs(k)**.693+1.62*s*h*curve(w-54,28)
      +(3.48*joint-.93)*pad-3.47*pinky+1.59*gusset;
    const depth=w+7.3*pinky-.94*Math.sin(a*3.5)*pad;
    const shade=tone*(.834+.166*k)*(.99+pad*(.149*joint-.112));
    return [[u-5.71*gusset,v,depth],0x525457,shade,w]
  },place);
  loft(m,s,[
    [65,-2.8,39.1,28.3,.59],[66.7,-3.6,41.1,29.7,.95],
    [69,-4.5,41.7,30],[71.4,-5.8,41,30,.81],[73,-6.5,42.8,31.7],
    [88,-13.4,42.4,32.4],[90.4,-14.5,41.6,31.8,.86],
    [94.3,-17,40,32,.76],[98,-18.6,39,31,.54]
  ],16,strap,41,([w,y,rx,ry,tone=1],a)=>{
    const h=Math.sin(a),k=Math.cos(a);
    return [[-1+h*rx,y+k*ry+s*1.4*h,w+1.32*h],0x303338,tone*(.907+.093*k),w]
  },place)
}

function jacket(m,s,place){
  // Ribbed inner cuff under a rolled outer hem. Its end is shut, because
  // a character's own sleeve can be slimmer than this jacket. Tension gathers the
  // outer shell into short folds at the wrist and longer ones up the arm.
  // Keep 6 rings so held-snack meshes keep the exact vertex/index counts
  // indexed by public/art/snack/contact.gz.
  loft(m,s,[
    [92,-16,38.4,30.2,.66],[96,-18,40.4,32.4],[105,-22,40.6,33.4,.96],
    [114,-27.5,39.2,32.6,.68],[121,-30.5,35.6,29.6,.42],[126,-33,.4,.4,.26]
  ],16,knit,43,([w,y,rx,ry,tone=1],a)=>{
    const h=Math.sin(a),k=Math.cos(a),f=1+.017*Math.cos(5*a);
    const p=place?[h*rx*f,k*ry*f,w+1.46*h]:[h*rx*f,y+k*ry*f,w+1.46*h];
    return [p,0x252c37,tone,w]
  },place);
  loft(m,s,[
    [111,-26,44.4,37.6,0,.54],[113,-26.7,49.2,42,0,.82],
    [116,-27.8,52.1,44.6,0,1.04],[121,-30.6,53.7,46.6],
    [125,-32.9,53.1,46.7,1,.93],[130,-35.2,53,46.1,1,.844],
    [136,-38,54.6,47.3,2,.99],[145,-44,56.7,51,3,1.063],
    [155,-50,57.7,51.3,5,.96],[166,-57.5,56.1,50,7,.84],
    [172,-62,55.6,48.7,8,.781],[180,-68.3,58.6,51.4,10,.941],
    [192,-78,62,56,12,1.026],[212,-93,63.8,59,15],
    [233,-109,63.8,60.3,18,.953],[254,-127,65.4,63,21],
    [288,-153,69.2,66,25],[329,-186,75.3,72,28],
    [397,-242,79,75,32],[479,-317,85.6,81,39],[567,-406,96,92,48],
    ...(place?[[620,0,92,89],[660,0,78,76],[679,0,48,47],[687,0,1,1]]:
      [[681,-561,105,103,57],[789,-764,119,115,63],[944,-1141,142,137,72]])
  ],22,shell,57,([w,y,rx,ry,x=0,tone=1],a)=>{
    const h=Math.sin(a),k=Math.cos(a),span=clamp((w-116)/36);
    const roll=.41*Math.sin(a*3+.016*w)+.33*Math.cos(a*5-.027*w+s)
      +.26*Math.sin(a*7+.032*w+s*.49);
    const crease=curve(w-171,44),pleat=curve(w-126,21);
    const bend=(14.4*Math.sin(a+.16*s)+6.2*Math.sin(2*a+.024*w))*crease;
    const ripple=1.7*Math.sin(a*3+.008*w)+bend+3*pleat*Math.cos(a*4+s);
    const pull=curve(w-155,46)*(.6+.4*Math.cos(2*a+s));
    const fold=4.14*Math.cos(4*a+.167*w+s*.53)*pull;
    const tension=3.7*Math.sin(a*4-.041*w)*pleat+4.4*roll*crease+fold;
    const radius=1+(.037+span*.049)*roll;
    const X=x+h*(rx*radius+tension);
    const V=y+k*(ry*radius+tension)-ripple*.53;
    const shade=tone*(.976+.085*roll+.046*k+.024*fold);
    const p=place?[X-x,V-y,w+ripple]:[X,V,w+ripple];
    return [p,0x3e5063,shade,(w-112)*1.18]
  },place)
}

export function riderHand(m,s,moving){
  jacket(m,s);
  glove(m,s,moving)
}


// Ease the inner pads onto a 34 mm grip, thinner than the bicycle's.
// The back of the glove and the wrist keep their original volume.
function slim(y,z){
  const r=Math.hypot(y,z);
  return Math.max(16.95/Math.max(.1,r),.92-.165*clamp((39-r)/15))
}
// Straight, 34 mm paddle grip. The jacket starts in a neutral bind pose
// along +Z. Its two joints are driven by the paddler's elbow and wrist.
export function paddlerHand(m,side){
  glove(m,side,null,(s,[x,y,z])=>{
    const fit=slim(y,z);
    return [s*(.29+x*.001),y*fit*.001,z*fit*.001]
  });
  jacket(m,side,(s,[x,y,z])=>[s*(.29+x*.001),y*.001,(z-84)*.001])
}

// A hand on a motorcycle's clip-on bar. bar(s,[u,v,w]) places a point of
// the grip. The sleeve runs to the elbow and bends there toward the
// shoulder. The index finger rests on the lever in front of the bar.
const overLever=[
  [-30,32,8,11.9,.75],[-31,35,-6,11.9],[-32,35.5,-20,11.4],
  [-33,31.5,-34,10.9],[-33,24,-47,10.7],[-33,14.8,-58,10.6],
  [-33,6.6,-68.5,10.2],[-33,.3,-78.3,10],[-33,-7.1,-82.4,9.6],
  [-33,-14.2,-81.8,8.5,.93],[-33,-18.8,-79.2,5.9,.9],[-33,-21.3,-77,1,.84]
];
export function throttleHand(m,s,moving,bar,elbow,shoulder){
  glove(m,s,moving,(s,[u,v,w])=>{
    const fit=slim(v,w);
    return bar(s,[u,v*fit,w*fit])
  },overLever);
  const wrist=bar(s,[0,-14,88]),fore=vec(wrist,elbow),length=Math.hypot(...fore);
  const lower=unit(fore),upper=unit(vec(elbow,shoulder)),b=.1;
  jacket(m,s,(s,[x,y,z])=>{
    // Straight to 10 cm before the elbow, round the bend, straight again.
    const far=(z-88)*.001-length,t=clamp((far+b)/(2*b));
    const along=unit(plus(lower.map(v=>v*(1-t)),upper,t));
    const out=unit(cross([0,s,0],along)),up=cross(along,out).map(c=>c*s);
    const p=plus(plus(elbow,lower,Math.min(0,far+b)-b*(1-t)**2),upper,Math.max(0,far-b)+b*t*t);
    return plus(plus(p,out,x*.001),up,y*.001)
  })
}
