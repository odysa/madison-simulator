import './counters.css';
import {Servings} from './servings.js';
import {snackFor} from './snack-menu.js';
import {icon} from './interface.js';
import {file} from './geo.js';
import {VENUES,VENUE_BY_ID,PRODUCTS} from './dining.js';
import {dollars,nearbyCounter} from './pocket.js';

const quantity=bag=>[...bag.values()].reduce((a,b)=>a+b,0);
const button=(op,label,name,size=17,extra='')=>
  `<button type="button" data-buy="${op}" ${extra}>${name?icon(name,size):''}${label}</button>`;
const source=place=>place.buildingName+' · '+place.address;
const totalText=(count,singular='item')=>count+' '+singular+(count===1?'':'s');
const active=place=>place.category==='shop'?'Shop':'Menu';
const typeName=item=>item.type==='goods'?'Souvenir':item.type==='beer'?'21+':'';
function selection(item,n,owned){
  if(owned)return `<span class="market-owned">${icon('Check',14)} In bag</span>`;
  const ctl=(op,symbol,label)=>button(op,'',symbol,16,`aria-label="${label} ${item.name}"`);
  const max=item.type==='goods'?1:9;
  return `<div class="market-quantity">${n?ctl('less','Minus','Remove one')+`<b>${n}</b>`:''}${n<max?ctl('more','Plus','Add one'):''}</div>`
}
function labelFor(item){
  return [typeName(item),item.archive?'Archive':'',item.simulated?'Game price':'']
    .filter(Boolean).map(t=>`<i>${t}</i>`).join('')
}

