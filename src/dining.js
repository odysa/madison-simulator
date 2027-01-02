// Outdoor service points use the campus's east/south metre grid. The
// map label and delivery counter need not share a coordinate. Negative
// authoring values mark simulated prices. All exposed amounts are cents.
const MU='800 Langdon St.',US='1308 W. Dayton St.';
const union='Memorial Union',terrace='Memorial Union Terrace',south='Union South';
const bite=(id,name,cents,note,type='food',archive=false)=>({
  id,name,cents:Math.abs(cents),simulated:cents<0,note,type,archive,
});
const pint=(id,name,cents,note,archive=false)=>bite(id,name,cents,note,'beer',archive);
const cup=(id,name,cents,note,archive=false)=>bite(id,name,cents,note,'drink',archive);
const goods=(id,name,cents,note)=>bite(id,name,cents,note,'goods');
const archive=(id,name,cents,note)=>bite(id,name,cents,note,'food',true);
function site(id,name,building,address,icon,art,point,focus,note,aliases,menu){
  const [x,z,yaw,pitch=-4]=point,[labelX,labelZ]=focus;
  const shop=menu.every(p=>p.type==='goods');
  const category=shop?'shop':'food';
  const search=[...aliases,...new Set(menu.map(p=>p.name)),building];
  if(menu.some(p=>p.type==='beer'))search.push('beer','tap beer','pub');
  if(menu.some(p=>p.type==='drink'))search.push('drinks');
  for(const p of menu)p.key=id+'/'+p.id;
  return {id,name,shortName:name,buildingName:building,category,address,aliases:search,
    icon,art,note,menu,x,z,yaw,pitch,radius:2.45,labelX,labelZ}
}
export const VENUES=[
  site('brat-stand','The Brat Stand',terrace,MU,'Sandwich','brat',
    [10.69,19.84,270.52,-6],[6.7,23.1],
    'The west grill on the Terrace. The stand stays open for this warm October day.',
    ['bratwurst','grill','lemonade'],[
      bite('brat','Grilled bratwurst',-775,'A Wisconsin brat off the grill in a soft roll.'),
      bite('plant','Plant-based brat',-795,'The Terrace’s meatless take on a cookout favorite.'),
      bite('burger','Hamburger',-850,'Hot off the grill.'),
      archive('corn','Corn on the cob',-350,'From the Terrace’s reopening menu.'),
      cup('strawberry','Terrace Strawberry Lemonade',-425,'A sparkling, alcohol-free Madison lemonade.'),
      pint('draft','Wisconsin draft beer',-675,'The grill’s rotating tap, served in a cup.'),
    ]),
  site('rathskeller','Der Rathskeller',union,MU,'Utensils','curds',
    [25.48,60.01,183.15,4],[14.8,75],
    'Wisconsin pub food beneath the arches. Look for the Rathskeller sign facing the Terrace.',
    ['the rat','der rath','beer hall','fried cheese curds','Rath sauce'],[
      bite('curds','Wisconsin cheese curds',-925,'Deep-fried cheese curds with Rath sauce.'),
      bite('burger','Pub burger',-1050,'A burger from the Rathskeller grill.'),
      bite('fries','French fries',-375,'A hot basket for the table.'),
      bite('soup','House-made soup',-510,'The kitchen’s soup of the day.'),
    ]),
  site('stiftskeller','Der Stiftskeller',union,MU,'Beer','beer',
    [1.15,62.56,91.5,4],[-5.5,71],
    'Beside Der Rathskeller, the beer hall offers a rotating tap. The archive pick recalls a past Terrace season.',
    ['stift','bierhaus','Wisconsin beer','Fat Squirrel','New Glarus'],[
      pint('tap','Wisconsin tap beer',-650,'A local pour from the changing beer list.'),
      pint('squirrel','New Glarus Fat Squirrel',-725,'Nut brown ale from the Terrace’s 2011 tap list.',true),
      cup('soda','Fountain soda',-275,'A cold, alcohol-free option.'),
    ]),
  site('lakeview-lounge','Lakeview Lounge',union,MU,'Utensils','fish',
    [40.31,39.62,180.98,4],[50.6,43.6],
    'The Terrace doors lead to the Friday fish fry. The game keeps this special available all day.',
    ['fish fry','cod','Friday','draft'],[
      bite('cod','Friday fish fry',-1695,'Battered cod, slaw, crinkle-cut fries, rye roll, lemon and tartar sauce.'),
      bite('hash','Fish fry with cheesy hashbrowns',-1695,'Swap the fries for cheesy potatoes.'),
      pint('draft','Local tap beer',-675,'A Wisconsin draft from the lounge’s rotating selection.'),
    ]),
  site('daily-scoop','Daily Scoop',union,MU,'IceCreamBowl','cream',
    [69.86,74.33,271.07],[55,76],
    'Babcock Dairy ice cream inside Memorial Union. The two campus Scoop counters have different prices.',
    ['ice cream','Babcock','sundae','dairy'],[
      bite('one','Single scoop',475,'One scoop in a wafer cone.'),
      bite('two','Double scoop',625,'Two scoops in a dish.'),
      bite('turtle','Double Turtle sundae',800,'Two scoops, caramel, hot fudge, peanuts, cream and a cherry.'),
      cup('float','Root beer float',675,'Ice cream in root beer. Alcohol-free.'),
    ]),
  site('peets','Peet’s Coffee',union,MU,'Coffee','coffee',
    [69.59,89.62,271.07],[61.1,89.3],
    'Coffee and sandwiches by the east entrance on the Langdon side of the Union.',
    ['Peets','cappuccino','bagel','coffee shop','breakfast'],[
      cup('havana','Havana cappuccino',570,'12 oz, served hot.'),
      cup('coffee','Drip coffee',340,'Freshly brewed, 12 oz.'),
      bite('bagel','Bacon, egg & cheese bagel',520,'Breakfast on an everything bagel.'),
      bite('pesto','Chicken pesto panini',635,'Chicken, basil pesto, peppers and Jack on multigrain.'),
    ]),
  site('strada','Strada',union,MU,'Pizza','pizza',
    [40.32,38.96,180.98],[38.4,70.2],
    'Find hearth-fired pies and pasta through the center Terrace doors.',
    ['pizza','Italian','pasta','mac and cheese'],[
      bite('pizza','Hearth-fired pizza',-1195,'A house pizza from the hot hearth.'),
      archive('nonna','Nonna’s pulled pork mac & cheese',-1095,'A fall favorite from the Union’s 2023 menu.'),
    ]),
  site('bbq-stand','BBQ Stand',terrace,MU,'Sandwich','smoke',
    [62.55,16.96,356.33,-6],[62.27,12.37],
    'This seasonal counter is open in the game with a selection from the summer menu.',
    ['smokehouse','bbq','KC','barbecue','mac and cheese'],[
      archive('kc','KC smoked pork sandwich',-1150,'A slow-smoked pork sandwich by the water.'),
      archive('mac','BBQ chicken mac & cheese',-1100,'A bowl of macaroni with BBQ sauce and chicken.'),
      archive('nachos','BBQ nachos',-925,'Crisp tortilla chips from the BBQ stand.'),
    ]),
  site('open-book','Open Book Café','College Library','600 N. Park St.','Coffee','coffee',
    [-104.4344,41.03968,1.071431,2],[-82.6,32.3],
    'Stop at the first floor of Helen C. White Hall for a warm drink before studying.',
    ['College Library','Helen C White','cider','coffee shop','tea'],[
      cup('cider','Hot apple cider',325,'Small, served hot. Alcohol-free.'),
      cup('chai','Chai latte',545,'Small, spiced tea with milk.'),
      cup('coffee','Coffee',325,'A small cup of regular coffee.'),
    ]),
  {...site('babcock-dairy','Babcock Dairy Store','Babcock Hall','1605 Linden Dr.','IceCreamBowl','cream',
    [-1117.51,219.03,180.8,8.3],[-1121.9,227.3],
    'Campus-made ice cream on Linden Drive. Pumpkin Pie is a rotating feature flavor.',
    ['ice cream','Badger Blast','Babcock Dairy','pumpkin pie'],[
      bite('pie','Pumpkin Pie ice cream',640,'A regular dish of the featured fall flavor.'),
      bite('blast','Badger Blast',640,'A regular serving from the super premium line.'),
      bite('orange','Orange Custard Chocolate Chip',640,'Regular size, with chocolate flakes in orange custard.'),
      bite('brownie','Brownie Boat',1049,'A brownie and ice cream treat from the Dairy Store.'),
    ]),reach:7.42},
  site('sett-pub','The Sett Pub',south,US,'Utensils','chicken',
    [-617.38,553.82,205.13],[-628.7,613.5],
    'Enter Union South from the northeast. The menu draws on the Union’s own game-day picks.',
    ['the sett','chicken tenders','fried chicken','tender basket','fries','cheese curds'],[
      bite('three','Chicken tender basket · 3 pieces',-895,'Southern-style fried chicken with dipping sauce.'),
      bite('five','Chicken tender basket · 5 pieces',-1195,'The larger basket with dipping sauce.'),
      bite('burger','Wisconsin burger',-1295,'Beef, provolone, fried cheese curds and garlic Parmesan sauce.'),
      bite('tots','Beer-battered tater tots',-525,'Crisp potato bites for the table.'),
      pint('tap','House draft beer',-625,'A pour from the changing tap list.'),
    ]),
  site('prairie-fire','Prairie Fire Coffeehouse',south,US,'Coffee','coffee',
    [-678.7,525.6,205.1],[-678.5,550.4],
    'Coffee and tea in Union South near the west end of the building.',
    ['latte','coffee shop','tea','pumpkin'],[
      cup('pumpkin','Pumpkin latte',-545,'A fall coffee from the Union’s 2023 seasonal list.',true),
      cup('coffee','Coffee',-345,'A hot cup for a walk through campus.'),
      cup('tea','Tea',-315,'Hot tea from the coffee counter.'),
    ]),
  site('daily-scoop-south','Daily Scoop at Union South',south,US,'IceCreamBowl','cream',
    [-607.65,581.3,269.4],[-627.8,585.2],
    'The Union South ice cream stop on the Orchard Street side.',
    ['ice cream','Babcock','milkshake'],[
      bite('one','Single scoop',498,'One scoop in a wafer cone.'),
      bite('two','Double scoop',640,'Two scoops in a dish.'),
      bite('sundae','Hot fudge sundae',877,'Two scoops with hot fudge, brownie pieces, whipped cream and a cherry.'),
      cup('float','Root beer float',853,'Soda with ice cream. Alcohol-free.'),
    ]),
  site('brats','State Street Brats','State Street','603 State St.','Beer','brat',
    [324.86,242.88,181.04],[324.83,245],
    'A State Street fixture since 1953. Look for the red brat and Wisconsin curds at the counter.',
    ['bratwurst','fried chicken','tenders','Spotted Cow','cheese curds','beer flight'],[
      bite('red','Red Brat',700,'A smoked beef and pork brat, split and charred.'),
      bite('tenders','Chicken tenders & waffle fries',1300,'Four tenders, seasoned waffle fries and ranch.'),
      bite('curds','Wisconsin cheese curds',1500,'Fried yellow cheddar curds with ranch.'),
      bite('soft','Tourist Special with soda',2200,'Red Brat and cheese curds, with the $3 soda swap.'),
      pint('tourist','Tourist Special',2500,'Red Brat, cheese curds and a Spotted Cow.'),
      pint('flight','New Glarus beer flight',1700,'A tasting of four 5 oz pours.'),
    ]),
  site('a8','A8 China','University Avenue','608 University Ave.','Utensils','dumplings',
    [304.28,408.7,2.64,-3],[304.42,405.67],
    'Chinese rice dishes across from the university classrooms.',
    ['A8','A 8','610 University Ave','煲仔饭','盐水鸡','茄子牛肉','牛肉茄子','claypot rice'],[
      bite('clay','煲仔饭 · Clay pot rice',-1395,'Rice with sausage, greens and a crisp golden crust.'),
      bite('salt','盐水鸡 · Salted chicken',-1295,'Brined chicken slices with rice and scallions.'),
      bite('beef','茄子牛肉 · Eggplant and beef',-1495,'Sliced beef and tender eggplant in garlic sauce over rice.'),
    ]),
  site('brunch-club','Bassett Street Brunch Club','Hampton Inn & Suites','444 W. Johnson St.','Coffee','coffee',
    [530.64,507.89,316.37,0],[528.9,506.05],
    'All-day brunch on the corner of Bassett and West Johnson.',
    ['brunch club','Bassett St Brunch Club','brunch','cold brew'],[
      bite('breakfast','Breakfast Bowl',1300,'Brown rice, black beans, scrambled eggs, queso fresco, scallion, avocado and tortilla strips.'),
      bite('nashville','Nashville Hot Chicken Sandwich',1500,'Buttermilk fried chicken, slaw, pickles, cheese and hot honey on brioche.'),
      cup('brew','Cold Brew',500,'Colectivo cold brew on draft.'),
    ]),
  site('hkstation','Hong Kong Station','Regent Street','1441 Regent St.','Utensils','dumplings',
    [-875.85,1031.4,180,-3],[-875.85,1033.3],
    'Find the maroon awning on Regent Street for rice plates and noodles.',
    ['HK Station','hkstation','四拼饭','香港站','four roast rice','si pin fan'],[
      bite('four','四拼饭 · Four-roast rice',-1695,'Char siu, roast duck, crispy pork and soy chicken on rice.'),
      bite('noodles','Hot and sour noodles',-1295,'Noodles in a tangy chili broth.'),
    ]),
  site('canes','Raising Cane’s','State Street','579 State St.','Utensils','chicken',
    [363.4,243.65,180.3],[363.4,246],
    'Chicken fingers, crinkle-cut fries and Texas toast a few doors down from Colectivo.',
    ['canes','rising canes','raising canes','fried chicken','chicken tenders','fingers','box combo'],[
      bite('box','The Box Combo',-1295,'Four chicken fingers, fries, sauce, slaw, Texas toast and a drink.'),
      bite('caniac','The Caniac Combo',-1795,'Six chicken fingers, fries, two sauces, slaw, Texas toast and a large drink.'),
      bite('three','The 3 Finger Combo',-1045,'Three fingers with fries, sauce, toast and a drink.'),
      bite('sandwich','The Sandwich Combo',-1145,'Three chicken fingers, lettuce and sauce on a toasted bun, fries and a drink.'),
      cup('lemonade','Lemonade',-295,'A cup of cold lemonade.'),
    ]),
  site('colectivo','Colectivo Coffee','State Street','583 State St.','Coffee','coffee',
    [355.34,241.22,180.84,5],[355.29,245],
    'A State Street coffee break with Colectivo’s own espresso blend.',
    ['coffee shop','Toro','tea'],[
      cup('espresso','Espresso Toro',-325,'A shot of Colectivo’s signature blend.'),
      cup('latte','Caffè latte',-495,'Toro espresso with steamed milk.'),
      cup('tea','Steven Smith tea',-365,'Hot tea at the café.'),
    ]),
  site('chocolate-shoppe','Chocolate Shoppe Ice Cream','State Street','468 State St.','IceCreamBowl','cream',
    [562.09,231.52,.25],[562.09,229],
    'A local scoop shop on the north side of State. The flavor selection changes.',
    ['ice cream','Zanzibar','vanilla','Chocolate Shop'],[
      bite('zanzibar','Zanzibar Chocolate',-525,'A rich chocolate scoop made with three cocoas.'),
      bite('vanilla','Old Fashioned Vanilla',-525,'One scoop of a classic vanilla.'),
      bite('turtle','Turtle',-525,'A scoop from the Madison flavor list.'),
    ]),
  site('book-store','University Book Store','Library Mall','711 State St.','ShoppingBag','store',
    [200.68,240.56,181.04],[200.65,243],
    'Bring home a Wisconsin souvenir from the campus end of State Street. Purchases stay in your bag.',
    ['bookstore','Badgers','shirts','souvenirs','clothes','Wisconsin','cap','hat'],[
      goods('diamond','Wisconsin Diamond Hat',3599,'Red and cream cap from Wisconsin Design Team.'),
      goods('performance','Lambeau Field Collection hat',3800,'Under Armour performance cap in red.'),
      goods('tee','University of Wisconsin T-shirt',3499,'Red tri-blend tee by League.'),
    ]),
  site('ians','Ian’s Pizza','North Frances Street','319 N. Frances St.','Pizza','pizza',
    [344.88,459.26,91.08,10],[350.8,454.9],
    'Find the campus pizza shop north of Dotty’s. Prices here use the smallest whole pizza on the menu.',
    ['Ians','mac and cheese','macaroni','mac n cheese','buffalo'],[
      bite('mac','Mac n’ Cheese pizza',1250,'Cream sauce with mozzarella, macaroni and cheddar.'),
      bite('buffalo','Buffalo Chicken pizza',1500,'Chicken, mozzarella, Buffalo sauce and blue cheese.'),
      bite('spinach','Spinach Feta Pesto pizza',1650,'Pesto, sautéed greens, mozzarella and feta.'),
    ]),
  site('dottys','Dotty Dumpling’s Dowry','North Frances Street','317 N. Frances St.','Utensils','burger',
    [344.83,461.76,91.08,9],[350,464.24],
    'A burger and wings stop next door to Ian’s on North Frances.',
    ['dottys','burger','fried chicken','hot wings','fries'],[
      bite('melting','Melting Pot',1850,'Cheddar, Swiss, provolone, bacon and English garlic sauce on a burger.'),
      bite('wings','Chicken wings · 6 pieces',1595,'Buffalo wings, celery and a blue cheese or ranch dip.'),
      bite('fries','Single French fries',450,'A side of classic fries.'),
    ]),
  site('gritty','Nitty Gritty','North Frances Street','223 N. Frances St.','Sandwich','burger',
    [360.63,561.6,181.27,8],[349.3,565.5],
    'Burgers, Nashville hot chicken and local tap beer. Use the entrance on West Johnson.',
    ['fried chicken','Spotted Cow','New Glarus','Gritty Gold','pilsner','burger'],[
      bite('hot','Nashville Hot Fried Chicken Sandwich',-1495,'Hot-rub chicken breast, pickles, lettuce and mayo on brioche.'),
      bite('burger','Gritty Burger',-1350,'Six ounces of ground chuck on honey wheat with Gritty sauce.'),
      bite('curds','White cheddar cheese curds',-1095,'Fried curds with Gritty sauce.'),
      pint('gold','Hop Haus Gritty Gold',-695,'A German-style pilsner from Fitchburg.'),
      pint('cow','New Glarus Spotted Cow',-675,'Wisconsin farmhouse ale.'),
    ]),
  site('globe','The Globe','North Henry Street','309 N. Henry St.','Utensils','dumplings',
    [795.14,210.27,47.3,2],[799,207],
    'Tibetan dumplings and noodles right off State Street, at Ovation 309.',
    ['momo','momos','vegetarian','samosa','Korean BBQ','lassi','Ovation 309'],[
      bite('chicken','Chicken Tibetan dumplings · 4',600,'Ground chicken, cabbage, onion, scallion and cilantro.'),
      bite('vegetarian','Vegetarian Tibetan dumplings · 4',500,'Soya, cabbage, onion, scallion and cilantro.'),
      bite('noodles','Korean BBQ noodles with chicken',1500,'A plate of Korean barbecue noodles with chicken.'),
      bite('pita','Spicy chicken pita with fries',1200,'Shredded chicken with remoulade and vegetables in a pita.'),
      bite('samosa','Samosa',400,'One crisp pastry filled with potatoes, peas and cilantro.'),
      cup('lassi','Rose lassi',400,'A rose-flavored yogurt drink from the handwritten specials board.',true),
    ]),
  site('fugu','Fugu Asian Fusion','West Gilman Street','411 W. Gilman St.','Utensils','dumplings',
    [506.645,276.451,136.02,2],[516.5,288.1],
    'Beloved UW-Madison Sichuan and Asian fusion spot just off State Street. Step inside for booths, hot pots and late-night favorites.',
    ['Fugu','Sichuan','Szechuan','Chinese','dry pot','hot pot','spicy fish','Gilman','Chongqing','Dan Dan','wontons','Maos Braised Pork'],[
      bite('dry-pot','Dry Hot Pot Beef',-1695,'Wok-charred Sichuan dry pot with beef, garlic, dried chilies and numbing peppercorns.'),
      bite('spicy-fish','Twice-Cooked Spicy Fish',-1795,'Tender fish fillets flash-fried and tossed in blazing Sichuan chili sauce and scallions.'),
      bite('braised-pork','Mao’s Braised Pork',-1595,'Melt-in-your-mouth caramelized pork belly in a rich savory-sweet house glaze.'),
      bite('chongqing-chicken','Chongqing Spicy Chicken',-1550,'Crispy bite-sized chicken buried in fragrant dried red chilies and Sichuan peppercorns.'),
      bite('wontons','Wontons in Red Chili Oil',-895,'Delicate pork wontons bathed in aromatic Sichuan chili oil and sweet soy.'),
      bite('dandan','Sichuan Dan Dan Noodles',-1095,'Savory sesame-chili noodles topped with minced pork, preserved greens and scallions.'),
      pint('tsingtao','Tsingtao Beer',-550,'Crisp Chinese lager served cold alongside spicy Sichuan dishes.'),
      cup('jasmine-tea','Jasmine Iced Tea',-375,'Chilled fragrant jasmine tea to cool down the mala heat.'),
    ]),
];
export const PRODUCTS=new Map(VENUES.flatMap(site=>site.menu.map(item=>[item.key,{site,item}])));
export const VENUE_BY_ID=new Map(VENUES.map(shop=>[shop.id,shop]));
