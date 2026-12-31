// The four north lights are offset so that the short one sits on the
// water's edge and the two long ones visible from the lawn face east.
// Section and glazing references https://www.vjaa.com/porter-boathouse/
// End heights and the setbacks below are fitted to the 3DEP roof returns.
import {shade,unit} from './mesh.js';
import {ENAMEL,GLASS,LOUVRES,PAINTED_SASH} from './landmark-surfaces.js';

const deck=6.33,flash=0x69777f,edge=0xc6d1d7;
const zinc=[1.527,1.271,1.485];
const hoods=[
  // x edges, front and rear z, peak, back, vent position
  [11.62,19.51,21.75,9.74,13.57,6.338,0],
  [-19.46,11.91,11.32,-.636,13.58,6.338,-1],
  [-12.49,19.51,1.023,-11.731,13.58,6.338,1],
  [-19.46,13.84,-10.093,-21.74,13.54,9.555,-1],
];

// Continuous normals across the gently rolled sheet, with the two spandrel
// walls meeting its exact profile. Preserve vertical seams on the end caps
// even where the curve approaches vertical.
function skin(m,left,right,front,back,peak,rear,lod){
  const n=[14,8,4][lod],radius=peak-rear;
  const rolled=rear<8;
  const fall=t=>rolled?
    (.174*t+.192*t*t+.209*t**3+.093*t**5+.332*t**19):
    (.297*t+.293*t*t+.41*t**5);
  const point=t=>[peak-radius*fall(t),front+(back-front)*t];
  const offset=m.tile.length;
  let length=0;
  for(let i=0;i<=n;i++){
    const t=i/n,[y,z]=point(t),[h,v]=point((i-1)/n);
    const normal=unit([0,front-back,-radius*(fall(t+.001)-fall(t-.001))*500]);
    if(i)length+=Math.hypot(z-v,y-h);
    m.v([left,y,z],normal,zinc,0,length/3.74,14);
    m.v([right,y,z],normal,zinc,(right-left)/3.74,length/3.74,14);
    if(i){
      const k=offset+2*i;
      m.idx.push(k-2,k-1,k,k-1,k+1,k)
    }
  }
  for(const s of [-1,1]){
    const X=s<0?left:right,norm=[s,0,0],base=m.tile.length;
    const color=shade(zinc,s<0?1.048:.977);
    for(let i=0;i<=n;i++){
      const [y,z]=point(i/n);
      const u=(z-front)/3.925;
      m.v([X,deck,z],norm,color,u,0,14);
      m.v([X,y,z],norm,color,u,(y-deck)/2.21,14);
      if(i){
        const k=base+2*i;
        if(s<0)m.idx.push(k-2,k-1,k,k-1,k+1,k);
        else m.idx.push(k-2,k,k-1,k-1,k,k+1)
      }
    }
    if(lod===0){
      // Two laps in the lead-coated copper, with a folded standing edge.
      for(const level of [8.64,10.97]){
        for(let i=0;i<n;i++){
          const [a,z]=point(i/n),[b,v]=point((i+1)/n);
          if(a<=level)break;
          const stop=b<level?z+(v-z)*(a-level)/(a-b):v;
          const x=X+s*.006;
          m.quad([x,level,stop],[x,level,z],[x,level+.011,z],[x,level+.011,stop],
            0x65717e,ENAMEL,1,1,0,0,norm)
        }
      }
      m.box(X,deck+.059,(front+back)/2,.084,.118,front-back,flash,ENAMEL);
      for(let i=0;i<n;i++){
        const [y,z]=point(i/n),[h,v]=point((i+1)/n),x=X+s*.016;
        m.quad([x,h-.065,v],[x,y-.065,z],[x,y,z],[x,h,v],flash,ENAMEL,1,1,0,0,norm)
      }
    }
  }
}

function bars(m,left,right,bottom,top,z,n,co=edge){
  const h=top-bottom;
  for(let i=0;i<=n;i++)m.box(left+(right-left)*i/n,bottom+h*.5,z,
    i===0||i===n?.094:.059,h,.082,co,ENAMEL);
}