export class Counters{
  constructor({game,state,bag,persist,popup,dismiss,travel,atlas,target,toast}){
    Object.assign(this,{game,state,bag,persist,popup,dismiss,travel,atlas,target,toast});
    this.hud=document.querySelector('#hud');
    this.trigger=document.createElement('button');
    this.trigger.className='market-visit glass';
    this.trigger.hidden=true;
    this.trigger.setAttribute('aria-haspopup','dialog');
    this.hud.append(this.trigger);
    this.trigger.addEventListener('click',()=>this.show());
    this.panel=document.getElementById('panel');
    this.panel.addEventListener('click',e=>{
      const b=e.target.closest('button[data-buy]');
      if(b&&this.open)this.act(b)
    });
    for(const site of VENUES)site.action={label:site.category==='shop'?'Browse shop':'View menu',run:place=>{
      this.atlas.close();this.show(place)
    }};
    this.orders=new Map();
    this.servings=new Servings(this);
  }
  get open(){return this.panel.open&&this.panel.dataset.name==='market'}
  get here(){return nearbyCounter(this.state,this.game.interior)}
  get order(){
    let result=this.orders.get(this.place.id);
    if(!result){result=new Map();this.orders.set(this.place.id,result)}
    return result
  }
  update(){
    this.servings.update();
    const site=this.game.fishing?.busy||this.game.player?.chair?null:this.here;
    if(this.near===site)return;
    this.near=site;
    this.trigger.hidden=!site;
    if(site){
      this.trigger.innerHTML=icon(site.category==='shop'?'ShoppingBag':'Utensils',17)+
        `<span>${site.name}</span><small>Menu</small><kbd>O</kbd>`;
      this.trigger.title='Browse '+site.name+' (O)';
      this.trigger.setAttribute('aria-label','Browse '+site.name)
    }
  }
  show(place=this.here,bagOnly=false){
    this.place=place||null;
    this.tab=bagOnly?'bag':place?'menu':'browse';
    this.pending=null;this.receipt=null;this.message='';
    if(!this.open)this.popup('market');
    this.draw(true)
  }
  draw(reset=false){
    if(!this.open)return;
    const shell=this.panel.querySelector('#market'),place=this.place;
    const {bag,tab}=this;
    const current=shell.querySelector('.market-scroll')?.scrollTop||0;
    const buttons=`<div class="market-tabs">
      ${button('browse','Nearby','MapPin',15,`aria-pressed="${tab==='browse'}"`)}
      ${place?button('menu',active(place),'',16,`aria-pressed="${tab==='menu'}"`):''}
      ${button('bag','Bag'+(bag.bag.size?' · '+quantity(bag.bag):''),'ShoppingBag',15,`aria-pressed="${tab==='bag'}"`)}
    </div>`;
    const hero=tab==='menu'?place:null;
    const featured=hero||(tab==='receipt'?this.receipt?.place:null);
    const title=featured?.name??(tab==='browse'?'Around campus':'Your bag');
    const note=featured?.note??(tab==='browse'?'Choose a counter to see its menu or plan a visit.':
      'Hold a snack or drink while walking or sitting. Put it away to save the rest for later.');
    const top=tab==='menu'?source(place):tab==='receipt'?'Paid with game money':tab==='browse'?'Food & shops':'Madison, Wisconsin';
    const art=featured?.art||(tab==='browse'?'brat':'coffee');
    const body=tab==='menu'?this.menu():tab==='bag'?this.inventory():tab==='receipt'?this.ticket():this.browse();
    shell.innerHTML=`
      <section class="market-intro" data-art="${art}">
        <div class="market-picture"></div>
        <div class="market-text">
          <span>${top}</span><h3>${title}</h3><p>${note}</p>
        </div>
      </section>
      <div class="market-side">
        <div class="market-head">${buttons}<strong title="Game money">${dollars(bag.balance)}</strong></div>
        <div class="market-scroll" tabindex="0">${body}</div>
        <div class="market-bottom">${this.bottom()}</div>
      </div>`;
    const picture=shell.querySelector('.market-picture');
    file('art/counters/'+art+'.webp').then(url=>{
      if(picture.isConnected)picture.style.backgroundImage='url("'+url+'")'
    });
    if(!reset)shell.querySelector('.market-scroll').scrollTop=current;
    if(reset){
      this.panel.scrollTop=0;
      shell.querySelector('.market-tabs button[aria-pressed=true]')?.focus({preventScroll:true})
    }
  }
  browse(){
    const dist=p=>Math.hypot(p.x-this.state.x,p.z-this.state.z);
    const list=VENUES.slice().sort((a,b)=>dist(a)-dist(b));
    return `<ul class="market-near">${list.map(p=>{
      const d=dist(p),distance=this.here===p?'Here':d>999?(d*.001).toFixed(1)+' km':Math.ceil(d)+' m';
      return `<li><button type="button" data-buy="visit" data-id="${p.id}"><span><b>${p.name}</b>
        <small>${p.buildingName} · ${p.address}</small></span>
        <i>${distance}</i>${icon('ChevronRight',15)}</button></li>`
    }).join('')}</ul>`
  }
  menu(){
    const site=this.place,order=this.order,here=this.here===site;
    return `<ul class="market-list">${site.menu.map(item=>{
      const n=order.get(item.key)||0,owned=item.type==='goods'&&this.bag.bag.has(item.key);
      return `<li data-product="${item.key}" class="${n?'added':''}">
        <div><b>${item.name}</b><small>${item.note}</small><span>${labelFor(item)}</span></div>
        <div class="market-price"><strong>${dollars(item.cents)}</strong>${here?selection(item,n,owned):''}</div>
      </li>`
    }).join('')}</ul>
    <p class="market-note">Prices marked “Game price” are estimates. Other amounts come from published menus. Selections and prices can change.</p>`
  }
  inventory(){
    if(!this.bag.bag.size)return `<div class="market-empty">${icon('ShoppingBag',40)}<b>Your bag is empty</b>
      <small>Items you buy during this visit will appear here.</small>${button('browse','Find a counter','MapPin')}</div>`;
    return `<ul class="market-list">${[...this.bag.bag].reverse().map(([key,n])=>{
      const {item,site}=PRODUCTS.get(key);
      const partial=this.bag.opened.get(key);
      const note=[typeName(item),partial&&partial+' of '+snackFor(item).portions+' left'].filter(Boolean).join(' · ');
      return `<li data-product="${key}">
        <div><b>${item.name}${n>1?' × '+n:''}</b><small>${site.name}</small><span>${note?'<i>'+note+'</i>':''}</span></div>
        ${item.type==='goods'?icon('Check',19):button('use',this.servings.key===key&&!this.servings.finished?'Resume':'Hold','Hand')}
      </li>`
    }).join('')}</ul>`
  }
  ticket(){
    const {price,order}=this.receipt;
    return `<div class="market-ticket"><span>${icon('Check',21)} Packed in your bag</span>
      <ul>${[...order].map(([k,n])=>{
        const {item}=PRODUCTS.get(k);
        return `<li><b>${n} × ${item.name}</b><strong>${dollars(n*item.cents)}</strong></li>`
      }).join('')}</ul>
      <div>Total paid <strong>${dollars(price)}</strong></div>
      <small>Paid with game money. Your items are saved on this device.</small></div>`
  }
  bottom(){
    const {tab,bag,place}=this;
    const visit=button('dismiss','Keep exploring','ArrowRight');
    const topUp=button('allowance','Refill to $65 for free','Wallet',16);
    const notice=`<div class="market-status" role="status">${this.message||''}</div>`;
    const confirm=`<label class="market-confirm"><input type="checkbox" data-adult> My character is 21 or older</label>`;
    let line='',actions='';
    const big=(op,title,i='')=>button(op,title,i,17,'class="market-primary"');
    if(tab==='browse'){
      line='Straight-line distances · Game money only';
      actions=visit
    }else if(tab==='bag'){
      line=this.pending&&!this.adult?confirm:'Discover a landmark for $5 in game money.';
      actions=this.pending&&!this.adult?button('decline','Cancel')+big('confirm','Hold','Check'):
        (bag.balance<6500?topUp:'')+visit
    }else if(tab==='receipt'){
      actions=visit+big('bag','Open bag','ShoppingBag')
    }else if(this.here!==place){
      line='Visit this counter to make a purchase with game money.';
      actions=button('route','Directions','Navigation')+big('travel','Travel here','ArrowRight')
    }else{
      const order=this.order,price=bag.cost(order)||0,count=quantity(order);
      if(price>bag.balance){
        line=price>6500?'Choose fewer items to fit your balance.':'This order exceeds your balance.';
        actions=button('clear','Clear')+(bag.balance<6500?topUp:'')
      }else{
        line=!this.adult&&[...order.keys()].some(k=>PRODUCTS.get(k).item.type==='beer')?
          confirm:'Game money only · No real purchases';
        actions=count?button('clear','Clear')+big('pay','Buy '+totalText(count)+' · '+dollars(price),'ShoppingBag'):
          `<span>Use + to add an item</span>${visit}`
      }
    }
    return notice+`<div class="market-detail">${line}</div><div class="market-pay">${actions}</div>`
  }
  error(msg){
    this.message=msg;
    this.panel.querySelector('.market-status').textContent=msg
  }
  purchase(){
    const checked=this.panel.querySelector('[data-adult]')?.checked;
    const order=this.order,price=this.bag.cost(order);
    const result=this.bag.purchase(order,this.here,this.adult||checked);
    if(result!=='ok'){
      this.error(({age:'Confirm a 21+ character, or remove beer from your order.',
        away:'Walk to this counter to buy something.',funds:'Your balance is too low.',
        owned:'You already have this souvenir.',full:'Your bag is full.'})[result]||'Add an item first.');
      return
    }
    if(checked)this.adult=true;
    this.receipt={order:new Map(order),price,place:this.place};
    order.clear();this.persist();this.tab='receipt';this.draw(true)
  }
  act(b){
    const op=b.dataset.buy;
    this.message='';
    const key=b.closest('[data-product]')?.dataset.product;
    const product=PRODUCTS.get(key);
    if(op!=='confirm')this.pending=null;
    switch(op){
      case 'more':case 'less':{
        if(!product||product.site!==this.place)return;
        const order=this.order,was=order.get(key)||0,n=was+(op==='more'?1:-1);
        if(n<0||n>9||n>1&&product.item.type==='goods')return;
        if(!n)order.delete(key);else order.set(key,n);
        const had=this.panel.querySelector('[data-adult]')?.checked;
        this.draw();
        const node=this.panel.querySelector(`[data-product="${key}"]`);
        (node?.querySelector(`[data-buy="${op}"]`)||node?.querySelector('button'))?.focus({preventScroll:true});
        const box=this.panel.querySelector('[data-adult]');
        if(box&&had)box.checked=true;
        return
      }
      case 'pay':this.purchase();return;
      case 'clear':this.order.clear();break;
      case 'allowance':
        if(this.bag.replenish()){this.persist();this.message='Game balance refilled to $65.'}
        break;
      case 'visit':this.show(VENUE_BY_ID.get(b.dataset.id));return;
      case 'route':this.dismiss();this.target(this.place);return;
      case 'travel':this.travel(this.place);return;
      case 'dismiss':this.dismiss();return;
      case 'menu':case 'browse':case 'bag':this.tab=op;break;
      case 'use':
        if(!product)return;
        if(product.item.type==='beer'&&!this.adult){this.pending=key;break}
        this.servings.hold(key);return;
      case 'confirm':
        if(!this.pending)return;
        if(!this.panel.querySelector('[data-adult]')?.checked)return this.error('Choose a 21+ character first.');
        this.adult=true;this.servings.hold(this.pending);return;
      case 'decline':break;
      default:return
    }
    this.draw(op!=='clear'&&op!=='allowance')
  }
}
