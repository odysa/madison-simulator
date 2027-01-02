// Archive each build BEFORE merging. Re-archiving old chunks would retain them forever.
import {copyFileSync,constants,readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

export function mergeAssets(previous,current){
  for(const item of readdirSync(previous,{withFileTypes:true})){
    if(!item.isFile()||!/^[\w-][.\w-]*-[-\w]{8}\.(js|css|wasm)$/.test(item.name))
      throw Error('Unexpected Pages asset '+item.name);
    const from=join(previous,item.name),to=join(current,item.name);
    try{copyFileSync(from,to,constants.COPYFILE_EXCL)}
    catch(error){
      if(error.code!=='EEXIST'||!readFileSync(from).equals(readFileSync(to)))throw error
    }
  }
}

// Busy days see several releases in a single campus visit. Keep the previous
// eight sets of hashed chunks. Download in two waves, merge serially so two
// equal names cannot race the copy/compare in mergeAssets.
export async function includeHistory(gh,temp,current){
  const runs=JSON.parse(await gh('run','list','--workflow','deploy.yml','--branch','main',
    '--status','success','--limit','8','--json','databaseId'));
  const download=async({databaseId})=>{
    const name='pages-assets';
    const {artifacts}=JSON.parse(await gh('api',`repos/{owner}/{repo}/actions/runs/${databaseId}/artifacts?name=${name}`));
    if(!artifacts.some(a=>a.name===name&&!a.expired)){
      console.warn('No retained assets for deployment',databaseId);
      return
    }
    const dir=join(temp,String(databaseId));
    await gh('run','download',String(databaseId),'--name',name,'--dir',dir);
    return {dir,databaseId}
  };
  for(let i=0;i<runs.length;i+=4){
    const batch=await Promise.all(runs.slice(i,i+4).map(download));
    for(const entry of batch)if(entry){
      mergeAssets(entry.dir,current);
      console.log('Included assets from deployment',entry.databaseId)
    }
  }
}

if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const run=promisify(execFile);
  await includeHistory(async(...args)=>(await run('gh',args)).stdout,process.env.RUNNER_TEMP,'dist-pages/assets')
}
