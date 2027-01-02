import {isCharacter} from './characters.js';
import {PLACES} from './places.js';

export const REPO_ISSUES_URL='https://github.com/odysa/madverse/issues/new';
export const PUBLIC_BASE_URL='https://odysa.github.io/madverse/';
export const MAX_ISSUE_URL_LENGTH=6000;
export const BUG_SHOT_MAX_UPLOAD_BYTES=Math.floor(1.5*1024*1024);
export const BUG_SHOT_UPLOAD_TIMEOUT_MS=7000;
export const BUG_SHOT_COMPRESSION_STEPS=Object.freeze([
  Object.freeze({maxDim:1920,quality:0.85}),
  Object.freeze({maxDim:1920,quality:0.72}),
  Object.freeze({maxDim:1440,quality:0.70}),
  Object.freeze({maxDim:1280,quality:0.60}),
  Object.freeze({maxDim:1024,quality:0.55})
]);

const BUG_SHOT_PATH_RE=/^\/bug-shots\/[a-f0-9]{32}\.jpg$/;
const SENSITIVE_PARAMS=/^(?:room|invite|token|key|secret|auth|code|session|password|refreshcampus)$/i;
const PUBLIC_MODES=new Set(['walk','bike','recumbent','kayak','sail','moto']);
const QUALITY_NAMES={auto:'Auto','0':'Performance','1':'Balanced','2':'High'};
const QUALITY_PARAMS={'0':'performance','1':'balanced','2':'high'};

const round=(n,digits=1)=>Number.isFinite(n)?Number(n.toFixed(digits)):null;
const normalizeYaw=deg=>Number.isFinite(deg)?round(((deg%360)+360)%360,1):null;

export function buildInfo(){
  return {
    sha:typeof __BUILD_SHA__!=='undefined'&&__BUILD_SHA__?String(__BUILD_SHA__):'dev',
    date:typeof __BUILD_DATE__!=='undefined'&&__BUILD_DATE__?String(__BUILD_DATE__):''
  }
}

export function sanitizeUrl(href){
  if(!href)return '';
  try{
    const url=new URL(href);
    if(url.protocol==='file:')return 'file:// (offline build)';
    if(!/^https?:$/.test(url.protocol))return url.protocol+'//';
    const clean=new URL(url.origin+url.pathname);
    for(const [k,v] of url.searchParams.entries()){
      if(!SENSITIVE_PARAMS.test(k))clean.searchParams.append(k,v)
    }
    return clean.href
  }catch{
    return ''
  }
}

export function nearestPlaceId(x,z,places=PLACES){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!places?.length)return null;
  let best=null,min=Infinity;
  for(const p of places){
    const d=Math.hypot(x-p.x,z-p.z);
    if(d<min){min=d;best=p.id}
  }
  return best
}

export function qualityLabel(setting,resolved){
  const base=QUALITY_NAMES[String(setting)]||'Auto';
  if(setting==='auto'&&Number.isInteger(resolved)&&QUALITY_NAMES[String(resolved)])
    return `${base} (${QUALITY_NAMES[String(resolved)]})`;
  return base
}

export function buildReproduceUrl(info,baseHref){
  let base=PUBLIC_BASE_URL;
  if(baseHref){
    try{
      const parsed=new URL(baseHref);
      if(/^https?:$/.test(parsed.protocol))base=parsed.origin+parsed.pathname
    }catch{}
  }
  const url=new URL(base);
  const loc=info?.location||{};
  const cfg=info?.settings||{};
  if(loc.nearest)url.searchParams.set('start',loc.nearest);
  if(loc.inside)url.searchParams.set('inside',loc.inside);
  if(PUBLIC_MODES.has(loc.mode))url.searchParams.set('mode',loc.mode);
  if(loc.mode==='moto'&&loc.bike)url.searchParams.set('bike',loc.bike);
  if(cfg.season&&cfg.season!=='auto')url.searchParams.set('season',cfg.season);
  if(cfg.weather&&cfg.weather!=='auto')url.searchParams.set('weather',cfg.weather);
  if(cfg.time&&cfg.time!=='auto')url.searchParams.set('light',cfg.time);
  if(QUALITY_PARAMS[String(cfg.quality)])url.searchParams.set('quality',QUALITY_PARAMS[String(cfg.quality)]);
  if(cfg.rays==='on'||cfg.rays==='off')url.searchParams.set('rt',cfg.rays);
  if(cfg.summerPiers===false)url.searchParams.set('piers','fall');
  return url.href
}

