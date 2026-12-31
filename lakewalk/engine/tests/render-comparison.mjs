// Start Vite and set URL to /?quality=balanced&rt=off. Set BASELINE=1
// when pointing this test at the unmodified upstream Vite server.
import {launch} from './screen.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
const out=process.env.OUT||'../shots'
mkdirSync(out,{recursive:true})
const {browser,page,errors}=await launch(960,540)
try{
 await page.waitForFunction(()=>window.tour,null,{timeout:120000})
 for(const where of ['terrace','library','bascom']){
 const result=await page.evaluate(async ({where,original})=>{
 const {game:g,settings,atlas}=tour
 settings.reduce=true;settings.weather='clear';settings.clock='fixed';g.time=48;settings.bloom=true;settings.lampGI=true
 const place=atlas.pins.find(a=>a.place.id===where).place
 await g.arrive(place,()=>{})
 const capture=()=>{g.optics.temporal.reset();g.optics.rays.reset();g.optics.render(g.scene,g.camera,g.time,g.q);return g.canvas.toDataURL('image/png').split(',')[1]}
 const daytime=g.camera.position.toArray()
 const images={[original?'original':'day']:capture()}
 if(!original){
 if(!g.light.u.giIntensity)throw Error('Use BASELINE=1 with original build')
 if(where==='library')g.relocate({x:61.5,z:229.7,yaw:33,pitch:-8})
 if(where==='bascom')g.relocate({x:-218.8,z:226.1,yaw:278,pitch:-5})
 settings.clock='night';g.render(0,{force:true})
 const gi=g.light.u.giIntensity,weight=gi.value
 if(!weight)throw Error(where+": no active lamp bounce")
 gi.value=0;images.before=capture();gi.value=weight;images.after=capture();g.optics.bloomEnabled=false;images.nobloom=capture();g.optics.bloomEnabled=true
 }
 return {images,info:[place.id,daytime,g.canvas.width,g.canvas.height,g.camera.position.toArray(),g.camera.quaternion.toArray(),g.light.u.lampCount?.value,g.light.u.giIntensity?.value]}
 },{where,original:process.env.BASELINE==='1'})
 console.log(result.info)
 for(const [k,v] of Object.entries(result.images))writeFileSync(out+'/'+where+'-'+k+'.png',Buffer.from(v,'base64'))
 }
 if(errors.length)throw new AggregateError(errors,'Rendering errors')
}finally{await browser.close()}
