/** What each shop at Hilldale looks like: its wall, its sign and its window.
 * The fronts on Price Place follow street level photographs of June 2025,
 * see tests/hilldale-references.md. Where the map and the photographs name
 * different shops, the photographs win. A row has
 *   text, type   the lettering and its face, tracking, slant and height
 *   mark         [figure, tint, side] beside, above or instead of the text
 *   wall         [tile, tint], and `pier`, `base`, `upper` where they differ
 *   band         color of a board behind the sign, `high` its height
 *   ink          color of the letters, `lit` when they glow
 *   awning       [tint, second stripe], or `canopy` for a flat one
 *   frame, show  color of the window bars, kind of display
 *   draw         a front of its own, from hilldale-stores.js */
import {STREET_BRICK as B,CUT_STONE as S,ENAMEL,PANELS as P,SIDING} from './landmark-surfaces.js';
import * as mark from './hilldale-marks.js';
import {apple,lululemon,surLaTable,bean,bartaco} from './hilldale-stores.js';

export const red=0x8c4b38,brown=0x6c4a3c,tan=0xb08e6c,buff=0xc2ab8a,cream=0xe3dbc8,white=0xeae7df,grey=0x9a9b98,
  charcoal=0x3a3d40,ink=0x24272a,limestone=0xd0c6b2,ivory=0xf6f1e6;
const split=[S,0xc4ab85],maroon=0x5c3036,navy=0x26324a,black=0x1f2123;
const light={face:'light'},sans={face:'sans'},bold={face:'bold'},serif={face:'serif'},script={face:'script'};
const wide=(type,track)=>({...type,track});
// Cream panels over piers of tan split stone line The Plaza.
const plaza={wall:[ENAMEL,0xe4d5b8],pier:split};