export function screenshotFilename(area,now=new Date()){
  const slug=String(area||'campus').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,36)||'campus';
  const stamp=now.toISOString().replace(/[-:]/g,'').replace('T','-').slice(0,15);
  return `madverse-bug-${slug}-${stamp}.png`
}

export function isMacPlatform(nav=globalThis.navigator){
  const text=nav?.userAgentData?.platform||nav?.platform||nav?.userAgent||'';
  return /mac|iphone|ipad|ipod/i.test(text)
}

export function pasteShortcut(mac=isMacPlatform()){
  return mac?'Cmd+V':'Ctrl+V'
}

export function bugScreenshotEndpoint(loc=globalThis.location,configuredHost=import.meta.env?.VITE_WORLD_URL){
  if(!configuredHost||!loc||loc.protocol==='file:')return null;
  try{
    const url=new URL(String(configuredHost));
    if(url.protocol==='wss:')url.protocol='https:';
    else if(url.protocol==='ws:')url.protocol='http:';
    if(url.protocol!=='https:'&&!(url.protocol==='http:'&&loc.protocol==='http:'))return null;
    return new URL('/bug-screenshot',url.origin).href
  }catch{
    return null
  }
}

export function isSafeScreenshotUrl(rawUrl,endpointUrl=''){
  if(typeof rawUrl!=='string'||!rawUrl||/[\s()[\]<>]/.test(rawUrl))return false;
  try{
    const parsed=new URL(rawUrl);
    if(parsed.protocol!=='https:'&&parsed.protocol!=='http:')return false;
    if(parsed.username||parsed.password||parsed.search||parsed.hash)return false;
    if(!BUG_SHOT_PATH_RE.test(parsed.pathname))return false;
    if(endpointUrl){
      const ep=new URL(endpointUrl);
      if(ep.protocol==='https:'&&parsed.protocol!=='https:')return false
    }
    return true
  }catch{
    return false
  }
}

export function formatBugReport(info,{description='',screenshotReady=true,screenshotUrl='',mac=false}={}){
  const desc=String(description||'').trim();
  const build=info?.build||{};
  const loc=info?.location||{};
  const cfg=info?.settings||{};
  const dev=info?.device||{};
  const buildText=build.sha?(build.date?`\`${build.sha}\` (${build.date})`:`\`${build.sha}\``):'`unknown`';
  const coords=[loc.x,loc.y,loc.z].every(Number.isFinite)
    ?`\`x=${loc.x.toFixed(1)}, y=${loc.y.toFixed(1)}, z=${loc.z.toFixed(1)}\``
    :'unavailable';
  const angles=[loc.yaw,loc.pitch].every(Number.isFinite)
    ?`, yaw \`${loc.yaw.toFixed(1)}°\`, pitch \`${loc.pitch.toFixed(1)}°\``
    :'';
  const insideText=loc.inside?` · Indoors: \`${loc.inside}\``:'';
  const modeText=loc.mode==='moto'&&loc.bike?`${loc.mode} (${loc.bike})`:(loc.mode||'unknown');
  const seasonText=cfg.seasonEffective&&cfg.season==='auto'?`auto (${cfg.seasonEffective})`:(cfg.season||'auto');
  const weatherText=cfg.weatherEffective&&cfg.weather==='auto'?`auto (${cfg.weatherEffective})`:(cfg.weather||'auto');
  const timeText=cfg.timeEffective&&cfg.time==='auto'?`auto (${cfg.timeEffective})`:(cfg.time||'auto');
  const raysText=cfg.raysStatus&&cfg.raysStatus!==cfg.rays?`${cfg.rays||'auto'} (${cfg.raysStatus})`:(cfg.rays||'auto');
  const safeShotUrl=isSafeScreenshotUrl(screenshotUrl)?screenshotUrl:'';

  const lines=[
    '## What went wrong',
    desc||'_Describe what you saw and what you expected._',
    '',
    '## Screenshot',
    safeShotUrl
      ?`![Bug screenshot](${safeShotUrl})`
      :screenshotReady
        ?`<!-- Screenshot copied to your clipboard — press ${pasteShortcut(mac)} here to paste it (or drag the saved PNG). -->`
        :'_Screenshot was unavailable._',
    '',
    '## Diagnostics',
    `- **Build:** ${buildText}`,
    ...(build.url?[`- **Page:** ${build.url}`]:[]),
    `- **Location:** ${loc.area||'Unknown'} (${coords}${angles})${insideText}`,
    `- **Mode / View:** \`${modeText}\` · ${loc.view||'Unknown'}`,
    ...(isCharacter(cfg.character)?[`- **Avatar ID:** \`${cfg.character}\``]:[]),
    ...(loc.reproduceUrl?[`- **Reproduce link:** ${loc.reproduceUrl}`]:[]),
    `- **Scene:** season=\`${seasonText}\`, weather=\`${weatherText}\`, time=\`${timeText}\`, summerPiers=\`${cfg.summerPiers===false?'off':'on'}\``,
    `- **Graphics:** quality=\`${cfg.qualityLabel||qualityLabel(cfg.quality)}\`, rays=\`${raysText}\`, reduceMotion=\`${cfg.reduce?'on':'off'}\``,
    `- **Device:** ${dev.viewport||'unknown'} · ${dev.input||'unknown'}`,
    `- **${dev.backend||'WebGL'}:** ${dev.renderer||'Unavailable'}`,
    ...(dev.userAgent?[`- **User agent:** \`${dev.userAgent}\``]:[])
  ];
  return lines.join('\n')
}

