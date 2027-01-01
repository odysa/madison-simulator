import {buds} from './bud-kernel.js';
import {addTip} from './near-canopy.js';
import {trunkFrame,scaffold,terminal,boughs,lift} from './twig-habit.js';
import {overhang} from './woodbine.js';
import {grow,wound,onWood} from './arbor.js';
import {random,clamp,PI} from './geo.js';
import {plus,vec,cross,shade} from './mesh.js';

// An open crown is grown around a handful of scaffold limbs. Terminal branches
// and their leaves follow the same paths at both geometric levels of detail.
const up=[0,1,0];
// The three-component basis is evaluated several hundred times on a
// mature tree, including when a new stand streams in during a ride.
function unit(v){
  const x=v[0],y=v[1],z=v[2],k=1/(Math.sqrt(x*x+y*y+z*z)||1);
  return [x*k,y*k,z*k]
}
const lerp=(p,q,t)=>plus(p,vec(p,q),t);
const shifted=(p,a,r,h)=>[p[0]+Math.sin(a)*r,p[1]+h,p[2]+Math.cos(a)*r];

function branch(b,p,q,ra,rb,n=5,tint=0xd6cbb6,skin=11){
  const d=vec(p,q);
  b.tube(p,q,ra,rb,tint,n,skin,Math.hypot(...d)/Math.max(.42,ra*5.26))
}

// At middle distances a fine, tapered fork is smaller than a pixel across.
// Two intersecting slivers hold its thickness through a turn. Three smaller
// spurs connect the visible ends to the same shoots as the close mesh.
const stemWood=[.784,.726,.641];
export function stem(b,p,q,r,s=.019){
  if(b.stem)return b.stem(p,q,r,s);
  const U=unit(vec(p,q)),L=unit(cross(U,Math.abs(U[1])>.96?[1,0,0]:up));
  const V=cross(U,L);
  b.quad(plus(p,L,-r),plus(p,L,r),plus(q,L,s),plus(q,L,-s),stemWood,11,.53,1);
  b.quad(plus(p,V,-r),plus(p,V,r),plus(q,V,s),plus(q,V,-s),stemWood,11,.53,1,.47,0,L);
  return {U,L,V,index:b.tile.length-6}
}
// Continue from the broader of the two visible end chords. Sharing both
// edge vertices leaves no gap, and costs just one extra vertex per twig.
export function extension(b,stem,p,q){
  if(b.extension)return b.extension(stem,q);
  const {U,L,V,index}=stem;
  const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2];
  const dot=v=>x*v[0]+y*v[1]+z*v[2];
  // The spread of the projected chord averaged over ground-level
  // sightlines. A branch reaching out horizontally still has depth
  // when it is seen at eye height.
  const loss=v=>dot(v)**2+.79*(v[2]*x-v[0]*z)**2;
  const side=loss(L)<loss(V);
  const start=index+(side?0:4),k=b.tile.length;
  b.v(q,side?[-V[0],-V[1],-V[2]]:L,stemWood,side?.265:.735,1.37,11);
  if(dot(U)>0)b.idx.push(start+1,start,k);
  else b.idx.push(start,start+1,k)
}

