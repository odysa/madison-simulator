// Continuous limbs with parallel-transported bark rings. These tubes leave
// no open seams between branch segments.
import {clamp,TAU} from './geo.js';
import {profile} from './twig-profile.js';
import {graft,collar} from './twig-collar.js';
import {vec,plus,cross,unit} from './mesh.js';
export function through(knots,u){
  if(Number.isInteger(u)&&u>=0&&u<knots.length)return knots[u].slice();
  const i=clamp(Math.floor(u),0,knots.length-2),t=u-i;
  const a=knots[Math.max(0,i-1)],b=knots[i],c=knots[i+1],d=knots[Math.min(knots.length-1,i+2)];
  const z=t*t*(3-2*t),p=.5*t*(1-t)*(1-t),q=.5*t*t*(t-1);
  return [0,1,2].map(j=>b[j]+(c[j]-b[j])*z+(c[j]-a[j])*p+(d[j]-b[j])*q)
}
// A smaller shoot may start halfway between two bark rings. Its base
// must lie on the mesh chord, not the mathematical curve between rings.
export function onWood(knots,t,steps){
  const u=Math.min(knots.length-1-1/steps,Math.floor(t*steps)/steps);
  const a=steps===1?knots[u]:through(knots,u);
  const b=steps===1?knots[u+1]:through(knots,u+1/steps);
  return plus(a,vec(a,b),(t-u)*steps)
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function norm(v){
  const s=1/(Math.sqrt(dot(v,v))||1);
  return [v[0]*s,v[1]*s,v[2]*s]
}

// Join rings with different numbers of sides. Advance the edge with the
// smaller next polar angle so no cracks appear along the taper or UV seam.
function stitch(idx,a,b){
  let j=0,k=0;
  while(j<a.n||k<b.n){
    if(k===b.n||j<a.n&&(j+1)*b.n<=(k+1)*a.n){
      idx.push(a.start+j,a.start+j+1,b.start+k);j++
    }else{
      idx.push(a.start+j,b.start+k+1,b.start+k);k++
    }
  }
}

const rings=[];
function ring(n){
  if(rings[n])return rings[n];
  const r=[];
  for(let i=0;i<=n;i++){
    const a=i===n?0:TAU*i/n;
    r.push([Math.cos(a),Math.sin(a),a])
  }
  return rings[n]=r
}

export function grow(mesh,path,widths,seed,sides=9,subdivisions=2,bole=false,layer=11,joint=null){
  const rows=profile(path,widths,seed,sides,subdivisions,bole,through,joint);
  const repeat=bole?Math.max(1,Math.round(widths[3]*5.65)):1;
  const grain=bole?1.16:Math.max(.43,widths[0]*5.163);
  // Collar interpolation reads the parent's unrounded bark. Independent
  // branches can be expanded together once the whole stand is collected.
  if(mesh.branch&&!bole&&!joint?.trunk)return mesh.branch(rows,grain,seed,sides,layer);
  return barkRows(mesh,rows,grain,seed,sides,layer,bole,repeat,joint)
}

export function barkRows(mesh,rows,grain,seed,sides,layer,bole=false,repeat=1,joint=null){
  const coarse=bole||sides>=8,small=sides===3;
  const spin=small?0:.031+(coarse?.028:.053)*Math.sin(seed*.7703);
  let up=null,v=seed%268/269,fork=null,before,direction;
  for(let j=0;j<rows.length;j++){
    const row=rows[j],old=rows[j-1],next=rows[j+1];
    const {p,r,n,u}=row;
    const after=next?norm(vec(p,next.p)):before;
    const angle=before?dot(before,after):1;
    const tangent=!before||angle<-.999999?after:norm(plus(before,after));
    if(!j&&joint?.trunk){
      fork=collar(joint.trunk,joint.at,tangent);
      if(fork){up=fork.up;v=fork.v}
    }
    const step=row.start=mesh.tile.length;
    const length=old?Math.sqrt((old.p[0]-p[0])**2+(old.p[1]-p[1])**2+(old.p[2]-p[2])**2):0;
    v+=length/grain;
    if(!n){
      // A single point closes a twig exactly where its terminal bud lives.
      mesh.v(p,tangent,[.65,.588,.502],fork?.face??.5,v,layer);
      stitch(mesh.idx,old,row);
      break
    }
    if(!up)up=cross(tangent,Math.abs(tangent[1])>.91?[1,0,0]:[0,1,0]);
    // Shortest-arc transport avoids a sudden half-turn of the grain when
    // two sections on either side of a tight bend are almost orthogonal.
    if(direction){
      const k=1+dot(direction,tangent);
      if(k>.000001)up=plus(up,plus(direction,tangent),-dot(up,tangent)/k)
    }
    up=norm(plus(up,tangent,-dot(tangent,up)));
    direction=tangent;
    let side=cross(tangent,up);
    if(!small){
      const twist=spin*length+((j||!fork) ? .04*Math.sin(seed+u*2.33) : 0);
      up=norm(plus(up,side,twist));side=cross(tangent,up)
    }
    if(bole)Object.assign(row,{up,side,repeat,v});

    const first=old||row,last=next||row;
    const basal=!j&&u===0&&sides===5;
    const grade=basal?-.213:small?.028:
      clamp((first.r-last.r)/Math.max(.06,Math.hypot(...vec(first.p,last.p))),-.225,.39);
    const stress=clamp(.5-.5*angle);
    let width=r*(1+(small?.104:.314)*stress);
    if(next&&sides===5&&stress>.04){
      // A folded-back spur may have a bend tighter than its diameter.
      // Pinch that short section before the inner rings can overlap.
      const run=Math.min(length,Math.hypot(...vec(next.p,p)));
      width=Math.min(width,Math.max(.406*r,.65*run/Math.sqrt(stress)))
    }
    const base=small?.836:bole?.981:.912;
    const tone=base*(j?1:fork?.906:.817);
    const knots=ring(n);
    for(let k=0;k<=n;k++){
      const [c,s,a]=knots[k];
      const X=up[0]*c+side[0]*s,Y=up[1]*c+side[1]*s,Z=up[2]*c+side[2]*s;
      let ripple=0,slope=0,drift=0,light=1;
      if(!small){
        // Broad fluting continues along the stem. Spiralling finer ridges
        // use the angular derivative of the radius for their normals.
        const lobe=3*a-seed*.33+v*.483;
        const wave=5*a+seed+v*.389;
        const curl=8*a+seed*.816+v*1.28;
        ripple=.064*Math.sin(wave)+.046*Math.cos(lobe);
        if(coarse){
          const curl2=12*a+.273*seed+v*.617+.818*Math.sin(lobe);
          ripple+=.031*Math.sin(curl);
          slope=.32*Math.cos(wave)-.138*Math.sin(lobe)+.248*Math.cos(curl);
          if(bole){
            ripple+=.027*Math.sin(curl2);
            slope+=.027*(12+2.454*Math.cos(lobe))*Math.cos(curl2);
            light=.997+.49*ripple+.056*Math.sin(curl2)
          }
          slope*=(bole?.779:.37)/(1+ripple);
          drift=.0096*Math.sin(lobe)+.0063*Math.cos(curl)
        }
      }
      const d=width*(1+ripple);
      const point=[p[0]+X*d,p[1]+Y*d,p[2]+Z*d];
      const g=grade+.067*ripple;
      const normal=norm([X+tangent[0]*g+(up[0]*s-side[0]*c)*slope,
        Y+tangent[1]*g+(up[1]*s-side[1]*c)*slope,
        Z+tangent[2]*g+(up[2]*s-side[2]*c)*slope]);
      const warm=tone*light*(.989+ripple*.762+Y*.047);
      const tint=[warm,warm*.944,warm*.871];
      const U=k*repeat/n+drift+(fork?fork.face-.5:0);
      const V=v+.021*ripple;
      const seam=fork&&u<=1.5&&graft(mesh,fork,[X,Y,Z],width,point,normal,tint,U,V,c);
      if(seam)mesh.v(seam.p,seam.normal,seam.tint,seam.grain,seam.rise,layer);
      else mesh.v(point,normal,tint,U,V,layer)
    }
    if(old)stitch(mesh.idx,old,row);
    // Boughs end between buds. Small caps on exposed ends avoid a view
    // inside the mesh when looking along a stem into the sky.
    if(!next||basal){
      for(let i=1;i<n-1;i++){
        if(next)mesh.idx.push(step,step+i+1,step+i);
        else mesh.idx.push(step,step+i,step+i+1)
      }
    }
    before=after
  }
  if(bole)return rows
}

// Old breaks are overgrown around the perimeter. A pinched, eccentric
// cross-section runs into the tree, leaving only a narrow exposed centre.
export function wound(mesh,p,q,r,seed,layer){
  const dir=unit(vec(p,q));
  const across=unit(cross(dir,[0,1,0])),along=cross(dir,across);
  const base=mesh.tile.length,n=10;
  const aspect=.827+.13*Math.sin(seed);
  const band=[
    [-.47,1.69,.918,-.62],[-.16,1.336,.95,-.477],[.118,.92,1.12,.383],
    [.184,.67,.94,.768],[.053,.417,.659,1.56],[.019,.16,.521,1.92]
  ];
  for(let i=0;i<band.length;i++){
    const [d,width,light,turn]=band[i];
    for(let j=0;j<=n;j++){
      const a=j*TAU/n,ca=Math.cos(a),sa=Math.sin(a);
      const wave=Math.sin(3*a+seed)*.093+Math.cos(5*a+seed*.13)*.038;
      const ring=plus(across.map(v=>v*ca*aspect),along,sa*1.071);
      const normal=unit(plus(ring.map(v=>v*Math.cos(turn)),dir,Math.sin(turn)));
      const pos=plus(plus(q,dir,(d+.49*wave+.076*sa)*r),ring,r*width*(1+wave));
      const c=light*(1+.67*wave);
      mesh.v(pos,normal,[c,c*.936,c*.816],.27*r*ca*width,.57*r*sa*width,layer);
      if(i&&j){
        const k=base+(n+1)*i+j;
        mesh.idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  const last=mesh.tile.length-n-1;
  for(let j=1;j<n-1;j++)mesh.idx.push(last,last+j,last+j+1)
}
