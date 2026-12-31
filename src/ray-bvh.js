// Local world-space acceleration structure for the WebGL 2 renderer.
// Two RGBA32F texels describe a node. Branches are threaded in preorder:
// .lo.w skips the whole subtree on a miss. .hi.w encodes a leaf range.
// Triangle records occupy four texels after the nodes, in leaf order.
// The worker builds this without blocking simulation or drawing.
export const textureWidth=1024;
const bins=10;
function area(x,y,z){return x*y+x*z+y*z}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// These two scans dominate large worker rebuilds. Keep them outside
// the recursive split so the inner loops operate on local typed arrays.
function measureBounds(order,box,lo,hi,min,max){
  for(let i=lo;i<hi;i++){
    const k=order[i]*9;
    for(let d=0;d<3;d++){
      if(box[k+d]<min[d])min[d]=box[k+d];
      if(box[k+d+3]>max[d])max[d]=box[k+d+3];
      const c=box[k+d+6];
      if(c<min[d+3])min[d+3]=c;
      if(c>max[d+3])max[d+3]=c
    }
  }
}
function binBounds(order,box,lo,hi,dim,start,scale,hits,low,high){
  for(let i=lo;i<hi;i++){
    const k=order[i]*9;
    const b=Math.min(bins-1,((box[k+6+dim]-start)*scale)|0);
    hits[b]++;
    for(let c=0;c<3;c++){
      const o=3*b+c;
      if(box[k+c]<low[o])low[o]=box[k+c];
      if(box[k+c+3]>high[o])high[o]=box[k+c+3]
    }
  }
}

export function hierarchy(records,count,extraRows=0){
  const order=new Uint32Array(count);
  const box=new Float32Array(count*9);
  for(let i=0;i<count;i++){
    order[i]=i;
    for(let axis=0;axis<3;axis++){
      const k=i*16+axis,j=i*9+axis;
      const a=records[k],b=a+records[k+4],c=a+records[k+8];
      box[j]=Math.min(a,b,c);
      box[j+3]=Math.max(a,b,c);
      box[j+6]=(a+b+c)/3
    }
  }
  const nodes=new Float32Array(Math.max(1,2*count)*8);
  const low=new Float32Array(bins*3),high=new Float32Array(bins*3);
  const hits=new Int32Array(bins),cost=new Float32Array(bins);
  const min=new Float32Array(6),max=new Float32Array(6);
  let used=0,leaves=0,deepest=0;
  // Estimate the surface area cost of each candidate partition, including
  // the large ground faces threaded through groups of much smaller objects.
  function choose(lo,hi){
    let price=Infinity,which=-1,threshold=0;
    for(let dim=0;dim<3;dim++){
      const run=max[dim+3]-min[dim+3];
      if(run<1.e-6)continue;
      const scale=bins/run,start=min[dim+3];
      low.fill(Infinity);high.fill(-Infinity);hits.fill(0);
      binBounds(order,box,lo,hi,dim,start,scale,hits,low,high);
      for(let sign=1;sign>=-1;sign-=2){
        let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity,total=0;
        for(let b=sign===1?0:bins-1;b>=0&&b<bins;b+=sign){
          if(hits[b]){
            const i=b*3;
            x=Math.min(x,low[i]);y=Math.min(y,low[i+1]);z=Math.min(z,low[i+2]);
            X=Math.max(X,high[i]);Y=Math.max(Y,high[i+1]);Z=Math.max(Z,high[i+2]);
            total+=hits[b]
          }
          if(sign===1)cost[b]=total?total*area(X-x,Y-y,Z-z):Infinity;
          else if(b&&total&&total<hi-lo){
            const test=cost[b-1]+total*area(X-x,Y-y,Z-z);
            if(test<price){
              price=test;which=dim;threshold=start+b/scale
            }
          }
        }
      }
    }
    let mid=lo;
    if(which>=0)for(let i=lo;i<hi;i++){
      if(box[order[i]*9+6+which]<threshold){
        const s=order[i];order[i]=order[mid];order[mid++]=s
      }
    }
    return mid
  }
  function split(lo,hi,depth){
    const offset=used++*8;
    deepest=Math.max(deepest,depth);
    min.fill(Infinity);max.fill(-Infinity);
    measureBounds(order,box,lo,hi,min,max);
    for(let d=0;d<3;d++){
      nodes[offset+d]=min[d]-.00073;
      nodes[offset+4+d]=max[d]+.00073
    }
    if(hi-lo<=5){
      nodes[offset+7]=lo*8+(hi-lo);
      leaves++
    }else{
      let mid=depth<29?choose(lo,hi):lo;
      if(mid===lo||mid===hi)mid=(lo+hi)>>1;
      split(lo,mid,depth+1);split(mid,hi,depth+1)
    }
    nodes[offset+3]=used*2
  }
  if(count)split(0,count,0);
  const end=used*2;
  const rows=Math.max(1,Math.ceil((end+count*4)/textureWidth))+extraRows;
  const data=new Float32Array(rows*textureWidth*4);
  data.set(nodes.subarray(0,used*8));
  for(let i=0;i<count;i++){
    const from=order[i]*16,to=end*4+i*16;
    for(let j=0;j<16;j++)data[to+j]=records[from+j]
  }
  return {data,width:textureWidth,rows,end,count,leaves,deepest}
}

