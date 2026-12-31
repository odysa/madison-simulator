import {PI,TAU,clamp,mix} from './geo.js';
import {shade,unit} from './mesh.js';

// Local +z points toward the grille. Surface codes are private to the
// street material so cars share the same batches as the other furnishings.
const colors=[0xa3acb2,0x293738,0x762128,0xa89e8d,0xe7e7e4,0x455260,0x304863,0x697077];
export const carPaint=seed=>colors[seed%colors.length];
const glass=-1,paint=-2,alloy=-3,tread=-4,lamp=-5,vinyl=-6,plate=-7,windows=-8,grille=-9,hatch=-10;
const trim=0x202224,chrome=0x9ea4a7,tyre=0x252529,tint=0x26343f;
const end=2.063,hub=.331,base=1.35;
const sides=[-1,1];
const square=t=>t*t;
const turn=z=>square(Math.max(0,Math.abs(z)-1.752)/(end-1.752));
const width=z=>.896+.023*Math.exp(-square((Math.abs(z)-base)/.564))-.091*turn(z);
const belt=z=>.889-.033*z-.064*Math.max(0,z-1.07)**1.62;
const strip=(m,a,b,r,color,id=vinyl,n=4)=>m.tube(a,b,r,r,color,n,id);
function lattice(m,ni,nj,color,id,fn){
  const first=m.tile.length;
  for(let i=0;i<=ni;i++)for(let j=0;j<=nj;j++){
    const [pos,n,factor=1,u=j/nj,v=i/ni]=fn(i,j);
    m.v(pos,unit(n),shade(color,factor),u,v,id);
    if(i&&j){
      const a=first+i*(nj+1)+j;
      m.idx.push(a-nj-2,a-nj-1,a,a-nj-2,a,a-1)
    }
  }
}

