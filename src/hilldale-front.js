/** The ordinary shop front at Hilldale: a wall, a sign, and bays of windows
 * with the door in the middle one. What a shop looks like is a row of
 * hilldale-tenants.js. */
import {shade} from './mesh.js';
import {entrance,signLamps} from './street-kit.js';
import {face,blade,belt,glazing,recess,doors,threshold} from './landmark-corridor-kit.js';
import {flatCanopy,slopedAwning} from './street-university-ave.js';
import {sign,measure} from './hilldale-signs.js';
import {shopWindow} from './hilldale-windows.js';
import {pylon} from './hilldale-stores.js';
import {CUT_STONE as S,ENAMEL,IRON_SASH as I,MILK_GLASS} from './landmark-surfaces.js';

const ink=0x24272a,limestone=0xd0c6b2,ivory=0xf6f1e6,clear=0xccd7d9;

/** Name and mark of a shop between y and top. */
export function signage(m,e,s,y,top,c=e.len/2){
  const {text,mark,type={}}=s,L=e.len;
  if(m.buildingLod===2||!text||L<3)return;
  const room=top-y,mid=(y+top)/2,d=s.band?.15:.05,color=s.ink??ivory,style=s.lit?{...type,tile:MILK_GLASS}:type;
  const [figure,tint,side]=mark||[],rows=(s.over?1:0)+(s.sub?1:0);
  const h=Math.min(s.h??.5,room*(rows?.45:.72)),W=L-1.1;
  // A name on an oval has to fit inside it.
  const inside=side==='behind'?room*.96*figure.wide*.74:W;
  let [w]=measure(text,inside,h,type),M=0;
  if(side==='left'||side==='right'){
    M=h*1.15*figure.wide;
    [w]=measure(text,W-M-h*.4,h,type)
  }
  if(s.band){
    const [l,r]=s.narrow?[c-w/2-.5,c+w/2+.5]:[.08,L-.08];
    m.box((l+r)/2,mid,.07,r-l,room-.06,.13,s.band,ENAMEL)
  }else if(s.board)face(m,0,L,y,top,s.board[1],s.board[0],.02);
  const whole=M?w+M+h*.4:w,at=side==='left'?c+whole/2-w/2:side==='right'?c-whole/2+w/2:c;
  if(M)figure(m,side==='left'?c-whole/2+M/2:c+whole/2-M/2,mid,d+.01,h*1.15,tint);
  else if(side==='behind')figure(m,c,mid,d,room*.96,tint);
  else if(side==='over')figure(m,c,mid,d,Math.min(room*.92,(w+.6)/figure.wide),tint);
  const shift=side==='over'?room*.1:0,Y=mid+shift-(s.sub&&!s.over?-h*.55:0);
  sign(m,text,at,Y,d+(side==='behind'||side==='over'?.02:.01),w+.01,h,color,style);
  if(side==='middle')figure(m,c-w*.005,mid,d+.01,h*.9,tint);
  if(s.over)sign(m,s.over,c,mid+h*.95,d+.01,w*.85,h*.42,color,type);
  if(s.sub)sign(m,s.sub,c,mid-h*(s.over?.95:.75),d+.01,w*(s.over?.6:1),h*(s.over?.42:.5),color,type);
  m.uaveMetrics?.push({kind:'sign',wall:e.index,signBot:y,signTop:top,text})
}
// A sign that hangs over the sidewalk, without a name on it.
function flag(m,x,y,tint){
  if(m.buildingLod===2)return;
  m.box(x,y+.3,.42,.04,.04,.8,ink,ENAMEL);
  m.box(x,y,.5,.07,.5,.62,tint,ENAMEL)
}
export function front(m,e,top,level,foot,s){
  const L=e.len,near=!m.buildingLod,[tile,tint]=s.wall,frame=s.frame??ink;
  const ground=Math.max(level(0),level(L/2),level(L)),high=s.high??.78;
  const signTop=Math.min(top-.1,ground+3.97+high),signBot=signTop-high;
  const head=signBot-.14,end=Math.min(.55,L*.09),piers=s.pier??s.wall;
  const count=s.bays??Math.max(1,Math.round((L-end*2)/4.6)),gap=count>1?.36:0,width=(L-end*2-gap*(count-1))/count;
  const seed=(s.seed??0)+[...(s.shop||'x')].reduce((a,c)=>a+c.charCodeAt(0),0),base=s.base??[S,shade(tint,.62)];
  const posts=s.bayPier??s.pier??[ENAMEL,s.base?.[1]??frame];
  face(m,0,L,head,top,tint,tile);
  for(const x of [end/2,L-end/2]){
    if(s.stripes){
      // Black and white bands frame the front.
      const n=11;
      for(let i=0;i<n;i++)face(m,x-end*.5,x+end*.5,i?foot+(signTop-foot)*i/n:foot,foot+(signTop-foot)*(i+1)/n,i%2?0xf4f2ec:0x1f2123,ENAMEL,.12);
      continue
    }
    blade(m,x,end,foot,top,.1,piers[1],piers[0]);
    if(near)blade(m,x,end+.04,foot,level(x)+.5,.13,shade(piers[1],.72),S)
  }
  belt(m,0,L,top-.14,top+.05,.16,shade(tint,.55),ENAMEL);
  const middle=count>>1;
  for(let i=0;i<count;i++){
    const l=end+i*(width+gap),r=l+width,c=(l+r)/2,g=level(c),sill=g+(s.tall?.16:.34);
    // The rooms on both sides have walls of their own behind it.
    if(i)blade(m,l-gap/2,gap,foot,head,.05,posts[1],posts[0]);
    const pane=(a,b,k)=>{
      if(b-a<.3)return face(m,a,b,foot,head,frame,ENAMEL);
      face(m,a,b,foot,sill,base[1],base[0],.02);
      shopWindow(m,e,a,b,sill,head,{show:s.show,seed:seed+i*2+k,frame,cols:s.cols&&Math.max(1,Math.round(s.cols*(b-a)/width))})
    };
    if(i===middle&&width>=2.5&&!s.closed){
      const half=width>3.4?.98:.72,dg=level(c),inset=near?-.52:0;
      entrance(m,s.shop||'Hilldale',c,dg,inset);
      face(m,c-half,c+half,foot,dg+.01,limestone,S);
      recess(m,c-half,c+half,dg,head,-inset,frame,ENAMEL);
      if(near)threshold(m,level,c-half,c+half,inset,.3,dg);
      if(half>.9)doors(m,c,dg,inset,1,frame,0xe6ebe6);
      else{
        face(m,c-half,c+half,dg,dg+2.34,frame,ENAMEL,inset+.03);
        glazing(m,c-half+.13,c+half-.13,dg+.24,dg+2.2,inset+.05,1,1,0xe2e8e4)
      }
      if(head>dg+2.4)glazing(m,c-half,c+half,dg+2.36,head,inset+.03,1,1,clear,I);
      pane(l,c-half-.05,0);pane(c+half+.05,r,1);
      for(const x of [c-half,c+half])blade(m,x,.1,foot,head,.03,frame,ENAMEL);
      if(near&&s.num)sign(m,s.num,c,dg+2.62,inset+.06,1,.2,ivory)
    }else pane(l,r,0);
    const meta={wall:e.index,shop:s.text};
    if(s.awning)slopedAwning(m,l+.05,r-.05,ground,signBot,1.05,s.awning[0],s.awning[1],meta);
    else if(s.canopy)flatCanopy(m,l-.02,r+.02,ground,signBot,1,s.canopy,0,meta)
  }
  signage(m,e,s,signBot,signTop);
  if(s.lamps&&signTop+.3<top)signLamps(m,end+.5,L-end-.5,signTop+.16);
  if(s.pylon)pylon(m,L-.45,foot,top);
  if(s.blade&&L>6)flag(m,end+.3,signTop-.2,s.blade)
}
