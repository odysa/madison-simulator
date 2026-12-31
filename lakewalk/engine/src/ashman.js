// Alicia Ashman Overpass (OSM way 38287391), between the west end of
// campus and University Avenue. Ground and deck share nearly the same
// centerline at the first bend. Keep the ramp's two levels separate.
// Heights and arch crown are from 2017 Dane County class-17 returns.
const axis=[
  [-1297.35,335,15.08],[-1297.19,330,15.42],[-1297.01,325,15.81],
  [-1296.84,320,16.16],[-1296.66,315,16.42],[-1296.49,310,16.53],
  [-1296.30,305,16.52],[-1296.12,300,16.41],[-1295.96,295,16.16],
  [-1295.78,290,15.81],[-1295.6,285,15.42],[-1295.5,282,15.21],
  [-1294.4,274.5,14.63],[-1293.25,267,14.13],[-1292.13,259.5,13.66],
  [-1291,252,13.11],[-1291,250.8,13.03],[-1291.2,249.6,12.94],
  [-1291.5,248.7,12.87],[-1291.8,248.2,12.83],[-1292.6,247.2,12.74],
  [-1293.4,246.4,12.65],[-1294.3,246.1,12.58],[-1295.5,245.7,12.49],
  [-1296.8,245.7,12.39],[-1297.8,245.7,12.31],[-1298.7,246,12.25],
  [-1299.5,246.4,12.17],[-1300.2,246.9,12.10],[-1300.9,247.6,12.03],
  [-1301.3,248.3,11.97],[-1301.8,249.3,11.90],[-1302.1,250.5,11.82],
  [-1302.1,251.8,11.75],[-1301.3,258.53,11.31],[-1300.5,265.25,10.86],
  [-1299.7,271.98,10.39],[-1298.9,278.7,9.92],
];
const posts=[[-1296.85,259.0,11.18,13.5,4.51],[-1297.03,267.45,10.68,14.17,3.48]];
const r=1.473;
const segments=axis.slice(1).map(([x,z,h],i)=>{
  const [a,b,y]=axis[i],dx=x-a,dz=z-b;
  return {a,b,y,dx,dz,dh:h-y,inv:1/(dx*dx+dz*dz)};
});
export const nearAshman=(x,z)=>x>-1305&&x< -1288&&z>243&&z<337;
function at(x,z){
  let best=4.3,level=0,index=-1,station=0;
  for(let i=0;i<segments.length;i++){
    const {a,b,y,dx,dz,dh,inv}=segments[i];
    const t=((x-a)*dx+(z-b)*dz)*inv;
    const f=Math.min(1,Math.max(t,0));
    const d=(x-a-dx*f)**2+(z-b-dz*f)**2;
    if(d>=best)continue;
    best=d;
    level=y+dh*f;
    index=i;
    station=t;
  }
  if(index<0||index===0&&station<0||index===segments.length-1&&station>1)return null;
  return {level,width:Math.sqrt(best)};
}
export function ashmanLevel(x,z){
  const q=at(x,z);
  return q&&q.width<r?q.level:null;
}
export function ashmanBlocked(x,z,radius,last){
  const q=at(x,z);
  if(!q)return false;
  if(Math.abs(last-q.level)<.53)return q.width>r-radius&&q.width<r+.15+radius;
  // Keep the roadway and lower walkway open. The final section of the
  // sloping return has less than eye-height clearance below its slab.
  const low=q.level-last<2.18;
  return (low||z>329.64-radius&&z<333.4)&&q.width<r+.18+radius;
}

