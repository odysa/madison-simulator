/**
 * Lake-facing pavilion. Figures 3A and 3B in the National Register survey
 * show the nine lights below the balcony and the five openings above it.
 * https://npgallery.nps.gov/AssetDetail/NRIS/15000255 (photos 8–10)
 * Positive local z points toward the lake, x toward the Union Theater.
 */
import {PI,random} from './geo.js';
import {shade,rgb,unit} from './mesh.js';
import {unionBase} from './landmark-floor.js';
import {arch,limestone} from './landmark-kit.js';
import {casement,halfLight,green} from './landmark-masonry.js';
import {ENAMEL,CUT_STONE,PAVING,BRONZE,COLUMN,DENTIL,IRON_SASH,BALUSTER,PATINA} from './landmark-surfaces.js';

const trim=0xe3d4b9,shadow=0x91816a,base=0xc6b69c,edge=0xf3e9d9;
const front=PI+unionBase.a;
const point=(x,z,a)=>({x,z,s:Math.sin(a),c:Math.cos(a),angle:a});
const circle=(x,z,r,a)=>point(x+r*Math.sin(a),z+r*Math.cos(a),a);
const at=(p,y,d=0)=>[p.x+p.s*d,y,p.z+p.c*d];

function tangent(m,local,p){
  local(PI);
  m.at(...m.point(p.x,0,p.z),front-p.angle)
}

// Revolve a section on the facade. Adjoining bays share the same arc, so
// coping, drip edges and cornices continue through the stone pier centers.
// Profile entries give the end height, outward projection and face finish.
function course(m,path,profile){
  const length=[0];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    length.push(length[i-1]+Math.hypot(b.x-a.x,b.z-a.z))
  }
  for(let j=1;j<profile.length;j++){
    const [lo,d]=profile[j-1],[hi,f,color,mat=CUT_STONE,scale=1.216]=profile[j];
    if(color===undefined)continue;
    const v=mat===PAVING?lo/scale:0,t=mat===PAVING?hi/scale:1,c=rgb(color);
    for(let i=0;i<path.length;i++){
      const p=path[i],k=m.tile.length,u=length[i]/scale;
      const n=unit([p.s*(hi-lo),d-f,p.c*(hi-lo)]);
      m.v(at(p,lo,d),n,c,u,v,mat);
      m.v(at(p,hi,f),n,c,u,t,mat);
      if(i)m.idx.push(k-2,k,k+1,k-2,k+1,k-1)
    }
  }
}

// The curved first story meets the straight glazed vestibules with very
// shallow reverse curves. Centers and radii fit the surveyed footprint so
// the player can approach each sill without walking through the masonry.
const lower=a=>circle(.41,35.615,7.8,a);
const upper=a=>circle(.24,34.17,5.173,a);
const run=(curve,angle,n)=>Array.from({length:n+1},(_,j)=>curve(angle*(2*j/n-1)));
function balconyPath(n){
  return [point(-10.583,38.333,-.02),point(-8.384,38.348,-.18),point(-7.282,38.783,-.52),
    point(-6.676,39.181,-.79),...run(lower,1,n),point(7.595,39.374,.557),
    point(8.376,39.131,.22),point(9.344,38.937,.137),point(10.44,38.813,.016)]
}

