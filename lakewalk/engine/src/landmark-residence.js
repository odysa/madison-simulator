// Housing's November facade studies and the southeast aerial establish the
// contrasting floor bands, blank stair shafts and the glazed new top storey.
// https://www.housing.wisc.edu/undergraduate/residence-halls/chadbourne/
// https://www.housing.wisc.edu/undergraduate/residence-halls/sellery/
// https://news.wisc.edu/content/uploads/2024/08/Aerial-Southeast-neighborhood-2023-10-22JM-4476.jpg
import {capitals,ENAMEL,BUFF_BRICK,CUT_STONE,IRON_SASH,PAINTED_SASH,LOUVRES} from './landmark-surfaces.js';
import {facade,face,blade,belt,aperture,glazing,doors,canopy,graniteBase,shelf,recess,crest,threshold} from './landmark-corridor-kit.js';

const pale=0xe5c79e,gold=0xcdb28d,cream=0xede2d0,graphite=0x4d514e,
  blue=0x9bb3c4,mint=0xc3d7c8,chadGlass=0xdde8e5;
const chadEnds=new Set([1,2,6,8,12,13,14,17,18,20,22,23,24,26,32,33,34]);
const sellEnds=new Set([1,5,7,15,18,20,22,24,26,28,30,34,36,38,39,41,43,45,47]);

function rooms(m,l,r,bottom,ceiling,rows,chad){
  const near=!m.buildingLod,dx=r-l,dy=(ceiling-bottom)/rows;
  const count=Math.max(1,Math.round(dx/(chad?3.557:3.136)));
  const sash=chad?PAINTED_SASH:IRON_SASH;
  const brick=chad?pale:cream,mat=chad?BUFF_BRICK:CUT_STONE;
  if(m.buildingLod===2){
    m.panel((l+r)*.5,(bottom+ceiling)/2,0,dx,ceiling-bottom,chad?0xefdfca:0xfffaf4,137,count,rows);
    return
  }
  // Long ribbons on the residential wings, uninterrupted brick stairwells
  // on the ends. Only the first bands need full sill and soffit geometry.
  const revealCount=near?2:0;
  let prev=bottom;
  for(let row=0;row<rows;row++){
    const y=bottom+row*dy,a=y+.318*dy,b=y+dy*.768,deep=row<revealCount;
    const depth=deep?.129:-.043;
    if(deep)face(m,l,r,prev,a,brick,mat);
    else if(row===revealCount)face(m,l,r,prev,ceiling,brick,mat);
    prev=b;
    glazing(m,l,r,a,b,-depth,count*(chad?4:3),1,chad?chadGlass:blue,sash);
    if(deep){
      recess(m,l,r,a,b,depth,0xc1b49d);
      face(m,l,r,a-.081,a,0xb1a998,ENAMEL,.05);
      shelf(m,l,r,a,0,.05,cream);
      face(m,l,r,b-.055,b,0x4a4b44,0,-.07)
    }
    if(near)for(let k=0;k<count;k++){
      const x=l+(r-l)*(k+.5)/count;
      if(chad){
        const p=dx/count*.237;
        m.panel(x,(a+b)*.5,.031-depth,p,b-a,mint,ENAMEL);
        if(deep)for(const side of [-1,1])m.panel(x+side*p*.552,(a+b)/2,.055-depth,.056,b-a,cream,ENAMEL)
      }else{
        m.panel(x+dx/count*.446,(a+b)*.5,.031-depth,dx/count*.106,b-a,graphite);
        // Newly fitted room vents sit in the fixed portion of the sash.
        if(deep)m.panel(x+dx/count*.446,b-.303,.052-depth,dx/count*.089,.511,0x8e8274,LOUVRES)
      }
    }
    if(!chad&&!m.buildingLod)face(m,l,r,y+.021,y+.043,0x887a65,0,.022)
  }
  if(chad||!near)return;
  for(let k=1;k<count;k+=2){
    const x=l+k*dx/count;
    blade(m,x,.124,bottom,ceiling,.08,gold,BUFF_BRICK)
  }
}