function truncateCodePoints(str,maxChars){
  if(str.length<=maxChars)return str;
  const chars=Array.from(str);
  return chars.length<=maxChars?str:chars.slice(0,Math.max(0,maxChars)).join('')
}

function encodeIssueUrl(title,body){
  const url=new URL(REPO_ISSUES_URL);
  url.searchParams.set('labels','bug');
  url.searchParams.set('title',title);
  url.searchParams.set('body',body);
  return url.href
}

export function buildIssueUrl(info,{title='',description='',screenshotReady=true,screenshotUrl='',mac=false,maxLength=MAX_ISSUE_URL_LENGTH}={}){
  const area=info?.location?.area||'Campus';
  const cleanTitle=truncateCodePoints(String(title||'').trim()||`Bug near ${area}`,120);
  const rawDesc=String(description||'').trim();
  let body=formatBugReport(info,{description:rawDesc,screenshotReady,screenshotUrl,mac});
  let href=encodeIssueUrl(cleanTitle,body);
  if(href.length<=maxLength)return href;

  // First trim long user descriptions while preserving diagnostics.
  if(rawDesc.length>80){
    const suffix='\n\n… (trimmed for URL length — paste remaining details here)';
    let lo=0,hi=rawDesc.length;
    while(lo<hi){
      const mid=Math.ceil((lo+hi)/2);
      const attempt=encodeIssueUrl(cleanTitle,formatBugReport(info,{
        description:truncateCodePoints(rawDesc,mid)+suffix,screenshotReady,screenshotUrl,mac
      }));
      if(attempt.length<=maxLength)lo=mid;else hi=mid-1
    }
    body=formatBugReport(info,{
      description:lo>0?truncateCodePoints(rawDesc,lo)+suffix:'',screenshotReady,screenshotUrl,mac
    });
    href=encodeIssueUrl(cleanTitle,body);
    if(href.length<=maxLength)return href
  }

  // If still over budget (e.g. unusually long UA/URL), trim the full body safely.
  const suffix='\n… (truncated)';
  let lo=0,hi=body.length;
  while(lo<hi){
    const mid=Math.ceil((lo+hi)/2);
    const attempt=encodeIssueUrl(cleanTitle,truncateCodePoints(body,mid)+suffix);
    if(attempt.length<=maxLength)lo=mid;else hi=mid-1
  }
  return encodeIssueUrl(cleanTitle,lo>0?truncateCodePoints(body,lo)+suffix:'')
}

