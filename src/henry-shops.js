// Retail frontages on the south side of the 300 block and around the
// Henry crossing. Offsets are metres along individual survey edges.
// See tests/henry-references.md for sources and estimates.
import {address,entrance,lettering} from './street-kit.js';
import {verticalBlade,neonWindow} from './state-200-100-blocks.js';
import {face,belt,blade,doors,recess,glazing,threshold} from './landmark-corridor-kit.js';
import {STREET_BRICK,CUT_STONE,ENAMEL,MILK_GLASS,GLASS,PAINTED_SASH,
  IRON_SASH,OAK,BRONZE,FRET} from './landmark-surfaces.js';

const cream=0xf4ecd9,ivory=0xe5d9bf,ink=0x212425,brass=0xcc9a52,pine=0x154f3a,
  stone=0xc0b299,red=0x99382e,teal=0x396964,oak=0x73432a;
const fabrics=[0x9a3b31,0xe9ba6b,0x426170,0x567457,0xe0cbaf,0xa36946,0x6c425d];

// A pair of display forms amongst the rails of vintage clothes.
function outfit(m,x,y,d,jacket){
  const wool=jacket?0xbe8356:0x334550,jeans=jacket?0x444a4f:0x857461;
  m.box(x,y+.044,d,.58,.08,.267,oak,OAK);
  m.cyl(x,y+.755,d,.026,1.4,brass,5);
  for(const s of [-1,1]){
    m.box(x+s*.107,y+.54,d,.189,.78,.112,jeans);
    m.tube([x+s*.219,y+1.342,d],[x+s*.301,y+.842,d+.063],.103,.073,wool,6);
    m.box(x+s*.102,y+.117,d+.039,.185,.116,.216,ink)
  }
  m.cyl(x,y+1.132,d,.238,.633,wool,8,.264);
  m.cyl(x,y+1.48,d,.075,.182,stone,8);
  m.tri([x-.096,y+1.45,d+.244],[x,y+1.19,d+.247],[x+.096,y+1.45,d+.244],cream);
  for(let k=0;k<3;k++)m.panel(x,y+.95+.092*k,d+.259,.026,.026,brass)
}

function terrace(m,level){
  if(m.buildingLod===2)return;
  const l=1.54,r=4.03,a=2.53,b=4.81,c=(l+r)/2,d=(a+b)/2;
  const floor=level(c,d),h=floor+2.22;
  const corners=[[l,a],[l,b],[r,b],[r,a]];
  for(let i=0;i<4;i++){
    const [x,z]=corners[i],[u,v]=corners[(i+1)%4],y=level(x,z);
    m.box(x,(h+y)/2,z,.055,h-y+.074,.055,ink,ENAMEL);
    m.tri([x,h,z],[u,h,v],[c,h+.588,d],i%2?0x138847:0x167640,ENAMEL);
    m.box((x+u)/2,h-.102,(z+v)/2,Math.abs(x-u)+.04,.229,Math.abs(z-v)+.04,0x136631,ENAMEL);
    if(i!==2){
      for(const height of [.158,.849])
        m.box((x+u)/2,floor+height,(z+v)/2,Math.abs(x-u)+.04,.036,Math.abs(z-v)+.04,ink);
      if(!m.buildingLod)for(let j=1;j<14;j++)
        m.box(x+(u-x)*j/14,floor+.51,z+(v-z)*j/14,.024,.68,.024,ink)
    }
  }
  lettering(m,'IRISH PUB',c,h-.094,b+.034,1.296,.126,cream);
  if(m.buildingLod)return;
  for(const x of [c-.581,c+.581]){
    const y=level(x,d);
    m.cyl(x,y+.373,d,.047,.742,ink,6);
    m.cyl(x,y+.751,d,.379,.052,oak,12,.379,OAK);
    for(const s of [-1,1]){
      const z=d+s*.642,low=level(x,z);
      for(const i of [-1,1])for(const j of [-1,1])
        m.box(x+.173*i,low+.235,z+.169*j,.032,.49,.032,ink);
      m.box(x,low+.47,z,.439,.066,.397,0x875c38,OAK);
      for(let k=0;k<4;k++)m.box(x,low+.57+.074*k,z+s*.212,.43,.062,.051,0x875c38,OAK)
    }
  }
  // Two-sided block marker on a short arm above the storefront.
  const origin=[m.x,m.y,m.z,Math.atan2(m.sin,m.cos)];
  m.box(.471,4.12,.74,.069,.076,1.48,ink);
  const centre=m.point(.471,3.561,1.024);
  for(const side of [-1,1]){
    m.at(...centre,origin[3]+side*Math.PI/2);
    m.oval(0,0,0,.431,.431,.046,ink,16,4);
    m.ring(0,0,.049,.387,.016,cream,20,4);
    address(m,'300',0,.045,.067,.186,cream);
    lettering(m,'BLOCK',0,-.146,.069,.376,.079,cream)
  }
  m.at(...origin)
}

