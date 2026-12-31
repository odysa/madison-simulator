// Small-scale shelter only. A soft bake darkens the undersides of the
// lapels, visor, nose and jaw. It cannot contain sunlight or cast a
// silhouette across a moving joint. Large shadows remain in the game.
const {abs,min,max,sqrt,sin,cos,PI}=Math;

function acceleration(geometry){
  const {position:p,region,mimic}=geometry.attributes,ix=geometry.index.array;
  const faces=[];
  for(let k=0;k<ix.length;k+=3){
    const a=ix[k],b=ix[k+1],c=ix[k+2];
    // Flyaway cards are mostly air. Treating a card as a solid surface
    // would transfer a rectangular cutout to the face.
    if(region.getX(a)>1.5||mimic.getZ(a)===1&&mimic.getW(a)===1)continue;
    const x=p.getX(a),y=p.getY(a),z=p.getZ(a);
    const u=p.getX(b),v=p.getY(b),w=p.getZ(b);
    const i=p.getX(c),j=p.getY(c),l=p.getZ(c);
    faces.push({
      x,y,z,bx:u-x,by:v-y,bz:w-z,cx:i-x,cy:j-y,cz:l-z,
      lo:[min(x,u,i),min(y,v,j),min(z,w,l)],
      hi:[max(x,u,i),max(y,v,j),max(z,w,l)],
      center:[(x+u+i)/3,(y+v+j)/3,(z+w+l)/3]
    })
  }
  const nodes=[],order=[];
  function split(list){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(const f of list)for(let k=0;k<3;k++){
      lo[k]=min(lo[k],f.lo[k]);hi[k]=max(hi[k],f.hi[k])
    }
    const node={x:lo[0],y:lo[1],z:lo[2],u:hi[0],v:hi[1],w:hi[2],from:0,to:0,next:0};
    nodes.push(node);
    if(list.length>6){
      const size=hi.map((v,i)=>v-lo[i]);
      const axis=size.indexOf(max(...size));
      list.sort((a,b)=>a.center[axis]-b.center[axis]);
      const half=list.length>>1;
      split(list.slice(0,half));split(list.slice(half))
    }else{
      node.from=order.length;order.push(...list);node.to=order.length
    }
    node.next=nodes.length
  }
  split(faces);
  // Escape indices skip a complete subtree without allocating a stack.
  return (x,y,z,dx,dy,dz,distance)=>{
    const gx=1/(dx||1e-17),gy=1/(dy||1e-17),gz=1/(dz||1e-17);
    for(let k=0;k<nodes.length;){
      const n=nodes[k++];
      const x0=(n.x-x)*gx,x1=(n.u-x)*gx;
      const y0=(n.y-y)*gy,y1=(n.v-y)*gy;
      const z0=(n.z-z)*gz,z1=(n.w-z)*gz;
      if(min(max(x0,x1),max(y0,y1),max(z0,z1),distance)<max(min(x0,x1),min(y0,y1),min(z0,z1),0)){
        k=n.next;continue
      }
      for(let t=n.from;t<n.to;t++){
        const f=order[t];
        const px=dy*f.cz-dz*f.cy,py=dz*f.cx-dx*f.cz,pz=dx*f.cy-dy*f.cx;
        const det=f.bx*px+f.by*py+f.bz*pz;
        if(abs(det)<1e-12)continue;
        const ax=x-f.x,ay=y-f.y,az=z-f.z;
        const u=(px*ax+py*ay+pz*az)/det;
        if(u<0||u>1)continue;
        const qx=ay*f.bz-az*f.by,qy=az*f.bx-ax*f.bz,qz=ax*f.by-ay*f.bx;
        const v=(dx*qx+dy*qy+dz*qz)/det;
        if(v<0||u+v>1)continue;
        const d=(f.cx*qx+f.cy*qy+f.cz*qz)/det;
        if(d>.00013&&d<distance)distance=d
      }
    }
    return distance
  }
}

