import './hud.css';
import {PerfProbe} from './probe.js';
import {PerfHUD} from './hud.js';
import {PerfHeatmap} from './heatmap.js';

export function attach(game,atlas,options={}){
  if(game.perf)return game.perf;
  const probe=game.perf=game.optics.perf=new PerfProbe(game,options);
  new PerfHUD(probe);
  if(atlas)atlas.perfHeatmap=new PerfHeatmap(probe,atlas);
  return probe;
}
