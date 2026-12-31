import {shade} from './mesh.js';
import {GLASS,CUT_STONE,ENAMEL,IRON_SASH,PAINTED_SASH,OAK} from './landmark-surfaces.js';
import {TILE_ROOF} from './building-masonry.js';
import {hipRoof,arch,leafDoor} from './landmark-kit.js';
import {blade} from './district-kit.js';
import {streetWindows} from './building-reveals.js';

// Long gable ends, lower halls and broad projecting tiled hips are
// visible from the west side of Babcock and the approach to the lake.
// Each ring below is a sequence of original wall vertices. Vertices
// at the connections between wings complete the roof split.
const adams={
  x:-1004.4,z:-132.9,a:0,
  extra:[34.94,61.11,32.4,61.11,13.5,55],
  rooms:[
    [12.276,[0,1,2,38,34,35]],
    [12.276,[7,8,9,10,11,12,13,14,15,16,17,18]],
    [12.276,[4,5,6,7,18,19,20,21,22,23,24,25,26,27,28,36,3]],
    [9.864,[2,3,36,37,32,33,34,38]],
    [3.461,[32,37,36,28,29,30,31]]
  ],
  gable:27,porch:31,entry:3,
  hips:[
    [6.75,36.522,14.89,38.473,12.217,3.084,.798],
    [30.801,7.527,41.412,15.757,12.224,2.934,.69],
    [23.285,54.197,24.12,14.645,9.821,3.24,.79]
  ],
  ends:[[41.587,17.989,71.927,13.357,12.256,3.043],[29.196,61.043,68.717,6.438,3.461,1.779]],
  chimneys:[[11.424,33.645,14.66],[33.843,5.616,15.727],[46.288,33.54,15.22]]
};
const tripp={
  x:-926.5368,z:-133.9897,a:-.00773,
  extra:[48.218,38.742],
  rooms:[
    [12.246,[0,1,2,15,16,32,33,34,35,36,37]],
    [12.246,[2,3,4,5,6,7,8,9,10,11,12,13,14,15]],
    [12.246,[17,18,19,38,23,24,25,26]],
    [9.814,[19,20,21,22,23,38]],
    [3.129,[26,27,28,29,30,31,32,16,17]]
  ],
  gable:33,porch:29,entry:13,
  hips:[
    [45.452,9.057,55.368,15.626,12.195,3.137,.791],
    [36.458,43.706,38.519,15.591,12.196,3.133,.876],
    [54.534,28.901,13.36,21.577,9.78,3.13,.87]
  ],
  ends:[[7.986,-.014,39.147,13.294,12.216,3.004],[11.151,39.123,51.286,8.786,3.129,1.896]],
  chimneys:[[22.44,40.844,15.373],[46.629,39.32,15.369],[8.93,15.453,15.477]]
};
const wall=0xffe0ba,sand=0xe0c9a1,brown=0x543b2f,terra=0xbf8064;
const red=[1.167,.549,.431],cream=0xf5e1be;

