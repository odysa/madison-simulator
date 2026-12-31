// Keep the WebPs intact. A length-prefixed index identifies each slice,
// independent of the ordering of models in the rig library.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const source=fileURLToPath(new URL('../art-source/',import.meta.url));
export function visitorPack(compact){
  const dir=join(source,compact?'compact':'','visitors');
  const buffers=[],entries=[];
  for(const name of readdirSync(dir).sort()){
    if(!/^[fm]\d\d(-surface)?\.webp$/.test(name))continue;
    const data=readFileSync(join(dir,name));
    if(data.toString('ascii',8,12)!=='WEBP'||data.readUInt32LE(4)+8!==data.length)
      throw Error('Invalid WebP '+name);
    entries.push([name.slice(0,-5),data.length]);buffers.push(data)
  }
  if(!entries.length)throw Error('Missing visitor textures');
  const index=Buffer.from(JSON.stringify(entries)),size=Buffer.alloc(4);
  size.writeUInt32LE(index.length);
  return Buffer.concat([size,index,...buffers])
}
const packs=['art/visitors.bin','art/compact/visitors.bin'];
export function visitorAssets(){
  return {
    name:'visitor-textures',
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const i=packs.indexOf(req.url.split('?')[0].slice(1));
        if(i<0)return next();
        const data=visitorPack(i===1);
        res.setHeader('Content-Type','application/octet-stream');
        res.setHeader('Content-Length',String(data.length));
        res.end(data)
      })
    },
    generateBundle(){
      for(const [i,fileName] of packs.entries())
        this.emitFile({type:'asset',fileName,source:visitorPack(i===1)})
    }
  }
}