function deflect(axis,rise,length){
  if(axis[1]>=rise)return;
  axis[1]=rise;
  // Keep an almost-vertical twig from collapsing to a point as it turns.
  const run=axis[0]*axis[0]+axis[2]*axis[2],target=.687*length*length-rise*rise;
  if(target>run){
    const k=Math.sqrt(target/(run||1));
    axis[0]*=k;axis[2]*=k
  }
}
// Two folded half sprays. The central vein rises out from the tip of an
// actual twig. Off-axis light is interpolated away from the canopy's core.
export function bough(b,start,axis,width,tilt,color,tex,N,fold=.173,tree=false){
  if(!tree&&b.foldedSpray)return b.foldedSpray(start,axis,width,tilt,color,tex,N,fold,bough);
  const U=unit(axis);
  const L=unit(cross(U,Math.abs(U[1])>.96?[1,0,0]:up)),A=cross(U,L);
  const c=Math.cos(tilt),s=Math.sin(tilt),r=width*.5;
  const V=[L[0]*c+A[0]*s,L[1]*c+A[1]*s,L[2]*c+A[2]*s];
  const F=cross(V,U),R=[V[0]*r,V[1]*r,V[2]*r],t=plus(start,axis);
  const back=plus(start,F,-fold*width);
  const tip=plus(t,F,-fold*width);
  const lo=plus(back,R,-1),hi=plus(back,R),a=plus(tip,R,-1),z=plus(tip,R);
  if(!tree||tex<60.5||tex>69.5){
    b.quad(lo,start,t,a,color,tex,.5,1,0,0,unit(plus(N,V,-.25)));
    b.quad(start,hi,z,t,color,tex,.5,1,.5,0,unit(plus(N,V,.25)));
    return
  }
  // Array layers still round to the original photographs. Bit 1/32
  // distinguishes a tree from a matching low shrub. 1/16 marks partial
  // leaf fall, and 1/4 marks a replacement by a near three-dimensional shoot.
  tex+=.03125;
  // Light follows a rounded volume. The twig axis stays put, while the
  // outermost foliage twists and bends under the weight of the blades.
  // Index 1 (insertion), 2 (leader) and the span from 0 to 5 define the
  // frame for the matching three-dimensional shoot at close range.
  const twist=V[1]*.123+U[0]*.097;
  for(let i=0;i<3;i++){
    const curl=F[i]*width*twist+axis[i]*twist*.46;
    a[i]+=R[i]*.15+curl;
    z[i]-=R[i]*.15+curl
  }
  a[1]-=width*.043;z[1]-=width*.043;
  const L0=unit(plus(N,V,-.522)),R0=unit(plus(N,V,.522));
  const L1=unit(plus(L0,U,.324)),R1=unit(plus(R0,U,.324));
  const n=unit(plus(N,U,.491)),k=b.tile.length;
  b.v(lo,L0,color,0,0,tex);b.v(start,N,color,.5,0,tex);
  b.v(t,n,color,.5,1,tex);b.v(a,L1,color,0,1,tex);
  // Only the close mesh needs the full pair of quads for its live
  // twig replacement. The smaller stand stores the six unique points.
  if(!b.sharedRib)b.v(start,N,color,.5,0,tex);
  const i=b.tile.length;
  b.v(hi,R0,color,1,0,tex);b.v(z,R1,color,1,1,tex);
  if(!b.sharedRib)b.v(t,n,color,.5,1,tex);
  b.idx.push(k,k+1,k+2,k,k+2,k+3,k+1,i,i+1,k+1,i+1,k+2)
}

function shoot(b,start,axis,width,tilt,color,tex,N,fold){
  if(b.shoot)return b.shoot(start,axis,width,tilt,color,tex,N,fold);
  bough(b,start,axis,width,tilt,color,tex,N,fold,true)
}

