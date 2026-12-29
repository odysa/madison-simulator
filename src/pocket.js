import {PRODUCTS,VENUES} from './dining.js';
import {snackFor} from './snack-menu.js';
import {PLACES} from './places.js';

// Offline play money only. Store item IDs, never receipts from a store,
// personal information or the optional session-only beer confirmation.
const allowance=6500;
export const reward=500;
const limit=allowance+reward*PLACES.length;
export const dollars=n=>'$'+(n*.01).toFixed(2);
const known=new Set(PLACES.map(p=>p.id));

export function nearbyCounter(state,inside=null){
  if(state.mode==='kayak'||state.mode==='sail')return null;
  let nearest=null,best=Infinity;
  const available=inside?inside.counters||[]:VENUES;
  for(const p of available){
    const d=Math.hypot(p.x-state.x,p.z-state.z);
    if(d>(p.reach||3.55)||d>=best)continue;
    const site=inside?VENUES.find(shop=>shop.id===p.id):p;
    if(site){nearest=site;best=d}
  }
  return nearest
}
export class Pocket{
  constructor(data={}){
    const cash=data?.balance;
    this.balance=Number.isSafeInteger(cash)&&cash>=0&&cash<=limit?cash:allowance;
    this.visited=new Set(Array.isArray(data?.visited)?data.visited.filter(id=>known.has(id)):[]);
    this.bag=new Map();this.opened=new Map();
    for(const [key,{item}] of PRODUCTS){
      const count=data?.bag?.[key];
      if(!Number.isSafeInteger(count)||count<=0)continue;
      this.bag.set(key,item.type==='goods'?1:Math.min(count,999));
      const left=data?.opened?.[key];
      if(Number.isInteger(left)&&left>0&&left<snackFor(item)?.portions)this.opened.set(key,left)
    }
  }
  save(){
    return {balance:this.balance,visited:[...this.visited],
      bag:Object.fromEntries(this.bag),opened:Object.fromEntries(this.opened)}
  }
  // At most one partially eaten serving per product. Additional purchases
  // stack behind it, so switching hands cannot refill a drink.
  left(key){
    return this.bag.has(key)?(this.opened.get(key)??snackFor(key)?.portions??0):0
  }
  taste(key,adult,accept){
    const left=this.left(key);
    if(!left||PRODUCTS.get(key).item.type==='beer'&&!adult||!accept(left===1))return false;
    if(left===1)return this.use(key,adult);
    this.opened.set(key,left-1);
    return true
  }
  discover(id){
    if(this.visited.has(id)||!known.has(id))return false;
    this.visited.add(id);
    this.balance=Math.min(limit,this.balance+reward);
    return true
  }
  replenish(){
    // A free daily allowance lets players keep exploring after the tour.
    if(this.balance>=allowance)return false;
    this.balance=allowance;return true
  }
  cost(entries){
    let sum=0;
    for(const [key,n] of entries){
      const product=PRODUCTS.get(key);
      if(!product||!Number.isSafeInteger(n)||n<1||n>9)return null;
      sum+=product.item.cents*n
    }
    return sum||null
  }
  purchase(entries,here,adult=false){
    const price=this.cost(entries);
    if(!price)return 'empty';
    for(const [key,n] of entries){
      const {item,site}=PRODUCTS.get(key);
      if(site!==here)return 'away';
      if(item.type==='beer'&&!adult)return 'age';
      const count=this.bag.get(key)||0;
      if(item.type==='goods'&&(count||n!==1))return 'owned';
      if(n+count>999)return 'full'
    }
    if(price>this.balance)return 'funds';
    this.balance-=price;
    for(const [key,n] of entries)this.bag.set(key,n+(this.bag.get(key)||0));
    return 'ok'
  }
  use(key,adult=false){
    const have=this.bag.get(key);
    if(!have)return false;
    const {item}=PRODUCTS.get(key);
    if(item.type==='goods'||item.type==='beer'&&!adult)return false;
    this.opened.delete(key);
    if(have===1)this.bag.delete(key);
    else this.bag.set(key,have-1);
    return true
  }
}
