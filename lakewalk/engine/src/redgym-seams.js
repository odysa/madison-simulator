import {M} from './redgym-kit.js';

// A tall masonry pier meets several shorter edges at a sill, a fanlight,
// then the top of the wall. Rounding the projected edges independently
// leaves intermittent, single-pixel cracks on a single-sample canvas.
// Split the long edges at those exact joints after chart packing so both
// sides rasterize the same segments, including at the landings.
const envelope=new Set(['Lobby','Passage','Landing','Stair','High windows','Vault']);
const shell=new Set([M.wash,M.bond,M.plaster,M.planks,M.wood,M.carpet,M.window]);
const properties=[['xyz',3],['norm',3],['finish',4],['tex',2],['light',2]];
const eps=.00001;
const axis=(p,a,b)=>{
  const x=Math.abs(p[a]-p[b]),y=Math.abs(p[a+1]-p[b+1]),z=Math.abs(p[a+2]-p[b+2]);
  if(x>.021&&y+z<eps)return 0;
  if(y>.021&&x+z<eps)return 1;
  if(z>.021&&x+y<eps)return 2;
  return -1
};
const line=(p,a,d)=>Math.round(p[a+(d+1)%3]*20000)*4194304+Math.round(p[a+(d+2)%3]*20000);

function refine(page,lines){
  const {xyz,idx}=page;
  const inserted=[],index=[];
  for(let k=0;k<idx.length;k+=3){
    // Each 4 mm brass transition used to span the entire hall. At an
    // oblique angle, a very thin, partly clipped face can lose enough
    // depth precision to shine through a nearer wall. Break these long
    // quads into aligned lengths without changing either UV channel.
    const material=page.finish[4*idx[k]+3];
    if(material===M.brass&&idx[k+3]===idx[k]&&idx[k+4]===idx[k+2]){
      const a=idx[k],b=idx[k+1],c=idx[k+2],d=idx[k+5];
      const span=Math.abs(xyz[3*b]-xyz[3*a]);
      if(span>5&&axis(xyz,3*a,3*b)===0&&axis(xyz,3*d,3*c)===0){
        const count=Math.ceil(span/1.2);
        let u=a,v=d;
        for(let j=1;j<count;j++){
          const t=j/count,p=page.vertices+inserted.length;
          inserted.push([a,b,a,1-t,t,0],[d,c,d,1-t,t,0]);
          index.push(u,p,p+1,u,p+1,v);
          u=p;v=p+1
        }
        index.push(u,b,c,u,c,v);
        k+=3;
        continue
      }
    }
    if(!shell.has(material)){
      index.push(idx[k],idx[k+1],idx[k+2]);
      continue
    }
    let loop;
    for(let j=0;j<3;j++){
      const a=idx[k+j],b=idx[k+(j+1)%3];
      if(loop)loop.push(a);
      const d=axis(xyz,3*a,3*b);
      if(d<0)continue;
      const u=xyz[3*a+d],v=xyz[3*b+d];
      if(Math.abs(v-u)<.147)continue;
      const values=lines[d].get(line(xyz,3*a,d));
      if(!values||values.length<3)continue;
      for(let n=0;n<values.length;n++){
        const q=values[v>u?n:values.length-1-n];
        if(q<=Math.min(u,v)+eps||q>=Math.max(u,v)-eps)continue;
        if(!loop)loop=Array.from(idx.subarray(k,k+j+1));
        loop.push(page.vertices+inserted.length);
        const t=(q-u)/(v-u);
        inserted.push([a,b,a,1-t,t,0])
      }
    }
    if(!loop)index.push(idx[k],idx[k+1],idx[k+2]);
    else{
      // A centroid fan also works for triangles with two split edges.
      // Interpolate the *original* UV and light map positions throughout.
      const centre=page.vertices+inserted.length;
      inserted.push([idx[k],idx[k+1],idx[k+2],1/3,1/3,1/3]);
      for(let j=0;j<loop.length;j++)index.push(centre,loop[j],loop[(j+1)%loop.length])
    }
  }
  if(!inserted.length)return;
  const count=page.vertices+inserted.length;
  for(const [key,width]of properties){
    const old=page[key],Type=key==='light'?Float32Array:old.constructor;
    const data=page[key]=new Type(count*width);
    data.set(old);
    let i=old.length;
    for(const [a,b,c,u,v,w]of inserted){
      for(let j=0;j<width;j++){
        const f=old[width*a+j]*u+old[width*b+j]*v+old[width*c+j]*w;
        data[i++]=Type===Float32Array?f:Math.round(f)
      }
    }
  }
  page.idx=count<65536?new Uint16Array(index):new Uint32Array(index);
  page.vertices=count;
  page.indices=index.length
}

export function joinShell(pages){
  const walls=pages.filter(p=>envelope.has(p.label)),lines=[new Map(),new Map(),new Map()];
  for(const {xyz:p,idx,finish}of walls){
    for(let k=0;k<idx.length;k+=3){
      if(!shell.has(finish[4*idx[k]+3]))continue;
      for(let j=0;j<3;j++){
        const a=3*idx[k+j],b=3*idx[k+(j+1)%3],d=axis(p,a,b);
        if(d<0)continue;
        const key=line(p,a,d),store=lines[d];
        let values=store.get(key);
        if(!values)store.set(key,values=[]);
        values.push(p[a+d],p[b+d])
      }
    }
  }
  for(const store of lines)for(const values of store.values()){
    if(values.length<3)continue;
    values.sort((a,b)=>a-b);
    let size=1;
    for(let j=1;j<values.length;j++)if(values[j]-values[size-1]>eps)values[size++]=values[j];
    values.length=size
  }
  for(const page of walls)refine(page,lines)
}
