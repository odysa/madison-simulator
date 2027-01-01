import {C,mat,half,pi,sides,Library} from './college-frame.js';
import {upper,ceiling,upperFloor} from './college-upper-plan.js';
import {laptop,drink,stackBook} from './college-study.js';
import {signSize,signUV} from './college-upper-signs.js';

// Walls, windows, doors and lights that the rooms of the second floor share.
export const H=ceiling,T=.0915,tile=.6096;
export const cream=0xd1cfbe,black=0x232427,door=0x7e6245,tan=0xb0a083,silver=0xb9bcbd;
export class UpperLibrary extends Library{
  constructor(bake=false){
    super(bake,{stage:upperFloor(),datum:upper,ceiling});
    this.backs=[];this.film=[];this.readers=[]
  }
  // Chair backs are full of holes, and letters, blinds and frosted glass
  // are see-through. Each kind waits for one page of its own.
  pierced(draw){this.backs.push([this.target.zone,...this.origin,this.a,draw])}
  sheer(draw){this.film.push([this.target.zone,...this.origin,this.a,draw])}
  letter(name,x,y,z,c=0xefeee8){
    const [w,h]=signSize(name);
    this.sheer(()=>this.face(x,y,z,w,h,c,mat.letter,signUV(name)))
  }
  finish(){
    const {panes}=this,zones=[...new Set(this.pages.concat(this.target).map(p=>p.zone))];
    this.panes=[];
    for(const zone of zones){
      const mine=list=>list.filter(p=>p[0]===zone),backs=mine(this.backs),film=mine(this.film),glass=panes.filter(p=>p.zone===zone);
      if(backs.length){
        this.section(zone,'Chair backs · '+zone);this.target.pierced=true;
        for(const [,x,y,z,a,draw] of backs)this.at(x,y,z,a,draw)
      }
      if(!glass.length&&!film.length)continue;
      this.section(zone,'Glazing · '+zone);this.target.glass=true;
      for(const {u,v,t,w,h,a,outer} of glass)
        this.at(u,v,t,a,()=>this.face(0,0,0,w,h,0xeaf5fc,outer?mat.pane:mat.inner));
      for(const [,x,y,z,a,draw] of film)this.at(x,y,z,a,draw)
    }
    return super.finish()
  }
}