function rathskeller(m,local,lod){
  const path=balconyPath(lod?9:18);
  local(PI);
  if(lod){
    course(m,path,[[-1.43,-.094],[2.332,-.094,base,PAVING],
      [2.732,.327,base],[2.987,.38,trim],[3.834,.179,trim,BALUSTER,.272],
      [3.989,.218,limestone]])
  }else{
    // Sandstone courses beneath the windows. The wall stops at the
    // opening, leaving both the reveals and the shaded lintel visible.
    course(m,path,[[-.69,-.289],[1.876,-.289,0x443b32]]);
    course(m,path,[[-1.403,.036],[-1.162,.036,0x9b9181],[-1.101,.004,base],
      [-.483,.004,0xb3a48d,PAVING],[1.763,.004],[2.088,.004,0xcebea8,PAVING],
      [2.126,.081,0xa1927e],[2.166,.081,base],[2.277,.229,shadow],[2.442,.229,trim],
      [2.457,.32,0x7d6f5f],[2.522,.32,base],[2.726,.398,trim],[2.735,.484,shadow],
      [2.852,.484,trim],[2.926,.407,limestone],[2.993,.407,0xb7a790],[2.993,-.593,base]]);
    course(m,path,[[2.263,.241],[2.434,.241,0xddceb2,DENTIL,.328]]);
    // Deep ledges read dark in the perpetual shade below the rotunda.
    course(m,path,[[2.989,.332],[3.106,.332,base],[3.125,.067,trim],
      [3.825,.067],[3.825,.309,shadow],[3.893,.309,limestone],[3.924,.371,base],
      [3.998,.371,0xb9ab94],[4.025,-.077,trim],[3.825,-.077,base],[3.825,.067,shadow]]);
    const rail=[[-10.494,38.346,-.016],[-8.244,38.396,-.337]].map(v=>point(...v));
    rail.push(...run(lower,1,9),point(8.367,39.133,.226),point(10.353,38.813,.029));
    for(let j=0;j<rail.length;j++){
      const a=rail[j],b=rail[j+1];
      if(b){
        const p=at(a,3.061,.183),q=at(b,3.061,.183);
        const count=Math.round(Math.hypot(q[0]-p[0],q[2]-p[2])/.262);
        m.quad(p,q,at(b,3.846,.183),at(a,3.846,.183),trim,BALUSTER,count)
      }
      if(j===0||j===1||j===2||j===5||j===8||j>=11){
        tangent(m,local,a);
        m.box(0,3.482,.154,.291,.821,.413,trim,PAVING,.812);
        m.box(0,3.796,.151,.344,.099,.463,base,CUT_STONE);
        local(PI)
      }
    }
  }
  const low=-.498,high=1.779;
  for(let j=-4;j<=4;j++){
    tangent(m,local,lower(j*2/9));
    if(lod)m.panel(0,.643,-.011,1.356,2.236,0xdde5df,IRON_SASH,4,5);
    else sash(m,j,low,high)
  }
  if(lod)return;
  // The short masonry returns are unglazed. Keep the vines clear of
  // the doorways and wrap them onto the cornice below the balustrade.
  local(PI);
  for(const p of [path.slice(0,5),path.slice(-5)]){
    course(m,p,[[low-.004,.003],[high+.01,.003,0xd1c0a7,PAVING]])
  }
  for(const j of [-4,-2,0,1,4]){
    tangent(m,local,lower(j*2/9));
    vine(m,j===4?.862:-.862,j+87)
  }
  // Arched panel on the stone cheek visible at left in photo 9. Keep
  // the recessed metal surface plain where the relief isn't legible.
  tangent(m,local,point(-9.223,38.352,-.011));
  shoulder(m);
  vine(m,-.726,101);
  tangent(m,local,point(9.189,38.987,.151));
  vine(m,-.312,133)
}

function shoulder(m){
  const top=1.077,r=.393,z=.049,metal=0x43544f;
  m.panel(0,.393,z,.789,1.378,metal,PATINA);
  for(const s of [-1,1]){
    m.panel(s*.402,.393,z+.031,.044,1.368,0xa8865a,BRONZE);
    m.panel(s*.476,.393,z+.021,.105,1.368,trim,CUT_STONE)
  }
  const p=(j,d,h)=>[d*Math.cos(PI*j/11),top+d*Math.sin(PI*j/11),h];
  for(let j=0;j<11;j++){
    m.tri([0,top,z],p(j,r,z),p(j+1,r,z),metal,PATINA);
    m.quad(p(j,.381,.084),p(j,.424,.084),p(j+1,.424,.084),p(j+1,.381,.084),0xa8865a,BRONZE);
    m.quad(p(j,.419,.07),p(j,.529,.07),p(j+1,.529,.07),p(j+1,.419,.07),trim,CUT_STONE)
  }
  m.box(0,-.324,.056,1.144,.116,.147,limestone,CUT_STONE)
}

function sash(m,j,low,high){
  const theta=1/9,half=7.8*Math.sin(theta),end=7.8*(Math.cos(theta)-1);
  const c=(low+high)*.5,h=high-low,w=1.309,a=w*.5,d=-.147;
  const co=shade(0xd4c4ac,.935+.047*Math.sin(j*7.391));
  m.panel(0,c,d-.024,w+.062,h+.051,0x252822);
  m.panel(0,c,d,w,h,0xe4e8db,IRON_SASH,4,5);
  for(const s of [-1,1]){
    const u=s*(a+.045),v=s*(half+.003);
    // Continuous tapered jamb, recessed front stop and painted sash.
    m.quad([v,low,end],[u,low,-.025],[u,high,-.025],[v,high,end],co,PAVING,
      (a+.045-half)*s/1.216,h/1.216,j*.366,low/1.216,[s*.102,0,.995]);
    m.quad([u,low,-.025],[u,low,d-.011],[u,high,d-.011],[u,high,-.025],
      shade(co,.739),CUT_STONE,1,1,0,0,[-s,0,0]);
    const stop=s*(a-.033);
    m.panel(s*(a+.008),c,d+.064,.083,h+.029,green,ENAMEL);
    m.quad([stop,low,d-.005],[stop,low,d+.064],[stop,high,d+.064],[stop,high,d-.005],
      green,ENAMEL,1,1,0,0,[-s,0,0]);
    m.panel(s*(a-.038),c,d+.055,.015,h-.014,0x808878,ENAMEL);
    m.panel(0,c+s*(h*.5-.031),d+.033,w,.081,green,ENAMEL)
  }
  m.box(0,high+.032,-.056,1.453,.176,.195,co,CUT_STONE);
  m.panel(0,high-.075,d+.035,w,.03,0x242c26);
  m.box(0,low-.076,-.032,1.527,.127,.282,base,CUT_STONE);
  m.quad([-.762,low-.028,.132],[.762,low-.028,.132],[.762,low+.018,-.159],
    [-.762,low+.018,-.159],limestone,CUT_STONE);
  m.panel(0,low-.149,.028,1.434,.026,0x75685a);
  m.box(0,low+h*.401,d+.034,w,.057,.067,0x48544e,ENAMEL);
  m.panel(0,low+h*.401+.022,d+.072,w,.012,0x8a9884,ENAMEL)
}

