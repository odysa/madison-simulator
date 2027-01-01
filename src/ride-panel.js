import './ride.css';
import {icon} from './interface.js';

// What the rider of the motorcycle sees and reads: the limit beside the speed (in a car too), the horn,
// and for a moment when getting on, the street and how to ride. ride.js moves the motorcycle.
const kbd=(...keys)=>keys.map(k=>`<kbd>${k}</kbd>`).join('');
const controls={
  keys:[[kbd('W'),'Throttle'],[kbd('S'),'Brake'],[kbd('Space'),'Brake hard'],[kbd('A','D'),'Steer'],[kbd('C'),'Outside view'],[kbd('7'),'Other bikes']],
  touch:[['Stick up','Throttle'],['Halfway','Speed limit'],['Down','Brake'],['Sideways','Steer']]
};
// How long they stay, in ms on screen. One picture counts for no more than a quarter of a second, so a
// motorcycle that takes long to appear does not use them up.
const reading=3000,longest=250;
const driving={
  keys:'W to drive at the limit · Shift to go faster · Space to brake',
  touch:'Stick up to drive at the limit · Further for faster'
};
export class RidePanel{
  constructor({hud,player,toast,view,mode,touch}){
    Object.assign(this,{hud,player,toast,view,mode,touch,free:0,limit:0,left:0,last:0});
    this.horn=hud.querySelector('#speed button');
    const sign=this.sign=document.createElement('span');
    sign.id='limit';sign.setAttribute('role','img');
    sign.innerHTML='<small>Limit</small><strong>25</strong>';
    this.horn.before(sign);
    const help=this.help=document.createElement('div');
    help.id='ride-help';help.className='glass';help.setAttribute('role','status');
    hud.append(help);
    this.show(player.state.mode==='moto')
  }
  show(on,car=this.player.state.mode==='car',hasHorn=on||car||this.player.state.mode==='hotdog'){
    const {horn}=this;
    this.on=on;this.sign.hidden=!on&&!car;
    this.hud.classList.toggle('moto',on);
    horn.title=hasHorn?(on?'Sound horn (R)':'Sound the horn (R)'):'Ring bell (R)';
    horn.setAttribute('aria-label',hasHorn?(on?'Sound horn':'Sound the horn'):'Ring bike bell');
    horn.innerHTML=icon(hasHorn?'Megaphone':'BellRing')
  }
  leave(){
    const {ride}=this.player;
    ride.leave();this.free=0;this.teach(0);
    if(this.on)document.querySelector('#toast').classList.remove('visible')
  }
  // Shows how to ride for so many milliseconds, or takes it away.
  teach(time){
    const {help}=this;
    // New text each time, because that is what a screen reader reads out.
    if(time)help.innerHTML=controls[this.touch?'touch':'keys'].map(([how,what])=>`<span><b>${how}</b> ${what}</span>`).join('');
    help.classList.toggle('visible',time>0);this.left=time;this.last=performance.now();
    if(time)this.settle()
  }
  // Right below the message, which takes two lines on a small screen.
  settle(){
    const tall=document.querySelector('#toast').offsetHeight;
    if(this.tall!==tall)this.help.style.setProperty('--message',(this.tall=tall)+'px')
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
    if(this.left>0){
      const now=performance.now();
      this.left-=Math.min(longest,now-this.last);this.last=now;
      if(this.left>0)this.settle();else this.teach(0)
    }
    if(start||!ride.news)return;
    const {spot}=ride;
    ride.news=false;this.teach(0);
    if(!spot)return toast('No clear street within 200 m for the motorcycle'+(state.mode==='walk'?' · You’re on foot':''),4200,'Footprints');
    toast('Motorcycle · '+(spot.street.name||(spot.name==='alley'?'An alley':'A ramp'))+
      (spot.distance<10?'':', '+Math.round(spot.distance)+' m away'),3600,'Motorbike');
    this.teach(reading);this.free=performance.now()+2800;
    if(!ride.beer)return;
    this.hint(()=>toast('You’ve had a beer · Maybe walk this time?',3600,'Footprints'));
    this.free+=2800
  }
}
