import './indoors.css';
import {Scene} from 'three';
import {icon} from './interface.js';
import {IndoorPeople} from './indoor-people.js';
import {selectChair,standUp,sitDown} from './indoor-chair.js';
import {outdoorChairs} from './terrace-chair.js';
import {grounded,together} from './indoor-level.js';
import {nearTable} from './pool-room.js';
import {IndoorMap} from './indoor-map.js';
import {entrance,elevator,stepOut,nearestDoor,approach,validateInterior,indoorMeeting} from './indoor-sites.js';

const create={
  union:async options=>(await import('./rathskeller.js')).createRathskeller(options),
  college:async options=>(await import('./college-visit.js')).createCollege(options),
  redgym:async options=>(await import('./redgym.js')).createRedGym(options),
  fugu:async options=>(await import('./fugu.js')).createFugu(options),
  bookstore:async options=>(await import('./bookstore.js')).createBookstore(options)
};
export class Indoors{
  constructor({game,hud,state,audio,atlas,friends,counters,guide}){
    Object.assign(this,{game,hud,state,audio,atlas,friends,guide});
    game.outdoorChairs=outdoorChairs(game.world,game.life?.people.terrace.agents||[]);
    const b=this.action=document.createElement('button');
    b.id='door';b.className='glass';b.hidden=true;b.dataset.do='door';
    const actions=this.actions=document.createElement('div');
    actions.id='door-actions';
    actions.setAttribute('role','group');
    actions.setAttribute('aria-label','Nearby');
    this.counter=counters.trigger;
    const chair=this.seatButton=document.createElement('button');
    chair.id='chair';chair.className='glass sit-nearby';chair.hidden=true;chair.dataset.do='sit';
    const pool=this.pool=document.createElement('button');
    pool.id='pool-near';pool.className='glass';pool.hidden=true;pool.dataset.do='pool';
    pool.title='Play pool (U)';pool.setAttribute('aria-haspopup','dialog');
    pool.innerHTML='<i aria-hidden="true">8</i><span>Play pool</span><kbd>U</kbd>';
    const visits=document.createElement('div');
    visits.className='indoor-visits';
    visits.append(pool,counters.trigger);
    actions.append(b,visits,chair);
    hud.append(actions);
    this.map=document.createElement('canvas');
    this.map.className='atlas-mini indoor-mini';
    this.map.setAttribute('aria-hidden','true');
    atlas.mini.after(this.map)
  }
  nearTable(){
    return !this.game.player?.chair&&nearTable(this.game.interior,this.state)
  }
  door(){
    if(this.game.fishing?.busy)return;
    const room=this.game.interior;
    if(!room)return this.game.player?.chair?null:entrance(this.state);
    const stop=!this.game.player?.chair&&elevator(room,this.state);
    // A ride enters the same building again, at the other end.
    if(stop)return {site:{id:room.id,name:stop.arrive.name,arrival:stop.arrive,ride:true},door:stop};
    // A second press on the elevator must not lead outside.
    return performance.now()<this.settled?null:this.exit(room)
  }
  exit(room){
    let i=nearestDoor(room.exits,this.state,3.7);
    if(i<0)i=room.entry;
    return {site:room,i,door:room.entries[i],leave:true}
  }
  outside(){
    const room=this.game.interior;
    return room?stepOut(room,this.exit(room).i):this.state
  }
  async enter({arrival,ride,...site},i=-1,peer,others,ready){
    const {game,audio,hud,state,atlas}=this;
    // Tells the visitor what went wrong, when it is not the door.
    this.notice=null;
    // A ride that takes a few frames would look like a flicker, not a floor.
    const doors=ride&&new Promise(open=>setTimeout(open,600));
    const old=game.interior;
    let visit=old?.id===site.id?old:null;
    if(!visit){
      const {renderer,compact,light,world}=game;
      const scene=new Scene();
      // The room keeps a fixed origin. Signs, doors and actors still update.
      scene.matrixAutoUpdate=false;
      const build=create[site.slug];
      if(!build)return false;
      const model=await build({scene,world,renderer,compact,light,afternoon:light.afternoon,still:()=>game.settings.reduce});
      try{
        visit=validateInterior({...site,...model,scene});
        visit.floorplan=new IndoorMap(visit);
        if(visit.tables||visit.attendants){
          visit.people=new IndoorPeople(visit,game.life.people);
          visit.dispose=()=>{visit.people.dispose();model.dispose()}
        }
      }catch(err){model.dispose();throw err}
    }
    const player=game.player;
    const before={...state},eye=player.eye,entry=old?.entry,chair=player.chair;
    const reset=()=>{
      game.optics.temporal.reset();game.optics.rays.reset();
      game.handling=0;game.force=true;atlas.lastMini=null
    };
    // Keep the previous room until the first complete frame succeeds.
    // The door can be used again even when an upload or shader fails.
    try{
      let spot=peer?indoorMeeting(visit,peer,others):approach(visit,i,arrival);
      // Upstairs pictures load with the first visitor who needs them.
      try{if(spot)await visit.prepare?.(spot.y??visit.floor,spot)}
      catch(error){
        this.notice=error.notice;
        if(ride||peer)throw error;
        // A link to the second floor still opens the first, at the elevator.
        spot=visit.elevators[0]
      }
      if(!spot||!player.enter(visit,spot)){
        if(visit!==old)visit.dispose();
        return false
      }
      game.fishing?.stow();
      if(visit!==old)this.clearVisitors();
      visit.entry=i<0?nearestDoor(visit.exits,spot):i;
      game.interior=visit;
      state.target=null;
      atlas.routeTo(null,state);
      atlas.projectLabels(game.camera,state,false);
      reset();
      hud.classList.add('inside');
      audio.indoor=visit.sound;
      ready?.()
    }catch(error){
      if(old!==visit){
        this.clearVisitors();
        visit.dispose()
      }
      Object.assign(state,before);
      player.eye=eye;player.inside=old??null;player.chair=chair;
      game.interior=old??null;
      if(old)old.entry=entry;
      hud.classList.toggle('inside',!!old);
      audio.indoor=old?.sound??null;
      reset();
      atlas.routeTo(state.target,state);
      throw error
    }
    if(visit!==old)old?.dispose();
    await doors;
    this.settled=ride?performance.now()+1000:0;
    return true
  }
  clearVisitors(){
    this.friends.company?.dispose();
    this.friends.company=null;
    for(const r of this.friends.records.values())r.label.hidden=true
  }
  leave(){
    const {game,hud,audio,atlas}=this;
    if(!game.interior)return;
    this.clearVisitors();
    game.interior.dispose();
    game.interior=game.player.inside=game.player.chair=null;
    this.pool.hidden=true;this.seatButton.hidden=true;this.seat=null;
    game.optics.temporal.reset();game.optics.rays.reset();
    game.force=true;atlas.lastMini=null;
    hud.classList.remove('inside');audio.indoor=null;
    this.action.hidden=true;this.key=null;
    this.actions.classList.remove('joint')
  }
  sit(){
    const {game}=this;
    if(game.player.chair)standUp(game.player);
    else{
      this.update();
      if(!this.seat||!sitDown(game.player,this.seat,game.interior??game.outdoorChairs))return
    }
    game.optics.temporal.reset();game.force=true;
    this.update()
  }
  update(){
    const {game,state,action:b}=this,room=game.interior;
    const next=this.door();
    this.pool.hidden=!this.nearTable();
    const joint=Boolean(next&&!room&&!this.counter.hidden);
    const key=next?[next.site.id,next.i,!!room,joint,next.door.to].join('/'):'';
    if(this.key!==key){
      this.key=key;b.hidden=!next;
      this.actions.classList.toggle('joint',joint);
      if(next){
        const {label:name}=next.door,{ride}=next.site;
        b.innerHTML=icon(ride?next.door.to>1?'ArrowUp':'ArrowDown':room?'LogOut':'DoorOpen',18)+'<span>'+(ride?name:room?'Step outside':joint?'Enter':'Enter '+name)+'</span><kbd>Enter</kbd>';
        b.title=(ride?name:room?'Exit via '+name:'Enter '+name)+' (Enter)';
        b.setAttribute('aria-label',ride?name:room?'Step outside via '+name:'Enter '+name)
      }
    }
    const area=room??game.outdoorChairs;
    if(!room&&(state.mode!=='walk'||next||this.guide?.active||game.fishing?.busy||
        !area?.grid.get(state.x,state.z).length)){
      this.seatButton.hidden=true;this.seat=null;return
    }
    const peers=[];
    const now=performance.now();
    for(const p of this.friends.room?.peers.values()||[]){
      const s=p.motion.read(now,area);
      if(p.age<19000&&s?.interior===area.id&&s.mode==='walk'&&!s.fishing&&grounded(area,s)&&together(area,state,s))peers.push({id:p.id,x:s.x,z:s.z,y:s.y,seat:p.seat,color:p.color})
    }
    const player=game.player;
    // In a simultaneous sit, the lower room slot keeps the chair.
    if(player?.chair&&peers.some(p=>p.seat<this.friends.room.seat&&Math.hypot(p.x-state.x,p.z-state.z)<.045)){
      standUp(player);game.force=true
    }
    const sitting=!!player?.chair;
    this.seat=sitting?player.chair.at:!player?.raised&&this.pool.hidden&&this.counter.hidden&&selectChair(area,state,peers);
    const seat=this.seatButton;
    seat.hidden=!this.seat;
    if(this.seat&&seat.dataset.posture!==(sitting?'sit':'stand')){
      seat.dataset.posture=sitting?'sit':'stand';
      seat.innerHTML=icon(sitting?'Footprints':'Armchair',17)+'<span>'+(sitting?'Stand up':'Sit down')+'</span><kbd>X</kbd>'
    }
    if(sitting)this.counter.hidden=true;
    if(!room)return;
    room.floorplan.draw(this.map,state,peers);
    return room.areaAt?.(state.x,state.z,state.foot)||room.name
  }
}