export function diagnosticsPreviewLines(info){
  const build=info?.build||{};
  const loc=info?.location||{};
  const cfg=info?.settings||{};
  const dev=info?.device||{};
  const coords=[loc.x,loc.y,loc.z].every(Number.isFinite)
    ?`${loc.x.toFixed(1)}, ${loc.y.toFixed(1)}, ${loc.z.toFixed(1)}`:'—';
  const angles=[loc.yaw,loc.pitch].every(Number.isFinite)
    ?`yaw ${loc.yaw.toFixed(1)}°, pitch ${loc.pitch.toFixed(1)}°`:'';
  const rows=[
    ['Build',build.date?`${build.sha} (${build.date})`:build.sha||'unknown'],
    ['Location',`${loc.area||'Unknown'}${loc.inside?` (${loc.inside})`:''}`],
    ['Coords',angles?`${coords} · ${angles}`:coords],
    ['Mode',`${loc.mode==='moto'&&loc.bike?`${loc.mode} (${loc.bike})`:(loc.mode||'unknown')} · ${loc.view||'Unknown'}`],
    ...(isCharacter(cfg.character)?[['Avatar ID',cfg.character]]:[]),
    ['Scene',`${cfg.season||'auto'} · ${cfg.weather||'auto'} · ${cfg.time||'auto'} · piers ${cfg.summerPiers===false?'off':'on'}`],
    ['Graphics',`${cfg.qualityLabel||qualityLabel(cfg.quality)} · rays ${cfg.rays||'auto'}${cfg.raysStatus&&cfg.raysStatus!==cfg.rays?` (${cfg.raysStatus})`:''}${cfg.reduce?' · reduce motion':''}`],
    ['Device',`${dev.viewport||'unknown'} · ${dev.input||'unknown'}`],
    [dev.backend||'WebGL',dev.renderer||'Unavailable']
  ];
  if(loc.reproduceUrl)rows.push(['Reproduce',loc.reproduceUrl]);
  return rows
}

export function readWebGLRenderer(game){
  try{
    const gl=game?.renderer?.getContext?.();
    if(!gl)return 'Unavailable';
    const debug=gl.getExtension?.('WEBGL_debug_renderer_info');
    const unmasked=debug?gl.getParameter?.(debug.UNMASKED_RENDERER_WEBGL):'';
    const value=unmasked||gl.getParameter?.(gl.RENDERER)||'';
    return String(value).trim()||'Unavailable'
  }catch{
    return 'Unavailable'
  }
}

export function collectDiagnostics({
  game,state,settings,area,climate,flying=false,seenFromBehind=false,
  loc=globalThis.location,win=globalThis.window,nav=globalThis.navigator
}={}){
  const player=game?.player;
  const drone=game?.drone;
  const ridingBus=!!game?.bus?.riding;
  const mode=flying?'drone':ridingBus?'bus':(state?.mode||'walk');
  const x=flying?drone?.x:state?.x;
  const z=flying?drone?.z:state?.z;
  const y=flying?drone?.y:
    (Number.isFinite(game?.camera?.position?.y)?game.camera.position.y:(player?.eye??state?.foot));
  const rawYaw=flying?drone?.yaw:
    mode==='sail'?player?.sail?.viewYaw:
    mode==='car'?player?.driving?.viewYaw:
    mode==='moto'?player?.ride?.viewYaw:state?.yaw;
  const rawPitch=flying?drone?.pitch:state?.pitch;
  const inside=game?.interior?.id||null;
  const view=flying?'Drone camera':seenFromBehind?'Third-person':'First-person';
  const nearest=nearestPlaceId(x,z);
  const outlook=climate?.read?.();
  const rays=game?.rays;
  const raysStatus=rays?.failed?'unavailable':rays?.active?'active':rays?'off':'';
  const coarse=typeof win?.matchMedia==='function'&&win.matchMedia('(pointer:coarse)').matches;
  const dpr=Number.isFinite(win?.devicePixelRatio)?Number(win.devicePixelRatio.toFixed(2)):1;
  const width=win?.innerWidth||0,height=win?.innerHeight||0;
  const pageUrl=sanitizeUrl(loc?.href);

  const info={
    build:{...buildInfo(),url:pageUrl},
    location:{
      area:area||state?.name||'Campus',
      x:round(x,1),y:round(y,1),z:round(z,1),
      yaw:normalizeYaw(rawYaw),pitch:round(rawPitch,1),
      inside,
      mode,
      bike:mode==='moto'?settings?.bike:undefined,
      view,
      nearest
    },
    settings:{
      character:game?.character??settings?.character,
      season:settings?.season||'auto',
      seasonEffective:outlook?.season||'',
      weather:settings?.weather||'auto',
      weatherEffective:outlook?.weather||'',
      time:settings?.time||'auto',
      timeEffective:outlook?.time||'',
      quality:settings?.quality??'auto',
      qualityLabel:qualityLabel(settings?.quality??'auto',game?.q),
      rays:settings?.rays||'auto',
      raysStatus,
      summerPiers:settings?.summerPiers!==false,
      reduce:Boolean(settings?.reduce)
    },
    device:{
      viewport:width&&height?`${width}×${height} @ ${dpr}x`:'unknown',
      input:coarse?'Touch (coarse pointer)':'Mouse / keyboard',
      backend:game?.native?'WebGPU':'WebGL 2',
      renderer:game?.native?(game.native.adapter?.description||game.native.adapter?.vendor||'WebGPU'):readWebGLRenderer(game),
      userAgent:String(nav?.userAgent||'').slice(0,260)
    }
  };
  info.location.reproduceUrl=buildReproduceUrl(info,loc?.href);
  return info
}

