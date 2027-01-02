import {assetUrl} from './game-assets.js';

// Each card resolves through the same campus pin used by shared links.
// A click should enter play in the current session, including in a room.
export const activities=/** @type {const} */ ([
  ['Games',[
    {id:'bowling',name:'Bowling',hint:'The Sett · 1–2 local players',start:'union',game:'bowling'},
    {id:'bags',name:'Cornhole',hint:'Alumni Park · vs. computer or friend',start:'alumni-park',game:'bags'},
    {id:'badminton',name:'Badminton',hint:'The Nick · vs. computer or friend',start:'nick',game:'badminton'},
    {id:'fieldgoal',name:'Field goals',hint:'Camp Randall · Five kicks',start:'stadium',game:'fieldgoal'},
    {id:'flock',name:'Find the flock',hint:'7 flamingos · Start at Bascom Hill',start:'bascom',hunt:true},
    {id:'angler',name:'Mendota Fishing Trip',hint:'Three stops · Pier & kayak',start:'mendota',cast:true,trip:'mendota'},
    {id:'pool',name:'Play pool',hint:'Der Stiftskeller · Eight-ball',start:'stiftskeller',inside:'union',pool:true},
    {id:'sprint',name:'Terrace Sprint',hint:'Sailing · 5 gates · 269 m',start:'terrace',mode:'sail',race:'terrace'},
    {id:'reach',name:'West Reach',hint:'Sailing · 8 gates · 532 m',start:'terrace',mode:'sail',race:'reach'}
  ]],
  ['Lake Mendota',[
    {id:'dinghy',name:'Set sail',hint:'Memorial Union docks',start:'terrace',mode:'sail'},
    {id:'pike',name:'Go fishing',hint:'Goodspeed Family Pier',start:'mendota',cast:true},
    {id:'kayak',name:'Paddle the shore',hint:'Porter Boathouse',start:'boathouse',mode:'kayak'}
  ]],
  ['Around campus',[
    {id:'lakeshore-ride',name:'Ride the path',hint:'Howard Temin Lakeshore Path',start:'lakeshore',mode:'bike'},
    {id:'terrace',name:'Take a seat',hint:'Memorial Union Terrace',start:'terrace',seat:true},
    {id:'recumbent',name:'Try a recumbent',hint:'Lakeshore Path',start:'lakeshore',mode:'recumbent'}
  ]],
  ['Step inside',[
    {id:'rathskeller',name:'Memorial Union',hint:'Der Rathskeller',start:'rathskeller',inside:'union'},
    {id:'college',name:'College Library',hint:'Lakeside reading room',start:'open-book',inside:'college'},
    {id:'msc',name:'Red Gym',hint:'Stairs to the gallery',start:'uw-343',inside:'redgym'}
  ]],
  ['Food & drink',[
    {id:'brat',name:'The Brat Stand',hint:'Brats by the lake',start:'brat-stand',counter:true},
    {id:'chicken',name:'Raising Cane’s',hint:'Chicken on State Street',start:'canes',counter:true},
    {id:'brats',name:'State Street Brats',hint:'Curds & local taps',start:'brats',counter:true}
  ]]
]);
export const activityList=activities.flatMap(([,stops])=>stops);
// A venue can host two choices, such as the short and long sailing routes.
// These share the existing travel and saved-game behavior of each card.
export const campusGames=activities.find(([label])=>label==='Games')[1];
export const gamesAt=pin=>campusGames.filter(game=>game.start===pin);
export function activityPanel(){
  return activities.map(([label,stops])=>`<section class="outing">
    <h3>${label}</h3>
    <div>${stops.map(p=>`<button data-outing="${p.id}">
      <img alt="" loading="lazy" decoding="async" width="360" height="190">
      <span><b>${p.name}</b><small>${p.hint}</small></span>
    </button>`).join('')}</div>
  </section>`).join('')
}
const picturePath=id=>assetUrl('art/activities/'+id+'.webp');
export function loadActivityPictures(panel){
  for(const b of panel.querySelectorAll('[data-outing]')){
    b.querySelector('img').src=picturePath(b.dataset.outing)
  }
}

export function featureGames(container){
  const picks=[['bowling','Bowling'],['bags','Cornhole'],['fieldgoal','Field goals'],['flock','Flamingos']];
  container.innerHTML='<h2>Quick play</h2><div>'+picks.map(([id,label])=>{
    const p=activityList.find(item=>item.id===id);
    return `<button type="button" data-quick="${id}" title="${p.hint}" aria-label="Play ${p.name} · ${p.hint}">
      <img alt="" decoding="async" fetchpriority="low" loading="lazy" width="360" height="190" src="${picturePath(id)}">
      <span>${label}</span></button>`
  }).join('')+'</div>'
}