// Display cases have a dark back, shallow shelves and a separate frame
// at the glass line. Their contents move in parallax as the player passes.
function display(m,l,r,y,h,kind,trim){
  const w=r-l,c=(l+r)/2;
  if(w<.28)return;
  const n=Math.max(1,Math.round(w/1.84));
  if(m.buildingLod){
    glazing(m,l,r,y,h,0,n,1,0xbac4c8);
    return
  }
  recess(m,l,r,y,h,.52,trim,ENAMEL);
  face(m,l,r,y,h,0x92a2a4,GLASS,-.52);
  const light=0xffdb9e;
  for(let i=0;i<n;i++){
    const b=w/n,x=l+b*(i+.5);
    if(i)blade(m,l+b*i,.056,y,h,.044,trim,ENAMEL,-.057);
    if(b<.76)continue;
    const left=x-b*.42,right=x+b*.42;
    if(kind==='fashion'&&i%4===1){
      outfit(m,x,y,-.245,i%8===1)
    }else if(kind==='fashion'){
      // Hanging rail, shirts with turned collars, folded stacks below.
      belt(m,left,right,y+1.22,y+1.255,-.22,brass,BRONZE,-.36);
      const count=Math.floor((right-left)/.36);
      for(let k=0;k<count;k++){
        const u=left+(k+.5)*(right-left)/count,d=-.314+k*.013;
        const cloth=fabrics[(i*3+k)%fabrics.length];
        m.panel(u,y+1.166,d,.016,.145,brass);
        m.quad([u-.12,y+.52,d],[u+.12,y+.52,d],[u+.133,y+1.08,d],[u-.133,y+1.08,d],cloth);
        m.quad([u-.19,y+.96,d+.012],[u+.19,y+.96,d+.012],[u+.128,y+1.102,d+.012],[u-.128,y+1.102,d+.012],cloth);
        m.tri([u-.052,y+1.117,d+.024],[u,y+1.038,d+.024],[u+.052,y+1.117,d+.024],cream)
      }
      for(let k=0;k<3;k++)m.box(x,y+.116+k*.072,-.235,.53,.066,.22,fabrics[(i+k+2)%7]);
    }else if(kind==='gifts'&&i%2===0){
      for(let k=0;k<3;k++){
        const u=x+(k-1)*b*.251;
        m.box(u,y+.606,-.291,.365,.583,.066,ivory);
        m.panel(u,y+.606,-.253,.303,.456,fabrics[(i+k)%7]);
        m.panel(u,y+.265,-.244,.168,.058,cream)
      }
      belt(m,left,right,y+.18,y+.238,-.138,oak,OAK,-.47)
    }else if(kind==='soap'||kind==='gifts'){
      const rows=kind==='soap'?3:2,count=Math.floor((right-left)/.208);
      for(let j=0;j<rows;j++){
        const base=y+.17+j*.41;
        belt(m,left,right,base-.058,base,-.138,ivory,OAK,-.48);
        for(let k=0;k<count;k++){
          const u=left+(right-left)*(k+.5)/count,a=(k*3+j+i)%7;
          const height=.13+(a%4)*.036;
          m.box(u,base+height/2,-.276,.142,height,.124,fabrics[a]);
          m.panel(u,base+height*.57,-.207,.098,.062,cream);
          if(kind==='soap')m.box(u,base+height+.022,-.278,.084,.046,.079,brass)
        }
      }
    }else if(kind==='cafe'||kind==='pub'||kind==='noodles'){
      const table=y+.35;
      belt(m,left,right,table-.085,table,-.106,oak,OAK,-.47);
      for(const s of [-1,1]){
        const u=x+b*.243*s;
        m.box(u,table+.079,-.214,.157,.156,.087,cream);
        m.panel(u,table+.079,-.165,.116,.028,red)
      }
      const drop=Math.min(h-y-.3,1.56);
      m.cyl(x,y+drop+(h-y-drop)/2,-.263,.011,h-y-drop,ink,4);
      m.cyl(x,y+drop,-.263,.184,.158,brass,9,.058,BRONZE);
      m.cyl(x,y+drop-.083,-.263,.137,.035,light,8,.145,MILK_GLASS)
    }
    m.panel(x,h-.113,-.314,b*.51,.042,light,MILK_GLASS)
  }
  belt(m,l,r,y-.078,y+.038,.071,trim,ENAMEL,-.04);
  belt(m,l,r,h-.16,h-.106,.042,trim,ENAMEL,-.04)
}