export async function captureCanvasSnapshot(game,canvas,{maxDim=1920}={}){
  if(!canvas||!canvas.width||!canvas.height)return null;
  try{
    if(game?.render)game.render(0,{force:true});
    const srcW=canvas.width,srcH=canvas.height;
    if(!srcW||!srcH)return null;
    const scale=Math.min(1,maxDim/Math.max(srcW,srcH));
    const width=Math.max(1,Math.round(srcW*scale));
    const height=Math.max(1,Math.round(srcH*scale));
    // Synchronously copy the WebGL drawing buffer before returning to the event
    // loop, so preserveDrawingBuffer:false never yields a blank frame.
    const shot=document.createElement('canvas');
    shot.width=width;shot.height=height;
    const ctx=shot.getContext('2d');
    if(!ctx)return null;
    ctx.drawImage(canvas,0,0,width,height);
    const blob=await new Promise(resolve=>shot.toBlob(resolve,'image/png'));
    if(!blob||!blob.size)return null;
    return {blob,width,height,canvas:shot}
  }catch{
    return null
  }
}

export async function encodeBugScreenshotJpeg(source,{
  maxBytes=BUG_SHOT_MAX_UPLOAD_BYTES,
  steps=BUG_SHOT_COMPRESSION_STEPS,
  createCanvas=()=>document.createElement('canvas')
}={}){
  const srcW=source?.width||0,srcH=source?.height||0;
  if(!source||!srcW||!srcH)return null;
  let work=null;
  let lastW=0,lastH=0;
  try{
    for(const step of steps){
      const scale=Math.min(1,step.maxDim/Math.max(srcW,srcH));
      const width=Math.max(1,Math.round(srcW*scale));
      const height=Math.max(1,Math.round(srcH*scale));
      if(!work||width!==lastW||height!==lastH){
        work=work||createCanvas();
        work.width=width;
        work.height=height;
        const ctx=work.getContext?.('2d');
        if(!ctx)return null;
        ctx.fillStyle='#1c1610';
        ctx.fillRect(0,0,width,height);
        ctx.drawImage(source,0,0,width,height);
        lastW=width;lastH=height
      }
      const blob=await new Promise(resolve=>work.toBlob(resolve,'image/jpeg',step.quality));
      if(blob&&blob.size>0&&blob.size<=maxBytes){
        return {blob,width,height,quality:step.quality}
      }
    }
    return null
  }catch{
    return null
  }finally{
    if(work){work.width=0;work.height=0}
  }
}

