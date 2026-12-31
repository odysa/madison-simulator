import {launch} from './screen.mjs';
const {browser,page,start,click,key,shot,errors}=await launch(+process.env.WIDTH||1260,+process.env.HEIGHT||740,!!process.env.MOBILE);
const wait=t=>page.waitForTimeout(t);
const log=async ()=>console.log(await page.evaluate(()=>window.tour&&[tour.view(),tour.game.frame,tour.game.software,{...tour.game.renderer.info.render},tour.state.x,tour.state.z,tour.state.mode]));
try{
  await shot('appmenu');await start();
  await shot('appwalk');await log();
  await wait(700);await key('b');await wait(1000);
  await shot('appbike');await log();
  await page.keyboard.down('w');await wait(1800);await page.keyboard.up('w');await wait(700);
  await shot('appmotion');await log();
  await key('m');await wait(300);await shot('appmap');
  await click('[data-place="bascom"]');await shot('approute');
  await click('[data-action=travel]');await page.waitForSelector('#hud:visible');
  await page.waitForSelector('#loading',{state:'hidden'});await wait(300);
  await shot('appbascom');await log();
  await key('p');await wait(500);await shot('appphoto');
  await key('Escape');await key('Escape');await wait(250);await shot('apppause');
  console.log('errors',errors.length);
}finally{await browser.close()}
