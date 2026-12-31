import './indoors.css';
import {Scene} from 'three';
import {icon} from './interface.js';
import {IndoorPeople} from './indoor-people.js';
import {selectChair,standUp,sitDown} from './indoor-chair.js';
import {terraceChairs} from './terrace-chair.js';
import {grounded,together} from './indoor-level.js';
import {IndoorMap} from './indoor-map.js';
import {entrance,stepOut,nearestDoor,approach,validateInterior,indoorMeeting} from './indoor-sites.js';

const create={
  union:async options=>(await import('./rathskeller.js')).createRathskeller(options),
  college:async options=>(await import('./college-visit.js')).createCollege(options),
  redgym:async options=>(await import('./redgym.js')).createRedGym(options)
};
export class Indoors{
  constructor({game,hud,state,audio,atlas,friends,counters,guide}){
    Object.assign(this,{game,hud,state,audio,atlas,friends,guide});
    game.outdoorChairs=terraceChairs(game.world,game.life?.people.terrace.agents||[]);
    const b=this.action=document.createElement('button');
    b.id='door';b.className='glass';b.hidden=true;b.dataset.do='door';
    const actions=this.actions=document.createElement('div');
    actions.id='door-actions';
    actions.setAttribute('role','group');
    actions.setAttribute('aria-label','Nearby');
    this.counter=counters.trigger;
    const chair=this.seatButton=document.createElement('button');
    chair.id='chair';chair.className='glass sit-nearby';chair.hidden=true;chair.dataset.do='sit';
    actions.append(b,counters.trigger,chair);
    hud.append(actions);
    this.map=document.createElement('canvas');
    this.map.className='atlas-mini indoor-mini';
    this.map.setAttribute('aria-hidden','true');
    atlas.mini.after(this.map)
  }
  door(){
    if(this.game.fishing?.busy)return;
    const room=this.game.interior;
    if(!room)return this.game.player?.chair?null:entrance(this.state);
    let i=nearestDoor(room.exits,this.state,3.7);
    if(i<0)i=room.entry;
    return {site:room,i,door:room.entries[i],leave:true}
  }
  outside(){
    const d=this.door();
    return d?.leave?stepOut(d.site,d.i):this.state
  }
  async enter(site,i=-1,peer,others,ready){
    const {game,audio,hud,state,atlas}=this;
    const old=game.interior;
    let visit=old?.id===site.id?old:null;
    if(!visit){
      const {renderer,compact,light,world}=game;
      const scene=new Scene();
      const build=create[site.slug];
      if(!build)return false;
      const model=await build({scene,world,renderer,compact,light,afternoon:light.afternoon});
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
      const spot=peer?indoorMeeting(visit,peer,others):approach(visit,i);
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
    this.seatButton.hidden=true;this.seat=null;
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
    const joint=Boolean(next&&!room&&!this.counter.hidden);
    const key=next?[next.site.id,next.i,!!room,joint].join('/'):'';
    if(this.key!==key){
      this.key=key;b.hidden=!next;
      this.actions.classList.toggle('joint',joint);
      if(next){
        const name=next.door.label;
        b.innerHTML=icon(room?'LogOut':'DoorOpen',18)+'<span>'+(room?'Step outside':joint?'Enter':'Enter '+name)+'</span><kbd>Enter</kbd>';
        b.title=(room?'Exit via '+name:'Enter '+name)+' (Enter)';
        b.setAttribute('aria-label',room?'Step outside via '+name:'Enter '+name)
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
    this.seat=sitting?player.chair.at:this.counter.hidden&&selectChair(area,state,peers);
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
