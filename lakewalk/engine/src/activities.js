// Each card resolves through the same campus pin used by shared links.
// A click should enter play in the current session, including in a room.
export const activities=[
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
];
export const activityList=activities.flatMap(([,stops])=>stops);
export function activityPanel(){
  return activities.map(([label,stops])=>`<section class="outing">
    <h3>${label}</h3>
    <div>${stops.map(p=>`<button data-outing="${p.id}">
      <img alt="" loading="lazy" decoding="async" width="360" height="190">
      <span><b>${p.name}</b><small>${p.hint}</small></span>
    </button>`).join('')}</div>
  </section>`).join('')
}
export function loadActivityPictures(panel){
  for(const b of panel.querySelectorAll('[data-outing]')){
    const file='art/activities/'+b.dataset.outing+'.webp';
    const picture=b.querySelector('img');
    picture.src=globalThis.MENDOTA_FILES?.[file]||'./'+file
  }
}