// Older lower limbs develop short shoots where the canopy opens up.
// Use an independent seed to preserve the crown layout as levels change.
function spurGrowth(limb,wood,foliage,R,angle,tone,species,seed,heavy,coarse=false){
  const r=random(seed);
  const start=.545+r()*.789;
  const span=heavy&&!coarse?3:1;
  const axis=angle+(r()<.5?-1:1)*(.893+r()*.926);
  for(let j=0;j<span;j++){
    const o=coarse?lerp(limb[0],limb[1],start*.443):onWood(limb,start+j*.59,2);
    const a=axis+j*2.49+.674*r(),ext=.524+r()*.991;
    const m=shifted(o,a+.239,ext*.413,.131+ext*.263);
    const p=shifted(m,a-.17,ext*.587,ext*(r()-.284)*.87);
    const thick=Math.max(heavy?.019:.036,R*(.136+r()*.104));
    if(coarse){
      // Retain the first, most exposed inner spur. The smaller silhouette
      // is carried on the chord of its coarser parent instead of floating
      // at the old attachment in the gap under the canopy.
      const U=unit(vec(o,p)),V=unit(cross(U,Math.abs(U[1])>.96?[1,0,0]:up)),F=cross(U,V);
      wood.quad(plus(o,F,-thick),plus(o,F,thick),plus(p,F,.018),plus(p,F,-.018),stemWood,11,.482,1.);
      for(let k=0;k<3;k++){
        const point=k===0?p:lerp(o,p,k===1?.88:.676);
        const b=a+(k-1)*1.31+r()*.492;
        const w=.891+.427*r();
        const dir=unit([Math.sin(b),r()-.39,Math.cos(b)]);
        const axis=dir.map(d=>d*w*(k===0?1.126:.962));
        const tile=61.0625+3*species+Math.floor(3*r());
        shoot(foliage,point,axis,w*.926,(r()-.5)*PI,shade(tone,.819),tile,unit(plus(dir,up,.57)),.168)
      }
      continue
    }
    grow(wood,[o,m,p],[thick,thick*.738,heavy?.011:.016],seed+j,4,1);
    if(!heavy){
      // On open-grown trees a fork reaches for the light halfway down
      // the lower lateral. Avoid a long exposed stick with all of its
      // leaves crowded at the very end.
      const bud=random(seed+17059),b=a+(bud()>.5?1:-1)*(.846+bud());
      const mid=shifted(m,b-.185,.153+.123*bud(),.089+.184*bud());
      const end=shifted(mid,b+.251,.224+.168*bud(),.168*(bud()-.489));
      grow(wood,[m,mid,end],[.016,.0098,.0048],seed+3,3,1);
      for(let s=0;s<2;s++){
        const phi=b+(s===0?-.32:1.08),len=.646+.227*bud();
        const ax=unit([Math.sin(phi),bud()-.328,Math.cos(phi)]);
        const tile=(s===0?61:61.0625)+3*species+Math.floor(3*bud());
        shoot(foliage,s===0?end:mid,ax.map(v=>v*len),len*.856,(s?-.656:.652)+bud()-.43,
          tone,tile,unit(plus(ax,up,.58)),.163)
      }
    }
    for(let k=0;k<3;k++){
      const b=a+(k-1)*1.31+r()*.492;
      const q=shifted(p,b,.218+r()*.59,(r()-.32)*.774);
      const twig=random(seed+317*j+73*k);
      const bend=shifted(lerp(p,q,.45),b+1.54,.17*(twig()-.51),.081*(twig()-.654));
      grow(wood,[p,bend,q],[.012,.0074,.00291],seed+k,3,1);
      if(r()<.127)continue;
      const n=unit([Math.sin(b),.314+r()*.394,Math.cos(b)]);
      const width=.624+.47*r(),leaf=shade(tone,.622+.34*r());
      const dir=unit([n[0],r()-.283,n[2]]).map(v=>v*width);
      shoot(foliage,q,dir,width*.868,(r()-.5)*3.099,leaf,61+3*species+Math.floor(3*r()),n,.156);
      if(k!==1){
        const pivot=lerp(p,bend,.763);
        const s=shifted(pivot,b+.939,.313+r()*.279,r()*.39);
        grow(wood,[pivot,s],[.008,.003],seed+k*16,3,1);
        const delta=unit([n[2],r()-.55,-n[0]]).map(v=>v*width*.96);
        shoot(foliage,s,delta,width*.807,r()*2.98,leaf,61.0625+3*species+Math.floor(3*r()),n,.137);
        if(!heavy&&twig()<.73){
          const len=.363+.372*twig();
          const ax=unit([-n[2],twig()-.54,n[0]]).map(v=>v*len);
          shoot(foliage,bend,ax,len*.869,twig()*2.86,tone,61.0625+species*3+Math.floor(3*twig()),n,.17)
        }
      }
    }
  }
}

