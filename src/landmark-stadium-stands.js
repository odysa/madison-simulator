// Camp Randall's empty bowl. Spacing, portals and the red seat pattern
// follow the Dane County 2024 three-inch orthos, with approximate levels
// from the 2017 surface survey. The east stand goes up to at least row 70.
// https://dcimapapps.danecounty.gov/arcgisimg/rest/services/ColorOrtho3Inch2024Web/ImageServer
// https://uwbadgers.com/sports/2023/8/30/wisconsin-athletics-facilities-accessibility-ada-guide
// https://uwbadgers.com/facilities/camp-randall-stadium/4
import {spokes,tunnelWidth,aisleFraction} from './stadium-rim.js';
import {BLEACHERS} from './landmark-bleachers.js';

const stone=0xc7bba6,trim=0xe2ded0,lip=0x686662,silver=0xd4d3cd,
      shadow=0x383539,scarlet=0xa42f34,red=0xbd242b;
const mix=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
const up=(p,h)=>[p[0],p[1]+h,p[2]];

// Work in contiguous wedges. a,b are the left and right front corners
// of the row, c,d the corresponding points one row higher.
function strip(m,a,b,c,d,tint){
  m.quad(c,d,b,a,tint)
}

// The W is made from the benches themselves. Keep V continuous through
// the aisle cutouts and the colour changes for perspective filtering.
function benches(m,a,b,c,d,tint,start,end,w){
  const n=Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/.51);
  function span(l,r,color){
    m.quad(mix(c,d,l),mix(c,d,r),mix(a,b,r),mix(a,b,l),color,
      BLEACHERS,n*(r-l),start-end,l*n,end)
  }
  if(!w){span(0,1,tint);return}
  const outer=7.8+w*9.1,inner=7.8*(1-w);
  const z=(a[2]+c[2])*.5,dz=(b[2]+d[2])*.5-z;
  const cuts=[0,1];
  for(const z0 of [-outer,-inner,inner,outer])for(const side of [-1,1]){
    const u=(z0+side*2.68-z)/dz;
    if(u>.001&&u<.999)cuts.push(u)
  }
  cuts.sort((u,v)=>u-v);
  for(let i=1;i<cuts.length;i++){
    const l=cuts[i-1],r=cuts[i];
    if(r-l<.00001)continue;
    const k=Math.abs(z+dz*(l+r)*.5);
    span(l,r,Math.abs(k-inner)<2.68||Math.abs(k-outer)<2.68?red:tint)
  }
}

// One half of an aisle. Adjacent sections meet on the centreline.
// Recess the dark interiors below the lip, then close their sides.
function aisle(m,p,q,P,Q,opening,flip,detail,upper){
  const band=(a,b,c,d,color)=>flip?strip(m,b,a,d,c,color):strip(m,a,b,c,d,color);
  if(!opening){band(p,q,P,Q,stone);return}
  const a=mix(p,q,aisleFraction),A=mix(P,Q,aisleFraction);
  // Run the ramp beneath the grass at the mouth. It emerges 1.5 m
  // inside the tunnel, just beyond the playable edge of the field.
  const h=opening==='tunnel'?-p[1]-.45:-.04;
  // The dark lintel overlaps the survey behind the visible mouth.
  // Keep even the 16 m ground grid below the top of the ramp.
  const H=opening==='tunnel'?2.56-P[1]:h-(upper?.15:.86);
  band(up(p,h),up(a,h),up(P,H),up(A,H),shadow);
  band(up(P,H),up(A,H),P,A,0x1d2021);
  band(up(a,h),a,up(A,H),A,lip);
  band(a,q,A,Q,trim);
  // Pale concrete cheek and the low red rail above each opening.
  if(detail){
    band(P,A,up(P,.34),up(A,.34),stone);
    band(a,up(a,.18),A,up(A,.34),stone);
    band(up(a,.18),up(a,.28),up(A,.34),up(A,.44),scarlet)
  }
}