const entryDepth=.895;
function entrance(m,c,w,g,foot,head,chad,doorY=g-.03){
  const near=!m.buildingLod,back=near?-entryDepth:0,l=c-w/2,r=c+w/2;
  face(m,l,r,foot,g,graphite);
  recess(m,l,r,g,head,-back,gold,BUFF_BRICK);
  glazing(m,l,r,g,head,back,Math.max(2,Math.round(w/1.319)),2,chadGlass,PAINTED_SASH);
  doors(m,c,doorY,back,w>5.11?2:1,graphite);
  if(!near)return;
  canopy(m,l-.215,r+.215,g+3.039,back,1.139,chad?cream:graphite,cream,.432);
  capitals(m,chad?'CHADBOURNE':'SELLERY',c,g+3.041,1.179,w-.986,.313,chad?graphite:cream)
}
function vestibule(m,{len,foot,level}){
  // Leave real masonry between the inward-facing jambs and both external
  // returns. A full-width recess shares the entire south reveal with wall 8.
  const pier=.186,c=len/2,g=level(c)-.025,head=3.535;
  face(m,0,pier,foot,head,pale,BUFF_BRICK);
  face(m,len-pier,len,foot,head,pale,BUFF_BRICK);
  face(m,0,len,head,3.691,pale,BUFF_BRICK);
  // The uphill paving rises by a third of a metre inside this recess.
  const sill=m.buildingLod?g:level(c,-entryDepth)+.039;
  entrance(m,c,len-2*pier,g,foot,head,true,sill);
  threshold(m,level,pier,len-pier,-entryDepth,.2,g)
}

function lobby(m,wall,entry,chad,welcome){
  const {len:a,foot,level}=wall,near=!m.buildingLod;
  const g=level(a/2)-.025,head=3.691,mat=chad?BUFF_BRICK:CUT_STONE;
  const l=entry?Math.max(0,a/2-3.16):a,r=entry?a-l:a;
  if(entry)entrance(m,a/2,r-l,g,foot,head,chad);
  for(const [L,R] of [[0,l],[r,a]]){
    const w=R-L;
    if(w<.02)continue;
    const sill=Math.max(g+.541,.538),h=3.074,dx=Math.min(.653,w*.126);
    graniteBase(m,L,R,foot,sill);
    face(m,L,R,h,head,chad?pale:cream,mat);
    const n=Math.max(1,Math.round((w-2*dx)/1.363));
    aperture(m,L+dx,R-dx,sill,h,.232,n,2,chad?chadGlass:blue,gold,chad?PAINTED_SASH:IRON_SASH);
    face(m,L,L+dx,sill,h,chad?pale:gold,BUFF_BRICK);
    face(m,R-dx,R,sill,h,chad?pale:gold,BUFF_BRICK);
    if(!near)continue;
    const bay=(w-2*dx)/n;
    for(let k=0;k<=n;k++){
      const x=L+dx+k*bay;
      if(k%3===0)blade(m,x,.084,sill,h,-.081,chad?cream:graphite,ENAMEL,-.232);
      else m.panel(x,(sill+h)/2,-.103,.076,h-sill,chad?cream:graphite,ENAMEL)
    }
    if(chad){
      belt(m,L,R,h,3.231,.489,cream);
      belt(m,L,R,h-.018,h+.039,.496,graphite,ENAMEL,.422)
    }else if(w>10){
      for(let k=2;k<n;k+=3)blade(m,L+dx+k*bay,.532,foot,head,.099,gold,BUFF_BRICK,-.229)
    }
    if(welcome){
      const text='WELCOME',u=Math.floor((n-7)/2);
      for(let k=0;k<7;k++){
        const x=L+dx+(k+u+.5)*bay;
        m.panel(x,1.924,-.194,bay-.146,1.664,0x921d25,ENAMEL);
        capitals(m,text[k],x,1.931,-.161,.992,.845,0xf6edda)
      }
    }
  }
}

