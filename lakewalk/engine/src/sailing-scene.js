import {SailingBoat} from './sailing-boat.js';
import {SailingWake} from './sailing-wake.js';
import {makeRoom} from './sailing-traffic.js';
import {crewMember} from './room-avatars.js';

export function updateSailing(game,still){
  const {state,player,weather,scene,light,camera}=game;
  if(state.mode!=='sail'){
    if(game.sailboat?.root.visible){
      game.sailboat.root.visible=false;
      game.sailWake.reset(weather.wake)
    }
    return
  }
  const visitor=crewMember(light,game.friends?.room?.seat);
  if(!game.sailboat){
    game.sailboat=new SailingBoat(scene,light,{visitor});
    game.sailWake=new SailingWake()
  }
  if(game.sailboat.id!==visitor)game.sailboat.setVisitor(visitor);
  const s=player.sail;
  game.sailboat.sync(state,s,s.time,{helm:!s.chase,air:s.air,still});
  // Photo mode holds game.time, preserving the existing wake while the
  // camera orbits. Only a reduced-motion preference suppresses the trail.
  game.sailWake.update(weather.wake,state,game.time,!!game.settings?.reduce,game.sailboat);
  makeRoom(game.lake,state,game.time,camera)
}