export function shelter(geometry){
  const trace=acceleration(geometry);
  const {position:p,normal:n,region,mimic}=geometry.attributes;
  const samples=48;
  const rays=Array.from({length:samples},(_,j)=>{
    const q=(j+.5)/samples,r=sqrt(q),theta=PI*(3-sqrt(5))*j;
    return [r*cos(theta),r*sin(theta),sqrt(1-q)]
  });
  const result=new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    if(region.getX(i)>1.5)continue;
    if(mimic.getW(i)>.5&&(region.getX(i)===0||mimic.getZ(i)===1))continue;
    const a=n.getX(i),b=n.getY(i),c=n.getZ(i);
    const len=sqrt(a*a+b*b+c*c);
    const nx=a/len,ny=b/len,nz=c/len;
    const scale=1/(1+abs(nz));
    const sign=nz<0?-1:1;
    const ux=1-nx*nx*scale,uy=-nx*ny*scale,uz=-sign*nx;
    const vx=sign*uy,vy=sign*(1-ny*ny*scale),vz=-ny;
    const face=region.getX(i)===1;
    const bias=face?.00074:.00113,distance=face?.076:.129;
    const x=p.getX(i)+bias*nx,y=p.getY(i)+bias*ny,z=p.getZ(i)+bias*nz;
    let sum=0;
    for(const [u,v,w] of rays){
      const dx=u*ux+v*vx+w*nx,dy=u*uy+v*vy+w*ny,dz=u*uz+v*vz+w*nz;
      const d=trace(x,y,z,dx,dy,dz,distance)/distance;
      sum+=1-d*(.37+.63*d)
    }
    result[i]=sum/samples
  }
  return result
}

// Rasterize the bind-space positions over the existing charts, including
// the two sides of a seam. A shoulder stripe or pocket can then be drawn
// in real cloth coordinates without running any such work in the browser.
export function chart(model,shade,part,size){
  const {geometry:g}=model;
  const {position:p,normal:n,uv,region,mimic}=g.attributes;
  const faces=g.index.array,count=size*size;
  const floats=()=>new Float32Array(count);
  const panel={size,x:floats(),y:floats(),z:floats(),u:floats(),v:floats(),w:floats(),
    coat:floats(),skin:floats(),ao:floats(),cut:new Uint8Array(count),active:new Uint8Array(count)};
  const coords=Array.from({length:p.count},(_,k)=>({
    x:uv.getX(k)*size-.5,y:(1.-uv.getY(k))*size-.5,
    px:p.getX(k)*1000,py:p.getY(k)*1000,pz:p.getZ(k)*1000,
    u:n.getX(k),v:n.getY(k),w:n.getZ(k),coat:mimic.getX(k),
    skin:mimic.getW(k)*255/96,ao:shade[k]
  }));
  for(let k=0;k<faces.length;k+=3){
    const start=faces[k];
    if(region.getX(start)!==part)continue;
    const cut=part?0:mimic.array[4*start+1];
    const eye=part===1&&mimic.getZ(start)===1&&mimic.getW(start)===1;
    if(part===0&&mimic.getW(start)>.5)continue;
    const a=coords[start],b=coords[faces[k+1]],c=coords[faces[k+2]];
    const x0=max(0,Math.ceil(min(a.x,b.x,c.x))),x1=min(size-1,Math.floor(max(a.x,b.x,c.x)));
    const y0=max(0,Math.ceil(min(a.y,b.y,c.y))),y1=min(size-1,Math.floor(max(a.y,b.y,c.y)));
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
    const area=dx*ey-dy*ex;
    if(abs(area)<1e-8)continue;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const u=((x-a.x)*ey-(y-a.y)*ex)/area;
      const v=((y-a.y)*dx-(x-a.x)*dy)/area;
      const t=1-u-v;
      if(t<-.00001||u<-.00001||v<-.00001)continue;
      const i=y*size+x;
      panel.x[i]=a.px*t+b.px*u+c.px*v;
      panel.y[i]=a.py*t+b.py*u+c.py*v;
      panel.z[i]=a.pz*t+b.pz*u+c.pz*v;
      panel.u[i]=a.u*t+b.u*u+c.u*v;
      panel.v[i]=a.v*t+b.v*u+c.v*v;
      panel.w[i]=a.w*t+b.w*u+c.w*v;
      panel.coat[i]=a.coat*t+b.coat*u+c.coat*v;
      panel.skin[i]=a.skin*t+b.skin*u+c.skin*v;
      panel.ao[i]=a.ao*t+b.ao*u+c.ao*v;
      panel.active[i]=eye?2:1;
      panel.cut[i]=cut
    }
  }
  return panel
}

// Extend the fabric under the bilinear filter at every UV seam. Leave
// original opaque/transparent coverage untouched at all times.
export function border({size,active},radius){
  const pad=new Int32Array(active.length).fill(-1);
  const d=new Uint8Array(active.length).fill(radius+1);
  for(let i=0;i<active.length;i++)if(active[i]){pad[i]=i;d[i]=0}
  function from(k,i){
    if(d[k]+1<d[i]){d[i]=d[k]+1;pad[i]=pad[k]}
  }
  for(let i=0;i<active.length;i++)if(!active[i]){
    if(i%size)from(i-1,i);
    if(i>=size)from(i-size,i)
  }
  for(let i=active.length-1;i>=0;i--)if(!active[i]){
    if(i%size<size-1)from(i+1,i);
    if(i+size<active.length)from(i+size,i)
  }
  return pad
}
