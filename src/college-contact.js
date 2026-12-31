import {Vector3} from 'three';
import {origin,angle,floor} from './college-plan.js';

// Shade only the worktop underneath a visible hand. The body and both
// elbows can move while a reader talks, so sample the same skin matrices
// used to draw the fingers. No extra shadow map or geometry pass is needed.
const c=Math.cos(angle),s=Math.sin(angle);
const address=(x,z)=>Math.round(x*100)+65536*Math.round(z*100);
export function contacts(material,visitors,seats,staff,cups=[],datum=floor){
  const u=material.uniforms;
  u.handCount={value:0};
  const palms=new Float32Array(32),axes=new Float32Array(32);
  u.handBase={value:palms};
  u.handAxis={value:axes};
  // The 66 mm bases of cups are smaller than a texel in the diffuse
  // bake. Pass the few within reach to the same surface shader.
  const near=new Float32Array(16);
  u.cupCount={value:0};u.cupBase={value:near};
  if(!visitors?.size&&!cups.length)return;
  const tables=new Map(),models=new WeakMap();
  for(const p of [...seats,...staff])tables.set(address(p.x,p.z),p.tableY);
  for(const {geometry,distant,joints} of visitors?.values()||[]){
    if(!joints?.['R Finger2']||!joints?.['L Finger2'])continue;
    models.set(geometry,joints);
    if(distant)models.set(distant,joints)
  }
  const a=new Vector3(),b=new Vector3();
  let last;
  material.onBeforeRender=(renderer,scene,camera)=>{
    const frame=renderer.info.render.frame??renderer.info.render.calls;
    if(last===frame)return;
    last=frame;
    const X=camera.position.x-origin.x,Z=camera.position.z-origin.z;
    const px=X*c+Z*s,pz=-X*s+Z*c;
    let points=0;
    for(const [x,y,z] of cups){
      const d=(px-x)**2+(pz-z)**2;
      if(d>=16)continue;
      const k=points*4;
      near[k]=x;near[k+1]=y;near[k+2]=z;near[k+3]=Math.min(1,(16-d)/8);
      if(++points===4)break
    }
    u.cupCount.value=points;
    if(!visitors?.size)return;
    let n=0;
    for(const obj of scene.children){
      if(!obj.visible)continue;
      const source=models.get(obj.geometry);
      if(!source)continue;
      const deck=tables.get(address(obj.position.x,obj.position.z));
      const skin=obj.material.uniforms?.skin?.value;
      if(!deck||!skin)continue;
      const d=camera.position.distanceTo(obj.position);
      if(d>=8.12)continue;
      const weight=Math.min(1,(8.12-d)*.69);
      for(let j=0;j<2&&n<8;j++){
        const key=j?'L ':'R ',matrix=skin[j+13];
        a.fromArray(source[key+'Hand']).applyMatrix4(matrix).applyMatrix4(obj.matrixWorld);
        b.fromArray(source[key+'Finger2']).applyMatrix4(matrix).applyMatrix4(obj.matrixWorld);
        const gap=.5*(a.y+b.y)-deck;
        if(gap<-.015||gap>.218)continue;
        const dx=b.x-a.x,dz=b.z-a.z,len=Math.max(.005,Math.hypot(dx,dz));
        const x=a.x-origin.x,z=a.z-origin.z,t=n*4;
        palms[t]=x*c+z*s;palms[t+1]=deck-datum;palms[t+2]=-x*s+z*c;
        palms[t+3]=weight*Math.min(1,(.218-gap)*6.23);
        axes[t]=(dx*c+dz*s)/len;axes[t+1]=(-dx*s+dz*c)/len;
        axes[t+2]=Math.max(0,gap-.039);axes[t+3]=0;
        n++
      }
      if(n===8)break
    }
    u.handCount.value=n
  }
}