function roof(m,o,y,lod){
  m.at(o.x,y,o.z,o.a);
  for(const [x,z,w,d,h,r,taper] of o.hips){
    hipRoof(m,x,h,z,w,d,r,red,TILE_ROOF,taper);
    if(!lod){
      m.box(x,h-.081,z,w-.06,.155,d-.064,sand,CUT_STONE,4.9);
      m.box(x,h-.014,z,w+.088,.11,d+.072,0x8f5949,ENAMEL)
    }
  }
  for(const [x,back,front,w,h,r] of o.ends){
    const end=front+.783,start=back-.741,R=r+h;
    const v=x-w*.5,u=x+w*.5;
    m.tri([v,h,front],[u,h,front],[x,R,front],wall,9);
    m.tri([u,h,back],[v,h,back],[x,R,back],wall,9);
    for(const side of [-1,1]){
      const a=x+side*(w*.5+.84),b=side<0?end:start,c=side<0?start:end;
      const low=h-.84*r*2/w;
      m.quad([a,low,b],[x,R,b],[x,R,c],[a,low,c],red,TILE_ROOF,w/5,(c-b)/3);
      if(lod===2)continue;
      // Cream bargeboard and the warm underside of the projecting eave.
      for(const z of [end,start]){
        const p=z===end?a:x,q=z===end?x:a;
        const f=z===end?low:R,g=z===end?R:low;
        m.quad([p,f-.244,z],[q,g-.244,z],[q,g,z],[p,f,z],cream);
        m.quad([q,g-.244,z],[p,f-.244,z],[p,f,z],[q,g,z],cream)
      }
      m.quad([a,low-.24,c],[x,R-.24,c],[x,R-.24,b],[a,low-.24,b],sand,OAK);
      m.box(a,low-.06,(end+start)/2,.179,.135,end-start,terra);
      if(!lod){
        for(let Z=back+.435;Z<front;Z+=1.295)m.box(a-side*.519,low-.256,Z,1.174,.185,.154,cream);
        for(const q of [.811,.581]){
          const X=x+side*q*w*.5,T=R-r*q;
          m.box(X,T-.384,front+.342,.242,.203,.782,cream);
          m.tube([X,T-.958,front+.05],[X,T-.423,front+.596],.087,.09,cream,5)
        }
      }
    }
  }
  if(lod!==2)for(const [x,z,h] of o.chimneys){
    m.box(x,h-1.486,z,.741,2.979,.602,wall,9,2.31,true);
    m.box(x,h,z,.838,.141,.701,terra);
    m.box(x,h+.176,z,.527,.247,.325,brown)
  }
  m.at()
}

// Doorways in the detached lower gatehouses differ. The Tripp
// ornament frames double doors. The Adams arch encloses a window,
// with the entrance just around its inside corner.
function gate(m,w,h,adams,lod,base){
  const x=w*.5;
  m.panel(x,(h-1.37)/2,0,w,h+1.37,adams?wall:0xffddcb,adams?9:7);
  const a=adams?2.36:2.136;
  if(lod){
    m.panel(x,base+a*.5,.041,1.74,a,adams?0xb9aba1:0x83725f,IRON_SASH,2,1);
    return
  }
  if(!adams)leafDoor(m,x,base,.027,1.9,2.136,2,0x875931);
  else{
    m.panel(x,base+1.468,.079,1.39,1.862,0xbfa691,IRON_SASH,4,3);
    m.box(x,base+.548,.121,1.703,.153,.296,sand,CUT_STONE)
  }
  const co=adams?terra:sand;
  arch(m,x,base+a,.055,.945,.376,co,13);
  for(let k=0;k<12;k++){
    const p=t=>[x+.962*Math.cos(t),base+a+.962*Math.sin(t),.081];
    m.tri([x,base+a,.081],p(k*Math.PI/12),p((k+1)*Math.PI/12),adams?0xbda583:0x775c4c,GLASS)
  }
  for(const j of [-1,1]){
    for(let i=0;i<7;i++){
      const d=.35+(i%2===1?.31:0);
      m.box(x+j*(.958+d/2),base+(i+.5)*a/7,.099,d,a/7-.011,.171,shade(co,1-.06*(i%3)),CUT_STONE)
    }
    m.box(x+j*1.663,base+1.956,.179,.201,.426,.229,0x433934,ENAMEL);
    m.panel(x+j*1.663,base+1.963,.306,.127,.291,0xf0d5a3,GLASS)
  }
}

