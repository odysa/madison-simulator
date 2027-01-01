import {readFileSync,readdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export function staticFiles(manifest,entry,files=new Set()){
  const chunk=manifest[entry];
  if(!chunk)throw Error('Missing manifest entry '+entry);
  if(files.has(chunk.file))return files;
  files.add(chunk.file);
  for(const key of chunk.imports||[])staticFiles(manifest,key,files);
  return files
}

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const read=file=>readFileSync('dist-pages/'+file);
  const manifest=JSON.parse(read('.vite/manifest.json'));
  const initial=staticFiles(manifest,'index.html');
  const gpu=staticFiles(manifest,'src/native-renderer.js',new Set(initial));
  const rows={};
  function measure(label,files){
    let raw=0,gzip=0;
    for(const file of files){
      const bytes=read(file);
      raw+=bytes.length;
      gzip+=gzipSync(bytes).length;
    }
    rows[label]={files:files.size,raw,gzip}
  }
  const lazy=new Set(),workers=new Set();
  for(const name of readdirSync('dist-pages/assets')){
    const file='assets/'+name;
    if(!name.endsWith('.js')||initial.has(file))continue;
    if(name.includes('-worker-'))workers.add(file);
    else lazy.add(file)
  }
  measure('Static JS',initial);
  measure('Static JS + WebGPU',gpu);
  measure('All deferred JS (includes WebGPU)',lazy);
  measure('Workers',workers);
  console.table(rows)
}
