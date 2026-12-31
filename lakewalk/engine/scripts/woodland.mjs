/** Convert CC0 vegetation and rock meshes into compact levels of detail. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {chromium} from 'playwright';
import {MeshoptSimplifier as simplify} from 'three/addons/libs/meshopt_simplifier.module.js';
const keys=['rock_moss_set_01','rock_moss_set_02','rock_09','fern_02','grass_medium_02','weed_plant_02','tree_stump_01'];
const path=process.env.MENDOTA_DATA||'../scratch/sources';
await simplify.ready;
const objects=[];
for(const [layer,key] of keys.entries()){
  const base=path+'/models/'+key+'/';
  const data=JSON.parse(readFileSync(base+key+'.gltf','utf8'));
  const buffer=readFileSync(base+key+'.bin');
  function attribute(index){
    const a=data.accessors[index],view=data.bufferViews[a.bufferView];
    if(view.byteStride)throw Error('Expected an unpacked mesh');
    const C=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
    const offset=(view.byteOffset||0)+(a.byteOffset||0);
    const count=a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4})[a.type];
    return new C(buffer.buffer.slice(offset+buffer.byteOffset,offset+buffer.byteOffset+C.BYTES_PER_ELEMENT*count));
  }
  const group=[];
  for(const m of data.meshes){
    const {attributes:a,indices}=m.primitives[0];
    const points=attribute(a.POSITION),normals=attribute(a.NORMAL),uv=attribute(a.TEXCOORD_0),faces=attribute(indices);
    const {min,max}=data.accessors[a.POSITION];
    const width=Math.max(max[0]-min[0],max[1]-min[1],max[2]-min[2]);
    const center=[(max[0]+min[0])*.5,min[1],(max[2]+min[2])*.5];
    const low=layer===4?58:layer===5?98:layer===3?124:layer===6?214:47;
    const hi=layer===4?199:layer===5?288:layer===3?404:layer===6?1272:314;
    const mesh={height:(max[1]-min[1])/width,lods:[]};
    for(const count of [hi,low]){
      const [result]=simplify.simplifyWithAttributes(faces,points,3,uv,2,[.073,.073],null,
        Math.min(count*3,faces.length),.145,['Prune','Permissive']);
      const packed=[],map=new Map(),idx=[];
      for(const i of result){
        if(!map.has(i)){
          map.set(i,map.size);
          for(let j=0;j<3;j++)packed.push(Math.round((points[i*3+j]-center[j])/width*16383));
          for(let j=0;j<3;j++)packed.push(Math.round(normals[i*3+j]*127));
          packed.push(Math.round(uv[i*2]*16383),Math.round(uv[i*2+1]*16383));
        }
        idx.push(map.get(i));
      }
      mesh.lods.push([packed,idx])
    }
    group.push(mesh);
  }
  objects.push(group);
  console.log(key,group.map(m=>m.lods.map(([,idx])=>idx.length/3).join('/')).join(' '));
}
const binary=gzipSync(Buffer.from(JSON.stringify(objects)),{level:9});
writeFileSync('public/art/woodland.gz',binary);
console.log('Model bytes',binary.length);

// The material array is interleaved. Even layers are base colour and
// transparency, odd layers contain normal XY, roughness and ambient cover.
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 await page.evaluate(()=>{
   window.out=document.createElement('canvas');out.width=out.height=2048;
   window.ctx=out.getContext('2d');
 });
 for(let i=0;i<8;i++){
   const key=keys[i===7?4:i],base=path+'/models/'+key+'/textures/'+key+'_';
   function file(label){
     const f=base+label+'_1k.jpg';
     return existsSync(f)?'data:image/jpeg;base64,'+readFileSync(f).toString('base64'):null
   }
   const arm=file('arm');
   const input=[file(i===7?'dry_diff':'diff'),file('nor_gl'),arm||file('rough'),file('alpha')];
   await page.evaluate(async ({i,input,arm})=>{
     const c=document.createElement('canvas');
     c.width=c.height=512;
     const g=c.getContext('2d',{willReadFrequently:true});
     g.imageSmoothingQuality='high';
     const read=async src=>{
       if(!src)return;
       const im=new Image();im.src=src;await im.decode();
       g.drawImage(im,0,0,512,512);
       return g.getImageData(0,0,512,512)
     };
     const [albedo,normal,material,opacity]=await Promise.all(input.map(read));
     const a=albedo.data,n=normal.data,m=material.data,p=opacity?.data;
     for(let j=0;j<a.length;j+=4){
       if(p)a[j+3]=p[j];
       n[j+2]=arm?m[j+1]:m[j];n[j+3]=arm?Math.min(255,Math.round(m[j]/12)*12):255;
     }
     const u=i%2*1024,v=(i>>1)*512;
     ctx.putImageData(albedo,u,v);
     ctx.putImageData(normal,u+512,v)
   },{i,input,arm:!!arm})
 }
 const image=await page.evaluate(()=>out.toDataURL('image/webp',.922));
 const bytes=Buffer.from(image.split(',')[1],'base64');
 writeFileSync('public/art/woodland.webp',bytes);
 console.log('Material bytes',bytes.length)
}finally{await browser.close()}
