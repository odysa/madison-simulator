import {cross,unit,vec,plus,rgb} from './mesh.js';

// Smooth adjacent rings while retaining crisp boundaries between enamel colors.
function sculpt(b,rings,paint){
  const n=rings[0].length,last=rings.length-1;
  const normals=rings.map((row,j)=>row.map((p,i)=>unit(cross(
    vec(rings[Math.max(0,j-1)][i],rings[Math.min(j+1,last)][i]),
    vec(row[(i+n-1)%n],row[(i+1)%n])
  ))));
  for(let i=0;i<n;i++){
    const k=(i+1)%n;
    for(let j=0;j<last;j++){
      const color=rgb(paint(j,i)),start=b.tile.length;
      for(const r of [j,j+1])for(const t of [i,k])b.v(rings[r][t],normals[r][t],color,0,0,0);
      b.idx.push(start,start+2,start+3,start,start+3,start+1);
    }
  }
}

const ink=0x32343b,bronze=0x65574b,red=0xc42d38,cream=0xffefd4,trim=0x90232b;
const sides=[-1,1];
function profiles(b,rows,paint,n=32){
  sculpt(b,rows.map(([x,y,z,w,d])=>Array.from({length:n},(_,i)=>{
    const t=2*Math.PI*i/n;
    return [x+w*Math.sin(t),y,z-d*Math.cos(t)]
  })),paint);
}

function booksAndBoots(b){
  b.box(0,-.02,0,1.38,.28,1.12,0xcbb799);
  b.box(0,.064,-.564,.22,.045,.01,bronze);
  function book(x,y,z,w,h,d,cover){
    b.box(x,y,z,w-.035,h-.024,d-.028,0x97846b);
    for(const s of sides){
      b.box(x,y+s*(h/2-.008),z,w,.016,d,cover);
      b.box(x,y+s*h*.17,z-d/2+.013,w-.04,.004,.004,bronze);
    }
    b.tube([x-w/2+.043,y,z-d/2],[x-w/2+.043,y,z+d/2],h*.49,h*.49,cover,12,0,0,true);
  }
  for(let i=0;i<3;i++)book(i%2?.04:-.03,.21+i*.18,.13,1.09,.18,.69,i%2?ink:bronze);
  for(const s of sides){
    const x=s*.305,y=s<0?.4:.26,knee=.82-s*.065;
    book(x,.19,-.37,.55,.14,.32,ink);
    if(s<0)book(x+.024,.33,-.366,.56,.14,.31,bronze);
    // Outsole, rounded toe, ankle and rolled leather cuff.
    profiles(b,[[x,y,-.387,.117,.179],[x,y+.034,-.387,.124,.185],
      [x,y+.048,-.387,.119,.18],[x,y+.098,-.378,.115,.167],
      [x,y+.13,-.344,.107,.122],[x,y+.19,-.318,.099,.099],
      [x,y+.225,-.318,.111,.11]],j=>j===0?ink:j===1?0xa27a54:0x674439,16);
    b.cyl(x,y+.222,-.318,.116,.033,0x49352e,16);
    for(let i=0;i<3;i++)for(const a of sides){
      b.tube([x+a*.057,y+.134+i*.023,-.45+i*.014],
        [x-a*.057,y+.157+i*.023,-.436+i*.014],.007,.007,0xbd936c);
    }
    profiles(b,[[x,y+.21,-.32,.093,.093],[x,y+.26,-.32,.116,.11],
      [s*.356,knee-.10,-.33,.143,.146],[s*.38,knee,-.33,.148,.155],
      [s*.38,knee+.087,-.32,.126,.136],[s*.37,knee+.139,-.31,.063,.074],
      [s*.37,knee+.147,-.31,.001,.001]],()=>bronze,16);
    b.tube([s*.135,.8,.08],[s*.38,knee,-.31],.184,.145,bronze,16);
  }
  b.oval(0,.81,.07,.36,.18,.27,ink);
}