// Fluorescent rows run north to south over every third tile. They are
// continuous in the west. Farther east a gap follows every second fixture.
export const glow=.68;
export const columns=[[-33.8,3.5],[-34.3,13.5],[-24.4,13.3],[-24.5,3.5],[-33.8,23.1],[-33.8,32.8],[-33.8,42.6],[-43,32.8]];
function tube(m,x,z,d,extra=0){
  m.box(x,H-.012,z,.335,.024,d,0xada79d,mat.paint,16);
  m.quad([x-.15,H-.041,z-d*.497],[x+.15,H-.041,z-d*.497],[x+.15,H-.041,z+d*.497],[x-.15,H-.041,z+d*.497],0xfffcf3,mat.panel);
  for(const e of sides)m.box(x+e*.158,H-.033,z,.016,.02,d,0xe4dfcf,mat.paint,16);
  // The solver reads a fixture's length from its strength, so a brighter
  // long one counts as two. A short one may as well be a little longer.
  for(const e of !extra?[1]:d<1.3?[1+extra]:[1,extra])m.lamp(x,H-.051,z,e*glow*d,0xfff9f0,.588,2,7.53)
}
// Single fixtures of two tiles, on the same grid. Columns keep theirs clear.
export function tubes(m,xs,zs,extra=0,clear=[]){
  for(const x of xs)for(const v of zs){
    const u=(Math.round(x/tile-.5)+.5)*tile,z=Math.round(v/tile)*tile;
    if(!clear.some(([a,b])=>Math.hypot(a-u,Math.max(0,Math.abs(b-z)-.61))<.72))tube(m,u,z,1.2192,extra)
  }
}
export function strips(m,l,n,r,s,extra=0){
  for(let k=-75;k<-22;k+=3){
    const x=(k+.5)*tile;
    if(x-.2<l||x+.2>r)continue;
    const cuts=columns.filter(([u,v])=>Math.abs(u-x)<.6&&v>n&&v<s).map(p=>p[1]).sort((a,b)=>a-b);
    let a=Math.ceil((n+.32)/tile)*tile;
    for(const cut of [...cuts,s+.18]){
      const b=Math.floor((cut-.5)/tile)*tile,apart=x>-36&&n<1;
      const count=apart?Math.floor((b-a)/(6*tile)+.34):Math.ceil((b-a)/3.6576-.01);
      const d=apart?4*tile:(b-a)/count,step=apart?6*tile:d;
      for(let i=0;i<count;i++){
        const z=a+d*.5+i*step;
        tube(m,x,z,d,extra)
      }
      a=Math.ceil((cut+.5)/tile)*tile
    }
  }
}
// One plane facing the visitor. Ends run into the next wall. A 'c' closes
// an end that stays in sight. Painted walls have a black base.
export const painted=c=>({c,f:mat.column});
export function wall(m,x,z,X,Z,{c=tan,f=mat.block,ends='..',both=false}={}){
  m.along(x,z,X,Z,w=>{
    const l=-w*.5-(ends[0]==='.'?T:0),r=w*.5+(ends[1]==='.'?T:0);
    m.quad([l,0,T],[r,0,T],[r,H,T],[l,H,T],c,f,[l,0,r-l,H]);
    if(both)m.quad([r,0,-T],[l,0,-T],[l,H,-T],[r,H,-T],c,f,[-r,0,r-l,H]);
    if(ends[0]==='c')m.quad([l,0,-T],[l,0,T],[l,H,T],[l,H,-T],c,f);
    if(ends[1]==='c')m.quad([r,0,T],[r,0,-T],[r,H,-T],[r,H,T],c,f);
    if(f===mat.column)m.box((l+r)*.5,.04,0,r-l,.08,2*T+.012,0x1d1e20,mat.rubber,both?32:34);
    m.block((l+r)*.5,0,r-l,2*T)
  })
}
export function pier(m,x,z,w,d,c=tan,f=mat.block){m.block(x,z,w,d);m.box(x,H*.5,z,w,H,d,c,f,48)}
export const sill=.7;
// Black frames from a low sill to the ceiling, with the heater cabinet
// inside. `blinds` lists how far each mini-blind is let down.
export function glazing(m,x,z,X,Z,n,{blinds=[],tone=0x1d1e20}={}){
  const head=2.44;
  m.along(x,z,X,Z,w=>{
    const step=w/n,mid=(sill+H)*.5,open=H-sill;
    m.box(0,sill*.5,-.02,w+2*T,sill,.12,black,mat.gloss,34);
    m.box(0,sill+.015,.09,w+2*T,.03,.26,black,mat.poly,2);
    // The end posts fill the corner up to the face of the next wall.
    for(let i=1;i<n;i++)m.box(i*step-w*.5,mid,0,.064,open,.14,C.frame,mat.gloss,48);
    for(const s of sides)m.box(s*(w*.5+.017),(.6+H)*.5,.01,.144,H-.6,.16,C.frame,mat.gloss,48);
    for(const [y,h] of [[head,.05],[H-.03,.06]])m.box(0,y,0,w,h,.11,C.frame,mat.gloss,2);
    for(let i=0;i<n;i++){
      const u=(i+.5)*step-w*.5,down=blinds[i];
      if(down===sill){
        // Let all the way down and shut.
        const l=u-step*.5+.03,r=l+step-.06;
        m.quad([l,sill,.06],[r,sill,.06],[r,H,.06],[l,H,.06],0x191a1c,mat.rubber,[.35,l,.35,r,H*.5,r,H*.5,l]);
        continue
      }
      m.pane(u,mid,0,step,open,true);
      if(down){
        m.sheer(()=>m.face(u,(down+H-.05)*.5,.082,step-.07,H-.05-down,tone,mat.blind));
        m.box(u,H-.075,.085,step-.066,.05,.03,tone,mat.poly,2);
        m.box(u,down,.082,step-.07,.018,.022,tone,mat.poly,2)
      }
    }
    m.box(0,.3,.26,w-.02,.6,.44,black,mat.paint,2);
    m.box(0,.612,.26,w-.02,.024,.43,0x232427,mat.rubber,2);
    m.block(0,.215,w,.53)
  })
}
// Staff rooms behind tinted glass stay dark, so the glass is a glossy
// panel with an oak rail across it.
export function darkGlass(m,x,z,X,Z){
  m.along(x,z,X,Z,w=>{
    const n=Math.round(w/1.5);
    m.box(0,H*.5,.02,w+2*T,H,.02,0x1b2024,mat.gloss,50);
    for(let i=0;i<=n;i++)m.box((i/n-.5)*w,H*.5,.045,.08,H,.11,C.frame,mat.gloss,50);
    for(const y of [.03,H-.03])m.box(0,y,.045,w,.06,.1,C.frame,mat.gloss,2);
    m.box(0,.87,.08,w,.3,.07,0xb98348,mat.ash,2);
    m.block(0,.03,w,.16)
  })
}
export function conduit(m,...points){
  for(let i=1;i<points.length;i++)m.rod(points[i-1],points[i],.011,0xe2dfd2,mat.gloss,5)
}
// A closed leaf in a black frame, front to +z.
export function closed(m,w,{steel=false,light=false,over=true,leaves=1}={}){
  const h=2.25,z=T,W=w-.12,c=steel?0x26272a:door,f=steel?mat.gloss:mat.grain;
  m.block(0,0,w,2*T+.1);
  for(const s of sides)m.box(s*(w*.5-.03),H*.5,0,.06,H,2*T+.05,0x1d1e20,mat.gloss,48);
  m.box(0,h+.022,0,W,.044,2*T+.05,0x1d1e20,mat.gloss);
  if(over)m.box(0,(h+.044+H)*.5,z-.02,W+.02,H-h-.044,.045,c,f,2);
  // Nothing shines through the joints of a door without a room behind it.
  if(!light)m.box(0,H*.5,z-.06,W+.02,H,.01,0x121315,mat.poly,50);
  for(let i=0;i<leaves;i++){
    const L=W/leaves,u=(i-(leaves-1)*.5)*L,side=leaves>1&&i===0?1:-1,g=u+side*(L*.5-.19);
    if(light){
      // A narrow light beside the handle shows the room behind.
      const [a,b,lo,up]=[g-.085,g+.085,.86,2.02],l=u-L*.5-.01,r=u+L*.5+.01;
      m.box((l+a)*.5,h*.5,z-.02,a-l,h,.045,c,f,48);m.box((b+r)*.5,h*.5,z-.02,r-b,h,.045,c,f,48);
      m.box(g,lo*.5,z-.02,b-a,lo,.045,c,f,12);m.box(g,(up+h)*.5,z-.02,b-a,h-up,.045,c,f,12);
      m.pane(g,(lo+up)*.5,z-.02,b-a,up-lo)
    }else m.box(u,h*.5,z-.02,L-.006,h,.045,c,f,2);
    const x=u+side*(L*.5-.055);
    m.box(x,1.02,z+.008,.05,.2,.01,C.satin,mat.nickel,2);
    m.rod([x,1.04,z+.01],[x,1.04,z+.07],.011,C.satin,mat.nickel);
    m.box(x-side*.05,1.04,z+.07,.13,.02,.018,C.satin,mat.nickel);
    if(steel)m.box(u,.95,z+.03,L*.8,.05,.05,C.satin,mat.nickel)
  }
}
export function leaf(m,w){
  m.block(w*.5,0,w,.06);
  for(const u of [.035,w-.035])m.box(u,1.02,0,.07,2.04,.05,C.frame,mat.gloss,48);
  for(const [y,h] of [[.1,.18],[1.99,.09]])m.box(w*.5,y,0,w-.13,h,.05,C.frame,mat.gloss);
  m.pane(w*.5,1.07,0,w-.13,1.78);
  for(const s of sides)m.box(w*.5,1,s*.045,w-.1,.22,.03,0x7e6245,mat.grain)
}

