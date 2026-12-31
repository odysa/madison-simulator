// Build the colour / tangent-normal / roughness atlases for the rigged
// visitors. Requires FFmpeg with libwebp and the visitor_source.py cache.
import {readFileSync,readdirSync,mkdirSync,statSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {decodeVisitors} from '../src/visitor-library.js';
import {wardrobeMaps} from './visitor-surfaces.mjs';
const actors=resolve(process.env.MENDOTA_ACTORS||'../scratch/sources/actors');
const packed=gunzipSync(readFileSync('public/world/visitors.gz'));
const models=decodeVisitors(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength));
function tga(file){
  const data=readFileSync(file);
  const w=data.readUInt16LE(12),h=data.readUInt16LE(14),stride=data[16]>>3;
  if(data[0]!==0||data[2]!==2||![3,4].includes(stride)||(data[17]&48)!==0)
    throw Error('Expected the original uncompressed, bottom-up TGA in '+file);
  if(data.length<18+w*h*stride)throw Error('Truncated TGA in '+file);
  return {data,w,h,stride}
}
function encode(out,width,target,quality){
  execFileSync('ffmpeg',['-nostdin','-loglevel','error','-f','rawvideo','-pixel_format','rgba',
    '-video_size',width+'x'+width*1.5,'-i','pipe:0','-frames:v','1','-map_metadata','-1',
    '-filter_threads','1','-vf','format=yuva420p','-c:v','libwebp','-compression_level','5','-quality',String(quality),
    '-threads','1','-y',target],{input:out});
  return statSync(target).size
}
function pack(out,width,part,base,gloss){
  const {data,w,h,stride}=base;
  const size=part===0?width:width/2;
  const X=part===2?width/2:0,Y=part>0?width:0;
  const dx=w/size,dy=h/size;
  if(!Number.isInteger(dx)||!Number.isInteger(dy))throw Error('Non-integral footprint');
  const count=dx*dy;
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    let r=0,g=0,b=0,a=0;
    for(let j=0;j<dy;j++){
      const y=h-1-(row*dy+j);
      let index=18+(y*w+col*dx)*stride;
      for(let k=0;k<dx;k++,index+=stride){
        if(gloss){
          r+=data[index+2];g+=data[index+1];
          b+=gloss[index]*.114+gloss[index+1]*.587+gloss[index+2]*.299
        }else {
          const alpha=stride===3?255:data[index+3];
          const R=data[index+2],G=data[index+1],B=data[index];
          a+=alpha;r+=R*R*alpha;g+=G*G*alpha;b+=B*B*alpha
        }
      }
    }
    const dst=((row+Y)*width+col+X)*4;
    if(gloss){
      out[dst]=Math.round(r/count);out[dst+1]=Math.round(g/count);
      // The original greyscale specular strength varies across skin,
      // denim and leather. More specular areas have a tighter lobe.
      out[dst+2]=Math.round((part===0?212:182)-b/count*(part===0?.491:.365));
      out[dst+3]=255
    }else if(a){
      out[dst]=Math.round(Math.sqrt(r/a));out[dst+1]=Math.round(Math.sqrt(g/a));
      out[dst+2]=Math.round(Math.sqrt(b/a));out[dst+3]=Math.round(a/count)
    }
  }
}
for(const model of models.values()){
  const {id,opacity}=model;
  if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue;
  const dir=actors+'/Assets/Avatars/Adults/'+(id[0]==='f'?'Female':'Male')+'_Adult_'+id.slice(1)+'/Textures';
  const files=readdirSync(dir);
  const layer=type=>tga(dir+'/'+files.find(name=>name.endsWith('_'+type+'.tga')));
  const map=Buffer.alloc(1024*1536*4),detail=Buffer.alloc(512*768*4);
  const compactMap=Buffer.alloc(512*768*4),compactDetail=Buffer.alloc(256*384*4);
  for(const [index,name] of ['body','head','opacity'].entries()){
    if(index===2&&!opacity)break;
    const color=layer(name+'_color');
    pack(map,1024,index,color);pack(compactMap,512,index,color);
    if(index<2){
      const normals=layer(name+'_normal'),gloss=layer(name+'_specular');
      pack(detail,512,index,normals,gloss.data);
      pack(compactDetail,256,index,normals,gloss.data)
    }
  }
  // The opacity region has no normal map. Assign neutral tangents.
  for(const [w,pixels] of [[512,detail],[256,compactDetail]]){
    for(let i=w*w*4;i<pixels.length;i+=4)if(!pixels[i+3]){
      pixels[i]=pixels[i+1]=128;pixels[i+2]=198;pixels[i+3]=255
    }
  }
  wardrobeMaps(model,map,detail,compactMap,compactDetail);
  const result=[];
  for(const compact of [false,true]){
    const path='art-source/'+(compact?'compact/':'')+'visitors';
    if(!existsSync(path))mkdirSync(path,{recursive:true});
    result.push(encode(compact?compactMap:map,compact?512:1024,path+'/'+id+'.webp',compact?87:88));
    result.push(encode(compact?compactDetail:detail,compact?256:512,path+'/'+id+'-surface.webp',compact?87:89))
  }
  console.log(id,result.join(' '))
}
