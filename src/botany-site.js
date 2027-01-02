import {contains,closest} from './geo.js';

// The six corners of the mapped roof also locate the columns.
export const gazeboId=989760824;
export function gazeboPosts(b){
  const p=b[6][0],posts=[];
  for(let i=0;i<p.length;i+=2)posts.push([p[i],p[i+1]]);
  return posts
}

// Leave the mapped path into the shelter and the opposite side open.
export const opening=i=>i===4||i===1;
export function gazeboCollisions(w,b){
  const posts=gazeboPosts(b);
  for(let i=0;i<posts.length;i++){
    const [x,z]=posts[i],[u,v]=posts[(i+1)%posts.length];
    w.circle(x,z,.12,'post');
    if(i===0||i===3){
      const a=Math.atan2(v-z,u-x);
      for(let t=-.7;t<=.7;t+=.35)w.circle((x+u)/2+t*Math.cos(a)-.32*Math.sin(a),
        (z+v)/2+t*Math.sin(a)+.32*Math.cos(a),.223,'furniture',{height:.49})
    }
    if(opening(i))continue;
    for(let j=1;j<12;j++)w.circle(x+(u-x)*j/12,z+(v-z)*j/12,.073,'rail',{height:1})
  }
}

// Water outline and wooden crossing from OSM ways 432707852/432707866.
// © OpenStreetMap contributors, ODbL 1.0. The terrain samples already
// capture both depressions. Hold a common pool height between them.
export const basin=[
  -337.94,363.40,-338.01,362.77,-336.66,362.77,-335.13,363.43,-333.66,364.57,
  -331.98,365.57,-331.56,367.12,-331.18,368.75,-332.10,370.39,-334.22,370.74,
  -334.31,371.63,-333.16,374.42,-331.85,375.64,-330.46,379.58,-331.69,380.51,
  -333.63,380.56,-335.62,379.70,-336.20,378.25,-337.21,377.06,-337.04,375.56,
  -336.14,374.83,-335.40,373.58,-336.24,372.32,-336.65,371.42,-337.54,371.66,
  -338.71,370.47,-339.21,369.16,-339.33,367.61,-339.45,366.37,-339.50,364.62,
  -338.83,364.53,-338.71,364.09,-339.10,363.54
];
export const surface=14.09,bridgeX=-335.275,bridgeZ=371.975,turn=Math.atan2(-.69,1.93);
const c=Math.cos(turn),s=Math.sin(turn);
export const bridgePoint=(u,v)=>[bridgeX+c*u-s*v,bridgeZ+s*u+c*v];
export const plank=u=>14.65-.017*u*u;
export const halfSpan=2.36;
export function bridgeGrade(x,z,y){
  const u=c*(x-bridgeX)+s*(z-bridgeZ),v=c*(z-bridgeZ)-s*(x-bridgeX);
  if(Math.abs(v)>1.15)return y;
  if(Math.abs(u)<=halfSpan)return plank(u);
  return Math.max(y,plank(halfSpan)-.155*(Math.abs(u)-halfSpan))
}

export function gradeBotanyPool(w){
  if(!w.buildings.some(b=>b[0]===gazeboId))return;
  const [x0,z0]=w.bounds;
  // Keep the 2 m grid below the pool, leaving the outer stones on
  // the bank. Keep the path approaches at their original grades.
  for(let z=362;z<=382;z+=2)for(let x=-340;x<=-330;x+=2){
    if(!contains(basin,x,z)&&closest(basin,x,z,true).dist>1.49)continue;
    const i=(x-x0)*.5+(z-z0)*.5*w.cols;
    w.elevation[i]=Math.min(w.elevation[i],Math.round((surface-.122)*100))
  }
  w.paved.extent([1,[basin]],basin);
  const block=p=>w.solid.extent({type:'wall',rings:[p]},p,.6);
  // Pull the two shore barriers back to the rail on either side of
  // the bridge so the whole width of the deck remains walkable.
  for(const side of [-1,1]){
    const shore=side<0?[...basin.slice(46),...basin.slice(0,20)]:basin.slice(22,44);
    const edge=side*1.09;
    for(let i=0;i<shore.length;i+=2){
      const v=c*(shore[i+1]-bridgeZ)-s*(shore[i]-bridgeX);
      if(side*v>=1.09)continue;
      shore[i]-=s*(edge-v);shore[i+1]+=c*(edge-v)
    }
    block(shore);
    block([...bridgePoint(-halfSpan,edge-.06),...bridgePoint(halfSpan,edge-.06),
      ...bridgePoint(halfSpan,edge+.06),...bridgePoint(-halfSpan,edge+.06)])
  }
}
