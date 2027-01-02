// The heading strip spans 18 px per 7.5°. Pin out-of-view bearings to
// the nearer edge, then spread coincident markers in bearing order.
export function teamBearings(team,state,heading,width){
  const spread=team.length>1;
  const limit=Math.max(0,width/2-(spread?15:55));
  const step=Math.min(24,2*limit/Math.max(1,team.length-1));
  const markers=team.map(peer=>{
    const dx=peer.x-state.x,dz=peer.z-state.z,distance=Math.hypot(dx,dz);
    const degrees=Math.atan2(dx,-dz)*180/Math.PI-heading;
    const delta=distance<1?0:degrees-360*Math.floor((degrees+180)/360);
    const x=delta*2.4;
    return {peer,x,distance,arrow:x < -limit?'‹':x>limit?'›':''}
  }).sort((a,b)=>a.x-b.x);
  let left=-limit;
  for(const [i,m] of markers.entries()){
    m.x=Math.max(left,Math.min(limit-step*(markers.length-1-i),m.x));
    left=m.x+step
  }
  return markers
}

export function drawTeamBearings(root,team,state,heading){
  if(!team?.length){
    if(root.childElementCount)root.replaceChildren();
    return
  }
  while(root.childElementCount>team.length)root.lastChild.remove();
  while(root.childElementCount<team.length)root.append(document.createElement('span'));
  const markers=teamBearings(team,state,heading,root.clientWidth);
  for(const [i,{peer,x,distance,arrow}] of markers.entries()){
    const b=root.children[i];
    const name=Array.from(peer.name||'Guest').slice(0,team.length>1?1:7).join('');
    const range=distance>=1000?(distance/1000).toFixed(1)+' km':Math.round(distance)+' m';
    const label=(arrow==='‹'?arrow:'')+name+(team.length===1?' · '+range:'')+(arrow==='›'?arrow:'');
    if(b.textContent!==label)b.textContent=label;
    b.dataset.mate=peer.id;
    b.style.setProperty('--member',peer.color);
    b.style.transform='translateX(calc(-50% + '+Math.round(x)+'px))'
  }
}
