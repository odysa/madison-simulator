// The entrance is OSM 5448561143. Axes are the long north lakeside wall
// and its perpendicular. Heights are in metres above Lake Mendota.
export const floor=9.47,angle=.0187;
const C=Math.cos(angle),S=Math.sin(angle);
export const origin={x:-104.4+32.9*S,z:39.2-32.9*C};
export const bounds=[-155,3,-60,72];
export const local=(x,z)=>[(x-origin.x)*C+(z-origin.z)*S,(z-origin.z)*C-(x-origin.x)*S];
export const pose=(x,z,yaw=0,pitch=0)=>({
  x:origin.x+C*x-S*z,z:origin.z+S*x+C*z,yaw:(yaw+angle*180/Math.PI+360)%360,pitch
});
export const approach=pose(0,34.74,0,2);
export const spawn=pose(.625,27.738,0,-1);
export const exits=[pose(.625,29.088,180,-2)];
export const counters=[{id:'open-book',...pose(24.45,9.145,270,-2)}];
// The second attendant greets readers at Check Out & Information.
// Only the café is an order point. Both ledges sit 40 cm from the feet.
export const staff=[
  {room:'open-book',...pose(22.144,9.145,90),y:floor,tableY:floor+1.04,reach:.418},
  {room:'checkout',...pose(-5.97,16.3335,180),y:floor,tableY:floor+1.033,reach:.418}
];
export const height=3.222;

// Public limits from the March 2026 College Library plan, registered to
// the building footprint. The public lower lobby joins all three rooms.
// West classroom, staff, stairs and service bays stop at their doors.
// Coordinates are to the inner finished surfaces.
export const central=[
  [-4.75,22.94,4.75,32.46],        // paired glass vestibule
  [-14.04,17.54,15.04,22.94],     // check out and returns
  [-9.63,10.12,9.93,17.54],
  [-5.05,.39,14.97,10.12],       // student services
  [-9.63,9.64,-5.05,10.12],
  [9.93,10.12,14.97,11.81],
  [-19.65,17.54,-14.04,20.56],    // elevator lobby
  [-19.65,16.84,-14.04,17.54],
  [15.04,17.54,19.62,20.56],
  [15.04,17.22,19.62,17.54]
];
export const west=[
  [-33.21,.39,-19.65,16.43],     // 1193
  [-24.25,16.43,-19.65,20.56],
  [-42.42,16.43,-24.25,33.42],   // 1191
  [-46.72,23.35,-42.42,40.52],
  [-42.42,33.42,-33.07,62.46],
  [-46.72,51.87,-42.42,59.26]
];
export const east=[
  [19.62,.39,31,4.51],         // Open Book Café
  [19.62,4.51,41.58,41.04],      // 1250
  [19.62,41.04,41.58,50.27]      // 1250A with angled storefront
];

// The empty triangle below the angled vending wall has no floor. Reject
// direct position probes there as well as ordinary attempts to cross it.
function playable(x,z){
  if(z>41.04&&x>19.62&&x-19.62<z-41.04)return false;
  for(const t of [central,west,east])for(const [l,n,r,s] of t){
    if(x>=l&&x<=r&&z>=n&&z<=s)return true
  }
  return false
}

// Index barriers in four-metre squares as they are built. The floor plan
// makes about 100,000 such queries on entry, usually in empty aisles.
export class PublicFloor{
  constructor(){
    this.fixed=[];this.grid=new Map()
  }
  obstacle(x,z,w,d,a=0,r=0){
    const c=Math.cos(a),s=Math.sin(a),u=w*.5,v=d*.5;
    const b={x,z,u,v,c,s,r};
    this.fixed.push(b);
    const X=Math.abs(u*c)+Math.abs(v*s)+r+.551,Z=Math.abs(v*c)+Math.abs(u*s)+r+.551;
    for(let j=Math.floor((z-Z)/4);j<=Math.floor((z+Z)/4);j++)
      for(let i=Math.floor((x-X)/4);i<=Math.floor((x+X)/4);i++){
        const k=i+j*64;
        let row=this.grid.get(k);
        if(!row)this.grid.set(k,row=[]);
        row.push(b)
      }
  }
  blocked(x,z,r=.34){
    if(!Number.isFinite(x+z+r)||r<0)return true;
    const p=x-origin.x,q=z-origin.z,u=p*C+q*S,v=q*C-p*S;
    if(!playable(u,v))return true;
    const boxes=r>.55?this.fixed:this.grid.get(Math.floor(u/4)+Math.floor(v/4)*64);
    if(boxes)for(const b of boxes){
      const i=u-b.x,j=v-b.z;
      const a=Math.max(0,Math.abs(i*b.c+j*b.s)-b.u);
      if(a>r+b.r)continue;
      const d=Math.max(0,Math.abs(j*b.c-i*b.s)-b.v);
      if(a*a+d*d<=(r+b.r)*(r+b.r))return true
    }
    return false
  }
}

export function areaAt(x,z){
  const [u,v]=local(x,z);
  if(u>19.62){
    if(v<15.82)return 'Open Book Café';
    if(v>41.04)return 'Vending · 1250A';
    return 'Open Book Collection · 1250'
  }
  if(u< -19.65&&v<16.43)return 'Ethnic Studies · 1193';
  if(u< -24.25)return 'Main Collection · 1191';
  if(u>5.28&&v<11.81)return 'Student Services · 1209';
  return 'College Library'
}
