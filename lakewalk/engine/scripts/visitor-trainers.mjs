// Low-top canvas running shoes on the short red coat. The old pumps
// sat below an independent ankle island. Keep that bridge on its existing
// two-bone weights, replace the pumps with a flexible, rounded last.
import {cut} from './visitor-cut.mjs';
import {clip,ease,mix,tint,weave} from './visitor-shape.mjs';

const {hypot,abs,max,min,pow}=Math;
// From heel to toe, longitudinal position, centre drift, half-width,
// crown, then the height above the pavement beneath the tread.
const last=[
  [-66,.5,.631,44,4],[-62,.25,19,82,1.7],[-53,0,32.5,94,.5],
  [-26,-1,39.5,98,.3],[3,-2,40,97,.1],[25,-4,41.7,94,1.7],
  [48,-4.7,43,94,3.1],[70,-5,45.9,85,1.2],[91,-4.1,49.7,74,.3],
  [115,-3.2,51.7,65,.1],[136,-2.1,49.1,59,1.43],[159,-.9,42,52,4.7],
  [176,0,34.1,48,8.3],[187,.4,22.91,42.1,13.1],[193,.5,.736,37.4,18.78]
];
const profile=[1,.965,.837,.65,.393,0,-.393,-.65,-.837,-.965,-1];

export function trainers(m){
  const keep=[],take=[];
  for(const v of m.v){
    take.push(keep.length);
    if(v.cut!==cut.pump)keep.push(v);
    if(v.cut===cut.sock){
      // A little of the ribbed sock can show between the tongue and
      // the hem. Keep the foot below that inside the running shoe.
      const p=v.p,side=Math.sign(p[0]);
      const [x,,z]=m.J['L Foot'];
      const tuck=ease(130,74,p[1]);
      p[0]=mix(p[0],x*side,.24*tuck);
      p[2]=mix(p[2],z,.26*tuck);
      p[1]+=max(0,95-p[1])*.39
    }
  }
  m.tris=m.tris.filter(i=>m.v[i].cut!==cut.pump).map(i=>take[i]);
  m.v=keep;
  trainer(m,-1);trainer(m,1)
}

function trainer(m,side){
  const [x,,z]=m.J['L Foot'];
  const [u,,v]=m.J['L Toe0'];
  const length=hypot(u-x,v-z),s=(u-x)/length,c=(v-z)/length;
  const bone=side<0?5:10,flip=side<0;
  function point(a,h,b,color,kind=weave.canvas){
    return {p:[side*(x+c*a+s*b),h,z-s*a+c*b],
      uv:[a*.001,b*.001],kind,color,bone}
  }
  const outline=[...last.map(([b,t,w,,g])=>[t-w,b,g]),
    ...last.slice().reverse().map(([b,t,w,,g])=>[t+w,b,g])];
  const rows=[
    [.02,.943,0x38302c],[3.1,.986,0x4b3c33],[5.7,1.013,0x52463d],
    [6.6,1.017,0xd2c6ac],[14.8,1.03,0xe4dbcb],[20.3,1.026,0xddd4bd],
    [22.7,1.012,0x938268],[24.8,.935,0x88765f]
  ];
  const sole=m.loft(outline.length,rows.length,(_,row,i)=>{
    const [a,b,g]=outline[i%outline.length];
    const [y,k,color]=rows[row];
    const length=1.-.231*(1-k);
    const pad=max(.48,1-abs(b-34)*.005);
    const h=g+y*mix(.726,1.11,ease(171,61,b))+.73*pad;
    return point(k*a,h,53+(b-53)*length,color)
  },{flip});
  const center=m.vertex({...point(0,.1,72,0x3b322c),n:[0,-1,0]});
  for(let i=0;i<outline.length;i++)
    m.tris.push(center,sole+i+(flip?0:1),sole+i+(flip?1:0));

  function cross(b){
    let j=1;
    while(j<last.length-1&&b>last[j][0])j++;
    const lo=last[j-1],hi=last[j],t=clip((b-lo[0])/(hi[0]-lo[0]));
    return lo.map((a,i)=>mix(a,hi[i],t))
  }
  // The arch rolls into a drop at the toe. Suede wraps the heel, an
  // ecru insert sits under the laces and the forefoot bends upwards.
  function vamp(f,b,rise=0,dye=null,kind=weave.canvas){
    const [,drift,w,high,base]=cross(b);
    const start=base+19.1-3.6*ease(73,172,b);
    const arch=pow(max(0,1-f*f),.436);
    const height=mix(start,high,arch);
    const h=height+rise,a=drift+f*w*(.924+.041*ease(31,73,b));
    const color=b< -14?0x93372d:b>145||abs(f)>.89?0xab9381:
      abs(f)<.61&&b<119?0xb2a390:b<26?0xaa463c:0xe1d7c3;
    return point(a,h,b,dye??tint(color,.926+.076*arch),kind)
  }
  m.loft(profile.length-1,last.length,(_,j,i)=>vamp(profile[i],last[j][0]),{flip,closed:false});
  // Lay the eye stays and laces over the actual instep curve.
  for(const sign of [-1,1]){
    m.loft(2,5,(_,j,i)=>{
      const b=last[5+j][0];
      return vamp(sign*(.545+.078*i),b,1.58,i===1?0xefe6cf:0xb7a894)
    },{flip:sign===side,closed:false});
    for(let n=0;n<4;n++)m.loft(1,5,(t,row)=>{
      const x=mix(-.588,.588,row/4);
      const b=40+n*17.63+x*sign*14.1+(t-.5)*4.72;
      const lift=1.836+(1.-abs(x)/.588)*(sign>0?1.531:.72);
      return vamp(x,b,lift,0xeee7d7,weave.cord)
    },{flip,closed:false})
  }
}
