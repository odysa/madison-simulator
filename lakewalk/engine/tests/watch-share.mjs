// Exercise sharing without a browser, clipboard access or a network.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL('../docs/watch/'+name,import.meta.url),'utf8');
for(const cut of ['','vertical.html']){
  const html=read(cut||'index.html');
  const title=html.match(/<title>([^<]+)<\/title>/)[1];
  const href=html.match(/<link rel="canonical" href="([^"]+)"/)[1];
  assert.equal(href,'https://odysa.github.io/madison-simulator/watch/'+cut);
  assert.match(html,/<div class="sharing" hidden>\s*<button id="share"[^>]*>[\s\S]*?Share link\s*<\/button>/);
  assert.match(html,/id="share-status" role="status"/);
  assert.match(html,/<input id="film-link"[^>]+readonly hidden>/);

  const calls=[],status={},visit={setAttribute(){}};
  const field={hidden:true,focus(){calls.push('focus')},select(){calls.push('select')}};
  let click;
  const button={parentElement:{hidden:true},addEventListener(name,fn){if(name==='click')click=fn}};
  const video={currentTime:17,hasAttribute:()=>!!cut,setAttribute(){},addEventListener(){}};
  const nodes={share:button,visit,location:{},description:{textContent:title},
    'share-status':status,'film-link':field};
  const document={title,getElementById:id=>nodes[id],
    querySelector:s=>s==='video'?video:s==='link[rel="canonical"]'?{href}:null};
  const sheet=Promise.withResolvers();
  const clipboard={async writeText(url){calls.push(['copy',url])}};
  const navigator={clipboard,share(data){calls.push({...data});return sheet.promise}};
  const location=new URL('https://example.org/mirror/watch/'+cut+'?room=private#invite');
  runInNewContext(read('watch.js'),{document,navigator,location,URLSearchParams});
  const scene=visit.href;
  assert(!button.parentElement.hidden&&field.hidden);
  assert.deepEqual(calls,[]);

  const first=click();
  // Begin synchronously in the activation handler. Ignore repeat taps.
  assert.deepEqual(calls,[{title,url:href}]);
  const second=click();
  sheet.resolve();
  await Promise.all([first,second]);
  assert.deepEqual(calls.splice(0),[{title,url:href}]);
  assert.match(status.textContent,/shared/i);

  navigator.share=async()=>{throw {name:'AbortError'}};
  await click();
  assert.match(status.textContent,/canceled/i);
  assert(field.hidden);
  assert.deepEqual(calls,[]);
  navigator.share=async()=>{throw {name:'NotAllowedError'}};
  await click();
  assert.deepEqual(calls.splice(0),[['copy',href]]);
  navigator.canShare=()=>false;
  navigator.share=()=>calls.push('unsupported');
  await click();
  assert.deepEqual(calls.splice(0),[['copy',href]]);
  delete navigator.canShare;
  delete navigator.share;
  await click();
  assert.deepEqual(calls.splice(0),[['copy',href]]);
  assert.match(status.textContent,/copied/i);

  for(const unavailable of [undefined,{async writeText(){throw {name:'NotAllowedError'}}}]){
    navigator.clipboard=unavailable;
    await click();
    assert(!field.hidden);
    assert.equal(field.value,href);
    assert.deepEqual(calls.splice(0),['focus','select']);
    assert.match(status.textContent,/copy/i)
  }
  navigator.clipboard=clipboard;
  await click();
  assert(field.hidden);
  assert.equal(visit.href,scene)
}
console.log('Checked both film links, native share, cancellation, copying and manual selection');
