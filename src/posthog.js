import posthog from 'posthog-js';

const token=import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host=import.meta.env.VITE_PUBLIC_POSTHOG_HOST;

// Missing keys never break the game: production stays a no-op, development
// reports it loudly.
for(const [name,value] of [['VITE_PUBLIC_POSTHOG_PROJECT_TOKEN',token],['VITE_PUBLIC_POSTHOG_HOST',host]]){
  if(!value&&import.meta.env.DEV)console.error(new Error(`${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`));
}
if(token&&host)posthog.init(token,{api_host:host,defaults:'2025-05-24',capture_exceptions:true,
  logs:{serviceName:'mendota-web',environment:import.meta.env.MODE}});

// Capture only once the client is initialised, and never let analytics throw into game code.
export function track(event,properties){
  try{if(posthog.__loaded)posthog.capture(event,properties)}catch{}
}

// Dedicated PostHog logger: only lines written through log() are exported, the game's own console output is not.
export function log(level,message,attributes){
  try{if(posthog.__loaded)posthog.logger?.[level]?.(message,attributes)}catch{}
}
log('info','app_loaded');

export default posthog;
