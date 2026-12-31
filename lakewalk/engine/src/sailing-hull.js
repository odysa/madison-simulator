import * as T from 'three';
import {Batch,shade} from './mesh.js';
import {pivotY,pivotZ} from './sailing-board.js';
import {TAU,mix} from './geo.js';
import {alloy,blue,board,bolt,braid,chrome,citrus,coat,cord,deck,floorGrip,
  graphite,ivory,line,loft,loop,maize,rubber,scarlet,shell,sides,
  steel,weave} from './sailing-forms.js';

// The Hoofer Badger Techs have a short raked stem, a full, rounded
// midsection, and an almost square transom. The side decks double as
// flotation tanks. Keep them continuous all the way into both bulkheads.
export const width=z=>z<.21?.706*(1-.98*Math.pow((.21-z)/2.04,2.116)):
  .706-.177*Math.pow((z-.21)/1.6,2.13);
export const sheer=z=>.432+.081*(z/1.82)**2-.029*z/1.82;
const fore=-.931,stern=1.474;
const keel=z=>-.164+.073*(z/1.82)**2+.041*Math.max(0,-z/1.82)**3;
export const bottom=z=>.055+.014*(z/1.55)**2;
const inner=z=>.677*width(z)-.009;
// Before the lake draws at order 45, seal only the inside of the well.
// Water can still lap against the heeled gelcoat on both sides. This small
// depth pass avoids a discard in every water fragment across the world.
export function dryWell(){
  const positions=[],index=[];
  for(let row=0;row<=12;row++){
    const z=mix(fore-.009,stern+.009,row/12),x=inner(z)+.016;
    for(const u of [-x,0,x])positions.push(u,.079,z);
    for(let j=0;row&&j<2;j++){
      const k=row*3+j;
      index.push(k-3,k-2,k,k-2,k+1,k)
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(index);
  // Keep the mask low for depth-based post processing. The peak height
  // of all three gravity waves together is 15.3 mm above mean lake level.
  const material=new T.ShaderMaterial({colorWrite:false,side:T.DoubleSide,
    vertexShader:`
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        vec3 up=modelMatrix[1].xyz;
        p.xyz+=up*max(0.,(.022-p.y)/up.y);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}'});
  return {geometry,material}
}
function section(z,side){
  const beam=width(z),h=sheer(z),floor=keel(z),p=(x,y)=>[side*x,y,z];
  const rake=.198*Math.pow(Math.max(0,-z)/1.83,5)-.152*Math.pow(Math.max(0,z)/1.81,5);
  const edge=(x,y)=>[side*beam*x,mix(floor,h-.021,y),z+rake*(1-y)];
  const hull=[edge(0,0),edge(.225,.009),edge(.468,.035),edge(.656,.108),edge(.792,.222),
    edge(.892,.381),edge(.953,.57),edge(.986,.79),edge(1,1)];
  const out=beam-.003;
  const rim=[p(out+.002,h-.024),p(out+.003,h-.011),p(out-.009,h-.002),p(.835*beam,h+.003),
    p(Math.max(0,inner(z))+.012,h+.002)];
  const top=p(Math.max(0,inner(z))+.012,h+.002);
  const tank=[top,p(inner(z)-.003,h-.003),p(inner(z)-.014,h-.018),p(inner(z)-.016,h-.035),
    p(inner(z)-.008,h-.091),p(inner(z)+.004,.162),p(inner(z)-.008,.107),
    p(inner(z)-.038,.081),p(inner(z)-.064,bottom(z))];
  const rub=[];
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    rub.push(p(beam+.002+.022*Math.cos(a),h-.024+.027*Math.sin(a)))
  }
  return {hull,rim,tank,rub,top}
}
function skin(m,remote){
  const steps=remote?[5,11,3]:[8,20,4],axial=[];
  const cut=[-1.83,fore,stern,1.81];
  for(let i=0;i<3;i++)for(let j=0;j<steps[i];j++)axial.push(mix(cut[i],cut[i+1],j/steps[i]));
  axial.push(1.81);
  const cockpit=axial.slice(steps[0],steps[0]+steps[1]+1);
  for(const side of sides){
    const rows=axial.map(z=>section(z,side));
    loft(m,rows.map(o=>o.hull),(i,j)=>shade(maize,[.6,.65,.713,.79,.87,.95,.989,1,.963][j]),shell);
    loft(m,rows.map(o=>o.rub),graphite,rubber,true);
    loft(m,rows.map(o=>o.rim),citrus,coat);
    const tanks=rows.slice(steps[0],steps[0]+steps[1]+1).map(o=>o.tank);
    loft(m,tanks,(i,j)=>shade(citrus,[1,.983,.944,.878,.863,.886,.904,.739,.611][j]),coat)
  }
  // The cockpit sole, foredeck and aft deck span the two halves.
  loft(m,cockpit.map(z=>{
    const y=bottom(z),x=inner(z)-.064;
    return [[-x,y,z],[-x+.051,y-.002,z],[0,y-.003,z],[x-.051,y-.002,z],[x,y,z]]
  }),(i,j)=>shade(ivory,j===0||j===4?.66:j===2?.96:.848),floorGrip);
  for(const stations of [axial.slice(0,steps[0]+1),axial.slice(steps[0]+steps[1])]){
    loft(m,stations.map(z=>{
      const L=section(z,-1),R=section(z,1);
      return [L.top,[0,sheer(z)+.003,z],R.top]
    }),citrus,deck)
  }
  for(const z of [fore,stern]){
    const L=section(z,-1),R=section(z,1);
    // Match the crown of the deck above and the dip of the sole below.
    // A one-millimetre gap here shows as a bright line in first person.
    loft(m,L.tank.map((p,i)=>{
      const y=p[1]+(i===0?.001:i===8?-.003:0);
      return [p,[0,y,z],R.tank[i]]
    }),(i,j)=>shade(citrus,(j===1?.95:.744)*(1-.27*(i/8)**4)),coat);
    if(!remote){
      const forward=z===fore?1:-1,x=inner(z)-.002,y=sheer(z);
      const row=X=>[[X,y+.002,z-.015*forward],[X,y+.003,z-.005*forward],
        [X,y+.002,z+.002*forward],[X,y-.002,z+.006*forward],[X,y-.013,z]];
      loft(m,[row(-x),row(0),row(x)],(i,j)=>shade(citrus,[.934,1,1.033,.974,.86][j]),coat);
      line(m,[.063-x,bottom(z)+.002,z], [x-.063,bottom(z)+.002,z],.007,0xb7967e,coat)
    }
  }
  for(const z of [-1.83,1.81]){
    const L=section(z,-1),R=section(z,1);
    loft(m,L.hull.map((p,i)=>[p,R.hull[i]]).slice(1),maize,shell);
    const h=sheer(z);
    loft(m,[L.rim[0],L.rim[1],L.rim[2],L.top].map(p=>[p,[-p[0],p[1],p[2]]]),citrus,coat);
    line(m,[L.rub[0][0],h-.024,z],[R.rub[0][0],h-.024,z],.026,graphite,rubber,10,true)
  }
  line(m,[0,.076,-1.676],[0,sheer(-1.83)-.023,-1.839],.024,graphite,rubber,8,true)
}
function hatch(m,x,remote){
  const y=.269,z=fore+.002;
  const disk=(dy,thickness,a,b,color,tile=coat)=>{
    m.tube([x,y,z+dy],[x,y,z+dy+thickness],a,b,color,remote?14:28,tile,1,true)
  };
  disk(0,.009,.105,.104,0x6a4230,rubber);
  disk(.007,.011,.103,.099,0xe9e1d3);
  disk(.018,.003,.08,.08,0x987f64,rubber);
  disk(.021,.003,.077,.071,ivory);
  const h=z+.024;
  if(!remote){
    loop(m,[x,y,h],.067,[0,0,1],.0031,0xf0eee5,coat,24);
    for(let i=0;i<6;i++){
      const a=TAU*(i+.5)/6;
      bolt(m,[x+.089*Math.cos(a),y+.089*Math.sin(a),z+.018],[0,0,1],.0045)
    }
  }
  const a=x<0?.046:-.036,b=x<0?.034:.049;
  for(const side of sides){
    line(m,[x-a*.7+b*.28*side,y-b*.7-a*.28*side,h],[x+a*.7+b*.28*side,y+b*.7-a*.28*side,h],.0048,0xf7efe1,coat,6,true)
  }
  line(m,[x-a,y-b,h+.004],[x+a,y+b,h+.004],.012,0xe7e0d2,coat,8,true)
}
function casework(m,remote){
  // Centerboard trunk, pivot and red cap, with room for two pairs of feet
  // to straddle it. The dark slot continues through the cross thwart.
  const outline=[[-.817,.052],[-.672,.207],[-.576,.304],[-.425,.319],
    [.268,.319],[.432,.302],[.54,.161],[.592,.055]];
  const top=outline.map(([z,y])=>[[-.046,y,z],[.046,y,z]]);
  loft(m,top,ivory,coat);
  for(const side of sides){
    const x=.046*side;
    loft(m,outline.map(([z,y])=>[[x,bottom(z)-.005,z],[x,y,z]]),
      (i,j)=>shade(0xeee8de,j?.907:.555),coat);
    line(m,[x,pivotY,pivotZ],[x+.009*side,pivotY,pivotZ],.029,0xaaa49a,alloy,12,true);
    bolt(m,[x+.008*side,pivotY,pivotZ],[side,0,0],.018);
    if(!remote){
      line(m,[x,.066,-.796],[x,.066,.575],.009,0xa39b87,coat,6);
      const X=(inner(-.068)-.01)*side;
      m.box(X,.267,-.068,.055,.077,.196,0xbf461d,coat);
      m.box(X,.252,-.068,.059,.011,.181,0x7f331e,coat)
    }
  }
  board(m,0,.306,-.068,.896,.044,.179,.016,0xeb5927);
  board(m,0,.346,-.163,.137,.043,.973,.013,citrus);
  board(m,0,.368,-.223,.032,.005,.677,.002,0x432a20,rubber);
  for(const side of sides){
    m.box(side*.019,.37,-.223,.004,.004,.674,0xb49e83,alloy);
    if(!remote)for(let j=0;j<6;j++){
      m.box(side*.032,.369,-.509+j*.069,.016,.002,.003,0x712f1d,rubber)
    }
  }
  if(!remote)for(const z of [-.601,.285])for(const s of sides)bolt(m,[.043*s,.368,z]);
  // Fairlead directly under the main block. A little metal glints at the
  // two screws inside the black cheeks. The line runs down between them.
  m.cyl(0,.376,.219,.045,.018,0x868987,12,.039,chrome);
  loop(m,[0,.399,.219],.021,[1,0,0],.006,steel);
  for(const side of sides){
    line(m,[side*.016,.424,.218],[side*.016,.469,.218],.022,graphite,rubber,8,true);
    if(!remote)bolt(m,[side*.038,.448,.218],[side,0,0],.008)
  }
  line(m,[-.029,.45,.219],[.029,.45,.219],.021,0x616365,alloy,10);
  line(m,[-.025,.395,.142],[.025,.395,.142],.011,steel,chrome,8,true)
}
function fittings(m,side,remote){
  // Webbing lies over the skipper's shoes, on adjustable lacing.
  const path=[[.011,.293],[.136,.205],[.352,.176],[.573,.159],
    [.782,.166],[1.029,.181],[1.192,.19],[1.304,.214]];
  const x=.232*side;
  loft(m,path.map(([z,y])=>[[x-.034,y-.004,z],[x,y,z],[x+.034,y-.004,z]]),
    (i,j)=>j===1?0x343b40:0x21282d,weave);
  const high=side*.373;
  line(m,[x-.033,.21,1.304],[x+.033,.21,1.304],.008,0xaaaeb5,alloy,8,true);
  for(const s of sides){
    line(m,[x+s*.026,.211,1.304],[x+s*.011,.19,stern+.002],.005,0xf5e8cc)
  }
  const ring=[x,.192,stern-.014];
  loop(m,ring,.018,[1,0,0],.0048,steel,chrome,10);
  line(m,[side*.41,sheer(1.744)+.004,1.743],[side*.41,sheer(1.744)+.022,1.743],
    .023,0x8e8984,alloy,10,true);
  loop(m,[side*.41,sheer(1.744)+.037,1.743],.018,[0,0,1],.0054,steel);
  if(remote)return;
  for(const h of [-1,1]){
    const a=path.slice(0,-1);
    a.forEach(([z,y],i)=>{
      const [Z,Y]=path[i+1],X=x+.029*h;
      line(m,[X,y-.002,z],[X,Y-.002,Z],.0012,0x9a9185,cord,4)
    })
  }
  for(const [z,y] of [[1.246,.201],[.035,.273]]){
    line(m,[x-.031,y,z],[x+.031,y,z],.005,0x272829,rubber,5,true)
  }
  for(const z of [1.639,-1.101]){
    const W=width(z),h=sheer(z);
    const X=side*W*.839;
    const ends=[X,h+.018,z-.035],endb=[X,h+.018,z+.035];
    m.box(X,h+.004,z,.043,.011,.124,0x8c939a,alloy);
    line(m,ends,endb,.01,steel,chrome,8,true);
    for(const d of sides){
      line(m,[X,h+.015,z+d*.028],[X,h+.031,z+d*.036],.008,steel,chrome);
      bolt(m,[X,h+.01,z+d*.052])
    }
    line(m,[X,h+.031,z-.081],[X,h+.031,z+.081],.007,steel,chrome,8,true)
  }
  // Reinforcement and a recessed drain bung, high enough to clear spray.
  m.box(high,.263,1.465,.049,.276,.018,0xa04627,coat);
  line(m,[.133*side,.112,1.472],[.133*side,.112,1.452],.033,0xdcd2bf,coat,14,true);
  line(m,[.133*side,.112,1.454],[.133*side,.112,1.441],.023,graphite,rubber,10,true)
}
function turns(m){
  // Two connected, slightly flattened coils kept off the hiking straps.
  // The live end of the blue one is picked up by the sheet hand.
  let prev=null;
  for(let i=0;i<=56;i++){
    const a=.19+i*.47,f=i/56;
    const point=[.13+.067*Math.cos(a)*(1-.27*f)+.012*(1-f),
      .067+.013*f+.002*Math.sin(2*a+.16),-.326+.182*Math.sin(a)*(1-.14*f)];
    if(prev)line(m,prev,point,.0044,scarlet,braid,5);
    prev=point
  }
  line(m,prev,[.059,.14,-.73],.0043,scarlet);
  line(m,[.059,.14,-.73],[0,.083,-.885],.0043,scarlet);
  prev=null;
  for(let i=0;i<=62;i++){
    const a=i*.467,f=i/62;
    const point=[.012+(.117+.021*Math.cos(2*a-.145))*Math.sin(a)*(1-.41*f),
      .069+.017*f+.003*Math.sin(2*a),1.177+.171*Math.cos(a)*(1-.26*f)];
    if(prev)line(m,prev,point,.0058,blue,braid,5);
    prev=point
  }
}
export function hullGeometry(remote=false,standingRig){
  const m=new Batch();
  skin(m,remote);
  for(const s of sides){
    hatch(m,.159*s,remote);
    fittings(m,s,remote)
  }
  casework(m,remote);
  if(!remote)turns(m);
  // Rudder gudgeons are through-bolted into the transom.
  for(const [z,y] of [[1.779,.373],[1.701,.122]]){
    m.box(0,y,z,.191,.053,.027,0x737a7e,alloy);
    m.box(0,y,(z+1.831)*.5,.048,.033,1.831-z,0x868e92,alloy);
    m.cyl(0,y,1.824,.026,.059,steel,10,.026,chrome);
    if(!remote)for(const s of sides)bolt(m,[s*.071,y,z+.014],[0,0,1],.012)
  }
  standingRig?.(m,remote);
  return m.geometry()
}