function lights(m,left,right,z,peak,vent,lod){
  const small=vent===0,split=small?9.64:8.88,head=peak-.11;
  const a=left+.226+(vent<0?5.735:0),b=right-.226-(vent>0?5.735:0);
  const count=small?3:12;
  m.panel((left+right)*.5,(deck+peak)*.5,z-.103,right-left,peak-deck,flash,ENAMEL);
  m.panel((a+b)*.5,(deck+split)*.5,z-.071,b-a,split-deck,[1.079,1.134,1.121],PAINTED_SASH,count,1);
  m.panel((a+b)*.5,(split+head)*.5,z-.069,b-a,head-split,[1.22,1.335,1.43],PAINTED_SASH,count,1);
  if(vent){
    const mid=vent<0?left+3.087:right-3.087;
    m.panel(mid,(deck+head)*.5,z-.035,5.723,head-deck,0x576569,LOUVRES);
    if(lod!==2){
      bars(m,mid-2.877,mid+2.877,deck,head,z-.005,3,0x929ca0);
      if(lod===0)for(let i=0;i<27;i++){
        m.panel(mid,split+.08+i*.161,z-.01,5.698,.022,0x98a7aa,ENAMEL);
      }
    }
  }
  if(lod===2)return;
  for(const x of [left+.093,right-.093])m.box(x,(deck+peak)*.5,z-.045,.238,peak-deck,.176,0x939fa8,ENAMEL);
  for(const y of [peak-.069,split,head-.97])m.box((a+b)*.5,y,z-.015,b-a+.1,.109,.112,edge,ENAMEL);
  if(lod===1)return;
  bars(m,a,b,split,head,z-.014,count);
  if(!small){
    // Pale diagonal reflections of the exposed roof truss, strongest
    // below the row of little hinged vents. Keep them within each pane.
    for(let i=0;i<count;i+=2){
      const dx=(b-a)/count,base=a+i*dx,up=i>=count/2;
      const u=up?base+.072:base+dx-.072,v=up?base+dx-.072:base+.072;
      m.quad([u-.034,split+.088,z-.057],[u+.034,split+.088,z-.057],
        [v+.034,head-1.049,z-.057],[v-.034,head-1.049,z-.057],0x8a9dac,ENAMEL);
    }
    for(const f of [.139,.386,.63,.877]){
      const x=a+f*(b-a);
      for(const d of [-1.097,0,1.097])m.box(x+d,deck+1.237,z-.003,.107,2.474,.112,edge,ENAMEL);
      m.box(x,deck+2.443,z-.003,2.281,.112,.13,edge,ENAMEL)
    }
  }
}

function rear(m,left,right,back,top,lod){
  // Recessed strip lighting the gym from Babcock Drive. Five aluminum
  // sectional units and a narrow return air louvre stand back under the lip.
  const a=-right+.86,b=-left-3.88,h=top-deck;
  const full=lod===0,z=-back-(full?.848:.042);
  m.panel((-left-right)*.5,(deck+top)*.5,z-.042,right-left,h,0x545d62,ENAMEL);
  m.panel((a+b)*.5,(deck+top)*.5,z,b-a,h-.228,0xdae0e3,PAINTED_SASH,12,3);
  m.panel(a+(b-a)/12,(deck+top)*.5,z+.015,(b-a)/6,h-.301,0x616975,LOUVRES);
  for(const [u,v] of [[-right,a],[b,-left]]){
    m.panel((u+v)*.5,(deck+top)*.5,-back,v-u,h,zinc,14,(v-u)/3.63,h/3);
  }
  if(!full)return;
  m.box((a+b)*.5,top-.135,-back-.425,b-a,.269,.85,0x8c98a0,ENAMEL);
  m.box((a+b)*.5,deck+.083,-back-.426,b-a,.167,.85,flash,ENAMEL);
  for(let j=0;j<=6;j++){
    const west=a+(b-a)*j/6;
    m.box(west,(deck+top)*.5,-back-.427,.337,h-.274,.855,0x8b969e,ENAMEL)
  }
}

export function monitors(m,X,Y,Z,a,lod){
  m.at(X,Y,Z,a+Math.PI);
  for(const [left,right,front,back,peak,tail,vent] of hoods){
    skin(m,left,right,front,back,peak,tail,lod);
    lights(m,left,right,front,peak,vent,lod);
    if(back>-21){
      m.quad([right,deck,back],[left,deck,back],[left,tail,back],[right,tail,back],
        zinc,14,(right-left)/3.71,(tail-deck)/3);
    }else{
      m.at(X,Y,Z,a);
      rear(m,left,right,back,tail,lod);
      m.at(X,Y,Z,a+Math.PI)
    }
  }
  if(lod===2)return;
  // Glass deck edge, from the east end of the upper gallery to the
  // narrow fourth light. A tinted support channel leaves air above.
  m.box(-3.922,deck+.054,21.56,31.067,.106,.094,flash,ENAMEL);
  m.box(-3.922,deck+1.126,21.566,31.067,.036,.051,edge,ENAMEL);
  for(let i=0;i<=25;i++){
    const x=-19.405+30.954*i/25;
    m.panel(x,deck+.593,21.572,.04,1.076,edge,ENAMEL);
    if(!lod)m.panel(x+.022,deck+.589,21.572,.005,1.083,flash)
  }
  if(lod)return;
  // The end window and exhaust vent visible through the setback from
  // each side. The side hoods have no punched windows at the corners.
  for(const side of [-1,1]){
    m.at(X,Y,Z,a+side*Math.PI/2);
    const z=side<0?12.49:11.91;
    const x=side<0?-5.131:-5.35;
    const ht=1.68;
    m.box(x,deck+ht/2+.044,z+.053,3.511,ht,.221,edge,ENAMEL);
    m.panel(x,deck+ht/2+.05,z+.175,3.376,ht-.119,0xe0eaed,GLASS);
    for(let j=-2;j<=2;j++)m.panel(x+j*.669,deck+.898,z+.189,.035,ht-.093,edge,ENAMEL);
    if(side<0)for(let j=0;j<9;j++)m.panel(x,deck+.149+j*.157,z+.191,3.278,.027,edge,ENAMEL)
  }
  m.at(X,Y,Z,a+Math.PI)
}