export function packColor(r,g,b){
  return Math.round(255*clamp(r,0,1))*65536+Math.round(255*clamp(g,0,1))*256+Math.round(255*clamp(b,0,1))
}
function coord(u,v){
  return Math.round(clamp(u,0,1)*4095)*4096+Math.round(clamp(v,0,1)*4095)
}
function outside(value,min,max){return Math.max(0,min-value,value-max)}
function keep(x,y,z,max2,a,b,c,p,kind){
  const ax=p[a],ay=p[a+1],az=p[a+2];
  const bx=p[b],by=p[b+1],bz=p[b+2];
  const cx=p[c],cy=p[c+1],cz=p[c+2];
  const dx=outside(x,Math.min(ax,bx,cx),Math.max(ax,bx,cx));
  const dz=outside(z,Math.min(az,bz,cz),Math.max(az,bz,cz));
  let d2=dx*dx+dz*dz;
  if(d2>max2)return 0;
  const dy=outside(y,Math.min(ay,by,cy),Math.max(ay,by,cy));
  d2+=dy*dy;
  if(d2>max2)return 0;
  if(kind==='ground'){
    // The same cut-out as ground.js. The stepped quay has its own
    // triangles and must not receive a second terrain surface.
    const X=(ax+bx+cx)/3,Z=(az+bz+cz)/3;
    if(ay+by+cy<=.003)return 0;
    if(X>=-24&&X<=144&&Z>=-20&&Z<(X<8?9.6+(X-55.7)*.19687875:X>64?10.22:40))return 0
  }
  const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const doubleArea=Math.sqrt(nx*nx+ny*ny+nz*nz);
  if(doubleArea<.000023)return 0;
  const projected=doubleArea/(d2+1.47);
  const score=projected*(kind==='leaves'?.31:kind==='ground'?.92:kind==='facade'?1.53:1);
  if(score<.000019)return 0;
  return clamp((64+4*Math.log2(score))|0,1,79)
}

// Approximate diffuse reflectance at a ray hit, in the palette encoding.
// In order of mask bits: turf, footway, asphalt, crosswalk, gravel, paving,
// wooded floor and centre marking. Actual road outlines come from the mask.
const swatches=[
  [.425,.463,.253],[.678,.656,.618],[.318,.307,.289],[.928,.902,.83],
  [.591,.53,.447],[.527,.391,.334],[.363,.319,.216],[.98,.69,.23]
];
export function coverColor(mask,x,z){
  const u=clamp(Math.floor(x),0,127),v=clamp(Math.floor(z),0,127);
  const j=(u+128*v)*4,a=mask[j]/255,b=mask[j+1]/255,c=mask[j+2]/255;
  let r=0,g=0,blue=0;
  for(let i=0;i<8;i++){
    const w=(i&1?a:1-a)*(i&2?b:1-b)*(i&4?c:1-c),color=swatches[i];
    r+=w*color[0];g+=w*color[1];blue+=w*color[2]
  }
  return packColor(r,g,blue)
}