export async function uploadBugScreenshot(blob,endpoint,{
  timeoutMs=BUG_SHOT_UPLOAD_TIMEOUT_MS,
  fetchImpl=globalThis.fetch
}={}){
  if(!blob||!blob.size||blob.size>2*1024*1024||!endpoint||typeof fetchImpl!=='function'){
    return {ok:false,reason:'unavailable'}
  }
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const res=await fetchImpl(endpoint,{
      method:'POST',
      headers:{'Content-Type':blob.type==='image/png'?'image/png':'image/jpeg'},
      body:blob,
      signal:controller.signal,
      credentials:'omit',
      referrerPolicy:'no-referrer',
      cache:'no-store',
      mode:'cors'
    });
    if(!res.ok){
      const reason=res.status===429?'rate_limit':res.status===404?'unsupported':'http_error';
      return {ok:false,status:res.status,reason}
    }
    const data=await res.json();
    if(!data||!isSafeScreenshotUrl(data.url,endpoint)){
      return {ok:false,reason:'invalid_response'}
    }
    return {ok:true,id:String(data.id||''),url:data.url}
  }catch(err){
    return {ok:false,reason:err?.name==='AbortError'?'timeout':'network'}
  }finally{
    clearTimeout(timer)
  }
}

export async function copyImageToClipboard(blob){
  if(!blob||typeof ClipboardItem==='undefined'||!navigator.clipboard?.write)return false;
  try{
    await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
    return true
  }catch{
    return false
  }
}

export async function copyTextToClipboard(text){
  try{
    if(navigator.clipboard?.writeText){
      await navigator.clipboard.writeText(text);
      return true
    }
  }catch{}
  try{
    const area=document.createElement('textarea');
    area.value=text;area.setAttribute('readonly','');
    area.style.cssText='position:fixed;opacity:0;pointer-events:none';
    document.body.append(area);area.select();
    const ok=document.execCommand?.('copy')===true;
    area.remove();
    return ok
  }catch{
    return false
  }
}

export function downloadBlob(blob,filename){
  if(!blob)return false;
  try{
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=filename;
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    return true
  }catch{
    return false
  }
}

export function bugReportPanel(icon){
  return `<div class="bug-report">
    <figure class="bug-shot">
      <img id="bug-preview" alt="Captured campus screenshot" hidden>
      <div class="bug-shot-empty" id="bug-shot-empty" hidden>Screenshot unavailable on this device. Diagnostics are still ready.</div>
      <figcaption>
        <span id="bug-shot-meta"></span>
        <span id="bug-shot-place"></span>
      </figcaption>
    </figure>
    <div class="bug-fields">
      <label for="bug-title"><span>Summary <small>(optional)</small></span>
        <input id="bug-title" type="text" maxlength="120" autocomplete="off" placeholder="Short summary of the bug">
      </label>
      <label for="bug-desc"><span>What went wrong? <small>(optional)</small></span>
        <textarea id="bug-desc" rows="2" maxlength="2000" placeholder="What did you see, and what did you expect?"></textarea>
      </label>
    </div>
    <label class="bug-upload-opt" id="bug-upload-wrap" for="bug-upload-check">
      <input id="bug-upload-check" type="checkbox">
      <span>
        <strong>Upload screenshot to a public link for this GitHub issue</strong>
        <small id="bug-upload-note">Uploads when you click Open GitHub Issue — no need to paste.</small>
      </span>
    </label>
    <details class="bug-details">
      <summary><span>Auto-collected details</span><small>No private room codes</small></summary>
      <dl class="bug-dl" id="bug-dl"></dl>
    </details>
    <p class="bug-status" id="bug-status" role="status" aria-live="polite"></p>
    <p class="bug-paste-hint" id="bug-paste-hint"></p>
    <button type="button" class="primary" id="bug-open">${icon('ArrowUpRight',18)}<span class="bug-open-label">Open GitHub Issue</span></button>
    <div class="bug-actions">
      <button type="button" class="bug-secondary bug-copy-shot" id="bug-copy-shot">${icon('Image',16)}Copy screenshot</button>
      <button type="button" class="bug-secondary" id="bug-copy-details">${icon('Copy',16)}Copy details</button>
      <button type="button" class="bug-secondary" id="bug-download">${icon('Download',16)}Save PNG</button>
    </div>
    <p class="note">Opens a public issue on odysa/madverse. Private room codes and invite links are never included.</p>
  </div>`
}

