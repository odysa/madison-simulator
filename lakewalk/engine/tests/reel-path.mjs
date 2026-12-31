// Repeatable, ordinary input sequences for visual QA. Coordinates are player
// starting points. Every subsequent position comes from the collision solver.
export const shots=[
  {id:'terrace',start:[41.15,30.75,327,-10.5],pan:[35,9.7],bearing:351,speed:1.06,seconds:4.25,time:9.6},
  {id:'stairs',start:[46.5,4.58,255,-15.3],pan:[47,6.4],bearing:311.8,speed:1.38,seconds:4,time:18.3},
  {id:'redgym',start:[102,144,15.4,7],pan:[19,9],bearing:39,speed:1.56,seconds:3.5,time:24.5},
  {id:'ride',start:[-697,-100.7,289,-4],pan:[-.4,1.9],speed:5.25,seconds:5.5,time:17,bike:true,late:true},
  {id:'pier',start:[147.8,-36.8,220,-7.5],pan:[31,6.6],speed:0,seconds:4.25,time:34,late:true}
];

export function begin(player,{start,bike}){
  const [x,z,yaw,pitch]=start;
  player.state.mode=bike?'bike':'walk';
  player.distance=0;player.gait=0;
  return {x,z,yaw,pitch};
}
export function move(player,clip,k,fps){
  const frames=Math.round(clip.seconds*fps);
  const ease=t=>t*t*(3-2*t)*.84+.16*t;
  const s=ease((k+1)/frames)-ease(k/frames);
  player.turnView(clip.pan[0]*s,clip.pan[1]*s);
  const v=clip.speed/(clip.bike?6.52:clip.inside?1.59:2.23);
  const a=(clip.bearing-player.state.yaw)*Math.PI/180;
  player.pad=clip.bike?[0,v]:[v?Math.sin(a)*v:0,v?Math.cos(a)*v:0];
  return player.tick(1/fps);
}

async function onFoot(g,indoors,shot){
  const start=begin(g.player,shot);
  if(shot.inside){
    const {findSite}=await import('../src/indoor-sites.js');
    const plan=shot.inside==='union'?await import('../src/rathskeller-plan.js'):await import('../src/college-plan.js');
    g.apply();
    if(!g.interior&&!await indoors.enter(findSite(shot.inside)))throw Error('Room unavailable: '+shot.inside);
    if(!g.player.enter(g.interior,plan.pose(...shot.start)))throw Error('Invalid indoor start: '+shot.id);
    g.optics.temporal.reset();g.optics.rays.reset();
    return {...shot,bearing:shot.bearing+plan.angle*180/Math.PI}
  }
  g.relocate(start);
  if(Math.hypot(g.state.x-start.x,g.state.z-start.z)>.01)throw Error('Blocked opening position: '+shot.id);
  if(shot.snack){
    const {Snack}=await import('../src/snack.js');
    g.snack??=new Snack(g);
    if(!g.snack.hold(shot.snack))throw Error('Unknown item: '+shot.snack);
    await g.snack.ready;
    for(let i=0;i<24;i++)g.snack.rig.tick(1/24,false)
  }
  return shot
}

// Installed once per development page, while the normal game loop is idle.
// Advancing from tick zero also keeps stills and pilot shots on the same path.
export function recorder({game:g,indoors,settings}){
  const {player,state}=g,events=[];
  const sound=g.fishing.sound,emit=sound.event.bind(sound);
  sound.event=(name,f)=>{events.push(name);emit(name,f)};
  let lake,step=false;
  player.audio={step(){step=true}};
  return async({shot,quality,fps,warm})=>{
    g.snack?.clear();
    if(g.interior?.slug!==shot.inside)indoors.leave();
    if(!g.outdoors&&!shot.inside)await g.prepareOutside();
    settings.quality=quality;settings.reduce=false;
    settings.afternoon=state.afternoon=!!shot.late;
    if(g.light.afternoon!==settings.afternoon)await g.setAfternoon(settings.afternoon);
    const zoom=shot.zoom||1;
    // Continue the actual retrieve across this cut. An isolated catch can
    // still replay the same cast and fight from its seed.
    const connected=shot.id==='catch'&&lake?.id==='jump';
    if(shot.offset!=null){
      if(!connected){
        const {stage,tackle}=await import('./reel-lake.mjs');
        lake={advance:stage(g,shot),tackle,start:shot.time}
      }
      lake.id=shot.id
    }else{
      lake=null;
      shot=await onFoot(g,indoors,shot);
      g.time=shot.time
    }
    events.length=0;
    if(!connected){
      g.render(0,{force:true,zoom});
      if(!shot.inside&&g.rays.enabled)await g.rays.ready();
      // Storefront images decode only once the player reaches the street.
      // No window should change from its fallback image halfway into a shot.
      const maps=g.light.counterMaps;
      if(maps&&!shot.inside){
        await Promise.all([maps.tavernMap.value,maps.bayMap.value].map(t=>t.userData.loading))
      }
      for(let i=0;i<warm;i++)g.render(0,{zoom})
    }
    let previous=0;
    return (k,type)=>{
      const time=shot.time+k/fps;
      step=false;
      if(lake)lake.advance(time-lake.start);
      else for(let j=previous;j<k;j++){
        step=false;
        move(player,shot,j,fps)
      }
      g.render(lake?time-g.time:(k-previous)/fps,{zoom});
      previous=k;
      // The browser can clear the canvas at presentation. Read it in the
      // draw task itself. A resumed shot renders a short unsaved warm-up.
      if(!type){events.length=0;return}
      const image=g.canvas.toDataURL(type,.984);
      const {x,z,yaw,pitch,foot,mode}=state;
      return {image,width:g.canvas.width,height:g.canvas.height,x,z,yaw,pitch,foot,step,
        speed:player.speed,gl:g.renderer.getContext().getError(),time:g.time,mode,
        vertices:g.renderer.info.render.triangles,calls:g.renderer.info.render.calls,
        ...(lake?{events:events.splice(0),...lake.tackle(g)}:{inside:g.interior?.sound||null})}
    }
  }
}