// Mean tint of the architecture finishes in building-masonry.js. The
// small surface relief remains in the visible material.
const masonry={
  [-33]:[.704,.430,.333],[-34]:[.704,.430,.333],[-35]:[.786,.739,.668],
  [-36]:[.844,.812,.769],[-37]:[.682,.699,.704],[-38]:[.609,.681,.624],
  [-39]:[.916,.917,.919],[-40]:[.974,.974,.974],[-41]:[.704,.430,.333]
};
function pack(out,k,set,i){
  const {index,position:p,tint,tile,uv,kind}=set;
  const a=index[i],b=index[i+1],c=index[i+2];
  for(let d=0;d<3;d++){
    const origin=p[3*a+d];
    out[k+d]=origin;
    out[k+4+d]=p[3*b+d]-origin;
    out[k+8+d]=p[3*c+d]-origin
  }
  const id=tile?Math.round(tile[a]):0;
  let r=tint?tint[a*3]:.434,g=tint?tint[a*3+1]:.469,blue=tint?tint[a*3+2]:.361;
  let layer=0;
  if(kind==='ground'&&set.cover){
    // Sample once on the inside of each corner and once in the middle.
    // Triangle interpolation then works through negative grid coordinates
    // and along shared edges at the exact boundary of a 128 m district.
    const x=(p[3*a]+p[3*b]+p[3*c])/3,z=(p[3*a+2]+p[3*b+2]+p[3*c+2])/3;
    const X=128*Math.floor(x/128),Z=128*Math.floor(z/128);
    const pick=j=>coverColor(set.cover,.914*p[3*j]+.086*x-X,.914*p[3*j+2]+.086*z-Z);
    out[k+3]=pick(a);out[k+11]=pick(b);out[k+12]=pick(c);
    out[k+13]=coverColor(set.cover,x-X,z-Z);
    out[k+14]=1;
    return
  }
  const botanical=kind==='garden'&&id>=40||kind==='chairs'&&id>=48;
  // The Armory's leaf cards share a facade batch with the masonry.
  // Forward their UVs to the same alpha test used by other leaves.
  const ivy=kind==='facade'&&uv&&(id===33||id===34||id===41);
  const cutMetal=kind==='chairs'&&id>=30&&id<=32;
  if((kind==='leaves'&&id>=24&&id<76)||botanical||ivy||cutMetal){
    layer=cutMetal?-id:id;
    if(uv){
      out[k+11]=coord(uv[2*a],uv[2*a+1]);
      out[k+12]=coord(uv[2*b],uv[2*b+1]);
      out[k+13]=coord(uv[2*c],uv[2*c+1])
    }
  }else if(kind==='timber'&&id===11){
    r*=.423;g*=.353;blue*=.298
  }else if(kind==='facade'){
    if(id<=-33&&id>=-41){
      const shade=masonry[id];r*=shade[0];g*=shade[1];blue*=shade[2]
    }else if(id===-1||id===-7||id===-26){
      r=.227;g=.303;blue=.339
    }else if(id<=-13&&id>=-15){
      r=.264;g=.312;blue=.325
    }else if(id>=100&&uv){
      // Coordinates can span many repeated window bays. Preserve their
      // relative extent so a reflected wall retains its actual openings.
      const x=Math.floor(uv[2*a]),y=Math.floor(uv[2*a+1]);
      for(const i of [a,b,c]){
        out[k+(i===a?11:i===b?12:13)]=coord(.5+(uv[2*i]-x)/48,.5+(uv[2*i+1]-y)/48)
      }
    }else if(id>15){
      r*=.623;g*=.613;blue*=.591
    }
  }else if(kind==='quay'){
    r*=.843;g*=.821;blue*=.768
  }
  out[k+3]=packColor(r,g,blue);
  out[k+7]=layer;
  out[k+14]=kind==='ground'?1:kind==='facade'?2:kind==='timber'?3:kind==='quay'?4:0;
  out[k+15]=id
}

// Select by projected solid angle, with no dependence on visibility in
// the main camera. A wall behind the visitor can appear in a window.
export function buildField(sets,eye,limit=78000,distance=53,extraRows=0,construct=hierarchy){
  const t=performance.now(),[x,y,z]=eye,max2=distance*distance;
  let size=0;
  for(const set of sets)size+=set.index.length/3;
  const scores=new Uint8Array(size),bucket=new Uint32Array(80);
  let n=0;
  for(const {position:p,index:j,kind,tile} of sets){
    const far2=kind==='leaves'?Math.min(32*32,max2):max2;
    for(let i=0;i<j.length;i+=3){
      // Inscriptions and small fretted plates should not become solid
      // rectangles casting shadows onto the masonry immediately behind.
      const tag=kind==='facade'&&tile?Math.round(tile[j[i]]):0;
      const relief=tag===-12||(tag<=-16&&tag>=-29&&tag!==-26);
      const score=relief?0:keep(x,y,z,far2,3*j[i],3*j[i+1],3*j[i+2],p,kind);
      scores[n++]=score;bucket[score]++
    }
  }
  let cut=1,remaining=limit;
  for(let k=79;k>0;k--){
    if(bucket[k]>=remaining){cut=k;break}
    remaining-=bucket[k]
  }
  const capacity=Math.min(limit,size-bucket[0]);
  const records=new Float32Array(capacity*16),histogram={};
  let index=0,chosen=0,part=0;
  for(const set of sets){
    const start=chosen;
    for(let i=0;i<set.index.length;i+=3){
      const s=scores[index++];
      if(s<cut)continue;
      if(s===cut&&bucket[cut]>remaining){
        // Interleave equivalent candidates, avoiding a bias toward the
        // first object submitted by the district streamer.
        part+=remaining;
        if(part<bucket[cut])continue;
        part-=bucket[cut]
      }
      pack(records,16*chosen++,set,i)
    }
    if(chosen!==start)histogram[set.kind]=(histogram[set.kind]||0)+chosen-start
  }
  const prepared=performance.now();
  const result=construct(records,chosen,extraRows);
  return {...result,histogram,source:size,selectMs:Math.round(prepared-t),buildMs:Math.round(performance.now()-prepared)}
}