function sweater(b){
  profiles(b,[[0,.83,.04,.265,.21],[0,.89,.035,.313,.245],[-.01,.925,.03,.319,.25],
    [-.02,.96,.026,.31,.24],[-.06,1.13,0,.307,.255],[-.115,1.31,-.024,.36,.265],
    [-.135,1.4,-.036,.366,.25],[-.145,1.47,-.043,.305,.214],[-.16,1.51,-.05,.217,.19]],
    (j,i)=>j<3?j===1?red:trim:i%2?cream:red,40);
  for(let i=0;i<3;i++)b.cyl(-.16,1.49+i*.028,-.05,.243-i*.006,.029,i===1?red:trim,32);
  function sleeve(a,c,r,t){
    const axis=unit(vec(a,c)),u=unit(cross(axis,[0,0,1])),v=cross(u,axis);
    const rings=[[0,r*.88],[.26,r],[.75,t*1.09],[1,t]].map(([f,radius])=>{
      const p=plus(a,vec(a,c),f);
      return Array.from({length:16},(_,i)=>{
        const angle=i*Math.PI/8;
        return plus(plus(p,u,radius*Math.cos(angle)),v,radius*Math.sin(angle))
      })
    });
    sculpt(b,rings,(j,i)=>i%2?cream:red);
  }
  for(const s of sides){
    const shoulder=[-.13+s*.29,1.36,-.03];
    const elbow=s>0?[.558,1.21,-.09]:[-.464,1.067,-.293];
    const paw=s>0?[.356,.931,-.35]:[-.46,1.52,-.24];
    sleeve(shoulder,elbow,.146,.103);
    b.oval(...elbow,.105,.104,.104,trim);
    sleeve(elbow,paw,.107,.079);
    b.tube(plus(paw,vec(paw,elbow),.14),plus(paw,vec(paw,elbow),.26),.09,.095,trim,16);
    b.oval(...paw,.115,.085,.109,ink);
    for(let i=-1;i<=2;i++){
      const [u,y,z]=paw;
      b.oval(u+i*.044-.022,y+(s>0?-.012:.023),z-.068,.032,.057,.062,0x454348,8,5);
    }
  }
}

function head(b){
  // Sweep the brow up at the temples and taper the pale blaze into the nose.
  const rows=[[-.296,.068,.09],[-.259,.179,.201],[-.217,.258,.287],
    [-.143,.312,.338],[-.07,.346,.381],[0,.354,.388],[.058,.353,.373],
    [.082,.36,.381],[.124,.35,.353],[.18,.313,.295],[.235,.246,.229],
    [.278,.166,.154],[.32,.081,.079],[.37,.002,.002]];
  const rings=rows.map(([h,w,d],j)=>Array.from({length:48},(_,i)=>{
    const angle=(i>24?i-48:i)*Math.PI/24;
    const taper=[1,1,1,1,1,.8,.46,.59,.73,.86,1,1,1,1][j];
    const t=angle*(1-(1-taper)*Math.exp(-((angle/.45)**4)));
    const c=Math.cos(t),front=Math.max(0,c);
    const brow=Math.exp(-((j-7)**2)/3)*(.028*Math.cos(4*t)-.018*c);
    const snout=.149*Math.exp(-((j-4)**2)/2.7)*front**18;
    const x=w*Math.sin(t);
    return [x-.19*h,h+.19*x+brow,-d*c-snout+.14*h]
  }));
  sculpt(b,rings,(j,i)=>{
    const mid=Math.min(i,47-i);
    if(j<6)return j<2?0xa99a82:0xd8c7aa;
    return mid<2?cream:ink
  });
  function line(points,widths,color){
    for(let i=1;i<points.length;i++){
      const r=widths[i];
      b.tube(points[i-1],points[i],widths[i-1],r,color,9);
      if(i<points.length-1)b.oval(...points[i],r,r,r,color,9,5);
    }
  }
  for(const s of sides){
    const at=(j,i)=>plus(rings[j][(48+s*i)%48],[s*.005,0,-.006],1);
    line([at(5,2),at(5,4),at(5,6)],[.002,.024,.002],0x19181b);
    b.oval(...at(5,4),.024,.022,.024,0x171719);
    b.oval(...plus(at(5,4),[0,.008,-.023],1),.007,.006,.005,cream,6,4);
    line([at(2,4),at(2,5),at(3,7),at(4,9),at(5,10)],[.003,.026,.039,.022,.002],ink);
    line([at(2,0),at(2,1),at(2,2)],[.006,.008,.002],0x422f29);
    line([at(7,2),at(7,4),at(7,7),at(7,11)],[.004,.019,.016,.003],ink);
  }
  b.oval(.012,-.054,-.533,.103,.074,.078,0x24242a,16,9);
  for(const s of sides)b.oval(.012+s*.044,-.046,-.598,.021,.014,.012,0x111116);
}

// Lawn east of Lakeside Steps, facing northwest toward the lakeside path.
export function terraceBadger(b,w){
  const x=92,z=12.5;
  b.at(x,w.altitude(x,z),z,-.65);
  w.circle(x,z,.65,'monument');
  booksAndBoots(b);
  sweater(b);
  b.at(...b.point(-.235,1.795,-.126),-.25);
  head(b);
  b.at();
}
