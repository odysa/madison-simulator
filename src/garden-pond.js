// Small ornamental pond at the south end of Allen Centennial Garden.
// All positions are taken from the same plan as the grade and railings.
import {TAU,random,closest,contains} from './geo.js';
import {unit,shade} from './mesh.js';
import {bough} from './botany.js';
import {clump} from './english-garden.js';
import {OAK,PAVING,GARDEN_POND,CUT_STONE} from './landmark-surfaces.js';
import {bx,bz,turn,span,planks,width,rails,water,pool,shore,tea,pondSeats} from './pond-site.js';

const red=0xb62e3f,trim=0xcd4150,wood=0xbeac93,oxblood=0x852330;

function bridge(m,lod){
  m.at(bx,0,bz,turn);
  const p=(v,d,h=0)=>[d*(width(v)+.144),planks(v)+h,v];
  const n=lod===2?4:lod?12:55;
  for(let i=0;i<n;i++){
    const a=-span+i*span*2/n,b=-span+(i+1)*span*2/n;
    // Recess the seam between weathered boards. Farther away a
    // continuous timber surface preserves the silhouette.
    const t=i&&!lod?a+.011:a;
    if(t>a)m.quad(p(a,-1),p(t,-1),p(t,1),p(a,1),0x88715b);
    m.quad(p(t,-1),p(b,-1),p(b,1),p(t,1),lod?wood:shade(wood,.893+.141*((i*19)%23)/23),
      OAK,(b-a)*.773,1.14,0,i*.279);
    for(const d of [-1,1]){
      const l=d>0?b:a,r=d>0?a:b;
      m.quad(p(l,d,-.057),p(r,d,-.057),p(r,d),p(l,d),0x816858,OAK,.192,.151);
      if(lod<2)m.quad(p(l,d*.91,-.305),p(r,d*.91,-.305),p(r,d*.91,-.048),p(l,d*.91,-.048),oxblood,OAK)
    }
  }
  if(lod<2){
    for(const d of [-1,1]){
      const v=d*(span+.031);
      m.box(0,planks(v)-.319,v,2.36,.623,.135,0xbeb4aa,CUT_STONE,.93,true)
    }
    for(const v of [-2.54,2.58])m.box(0,planks(v)-.58,v,1.864,.819,.255,0x756856,CUT_STONE,.73,true)
  }
  for(const d of [-1,1]){
    const pt=(v,h,f=0)=>[d*(width(v)+f),planks(v)+h,v];
    for(let i=0;i<rails.length;i++){
      const v=rails[i],x=d*width(v),y=planks(v);
      const end=!i||i===rails.length-1,top=end||i===4||i===6;
      const h=top?1.146:1.045;
      if(top||!lod)m.box(x,y+h*.5,v,top?.118:.084,h,top?.116:.088,red,OAK,0,true);
      if(top&&!lod){
        m.box(x,y+h-.04,v,.159,.041,.164,trim,OAK);
        m.cyl(x,y+h+.032,v,.089,.081,trim,7,.071,0,false);
        m.cyl(x,y+h+.082,v,.071,.026,red,7,.02)
      }
      if(!i)continue;
      const a=rails[i-1];
      if(lod===2){
        m.quad(pt(a,.993),pt(v,.993),pt(v,1.083),pt(a,1.083),red);
        continue
      }
      // One continuous, narrow handrail. The two centre bays widen
      // into overlooks while the X-bracing follows each panel.
      const overlap=.034;
      m.tube(pt(a-overlap,1.061),pt(v+overlap,1.061),.052,.052,trim,4);
      if(lod){
        m.quad(pt(a,.148),pt(v,.148),pt(v,.21),pt(a,.21),oxblood);
        continue
      }
      for(const y of [.195,.945])m.tube(pt(a,y),pt(v,y),.031,.031,red,4);
      m.tube(pt(a,.204,.017),pt(v,.931,.017),.029,.029,trim,4);
      m.tube(pt(a,.932,-.017),pt(v,.204,-.017),.029,.029,red,4)
    }
  }
  m.at()
}

