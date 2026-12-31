// Verify what visitors see and where keyboard and touch activations take them.
// Intercept GitHub locally. Opening the repository must not share an invite.
import {chromium} from 'playwright';
import {strict as assert} from 'node:assert';
import {mkdirSync} from 'node:fs';
const url=process.env.URL||process.env.GAME_URL||'http://127.0.0.1:5174/';
const repo='https://github.com/odysa/madison-simulator';
const sizes=[
  [1920,1080],[1440,900],[1366,768],[1280,720],[1024,600],[990,585],
  [933,430],[920,325],[844,390],[812,375],[780,615],[750,580],[740,360],
  [667,375],[640,320],[568,320],[493,304],[480,320],[390,325],[320,320],[320,280],[340,400],[414,375],[449,366],[451,412],[540,312],
  [810,1080],[768,1024],[665,748],[660,610],[630,770],[544,610],
  [481,589],[430,932],[390,844],[386,810],[375,667],[360,740],[320,568]
];
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--disable-webgl','--disable-gpu']});
const out=process.env.CAPTURE;
if(out)mkdirSync(out,{recursive:true});
try{
  const problems=[];
  for(const mobile of [false,true]){
    const context=await browser.newContext({hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
    const errors=[],requests=[];
    await context.addInitScript(()=>{window.requestIdleCallback=()=>1});
    context.on('weberror',e=>errors.push(e.error()));
    await context.route('https://github.com/**',route=>{
      const r=route.request();
      requests.push({url:r.url(),referrer:r.headers().referer});
      return route.fulfill({contentType:'text/plain',body:'Repository'})
    });
    const page=await context.newPage();
    await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
    await page.goto(url);
    await page.waitForSelector('#where svg');
    await page.evaluate(async()=>{await document.fonts.ready;await document.querySelector('.cover').decode()});
    const release=await page.locator('#play .build-version').textContent();
    assert.match(release,/^v[0-9]+$/);
    assert.equal(await page.locator('#hud .build-version').textContent(),release);
    const contribute=page.locator('#contribute');
    assert.match(await page.title(),/^Madverse/);
    assert.equal(await page.locator('h1').textContent(),'Madverse');
    assert.match(await page.locator('[property="og:title"]').getAttribute('content'),/^Madverse/);
    assert.equal(await contribute.getAttribute('href'),repo);
    const card=await page.locator('[property="og:image"]').getAttribute('content');
    const base='https://odysa.github.io/madison-simulator/';
    assert.equal(card,base+'art/terrace-gameplay.jpg');
    assert.equal(await page.locator('[name="twitter:image"]').getAttribute('content'),card);
    assert.deepEqual(await page.evaluate(async path=>{
      const preview=new Image();
      preview.src=new URL(path,location.href);
      await preview.decode();
      return [preview.naturalWidth,preview.naturalHeight]
    },card.slice(base.length)),[1200,630]);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const issues=await page.evaluate(()=>{
        const bad=[],seen=[];
        const version=document.querySelector('#play .build-version');
        const tag=version.getBoundingClientRect(),arrow=document.querySelector('#play svg').getBoundingClientRect();
        const style=getComputedStyle(version);
        if(tag.width===0||tag.left<arrow.right+4||style.pointerEvents!=='none'||!(style.opacity>0&&style.opacity<1))
          bad.push('build label overlaps play or blocks input');
        const q='.brand, #tools a, #tools button, .homecoming h1, .homecoming p, #where, #title .modes, #play, footer button, .weather';
        for(const el of document.querySelectorAll(q)){
          const a=el.getBoundingClientRect();
          if(!a.width||!a.height)continue;
          const id=el.id||el.dataset.do||el.className||el.tagName;
          if(a.left<-.5||a.top<-.5||a.right>innerWidth+.5||a.bottom>innerHeight+.5)bad.push(id+' clipped');
          for(const [b,n] of seen){
            if(a.left+.5<b.right&&a.right>b.left+.5&&a.top+.5<b.bottom&&a.bottom>b.top+.5)bad.push(id+' overlaps '+n)
          }
          if(el.matches('button,a')&&!el.contains(document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)))bad.push(id+' blocked');
          seen.push([a,id])
        }
        if(document.querySelector('#contribute').offsetHeight<39)bad.push('GitHub');
        return bad
      });
      if(issues.length)problems.push({mobile,width,height,issues});
      if(out&&((mobile===(height>width))||issues.length))
        await page.screenshot({path:out+'/cover-'+width+'-'+height+(mobile?'-m':'')+'.jpg',quality:96})
    }
    assert.deepEqual(requests,[]);
    const open=async(link,destination)=>{
      const [child]=await Promise.all([
        context.waitForEvent('page'),
        mobile?link.tap():link.press('Enter')
      ]);
      await child.waitForLoadState();
      assert.equal(child.url(),destination);
      assert.equal(await child.evaluate(()=>opener===null),true);
      assert.deepEqual(requests.at(-1),{url:destination,referrer:undefined});
      await child.close();
      assert.equal(await page.locator('#loading').isHidden(),true);
      assert.equal(await page.locator('#title').isVisible(),true)
    };
    await open(contribute,repo);
    await page.locator('#title [data-do="about"]').click();
    const panel=page.locator('#panel .about');
    assert.match(await panel.textContent(),/Madison and metaverse/);
    assert.equal(await panel.getByText('Watch 30 seconds of gameplay').getAttribute('href'),base+'watch/');
    const details=panel.getByText('Share a campus detail');
    await details.scrollIntoViewIfNeeded();
    if(out&&mobile)await page.screenshot({path:out+'/about.jpg',quality:95});
    await open(details,repo+'/issues/new?template=campus-detail.yaml');
    assert.equal(await panel.getByText('contribute on GitHub').getAttribute('href'),repo);
    await page.keyboard.press('Escape');
    await page.evaluate(()=>document.body.classList.add('playing'));
    assert.equal(await contribute.isHidden(),true);
    assert.deepEqual(errors,[]);
    await context.close()
  }
  assert.deepEqual(problems,[]);
  console.log(sizes.length*2,'Madverse layouts, repository and campus report links verified')
}finally{await browser.close()}