// At the switchback the main span, west ramp and lower path can all
// lie within five metres of a player. Find the closest segment in 3D and
// follow the mapped centreline up to the first junction off the ramp.
const walk=[
  [-1297.9,351.1,13.84],...axis,
  [-1298.5,279.4,9.9],[-1298,279.7,9.9],[-1297.4,279.9,9.9],
  [-1296.7,279.9,9.9],[-1296,279.6,9.9],[-1295.6,279.2,9.9],
  [-1295.3,278.4,9.9],[-1294.15,270,9.34],[-1293,261.6,8.65],
  [-1291.6,251.3,7.79],[-1291.5,250.3,7.7],[-1290.8,245.2,7.22],
  [-1289.5,232.7,6.58],[-1288.8,228.6,6.46],
].map(([x,z,h])=>({x,z,h}));
export function ashmanExit({x,z,foot},target){
  if(!Number.isFinite(foot))return null;
  let best=2.95,index=-1;
  for(let i=1;i<walk.length;i++){
    const a=walk[i-1],b=walk[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
    const dy=foot-a.h-t*(b.h-a.h);
    const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2+4*dy*dy;
    if(d<best&&Math.abs(dy)<.54){index=i;best=d}
  }
  if(index<0)return null;
  const south=target?target.z>300:index<walk.length/2;
  const via=south?walk.slice(1,index).reverse():walk.slice(index,-1);
  if(via.length&&(via[0].x-x)**2+(via[0].z-z)**2<.025)via.shift();
  const end=walk.at(south?0:-1);
  return {x:end.x,z:end.z,via};
}

export function ashmanApproach(w){
  // The ground-level path ascends under the high leg of the switchback.
  // Taper into the measured hill on the south end of the main span.
  const [x0,z0]=w.bounds;
  for(let z=246;z<=340;z+=2)for(let x=-1308;x<=-1286;x+=2){
    let target,fade;
    if(z<=286){
      const center=-1291.43-(z-250)*.141;
      const west=z>=270?-1301.34:center-1.68;
      fade=Math.max(0,(west-x)/3.6,(x-center-1.82)/3.2,(251-z)/5,(z-281)/5);
      target=Math.min(9.9,7.70+(z-250)*.082);
    }else if(z>=330){
      fade=Math.max(0,(Math.abs(x+1297.4)-2.6)/2,(Math.abs(z-335)-2)/3);
      target=15.065-(z-335)*.065;
    }else continue;
    if(fade>=1)continue;
    const i=(z-z0)*.5*w.cols+(x-x0)*.5;
    w.elevation[i]=Math.round(100*target*(1-fade)+w.elevation[i]*fade);
  }
  for(const [x,z] of posts)w.circle(x,z,.435,'bridge');
  // The mapped way extends onto the southern approach after the deck.
  const approach=[-1297.35,335,-1297.9,351.1];
  w.roadsGrid.extent([0,3.16,1,'Alicia Ashman Overpass',approach],approach,4.7);
}

function nodes(){
  const points=[];
  for(const {a,b,y,dx,dz,dh} of segments){
    const count=Math.ceil(Math.hypot(dx,dz)/2.6);
    for(let j=0;j<count;j++)points.push([a+dx*j/count,b+dz*j/count,y+dh*j/count]);
  }
  points.push(axis.at(-1));
  return points.map(([x,z,h],i)=>{
    const [a,b]=points[Math.max(0,i-1)],[u,v]=points[Math.min(points.length-1,i+1)];
    const len=Math.hypot(u-a,v-b);
    return {x,z,h,pos:(t,k=0)=>[x+t*(v-b)/len,h+k,z-t*(u-a)/len]};
  });
}

export function buildAshman(m,mat){
  const spine=nodes(),metal=0x575958,stone=0xe2dfd8;
  let station=0;
  const arch=z=>7.01*Math.max(0,1-((z-307.75)/23.04)**2);
  for(let i=1;i<spine.length;i++){
    const a=spine[i-1],b=spine[i],u=a.pos,v=b.pos;
    const d=Math.hypot(a.x-b.x,a.z-b.z),outer=r+.206;
    const height=arch(a.z),next=arch(b.z);
    m.quad(u(-outer),v(-outer),v(outer),u(outer),0xf1efeb,37,d/1.5,2*outer/1.5,station,0,[0,1,0]);
    m.quad(u(outer,-.351),v(outer,-.351),v(-outer,-.351),u(-outer,-.351),
      0xa09a92,37,d,2*outer,station,0,[0,-1,0]);
    if(i%2===1)m.tube(u(-r,.002),u(r,.002),.006,.006,0x716e69,4);
    if(height>2.55&&i%2===0)m.tube(u(-outer,height),u(outer,height),.086,.086,metal,6);
    for(const s of [-1,1]){
      const t=s*outer,p=s*(r+.039);
      m.quad(u(t,-.351),v(t,-.351),v(t,.085),u(t,.085),stone,37,d,.436,station);
      m.quad(u(t,.085),v(t,.085),v(p,.085),u(p,.085),stone,37,d,.17,station);
      m.quad(u(p,.085),v(p,.085),v(p,0),u(p,0),0xc8c0b1,37,d,.085,station);
      m.tube(u(p,.05),u(p,1.26),.046,.046,metal,5);
      for(const y of [.27,.923,1.253])m.tube(u(p,y),v(p,y),.028,.028,metal,5);
      if(height||next){
        const co=0x785645;
        m.tube(u(t,height),v(t,next),.216,.216,co,8);
        if(height>1.29)m.tube(u(t,.07),u(t,height),.047,.047,metal,6);
        if(height>2.82&&next>2.82){
          m.tube(u(t,2.16),v(t,2.16),.032,.032,metal,5);
          m.tube(u(t,height),v(-t,next),.033,.033,metal,5);
        }
      }
      const n=Math.ceil(d/.237);
      for(let j=1;j<n;j++){
        const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n,y=a.h+(b.h-a.h)*j/n;
        const X=x+(u(p)[0]-a.x)*(1-j/n)+(v(p)[0]-b.x)*j/n;
        const Z=z+(u(p)[2]-a.z)*(1-j/n)+(v(p)[2]-b.z)*j/n;
        m.quad([X-.009,y+.24,Z-.009],[X+.009,y+.24,Z+.009],
          [X+.009,y+1.25,Z+.009],[X-.009,y+1.25,Z-.009],metal);
      }
    }
    station+=d/1.5;
  }
  for(const [x,z,left,right,extent] of posts){
    m.cyl(x,(7+right)*.5-.15,z,.429,right-7,0xbab5a8,10,.419,37);
    for(const s of [-1,1]){
      const h=s===1?right:left;
      m.tube([x,8.65,z],[x+s*extent,h-.39,z],.336,.263,0xc2bdb3,7,37,3);
    }
  }
  m.box(-1297.2,11.31,330.55,3.61,7.51,1.64,0xc4c2bb,37,1.6,true);
  const mesh=m.mesh(mat);
  mesh.name='Alicia Ashman Overpass';
  return mesh;
}