// A walled terrace separates the pavilion from the lower gravel loop.
// The square posts stand on the terrace and leave the upper path open.
function pavilion(m,lod){
  const {x,z,y,r}=tea;
  m.at(x,0,z);
  const white=0xede7d7,h=9.848;
  m.box(0,y-.844,0,3.327,1.336,3.38,0xb0a494,46,1.275,true);
  m.box(0,y-.088,0,3.405,.176,3.454,white,CUT_STONE,.68,true);
  for(const d of [-1,1]){
    for(const a of [-r,r])m.box(d*r,(y+h)*.5,a,.167,h-y,.166,white,OAK,0,true);
    m.box(d*r,y+.991,0,.131,.098,3.06,white,OAK);
    if(!lod)for(let i=0;i<3;i++){
      const v=-r+i*2*r/3;
      if(i)m.box(d*r,y+.491,v,.089,1.024,.089,white,OAK);
      m.box(d*r,y+.124,v+r/3,.068,.075,2*r/3,white,OAK);
      for(const s of [-1,1])m.tube([d*r,y+.538+s*.411,v],[d*r,y+.538-s*.411,v+2*r/3],.038,.038,white,4)
    }
    // Low limestone return, with a projecting cap.
    const len=d>0?4.235:3.784,mid=d*(1.701+len*.5);
    m.box(1.503,6.28,mid,.262,1.482,len,0xb2a496,46,1.177,true);
    if(!lod)m.box(1.5,7.069,mid,.377,.096,len,0xbeb0a1,CUT_STONE,.854,true)
  }
  m.box(0,h-.129,0,4.092,.26,4.211,white,OAK);
  const eaves=[[-2.134,2.162],[2.134,2.162],[2.134,-2.162],[-2.134,-2.162]].map(([x,z])=>[x,h,z]);
  for(let i=0;i<4;i++)m.tri(eaves[i],eaves[(i+1)%4],[0,11.437,0],0xb2a79b,13,1.91,1.307);
  if(lod<2){
    m.cyl(0,11.553,0,.064,.409,0xb38846,6,.039);
    m.oval(0,11.723,0,.104,.12,.104,0xe6bd68,6,3);
    for(const s of [-1,1])for(const d of [-1,1])
      m.box(s*r,h-.379,d*r,.243,.28,.244,white,OAK,0,true)
  }
  m.at()
}

// Painted slats and two cast frames against the stone wall.
function benches(m,w,lod){
  const iron=0x394335,paint=0x839d82;
  for(const [x,z,a] of pondSeats){
    m.at(x,w.altitude(x,z),z,a);
    m.box(0,.446,0,1.817,.061,.472,paint,OAK,0,true);
    if(lod)m.box(0,.714,-.231,1.817,.471,.048,paint,OAK,0,true);
    else for(let j=0;j<5;j++)
      m.box(0,.527+.092*j,-.215-.012*j,1.817,.076,.048,paint,OAK,0,true);
    for(const u of [-.759,.759]){
      m.box(u,.36,-.198,.062,1.096,.073,iron,0,0,true);
      m.box(u,.242,.176,.068,.809,.063,iron,0,0,true);
      if(!lod)m.box(u,.647,-.007,.073,.047,.527,iron)
    }
    m.at()
  }
}

function stones(m,w,lod,r){
  // Follow the margins with individual, partly buried pieces of stone.
  for(let i=2;i<shore.length;i+=2){
    const x=shore[i-2],z=shore[i-1],dx=shore[i]-x,dz=shore[i+1]-z;
    const len=Math.hypot(dx,dz),C=dx/len,S=dz/len;
    const n=Math.ceil(len/(lod?.982:.52));
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,d=.191+r()*.124;
      const a=x+t*dx+S*d,b=z+t*dz-C*d;
      const y=w.altitude(a,b),angle=Math.atan2(dz,dx);
      m.at(a,0,b,angle);
      const radius=(.597+r()*.319)*len/n;
      const size=.314+r()*.201,base=Math.min(water-.423,y-.209),h=Math.max(water+.123,y+.052)+r()*.197;
      const color=shade(j%3?0x958777:0xb6a28c,.737+r()*.35);
      const count=lod?4:6;
      const vtx=[];
      for(let k=0;k<count;k++){
        const t=TAU*k/count+.19;
        const u=radius*Math.cos(t),v=size*Math.sin(t);
        vtx.push([[u,base,v],[u*(.457+.477*r()),h-(.227+r()*.596)*(h-water),v*.96],
          [u*.656,h-r()*.096,v*.581]])
      }
      for(let k=0;k<count;k++){
        const [A,B,D]=vtx[k],[E,F,G]=vtx[(k+1)%count];
        if(!lod){
          m.quad(E,A,B,F,shade(color,.677),46,.293,.442);
          m.quad(F,B,D,G,color,46,.326,.297)
        }else m.quad(E,A,D,G,color,46,.334,.445);
        m.tri(D,[0,h+.024,0],G,color,46,.31,.2)
      }
      m.at();
      if(!lod&&j%2===0){
        const u=a+S*.392,v=b-C*.392;
        clump(m,u,w.altitude(u,v)-.054,v,.296+r()*.48,0xe2dc9c,i%8?41:43,r,3)
      }
    }
  }
}

