// Render the public edits in their own viewports. A portrait capture
// uses the same game camera and inputs, with its own composition and cuts.
import assert from 'node:assert/strict';
import {shots} from './reel-path.mjs';

const campus=[
  {id:'hill',start:[-255,190,277,6.6],pan:[-3,3.2],bearing:268,speed:1.74,seconds:3,time:16,zoom:1.275},
  {id:'coffee',start:[-241,190,268,-6.25],pan:[9.5,8.05],bearing:287,speed:1.13,seconds:2.5,time:12.35,snack:'colectivo/latte'},
  {id:'redgym',start:[102,144,15.4,7],pan:[17.5,8],bearing:39,speed:1.56,seconds:3.25,time:24.5},
  {id:'arch',start:[119.15,116.8,11.9,8],pan:[1.75,-3.75],bearing:12.45,speed:1.4,seconds:2.25,time:17.8},
  {id:'hall',start:[0,10.914,354,3.5],pan:[11.5,-3.5],bearing:0,speed:1.13,seconds:2.75,time:9.1,inside:'union'},
  {id:'cafe',start:[19.35,-21.658,87,-4],pan:[14.2,3.3],bearing:91,speed:1.07,seconds:2.5,time:12.7,inside:'union'},
  {id:'library',start:[-.54,4.651,344,-6],pan:[25,1.5],bearing:0,speed:0,seconds:2.25,time:31.5,inside:'college'},
  {id:'terrace',start:[41.15,30.75,329,-9],pan:[28,7.6],bearing:351,speed:1.14,seconds:3.5,time:9.6},
  {id:'steps',start:[44.55,2.78,277,-12],pan:[31,4],bearing:311.8,speed:1.04,seconds:2.5,time:20.3},
  {id:'ride',start:[-697,-100.7,289,-4],pan:[-.4,1.9],speed:5.25,seconds:3.75,time:17,bike:true,late:true},
  {id:'pier',start:[147.8,-36.8,220,-7.5],pan:[29,6.2],speed:0,seconds:3.5,time:34,late:true},
  {id:'evening',start:[51,4.23,291,-6.2],pan:[30.25,5.6],speed:0,seconds:3.5,time:24.25,late:true}
];

const pier=[145.38,-35.6,232.5,-8];
const reach=[46.1,-82.6,212,-8.4];
const water=[
  {id:'sail',start:reach,mode:'sail',offset:8,time:21.5},
  {id:'helm',start:[72,-74,175,-10],mode:'sail',offset:8,time:21.5},
  // One cast at Goodspeed Family Pier. The last two clips fit together
  // to show the entire leap and net lift as one five-second shot.
  ...[['cast',0],['jump',16.175],['catch',18.675]].map(([id,offset])=>
    ({id,start:pier,mode:'walk',seed:525,offset,time:31.5+offset}))
].map(shot=>({...shot,late:true,seconds:shot.id==='catch'?3.5:2.5}));

// Source frames are zero based, first inclusive and last exclusive.
// Each cut also marks where the sound mix should sample its new location.
const editions={
  landscape:{width:1920,height:1080,display:1280,kbps:3820,seconds:30,order:[
    'terrace:4:54','hill:12:56','coffee:13:45','redgym:15:53','arch:21:51',
    'hall:9:49','library:6:48','steps:12:54','ride:5:72','cast:3:58',
    'jump:8:60','catch:0:74','helm:6:39','sail:2:58','pier:18:83'
  ]},
  vertical:{width:1080,height:1920,display:720,kbps:5680,seconds:20,order:[
    'coffee:7:45','arch:14:43','hall:15:44','terrace:8:44','steps:14:42',
    'ride:4:66','cast:3:57','jump:9:60','catch:0:68','helm:9:39',
    'sail:3:58'
  ]}
};

export function reel(name='walk'){
  if(name==='walk')return {name,out:'../scratch/reel',width:1536,height:864,clips:shots,order:shots.map(s=>s.id)};
  assert(Object.hasOwn(editions,name),'Choose REEL=walk, landscape or vertical');
  const edition=editions[name];
  // Keep jump and catch adjacent during capture to preserve the wake.
  return {name,out:'../scratch/reel-'+name,...edition,clips:[...campus,...water]}
}

export function selected(reel,names){
  const wanted=new Set(names.length?names:reel.order.map(s=>s.split(':')[0]));
  const clips=reel.clips.filter(s=>wanted.delete(s.id));
  assert.equal(wanted.size,0,'Unknown shot in '+reel.name+': '+[...wanted].join(', '));
  return clips
}

// A take is resumable only if its saved index is a contiguous prefix.
// A pilot is intentionally sparse and is always sampled again.
export function resume(track,saved,hasImage){
  for(const key of ['shot','W','H','fps','n','quality','pilot'])
    assert.deepEqual(saved[key],track[key],track.shot.id+' '+key+' changed. Choose another OUT or set RETAKE=1.');
  if(track.pilot)return [];
  assert(saved.measures.length<=track.n);
  saved.measures.forEach((item,k)=>{
    assert(item.k===k&&item.gl===0&&hasImage(k),'Invalid take '+track.shot.id+' at '+k+'. Use RETAKE=1.')
  });
  return saved.measures
}

export function timeline(reel,readTrack,cuts=[]){
  const order=cuts.length?cuts:reel.order,frames=[];
  let rate,width,height;
  for(const cut of order){
    const [id,a='0',z]=cut.split(':');
    const expected=reel.clips.find(s=>s.id===id);
    assert(/^[\w-]+(?::\d+){0,2}$/.test(cut)&&expected,'Unknown cut '+cut);
    const {shot,W,H,fps,n,measures,pilot}=readTrack(id);
    assert.deepEqual(shot,expected,'Wrong edition or stale shot '+id);
    if(!rate){rate=fps;width=W;height=H}
    assert(!pilot&&n===measures.length&&n===Math.round(shot.seconds*fps),
      'Incomplete or mismatched track '+id);
    assert(fps===rate&&width===W&&height===H,'Mixed frame rates or dimensions at '+id);
    const first=Number(a),end=Number(z??n);
    assert(Number.isInteger(first)&&Number.isInteger(end)&&first>=0&&first<end&&end<=n,'Invalid range '+cut);
    const bell=first+Math.round(reel.seconds?Math.min((end-first)*.385,1.3*fps):1.3*fps);
    for(let k=first;k<end;k++){
      const data=measures[k];
      assert(data.k===k&&data.gl===0,'Invalid frame '+id+' '+k);
      if(frames.length)assert(data.width===frames[0].width&&data.height===frames[0].height,
        'Native canvas resolution changed at '+id+' '+k);
      frames.push({...data,mode:data.mode||(shot.bike?'bike':'walk'),key:id,cut:k===first,
        bell:!!shot.bike&&k===bell})
    }
  }
  const seconds=frames.length/rate;
  if(reel.seconds&&!cuts.length){
    assert(rate===24&&seconds===reel.seconds,'The published cuts require 24 fps');
    assert(width*reel.height===height*reel.width,'Wrong aspect ratio for '+reel.name)
  }
  return {order,width,height,rate,seconds,frames}
}
