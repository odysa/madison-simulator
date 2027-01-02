import {clamp,RAD,wrap,dist} from './geo.js';
import {PLACES} from './places.js';
import {standUp} from './indoor-chair.js';
import {atRod,castLane,openLane,bankStop,bankDistance} from './fishing-water.js';
import {fishingStops} from './fishing-trip.js';
import {FishingLine} from './fishing-sim.js';
import {TackleSound} from './fishing-audio.js';
import {FishingView} from './fishing-view.js';
import {TackleUI} from './fishing-ui.js';

const bearingKeys=new Set(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','PageDown','PageUp',
  'KeyA','KeyD','KeyW','KeyS']);
const place=id=>PLACES.find(p=>p.id===id);

// The main game continues to own travel, guide cancellation, dialog
// transitions and pointer look. A rod never moves a visitor across the
// map. All jumps to a different bank or to a kayak are explicit choices.
export class Fishing{
  constructor(game,hooks){
    this.game=game;this.hooks=hooks;
    const {world,audio,canvas}=game;
    this.sound=new TackleSound(audio);
    this.line=new FishingLine(world,{notify:(type,f)=>{
      this.sound.event(type,f);this.display?.event(type,f,game.settings.reduce)
    }});
    this.aimKeys=new Set();
    this.ui=new TackleUI(this);
    canvas.addEventListener('pointerdown',e=>{
      if(document.pointerLockElement===canvas&&e.button===0&&this.active)this.press('lock')
    });
    document.addEventListener('pointerup',e=>{
      if(e.button===0&&this.source==='lock')this.release('lock')
    });
    document.addEventListener('pointerlockchange',()=>{
      if(!document.pointerLockElement&&this.source==='lock')this.release('lock',true)
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.suspend()});
    window.addEventListener('blur',()=>this.suspend())
  }
  get active(){return this.line.active}
  get busy(){return this.active||this.ui.box.open}
  get playable(){return this.hooks.view()==='game'&&!this.ui.box.open&&this.active}
  get fleet(){return this.game.lake?.fleet}
  refresh(force=false){
    const {state:s,world,interior}=this.game;
    const hidden=Boolean(interior?.id||this.hooks.guide?.active);
    if(!force&&this.where===s.mode&&this.hidden===hidden&&
      Math.abs(s.x-this.lastX)+Math.abs(s.z-this.lastZ)<1.62)return;
    this.lastX=s.x;this.lastZ=s.z;this.where=s.mode;this.hidden=hidden;
    this.ui.entry.hidden=hidden||!atRod(world,s)
  }
  spots(){
    const {world,state:s}=this.game;
    const picks=[];
    const steps={...place('steps'),yaw:334,pitch:-7,mode:'walk',icon:'WavesLadder',
      detail:'On foot · Along the Terrace shore'};
    // Stop just over a metre inside the west edge of the year-round
    // platform. The original Lake Mendota travel pin stays in the middle.
    const [pierStop,creek,point]=fishingStops;
    const pier={...place('mendota'),...pierStop,id:'mendota'};
    const near=bankStop(world,s,this.fleet);
    if(near&&[steps,pier].every(p=>dist(p.x,p.z,near.x,near.z)>9)){
      const range=Math.round(dist(near.x,near.z,s.x,s.z));
      picks.push({...near,mode:'walk',icon:'Footprints',
        detail:range<3?'On foot · Fish right here':'On foot · '+range+' m from here'})
    }
    picks.push(steps,pier);
    const origin=bankDistance(world,s.x,s.z)<96?s:steps;
    const water=world.findWater(origin.x,origin.z);
    if(water){
      const lane=openLane(world,{...water,mode:'kayak',yaw:water.yaw??s.yaw},this.fleet);
      if(lane)picks.push({name:'Fish from a kayak',detail:'Launch, set the paddle aside and cast',icon:'Kayak',
        x:water.x,z:water.z,yaw:lane.yaw,pitch:-6,mode:'kayak'})
    }
    picks.push(creek,point);
    return picks
  }
  travel(spot,challenge=false){
    // Retrying at this station needs no loading screen or scene rebuild.
    const retry=challenge&&this.line.trip.stop===spot;
    this.stow();
    if(retry){
      const s=this.game.state;
      s.yaw=spot.yaw;s.pitch=spot.pitch;
      return this.toggle(spot)
    }
    return this.hooks.travel(spot,spot.mode,{cast:true,trip:challenge?spot.id:null})
  }
  free(){
    const f=this.line;
    f.trip.begin();f.ready(f.lane,'Free fishing');
    this.checkAt=0;this.ui.box.close()
  }
  advance(){
    const next=this.line.trip.next;
    if(next)this.travel(next,true);else this.menu('trip')
  }
  toggle(stop){
    const {world,state:s,interior,toast}=this.game;
    if(this.hooks.view()!=='game')return;
    if(this.ui.box.open){this.ui.box.close();return}
    if(this.active){this.stow(true);return}
    if(interior?.id){toast('Step outside to fish Lake Mendota');return}
    if(world?.lakeFrozen){toast('Lake Mendota is frozen over for the winter');return}
    if(s.mode==='sail'){toast('Fish from shore, a pier or a kayak at rest');return}
    if(this.game.player?.chair)standUp(this.game.player);
    const lane=(s.mode==='kayak'||s.mode==='walk'&&bankDistance(world,s.x,s.z)<8.5)
      &&openLane(world,s,this.fleet);
    if(!lane){this.menu('spots');return}
    this.anchor();
    this.game.snack?.clear();
    this.mode=s.mode;this.x=s.x;this.z=s.z;
    s.yaw=lane.yaw;s.pitch=clamp(s.pitch,-13,-5);
    this.checkAt=0;
    this.line.late=!!this.game.settings.afternoon;
    this.line.trip.begin(stop);
    this.line.ready(lane);
    this.ui.show(true);
    this.game.canvas.focus({preventScroll:true});
    this.game.force=true
  }
  anchor(){
    this.hooks.activity();this.game.player.settle?.();this.game.player.stop();this.game.state.speed=0
  }
  tackle(){
    const f=this.line;
    this.menu(f.inNet?'log':f.hooked||f.phase==='strike'?'guide':f.trip.stop?'trip':'lures')
  }
  menu(page){
    if(this.hooks.view()!=='game')return;
    this.anchor();this.suspend();this.hooks.unlock();
    this.ui.page(page)
  }
  menuClosed(){
    if(this.ui.box.open||this.hooks.view()!=='game')return;
    this.game.canvas.focus({preventScroll:true});
    if(this.active)this.ui.update(this.line,true);
    this.game.force=true
  }
  suspend(){
    this.aimKeys.clear();this.source=null;this.ui.pointer=null;
    if(this.active)this.line.release(true)
  }
  stow(focus=false){
    if(this.ui.box.open)this.ui.box.close();
    if(!this.active)return;
    this.suspend();this.look=null;this.line.leave();this.display?.hide();
    this.ui.show(false);this.refresh(true);
    this.game.force=true;
    if(focus)this.game.canvas.focus({preventScroll:true})
  }
  key(e){
    const k=e.code;
    if(this.ui.box.open){
      if((k==='KeyL'||k==='KeyJ')&&!e.repeat){e.preventDefault();this.ui.box.close()}
      return true
    }
    if(this.hooks.view()!=='game')return false;
    if(k==='KeyJ'){
      e.preventDefault();if(!e.repeat)this.toggle();return true
    }
    if(!this.active)return false;
    if(k==='KeyL'){
      e.preventDefault();
      if(!e.repeat)this.tackle();
      return true
    }
    if(k==='Space'){
      if(e.target.closest?.('button')&&e.target!==this.ui.action)return false;
      e.preventDefault();if(!e.repeat)this.press('key');return true
    }
    if(bearingKeys.has(k)){
      e.preventDefault();this.aimKeys.add(k);return true
    }
    return false
  }
  keyUp(e){
    this.aimKeys.delete(e.code);
    if(e.code==='Space')this.release('key')
  }
  press(source){
    if(!this.playable||this.source)return;
    // The input tick can expire a strike. A late hook attempt must
    // never activate a Next button the player hasn't seen.
    this.advancing=this.line.complete;
    this.hooks.physics(performance.now());
    if(!this.playable||this.advancing!==this.line.complete)return;
    this.source=source;
    if(!this.advancing)this.line.press();
    this.ui.update(this.line,true)
  }
  release(source,cancel=false){
    if(source!==this.source)return;
    if(this.playable)this.hooks.physics(performance.now());
    this.source=null;
    if(!this.active)return;
    if(this.advancing){
      if(!cancel&&this.playable&&this.line.complete)this.advance();
      return
    }
    this.line.release(cancel||!this.playable);
    this.ui.update(this.line,true)
  }
  tap(){
    if(!this.playable||this.source)return;
    if(this.line.complete){this.advance();return}
    if(this.line.held&&this.line.phase!=='strike')this.line.release();
    else{
      this.line.release();this.line.press();
      if(this.line.phase==='charging')this.line.release()
    }
    this.ui.update(this.line,true)
  }
  // From a pier the last few metres pass behind the tackle controls.
  // Follow the waterline gently, leaving the bearing intact. A manual
  // look at any point takes priority for the rest of this cast.
  followFish(dt){
    const f=this.line,{state:s,settings,player,camera}=this.game;
    if(f.phase==='flight'&&this.watched!==f.casts){
      this.watched=f.casts;
      this.look=!f.lane.boat&&s.pitch>=-13&&s.pitch<=-5?
        {home:s.pitch,pitch:s.pitch,yaw:s.yaw}:null
    }
    const look=this.look;
    if(!look)return;
    if(settings.reduce||this.aimKeys.size||Math.abs(s.pitch-look.pitch)>.001||
      Math.abs(wrap((s.yaw-look.yaw)*RAD))>.0001){
      this.look=null;return
    }
    let target=look.home;
    if(f.hooked){
      const lead=clamp(f.velocity*.18,0,.4);
      const down=Math.atan2(player.eye,Math.max(2.2,f.distance-lead))/RAD;
      // In a narrow landscape viewport, the same tackle controls
      // occupy nearly a third of the available height.
      const height=globalThis.innerHeight||this.game.canvas?.height||600;
      const lift=clamp((490-height)/120)*clamp((camera.aspect-1.25)*2);
      const low=Math.max(-32,(camera.aspect>2.1?-29:-24)-5*lift);
      target=clamp(12.4-down-4.37*lift,low,look.home)
    }else if(!look.moved||f.phase==='lifting'&&f.age<.48)return;
    const delta=(target-s.pitch)*(1-Math.exp(-dt*(f.hooked?7.8:3.35)));
    s.pitch+=clamp(delta,-24*dt,20*dt);
    if(Math.abs(target-s.pitch)<.021)s.pitch=target;
    look.pitch=s.pitch;
    look.moved=s.pitch!==look.home;
    if(!look.moved&&!f.hooked)this.look=null
  }
  tick(dt){
    if(!this.playable)return;
    const {player,state:s,world,interior,camera,settings}=this.game;
    if(interior?.id||this.mode!==s.mode||Math.abs(s.x-this.x)+Math.abs(s.z-this.z)>.14){
      this.stow();return
    }
    const f=this.line;
    // Stop the hull but let it rise and roll in the same water.
    if(s.mode==='kayak')player.waveTime=(player.waveTime||0)+dt;
    const keys=this.aimKeys,down=(a,b,c)=>keys.has(a)||keys.has(b)||keys.has(c)?1:0;
    if(keys.size){
      const dx=down('ArrowRight','KeyD')-down('ArrowLeft','KeyA');
      const dy=down('ArrowUp','KeyW','PageUp')-down('ArrowDown','KeyS','PageDown');
      player.turnView(dx*dt*56,dy*dt*31)
    }
    s.pitch=clamp(s.pitch,-32,6);
    f.late=!!settings.afternoon;
    if(f.aiming){
      if(this.yaw!==s.yaw||f.clock>=this.checkAt){
        this.checkAt=f.clock+.24;this.yaw=s.yaw;
        f.aim(castLane(world,s,s.yaw,this.fleet))
      }
    }else if(f.lane){
      // The free line can sweep a little across the frame. Keep the
      // angler facing the cast while the lure is in the water.
      const room=clamp(camera.aspect*21.5,8.5,34);
      const delta=clamp(wrap((s.yaw-f.lane.yaw)*RAD)/RAD,-room,room);
      s.yaw=(f.lane.yaw+delta+360)%360
    }
    const aiming=f.aiming;
    f.tick(dt,this.fleet);
    this.followFish(dt);
    if(!aiming&&f.aiming)this.checkAt=0;
    if(f.phase!=='ready'&&f.phase!=='landed'||keys.size)this.game.handling=.64;
    this.sound.update(f);this.ui.update(f)
  }
  paddle(boat){
    boat.paddle.visible=!this.active;
    if(!this.active)return;
    // The paddle casts an analytic shadow on the hull independently
    // of the mesh. Put that occluder below the hull until the next pose.
    boat.mat.uniforms.shaft.value.set(0,-8,0);
    boat.effort=0
  }
  prepare(photo,zoom=1){
    if(!this.active||photo&&(!this.photoCatch||this.line.phase!=='landed'))return;
    this.display??=new FishingView(this.game);
    const aim=this.display.prepare(this.game,this.line,photo,zoom);
    if(!photo)this.ui.point(aim);
    return true
  }
  draw(renderer){this.display.draw(renderer)}
  pose(){
    if(!this.active)return;
    const f=this.line,{state:s}=this.game;
    let pitch=17;
    if(this.display){
      const angle=Math.asin(clamp(-this.display.rod.rig[0].elements[9],-1,1));
      pitch=clamp(angle/RAD+s.pitch,-14,86)
    }
    if(f.aiming||f.inNet){
      if(f.inNet)pitch=4;
      const distance=.34+1.894*Math.cos(pitch*RAD);
      const yaw=s.yaw*RAD;
      const grip=(s.foot||0)+(s.mode==='kayak'?.601:1.127);
      const dy=grip+1.894*Math.sin(pitch*RAD)-.548;
      return {dx:Math.sin(yaw)*distance,dz:-Math.cos(yaw)*distance,dy,pitch,tension:.093}
    }
    const p=f.point();
    if(!p)return;
    return {dx:clamp(p.x-s.x,-95,95),dz:clamp(p.z-s.z,-95,95),
      dy:clamp(p.y,-45,50),pitch,tension:clamp(f.tension)}
  }
}