function hall(m,b,w,lod,chad){
  const roof=chad?32.853:31.298,top=chad?32.284:28.32;
  const p=b[6][0],ends=chad?chadEnds:sellEnds;
  // The one-storey entrance has its own roof. Bridge vertices 5 and 8
  // on the tower instead of leaving a floating high roof over the path.
  const upper=chad?[[...p.slice(0,12),...p.slice(16)],...b[6].slice(1)]:b[6];
  m.flat(upper,b[3]+roof,0x817e79,10,4.2);
  for(let i=0;i<p.length/2;i++){
    const wall=facade(m,b,w,i),{len:a,level,foot}=wall;
    const entry=chad?i===7:i===12||i===42;
    const core=chad?i===23:i===12||i===42;
    const end=ends.has(i)||a<3.942;
    const color=chad?pale:gold;
    // Roof survey separates the low east vestibule from the high Y.
    if(chad&&i>=6&&i<=8){
      if(i===7)vestibule(m,wall);
      else face(m,0,a,foot,3.691,pale,BUFF_BRICK);
      belt(m,0,a,3.535,3.693,.144,cream);
      continue
    }
    if(end){
      face(m,0,a,foot,roof,color,BUFF_BRICK);
      if(a>2.8&&!lod){
        belt(m,0,a,level(a/2)+.091,level(a/2)+.24,.078,0xaf987d);
        if(!chad){
          face(m,0,a,top,roof,cream,CUT_STONE,.041);
          glazing(m,a/2-.658,a/2+.658,top+.713,top+2.17,.072,1,1,blue);
          m.panel(a/2,top-1.735,.066,.861,1.482,0x887c64,LOUVRES)
        }else if(core){
          for(let h=3.7;h<roof;h+=2.881)face(m,0,a,h,h+.036,0xab916a,0,.042);
          blade(m,.055,.109,foot,roof,.095,0xc9b297);
          blade(m,a-.055,.109,foot,roof,.095,0xc9b297)
        }
      }
    }else if(core&&!chad){
      lobby(m,wall,true,false,false);
      const split=i===12?a*.329:a*.181,r=a-.426;
      face(m,0,split,3.691,roof+.125,gold,BUFF_BRICK);
      face(m,r,a,3.691,roof+.125,gold,BUFF_BRICK);
      aperture(m,split,r,3.691,roof+.125,.34,Math.round((r-split)/1.32),20,0x9bbacd,graphite);
      if(!lod){
        for(let k=0;k<=4;k++)blade(m,split+k*(r-split)/4,.165,3.691,roof+.141,.141,graphite,ENAMEL,-.34);
        for(let h=6.444;h<roof;h+=2.781)face(m,split,r,h,h+.278,0x303d40,ENAMEL,-.143);
        if(i===12)crest(m,split/2,26.61,.087,.885)
      }
    }else{
      lobby(m,wall,entry,chad,chad&&i===30);
      const d=Math.min(a*.129,chad?.43:.622);
      face(m,0,d,3.691,roof,color,BUFF_BRICK);
      face(m,a-d,a,3.691,roof,color,BUFF_BRICK);
      rooms(m,d,a-d,3.691,top,chad?10:9,chad);
      if(chad)face(m,d,a-d,top,roof,pale,BUFF_BRICK);
      else{
        glazing(m,d,a-d,top,roof,0,Math.round((a-2*d)/1.228),2,0x768fa1);
        if(!lod)belt(m,d,a-d,top-.104,top+.174,.186,graphite,ENAMEL)
      }
    }
    if(!lod&&a>1.495){
      const over=chad?.114:.593;
      belt(m,0,a,roof-.147,roof+.053,over,chad?cream:0xf2eee0);
      face(m,0,a,roof+.042,roof+.107,graphite,ENAMEL,over+.005)
    }
  }
  if(chad){
    m.at();
    m.flat([[...p.slice(10,18)]],b[3]+3.691,0x868176,10,2.4);
    const length=p[17]-p[11];
    m.at(p[16],b[3],p[17],-Math.PI/2);
    face(m,0,length,3.691,roof,pale,BUFF_BRICK);
    m.at(-107.46,b[3]+roof,367.75,.5231);
    m.box(0,2.79,-7.343,9.613,5.701,14.733,0xbca486,BUFF_BRICK);
    m.box(0,5.608,-7.343,9.843,.18,14.854,graphite,ENAMEL)
  }else{
    m.at(0,b[3]+roof,0,.018);
    m.box(8.99,1.181,587.78,12.14,2.39,17.25,cream,10,2.636);
    m.box(8.99,2.395,587.78,12.51,.132,17.523,graphite,ENAMEL)
  }
}
export function chadbourne(m,b,w,lod){hall(m,b,w,lod,true)}
export function sellery(m,b,w,lod){hall(m,b,w,lod,false)}
