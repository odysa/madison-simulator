// Sun times, seasons, live weather and the scene they add up to. No browser.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {madisonDate,madisonParts,clockText,sunAt,sunTimes} from '../src/madison-time.js';
import {SEASONS,seasonOf,snowCover} from '../src/seasons.js';
import {LiveWeather,readReport,weatherOf} from '../src/live-weather.js';
import {BAKED_SUN,DEFAULT_CLIMATE,ENABLE_SEASON_WEATHER,TIMES,WEATHERS,choice,conditions,resolveSeason,savedTimeChoice} from '../src/climate.js';
import {ClimateSession} from '../src/climate-session.js';
import {climateNote,climateOptions,climatePopover,clockIcon,clockLabel,sceneryLink} from '../src/climate-panel.js';
import {Bicycle} from '../src/bicycle.js';
import {Recumbent} from '../src/recumbent.js';
import {Kayak} from '../src/kayak.js';
import {RodRig} from '../src/fishing-rod.js';
import {CatchModel} from '../src/fishing-fish.js';
import {visitorWash} from '../src/sailing-material.js';
import {streetMaterial} from '../src/roadside-material.js';
import {solid as snackSolid,clear as snackClear} from '../src/snack-shader.js';
import {snackFinish} from '../src/room-snack-art.js';

const MINUTE=6e4;
const usual={season:'fall',weather:'clear',time:'morning'},auto={season:'auto',weather:'auto',time:'auto'};
const reading=(current={})=>({current:{weather_code:0,cloud_cover:0,temperature_2m:28,snow_depth:0,visibility:9000,...current}});
const reply=json=>async()=>({ok:true,json:async()=>json});

test('the clock and sun follow Madison, not the visitor',()=>{
  assert.equal(clockText(new Date('2026-12-31T06:46:00Z')),'12:46 AM');
  assert.equal(clockText(new Date('2026-07-10T17:00:00Z')),'12:00 PM');
  // Published sunrise and sunset for Madison, to within a few minutes.
  for(const [month,day,rise,set] of [[12,31,7+29/60,16+32/60],[6,21,5+18/60,20+41/60]]){
    const {sunrise,noon,sunset}=sunTimes(2026,month,day);
    for(const [at,hour] of [[sunrise,rise],[sunset,set]])
      assert.ok(Math.abs(at-madisonDate(2026,month,day,hour))<4*MINUTE,clockText(at));
    assert.ok(Math.abs(sunAt(noon).azimuth-180)<2)
  }
  for(const [month,day] of [[3,8],[11,1]]){
    const {hour,minute}=madisonParts(madisonDate(2026,month,day,15.5));
    assert.deepEqual([hour,minute],[15,30],'A day when the clocks change')
  }
});

test('seasons change on campus dates and snow cover follows its depth',()=>{
  for(const [month,day,season] of [[1,1,'winter'],[4,19,'winter'],[4,20,'spring'],[6,1,'summer'],[9,19,'summer'],[9,20,'fall'],[11,15,'winter'],[12,31,'winter']])
    assert.equal(seasonOf(madisonDate(2026,month,day,12)),season);
  assert.equal(snowCover(0),0);
  assert.ok(snowCover(.02)<snowCover(.06)&&snowCover(1)===1)
});

test('weather reports are read, refreshed and allowed to fail',async()=>{
  for(const [code,cloud,weather] of [[0,5,'clear'],[2,70,'cloudy'],[3,100,'cloudy'],[45,90,'fog'],[61,100,'rain'],[73,100,'snow'],[86,100,'snow'],[95,100,'rain']])
    assert.equal(weatherOf({weather_code:code,cloud_cover:cloud}),weather);
  assert.throws(()=>readReport({current:{}}));
  let calls=0,url;
  const live=new LiveWeather(async(address,options)=>{calls++;url=new URL(address);assert.equal(options.credentials,'omit');return reply(reading())()});
  assert.equal(await live.refresh(0),true);
  assert.equal(await live.refresh(MINUTE),false);
  assert.equal(calls,1);
  assert.deepEqual([...url.searchParams.keys()].sort(),['current','latitude','longitude','temperature_unit','timezone']);
  live.fetcher=async()=>{throw Error('offline')};
  await live.refresh(20*MINUTE);
  assert.ok(live.failed&&live.report,'A recent report outlives one failed request');
  await live.refresh(200*MINUTE);
  assert.equal(live.report,null)
});