function vine(m,x,seed){
  const r=random(seed+785892),color=r()<.45?48:49;
  for(let k=0;k<3;k++){
    let a=[x,-1.238,-.022];
    const dir=k===0?0:k===1?-1:1,height=2.94+.49*r(),phase=seed*1.343+k;
    for(let j=1;j<15;j++){
      const f=j/14,y=-1.238+height*f;
      const s=.064+.039*Math.sin(y*4.781+phase)+Math.max(0,y-1.636)*.483;
      const u=x+s*dir+.047*Math.sin(y*3.756+phase)+.058*(r()-.5);
      const d=.012+.021*r()+Math.max(0,y-1.992)*.943;
      const b=[u,y,d],w=.015*(1-.69*f);
      m.quad([a[0]-w,a[1],a[2]],[a[0]+w,a[1],a[2]],[u+w,y,d],[u-w,y,d],0x574134);
      a=b;
      if(r()<(j<5?.64:.246))continue;
      const count=1+Math.floor(4*r());
      for(let i=0;i<count;i++){
        const t=(r()-.5)*4.273,D=d+.008+r()*.016,L=.035+r()*.064;
        const S=Math.sin(t)*L,C=Math.cos(t)*L;
        const tile=r()<.78?color:49;
        const co=shade(tile===48?0xc3ae82:0xde9b83,.76+.287*r());
        m.quad([u-C,y-S,D],[u+C,y+S,D],[u+C-2*S,y+S+2*C,D+.058],
          [u-C-2*S,y-S+2*C,D+.051],co,tile,1,1,0,0,[0,.36,.933])
      }
    }
  }
}

function upperWindows(m,local,lod){
  const steps=lod?10:25;
  local(PI);
  const body=run(upper,PI*.5,steps);
  // The attic, entablature and cornice are circular. The glazing is set
  // back against five flat chord faces inside that curve.
  if(lod)course(m,body,[[2.887,-.158],[12.929,-.158,trim,PAVING],
    [13.491,.386,base],[13.693,.392,edge],[13.806,.043,trim],
    [15.218,.043,trim,PAVING],[15.416,.171,edge]]);
  else{
    course(m,body,[[2.861,-.145],[3.247,.049,base],[3.413,.067,trim],
      [3.437,-.131,edge],[9.657,-.131,0xe3d4bc,PAVING],
      [9.747,.078,base],[9.862,.078,trim],[9.896,.018,base],
      [12.244,.018,0xe5d7be,PAVING],[12.315,.151,shadow],
      [12.422,.167,trim],[12.562,.094,trim],[13.043,.094,limestone],
      [13.16,.348,shadow],[13.412,.415,trim],[13.452,.511,base],
      [13.573,.511,edge],[13.672,.068,base],[15.142,.068,trim,PAVING],
      [15.203,.236,shadow],[15.328,.236,edge],[15.363,.13,trim],
      [15.481,.13,0x706d5e,BRONZE]]);
    course(m,body,[[13.147,.402],[13.382,.402,limestone,DENTIL,.343]]);
  }
  for(let j=-2;j<=2;j++){
    tangent(m,local,upper(j*PI/5));
    casement(m,0,3.509,-.119,1.734,3.487,4,8,green,true);
    halfLight(m,0,7.255,-.109,.869,trim,green,5);
    if(lod)continue;
    m.box(0,7.132,-.032,2.122,.133,.293,base,CUT_STONE);
    m.panel(0,7.019,.126,1.981,.052,shadow,CUT_STONE);
    m.box(0,8.236,.074,.216,.422,.203,limestone,CUT_STONE);
    m.box(0,8.442,.127,.277,.068,.244,edge,CUT_STONE);
    // Scroll-ended keystones above each semicircular transom.
    for(let k=0;k<2;k++){
      const r=k?.049:.084,w=k?.134:.118;
      m.tube([-w,8.111,.196],[w,8.111,.196],r,r,k?shadow:trim,7,CUT_STONE,1,true)
    }
  }
  if(lod)return;
  // Four fluted Doric piers, projecting beyond the flanking archivolts.
  for(const j of [-1.5,-.5,.5,1.5]){
    tangent(m,local,upper(j*PI/5));
    m.box(0,7.774,-.081,.711,8.782,.513,trim,CUT_STONE);
    m.panel(0,7.817,.183,.586,8.569,limestone,COLUMN,.357);
    for(const [y,w,h,d,c] of [[3.326,.897,.457,.371,base],[3.629,.836,.178,.29,trim],
      [11.787,.767,.122,.228,trim],[12.026,.849,.237,.276,base],[12.203,.975,.161,.322,edge]])
      m.box(0,y,d*.5-.034,w,h,d,c,CUT_STONE)
  }
  for(let j=-7;j<=7;j++){
    tangent(m,local,upper(j*PI/15));
    // Inset, solid blind arcade, including the rounded inner soffit.
    const y=14.374,r=.336;
    m.panel(0,14.097,.086,r*2,.56,0xae9c85,CUT_STONE);
    let p=[r,y,.083];
    for(let k=1;k<=7;k++){
      const t=PI*k/7,q=[r*Math.cos(t),y+r*Math.sin(t),.083];
      m.tri([0,y,.083],p,q,0xad9e87,CUT_STONE);p=q
    }
    arch(m,0,y,.112,r,.093,limestone,7);
    for(const s of [-1,1]){
      m.panel(s*.381,14.086,.213,.091,.572,trim,CUT_STONE);
      m.panel(s*.375,y,.223,.146,.062,edge,CUT_STONE)
    }
  }
}

