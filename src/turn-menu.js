import {TurnMatch} from './turn-match.js';
import './turn-menu.css';

// Attach only while a modal is open. Do not enable a direct connection or
// share moves until the visitor has explicitly chosen a room game.
export function turnMenu(session,game,room,reset,played){
  if(!room||room.public||room.closed||!room.direct)return;
  const adapter={
    get sim(){return session.sim},
    get paused(){return !!(game==='bags'?session.panel:session.menu)},
    reset,played
  };
  const match=new TurnMatch(game,room,adapter);
  let container,lastOptions,lastStatus;
  function button(label,action){
    const node=document.createElement('button');
    node.type='button';
    node.textContent=label;
    node.onclick=e=>{
      e.stopPropagation();
      if(!room.closed&&room.status==='live')action();
      update()
    };
    container.append(node)
  }
  function options(){
    if(!container?.isConnected)return;
    const key=JSON.stringify([match.host,room.status,...Array.from(match.offers,([id,o])=>[id,o.seed,o.free])]);
    if(key===lastOptions)return;
    lastOptions=key;
    container.replaceChildren();
    const title=document.createElement('strong');
    title.textContent='Friend Room · '+(match.host?'Local modes leave the match':
      game==='bowling'?'Three frames each':'Host, join or watch');
    container.append(title);
    if(room.status!=='live'){title.textContent='Friend Room unavailable';return}
    button('Host a match',()=>match.start(room.id,crypto.getRandomValues(new Uint32Array(1))[0],true));
    for(const [id,{seed,free}] of match.offers){
      const name=room.peers.get(id)?.name||'Friend';
      if(free)button('Play with '+name,()=>match.start(id,seed,true));
      button('Watch '+name,()=>match.start(id,seed,false))
    }
  }
  function update(){
    if(lastStatus!==match.status){
      lastStatus=match.status;
      session.refresh()
    }
    options()
  }
  const receive=(id,packet)=>{match.receive(id,packet);update()};
  room.onTurns=receive;
  const timer=setInterval(()=>{match.tick();update()},300);
  return Object.assign(match,{
    menu(parent){
      container=document.createElement('div');
      container.className='turn-menu';
      parent.prepend(container);
      lastOptions=null;
      options()
    },
    close(){
      clearInterval(timer);
      if(room.onTurns===receive)room.onTurns=null;
      match.end()
    }
  })
}