test('the usual fall scenes keep their baked sun and no weather',()=>{
  for(const time of ['morning','afternoon']){
    const scene=conditions({...usual,time});
    assert.deepEqual(scene.key,BAKED_SUN[time]);
    assert.equal(scene.afternoon,time==='afternoon');
    for(const key of ['cloud','night','snow','wet','fog','bare','green'])assert.equal(scene[key],0,key);
    assert.deepEqual([scene.power,scene.litter,scene.falling],[1,1,null])
  }
});

test('every combination gives a usable light',()=>{
  const now=madisonDate(2026,12,31,13);
  for(const season of ['auto',...Object.keys(SEASONS)])for(const weather of ['auto',...Object.keys(WEATHERS)])for(const time of ['auto',...Object.keys(TIMES)]){
    const name=[season,weather,time].join(' '),scene=conditions({season,weather,time},now);
    assert.ok(Math.abs(Math.hypot(...scene.key)-1)<1e-6,name);
    assert.ok(scene.key[1]>=.139,name+' would cast endless shadows');
    for(const key of ['power','cloud','night','snow','wet'])assert.ok(scene[key]>=0&&scene[key]<=1,name+' '+key);
    if(time==='night')assert.ok(scene.night===1&&scene.moonlit,name);
    if(time==='noon')assert.equal(scene.night,0,name)
  }
  const noon=season=>conditions({...usual,season,time:'noon'}).key[1];
  assert.ok(noon('summer')>noon('fall')&&noon('fall')>noon('winter'))
});

test('live scenes use the report and the date',()=>{
  const now=madisonDate(2026,12,31,13);
  const report=readReport(reading({weather_code:73,cloud_cover:100,snow_depth:.12}));
  const scene=conditions(auto,now,report);
  assert.deepEqual([scene.season,scene.weather,scene.falling,scene.snow],['winter','snow','snow',1]);
  assert.equal(conditions(auto,now,readReport(reading())).snow,0,'No snow on the ground today');
  assert.equal(conditions(auto,now,null).weather,'clear');
  assert.equal(conditions({...auto,weather:'rain'},now,report).falling,'rain','A fixed choice wins')
});

test('a session only asks for weather it needs and keeps the sun moving',async()=>{
  let changes=0,calls=0;
  const live=new LiveWeather(async()=>{calls++;return reply(reading({weather_code:45,cloud_cover:90}))()});
  const settings={...usual},session=new ClimateSession(settings,()=>changes++,live);
  session.read(new Date(0));
  await session.tick(10*MINUTE);
  assert.deepEqual([calls,changes],[0,0]);
  assert.equal(clockLabel(session),'Morning · Fall · Clear');
  settings.time='auto';
  await session.tick(10*MINUTE);
  assert.deepEqual([calls,changes],[0,1]);
  assert.equal(session.follows,false,'Default fall and clear do not request live weather');
  assert.match(clockLabel(session),/^\d{1,2}:\d\d [AP]M · Fall · Clear$/);
  settings.weather='auto';
  assert.match(clockLabel(session),/^\d{1,2}:\d\d [AP]M · Fall · Auto$/);
  await session.tick(20*MINUTE);
  assert.deepEqual([calls,changes],[1,2]);
  assert.equal(session.read(new Date(20*MINUTE)).weather,'fog');
  assert.match(clockLabel(session),/^\d{1,2}:\d\d [AP]M · Fall · fog, 28°F$/);
  assert.match(climateNote(session),/Open-Meteo/);
  settings.season='auto';
  assert.match(clockLabel(session,madisonDate(2026,12,31,15)),/^3:00 PM · Winter · fog, 28°F$/);
  settings.time='morning';
  await session.tick(25*MINUTE);
  assert.equal(changes,2,'A fixed time needs no new shadows')
});
test('the downloaded edition never asks for the weather',async()=>{
  const {location}=globalThis;
  globalThis.location={protocol:'file:'};
  try{
    const live=new LiveWeather(()=>assert.fail('A request left the page'));
    await live.refresh(0);
    assert.equal(live.failed,true)
  }finally{if(location)globalThis.location=location;else delete globalThis.location}
});