export const tenants={
  // West side of Price Place, north to south.
  bluemercury:{text:'bluemercury',type:light,wall:[P,white],ink:0x3b3f8f,awning:[navy],frame:0xe9e9e6,show:'beauty',h:.56},
  'J.McLaughlin':{text:'J.McLaughlin',type:serif,wall:split,ink:0x2b4f9a,awning:[0x2a4fa3],frame:0xf1efe8,base:[ENAMEL,0xf1efe8],show:'clothes',h:.52,cols:4},
  UNTUCKit:{text:'UNTUCKit',type:bold,wall:split,ink:navy,mark:[mark.triangle,0xc8342f,'right'],frame:0x3f352c,show:'mens',h:.5},
  'title nine':{text:'title nine',type:serif,wall:split,ink:0x2c2a28,frame:0x3f352c,show:'clothes',h:.56,num:'472'},
  'Kendra Scott':{text:'KENDRA SCOTT',type:wide(serif,70),wall:split,ink:0xc89b3c,frame:0xd9b44a,show:'jewels',h:.42,blade:0xe2c045},
  Bartaco:{text:'bartaco',type:bold,draw:()=>bartaco,wall:[SIDING,0xa9aaa5]},
  'The University Book Store':{text:'UNIVERSITY BOOK STORE',type:bold,wall:[ENAMEL,white],ink:0xb01f2a,frame:black,show:'books',h:.42},
  'Apple Store, Hilldale':{text:'Apple',wall:[B,0xd8d4ca],draw:()=>apple},
  'L.L.Bean':{text:'L.L.Bean',type:serif,draw:()=>bean,wall:[P,0x26282a]},
  // East side of Price Place.
  'North Italia':{text:'NORTH ITALIA',type:wide(bold,30),wall:[P,0xe9e7e0],ink:0x2a2725,band:0,frame:0x2c3036,base:[P,0xe4e2da],show:'cafe',h:.46,cols:3,lamps:true},
  Evereve:{text:'EVEREVE',type:{...light,slant:.1},wall:[B,0x2f3b55],ink:0xf2efe8,awning:[black],frame:black,show:'clothes',h:.62},
  Anthropologie:{text:'ANTHROPOLOGIE',type:wide(serif,110),wall:[B,0xd9c9a6],pier:[B,0xa9553a],band:0xefece4,ink:0x3b372f,frame:0x2b2b2a,show:'clothes',h:.4,seed:2},
  Indochino:{text:'INDOCHINO',type:wide(sans,60),wall:[B,0x8d8f8e],band:black,ink:ivory,frame:black,show:'mens',h:.42,blade:black},
  Lululemon:{text:'lululemon',type:bold,wall:[ENAMEL,0x53555a],draw:e=>lululemon(e.len>4&&e.len<6,e.len>6)},
  "Levi's":{text:"Levi's",type:bold,wall:[B,0x4b4b4d],band:black,mark:[mark.batwing,0xc41230,'over'],ink:0xffffff,frame:black,base:[S,0x3c2f29],show:'mens',h:.34,high:1.15},
  Twigs:{text:'twigs',type:serif,wall:[B,0x54565a],band:0xf0eee7,ink:0x2c2b2a,frame:black,show:'clothes',h:.5,lamps:true,seed:1},
  'Ulla Eyewear':{text:'ULLA',sub:'EYEWEAR',type:wide(sans,160),wall:[B,0xe6e3da],ink:0x2b2c2e,awning:[0x35373a],frame:0x35373a,show:'glasses',h:.42,high:1.05},
  'Shake Shack':{text:'SHAKE SHACK',type:wide(sans,90),wall:[B,0x4a4c4e],mark:[mark.burger,0x62b146,'left'],ink:0xfdfdf8,lit:true,canopy:0x8b8f92,frame:black,show:'cafe',h:.46},
  'Chocolate Shoppe':{text:'Chocolate',sub:'Shoppe',type:serif,wall:[P,0x55504d],pier:[B,0xa98765],mark:[mark.oval,0xe58bab,'behind'],ink:0x4a2a22,awning:[0xe08fae],frame:0x3b302c,show:'cafe',h:.5,high:1.25},
  Bambu:{text:'BAMBU',type:serif,wall:[B,0x9b4f3b],pier:[B,0xb06a45],mark:[mark.oval,0x5d2040,'behind'],ink:ivory,frame:black,show:'cafe',h:.42,high:1.15,cols:3},
  'Sushi Muramoto':{text:'MURAMOTO',type:wide(bold,20),wall:[ENAMEL,0x8f8768],board:[SIDING,0x8a7762],band:black,ink:ivory,awning:[black],frame:0x6b513a,show:'cafe',h:.34},
  FreshFin:{text:'FreshFin',type:serif,wall:[B,0xe9e6dd],band:0x56697a,ink:ivory,mark:[mark.bowl,0x66b7d6,'right'],frame:0x45525e,show:'cafe',h:.42},
  dumplinghaus:{text:'dumplinghaus',type:sans,wall:[B,0xe9e6dd],band:0x3c4a57,ink:0xff5a41,lit:true,awning:[0xa0452d],frame:0x45525e,show:'cafe',h:.48},
  'Smile Doctors Braces':{text:'Smile Doctors',type:sans,wall:[P,0x8f9294],pier:[B,0xa9553a],mark:[mark.heart,0xd23a3a,'left'],ink:ivory,frame:charcoal,show:'frosted',h:.34},
  '[solidcore] Madison':{text:'[solidcore]',type:bold,wall:[P,0x56636f],ink:ivory,canopy:0xa9744f,pier:[B,red],frame:0x5d4636,show:'frosted',num:'536',h:.5},
  // North block, along Price Place and The Plaza.
  'Paper Source':{text:'PAPER  SOURCE',type:serif,wall:[B,0xe2dfd6],ink:0x45484a,mark:[mark.dragonfly,0xd65a6c,'middle'],awning:[0x55575b],frame:black,base:[S,0xb5a88f],show:'cards',h:.62,high:1},
  'Fannie May':{text:'Fannie May',type:script,wall:split,ink:0x2b2521,frame:0x3f2f28,show:'jars',h:.5},
  'White House Black Market':{text:'WHITE HOUSE | BLACK MARKET',type:wide(serif,30),wall:[P,maroon],pier:split,ink:ivory,awning:[0xf0ede4,0x24262a],frame:black,show:'clothes',h:.42,seed:5},
  Spectrum:{text:'Spectrum',type:bold,wall:[P,maroon],pier:split,ink:ivory,mark:[mark.triangle,0x3aa0d8,'right'],frame:0xe6e7e6,show:'phones',h:.5,num:'716'},
  LoveSac:{text:'LOVESAC',type:wide(bold,60),wall:[SIDING,0x77706a],ink:ivory,frame:0x6f9fb0,show:'sofa',h:.5},
  'Sur La Table':{text:'Sur la table',type:script,wall:split,draw:()=>surLaTable},
  Madewell:{text:'Madewell',type:script,wall:[SIDING,0x8b8c8b],band:0x22304d,ink:0xd9b45c,frame:0x22304d,base:[ENAMEL,0x22304d],show:'clothes',h:.52,cols:4,lamps:true,seed:4},
  'Faherty Madison':{text:'FAHERTY',over:'MADISON-WI',sub:'MFG CO.',type:wide(serif,40),wall:[P,0x5c6048],band:0xeee7d3,narrow:true,ink:0x24221f,frame:black,base:[ENAMEL,black],show:'mens',h:.4,high:1.5,lamps:true},
  // The Plaza.
  'Cafe Hollander':{text:'CAFE HOLLANDER',type:wide(bold,20),wall:[B,brown],band:0x20362c,ink:0xe9d9a8,awning:[0x25463a],frame:0x20362c,show:'cafe',h:.46},
  'Free People':{text:'free people',type:script,wall:[ENAMEL,white],ink:0xc2667c,frame:0x5d6a5d,show:'clothes',h:.56},
  'Forage Kitchen':{...plaza,text:'FORAGE KITCHEN',type:wide(sans,80),ink:0x3c5a3d,pylon:true,frame:ink,show:'cafe',h:.4},
  Blended:{text:'blended',type:light,wall:[P,grey],band:charcoal,ink:ivory,frame:charcoal,show:'cafe',h:.5},
  'Crescendo Espresso Bar':{text:'CRESCENDO',type:{...sans,squeeze:.72},wall:[P,0x2f3336],pier:split,ink:ivory,frame:ink,pylon:true,show:'cafe',h:.5},
  'Wisconsin Design Team':{text:'WISCONSIN DESIGN TEAM',type:sans,wall:[B,tan],band:ink,ink:ivory,frame:ink,show:'kitchen',h:.34},
  "Morgan's Shoes":{text:"MORGAN'S SHOES",type:serif,wall:[B,brown],band:0x2c3f50,ink:ivory,frame:0x2c3f50,show:'shoes',h:.46},
  Lush:{...plaza,text:'LUSH',type:wide(bold,20),band:ink,ink:ivory,frame:ink,pylon:true,show:'beauty',h:.5},
  Rowan:{...plaza,text:'ROWAN',type:wide(serif,60),ink:0xfffdf6,band:ink,frame:ink,show:'jewels',h:.42},
  "Metcalfe's Market":{text:"Metcalfe's",type:script,wall:[B,tan],ink:0x2f5234,frame:0x2f5234,show:'produce',h:.8,high:1.2},
  "Macy's":{text:"macy's",type:light,wall:[B,buff],ink:0xb3272d}
};

