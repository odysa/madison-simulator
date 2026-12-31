// Only explicitly named game events. Never send PostHog's automatic URL,
// referrer, DOM, chat, profile, exception or room metadata.
const fields={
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
  return {event:data.event,properties,uuid:data.uuid,timestamp:data.timestamp}
}
let client;
export function track(event,properties){
  // Vite drops the SDK from unconfigured builds. File copies stay offline.
  if(!import.meta.env?.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN||!import.meta.env?.VITE_PUBLIC_POSTHOG_HOST)return;
  if(location.protocol==='file:'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return;
  client??=import('posthog-js/dist/module.slim.no-external.js').then(({default:posthog})=>{
    posthog.init(import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN,{
      api_host:import.meta.env.VITE_PUBLIC_POSTHOG_HOST,
      persistence:'memory',person_profiles:'never',ip:false,
      capture_pageview:false,capture_pageleave:false,autocapture:false,
      capture_exceptions:false,capture_performance:false,disable_surveys:true,
      disable_session_recording:true,advanced_disable_flags:true,
      disable_external_dependency_loading:true,save_referrer:false,before_send
    });
    return posthog
  });
  client.then(sdk=>sdk.capture(event,properties)).catch(()=>{})
}
