import {conditions} from '../../src/climate.js';
import {madisonDate} from '../../src/madison-time.js';

// Translate old console scripts into the campus climate API. Keep overrides
// outside the preferences and restore the original scene when reset.
const aliases={sunny:'clear',overcast:'cloudy',mist:'fog',drizzle:'rain',flurries:'snow'};
let baseline;
export async function applyOutlook(game,{hour,weather}){
  if(hour==null&&weather==null){
    if(baseline){await game.setOutlook(baseline);baseline=null}
    return
  }
  baseline??=game.outlook;
  const season=baseline?.season||'fall';
  const sky=aliases[weather]||weather||baseline?.weather||'clear';
  const now=madisonDate(2025,10,15,hour??9);
  const time=hour===9?'morning':hour==null?game.settings.time:'auto';
  const scene=conditions({season,time,weather:sky},now);
  await game.setOutlook(scene)
}