test('unknown choices fall back, defaults stay clean and controls keep auto first',()=>{
  assert.deepEqual(DEFAULT_CLIMATE,{season:'fall',weather:'clear',time:'auto'});
  assert.deepEqual([choice(TIMES,'noon','morning'),choice(TIMES,'auto','morning'),choice(TIMES,'toString','morning'),choice(TIMES,null,'morning')],['noon','auto','morning','morning']);
  assert.deepEqual(sceneryLink(DEFAULT_CLIMATE),{light:'auto'});
  assert.deepEqual(sceneryLink(auto),{light:'auto',season:'auto',weather:'auto'});
  assert.deepEqual(sceneryLink({season:'winter',weather:'snow',time:'night'}),{light:'night',season:'winter',weather:'snow'});
  assert.deepEqual(sceneryLink({season:'fall',weather:'rain',time:'sunset'}),{light:'sunset',weather:'rain'});
  const optionsHtml=climateOptions(DEFAULT_CLIMATE);
  assert.doesNotMatch(optionsHtml,/id="(season|weather)"/);
  assert.match(optionsHtml,/id="sunlight"><option value="auto"/);
  const popHtml=climatePopover(DEFAULT_CLIMATE);
  assert.doesNotMatch(popHtml,/data-climate-field="(season|weather)"/);
  assert.match(popHtml,/data-climate-field="time" data-climate-value="auto" aria-pressed="true"/);
  for(const time of ['sunrise','morning','noon','afternoon','sunset'])
    assert.equal(clockIcon({settings:{...usual,time}}),'sun',time+' shows sun');
  assert.equal(clockIcon({settings:{...usual,time:'night'}}),'moon','night shows moon');
  assert.equal(clockIcon({settings:DEFAULT_CLIMATE},madisonDate(2026,12,31,2)),'moon','default follows Madison night');
  assert.equal(clockIcon({settings:DEFAULT_CLIMATE},madisonDate(2026,12,31,13)),'sun','default follows Madison daytime');
  assert.equal(clockIcon({settings:auto},madisonDate(2026,12,31,13)),'sun','daytime auto shows sun');
  assert.equal(clockIcon({settings:auto},madisonDate(2026,12,31,2)),'moon','nighttime auto shows moon')
});

test('legacy morning saves migrate to live Madison time while explicit choices stick',()=>{
  assert.equal(savedTimeChoice({time:'morning',visited:['terrace']}),'auto','unmarked legacy morning migrates to auto');
  assert.equal(savedTimeChoice({time:'morning',timePicked:false}),'auto','unpicked morning migrates to auto');
  assert.equal(savedTimeChoice({time:'sunset'}),'sunset','legacy non-default sunset is preserved');
  assert.equal(savedTimeChoice({time:'night'}),'night','legacy non-default night is preserved');
  assert.equal(savedTimeChoice({afternoon:true}),'afternoon','very old afternoon preference is preserved');
  assert.equal(savedTimeChoice({time:'morning',timePicked:true}),'morning','explicit morning choice is preserved');
  assert.equal(savedTimeChoice({}),'auto','fresh empty storage defaults to auto');
  assert.equal(savedTimeChoice(null),'auto','missing storage defaults to auto');
  assert.equal(choice(TIMES,'morning',savedTimeChoice({time:'morning',visited:['terrace']})),'morning','explicit URL ?light=morning still overrides')
});