function sunshade(m,l,r,h,color){
  const edge=h-.55;
  m.quad([l,edge,1.17],[r,edge,1.17],[r,h,.044],[l,h,.044],color,ENAMEL);
  face(m,l,r,edge-.237,edge,color,ENAMEL,1.17);
  if(m.buildingLod)return;
  for(const x of [l,r])m.tri([x,edge,.044],[x,edge,1.17],[x,h,.044],color,ENAMEL);
  face(m,l,r,edge-.189,edge-.159,ivory,ENAMEL,1.18)
}

// Individual storefronts can share a floor. Keep the transom, display
// windows and kick plates aligned even on the sloping side streets.
function shop(m,l,r,top,level,foot,s){
  const {name,number,trim,sign=trim,paint=cream,kind}=s;
  const x=(l+r)/2,near=!m.buildingLod,post=s.post??.217;
  const a=l+post,b=r-post;
  const u=s.door??x,g=level(u),d=near?-.31:0;
  const wide=s.double??(r-l>7.8),half=wide?1.032:.573,L=u-half,R=u+half;
  const head=Math.max(g+2.52,top-(s.band??.85)),sill=g+(kind==='pub'?.68:.374);
  for(const [p,q] of [[l,a],[b,r]])blade(m,(p+q)/2,q-p,foot,top,.068,s.pier??trim,s.pier?CUT_STONE:ENAMEL);
  for(const [p,q] of s.window?[[a,b]]:[[a,L],[R,b]]){
    if(q<=p)continue;
    face(m,p,q,foot,sill,trim,ENAMEL);
    if(q-p<.43)face(m,p,q,sill,head,trim,ENAMEL);
    else display(m,p,q,sill,head,kind,trim);
    if(near&&q-p>.68){
      face(m,p+.08,q-.08,sill-.26,sill-.106,s.base??ink,kind==='skylight'?FRET:ENAMEL,.018);
      if(kind==='pub')m.panel((p+q)/2,g+1.76,-.05,(q-p)*.73,.423,0xbca270,GLASS,1,1)
    }
  }
  if(!s.window){
    face(m,L,R,foot,g+.03,stone,CUT_STONE);
    recess(m,L,R,g,head,-d,trim,ENAMEL);
    threshold(m,level,L,R,d,.36,g);
    if(wide)doors(m,u,g,d,1,s.doorColor??trim);
    else{
      face(m,L,R,g,g+2.38,s.doorColor??trim,ENAMEL,d);
      face(m,L+.114,R-.114,g+.25,g+2.19,0xd6dbd0,GLASS,d+.03);
      if(near){
        m.box(R-.147,g+1.087,d+.133,.041,.638,.051,brass,BRONZE);
        m.panel(u,g+.977,d+.061,.975,.084,trim,ENAMEL)
      }
    }
    face(m,L,R,g+2.36,head,trim,ENAMEL,d);
    for(const p of [L,R])blade(m,p,.09,g,head,.075,trim,ENAMEL,d);
    if(name)entrance(m,name,u,g,d);
    if(near&&number)address(m,number,u,g+2.296,d+.158,.128,cream);
  }
  if(s.terrace)terrace(m,level);
  belt(m,a,b,head,top,.144,sign,ENAMEL);
  if(m.buildingLod===2)return;
  const y=(top+head)/2,w=b-a;
  if(kind==='soap'){
    const colors=[0xeeb4aa,0xdfd19e,0xb2d7c8,0xb2bfd8,0xe3bfd2];
    for(let i=0;i<30;i++)face(m,a+w*i/30,a+w*(i+1)/30,head,top,colors[i%5],ENAMEL,.16);
    m.box(x,y,.194,w*.782,.628,.075,cream,ENAMEL);
    for(const j of [-1,1])m.panel(x,y+j*.277,.238,w*.754,.03,brass)
  }else if(kind==='noodles'){
    m.oval(x,y,.232,2.496,.675,.164,0x932320,24,4);
    m.oval(x,y,.326,2.38,.59,.108,0xac3022,24,4);
    lettering(m,'NOODLES',x,y+.117,.458,3.324,.428,cream);
    lettering(m,'COMPANY',x,y-.241,.459,1.866,.175,ivory)
  }else if(near){
    for(const j of [head+.073,top-.073])m.panel(x,j,.156,w-.11,.032,s.rule??brass)
  }
  if((name||s.title)&&!s.noLabel&&kind!=='noodles')
    lettering(m,s.title??name,x,y,kind==='soap'?.26:.18,(kind==='soap'?.682:.851)*w,Math.min((top-head)*.55,s.size??.424),paint);
  if(s.shade)sunshade(m,a,b,head+.054,s.shade);
  if(s.blade)verticalBlade(m,l+(s.blade.x??.85),s.blade.y0,s.blade.y1,s.blade);
  if(!near)return;
  if(s.neon){
    const nx=s.neon.x!=null?l+s.neon.x:(a+L)/2;
    if(L-a>1.3||s.neon.x!=null)neonWindow(m,nx,sill+1.22,-.16,.96,.34,s.neon.col??0xffd268,s.neon.text)
  }
  if(s.pier){
    for(const v of [l+post/2,r-post/2]){
      for(const j of [-1,0,1])blade(m,v+j*post*.25,.041,g+.184,top-.34,.11,ivory,CUT_STONE,.062);
      for(const v0 of [g+.06,top-.166])m.box(v,v0,.07,post+.12,.185,.24,s.pier,CUT_STONE)
    }
  }
  if(!s.shade&&w>2)for(const u of [a+w*.18,b-w*.18]){
    m.tube([u,top-.08,.034],[u,top+.021,.534],.023,.023,ink,5);
    m.cyl(u,top-.036,.524,.113,.114,ink,8,.051);
    m.cyl(u,top-.099,.524,.098,.021,0xffe8bf,8,.098,MILK_GLASS)
  }
}