export function hardwood(t,ground,lod,trunk,crown,traits,tips,world,layered=false){
  const frame=trunkFrame(t,ground,traits,world);
  const {rng,H,s,species,Y,h,W,clipped,taper,groundPt,fork,head,foot,belly,column,
    bark,skin,path,trail,walk,nx,nz,form}=frame;
  // Trained saplings have short forks. Use the middle tier's
  // tapered stems, with a live lower shoot at walking distance.
  const tint=random(s+5149),near=lod===0&&!t.crownScale;
  let small=random(s+9866);
  // The size of the leaf-bearing tips levels off sooner than the spread
  // of a mature tree. Keep buds fairly close together at the ends of
  // longer, exposed boughs so each fork still reads as a single flush.
  const maturity=clipped?0:clamp((h-12.2)/8.6);
  const reach=clipped?1:1.-.214*clamp((W-3.43)/3.9);
  const innerScale=clipped?1.358:1.388+.166*clamp((h-10.)/8);
  const weight=.0114*clamp(W*.195);
  let trunkShape;
  if(near){
    trunkShape=grow(trunk,path,[1.72,1.447,1.168,1.063,1.022,.913,.678,.247].map(v=>v*taper),s,H>=11?24:17,2,true,skin);
    // Buttress roots and the ridges of an old trunk.
    for(let j=0;j<8;j++){
      const a=j*.7854+small()*.489,sz=.7+small()*.79;
      const start=shifted(groundPt,a,taper*2.87*sz,-.28);
      const bend=shifted(groundPt,a-.18,taper*1.42,.14*sz);
      start[1]=Math.min(Y-.21,world.altitude(start[0],start[2])-.174);
      bend[1]=Math.min(bend[1],world.altitude(bend[0],bend[2])+.126*sz);
      const end=shifted(foot,a,taper*.739,taper*small());
      grow(trunk,[start,bend,end],[taper*.071,taper*.476,taper*.252],s+j*5.77,6,2,false,skin)
    }
    for(let i=0;i<(s%3);i++){
      const angle=i*2.4+s;
      const p=shifted(lerp(belly,fork,small()),angle,taper*.62,.1);
      const q=shifted(p,angle,taper*.481,taper*.24);
      wound(trunk,p,q,taper*(.212+.077*Math.sin(angle)),angle,skin)
    }
  }else{
    branch(trunk,path[0],foot,taper*1.76,taper*1.102,6,bark,skin);
    branch(trunk,foot,fork,taper*1.12,taper*.952,6,bark,skin);
    branch(trunk,fork,column,taper*.992,taper*.725,5,bark,skin);
    branch(trunk,column,head,taper*.744,taper*.27,4,bark,skin);
    // The first eight roots and any scars use the same random sequence
    // as the detailed trunk. Only the strongest flares reach this scale.
    for(let j=0;j<8;j++){
      const a=j*.7854+small()*.489,sz=.7+small()*.79;
      const y=taper*small();
      if(j%2)continue;
      const root=shifted(groundPt,a,taper*2.87*sz,-.28);
      root[1]=Math.min(root[1],world.altitude(root[0],root[2])-.117);
      const heel=shifted(foot,a,taper*.739,y);
      const left=shifted(groundPt,a-.318,1.35*taper,.1);
      const right=shifted(groundPt,a+.318,1.35*taper,.1);
      trunk.tri(root,heel,left,bark,skin);
      trunk.tri(root,right,heel,bark,skin)
    }
    for(let i=0;i<s%3;i++)small()
  }
  overhang(t,path,taper,skin,trunk,crown,traits,trail,near,shoot,trunkShape);
  const primary=species===0?[1.054,.855+tint()*.325,.77+tint()*.314]:
    species===1?[1.165,.957+tint()*.361,.869+tint()*.263]:[.987+tint()*.19,1.055+tint()*.19,.946];
  let batch=buds(crown,frame,near,lod===0,!!t.crownScale,layered,maturity,primary,tips,world);
  for(let i=0;i<boughs;i++){
    const arm=scaffold(frame,i);
    const {f,a,sunward,attach,anchor,meet,elbow,R,count}=arm;
    let limb;
    if(near){
      const step=shifted(lerp(anchor,elbow,.418),a+.97,W*(.026+.019*Math.sin(s+i)),h*.018);
      const bend=shifted(lerp(elbow,meet,.572),a-1.75,-.036*W,h*(.01+.016*Math.cos(s+2.1*i)));
      limb=[anchor,step,elbow,bend,meet];
      grow(trunk,limb,[1.285,.936,.746,.494,.178].map(r=>r*R),s+i*1.37,8,2,false,skin,{trunk:trunkShape,at:5.+2.*attach});
      if(h>9.6&&i<(trail?4:2)&&W>2.78)
        spurGrowth(limb,trunk,crown,R,a,primary,species,s+i*491+21861,!!trail);
    }else{
      const root=attach<.5?lerp(fork,column,attach*2):lerp(column,head,attach*2-1);
      branch(trunk,root,elbow,R*1.19,R*.792,t.crownScale?3:4);
      if(t.crownScale)stem(trunk,elbow,meet,R*.826,.024);
      else branch(trunk,elbow,meet,R*.826,.024,3);
      if(h>9.6&&i<(trail?4:2)&&W>2.78)
        spurGrowth([root,elbow],trunk,crown,R,a,primary,species,s+i*491+21861,!!trail,true)
    }
    const flush=.107*Math.sin(s+a)+.137*sunward;
    for(let j=0;j<count;j++){
      const {b,part,tip,height}=terminal(frame,arm,j);
      const from=near?onWood(limb,2.+part*2.,2):lerp(elbow,meet,part);
      const knuckle=shifted(lerp(from,tip,.481),b+1.42,(rng()-.54)*W*.176,(rng()-.5)*h*.123);
      const spur=[from,knuckle,tip];
      const end=Math.min(.034,.225*R,.128*R+weight+.0012);
      let stemEnd;
      if(near){
        const previous=part>.792?onWood(limb,1.751+part*2.,2):null;
        const high=Math.min(from[1],tip[1])-Y>12.2;
        const wood=[R*(.56-.219*part),R*(.321-.067*part),end];
        grow(trunk,spur,wood,s+3*i+j,5,2,false,skin,{previous,high})
      }
      else {
        const girth=Math.min(.043+.014*maturity,.69*R+.012);
        stemEnd=stem(trunk,from,tip,Math.max(girth,R*.511),girth)
      }
      const lateral=onWood(spur,1.89,2);
      for(let k=0;k<3;k++){
        const d=b+k*2.399+.41*rng();
        const p=shifted(tip,d,(k===0?.031:(.157+rng()*.202)*reach)*W,0);
        p[1]=clamp(height+(rng()-.53)*h*.174,Y+Math.min(3.,h*.451),Y+.918*h);
        if(trail)lift(trail,p,nx,nz);
        // A lifted bud still carries the same flush. Changing the number
        // of random draws here would reshuffle the rest of the tree.
        const growth=p[1];
        if(walk!==null)p[1]=Math.max(p[1],walk+2.59+.09*Math.sin(d));
        const normal=unit([p[0]-head[0],(p[1]-Y-.643*h)*1.52,p[2]-head[2]]);
        const open=Math.min(1,(Math.abs(p[0]-head[0])+Math.abs(p[2]-head[2]))/(1.18*W));
        const exposure=1.-form*.186*(1.-open)*(1.-.72*f);
        const shadeScale=exposure*clamp(.971+.136*normal[1]+(rng()-.454)*.213,.74,1.18);
        // Keep the same lead bud and its neighbour at both distances.
        // The coarser fork reaches the same tip on a single chord.
        const base=k===0?tip:lateral;
        const joint=k===0?lerp(tip,p,.5):shifted(lerp(base,p,.534),d+1.4,W*.024,h*.009);
        if(near){
          const bud=s+131*i+11*j+k;
          // Keep a fork thinner than the wood supporting it, including
          // the short branches on the sheltered side of a young tree.
          const heel=Math.min(.018,(k?.117:.102)*R);
          const high=Math.min(base[1],p[1])-Y>12.2;
          const girth=Math.min(.981*end,heel+weight);
          const origin={terminal:true,high,slender:heel<=.0147,
            parent:!high&&heel>.0147?vec(lateral,tip):null};
          if(k===0)grow(trunk,[tip,p],[girth,.004],bud,3,1,false,11,origin);
          else grow(trunk,[base,joint,p],[girth,.889*girth,.004],bud,3,1,false,11,origin)
        }
        else extension(trunk,stemEnd,tip,p);
        const seed=s+37*i+632*j+881*k+74517;
        if(batch)batch.fork(tip,p,joint,base,normal,shadeScale,d,growth,seed);
        else foliage(tip,p,joint,base,normal,shadeScale,d,growth,seed,f,sunward,flush)
      }
    }
    if(batch&&!batch.flush(f,sunward,flush,(state,jobs,count)=>{
      small=random(state);
      const vec=i=>[jobs[i],jobs[i+1],jobs[i+2]];
      for(let i=0;i<count*20;i+=20)foliage(vec(i),vec(i+3),vec(i+6),vec(i+9),vec(i+12),
        jobs[i+15],jobs[i+16],jobs[i+17],jobs[i+18],f,sunward,flush)
    }))batch=null
  }
  function foliage(tip,p,joint,base,normal,shadeScale,d,growth,seed,f,sunward,flush){
    const season=random(seed);
    const age=season(),lower=1.-f,tipDir=unit(vec(joint,p));
    // A coarser inner spray begins farther down a long section of
    // bare wood. It leans out towards the tip, covering only the
    // supporting chord, with the leader's angle left intact.
    const bridging=near?0:clamp((Math.abs(p[0]-tip[0])+Math.abs(p[1]-tip[1])+Math.abs(p[2]-tip[2])-.67)*.719);
    const full=clipped?3:4,sprays=near?full:t.crownScale?1:3;
    const ext=Math.min(W,5.41+1.316*maturity);
    const ageColor=age+form*(flush+.13*normal[1]);
    const vigor=1+form*(.024+.063*sunward+.024*normal[1])+.091*maturity;
    let firstRoll=0;
    const extra=growth-Y>=Math.min(h*.893,14.2)?0:growth-Y<h*.647?2:1;
    for(let u=0;u<sprays;u++){
      const at=u===0?1:u===1?.598+.235*season()-.368*bridging:u===2?.38+.232*season():.123+.21*season();
      const contact=u===0?p:!near?lerp(tip,p,at):at<.5?lerp(base,joint,at*2):lerp(joint,p,at*2-1);
      const ang=d+u*2.3996+small()*.718;
      // At medium range let the inner sprays closely match LOD 0 fullness
      // and shadow density so the 44 m LOD swap barely shifts color or shade.
      const spread=u===0?1.02:1.14;
      const scale=vigor*(near?1:spread);
      const w=Math.min(2.497+.263*maturity,scale*Math.min(1.89+.213*maturity,.37+ext*(.151+small()*.132)));
      const vertical=.412+(small()-.61)*1.87+normal[1]*.395;
      const length=w*(u===0?1.04+.216*season():.828+.295*season());
      const out=[Math.cos(ang)+.681*normal[0]+.132,vertical-lower*.207,Math.sin(ang)+.687*normal[2]];
      // The inner fan on a long drooping branch follows the weight
      // of the leading growth. Its folded silhouette runs alongside
      // the last stretch of the twig when the wood becomes subpixel.
      const sweep=u===2?clamp(2.03*(base[1]-p[1]-.268)):0;
      const follow=u===0?.859:u===1?.313+.971*bridging:.19+6.47*sweep;
      const axis=unit(plus(out,tipDir,follow)).map(v=>v*length);
      if(trail)deflect(axis,trail.y+2.962+.369*w-contact[1],length);
      // Allow for the roll of the wider, middle-distance spray.
      // Use the same angle for the close shoot and its live leaves.
      if(walk!==null)deflect(axis,.45*w+(walk+2.29-contact[1])/(near?spread:1),length);
      const col=primary.map((v,index)=>v*shadeScale*(index===1?.903+small()*.217:.918+small()*.139));
      // Ripeness is correlated among neighbours on a single spur.
      // A sheltered underside often stays green into the first frost.
      if(species===0&&ageColor<.207){col[0]*=.768;col[1]*=1.169}
      else if(species===1&&ageColor>.705){col[1]*=1.354;col[2]*=.931}
      else if(species===2&&ageColor>.78){col[0]*=1.259;col[1]*=1.066}
      const which=Math.floor(small()*3);
      const sparse=season()<.327+(age>.758?.133:0)-(u===1?.115*bridging:0);
      const tile=61+3*species+which+(sparse?.0625:0);
      // Alternate the roll of adjacent shoots. A viewer passing one
      // in profile still sees the neighbouring flush at a useful angle.
      let theta=(small()-.5)*PI;
      if(u===0)firstRoll=theta;
      else if(u===1&&!clipped){
        const delta=firstRoll-theta;
        if(Math.abs(Math.sin(delta))<.482)theta+=delta>=0?-.887:.887;
        if(Math.abs(theta)<.68&&Math.abs(axis[1])<.62*length)theta+=bridging*(theta>=0?.741:-.741)
      }
      const broad=unit(plus(normal,unit(axis),.331));
      let span=w*(.786+small()*.381);
      if(walk!==null)span=Math.min(span,1.85*(contact[1]-walk-2.1));
      if(trail&&contact[1]-trail.y<4.26){
        const side=(contact[0]-trail.x)*nx+(contact[2]-trail.z)*nz;
        if(Math.abs(side)<3.73)span=Math.min(span,Math.max(.723,1.857*(contact[1]-trail.y-2.731)))
      }
      const fold=.096+small()*.129;
      // Old sheltered spurs drop the inner cluster first.
      if(u===3&&age>.783&&growth<Y+.792*h)continue;
      // Recover individual leaves on the closest sprays. One index
      // references the stored fold, root and span of the two quads.
      // Only enrolled sprays carry the 1/4 marker.
      const paired=layered&&near&&contact[1]-Y<12.2;
      if(paired)tips.push({offset:crown.tile.length,root:contact,shade:col,variant:3+which});
      shoot(crown,contact,axis,span,theta,col,paired?tile+.25:tile,broad,fold);
      // Real branches spread and bend downwards through the lower
      // hemisphere. Each terminus hosts an additional leaf-bearing twig.
      if(lod===0&&u<extra&&age<.591){
        const angle=ang+1.12+small()*.72;
        const length=clamp(w*(.917+.354*small()),.85,1.727);
        const vertical=Math.max(-.59,(small()-.671)*1.22+.39*normal[1]);
        const tipAxis=unit([Math.cos(angle)+normal[0],vertical,Math.sin(angle)+normal[2]]).map(c=>c*length);
        const clearance=trail?trail.y+3.21:walk!==null?walk+2.3+.4*length:Y+2.09;
        if(contact[1]+tipAxis[1]<clearance)tipAxis[1]=clearance-contact[1];
        const width=length*(.841+.226*small());
        addTip(tips,contact,tipAxis,width,theta+.732,shade(col,1.061),which)
      }else if(u<extra){small();small();small();small()}
    }
    // Consume the ten shape and colour draws for each hidden sprig.
    // Independent season seeds have no bearing on the following fork.
    if(!near)for(let b=0;b<10*(full-sprays);b++)small()
  }
}