test('cockpit and local-camera shaders resolve VIEW_EYE and climate lighting without distance fog',()=>{
  const light={u:{climate:{value:new T.Vector4()},keyLight:{value:new T.Vector4()},haze:{value:new T.Vector3()},sun:{value:new T.Vector3(0,1,0)},palette:{value:null}}};
  const visitorSource=readFileSync(new URL('../src/life-visitor-material.js',import.meta.url),'utf8');
  assert.ok(visitorSource.indexOf('#define VIEW_EYE cockpit[3].xyz')<visitorSource.indexOf('common+physicallyBased'),
    'COCKPIT_VISITOR must define VIEW_EYE before common/physicallyBased');
  assert.match(visitorSource,/#ifdef COCKPIT_VISITOR\s+gl_FragColor=vec4\(climateLit\(color,world\),coverage\);/,
    'COCKPIT_VISITOR limbs must use climateLit instead of fogged');

  const checkCockpit=(name,shader)=>{
    const eyeDef=shader.indexOf('#define VIEW_EYE');
    const commonAt=shader.indexOf('vec3 fogged(');
    assert.ok(eyeDef>=0&&eyeDef<commonAt,name+' must define VIEW_EYE before common');
    assert.match(shader,/climateLit\(/,name+' must pass through climateLit');
  };
  const bike=new Bicycle(light),recumbent=new Recumbent(light),kayak=new Kayak(light);
  for(const [name,mat] of [['bicycle',bike.bars.material],['recumbent',recumbent.frame.material],['kayak',kayak.mat]]){
    checkCockpit(name,mat.fragmentShader);
    assert.match(mat.fragmentShader,/climateSkyAt\(/,name+' fallback sky reflection must follow climate');
  }
  const motoSource=readFileSync(new URL('../src/motorcycle-cockpit.js',import.meta.url),'utf8');
  assert.ok(motoSource.indexOf('#define VIEW_EYE rider')<motoSource.indexOf('common+relief+varyings'));
  assert.match(motoSource,/climateSkyAt\(/);
  assert.doesNotMatch(motoSource,/uniforms\.haze=\{value:0\}/,'obsolete haze uniform override removed');

  const scene=new T.Scene(),rod=new RodRig(scene,light),caught=new CatchModel(scene,rod,light);
  checkCockpit('fishing-rod',rod.paint.fragmentShader);
  assert.match(rod.paint.fragmentShader,/exposedSurface=0\.;/,'fishing rod must not accumulate snow');
  checkCockpit('fishing-fish',caught.paint.fragmentShader);
  assert.match(caught.paint.fragmentShader,/exposedSurface=0\.;/,'caught fish must not accumulate snow');

  checkCockpit('snack-solid',snackSolid);
  checkCockpit('snack-clear',snackClear);
  const outdoorSnack=snackFinish({light,interior:false});
  assert.match(outdoorSnack.fragmentShader,/exposedSurface=0\.;/);
  assert.match(outdoorSnack.fragmentShader,/fogged\(color,point\)/);
  assert.doesNotMatch(outdoorSnack.fragmentShader,/vec3 sky=vec3\(\.786,\.932,1\.\)/);
});

test('sailing wake, road markings and sailboats honor climate shaders',()=>{
  const u={climate:{value:new T.Vector4()},keyLight:{value:new T.Vector4()},haze:{value:new T.Vector3()},sun:{value:new T.Vector3(0,1,0)},palette:{value:null}};
  const wash=visitorWash(u,{});
  assert.ok('climate' in wash.material.uniforms&&'keyLight' in wash.material.uniforms,'visitorWash needs climate uniforms');
  assert.match(wash.material.fragmentShader,/vec3 fogged\(/,'visitorWash needs common climate helpers');
  assert.match(wash.material.fragmentShader,/fogged\(result,vec3\(uv\.x,0\.,uv\.y\)\)/,'visitorWash uses world coordinates for fogged');

  const street=streetMaterial({u});
  assert.match(street.fragmentShader,/exposedSurface=1\.-\(climate\.x>\.94&&climate\.w<\.5\?\.52:\.79\);/,
    'roadside markings and masks match plowed asphalt snow coverage');
  assert.match(street.fragmentShader,/foliageYear\.w/,'roadside fallen leaves clear in winter');

  // Floors and tables marked SHELTERED stay clear in every facade shader.
  for(const name of ['landmark-surfaces','landmark-distance'])
    assert.match(readFileSync(new URL(`../src/${name}.js`,import.meta.url),'utf8'),
      /if\(id<=-2\.&&id>=-11\.&&vTile-id>\.125\)exposedSurface=0\.;/,name+' must keep sheltered surfaces clear');
  assert.match(readFileSync(new URL('../src/native-surface.js',import.meta.url),'utf8'),
    /sheltered=k==12&&id<= -2&&id>= -11&&i\.tile-f32\(id\)>\.125;[^;]*daylightLitExposed\([^;]*select\(1\.,0\.,sheltered\)\)/,
    'WebGPU must keep sheltered surfaces clear');

  const lakeSource=readFileSync(new URL('../src/lake.js',import.meta.url),'utf8');
  assert.match(lakeSource,/vec3\(\.743\+\.367\*diffuse\*sunlit\)/,'moored sailboats dim with sunlit at night');
});

test('winter nights enable Aurora Borealis in climate conditions and sky/lake shaders',()=>{
  const winterDate=madisonDate(2026,12,31,22);
  const summerDate=madisonDate(2026,7,10,22);

  // Clear winter night -> full aurora
  const winterNight=conditions({season:'winter',weather:'clear',time:'night'},winterDate);
  assert.equal(winterNight.aurora,1,'clear winter night has full aurora');

  // Auto season on a winter night -> full aurora
  const autoWinterNight=conditions({season:'auto',weather:'clear',time:'night'},winterDate);
  assert.equal(autoWinterNight.aurora,1,'auto season during Madison winter night enables aurora');

  // Heavy cloud attenuates aurora
  const cloudyWinter=conditions({season:'winter',weather:'cloudy',time:'night'},winterDate);
  assert.ok(cloudyWinter.aurora>0&&cloudyWinter.aurora<.3,'cloudy winter night dims aurora');

  // Daytime in winter -> no aurora
  for(const time of ['morning','noon','afternoon']){
    assert.equal(conditions({season:'winter',weather:'clear',time},winterDate).aurora,0,`winter ${time} has no aurora`);
  }

  // Non-winter nights -> no aurora
  for(const season of ['spring','summer','fall']){
    assert.equal(conditions({season,weather:'clear',time:'night'},summerDate).aurora,0,`${season} night has no aurora`);
  }

  // WebGL 2 & WebGPU sky and lake reflection shaders wire dusk.w aurora
  const climateShader=readFileSync(new URL('../src/climate-shader.js',import.meta.url),'utf8');
  const weatherSource=readFileSync(new URL('../src/weather.js',import.meta.url),'utf8');
  const nativeSky=readFileSync(new URL('../src/native-sky.js',import.meta.url),'utf8');
  const nativeWater=readFileSync(new URL('../src/native-water.js',import.meta.url),'utf8');
  assert.match(climateShader,/vec3 auroraBorealis\(vec3 ray\)/);
  assert.match(weatherSource,/auroraBorealis\(/,'WebGL 2 lake water reflects aurora');
  assert.match(nativeSky,/fn auroraHash\(v:vec2f\)->f32/,'WebGPU aurora uses dedicated hash matching WebGL hash12');
  assert.match(nativeSky,/fn skyAurora\(ray:vec3f\)->vec3f/);
  assert.match(nativeSky,/values\[11\]=u\.dusk\?\.value\?\.w\?\?0/);
  assert.match(nativeWater,/skyAurora\(normalize\(mix\(ray,flatRay,\.18\*rough\)\)\)/,'WebGPU lake water reflects aurora with matching smoothed ray');
});

test('paused season links stay fall/clear in production with zero forecast requests',async()=>{
  assert.equal(ENABLE_SEASON_WEATHER,false);
  for(const param of ['auto','winter','summer','spring',null]){
    assert.equal(resolveSeason(param,'winter',false,false),DEFAULT_CLIMATE.season,`prod ?season=${param} stays fall`);
  }
  assert.equal(resolveSeason('winter','fall',false,true),'winter','dev/lab opt-in allows ?season=winter');

  let calls=0;
  const live=new LiveWeather(async()=>{calls++;return reply(reading())()});
  const settings={
    season:resolveSeason('auto','fall',ENABLE_SEASON_WEATHER,false),
    weather:ENABLE_SEASON_WEATHER?'auto':DEFAULT_CLIMATE.weather,
    time:'night'
  };
  const session=new ClimateSession(settings,()=>{},live);
  const dec31=madisonDate(2026,12,31,22);
  const scene=session.read(dec31);
  await session.tick(dec31.getTime());
  assert.equal(scene.season,'fall');
  assert.equal(scene.weather,'clear');
  assert.equal(calls,0,'paused ?season=auto&weather=auto must make zero forecast calls');
});