export function floorBox(m,x,z){
  m.box(x,.003,z,.31,.006,.25,0x7e8184,mat.nickel,32);m.flat(x,.0065,z,.25,.19,0x57565a,mat.carpet)
}

// A reader's things: an open notebook, a laptop or a book and a cup.
export function work(m,x,z,a,kind,y){
  m.at(x,0,z,a,()=>{
    if(kind==='laptop')laptop(m,0,y,-.42,0,'notesUI');
    else if(kind==='book'){m.card('page',0,y+.004,-.4,.33,.25);stackBook(m,.34,y,-.36,.2,0x384e69,'mapbook',.16)}
    else{m.card('notes',0,y+.004,-.4,.2,.28);stackBook(m,-.33,y,-.38,-.14,0x7b3840,'text',.165)}
    if(kind!=='book')drink(m,.34,y,-.42,kind==='notes')
  })
}
// Black frame with the number of the room over two glass leaves that stand
// open toward local -z.
export function glassGate(m,x,z,X,Z,name){
  m.along(x,z,X,Z,w=>{
    const a=w*.5-.05,b=.92;
    for(const e of sides){
      m.box(e*a,H*.5,0,.1,H,.12,C.frame,mat.gloss,48);
      m.box(e*b,1.04,0,.07,2.08,.12,C.frame,mat.gloss,48);
      m.box(e*(a+b)*.5,.1,0,a-b,.2,.09,C.frame,mat.gloss);
      m.pane(e*(a+b)*.5,1.14,0,a-b-.05,1.88);
      m.block(e*(a+b)*.5,0,a-b+.12,.12);
      m.side(e*(b-.05),-.05,-half,()=>leaf(m,.88))
    }
    m.box(0,2.21,0,w,.27,.13,0x1d1e20,mat.gloss);
    m.box(0,H-.03,0,w,.06,.12,C.frame,mat.gloss);
    m.pane(0,2.55,0,w-.12,.42);
    m.letter(name,0,2.21,.068);
    m.side(0,0,pi,()=>m.letter(name,0,2.21,.068))
  });
}
