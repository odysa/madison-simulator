import {restoreSteps} from './alumni-steps.js';
import {overpasses,restorePassages} from './overpasses.js';

// The terrain survey is bare earth, so the channel bed lies under all
// seven Willow Creek crossings. Separate the walkable decks from the DEM.
// In order from Lake Mendota south to Linden Drive. Each row has a center,
// heading from east, half-length, clear half-width and deck heights at
// west abutment, center and east abutment (metres above the lake).
// Heights come from Dane County class-17 deck returns, except Linden,
// where no such returns exist and we interpolate from its road approaches.
export const creekSpans=[
  [-1736.4,-101.8,  0,       7.12,2.87,1.29,1.35,1.37,'stone'],
  [-1750.5,  -8.19,-.01025, 10.20,1.93,1.38,1.58,1.36,'steel'],
  [-1759.4,  42.6,  .00833, 12.02,1.38,2.49,2.69,2.44,'steel'],
  [-1761,    54.9,  .01149, 10.21,4.32,1.99,2.01,1.92,'road'],
  [-1761.35, 67.8,  .01081,  9.69,1.38,1.98,2.05,1.95,'steel'],
  [-1774.4, 153.75,-.00521,  9.40,1.95,1.51,1.61,1.51,'steel'],
  [-1777.25,171.95, .00552, 10.64,4.14,1.01,1.14,1.08,'road'],
].map(([x,z,angle,l,r,west,mid,east,style])=>({
  x,z,angle,l,r,style,c:Math.cos(angle),s:Math.sin(angle),
  mid,b:(east-west)*.5/l,a:((east+west)*.5-mid)/(l*l),
}));
export const spanGrade=(o,u)=>o.mid+u*(o.b+u*o.a);

// Some abutments are several metres wider than the path feeding them.
// Reserve the full width for the slab and keep plants off the deck.
export function reserveSpans(paved){
  for(const {x,z,c,s,l,r} of [...creekSpans,...overpasses]){
    const p=[];
    for(const [i,j] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
      const u=i*(l+.28),v=j*(r+.68);
      p.push(x+c*u-s*v,z+s*u+c*v);
    }
    paved.extent([1,[p]],p);
  }
}

export function creekLevel(x,z,y){
  for(const o of creekSpans){
    const d=z-o.z;
    if(Math.abs(d)>5)continue;
    const p=x-o.x,u=p*o.c+d*o.s;
    if(Math.abs(u)<=o.l&&Math.abs(d*o.c-p*o.s)<=o.r+.06)return spanGrade(o,u);
  }
  return y;
}

function approach(w,o){
  const {x,z,c,s,r,l}=o;
  const [x0,z0]=w.bounds;
  // Meet the deck at grade, tapering into the original survey outside
  // either abutment. Leave the watercourse underneath entirely open.
  for(let i=Math.floor((x-l-6)*.5)*2;i<=x+l+6;i+=2){
    for(let j=Math.floor((z-r-4)*.5)*2;j<=z+r+4;j+=2){
      const u=(i-x)*c+(j-z)*s,v=(j-z)*c-(i-x)*s;
      const delta=Math.abs(u)-l;
      const fade=Math.max(-delta-2.06,(delta-2.05)/3.6,(Math.abs(v)-r-1.2)*.5,0);
      if(fade>=1)continue;
      const index=(j-z0)*w.cols*.5+(i-x0)*.5;
      // At the Temin stone bridge, meet the deck at the first dry row.
      // Keep inner samples slightly recessed to prevent surface flicker.
      const recess=o.style==='stone'?Math.min(2,Math.max(0,-delta)):2;
      const y=spanGrade(o,u)*100-recess;
      w.elevation[index]=Math.round(y+(w.elevation[index]-y)*fade);
    }
  }
  // A continuous railing also keeps a bicycle from stepping off the
  // span into the steep, but dry, final metre of channel bank.
  const n=Math.ceil((l-.18)*5);
  for(const v of [-r-.09,r+.09])for(let j=0;j<=n;j++){
    const u=(2*j/n-1)*(l-.18);
    w.circle(x+c*u-s*v,z+s*u+c*v,.12,'railing',{height:1.07});
  }
}

// Some low streets south of campus lie below Mendota's elevation. The
// game uses one continuous water plane. Compress the lowest dry ground
// smoothly above that plane without changing the shoreline or its datum.
const dry=y=>57+68*Math.exp((y-125)/68);
function south(w){
  const e=w.elevation;
  const start=(360-w.bounds[1])*.5*w.cols; // Willow Creek ends north of here.
  for(let i=start;i<e.length;i++)if(e[i]<125)e[i]=Math.round(dry(e[i]));
  for(const b of w.buildings)if(b[3]<1.25&&b[6][0][1]>360)b[3]=dry(b[3]*100)*.01;
  // The sunken service court west of Steenbock Library is also dry.
  for(let x=-1122;x<=-1110;x+=2)for(let z=98;z<=118;z+=2){
    const i=(z-w.bounds[1])*.5*w.cols+(x-w.bounds[0])*.5;
    if(e[i]<125)e[i]=Math.round(dry(e[i]));
  }
}

// The paths at University Bay and in the Class of 1918 Marsh cross low
// wetland. Keep just their narrow tread above standing water. Preserve
// the surrounding marsh, the ponds and the true lake outline.
function marsh(w){
  const [x0,z0]=w.bounds,grid=w.elevation;
  for(const [k,width,,,p] of w.roads){
    if(k!==0&&k!==4&&k!==8)continue;
    if(p[0]< -2770||p[0]> -2050||p[1]> -350||p[1]< -810)continue;
    const core=width*.5+.91,edge=core+2.16;
    for(let j=2;j<p.length;j+=2){
      const x=p[j-2],z=p[j-1],X=p[j],Z=p[j+1],dx=X-x,dz=Z-z;
      const inv=1/(dx*dx+dz*dz||1);
      const highX=Math.max(x,X)+edge,highZ=Math.max(z,Z)+edge;
      for(let i=Math.floor((Math.min(x,X)-edge)*.5)*2;i<=highX;i+=2){
        for(let d=Math.floor((Math.min(z,Z)-edge)*.5)*2;d<=highZ;d+=2){
          const index=(d-z0)*w.cols*.5+(i-x0)*.5;
          if(grid[index]>=42)continue;
          const t=Math.max(0,Math.min(1,((i-x)*dx+(d-z)*dz)*inv));
          const dist=Math.sqrt((i-x-t*dx)**2+(d-z-t*dz)**2);
          if(dist>=edge)continue;
          grid[index]=Math.round(42+(grid[index]-42)*Math.max(0,(dist-core)/2.16));
        }
      }
    }
  }
}
export function restoreSurfaces(w){
  south(w);
  marsh(w);
  restorePassages(w);
  restoreSteps(w);
  for(const span of creekSpans)approach(w,span);
}
