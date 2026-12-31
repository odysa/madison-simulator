import './ride.css';
import {icon} from './interface.js';

// What the rider of the motorcycle sees and reads: the limit beside the speed (in a car too), the horn, the street
// when getting on, the controls the first time and the way to other motorcycles the second time. ride.js moves the motorcycle.
const controls={
  keys:'W to ride at the limit · Shift for full throttle · Space to brake',
  touch:'Stick up to ride · Further for full throttle · Down to brake'
};
const others={keys:'C to see it from outside · 7 again for another motorcycle',touch:'Tap the standing person to see it from outside · Moto again for another motorcycle'};
const driving={
  keys:'W to drive at the limit · Shift to go faster · Space to brake',
  touch:'Stick up to drive at the limit · Further for faster'
};
export class RidePanel{
  constructor({hud,player,toast,view,mode,touch}){
    Object.assign(this,{hud,player,toast,view,mode,touch,free:0,limit:0,taught:0});
    this.horn=hud.querySelector('#speed button');
    const sign=this.sign=document.createElement('span');
    sign.id='limit';sign.setAttribute('role','img');
    sign.innerHTML='<small>Limit</small><strong>25</strong>';
    this.horn.before(sign);
    this.show(player.state.mode==='moto')
  }
  show(on,car=this.player.state.mode==='car'){
    const {horn}=this;
    this.on=on;this.sign.hidden=!on&&!car;
    this.hud.classList.toggle('moto',on);
    horn.title=car?'Sound the horn (R)':on?'Sound horn (R)':'Ring bell (R)';
    horn.setAttribute('aria-label',car?'Sound the horn':on?'Sound horn':'Ring bike bell');
    horn.innerHTML=icon(on||car?'Megaphone':'BellRing')
  }
  leave(){
    const {ride}=this.player;
    ride.leave();this.free=0;
    if(this.on)document.querySelector('#toast').classList.remove('visible')
  }
  // The street comes first. Whatever else there is to say waits until it has been read.
  after(say){
    const wait=this.free-performance.now();
    if(wait>0)setTimeout(()=>{if(this.view()==='game')say()},wait);else say()
  }
  // Hints about riding are for someone who rides, not for the pilot of a drone.
  hint(say){this.after(()=>{if(this.on&&!this.hud.classList.contains('flying'))say()})}
  update(start){
    const {player:{state,ride,driving:wheel},toast,sign}=this,on=state.mode==='moto',car=state.mode==='car';
    // Arriving too far from any street leaves the visitor on foot.
    if(on!==this.on)this.mode(state.mode);
    const limit=on?ride.limit:car?wheel.limit:this.limit;
    if(this.limit!==limit){
      this.limit=sign.lastChild.textContent=limit;
      sign.setAttribute('aria-label','Speed limit '+limit+' mph')
    }
    if(car&&!this.drove){
      this.drove=true;
      toast(driving[this.touch?'touch':'keys'],5200,'CarFront')
    }
    if(start||!ride.news)return;
    const {spot}=ride;
    ride.news=false;
    if(!spot)return toast('No clear street within 200 m for the motorcycle'+(state.mode==='walk'?' · You’re on foot':''),4200,'Footprints');
    toast('Motorcycle · '+(spot.street.name||(spot.name==='alley'?'An alley':'A ramp'))+
      (spot.distance<10?'':', '+Math.round(spot.distance)+' m away'),3600,'Motorbike');
    this.free=performance.now()+2800;
    if(ride.beer)this.hint(()=>toast('You’ve had a beer · Maybe walk this time?',3600,'Footprints'));
    else if(this.taught<2)this.hint(()=>toast((this.taught++?others:controls)[this.touch?'touch':'keys'],5200,'Motorbike'));
    else return;
    this.free+=2800
  }
}
