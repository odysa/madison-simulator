import {hillStation} from './hill-paths.js';
import {Batch,unit,cross,vec,shade} from './mesh.js';
import {clamp,random,TAU} from './geo.js';

// Cast concrete swale alongside the walk. Each square spans a short
// strip of the surveyed hill. Give its lip a rounded shoulder and a
// slightly darker, concave trough, without putting a step across a path.
export const lip=[
  [-.298,-.004],[-.207,.014],[-.138,.067],[-.108,.076],
  [-.074,.067],[.012,.015],[.05,.009],[.114,.018],
  [.192,.059],[.223,.058],[.272,.027],[.309,-.012]
];
const tone=[.972,.973,1.014,.989,.856,.72,.713,.816,.936,.945,.676];

export function swale(w,walk,a,b){
  const mesh=new Batch();
  const rand=random(Math.floor(a*39793));
  const count=Math.ceil((b-a)/2.16),step=(b-a)/count;
  const row=x=>{
    const edge=hillStation(walk,x);
    const start=Math.min(1,Math.min(x-a,b-x)*2.44);
    return lip.map(([width,h])=>{
      const X=edge.x+width*edge.u,Z=edge.z+width*edge.v;
      return [X,w.altitude(X,Z)+h*start-.012*(1-start),Z]
    })
  };
  let last=row(a),from=a;
  for(let j=0;j<count;j++){
    const hue=shade(0xf3e9db,.913+.134*rand());
    const offset=.917*rand();
    for(let k=1;k<=8;k++){
      const next=a+(j+(k===8?1:.992*k/7))*step;
      const ring=row(next);
      for(let f=0;f+1<ring.length;f++){
        const p=last[f],q=ring[f],r=ring[f+1],s=last[f+1];
        const N=unit(cross(vec(p,q),vec(p,s)));
        if(N[1]<0)for(let m=0;m<3;m++)N[m]*=-1;
        const joint=k===8&&j+1<count;
        mesh.quad(p,q,r,s,shade(hue,tone[f]*(joint?.573:1)),9,(next-from)*.682,
          (lip[f+1][0]-lip[f][0])*.682,offset+(from-a)*.682,lip[f][0]*.682,N)
      }
      last=ring;from=next
    }
  }
  return mesh
}

export class WalkDrains{
  constructor(scene,w,material){
    this.scene=scene;this.w=w;this.material=material;
    this.parts=[];
    for(const walk of w.hillWalks||[])for(const [a,b] of walk.reaches)
      this.parts.push({walk,a,b})
  }
  update(x,z,q){
    const limit=q===0?20:53;
    for(const s of this.parts){
      const center=hillStation(s.walk,clamp(x,s.a,s.b));
      const near=(x-center.x)**2+(z-center.z)**2<limit*limit;
      if(near&&!s.node){
        s.node=swale(this.w,s.walk,s.a,s.b).mesh(this.material,false);
        s.node.name='Bascom walk drain';
        this.scene.add(s.node)
      }
      if(s.node)s.node.visible=near
    }
  }
}

// Dry drifts on the grass side of the drainage strip. World metre seeds
// allow the current streaming cell to pick up a neighbouring drift.
export function gutterDrifts(w,X,Z,size,q,put){
  if(X>-145||X+size<-291||Z>249||Z+size<142)return;
  for(const walk of w.hillWalks||[])for(const [a,b] of walk.reaches){
    if(X>b+2||X+size<a-2)continue;
    for(let i=Math.max(Math.ceil(a+.73),X-2);i<Math.min(b-.73,X+size+2);i++){
      const r=random(876565*i+71201*walk.side);
      const edge=hillStation(walk,i);
      if(edge.z<Z-4||edge.z>Z+size+4)continue;
      const amount=.681+.306*Math.sin(i*.933)+.274*Math.cos(i*2.11);
      const n=Math.ceil((q===0?14:q===1?28:38)*amount);
      for(let k=0;k<n;k++){
        const offset=k%8===0?-.46-.307*r():.386+.713*r()**2;
        const along=1.253*(r()-.5);
        const x=edge.x+offset*edge.u+along*edge.v,z=edge.z+offset*edge.v-along*edge.u;
        const angle=r()*TAU,width=.045+r()*.118,dry=r();
        if(x<X||x>=X+size||z<Z||z>=Z+size)continue;
        put(x,z,angle,width,[.82+.16*dry,.39+.21*dry,.17+.04*dry])
      }
    }
  }
}