// Split only at the aisle openings, changes of rake and cross aisles.
// The west lower bowl is shaded by the upper deck. The far mesh keeps
// the silhouette and stairs but drops the openings and seat material.
function block(m,lod,left,right,{east,north,west,upper,tunnel}){
  const n=upper?36:70;
  const cuts=lod===2?[0,1]:upper?[0,.28,.43,1]:
    north?[0,.2,.28,.31,.4,.5,.63,.66,.76,1]:[0,.5,.66,.76,1];
  for(let j=1;j<cuts.length;j++){
    const t=cuts[j-1],u=cuts[j],f=(t+u)*.5;
    const passage=tunnel&&f<.2;
    const cross=north&&(t===.28||t===.63);
    const portal=upper?t===.28:t===.66||north&&t===.31;
    const width=upper?.054:.043;
    const leftWell=passage&&tunnel<0?'tunnel':portal&&!(tunnel<0&&t===.31);
    const rightWell=passage&&tunnel>0?'tunnel':portal&&!(tunnel>0&&t===.31);
    const gap=entry=>entry==='tunnel'?tunnelWidth:entry?.114:width;
    const gl=gap(leftWell),gr=gap(rightWell);
    const a=k=>mix(left(k),right(k),gl),b=k=>mix(left(k),right(k),1-gr);
    aisle(m,left(t),a(t),left(u),a(u),leftWell,false,!lod,upper);
    aisle(m,right(t),b(t),right(u),b(u),rightWell,true,!lod,upper);
    if(cross||lod===2){strip(m,a(t),b(t),a(u),b(u),cross?stone:0xaaa7a0);continue}
    if(!lod){
      // Low concrete cheek wall at the sides of each stair.
      const h=portal?.54:.23;
      m.quad(a(t),a(u),up(a(u),h),up(a(t),h),stone);
      m.quad(b(u),b(t),up(b(t),h),up(b(u),h),stone)
    }
    const tint=west&&f>.5?0x999490:silver;
    const groups=east&&t<.58?Math.ceil((u-t)*(lod?14:35)):1;
    for(let k=0;k<groups;k++){
      const start=t+(u-t)*k/groups,end=t+(u-t)*(k+1)/groups;
      const s=(start+end)*.5;
      const w=east&&s<.58&&s>.034?s/.58:0;
      benches(m,a(start),b(start),a(end),b(end),tint,start*n,end*n,w)
    }
  }
}

// Rear landings tuck under the east suite bank and the west overhang.
// At the north end they follow the curved arcade behind the scoreboard.
function landing(p){
  const [x,y,z]=p;
  if(z<-90){
    const X=x*1.068;
    return [X,y,-127.9+32*(X/78)**2]
  }
  return [Math.sign(x)*(82-.0018*z*z),y,z]
}

export function lowerBowl(m,lod){
  for(const side of [-1,1]){
    function spoke(i){
      const [x,z,X,Z]=spokes[i];
      // At midfield the rake starts gently and steepens toward the
      // suites. The final rise increases again at the north arc.
      const rise=i===0?19.858:16.65+Math.max(0,i-5)*.53;
      const rake=i===0?0:i>=6&&i<=9?3.36:4.8;
      return f=>[side*(x+(X-x)*f),1.081+rise*f-rake*Math.min(f,1-f),z+(Z-z)*f]
    }
    for(let i=0;i<spokes.length-1;i++){
      const l=spoke(side>0?i:i+1),r=spoke(side>0?i+1:i);
      block(m,lod,l,r,{east:side>0&&i>=3&&i<=5,north:i>=8,west:side<0&&i<9,tunnel:i===10?side:0});
      const a=l(0),b=r(0);
      // The pale strip beside each opening also needs a vertical front.
      const gap=tunnelWidth*aisleFraction;
      const A=i===10&&side<0&&lod<2?mix(a,b,gap):a;
      const B=i===10&&side>0&&lod<2?mix(a,b,1-gap):b;
      strip(m,up(A,-1.4),up(B,-1.4),A,B,scarlet);
      const L=l(1),R=r(1);
      strip(m,L,R,landing(L),landing(R),0x918a80);
      if(lod<2)strip(m,L,R,up(L,.36),up(R,.36),stone)
    }
  }
}

export function upperDeck(m,lod,a,b,x,h,H){
  const l=[a,26.212,-27.2],r=[b,26.212,-27.2];
  const L=[-x,h+.26,0],R=[x,H+.26,0];
  m.quad(up(r,-.72),up(R,-.26),up(L,-.26),up(l,-.72),0xb7afa2,10,8,4);
  strip(m,up(l,-.72),up(r,-.72),l,r,scarlet);
  block(m,lod,t=>mix(l,L,t),t=>mix(r,R,t),{upper:true})
}
