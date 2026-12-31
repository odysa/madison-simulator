import { Vector3 } from 'three';
import { clamp, dist, RAD } from './geo.js';

// Parameter of the first intersection along a camera-to-label ray in plan.
function crossing(ring,x,z,dx,dz) {
  let first=1;
  for (let i=0,j=ring.length-2;i<ring.length;j=i,i+=2) {
    const u=ring[j]-x,v=ring[j+1]-z;
    const a=ring[i]-ring[j],b=ring[i+1]-ring[j+1];
    const det=dx*b-dz*a;
    if (Math.abs(det)<.0001) continue;
    const t=(u*b-v*a)/det;
    if (t<0||t>=first) continue;
    const s=(u*dz-v*dx)/det;
    if (s>=0&&s<=1) first=t;
  }
  return first;
}

// Only recheck visibility after movement. Camera rotation is handled by
// projection below, so a stationary user can look around without ray tests.
function anchor(world,nearby,camera,p,b,u,v,roof) {
  const {x,y,z}=camera,dx=u-x,dz=v-z,d=Math.hypot(dx,dz);
  if (d<2.8) return;
  const near=b?crossing(b[6][0],x,z,dx,dz):1;
  const top=Math.max(world.floor(u,v)+2.8,roof);
  for (const other of nearby) {
    if (other===b) continue;
    const t=crossing(other[6][0],x,z,dx,dz);
    if (t<near-.001&&other[3]+other[4]>y+(top-y)*t) return;
  }
  for (let s=5;s<d*near;s+=7) {
    const t=s/d;
    if (world.floor(x+dx*t,z+dz*t)>y+(top-y)*t-.2) return;
  }
  return {place:p,x:u,y:top,z:v,d};
}

export function visibleSites(world,sites,camera) {
  const {x,y,z}=camera;
  const nearby=world.buildingsGrid.near(x,z,175);
  const visible=[];
  const lowSeat=clamp(1.65-(y-world.floor(x,z)),0,.9);
  for (const p of sites) {
    const u=p.labelX??p.x,v=p.labelZ??p.z;
    if (dist(u,v,x,z)>175) continue;
    const b=p.osm&&world.buildingsGrid.get(u,v).find(b=>b[0]===p.osm);
    // A large building's centroid can be behind a visitor looking straight
    // through a recessed doorway. Use the visible entrance as we approach.
    const approach=dist(x,z,p.x,p.z);
    let portal,far;
    if (b&&approach<54) {
      const a=p.yaw*RAD,X=Math.sin(a),Z=-Math.cos(a);
      const door=36*crossing(b[6][0],p.x,p.z,36*X,36*Z);
      const U=p.x+X*door,V=p.z+Z*door;
      if (door<36&&crossing(b[6][0],x,z,U-x,V-z)>.99) {
        const eye=1.65-lowSeat*clamp((24-approach)/16);
        const lintel=Math.min(b[3]+b[4]-.23,
          world.floor(p.x,p.z)+eye+Math.tan((p.pitch+11)*RAD)*door);
        portal=anchor(world,nearby,camera,p,b,U,V,lintel);
      }
    }
    if (!portal||approach>5) {
      // Raise a distant tag above the entrance and frieze. Its leader
      // points toward the roof without masking the building name.
      const roof=b?b[3]+Math.min(27,b[4]+4):world.floor(u,v)+4.1;
      far=anchor(world,nearby,camera,p,b,u,v,roof);
    }
    if (portal) {
      portal.far=far;
      visible.push(portal);
    } else if (far) visible.push(far);
  }
  return visible.sort((a,b)=>a.d-b.d);
}

export class SceneLabels {
  constructor(world) {
    this.world=world;
    this.screen=new Vector3();
    this.root=document.createElement('div');
    this.root.className='atlas-scene-labels';
    this.root.setAttribute('aria-hidden','true');
    const parent=document.querySelector('#hud')||document.body;
    parent.prepend(this.root);
    this.nodes=Array.from({length:4},()=>{
      const label=document.createElement('div');
      label.append(document.createElement('span'),document.createElement('small'));
      this.root.append(label);
      return label;
    });
    this.ink=document.createElement('canvas').getContext('2d');
    this.previous=new Vector3(Infinity,Infinity,Infinity);
  }

  draw(camera,state,sites) {
    const position=camera.position;
    const key=state.target?.building?.id??state.target?.id;
    const width=window.innerWidth,height=window.innerHeight;
    // On a phone the minimap moves above the horizon. Read widget bounds
    // only when the screen or active destination changes.
    if (this.width!==width||this.height!==height||this.key!==key) {
      this.width=width;
      this.height=height;
      this.controls=['#map-thumb','#nav'].map(selector=>
        document.querySelector(selector)?.getBoundingClientRect()
      ).filter(box=>box?.width&&box.top<height*.57);
    }
    if (this.sites!==sites||key!==this.key||position.distanceToSquared(this.previous)>5) {
      this.sites=sites;
      this.key=key;
      this.nearby=visibleSites(this.world,sites,position);
      const target=key?this.nearby.findIndex(t=>t.place.id===key):-1;
      if (target>0) this.nearby.unshift(...this.nearby.splice(target,1));
      this.previous.copy(position);
    }
    this.root.hidden=false;
    const small=width<670||height<520;
    const max=small?2:4;
    const top=Math.min((state.target?152:102),height*.23);
    const drawn=[];
    next: for (const item of this.nearby) {
      const {place:p}=item;
      const approach=dist(state.x,state.z,p.x,p.z);
      const q=this.screen.set(item.x,item.y,item.z);
      if (item.far) {
        // Ease between the two visible anchors instead of jumping from
        // the middle of a large roof to its door at a distance cutoff.
        const t=clamp((approach-8)/41);
        q.lerp(item.far,t*t*(3-2*t));
      }
      q.project(camera);
      if (q.z>1||q.z<0||Math.abs(q.x)>.99) continue;
      const x=(1+q.x)*width/2;
      let y=(1-q.y)*height/2;
      if (y<top||y>height*.57) continue;
      const text=p.shortName||p.name;
      if (item.small!==small) {
        this.ink.font=`700 ${small?11:12}px "DM Sans Variable",sans-serif`;
        item.width=this.ink.measureText(text).width+72;
        item.small=small;
      }
      const half=Math.min(item.width,width*.66)/2;
      for (const box of this.controls) {
        if (x+half<box.left-8||x-half>box.right+8||y<box.top-33||y>box.bottom+18) continue;
        if (item.d>18||box.bottom-y>9||box.bottom+18>height*.55) continue next;
        y=box.bottom+18;
      }
      const edge=Math.min(x,width-x)-half;
      if (edge<4||drawn.some(b=>Math.abs(b.y-y)<49&&Math.abs(b.x-x)<b.half+half+12)) continue;
      const el=this.nodes[drawn.length];
      drawn.push({x,y,half});
      el.hidden=false;
      if (el.dataset.site!==p.id||el.firstChild.textContent!==text) {
        el.firstChild.textContent=text;
        el.dataset.site=p.id;
      }
      const meters=approach<1.5?'':Math.round(approach)+' m';
      el.lastChild.hidden=!meters;
      if (el.lastChild.textContent!==meters) el.lastChild.textContent=meters;
      const alpha=clamp(Math.min(edge/31,(y-top)/17,(height*.57-y)/20,(176-item.d)/34));
      el.classList.toggle('target',key===p.id);
      el.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
      el.style.opacity=alpha.toFixed(2);
      if (drawn.length===max) break;
    }
    for (let i=drawn.length;i<this.nodes.length;i++) this.nodes[i].hidden=true;
  }
}