// The map is older than some shops, and leaves others out. Each row is a
// building, the south and north end of a wall on Price Place, and its shop.
export const corrections=[
  [37570557,448.6,458.4,'J.McLaughlin'],
  [988226308,395,406.6,'Evereve'],
  // White panels with dark windows and no name that can be read.
  [988226308,374.8,395.3,{text:'',wall:[P,0xe9e7e0],awning:[black],frame:0x2c3036,base:[P,0xe4e2da],show:'clothes',cols:3}],
  [988226312,595.6,607.9,'dumplinghaus']
];
// The former cinema at the south end. The ground floor is `low` high.
export const southEnd=[
  [609,619,{shop:'sweetgreen',text:'sweetgreen',type:bold,wall:[P,0x77736d],ink:ivory,band:0x1d3a33,frame:0x1c2b28,base:[ENAMEL,0x1d3a33],pier:[ENAMEL,0x1d3a33],low:4.9,h:.62,show:'cafe',discs:true}],
  [602.5,609,{shop:'gorjana',text:'gorjana',type:light,wall:[SIDING,0xf0eee8],ink:0x3a3a3a,frame:0xe7ddc6,low:4.9,bays:1,show:'jewels',h:.5}],
  [595.3,602.5,{shop:'SEPHORA',text:'SEPHORA',type:wide(sans,90),wall:[B,0xe9e5da],ink:ivory,band:black,frame:black,low:4.9,bays:2,stripes:true,slots:true,show:'beauty',h:.5}],
  [586.1,595.3,{shop:'',text:'',wall:[B,0xe9e5da],frame:black,low:4.9,base:[S,0x777a7c],slots:true,show:'posters',bays:2}],
  [572,586.1,{shop:'Warby Parker',text:'WARBY PARKER',type:wide(sans,70),wall:[P,0x26364a],ink:ivory,band:0x232b3d,frame:0x1e2433,low:4.7,glass:true,show:'glasses',h:.46,blade:0x4f9fd0}],
  [561,572,{shop:'Jaxen Grey',text:'JAXEN GREY',type:wide(sans,60),wall:[S,0xcfcac0],ink:ivory,band:0x26282b,frame:black,low:4.9,show:'mens',h:.5,canopy:0x2b2d30,tallWindows:true}]
];

const plain=[[B,red],[B,tan],[S,limestone],[ENAMEL,white],[B,brown],[P,grey]];
const kinds=['clothes','books','kitchen','cafe'];
// Evereve has the corner that the map still gives to Title Nine.
const moved={'Title Nine':'Evereve'};
export function named(key){
  const name=moved[key]||key;
  const n=[...name].reduce((a,c)=>a+c.charCodeAt(0),0);
  return {shop:name,show:'clothes',...(tenants[name]||{text:'',wall:plain[n%plain.length],show:kinds[n%4]})}
}
