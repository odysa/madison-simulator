// Only a canonical homepage and explicitly named events. Never send raw URLs,
// referrer, DOM, chat, profile, exception or room metadata.
const fields={
  $pageview:[],
  play_clicked:['mode'],
  game_entered:['mode'],
  online_world_joined:[],
  minigame_opened:['game'],
  activity_started:['activity','source'],
  photo_saved:['of_catch','zoom'],
  character_selected:['character']
};
function before_send(data){
  if(!data||!Object.hasOwn(fields,data.event))return null;
  const properties={};
  for(const key of ['token','distinct_id','$process_person_profile',...fields[data.event]]){
    if(Object.hasOwn(data.properties,key))properties[key]=data.properties[key]
  }
  if(data.event==='$pageview'){
    properties.$pathname=location.pathname.replace(/index\.html$/,'');
    properties.$current_url=location.origin+properties.$pathname
  }
  return {event:data.event,properties,uuid:data.uuid,timestamp:data.timestamp}
}
let client;
// Keep only an anonymous browser ID across reloads, never SDK attribution data.
function anonymousVisitor(){
  try{
    const key='madverse.analytics.id';
    let id=localStorage.getItem(key);
    if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)){
      id=crypto.randomUUID();
      localStorage.setItem(key,id)
    }
    return {distinctID:id,isIdentifiedID:false}
  }catch{return {}} // Storage blocked or unavailable. Count this page in memory.
}
export function initAnalytics(){
  // Vite drops the SDK from unconfigured builds. File copies stay offline.
  if(!import.meta.env?.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN||!import.meta.env?.VITE_PUBLIC_POSTHOG_HOST)return;
  if(location.protocol==='file:'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;
  client??=import('posthog-js/dist/module.slim.no-external.js').then(({default:posthog})=>{
    posthog.init(import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN,{
      api_host:import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
      bootstrap:anonymousVisitor(),persistence:'memory',person_profiles:'never',ip:false,
      capture_pageview:true,capture_pageleave:false,autocapture:false,
      capture_exceptions:false,capture_performance:false,disable_surveys:true,
      disable_session_recording:true,advanced_disable_flags:true,
      disable_external_dependency_loading:true,save_referrer:false,before_send
    });
    return posthog
  }).catch(()=>null);
  return client
}
export function track(event,properties){
  initAnalytics()?.then(sdk=>sdk?.capture(event,properties)).catch(()=>{})
}
