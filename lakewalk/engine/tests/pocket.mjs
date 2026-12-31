import assert from 'node:assert/strict';
import {VENUES,PRODUCTS,VENUE_BY_ID} from '../src/dining.js';
import {Pocket,nearbyCounter,dollars,reward} from '../src/pocket.js';
import {snackFor} from '../src/snack-menu.js';
import {PLACES} from '../src/places.js';
const cash=new Pocket();
const start=cash.balance,order=new Map([['brats/curds',1],['brats/tourist',2]]);
const brats=VENUE_BY_ID.get('brats');
assert.equal(cash.cost(order),6500);
assert.equal(cash.purchase(order,brats),'age');assert.equal(cash.balance,start);
assert.equal(cash.purchase(order,VENUES[0],true),'away');assert.equal(cash.bag.size,0);
assert.equal(cash.purchase(order,brats,true),'ok');assert.equal(cash.balance,0);
assert.equal(cash.purchase(order,brats,true),'funds');assert.equal(cash.bag.get('brats/tourist'),2);
assert(!cash.use('brats/tourist'));
assert(cash.use('brats/tourist',true));assert.equal(cash.bag.get('brats/tourist'),1);
assert.equal(dollars(cash.balance),'$0.00');
assert(cash.discover(PLACES[0].id));assert.equal(cash.balance,reward);
assert(!cash.discover(PLACES[0].id));assert(!cash.discover('fake'));
assert.equal(cash.balance,reward);assert(cash.replenish());assert.equal(cash.balance,start);
const loaded=new Pocket(JSON.parse(JSON.stringify(cash.save())));
assert.deepEqual(cash,loaded);
const store=VENUE_BY_ID.get('book-store'),tee=new Map([['book-store/tee',1]]);
assert.equal(loaded.purchase(tee,store),'ok');
const after=loaded.balance;
assert.equal(loaded.purchase(tee,store),'owned');assert(!loaded.use('book-store/tee'));
assert.equal(loaded.balance,after);
assert.equal(new Pocket({balance:NaN,bag:{bad:1},visited:'wrong'}).balance,start);
for(const n of [1.2,0,-1,10,undefined,Infinity])assert.equal(cash.purchase(new Map([['brats/red',n]]),brats),'empty');
for(const s of VENUES){
  assert.equal(nearbyCounter({...s,mode:'walk'}),s);
  assert.equal(nearbyCounter({...s,mode:'sail'}),null);
  assert.equal(nearbyCounter({...s,mode:'walk'},{counters:[]}),null);
  assert.equal(nearbyCounter({x:1,z:2,mode:'walk'},{counters:[{id:s.id,x:1,z:2}]}),s);
}
for(const [key,{site,item}] of PRODUCTS){
  const p=new Pocket();
  assert.equal(p.purchase(new Map([[key,1]]),site,true),'ok',key);
  assert.equal(p.balance,start-item.cents);
  assert.equal(p.use(key,true),item.type!=='goods');
  assert(p.bag.size===(item.type==='goods'?1:0))
}
// Every product on the menu can be put away and restored mid-serving.
// Extra purchases sit behind the open portion. A declined animation or an
// unconfirmed beer never consumes inventory.
let tasted=0;
for(const [key,{site,item}] of PRODUCTS){
  const portions=snackFor(item)?.portions??0;
  let wallet=new Pocket({bag:{[key]:1}});
  assert.equal(wallet.left(key),portions);
  const beer=item.type==='beer';
  if(!portions){
    assert.equal(item.type,'goods');
    assert(!wallet.taste(key,true,assert.fail));
    continue
  }
  for(const left of [-1,'1',0,{},false,NaN,1.2,portions,portions+1]){
    const edited=new Pocket({bag:{[key]:1},opened:{[key]:left,'bad-id':1}});
    assert.deepEqual(edited,wallet)
  }
  for(let serving=1;serving<=2;serving++){
    for(let n=portions;n>0;n--){
      const before=wallet.save();
      assert.equal(wallet.left(key),n);
      if(beer)assert(!wallet.taste(key,false,assert.fail));
      assert(!wallet.taste(key,true,()=>false));
      assert.deepEqual(wallet.save(),before);
      assert(wallet.taste(key,beer,final=>{assert.equal(final,n===1);return true}));
      tasted++;
      if(serving===1&&n===portions)assert.equal(wallet.purchase(new Map([[key,1]]),site,true),'ok');
      const again=new Pocket(JSON.parse(JSON.stringify(wallet.save())));
      assert.deepEqual(again,wallet);
      wallet=again;
      assert.equal(wallet.left(key),n-1||(serving===1?portions:0))
    }
  }
  assert(!wallet.taste(key,true,assert.fail));
  assert.equal(wallet.bag.size+wallet.opened.size,0)
}
const mixed=new Pocket({bag:{'brats/curds':1,'brats/tourist':2}});
for(const key of ['brats/curds','brats/tourist','brats/curds']){
  assert(mixed.taste(key,true,()=>true))
}
assert.equal(mixed.left('brats/curds'),snackFor('brats/curds').portions-2);
assert.equal(mixed.left('brats/tourist'),snackFor('brats/tourist').portions-1);
assert(!new Pocket({opened:mixed.save().opened}).opened.size);
console.log(tasted+' bites and sips across stacked servings survived save/restore.');
console.log('All '+PRODUCTS.size+' products validated with store distance, balance, packing, use and reloading.');
