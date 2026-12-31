// Corresponding starting points, indexed by the first frame of each scene.
// Keep the URL separate from the viewer's own query string and fragment.
const film=document.querySelector('video');
const visit=document.getElementById('visit');
const place=document.getElementById('location');
// Chromium does not expose aria-describedby when the synopsis is in closed details.
film.setAttribute('aria-description',document.getElementById('description').textContent.trim());
const portrait=film.hasAttribute('data-portrait');
const scenes=portrait?[
  [0,  'Bascom Hill','bascom'],
  [38, 'Red Gym','redgym'],
  [67, 'Der Rathskeller','rathskeller','walk',{inside:'union'}],
  [96, 'Memorial Union Terrace','terrace'],
  [132,'Lakeside Steps','steps'],
  [160,'Lakeshore Path','lakeshore','bike'],
  [222,'Goodspeed Family Pier','mendota','walk',{fish:'1'}],
  [395,'Lake Mendota','terrace','sail']
]:[
  [0,  'Memorial Union Terrace','terrace'],
  [50, 'Bascom Hill','bascom'],
  [126,'Red Gym','redgym'],
  [194,'Der Rathskeller','rathskeller','walk',{inside:'union'}],
  [234,'College Library','open-book','walk',{inside:'college'}],
  [276,'Lakeside Steps','steps'],
  [318,'Lakeshore Path','lakeshore','bike'],
  [385,'Goodspeed Family Pier','mendota','walk',{fish:'1'}],
  [566,'Lake Mendota','terrace','sail'],
  [655,'Goodspeed Family Pier','mendota']
];
let current;
function showScene(seconds){
  const frame=Math.floor(seconds*24+.001);
  let index=scenes.length-1;
  while(index>0&&frame<scenes[index][0])index--;
  const scene=scenes[index];
  if(scene===current)return;
  current=scene;
  const [start,name,origin,mode='walk',extra]=scene;
  const light=start>=(portrait?160:318)?'afternoon':'morning';
  const params=new URLSearchParams({start:origin,mode,light,...extra});
  place.textContent=name;
  visit.href='../?'+params;
  visit.setAttribute('aria-label','Explore here at '+name)
}
function sync(){showScene(film.currentTime)}
for(const event of ['loadedmetadata','seeked','pause','ended'])film.addEventListener(event,sync);
if(film.requestVideoFrameCallback){
  const follow=(_,frame)=>{
    showScene(frame.mediaTime);
    film.requestVideoFrameCallback(follow)
  };
  film.requestVideoFrameCallback(follow)
}else film.addEventListener('timeupdate',sync);
sync();

// The canonical page identifies this cut without the viewer's query or room code.
const share=document.getElementById('share');
const canonical=document.querySelector('link[rel="canonical"]')?.href;
if(share&&canonical){
  const url=canonical.split(/[?#]/,1)[0];
  const status=document.getElementById('share-status');
  const link=document.getElementById('film-link');
  let pending=false;
  async function shareLink(){
    const data={title:document.title,url};
    try{
      if(navigator.share&&(!navigator.canShare||navigator.canShare(data))){
        await navigator.share(data);
        return 'Link shared.'
      }
    }catch(error){
      // Closing the share sheet must never overwrite the clipboard.
      if(error?.name==='AbortError')return 'Canceled.'
    }
    await navigator.clipboard.writeText(url);
    return 'Link copied.'
  }
  share.addEventListener('click',async()=>{
    if(pending)return;
    pending=true;
    status.textContent='';
    link.hidden=true;
    try{status.textContent=await shareLink()}
    catch{
      status.textContent='Copy manually.';
      link.value=url;
      link.hidden=false;
      link.focus();
      link.select()
    }finally{pending=false}
  });
  share.parentElement.hidden=false
}
