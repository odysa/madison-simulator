import {PRODUCTS} from './dining.js';
import {snackFor} from './snack-menu.js';
import {icon} from './interface.js';
import './servings.css';

const label=(left,verb)=>left+' '+(verb==='Eat'?'bite':'sip')+(left===1?'':'s')+' left';

// Keep all inventory changes in the pocket, even if a room closes, a
// texture is slow or the player packs a half-eaten serving away.
export class Servings{
  constructor(counter){
    const {game,bag,hud}=counter;
    Object.assign(this,{counter,game,bag,hud});
    const tray=this.tray=document.createElement('div');
    tray.id='serving';tray.className='glass';tray.hidden=true;
    tray.setAttribute('role','group');
    tray.innerHTML=`<button data-do="taste" aria-keyshortcuts="Space">
        <span class="take"></span><span class="amount" aria-hidden="true"></span><kbd>Space</kbd>
      </button><button data-do="pack" title="Put away (K)" aria-label="Put away" aria-keyshortcuts="K">
        ${icon('ShoppingBag',18)}<span>Put away</span><kbd>K</kbd>
      </button>`;
    this.take=tray.firstElementChild;
    this.dots=tray.querySelector('.amount');
    this.verb=tray.querySelector('.take');
    hud.append(tray)
  }
  async hold(key){
    const {game,counter,bag}=this,product=PRODUCTS.get(key);
    if(!product||!bag.left(key)||product.item.type==='beer'&&!counter.adult)return;
    if(game.fishing?.busy)return counter.error('Put the rod away first. Your order is in your bag.');
    if(game.state.mode!=='walk')return counter.error('Switch to Walk or go ashore first. Your order is in your bag.');
    if(this.loading)return;
    this.loading=true;
    const list=counter.panel.querySelector('.market-list');
    const valid=()=>list?.isConnected&&counter.open&&counter.tab==='bag';
    const was=game.snack;
    try{
      counter.error('Getting your order…');
      const {Snack}=await import('./snack.js');
      if(!valid()||!bag.left(key))return;
      const snack=game.snack??=new Snack(game);
      // Opening the bag may have paused the final bite of a previous
      // serving. Finish its visual transition before starting another.
      if(was?.busy)was.clear();
      if(!snack.hold(product.item,bag.left(key)))throw Error('Serving unavailable');
      this.key=key;
      this.item=product.item;
      this.info=snackFor(key);
      this.last=null;this.finished=false;
      counter.pending=null;
      this.tray.setAttribute('aria-label',this.item.name);
      this.verb.textContent=this.info.action;
      this.dots.innerHTML='<i></i>'.repeat(this.info.portions);
      game.force=true;
      this.update();
      counter.dismiss()
    }catch(error){
      console.warn('Unable to hold this item',error);
      if(valid())counter.error('Could not load this item. It is still in your bag. Try again.')
    }finally{this.loading=false}
  }
  taste(){
    const {counter,game,bag,key}=this;
    const snack=game.snack;
    if(!key||game.state.mode!=='walk'||game.fishing?.busy||snack?.key!==key||snack.busy||this.finished)return;
    const final=bag.left(key)===1;
    if(!bag.taste(key,counter.adult,last=>snack.taste(last)))return;
    this.finished=final;
    counter.persist();
    game.force=true;
    this.update()
  }
  pack(){
    if(!this.key)return;
    this.game.snack?.clear();
    this.game.force=true;
    this.key=null;this.last=null;
    this.tray.hidden=true;this.hud.classList.remove('carrying')
  }
  update(){
    if(!this.key)return;
    const {game,info,bag,key}=this,snack=game.snack;
    if(snack?.key!==key||game.state.mode!=='walk'||game.fishing?.active){this.pack();return}
    const left=this.finished?0:bag.left(key);
    const tag=left*2+Number(snack.busy);
    if(this.last===tag)return;
    this.last=tag;
    this.tray.hidden=false;this.hud.classList.add('carrying');
    const hint=info.action+' '+this.item.name+' · '+label(left,info.action);
    this.take.setAttribute('aria-label',hint);
    this.take.title=hint+' (Space)';
    this.take.setAttribute('aria-disabled',String(snack.busy));
    for(const [i,el] of Array.from(this.dots.children).entries())el.classList.toggle('full',i<left)
  }
}
