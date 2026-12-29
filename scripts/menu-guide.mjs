// Regenerate the offline menu notes using the same prices as the checkout.
import {readFileSync,writeFileSync} from 'node:fs';
import {deepStrictEqual,strictEqual} from 'node:assert';
import {VENUES,PRODUCTS} from '../src/dining.js';
import {dollars} from '../src/pocket.js';

const sources={
  "brat-stand": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/the-brat-stand) · [Stand history](https://terraceviews.org/terrace-food-options-expand-with-the-opening-of-the-gazebo-and-brat-stand/) · [Terrace picks](https://terraceviews.org/scoop-on-dining/) · [Staff tips](https://terraceviews.org/staff-picks-for-lakefront-dining/)",
    "Two brat options, the seasonal grill and lemonade. Corn comes from an earlier menu."
  ],
  "rathskeller": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/der-rathskeller) · [Seasonal options](https://terraceviews.org/cozy-eats-and-bevs/)",
    "Curds with Rath sauce, burgers, fries and soup beneath the arches."
  ],
  "stiftskeller": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/der-stiftskeller) · [2011 tap list](https://terraceviews.org/the-return-of-seasonal-terrace-beer/)",
    "The tap rotates. The Fat Squirrel listing is an archive selection."
  ],
  "lakeview-lounge": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/lakeview-lounge) · [Staff tips](https://terraceviews.org/staff-picks-for-lakefront-dining/)",
    "The game serves the Friday fish fry throughout the day."
  ],
  "daily-scoop": [
    "[Memorial Union](https://union.wisc.edu/dine/find-food-and-drink/daily-scoop-in-memorial-union)",
    "Sundae and scoop prices use the Memorial Union menu."
  ],
  "peets": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/peets-coffee-and-tea)",
    "Use the listed base serving for each order."
  ],
  "strada": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/strada) · [Past specials](https://terraceviews.org/cozy-eats-and-bevs/)",
    "Nonna’s special comes from a past season."
  ],
  "bbq-stand": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/bbq-stand) · [Past favorites](https://terraceviews.org/scoop-on-dining/)",
    "Recorded summer items remain available in this version of October."
  ],
  "open-book": [
    "[UW Libraries café](https://union.wisc.edu/dine/find-food-and-drink/open-book-cafe)",
    "Hot drinks at College Library."
  ],
  "babcock-dairy": [
    "[Flavors](https://babcockdairystore.wisc.edu/ice-cream/ice-cream-flavors-scoops/) · [Desserts](https://babcockdairystore.wisc.edu/ice-cream/ice-cream-treats/) · [Pumpkin Pie](https://babcockdairystore.wisc.edu/product/pumpkin-pie-ice-cream/) · [Badger Blast](https://babcockdairystore.wisc.edu/product/badger-blast-ice-cream/) · [Orange Custard](https://babcockdairystore.wisc.edu/product/orange-custard-chocolate-chip-ice-cream/) · [Brownie Boat](https://babcockdairystore.wisc.edu/product/brownie-boat/)",
    "The scoops use the Regular option. Flavors vary by season and availability."
  ],
  "sett-pub": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/the-sett) · [Staff picks](https://terraceviews.org/march-madness-menu-writer-picks/)",
    "Chicken tenders, pub food and draft beer."
  ],
  "prairie-fire": [
    "[Union](https://union.wisc.edu/dine/find-food-and-drink/prairie-fire) · [Seasonal menu](https://terraceviews.org/cozy-eats-and-bevs/)",
    "Use the 2023 pumpkin latte as a fall special."
  ],
  "daily-scoop-south": [
    "[Union South](https://union.wisc.edu/dine/find-food-and-drink/daily-scoop-in-union-south)",
    "The Union South counter has its own sizes and prices."
  ],
  "brats": [
    "[Food](https://statestreetbrats.com/menu/food-menu/) · [Bar](https://statestreetbrats.com/menu/bar-menu/)",
    "The soda option deducts the published $3 from the Tourist Special. The flight has four 5 oz pours."
  ],
  "canes": [
    "[Madison store](https://locations.raisingcanes.com/wi/madison/579-state-street) · [Menu](https://www.raisingcanes.com/menu/)",
    "The menu describes the combos. Local prices were unavailable."
  ],
  "colectivo": [
    "[State Street](https://colectivo.com/pages/state-street) · [Café menu](https://colectivo.com/pages/cafe-menus)",
    "The coffee and tea choices come from the café menu."
  ],
  "chocolate-shoppe": [
    "[Madison stores](https://chocolateshoppeicecream.com/madison-shoppes/) · [Flavors](https://chocolateshoppeicecream.com/flavors/) · [Zanzibar Chocolate](https://chocolateshoppeicecream.com/product/zanzibar-chocolate/)",
    "Use a single scoop from the flavor catalog. Daily stocks vary."
  ],
  "book-store": [
    "[Caps](https://www.uwbookstore.com/Wisconsin-Badgers/Hats/Caps-and-Visors) · [Shirts](https://www.uwbookstore.com/Wisconsin-Badgers/Mens/T-Shirts)",
    "Catalog prices for the named items. Souvenirs remain in the bag."
  ],
  "ians": [
    "[Frances Street](https://ianspizza.com/location/frances-street-madison/) · [Madison menu](https://ianspizza.com/menu/madison/)",
    "Use the first whole-pizza price for each flavor."
  ],
  "dottys": [
    "[Menu](https://dottydumplingsdowry.com/menu)",
    "Six wings, a single order of fries and the Melting Pot burger."
  ],
  "gritty": [
    "[Menu and beer list](https://www.thegritty.com/menus/)",
    "Sandwiches, Wisconsin curds and two named local beers."
  ],
  "globe": [
    "[Location](https://madisoncommons.org/restaurant-brings-global-community-to-madison/) · [Menu photos](https://www.restaurantji.com/wi/madison/the-globe-/menu/) · [Counter board](https://s7.localdatacdn.com/wi/madison/4942813/original/AuDQR7Qymh.jpg) · [Specials](https://s3.localdatacdn.com/wi/madison/4942813/original/H1OPqLM0Rg.jpg)",
    "Photographed prices for four of either dumpling, chicken noodles, pita with fries and a single samosa. Rose lassi appeared on a separate specials board."
  ],
  "fugu": [
    "[2009 opening](https://isthmus.com/food-drink/fugu-asian-fusion-now-open-in-downtown-madison/) · [Online menu](https://www.beyondmenu.com/23310/madison/fugu-asian-madison-53703.aspx)",
    "The online menu lists dan dan noodles, wontons in hot chili oil, Mao’s braised pork, Chongqing style chicken and dry braised beef. It does not list the twice-cooked fish or either drink. All prices are estimates."
  ]
};
deepStrictEqual(Object.keys(sources).sort(),VENUES.map(p=>p.id).sort());
const locations='https://map.wisc.edu/api/v1/dining_locations.geojson';
const link=p=>'https://odysa.github.io/madverse/?start='+p.id+'&mode=walk';
const listed=[...PRODUCTS.values()].filter(p=>!p.item.simulated).length;
const title=p=>'['+p.name+']('+link(p)+')';
const output=[
  '# Food and shops in Madison',
  '',
  'Press **O** to find a counter, check your bag or order at your current stop. You can also search the map for a venue or an item. The links below open the game at the corresponding entrance or service window.',
  '',
  'The game includes '+VENUES.length+' stops and '+PRODUCTS.size+' items. Of those, '+listed+' prices follow published menus or catalogs, including the posted soda adjustment at State Street Brats. The other '+(PRODUCTS.size-listed)+' are game estimates and show **Game price**. **Archive** means an earlier or seasonal item. Some summer counters remain open in the game. Hours, availability and prices can change.',
  '',
  'All purchases use play money. Nothing is sent to a store. The bag and balance are saved in this browser. Ordering or using an item marked **21+** requires a character aged 21 or older. The confirmation lasts only for the current session.',
  '',
  'Choose **Buy**, then **Bag** and **Hold**. Press **Space** or tap **Eat** or **Drink**. Every bite or sip takes one dot. You can walk, sit, visit a building or take a picture with food in hand. Some combos show the main dish. Souvenirs stay in your bag.',
  '',
  'Press **K** to put food away and **I** to reopen the bag. Taking out a fishing rod or switching to a vehicle also frees your hands. The first serving of each kind keeps its remaining portions. Extra servings wait unopened until you finish it.',
  '',
  '## Sources',
  '',
  'Campus stops use [UW dining locations]('+locations+') and mapped entrances. Counters are positioned for play. The game uses original descriptions and illustrations, with links to the publishers below.',
  '',
  '| Visit | Reference | How the game uses it |',
  '| --- | --- | --- |',
  ...VENUES.map(p=>'| '+title(p)+' | '+sources[p.id].join(' | ')+' |'),
  '',
  '## North Frances façades',
  '',
  'The upper block behind [Ian’s Pizza](https://ianspizza.com/wp-content/uploads/2020/10/Ians-Pizza_Frances_1200w-1.jpg) and [Dotty Dumpling’s Dowry](https://s6.localdatacdn.com/wi/madison/3484180/original/0k11pCPBOn.jpg) follows the setback visible in the 2017 USGS roof returns. The recesses, lamps, colors and window divisions are estimates. The two door axes use OSM shop nodes 14484286831 and 14484286833. Their names appear at the restaurant locations, slightly inside.',
  '',
  'At Nitty Gritty the [West Johnson entrance](https://s1.localdatacdn.com/wi/madison/3501462/original/2SXgZBtY8V.jpg) is set back east of the striped corner, opposite the [North Frances windows](https://s7.localdatacdn.com/wi/madison/3501462/original/V7Qsmtfpcj.jpg). The entry and summer terrace furniture are estimated from photographs. The west-side rail leaves a clear route between the shop and the tables.',
  '',
  'The game uses [original still lifes](counter-art.md) for the menus. [Three original renders](shop-windows.md) supply the bar, pizza oven and hot kitchen glimpsed through six shop windows. Orders are available at the door.',
  '',
  '## Selections',
  '',
  ...VENUES.flatMap(p=>[
    '### '+title(p),'',p.buildingName+' · '+p.address,'',
    '| Item | Price | Basis |','| --- | ---: | --- |',
    ...p.menu.map(i=>'| '+i.name+(i.type==='beer'?' (21+)':'')+' | '+dollars(i.cents)+' | '+
      (i.simulated?'Game price':'Published')+(i.archive?' · Archive':'')+' |'),''
  ]),
  'Run `node scripts/menu-guide.mjs --write` to update this guide after editing the menu.',
  ''
].join('\n');
const file=new URL('../docs/dining.md',import.meta.url);
if(process.argv.includes('--write'))writeFileSync(file,output);
else strictEqual(readFileSync(file,'utf8'),output,'Regenerate docs/dining.md');
console.log(VENUES.length+' stops, '+PRODUCTS.size+' items, '+listed+' prices based on published menus');
