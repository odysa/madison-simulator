// The survey splits walls and finishes at room boundaries. A long edge
// sometimes meets two or three short ones. If rasterised independently,
// rounding can leave single bright pixels in those joins. Give the two
// sides exactly the same edge segments, keeping the original light chart.
export function sealGround(pages){
  const floors=pages.filter(p=>p.slabEnd);
  const corners=[];
  for(const {slabEnd,xyz} of floors){
    for(let i=0;i<slabEnd;i++)corners.push([xyz[3*i],xyz[3*i+2]])
  }
  for(const p of floors){
    const {slabEnd,xyz}=p;
    const extra=[],indices=[];
    const interpolate=(i,j,t)=>p.vertices+extra.push([i,j,t])-1;
    for(let k=0;k<slabEnd;k+=4){
      const ring=[];
      for(let j=0;j<4;j++){
        const a=k+j,b=k+(j+1)%4;
        ring.push(a);
        const x=xyz[a*3],z=xyz[a*3+2],dx=xyz[b*3]-x,dz=xyz[b*3+2]-z;
        const cuts=new Set();
        for(const [u,v] of corners){
          if((u-x)*dz!==(v-z)*dx)continue;
          const t=dx?(u-x)/dx:(v-z)/dz;
          if(t>0&&t<1)cuts.add(t)
        }
        for(const t of [...cuts].sort((x,y)=>x-y))ring.push(interpolate(a,b,t))
      }
      if(ring.length===4)indices.push(k,k+1,k+2,k,k+2,k+3);
      else{
        const c=interpolate(k,k+2,.5);
        for(let i=0;i<ring.length;i++)indices.push(c,ring[i],ring[(i+1)%ring.length])
      }
    }
    if(!extra.length)continue;
    for(const [key,size] of [['xyz',3],['norm',3],['tex',2],['light',2],['finish',4]]){
      const src=p[key],Type=key==='light'?Float32Array:src.constructor;
      const values=new Type(src.length+size*extra.length);
      values.set(src);
      let at=src.length;
      for(const [i,j,t] of extra)for(let k=0;k<size;k++){
        const a=src[i*size+k],b=src[j*size+k];
        values[at++]=a+(b-a)*t
      }
      p[key]=values
    }
    const rest=p.idx.subarray(slabEnd*1.5);
    p.vertices+=extra.length;
    p.idx=new p.idx.constructor(indices.length+rest.length);
    p.idx.set(indices);p.idx.set(rest,indices.length);
    p.indices=p.idx.length
  }
}