// The lower section follows the lip of each wheel opening. Independent
// shoulder normals preserve the sharp break between paint and glass.
function section(z,s,near){
  const a=Math.abs(z),d=Math.abs(a-base),w=width(z),hi=belt(z),corner=turn(z);
  const arch=near&&d<.39;
  const low=arch?hub+Math.sqrt(Math.max(0,.389**2-d*d)):.195+.055*corner;
  const yaw=Math.sign(z)*(.69*Math.sqrt(corner)+.034*Math.sin((a-base)*4.8));
  const shape=arch?1:clamp((.466-d)/.08),lip=.047*shape;
  const sample=(x,y,ny,brightness)=>[
    [s*(w+x),mix(low,hi,y),z],[s,ny,yaw],brightness
  ];
  return [
    sample(-.052+lip,0,-.53,.62+.19*shape),
    sample(-.02+lip*.65,.142,-.18,.86),
    sample(-.017+lip*.54,.28,.14,.99),
    sample(-.003+lip*.18,.647,-.079,.96),
    sample(.005,.792,.088,1.03),
    sample(.001,.833,.43,1.08),
    sample(-.028,.959,.69,1.025),
    sample(-.059,1,1.21,1.01)
  ]
}
function flanks(m,s,near,color){
  const half=[.39,.351,.271,.141,0];
  const front=near?[.825,...half.slice(0,-1).map(t=>base-t),...half.slice().reverse().map(t=>base+t),1.819,1.975,end]:
    [.914,1.79,end];
  const stations=[...front.map(z=>-z).reverse(),-.32,.269,...front];
  const profile=stations.map(z=>section(z,s,near));
  const rows=near?[0,1,2,3,4,5,6,7]:[0,3,5,7];
  lattice(m,stations.length-1,rows.length-1,color,paint,(i,j)=>profile[i][rows[j]]);
  if(!near)return;
  for(const j of sides){
    const z=j*base;
    // Deep wheel wells with a narrow folded metal return.
    lattice(m,8,1,trim,vinyl,(i,k)=>{
      const a=i*PI/8,Z=z+.386*Math.cos(a);
      return [[s*(k?.658:width(Z)-.01),hub+.383*Math.sin(a),Z],[s*.16,-Math.sin(a),-Math.cos(a)],.48+.45*k]
    })
  }
  for(const z of [-.258,.873]){
    const shape=section(z,s,true);
    for(let i=2;i<shape.length;i++){
      const p=i=>[shape[i][0][0]+s*.003,shape[i][0][1],z];
      strip(m,p(i-1),p(i),.0042,0x373638,vinyl,3)
    }
  }
  strip(m,[s*.887,.214,-.936],[s*.887,.214,.936],.028,trim);
  for(const z of [-1.169,-.083]){
    const x=s*(width(z)+.014),y=belt(z)-.121;
    m.oval(x,y-.012,z,.019,.024,.094,shade(color,.51),7,3,vinyl);
    m.oval(x+s*.013,y,z,.022,.019,.093,shade(color,1.17),8,3,paint);
    strip(m,[x+s*.035,y,z-.076],[x+s*.035,y,z+.075],.0055,chrome,alloy)
  }
  strip(m,[s*.812,.904,.736],[s*.952,1.01,.694],.031,trim);
  m.oval(s*.982,1.024,.673,.121,.066,.082,color,10,5,paint);
  m.oval(s*.978,1.011,.634,.118,.057,.058,trim,9,4,vinyl);
  m.oval(s*.974,1.015,.596,.096,.046,.023,0x949697,9,4,glass)
}
function wheel(m,s,z,near,variant){
  if(!near){
    m.tube([s*.696,hub,z],[s*.94,hub,z],.329,.329,tyre,12,tread,0,true);
    m.tube([s*.94,hub,z],[s*.949,hub,z],.219,.208,chrome,9,alloy,0,true);
    return
  }
  // Convex tire sidewall, recessed brake rotor and split alloy spokes.
  const shape=[[.675,.299,-.38,.46],[.698,.332,-.17,.79],[.869,.333,.08,1],
    [.907,.32,.74,1.19],[.919,.302,1.68,1.14],[.926,.261,6,1],[.921,.219,-8,.73]];
  const p=(x,r,a)=>[s*x,hub+r*Math.cos(a),z+r*Math.sin(a)];
  lattice(m,shape.length-1,22,tyre,tread,(i,j)=>{
    const [x,r,k,f]=shape[i],a=j*TAU/22;
    const nz=k< -1?-1:1;
    return [p(x,r,a),[s*Math.abs(k)*(k< -1?1:Math.sign(k)),nz*Math.cos(a),nz*Math.sin(a)],f,j/22,r]
  });
  lattice(m,3,22,chrome,alloy,(i,j)=>{
    const [x,r,k,t]=[[.919,.225,.64,.69],[.93,.219,.17,1.1],[.928,.203,-.58,1],[.885,.192,-1.9,.43]][i];
    const a=j*TAU/22;
    return [p(x,r,a),[s,k*Math.cos(a),k*Math.sin(a)],t]
  });
  const disc=(x,r,co,id,n=18)=>{
    const c=m.tile.length;
    m.v([s*x,hub,z],[s,0,0],shade(co,1),.5,.5,id);
    for(let i=0;i<=n;i++){
      const u=i*TAU/n;
      m.v(p(x,r,u),[s,0,0],shade(co,1),.5+.5*Math.cos(u),.5+.5*Math.sin(u),id);
      if(i)m.idx.push(c,c+i,c+i+1)
    }
  };
  disc(.887,.2,0x292a2b,vinyl);
  disc(.889,.144,0x5b5855,alloy);
  const count=variant?5:7;
  for(let i=0;i<count;i++){
    const t=i*TAU/count;
    for(const k of sides){
      const d=variant?.22:.114,phi=t+k*d;
      const a=p(.923,.044,t+k*.476),b=p(.937,.051,t-.038);
      const c=p(.931,.212,phi-k*.047),e=p(.92,.216,phi+k*.107);
      m.quad(a,b,c,e,shade(chrome,k<0?.94:1.17),alloy,1,1,0,0,[s,.31*k*Math.sin(t),-.31*k*Math.cos(t)]);
      m.quad(a,e,p(.897,.214,phi+k*.11),p(.896,.05,t+k*.476),0x4d5156,alloy,1,1,0,0,[s*.2,-k*Math.sin(t),k*Math.cos(t)])
    }
  }
  disc(.939,.058,0x71757a,alloy,10);
  disc(.94,.032,0x303233,alloy,10)
}
function greenhouse(m,near,tall,color){
  const tail=tall?-1.923:-1.771,toe=1.034;
  const root=z=>[z,belt(z),width(z)-.059];
  const frame=[
    root(tail),
    ...(tall?[[-1.818,1.202,.79],[-1.564,1.483,.719],[-1.373,1.517,.697],
      [-.492,1.545,.675],[.105,1.503,.689],[.283,1.451,.705],[.642,1.192,.771]]:
      [[-1.454,1.129,.759],[-1.121,1.327,.688],[-.915,1.388,.67],
      [-.483,1.412,.653],[.075,1.391,.667],[.259,1.341,.686],[.639,1.108,.769]]),
    root(toe)
  ];
  const cross=near?12:4;
  const roofPoint=(i,u)=>{
    const [z,y,w]=frame[i],h=1-u*u;
    return [u*w,y+.055*h,z]
  };
  // A curved windshield, radiused roof and raked rear glass.
  for(const [a,b,id] of [[0,2,glass],[2,6,paint],[6,8,glass]]){
    lattice(m,b-a,cross,id===paint?color:tint,id,(i,j)=>{
      const u=j/cross*2-1,k=i+a;
      const p=frame[Math.max(0,k-1)],q=frame[Math.min(8,k+1)];
      return [roofPoint(k,u),[u*.224,1,(p[1]-q[1])/(q[0]-p[0])],1,u,i/(b-a)]
    })
  }
  for(const s of sides){
    const point=(i,t)=>{
      const [z,h,w]=frame[i],low=belt(z);
      const x=mix(width(z)-.059,w,t)+Math.sin(PI*t)*.021;
      return [s*x,mix(low,h,t),z]
    };
    const K=near?3:1;
    lattice(m,8,K,tint,windows,(i,j)=>{
      const t=j/K,p=point(i,t);
      return [p,[s,.189+.219*t,.103*(i-4)/4],1,p[2],t]
    });
    for(let i=1;i<9;i++){
      const a=point(i-1,1),b=point(i,1);
      const r=i<3?(tall?.052:.069):i>6?.035:.027;
      strip(m,a,b,r,color,paint,near?7:4);
      const c=point(i-1,0),d=point(i,0);
      strip(m,c,d,near?.012:.027,near?chrome:color,near?alloy:paint)
    }
    if(near){
      const a=roofPoint(8,s*.773),b=roofPoint(8,s*.049);
      a[1]+=.083;a[2]-=.031;b[1]+=.067;b[2]-=.033;
      strip(m,a,b,.0095,trim)
    }
  }
  // Hood and deck meet their respective windshield edges exactly.
  for(const sign of sides){
    const start=sign<0?tail:toe,n=near?4:2;
    lattice(m,n,cross,color,paint,(i,j)=>{
      const q=i/n,z=mix(start,sign*end,q),u=j/cross*2-1;
      // The stamped hood ridge changes both height and the reflected skyline.
      // Match the windshield and bumper tessellation at either end.
      const h=1-u*u;
      const ridge=(Math.abs(u)-.75)/.13;
      const crease=near?.016*Math.exp(-square(ridge))*Math.sin(q*PI):0;
      const slope=2*ridge*crease*Math.sign(u)/(.13*(width(z)-.059));
      return [[u*(width(z)-.059),belt(z)+.055*h+crease,z+sign*.132*h*q*q],
        [.148*u+slope+(Math.abs(u)>.8?.319*u:0),1,sign*(sign>0?.139+.072*q:.052*q)],1,u,q]
    })
  }
  if(near&&tall){
    strip(m,[-.706,1.53,-1.594],[.706,1.53,-1.594],.027,color,paint,6);
    for(const s of sides)strip(m,[s*.613,1.552,-1.348],[s*.613,1.53,.109],.018,trim)
  }
}
function bumper(m,sign,near,color,seed){
  const z=sign*end,shape=section(z,1,near);
  const rows=near?[0,1,2,3,4,5,6,7]:[0,3,5,7],cols=near?12:6;
  const map=(x,y,offset=0)=>[x,y,z+sign*(.132*(1-(x/.814)**2)+offset)];
  lattice(m,rows.length-1,cols,color,sign>0?grille:hatch,(i,j)=>{
    const k=rows[i],[[x,y],[,ny],f]=shape[k];
    const t=j/cols*2-1,h=1-t*t;
    const Y=y+(k===7?.055:k===6?.038:k===5?.017:0)*h;
    return [[x*t,Y,z+sign*.132*h],[t*(.277+Math.abs(t)**5*.648),ny,sign],f,x*t,Y]
  });
  const top=sign>0?.705:.873;
  for(const s of sides){
    const pts=sign>0?[[.418,-.121,.064],[.542,-.119,.029],[.713,-.097,.004],[.812,-.079,.025],[.881,-.057,.143]]:
      [[.356,-.109,.065],[.578,-.119,.04],[.738,-.108,.026],[.812,-.106,.021],[.89,-.083,.157]];
    lattice(m,4,near?4:1,sign>0?0xb5b9b9:0x951a27,lamp,(i,j)=>{
      const [x,dz,drop]=pts[i],u=j/(near?4:1);
      const h=(sign>0?.091:.131)*(i===4?.67:i===0?.68:1);
      const y=top+dz+h*u;
      const p=map(s*x,y,(i<3?.026:0)+.014*Math.sin(PI*u));
      if(i>=3)p[2]=z+sign*(.033-drop);
      return [p,[s*(.32+.056*i+1.23*(i/4)**4),u-.32,sign],1,i/4,u]
    })
  }
  const y=sign>0?.462:.665;
  const depth=sign*(end+.153);
  if(near){
    // Follow the bumper curvature instead of cutting through it. The
    // folded lower lip casts a thin line below each intake.
    for(const s of sides){
      const at=(x,y,pad=.013)=>map(s*x,y,pad);
      strip(m,at(0,.253),at(.362,.253),.015,trim);
      strip(m,at(.362,.253),at(.714,.272),.015,trim);
      if(sign>0){
        strip(m,at(0,.708),at(.216,.708),.009,chrome,alloy);
        strip(m,at(.216,.708),at(.441,.708),.009,chrome,alloy);
        strip(m,at(.441,.708),at(.319,.522),.009,chrome,alloy);
        strip(m,at(.319,.522),at(.17,.522),.009,chrome,alloy)
      }else{
        strip(m,at(0,.824),at(.32,.824),.012,chrome,alloy);
        strip(m,at(.32,.824),at(.647,.811),.012,chrome,alloy)
      }
    }
    m.box(0,y,depth,.343,.169,.024,trim,vinyl);
    m.quad([-.157,y-.072,depth+sign*.014],[.157,y-.072,depth+sign*.014],
      [.157,y+.072,depth+sign*.014],[-.157,y+.072,depth+sign*.014],0xfdfcf8,plate,sign,.25,sign>0?0:1,(seed%4)*.25,[0,0,sign]);
    m.oval(0,sign>0?.649:.82,depth,.064,.04,.018,chrome,10,4,alloy);
    m.oval(0,sign>0?.649:.82,depth+sign*.012,.048,.027,.014,trim,9,4,glass);
    for(const s of sides){
      const p=map(.61*s,.341,.019);
      m.oval(...p,.076,.027,.013,sign>0?0x999b9d:0xa91d26,7,3,alloy)
    }
  }
}

export function car(m,o,lod){
  const start=m.pos.length,near=!lod;
  const color=o.bodyColor??carPaint(o.seed),tall=o.seed%3===0;
  m.box(0,.303,0,1.392,.295,4.04,0x131315,vinyl);
  for(const s of sides){
    flanks(m,s,near,color);
    bumper(m,s,near,color,o.seed);
    for(const j of sides){
      const start=m.tile.length;
      wheel(m,s,j*base,near,o.seed%2);
      o.axles?.push([start,m.tile.length,j*base])
    }
  }
  greenhouse(m,near,tall,color);
  // Keep all four contact patches together on gently sloped parking lots.
  for(let i=start;i<m.pos.length;i+=3)m.pos[i+1]+=(m.pos[i]-o.x)*o.sx+(m.pos[i+2]-o.z)*o.sz
}

