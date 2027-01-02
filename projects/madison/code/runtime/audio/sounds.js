import {asset} from '#src/game-assets.js';
import {register} from '#engine/assets/registry.js';

// decodeAudioData takes ownership of its input buffer.
/** @param {string} name */
const sound=name=>register('sound/'+name+'.mp3',path=>asset(path));
export const sounds={
  steps:sound('steps'),bell:sound('bell'),bike:sound('bike'),
  lake:sound('lake'),grove:sound('grove'),hall:sound('hall'),
  dinghy:sound('dinghy'),luff:sound('luff')
};
