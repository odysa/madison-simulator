import './hud.css';
import {PerfProbe} from './probe.js';
import {PerfHUD} from './hud.js';
import {PerfHeatmap} from './heatmap.js';

export function attach(game,atlas){
  const probe=game.perf=game.optics.perf=new PerfProbe(game);
  new PerfHUD(probe);
  atlas.perfHeatmap=new PerfHeatmap(probe,atlas);
}