// A shop row only runs along its addressed edges. The survey also contains
// several service courts on the back of these lots.
function row(wall,h,fronts,upper={},crown){
  const masonry=[STREET_BRICK,wall];
  const floors=upper.n===0?[]:[{wall:masonry,sill:stone,sash:PAINTED_SASH,
    bays:[{p:2.85,w:1.37,h:1.67,y:.48,c:2,r:2}],...upper}];
  const zones=[[{wall:masonry,h,bays:[{p:3.84,w:1.73,h:1.8,y:.59}]},...floors]];
  const index=new Map();
  for(const [edge,shops] of Object.entries(fronts)){
    index.set(Number(edge),zones.length);
    zones.push([{h,wall:masonry,draw(m,e,top,level,foot){
      let l=0;
      for(const s of shops){
        const r=s.end??e.len;
        shop(m,l,r,top,level,foot,s);
        l=r
      }
    }},...floors])
  }
  return {zones,pick:e=>e.ring?0:index.get(e.index)??0,crown:crown??{type:'cornice',tint:0x654939,d:.327}}
}
const cap=tint=>({type:'coping',h:.28,tint,d:.153});
const skylight={kind:'skylight',trim:ink,post:.367,pier:ivory,sign:stone,paint:ink};
const wing={window:true,title:'BAKED WINGS',trim:ink,sign:0xa42f28,kind:'cafe'};
export const henryShops=new Map([
  [425409547,row(0xc4b48f,3.88,{1:[
    {name:'Ragstock',number:'329',trim:0x79b5a1,doorColor:0xf36e34,sign:0xe5e7cd,paint:0x166141,
      rule:0x46826b,kind:'fashion',door:15.3,double:false,size:.572,band:1.012,
      blade:{x:1.35,y0:4.05,y1:6.9,proj:1.02,depth:.64,bg:0x1b332d,panel:0x1e8068,neon:0xff8e42,text:'RAGSTOCK'},
      neon:{x:5.2,text:'VINTAGE',col:0xff8e42}}
  ]},{n:1,bays:[{p:4.38,w:3.73,h:1.19,y:.429,c:5}],sash:IRON_SASH},cap(teal))],
  [425409548,row(0x956249,3.97,{1:[
    {name:'The Soap Opera',number:'319',trim:0x824029,sign:cream,paint:0x753a35,kind:'soap',
      door:4.3,post:.347,pier:ivory,band:.983,
      blade:{x:.75,y0:3.55,y1:5.75,proj:.94,depth:.56,bg:0x4a2420,panel:0xc25468,neon:0xffe2a8,text:'SOAP',header:'THE'},
      neon:{x:1.9,text:'OPEN',col:0xffd268}}
  ]},{n:0},cap(0x754538))],
  [425409549,row(0x954b36,4.04,{1:[
    {name:"Mackesey's Irish Pub",title:'IRISH PUB',number:'317',kind:'pub',trim:pine,door:5.2,
      double:false,terrace:true,paint:0xffdf91,rule:brass,post:.24,shade:0x167347,
      blade:{x:1.15,y0:4.35,y1:8.65,proj:1.08,depth:.68,bg:0x123324,panel:0x178246,neon:0xffd268,text:'IRISH',header:'STATE',footer:'PUB',deco:true},
      neon:{x:2.3,text:'BEER',col:0x6ef0a0}}
  ]},{n:2,lintel:ivory,bays:[{p:2.48,w:1.217,h:2.272,y:.55,arch:ivory}]},{type:'cornice',tint:pine,d:.467})],
  [425409550,row(0xbab19d,4.29,{1:[
    {...skylight,end:6.19,kind:'gifts'},
    {...skylight,end:12.4,name:'Skylight Apartments',title:'SKYLIGHT',number:'313',door:10.2,sign:ink,paint:cream},
    {...skylight,number:'315'}
  ]},{wall:[CUT_STONE,0xc5bca8],n:1,pier:.151,bays:[{p:2.06,w:1.05,h:2.117,y:.51,c:1,r:2}]},
  {type:'cornice',tint:ivory,d:.345})],
  [425409551,row(0xb39871,3.82,{1:[
    {name:'Jazzman',number:'307',trim:0x5f4838,kind:'fashion',sign:ink,door:3.1,end:6.03},
    {name:'Duet',number:'309',trim:oak,kind:'fashion',sign:ink,door:8.08}
  ]},{n:1,bays:[{p:3.42,w:2.18,h:1.6,y:.346,c:3,r:2}]},cap(ink))],
  // 305 is vacant in the map snapshot. Keep the wraparound green awnings.
  [425409553,row(0x965139,3.768,{1:[{trim:oak,number:'305',shade:pine}],3:[
    {trim:oak,end:8,shade:pine,window:true},{trim:oak,end:16,shade:pine},{trim:oak,shade:pine,window:true}
  ]},{n:1,bays:[{p:3,w:1.431,h:1.81,y:.39,c:2,r:2}],lintel:stone})],
  [425416195,row(0xb08967,3.79,{0:[
    {name:'Sotto',number:'303',trim:ink,sign:0x232533,door:2.52,end:7.38,rule:0x858fcd},
    {trim:ink,kind:'pub',window:true,end:15.1},wing
  ],7:[{...wing,shade:0x8c2722}],
    // Mapped doorway at 250 State is on the narrow chamfer between streets.
    8:[{name:'Baked Wings and Things',number:'250',post:.082,noLabel:true,trim:ink,sign:wing.sign}]},{n:1,bays:[{p:3.66,w:2.052,h:2.307,y:.729,c:2,r:2}]})],
  [359839963,row(0x97452e,4.19,{1:[
    {name:'Noodles and Company',number:'232',kind:'noodles',trim:ink,sign:0x923c29,door:13.8,band:1.135,
      blade:{x:1.25,y0:4.25,y1:8.15,proj:1.12,depth:.7,bg:0x4a1414,panel:0xd42220,neon:0xffd268,text:'NOODLES',footer:'CO',deco:true},
      neon:{x:5.4,text:'NOODLES',col:0xffd268}}
  ],5:[{kind:'cafe',window:true,trim:ink,sign:red}]},{n:1,sash:IRON_SASH,bays:[{p:3.36,w:2.56,h:2.24,y:.57,c:3,r:2}]},cap(0x673e30))],
  [513166484,row(0xb99465,3.98,{3:[
    {name:'Little Luxuries',kind:'gifts',trim:teal,end:6.91,door:5.8,shade:ink,
      blade:{x:.95,y0:4.15,y1:7.45,proj:1.0,depth:.6,bg:0x1c2b2c,panel:0x246e70,neon:0xffe2a8,text:'GIFTS',header:'STATE'}},
    {name:'Anthology',kind:'gifts',trim:0x46474b,sign:ivory,paint:ink,door:8.2,shade:ink}
  ]},{n:2,lintel:ivory})],
  [1459609419,row(0x934635,3.975,{2:[{trim:ink,kind:'gifts'}],4:[
    {name:'Cleopatra Ink',number:'301',trim:ink,paint:brass,door:13.31,shade:ink}
  ]},{n:1,bays:[{p:3.24,w:1.89,h:2.28,y:.54,c:2,r:2}]},cap(ink))]
]);