// Notched pads have slightly different tilt and hues. Scatter them
// in clusters rather than at a constant spacing along the bank.
function lilies(m,r){
  const xy=[];
  for(const [x,z,n] of [[-1114.24,25.83,13],[-1111.55,26.246,12],[-1115.698,30.945,12],[-1112.953,34.272,12],[-1105.376,30.124,10]]){
    for(let i=0;i<n;i++){
      const angle=TAU*r(),size=.092+r()*.113,rad=r()*1.433;
      const a=x+rad*Math.sin(angle),b=z+rad*Math.cos(angle);
      if(!contains(pool,a,b)||closest(pool,a,b,true).dist<size+.19||
        xy.some(([u,v,s])=>(u-a)**2+(v-b)**2<.67*(size+s)**2))continue;
      xy.push([a,b,size]);
      const y=water+.013+.016*r(),rot=TAU*r(),tint=shade(r()<.189?0xbc913b:0x778438,.779+r()*.346);
      const p=t=>[a+size*Math.sin(t),y+.011*Math.sin(t*3),b+size*Math.cos(t)];
      for(let j=0;j<7;j++)m.tri([a,y+.005,b],p(rot+j*.863),p(rot+(j+1)*.863),tint);
      if(i===1)m.cyl(a,y+.055,b,.039,.092,0xdcb981,6,.088)
    }
  }
}

function beds(m,w,lod,r){
  const sprig=(x,z,h,t,k)=>clump(m,x,w.altitude(x,z)-.083,z,h,t,k,r,lod?2:3);
  for(const [x,z,n,a,b,h] of [
    [-1115.51,23.25,12,1.883,.68,.527],[-1109.05,22.32,8,1.247,.69,.878],
    [-1105.509,25.791,18,1.322,1.96,1.258],[-1104.044,34.872,10,1.63,.796,.654],
    [-1117.79,33.684,9,1.834,.946,.746],[-1111.944,37.176,12,2.74,.717,.584],
    [-1096.871,29.852,19,1.069,1.841,1.177],[-1098.139,26.146,9,.79,1.391,.977]
  ]){
    const count=lod?Math.ceil(n*.426):n;
    for(let j=0;j<count;j++){
      const t=2.39996*j,d=Math.sqrt((j+.5)/count);
      const u=x+a*Math.sin(t)*d,v=z+b*Math.cos(t)*d;
      const tile=j%6===5?75:j%4===3?43:j%7===4?72:41;
      sprig(u,v,h*(.695+r()*.286+.44*(1-d))*(lod?1.337:1),
        tile===72?0xffb99d:tile===75?0xe79967:0xd1d49a,tile)
    }
  }
  if(lod)return;
  // Reeds grow at the edge of the channel, outside the handrails.
  for(const [x,z,n] of [[-1117.39,31.884,5],[-1106.885,27.491,5],[-1103.357,32.913,7],
    [-1110.756,24.722,3],[-1103.286,28.004,4],[-1098.224,29.238,8]]){
    for(let i=0;i<n;i++){
      const a=x+r()-.5,b=z+.704*(r()-.5),y=Math.max(water-.156,w.altitude(a,b)-.077);
      for(let j=0;j<2;j++){
        const t=r()*TAU;
        bough(m,[a,y,b],[.178*Math.sin(t),.572+r()*.739,.182*Math.cos(t)],.941,.04,
          shade(0xd2da94,.724+r()*.311),43,unit([Math.sin(t),1.032,Math.cos(t)]),.127)
      }
    }
  }
}

export function gardenPond(m,w,lod){
  m.at();
  m.flat([pool],water,0x26382f,GARDEN_POND);
  bridge(m,lod);
  pavilion(m,lod);
  if(lod===2)return;
  benches(m,w,lod);
  stones(m,w,lod,random(1238));
  beds(m,w,lod,random(149031));
  if(!lod)lilies(m,random(19056))
}
