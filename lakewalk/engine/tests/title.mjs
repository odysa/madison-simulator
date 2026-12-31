import {launch} from './screen.mjs';
const {browser,page,shot,click,key}=await launch();
try{
  for(const [width,height] of [[1366,768],[390,844],[844,390],[810,1080],[1024,600],[320,568]]){
    await page.setViewportSize({width,height});
    await shot('menu-'+width)
  }
  if(process.env.PANELS){
    for(const [width,height] of [[1280,800],[390,844]]){
      await page.setViewportSize({width,height});
      for(const id of ['locations','help','options','about']){
        await click('[data-do="'+id+'"]');
        await page.waitForTimeout(300);await shot('panel-'+width+'-'+id);await key('Escape')
      }
    }
  }
}finally{await browser.close()}