function dome(m,local,lod){
  local(PI);
  const x=.24,z=34.17,r=5.411;
  // The parapet hides the back half. Stop at the last curved ring and
  // close the apex with a fan so the roof has no zero-area pole faces.
  const n=lod?8:16,color=rgb(0x758a85),start=m.tile.length;
  for(let j=0;j<5;j++)for(let i=0;i<=n;i++){
    const theta=(i/n-.5)*PI,t=j*PI/10;
    const u=Math.cos(t)*Math.sin(theta),v=Math.sin(t),w=Math.cos(t)*Math.cos(theta);
    const k=m.tile.length;
    m.v([x+r*u,15.403+1.628*v,z+r*w],unit([u/r,v/1.628,w/r]),color,(1-i/n)*.5,j/5,14);
    if(i&&j)m.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
  const peak=m.tile.length;
  m.v([x,17.031,z],[0,1,0],color,.25,1,14);
  for(let i=start+4*(n+1);i<peak-1;i++)m.idx.push(i,i+1,peak);
  if(lod)return;
  // Fold each standing seam into the same rings as the shallow cap.
  // Its two visible faces meet along the raised bead.
  for(let j=-7;j<=7;j++){
    const a=j*PI/16;
    const seam=(t,s)=>{
      const d=(r+(s?-.013:.043))*Math.cos(t),side=.041*s;
      return [x+d*Math.sin(a)+side*Math.cos(a),15.405+(s?1.625:1.682)*Math.sin(t),
        z+d*Math.cos(a)-side*Math.sin(a)]
    };
    for(let k=0;k<5;k++){
      const u=k*PI/10,v=(k+1)*PI/10;
      m.quad(seam(u,-1),seam(u,0),seam(v,0),seam(v,-1),0x50615f,ENAMEL);
      m.quad(seam(u,0),seam(u,1),seam(v,1),seam(v,0),0x637672,ENAMEL)
    }
  }
  m.cyl(x,17.067,z,.225,.137,0x5c726c,12,.071,ENAMEL);
  // Pitched stone crown of the stepped pavilion behind the copper roof.
  for(const s of [-1,1]){
    const from=[x,20.036,35.434],to=[x+5.504*s,18.231,35.434];
    const pair=[[x,18.216,35.414],[to[0],18.216,35.414]];
    m.tri(pair[s<0?1:0],pair[s<0?0:1],from,0xd9cab0,9,2.32,1.03);
    m.tube(from,to,.138,.138,0xd8c5a9,5,CUT_STONE);
    m.tube([x,19.759,35.473],[to[0],17.955,35.473],.06,.06,base,4,CUT_STONE)
  }
}

export function rotunda(m,local,lod){
  rathskeller(m,local,lod);
  upperWindows(m,local,lod);
  dome(m,local,lod)
}