function face(m,x,w,h,lod){
  // Pairs of lintels and the three tall windows in the gable end.
  const W=1.072;
  m.panel(w/2,h*.5-.7,0,w,h+1.4,wall,9);
  const a=x-2.314,b=x+2.314,Y=h-2.847;
  m.panel(x,Y+1.637,.048,b-a+2.586,3.424,0xdcc9b1,CUT_STONE);
  m.panel(w/2,Y-.011,.107,w,.196,terra,CUT_STONE);
  m.panel(x,Y+3.18,.119,b-a+2.71,.187,terra,ENAMEL);
  for(const j of [-1,1])m.panel(x+j*3.642,Y+1.546,.122,.212,3.372,terra,ENAMEL);
  for(let i=0;i<4;i++){
    const y=Y+1.354-(3-i)*2.902;
    m.panel(x,y,.162,4.684,1.692,0xa69782,IRON_SASH,3,2);
    if(!lod){
      for(let j of [-1,1]){
        m.panel(x+j*2.361,y,.193,.136,1.863,sand,CUT_STONE);
        m.panel(x+j*.781,y,.191,.324,1.78,terra,CUT_STONE)
      }
      m.box(x,y-.899,.158,5.082,.154,.351,sand,CUT_STONE);
      m.panel(x,y+.929,.167,4.994,.184,terra,ENAMEL)
    }
  }
}

export function courts(m,b,w,lod){
  const [id,,,y,,,[p]]=b,spec=id===173710620?adams:tripp;
  const c=Math.cos(spec.a),s=Math.sin(spec.a),v=p.slice();
  for(let i=0;i<spec.extra.length;i+=2){
    const x=spec.extra[i],z=spec.extra[i+1];
    v.push(spec.x+x*c-z*s,spec.z+x*s+z*c)
  }
  const adjacent=new Map();
  for(const [h,r] of spec.rooms){
    for(let j=0;j<r.length;j++)adjacent.set((r[j]<<6)+r[(j+1)%r.length],h)
  }
  for(const [h,r] of spec.rooms){
    const ring=r.flatMap(i=>[v[i*2],v[i*2+1]]);
    m.flat([ring],y+h-.146,0x8e6153,9);
    for(let k=0,j=r.length-1;k<r.length;j=k,k++){
      const i=r[k],x=v[i*2],z=v[i*2+1],dx=v[r[j]*2]-x,dz=v[r[j]*2+1]-z;
      const a=Math.atan2(dz,dx),d=Math.hypot(dx,dz),other=adjacent.get((i<<6)+r[j]);
      if(other>=h)continue;
      m.at(x,y,z,a);
      if(i===spec.gable){
        face(m,spec===adams?d*.5:6.68,d,h,lod);
      }else if(i===spec.porch){
        const base=w.altitude(x+dx/2,z+dz/2)-y;
        gate(m,d,h,spec===adams,lod,base)
      }else if(other||d<3.351||h<4){
        const low=other?other-.252:-1.139;
        m.panel(d/2,(low+h)*.5,0,d,h-low,wall,9);
        if(!lod&&h<4&&spec===adams&&i===30)leafDoor(m,d/2,.315,.037,1.907,2.346,2,brown)
      }else{
        const n=h<11?3:4,cols=Math.max(1,Math.round(d/2.955)),base=.372;
        const entry=i===spec.entry;
        m.panel(d/2,-.616,0,d,2.016,0xd2b48f,CUT_STONE);
        if(!lod){
          streetWindows(m,x,z,a,d,y+base,y+h,wall,9,0,cols,n,1,entry);
          m.at(x,y,z,a);
          for(let j=0;j<=cols;j+=4)blade(m,.346+j*(d-.692)/cols,.184,h,.256,.11,sand,CUT_STONE)
        }else m.panel(d/2,(base+h)/2,0,d,h-base,wall,136,cols,n);
        if(entry&&!lod){
          leafDoor(m,d/2,w.altitude(x+dx/2,z+dz/2)-y,.052,1.716,2.443,2,brown)
        }
      }
      if(lod!==2&&d>1.54&&h>4){
        m.panel(d/2,h-.124,.153,d,.187,sand,CUT_STONE);
        m.panel(d/2,h-.326,.126,d,.129,0x685345,ENAMEL);
        m.panel(d/2,.49,.104,d,.234,sand,CUT_STONE)
      }
    }
    m.at()
  }
  roof(m,spec,y,lod)
}
