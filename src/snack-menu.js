// Kept free of visual dependencies so the bag can count servings before
// Three or any food assets load. Portions are game actions per purchase.
// For a combination meal, hold one characteristic part at a time.
const servings=new Map();
function menu(site,rows){
  for(const [id,kind,flavor,portions] of rows){
    const key=site+'/'+id;
    const drink=kind==='beer'||kind==='cold'||kind==='coffee';
    servings.set(key,Object.freeze({key,kind,flavor,portions,action:drink?'Drink':'Eat'}))
  }
}
menu('brat-stand',[
  ['brat','brat','grill',3],['plant','brat','garden',3],['burger','burger','classic',3],
  ['corn','corn','butter',3],['strawberry','cold','strawberry',4],['draft','beer','gold',4]
]);
menu('rathskeller',[
  ['curds','basket','curds',3],['burger','burger','pub',3],
  ['fries','basket','fries',3],['soup','bowl','soup',3]
]);
menu('stiftskeller',[
  ['tap','beer','amber',4],['squirrel','beer','brown',4],['soda','cold','cola',4]
]);
menu('lakeview-lounge',[
  ['cod','tender','cod',3],['hash','tender','hash',3],['draft','beer','amber',4]
]);
menu('daily-scoop',[
  ['one','cone','vanilla',2],['two','cream','double',3],
  ['turtle','cream','turtle',4],['float','cold','float',4]
]);
menu('peets',[
  ['havana','coffee','cappuccino',3],['coffee','coffee','drip',3],
  ['bagel','burger','bagel',3],['pesto','burger','panini',3]
]);
menu('strada',[['pizza','pizza','hearth',4],['nonna','bowl','pork',4]]);
menu('bbq-stand',[
  ['kc','burger','pork',3],['mac','bowl','chicken',4],['nachos','basket','nachos',3]
]);
menu('open-book',[
  ['cider','coffee','cider',3],['chai','coffee','chai',3],['coffee','coffee','drip',3]
]);
menu('babcock-dairy',[
  ['pie','cream','pumpkin',3],['blast','cream','blast',3],
  ['orange','cream','orange',3],['brownie','cream','brownie',4]
]);
menu('sett-pub',[
  ['three','tender','southern',3],['five','tender','southern',5],
  ['burger','burger','wisconsin',4],['tots','basket','tots',3],['tap','beer','amber',4]
]);
menu('prairie-fire',[
  ['pumpkin','coffee','pumpkin',3],['coffee','coffee','drip',3],['tea','coffee','tea',3]
]);
menu('daily-scoop-south',[
  ['one','cone','strawberry',2],['two','cream','double',3],
  ['sundae','cream','fudge',4],['float','cold','float',4]
]);
menu('brats',[
  ['red','brat','red',3],['tenders','tender','waffle',4],['curds','basket','curds',3],
  ['soft','brat','red',4],['tourist','beer','farmhouse',4],['flight','beer','flight',4]
]);
menu('a8',[['clay','bowl','clay',4],['salt','bowl','salt',4],['beef','bowl','eggplant',4]]);
menu('brunch-club',[
  ['breakfast','bowl','breakfast',4],['nashville','burger','chicken',3],['brew','cold','cold-brew',4]
]);
menu('hkstation',[['four','bowl','four-roast',4],['noodles','bowl','noodles',4]]);
menu('canes',[
  ['caniac','tender','crinkle',6],
  ['box','tender','crinkle',4],['three','tender','crinkle',3],
  ['sandwich','burger','chicken',3],['lemonade','cold','lemon',4]
]);
menu('colectivo',[
  ['espresso','coffee','espresso',1],['latte','coffee','latte',3],['tea','coffee','tea',3]
]);
menu('chocolate-shoppe',[
  ['zanzibar','cone','cocoa',2],['vanilla','cone','vanilla',2],['turtle','cone','turtle',2]
]);
menu('ians',[
  ['mac','pizza','mac',4],['buffalo','pizza','buffalo',4],['spinach','pizza','spinach',4]
]);
menu('dottys',[
  ['melting','burger','melt',4],['wings','tender','wing',6],['fries','basket','fries',3]
]);
menu('gritty',[
  ['hot','burger','hot',3],['burger','burger','classic',3],['curds','basket','white',3],
  ['gold','beer','pilsner',4],['cow','beer','farmhouse',4]
]);
menu('globe',[
  ['chicken','bowl','momo',4],['vegetarian','bowl','vegetable',4],['noodles','bowl','noodles',4],
  ['pita','brat','pita',3],['samosa','tender','samosa',2],['lassi','cold','rose',3]
]);
menu('fugu',[
  ['dry-pot','bowl','noodles',4],['spicy-fish','bowl','noodles',4],['braised-pork','bowl','pork',4],
  ['chongqing-chicken','tender','wing',4],['wontons','bowl','momo',4],['dandan','bowl','noodles',4],
  ['tsingtao','beer','gold',4],['jasmine-tea','cold','lemon',4]
]);

export function snackFor(item){
  if(item?.type==='goods')return null;
  return servings.get(typeof item==='string'?item:item?.key)??null
}
