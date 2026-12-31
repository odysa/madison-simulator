// Only run after both builds. Resolve the experimental selector before
// exposing a module URL to the browser's speculative preload scanner.
import {readFileSync,writeFileSync} from 'node:fs';
const path='dist/index.html';
const html=readFileSync(path,'utf8');
const moduleTag=/<script type="module" crossorigin src="(\.\/assets\/index-[\w-]+\.js)"><\/script>/;
const match=html.match(moduleTag);
if(!match)throw Error('Expected a single game entry');
writeFileSync(path,html.replace(moduleTag,`<script type="module">
  const url=new URL(location.href);
  if(url.searchParams.get('renderer')==='webgpu' && navigator.gpu){
    const study=new URL('./gpu.html',url);
    study.search=url.search;
    study.hash=url.hash;
    location.replace(study)
  }else{
    const game=document.createElement('script');
    game.type='module';
    game.crossOrigin='anonymous';
    game.src='${match[1]}';
    document.head.append(game)
  }
</script>`))