export function mountBugReport(panel,report){
  const {diagnostics,snapshot}=report;
  const uploadEndpoint=report.uploadEndpoint!==undefined?report.uploadEndpoint:bugScreenshotEndpoint();
  const mac=isMacPlatform();
  const shortcut=pasteShortcut(mac);
  const preview=panel.querySelector('#bug-preview');
  const empty=panel.querySelector('#bug-shot-empty');
  const meta=panel.querySelector('#bug-shot-meta');
  const place=panel.querySelector('#bug-shot-place');
  const dl=panel.querySelector('#bug-dl');
  const titleInput=panel.querySelector('#bug-title');
  const descInput=panel.querySelector('#bug-desc');
  const uploadWrap=panel.querySelector('#bug-upload-wrap');
  const uploadCheck=panel.querySelector('#bug-upload-check');
  const uploadNote=panel.querySelector('#bug-upload-note');
  const statusEl=panel.querySelector('#bug-status');
  const pasteHintEl=panel.querySelector('#bug-paste-hint');
  const openBtn=panel.querySelector('#bug-open');
  const openLabel=openBtn.querySelector('.bug-open-label')||openBtn;
  const copyShotBtn=panel.querySelector('#bug-copy-shot');
  const copyDetailsBtn=panel.querySelector('#bug-copy-details');
  const downloadBtn=panel.querySelector('#bug-download');

  let previewUrl='';
  let uploadedUrl='';
  let uploading=false;
  const hasSnapshot=!!snapshot?.blob;

  const isOnline=()=>!!uploadEndpoint&&globalThis.navigator?.onLine!==false;

  const syncUploadHint=()=>{
    if(!hasSnapshot){
      uploadWrap.hidden=true;
      pasteHintEl.hidden=false;
      pasteHintEl.textContent='Opens GitHub with your exact location, camera pose, and device details pre-filled.';
      return
    }
    const online=isOnline();
    uploadWrap.hidden=false;
    uploadCheck.disabled=!online;
    if(!online)uploadCheck.checked=false;
    uploadWrap.classList.toggle('is-disabled',!online);
    if(!online){
      uploadNote.textContent='Unavailable offline — screenshot will be copied or saved locally instead.';
      pasteHintEl.hidden=false;
      pasteHintEl.textContent=`Clicking Open GitHub Issue copies this screenshot automatically — just press ${shortcut} in GitHub.`
    }else if(uploadCheck.checked){
      uploadNote.textContent='Uploads when you click Open GitHub Issue — no need to paste.';
      pasteHintEl.hidden=true
    }else{
      uploadNote.textContent='Screenshot won’t be uploaded — copied to clipboard instead.';
      pasteHintEl.hidden=false;
      pasteHintEl.textContent=`Clicking Open GitHub Issue copies this screenshot automatically — just press ${shortcut} in GitHub.`
    }
  };

  if(hasSnapshot){
    previewUrl=URL.createObjectURL(snapshot.blob);
    preview.src=previewUrl;
    preview.hidden=false;
    meta.textContent=`${snapshot.width}×${snapshot.height} PNG`;
    uploadCheck.checked=isOnline()
  }else{
    empty.hidden=false;
    meta.textContent='No screenshot';
    copyShotBtn.disabled=true;
    downloadBtn.disabled=true
  }
  syncUploadHint();
  place.textContent=diagnostics.location.area;

  dl.textContent='';
  for(const [label,value] of diagnosticsPreviewLines(diagnostics)){
    const dt=document.createElement('dt');dt.textContent=label;
    const dd=document.createElement('dd');dd.textContent=value;
    dl.append(dt,dd)
  }

  const filename=screenshotFilename(diagnostics.location.area);
  const currentOptions=(shotUrl=uploadedUrl)=>({
    title:titleInput.value,
    description:descInput.value,
    screenshotReady:hasSnapshot,
    screenshotUrl:uploadCheck.checked?shotUrl:'',
    mac
  });

  const setStatus=(text,issueHref='')=>{
    statusEl.textContent='';
    if(!text)return;
    statusEl.append(document.createTextNode(text));
    if(issueHref){
      statusEl.append(document.createTextNode(' '));
      const a=document.createElement('a');
      a.href=issueHref;
      a.target='_blank';
      a.rel='noopener noreferrer';
      a.textContent='Open issue link';
      statusEl.append(a)
    }
  };

  const fallbackLocalShot=async(reason='')=>{
    const copied=await copyImageToClipboard(snapshot.blob);
    if(copied){
      return reason
        ?`${reason}; copied to clipboard — press ${shortcut} in GitHub.`
        :`Screenshot copied — press ${shortcut} in the GitHub issue box.`
    }
    downloadBlob(snapshot.blob,filename);
    return reason
      ?`${reason}; saved PNG to attach in GitHub.`
      :'Clipboard image copy unavailable — screenshot downloaded to attach in GitHub.'
  };

  uploadCheck.addEventListener('change',syncUploadHint);
  const onNetChange=()=>{
    if(hasSnapshot&&isOnline()&&!uploadCheck.disabled)return;
    if(hasSnapshot&&isOnline())uploadCheck.checked=true;
    syncUploadHint()
  };
  globalThis.window?.addEventListener?.('online',onNetChange);
  globalThis.window?.addEventListener?.('offline',onNetChange);

  openBtn.addEventListener('click',async()=>{
    if(uploading)return;
    const wantUpload=hasSnapshot&&uploadCheck.checked&&isOnline();
    if(!wantUpload){
      const issueUrl=buildIssueUrl(diagnostics,currentOptions(''));
      let shotNote='';
      if(hasSnapshot)shotNote=await fallbackLocalShot();
      else shotNote='GitHub issue opened with diagnostics.';
      window.open(issueUrl,'_blank','noopener,noreferrer');
      setStatus(shotNote);
      return
    }

    uploading=true;
    openBtn.disabled=true;
    openBtn.dataset.busy='1';
    openLabel.textContent='Uploading screenshot…';
    setStatus('Uploading screenshot…');
    try{
      let shotUrl=uploadedUrl;
      let fallbackPrefix='';
      if(!shotUrl){
        const encoded=snapshot.canvas
          ?await encodeBugScreenshotJpeg(snapshot.canvas)
          :null;
        if(encoded?.blob){
          const res=await uploadBugScreenshot(encoded.blob,uploadEndpoint);
          if(res.ok&&res.url){
            shotUrl=uploadedUrl=res.url
          }else if(res.reason==='rate_limit'){
            fallbackPrefix='Upload limit reached'
          }else{
            fallbackPrefix='Couldn’t upload screenshot automatically'
          }
        }else{
          fallbackPrefix='Couldn’t compress screenshot for upload'
        }
      }
      const issueUrl=buildIssueUrl(diagnostics,currentOptions(shotUrl));
      let shotNote='';
      if(shotUrl){
        shotNote='Screenshot uploaded and linked in the GitHub issue.'
      }else{
        shotNote=await fallbackLocalShot(fallbackPrefix)
      }
      window.open(issueUrl,'_blank','noopener,noreferrer');
      setStatus(shotNote,issueUrl)
    }finally{
      uploading=false;
      openBtn.disabled=false;
      delete openBtn.dataset.busy;
      openLabel.textContent='Open GitHub Issue'
    }
  });

  copyShotBtn.addEventListener('click',async()=>{
    if(!hasSnapshot)return;
    const copied=await copyImageToClipboard(snapshot.blob);
    if(copied)setStatus(`Screenshot copied — press ${shortcut} in the GitHub issue box.`);
    else{
      downloadBlob(snapshot.blob,filename);
      setStatus('Clipboard image copy unavailable — screenshot downloaded instead.')
    }
  });

  copyDetailsBtn.addEventListener('click',async()=>{
    const markdown=formatBugReport(diagnostics,currentOptions());
    const copied=await copyTextToClipboard(markdown);
    setStatus(copied?'Bug details copied to clipboard.':'Could not copy details automatically.')
  });

  downloadBtn.addEventListener('click',()=>{
    if(!hasSnapshot)return;
    const saved=downloadBlob(snapshot.blob,filename);
    setStatus(saved?`Saved ${filename}.`:'Could not download screenshot.')
  });

  return ()=>{
    globalThis.window?.removeEventListener?.('online',onNetChange);
    globalThis.window?.removeEventListener?.('offline',onNetChange);
    if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=''}
    if(snapshot?.canvas){snapshot.canvas.width=0;snapshot.canvas.height=0}
  }
}
