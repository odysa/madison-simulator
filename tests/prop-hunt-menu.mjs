// Run against Vite. Simulate public-room snapshots without sending traffic to other players.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  const page=await browser.newPage();
  await page.goto(new URL('/src/prop-hunt.js',process.env.URL||'http://127.0.0.1:5174/').href);
  const result=await page.evaluate(async()=>{
    const {PropHunt}=await import('/src/prop-hunt.js');
    const {page:menu}=await import('/src/interface.js');
    const commands=[],notes=[],game={state:{mode:'walk',x:0,z:0},player:{}};
    const room={id:1,status:'live',huntAction:c=>commands.push(c)};
    const hunt=new PropHunt({game,room,hud:document.body,toast:t=>notes.push(t)});
    const snapshot=(phase,players={})=>{
      room.hunt={phase,players,x:0,z:0,seconds:10,winner:'props'};
      hunt.render();
      return hunt.el&&!hunt.el.hidden?hunt.command||'joined':'hidden'
    };
    const hasStart=()=>menu('activities',{canStartHunt:hunt.canStart})[1].includes('data-do="start-prop-hunt"');
    const idle=snapshot('idle'),start=hasStart();
    hunt.start();
    game.state.x=60;
    const atEdge=snapshot('lobby',{2:1}),busyStart=hasStart();
    hunt.action.click();
    game.state.x=60.01;
    const outside=snapshot('lobby',{2:1});
    game.state.x=0;
    const full=snapshot('lobby',Object.fromEntries(Array.from({length:12},(_,i)=>[i+2,1])));
    const joined=snapshot('lobby',{1:1,2:1});
    hunt.leave.click();
    const watching=snapshot('seek',{2:1}),hide=snapshot('hide',{1:1}),seek=snapshot('seek',{1:0});
    const over=snapshot('over',{1:0}),again=snapshot('over',{1:0}),reset=snapshot('idle');
    return {idle,start,atEdge,busyStart,outside,full,joined,watching,hide,seek,over,again,reset,commands,notes}
  });
  assert.deepEqual(result,{idle:'hidden',start:true,atEdge:'join',busyStart:false,outside:'hidden',full:'hidden',
    joined:'joined',watching:'hidden',hide:'cycle',seek:'tag',over:'hidden',again:'hidden',reset:'hidden',
    commands:['join','join','leave'],notes:['Props win!']});
  console.log('Prop Hunt menu and HUD checks passed')
}finally{await browser.close()}
