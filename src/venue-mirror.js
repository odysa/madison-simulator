// Reflections on polished floors, ice and water. The room stands upside down
// under a floor that lets a little of it through, in the light of the room.
import {BufferAttribute,BufferGeometry,Group,Mesh} from 'three';
import {FINISHES} from './venue-finish.js';

// Farther away, or from a floor above, a polished floor looks the same without
// its reflection. Of other rooms it shows what stands near its edge.
const REACH=10,NEAR=5,STORY=5,TINY=.012;
// Square meters. Bars and buttons are lost in a faint reflection.
const area=(p,idx,i)=>{
  const [a,b,c]=[3*idx[i],3*idx[i+1],3*idx[i+2]],u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2],x=p[c]-p[a],y=p[c+1]-p[a+1],z=p[c+2]-p[a+2];
  return Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)/2
};
const over=(a,b)=>a.min.x<b.max.x-2&&a.max.x>b.min.x+2&&a.min.z<b.max.z-2&&a.max.z>b.min.z+2;
export class VenueMirror{
  constructor(model,zones,finishes,root,outlook){
    this.zones=zones;this.copies=[];
    // The sky shines in the ground floor. Higher up, a window would show it.
    this.outside=new Group();this.outside.scale.y=-1;this.outside.visible=false;root.add(this.outside);
    for(const m of outlook.children){
      const g=new BufferGeometry();
      for(const [name,a] of Object.entries(m.geometry.attributes))g.setAttribute(name,a);
      g.setIndex(m.geometry.index);g.setDrawRange(0,m.userData.sky??Infinity);
      this.outside.add(Object.assign(new Mesh(g,m.material),{frustumCulled:false}))
    }
    const {plan}=model;
    for(const part of model.parts){
      if(!FINISHES[part.mat]?.shine)continue;
      const y=part.xyz[1],group=new Group();
      group.name='Mirror '+part.zone;group.scale.y=-1;group.position.y=2*y;group.visible=false;
      const near=part.mesh.geometry.boundingBox,tint=this.merge(group,finishes.get('paint'),y,model.parts.filter(o=>o.mat!=='glass'&&o.mat!=='signs'&&
        (o.zone===part.zone||plan.mirror?.[part.zone]?.includes(o.zone))).map(o=>[o,o.zone!==part.zone&&near]));
      for(const o of model.parts)if(o.mat==='signs'&&o.zone===part.zone)this.copy(group,o,y);
      root.add(group);
      const box=part.mesh.geometry.boundingBox;
      this.copies.push({part,group,tint,solid:part.mesh.material,clear:finishes.get(part.mat,true),
        below:Object.keys(zones).filter(z=>z!==part.zone&&zones[z].box.min.y<y-1&&over(zones[z].box,box))})
    }
  }
  // Everything but signs in one mesh, without the pictures of the finishes: a
  // polished floor shows a tenth to a quarter of it. Leave out what lies on or
  // under the floor. It would stick out above it.
  merge(group,material,y,list){
    const at=[],faces=[],from=[];
    for(const [{xyz,idx,mesh,mat},box] of list){
      const id=new Int32Array(xyz.length/3).fill(-1),own=[],first=at.length/3;
      const far=i=>box&&(xyz[3*i]<box.min.x-NEAR||xyz[3*i]>box.max.x+NEAR||xyz[3*i+2]<box.min.z-NEAR||xyz[3*i+2]>box.max.z+NEAR);
      for(let i=0;i<idx.length;i+=3){
        const a=xyz[3*idx[i]+1],b=xyz[3*idx[i+1]+1],c=xyz[3*idx[i+2]+1];
        if(Math.min(a,b,c)<=y-.02||Math.max(a,b,c)<=y+.03||far(idx[i])||area(xyz,idx,i)<TINY)continue;
        for(let k=i;k<i+3;k++){
          const v=idx[k];
          if(id[v]<0){id[v]=first+own.length;own.push(v);at.push(xyz[3*v],xyz[3*v+1],xyz[3*v+2])}
          faces.push(id[v])
        }
      }
      if(own.length)from.push({light:mesh.geometry.attributes.color,own,first,mean:FINISHES[mat]?.mean||[1,1,1],version:-1})
    }
    if(!faces.length)return;
    const g=new BufferGeometry(),color=new BufferAttribute(new Float32Array(at.length),3);
    g.setAttribute('position',new BufferAttribute(new Float32Array(at),3));g.setAttribute('color',color);
    g.setIndex(new BufferAttribute(new Uint32Array(faces),1));g.computeBoundingSphere();
    group.add(new Mesh(g,material));
    // The light of the room, again whenever the hour changes it.
    // Roll off HDR emitter peaks using the hallTone knee so linear HDR floor
    // blending on WebGPU matches post-tonemapped blending on WebGL 2.
    return ()=>{
      for(const s of from)if(s.version!==s.light.version){
        s.version=s.light.version;color.needsUpdate=true;
        s.own.forEach((v,i)=>{for(let n=0;n<3;n++){
          const x=s.light.array[3*v+n]*s.mean[n];
          color.array[3*(s.first+i)+n]=x>.844?.844+.156*(1-Math.exp(-(x-.844)/.156)):x
        }})
      }
    }
  }
  copy(group,{xyz,idx,mesh},y){
    const keep=[];
    for(let i=0;i<idx.length;i+=3)if(Math.min(...[0,1,2].map(k=>xyz[3*idx[i+k]+1]))>y-.02)keep.push(idx[i],idx[i+1],idx[i+2]);
    if(!keep.length)return;
    const g=new BufferGeometry();
    for(const [name,a] of Object.entries(mesh.geometry.attributes))g.setAttribute(name,a);
    g.setIndex(new BufferAttribute(new idx.constructor(keep),1));
    g.boundingSphere=mesh.geometry.boundingSphere;g.boundingBox=mesh.geometry.boundingBox;
    group.add(new Mesh(g,mesh.material))
  }
  update(eye,enabled,outdoors){
    let low=false;
    for(const {part,group,tint,solid,clear,below} of this.copies){
      const on=enabled&&this.zones[part.zone].visible&&part.mesh.visible&&eye.y>part.xyz[1]&&eye.y<part.xyz[1]+STORY&&part.mesh.geometry.boundingBox.distanceToPoint(eye)<REACH&&
        !below.some(z=>this.zones[z].visible);
      low||=on&&part.xyz[1]<.5;
      if(on)tint?.();
      if(group.visible===on)continue;
      group.visible=on;part.mesh.material=on?clear:solid;part.mesh.renderOrder=on?-5:0
    }
    this.outside.visible=low&&outdoors
  }
}
