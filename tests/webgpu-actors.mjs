// Exercise the production actor shaders in isolation on a real WebGPU device.
import assert from 'node:assert/strict';
import {launch,actorPage} from './webgpu-actor-driver.mjs';
const browser=await launch();
try{
  const {page,errors}=await actorPage(browser);
  const values=await page.evaluate(async allBikes=>{
    const T=await import('three/webgpu');
    const {actorMaterial,isolatedVehicleMaterial}=await import('/src/webgpu/game-actors.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    // All models have different instruments, badges and stripes. Validate
    // the five generated programs without loading the showroom or map.
    const {decor,liveries,gauges}=await import('/src/webgpu/actor-motor-paint.js');
    for(const id of ['tourer','sport','vfour','racer','cruiser']){
      const code=['diagnostic(off, derivative_uniformity);',decor,liveries[id],gauges[id]].join('\n');
      const info=await device.createShaderModule({code,label:id}).getCompilationInfo();
      const errors=info.messages.filter(m=>m.type==='error');
      if(errors.length)throw Error(id+': '+errors.map(m=>m.message).join('\n'))
    }
    const renderer=new T.WebGPURenderer({device});
    await renderer.init();
    if(!renderer.backend.isWebGPUBackend)throw Error('Native WebGPU unavailable');
    const target=new T.RenderTarget(32,32);
    renderer.setRenderTarget(target);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,30);
    camera.position.z=2;
    const sun=new T.DirectionalLight();
    sun.position.set(2,3,3);
    sun.castShadow=true;
    sun.shadow.mapSize.set(128,128);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    scene.add(sun,sun.target);
    const v2=(...args)=>new T.Vector2(...args),v3=(...args)=>new T.Vector3(...args),v4=(...args)=>new T.Vector4(...args);
    const light={sun:sun.position.clone().normalize(),keyLight:v4(0,0,0,0),climate:v4(0,0,0,0),dusk:v4(0,0,0,0),haze:.001,
      lampRect:v4(),lampMap:null,beamAt:Array.from({length:6},()=>v4()),beamTo:Array.from({length:6},()=>v3())};
    function tex(data,width=1,height=1){
      const t=new T.DataTexture(new Uint8Array(data),width,height);
      t.magFilter=t.minFilter=T.LinearFilter;
      t.needsUpdate=true;
      return t
    }
    const result={};
    const uniforms=inputs=>Object.fromEntries(Object.entries(inputs).map(([key,value])=>[key,{value}]));
    let mesh;
    const place=(geometry,source,name='')=>{
      if(mesh)scene.remove(mesh);
      mesh=new T.Mesh(geometry,actorMaterial({geometry,name},source));
      mesh.receiveShadow=true;
      scene.add(mesh);
      if(!mesh.material?.isNodeMaterial)throw Error('Actor material was not handled')
    };
    const put=(g,name,values,Type=Float32Array,normalized=false)=>{
      const data=new Type(g.attributes.position.count*values.length);
      for(let i=0;i<data.length;i+=values.length)data.set(values,i);
      g.setAttribute(name,new T.BufferAttribute(data,values.length,normalized))
    };
    const pixel=async name=>{
      renderer.render(scene,camera);
      result[name]=Array.from((await renderer.readRenderTargetPixelsAsync(target,16,16,1,1)).slice(0,3))
    };
    // Solid atlas patches catch sampling normalized UVs in the wrong row.
    // The archive has integer joint indices and normalized byte weights.
    const g=new T.PlaneGeometry(1,1);
    put(g,'jointIds',[0,1,2,3],Uint8Array);
    put(g,'weights',[128,127,0,0],Uint8Array,true);
    put(g,'mimic',[255,0,255,0],Uint8Array,true);
    put(g,'region',[0]);
    const atlas=tex([0,255,0,255,0,0,255,255,
      255,0,0,255,255,0,0,255,255,0,0,255,255,0,0,255],2,3);
    const u=uniforms({...light,skin:Array.from({length:15},()=>new T.Matrix4()),
      eye:v3(.03,1.6,.06),expression:v2(),focus:v4(),motion:v4(),apron:0,gear:v2(),grasp:v2(),cup:v3(),
      knuckle:v3(),hipY:.9,seatHeight:.45,seatedScale:0,wardrobe:atlas,detailMap:tex([127,127,210,255]),
      coat:new T.Matrix3(),coatY:-1,alpha:1});
    const src=new T.ShaderMaterial({uniforms:u,side:T.DoubleSide});
    place(g,src);
    await pixel('body');
    // Replacing a complete pose or a scalar uniform must remain visible
    // across draws even when multiple materials share the same wrapper.
    const original=u.skin.value;
    u.skin.value=original.map(m=>m.clone());
    u.skin.value[1].makeTranslation(1.3,0,0);
    await pixel('moved');
    u.skin.value=original;
    u.alpha.value=0;
    await pixel('invisible');
    u.alpha.value=1;
    u.jacket={value:[v3(0,.86,0),v3(.1,.1,.1),v3(.9,.9,.9)]};
    await pixel('jacket');
    delete u.jacket;
    const region=g.attributes.region;
    for(const [id,name] of [[1,'head'],[2,'hair']]){
      region.array.fill(id);
      region.needsUpdate=true;
      await pixel(name)
    }
    atlas.image.data[7]=0;
    atlas.needsUpdate=true;
    await pixel('cutout');
    region.array.fill(0);region.needsUpdate=true;
    camera.position.z=13;
    await pixel('distant');
    camera.position.z=2;
    src.defines.INDOOR_VISITOR=1;
    place(g,src);
    await pixel('indoor');
    src.defines.COCKPIT_VISITOR=1;
    u.cockpit={value:new T.Matrix4().makeTranslation(0,0,2)};
    place(g,src);
    await pixel('sleeve');
    delete src.defines.INDOOR_VISITOR;
    await pixel('outdoorSleeve');
    const pose=new Float32Array(16*21*4);
    const contact=new T.DataTexture(pose,16,21,T.RGBAFormat,T.FloatType);
    contact.needsUpdate=true;
    const receiver=new T.ShaderMaterial({uniforms:uniforms({...light,bodies:contact}),transparent:true,depthWrite:false,forceSinglePass:true});
    const ground=new T.PlaneGeometry(1,1);
    const row=17;
    put(ground,'actor',[row]);
    // A nearby foot on a nonzero row must darken a white surface.
    pose.set([1,1,0,1],(16*row+12)*4);
    scene.background=new T.Color(0xffffff);
    place(ground,receiver);
    await pixel('foot');
    pose.set([0,0,1,0],(16*row+12)*4);
    contact.needsUpdate=true;
    await pixel('hiddenBike');
    ground.deleteAttribute('actor');
    put(ground,'who',[row]);
    place(ground,receiver);
    pose.set([1,1,0,1],(16*row+12)*4);
    contact.needsUpdate=true;
    await pixel('cup');
    ground.deleteAttribute('who');
    put(ground,'footprint',[.1,.2,1.6,1]);
    place(ground,receiver);
    await pixel('underCar');
    put(ground,'mate',[4,4]);
    put(ground,'hull',[.2,.3,1]);
    put(ground,'footprint',[.1,.2,323.5,1]);
    place(ground,receiver);
    await pixel('underBus');
    const palette=new T.DataArrayTexture(new Uint8Array(304).fill(128),1,1,76);
    palette.minFilter=palette.magFilter=T.LinearFilter;
    palette.needsUpdate=true;
    const road=uniforms({...light,palette,skyDome:tex([48,93,190,255]),skyTurn:v2(0,1),time:1,
      ride:v4(0,0,1,0),shape:v4(.331,1,1,0),bodyColor:[.88,.1,.1],signs:null,wisconsin:null,
      rayReflection:tex([255,255,255,0]),rayViewport:v4(0,0,1,1),rayHeader:v4(0,0,0,0),
      wallGrid:tex([0,0,0,0]),treeGrid:tex([0,0,0,0]),canopyAtlas:null,highQuality:1,foliageYear:v4(0,0,0,0)});
    const car=new T.ShaderMaterial({uniforms:road,side:T.DoubleSide});
    const gCar=new T.PlaneGeometry(1,1);
    put(gCar,'axis',[0]);put(gCar,'tile',[-2]);put(gCar,'tint',[1,1,1]);
    scene.remove(mesh);scene.background=null;
    place(gCar,car);
    await pixel('redCar');
    const part=id=>{gCar.attributes.tile.array.fill(-id);gCar.attributes.tile.needsUpdate=true};
    part(7);
    await pixel('plateStart');
    road.wisconsin.value=tex([0,230,0,255]);
    await pixel('plate');
    part(15);
    const colors=gCar.attributes.tint;
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,.32,.09,.04);
    colors.needsUpdate=true;
    await pixel('coasting');
    road.ride.value.y=1;
    await pixel('braking');
    part(11);
    road.coach={value:v4(1,1357,0,1)};
    road.bend={value:v4(0,0,0,0)};
    road.signs.value=tex([245,151,3,255]);
    place(gCar,car);
    await pixel('route');
    road.coach.value.x=-1;
    await pixel('blank');
    road.coach.value.x=1;
    gCar.attributes.axis.array.fill(201);gCar.attributes.axis.needsUpdate=true;
    road.ride.value.w=1;
    mesh.rotation.y=Math.PI/3;
    await pixel('openDoor');
    road.ride.value.w=0;
    await pixel('closedDoor');
    const street=uniforms({...light,palette,skyDome:road.skyDome.value,skyTurn:v2(0,1),time:1,
      campusSignals:v4(0,0,2,19),stopPlate:tex([255,0,0,255]),cartPrint:null,wisconsin:road.wisconsin.value});
    const streetSrc=new T.ShaderMaterial({uniforms:street,side:T.DoubleSide});
    const streetMesh=new T.PlaneGeometry(1,1);
    put(streetMesh,'tile',[-26]);put(streetMesh,'tint',[1,1,1]);
    place(streetMesh,streetSrc);
    await pixel('stopSign');
    const setCode=id=>{streetMesh.attributes.tile.array.fill(-id);streetMesh.attributes.tile.needsUpdate=true};
    setCode(27);
    street.cartPrint.value=tex([0,255,0,255]);
    await pixel('foodCart');
    setCode(20);
    const stamp=streetMesh.attributes.uv;
    for(let i=0;i<stamp.count;i++)stamp.setXY(i,.5-.393/1.49,.5);
    stamp.needsUpdate=true;
    await pixel('redSignal');
    street.campusSignals.value.x=2;
    await pixel('greenSignal');
    setCode(-1);
    delete street.campusSignals;
    street.plates={value:tex([0,0,235,255])};
    place(streetMesh,streetSrc);
    await pixel('busStop');
    street.signs={value:tex([255,0,0,255])};
    delete street.plates;
    place(streetMesh,streetSrc);
    await pixel('streetLabel');
    const snack=new T.ShaderMaterial({uniforms:street,fragmentShader:'float ridge(vec2 uv)'});
    setCode(-2);
    put(streetMesh,'tint',[.9,.45,.05]);
    delete street.signs;
    place(streetMesh,snack);
    await pixel('beer');
    snack.defines.ROOM_SERVICE=1;
    place(streetMesh,snack);
    await pixel('indoorBeer');
    const controls=uniforms({...light,palette,skyDome:road.skyDome.value,skyTurn:v2(0,1),time:1,
      rider:v3(0,1,0),direction:v2(1,0),swatch:tex([140,118,132,53]),
      braking:0,steering:0,rolling:0,dressed:0});
    const bars=new T.ShaderMaterial({uniforms:controls,side:T.DoubleSide});
    const bike=new T.PlaneGeometry(.6,.6);
    put(bike,'tile',[10]);put(bike,'lever',[0]);put(bike,'tint',[.59,.25,.11]);
    scene.remove(mesh);
    place(bike,bars);mesh.position.z=-.95;
    await pixel('cloth');
    controls.dressed.value=1;
    await pixel('maskedSleeve');
    bike.attributes.tile.array.fill(13);bike.attributes.tile.needsUpdate=true;
    await pixel('wheel');
    controls.rolling.value=Math.PI;
    await pixel('spinning');
    bike.deleteAttribute('lever');
    const joint=[v3(-.1,-.48,-.36),v3(-.1,-.12,-.78),v3(-.1,-.4,-1.3),v3(.1,-.48,-.36),v3(.1,-.12,-.78),v3(.1,-.4,-1.3)];
    Object.assign(controls,uniforms({joints:joint,bikeFrame:new T.Matrix4(),crankTip:v3(.1,-.2,-1.1),
      bracket:v3(0,-.295,-1.22),chainStart:v3(0,-.15,-1.18),chainTail:v3(0,-.25,.4),links:.3}));
    place(bike,bars);mesh.position.z=-.95;
    for(const [id,name] of [[18,'skin'],[19,'sock'],[20,'shoe'],[25,'chain'],[26,'frame']]){
      bike.attributes.tile.array.fill(id);bike.attributes.tile.needsUpdate=true;
      await pixel(name)
    }
    const motoLight={...light,palette,skyDome:road.skyDome.value,skyTurn:v2(0,1),time:1};
    const finish=new T.ShaderMaterial({side:T.DoubleSide,uniforms:uniforms({...motoLight,
      moves:Array.from({length:5},()=>new T.Matrix4()),axles:v4(.33,.68,.33,-.68),
      dye:new T.Color(.7,.1,.1),stripe:new T.Color(0,1,0),stop:0})});
    finish.userData.motorcycle='sport';
    put(bike,'tile',[7]);put(bike,'joint',[3],Uint8Array);put(bike,'tint',[.49,.02,.02]);
    place(bike,finish);
    await pixel('motoCoast');
    finish.uniforms.stop.value=1;
    await pixel('motoStop');
    finish.uniforms.moves.value[3].makeTranslation(1,0,0);
    await pixel('motoSteer');
    finish.uniforms.moves.value[3].identity();
    bike.attributes.tile.array.fill(21);bike.attributes.tile.needsUpdate=true;
    await pixel('motoChrome');
    const motoShadow=new T.ShaderMaterial({uniforms:uniforms({...light,ray:v2(.1,.3),resting:1}),
      transparent:true,depthWrite:false,forceSinglePass:true});
    motoShadow.userData.motorcycleShadow={shadow:[[0,.15,0,0,.7,0,.15,.8],[.3,0,0,.2,.3,.1,.13,.22]],
      wheels:{front:{y:.32,z:.68,w:.05},rear:{y:.33,z:-.68,w:.06}},size:{wheelbase:1.36},rest:[.3,0,.05]};
    const patch=new T.PlaneGeometry(1,1);
    for(let i=0;i<patch.attributes.uv.count;i++)patch.attributes.uv.setXY(i,.01,.68);
    scene.background=new T.Color(0xffffff);
    place(patch,motoShadow);
    await pixel('motoContact');
    scene.background=null;
    const cockpit=new T.ShaderMaterial({uniforms:uniforms({...motoLight,
      rider:v3(0,1,0),direction:v2(1,0),swatch:controls.swatch.value,foliageYear:v4(),
      bars:new T.Matrix4(),brake:new T.Matrix4(),throttle:new T.Matrix4(),cuff:-.5,dressed:v3(),
      dash:tex([12,236,42,255]),canvas:v2(512,240),revs:2.1,pace:15,shade:v2(-.5,.25),
      glass:v3(.03,0,.2),aim:v2(.1,0),eyes:v3(0,1,0),sleeve:v3(.12,.08,.27),meter:1,
      rearView:[new T.Matrix4(),new T.Matrix4()],rearShown:v2(),rearLeft:null,rearRight:null,
      limbs:Array.from({length:5},(_,i)=>v4(.8+i*.03,.33-i*.12,.33,.05))}),side:T.DoubleSide});
    cockpit.userData.motorcycle='sport';
    const seat=new T.PlaneGeometry(.8,.8);
    put(seat,'tint',[.62,.22,.07]);put(seat,'rig',[49,255,0,0],Uint8Array);
    place(seat,cockpit);mesh.position.z=-.95;
    await pixel('motoGauge');
    cockpit.uniforms.bars.value.makeTranslation(1,0,0);
    await pixel('motoTurn');
    cockpit.uniforms.bars.value.identity();
    const setRig=id=>{
      const attr=seat.attributes.rig;
      for(let i=0;i<attr.count;i++)attr.setX(i,id);
      attr.needsUpdate=true
    };
    setRig(10);
    await pixel('motoCloth');
    cockpit.uniforms.dressed.value.z=.02;
    await pixel('motoJacket');
    setRig(47);
    await pixel('motoFallback');
    cockpit.uniforms.rearLeft.value=tex([255,0,0,255]);
    cockpit.uniforms.rearRight.value=tex([0,255,0,255]);
    cockpit.uniforms.rearShown.value.set(1,1);
    await pixel('motoRear');
    seat.deleteAttribute('rig');
    cockpit.transparent=true;cockpit.depthWrite=false;cockpit.forceSinglePass=true;
    place(seat,cockpit);mesh.position.z=-.95;
    await pixel('motoPane');
    for(let i=0;i<seat.attributes.uv.count;i++)seat.attributes.uv.setXY(i,.5,-.41);
    seat.attributes.uv.needsUpdate=true;
    await pixel('motoRim');
    const student=new T.ShaderMaterial({uniforms:uniforms({...motoLight,
      pose:Array.from({length:17},()=>new T.Matrix4()),expression:v2(),focus:v4(),
      anchors:v4(.11,1,.08,.155),motion:v4(3,0,0,0),alpha:1})});
    const coat=new T.PlaneGeometry(.8,.8);
    put(coat,'tile',[-1]);put(coat,'joint',[1]);put(coat,'tint',[.8,.24,.11]);
    place(coat,student);
    await pixel('pack');
    student.uniforms.pose.value[1].makeTranslation(1,0,0);
    await pixel('movingPack');
    student.uniforms.pose.value[1].identity();
    coat.attributes.joint.array.fill(2);coat.attributes.joint.needsUpdate=true;
    for(const [id,name] of [[12,'helmet'],[19,'cheek'],[6,'wavy'],[13,'iris']]){
      coat.attributes.tile.array.fill(-id);coat.attributes.tile.needsUpdate=true;
      await pixel(name)
    }
    student.uniforms.expression.value.x=1;
    await pixel('blink');
    // WebGPU's native shadow samplers use [0,1] depth and inverted clip Y.
    // Use a clear depth map to distinguish the two sides of a receiver.
    const depth=new T.DepthTexture(32,32,T.UnsignedIntType);
    depth.minFilter=depth.magFilter=T.LinearFilter;
    depth.compareFunction=T.LessEqualCompare;
    const localMap=new T.RenderTarget(32,32,{depthTexture:depth});
    renderer.setRenderTarget(localMap);
    renderer.clear(true,true,true);
    renderer.setRenderTarget(target);
    const cascade=uniforms({shadows:depth,outsideMap:depth,blockers:tex([255,0,0,255]),
      sunVP:new T.Matrix4().makeTranslation(0,0,.25),outsideVP:new T.Matrix4().makeTranslation(0,0,.25),
      highQuality:2,shadeOn:1,time:0,texel:1/32,range:2,coverageOn:0});
    Object.assign(receiver.uniforms,cascade);
    scene.background=new T.Color(0xffffff);
    const feet=new T.PlaneGeometry(1,1);
    put(feet,'actor',[row]);
    place(feet,receiver);
    await pixel('contactDay');
    cascade.shadeOn.value=0;
    pose.set([1,1,1,1],(16*row+12)*4);
    pose.set([0,0,1,1],(16*row+13)*4);
    pose.set([.31,0,0,.31],(16*row+14)*4);
    contact.needsUpdate=true;
    await pixel('contactWheel');
    cascade.shadeOn.value=1;
    scene.background=null;
    Object.assign(u,cascade);
    delete src.defines.COCKPIT_VISITOR;
    delete u.cockpit;
    place(g,src);
    await pixel('sunlitWalker');
    cascade.sunVP.value.makeTranslation(0,0,1.5);
    await pixel('shadedWalker');
    cascade.sunVP.value.makeTranslation(0,0,.25);
    Object.assign(student.uniforms,cascade);
    student.uniforms.expression.value.x=0;
    place(coat,student);
    await pixel('litIris');
    const plate=new T.PlaneGeometry(.5,.5);
    put(plate,'tint',[.8,.26,.08]);put(plate,'tile',[12]);put(plate,'enclosure',[.08]);
    const matrices=(z=0)=>Array.from({length:4},()=>new T.Matrix4().makeTranslation(0,0,z));
    const meal={...cascade,...uniforms({...motoLight,pantry:tex([139,166,99,191]),swatch:controls.swatch.value,
      poses:matrices(-.95),joints:matrices(),eyePose:new T.Matrix4(),lamp:v3(.54,.58,.61),
      holdPoints:[v4(),v4()],snackVP:new T.Matrix4().makeTranslation(0,0,1.45),shadeStep:1/32,shadePitch:.004,
      snackMap:depth,liquid:v4(-.15,.17,.035,0),fridge:v4(.7,.3,.07,.02),wave:v2(.1,.1),floating:v3(),
      notch:v4(0,0,0,1),portions:2,drained:.15,loaded:1,dressed:0,served:1,inside:0,
      late:0,variant:0,cuisine:0,meter:1})};
    const dish=new T.ShaderMaterial({uniforms:meal,side:T.DoubleSide});
    const mealId=id=>{plate.attributes.tile.array.fill(id);plate.attributes.tile.needsUpdate=true};
    place(plate,dish);
    await pixel('foam');
    mealId(19);
    await pixel('coffee');
    mealId(22+512*2);
    await pixel('fried');
    meal.portions.value=1;
    await pixel('eaten');
    meal.portions.value=2;
    meal.inside.value=1;
    mealId(10);
    await pixel('foodSleeve');
    meal.dressed.value=1;
    await pixel('dressed');
    mealId(7);
    plate.deleteAttribute('enclosure');
    dish.transparent=true;dish.depthWrite=false;dish.forceSinglePass=true;
    place(plate,dish);
    await pixel('glass');
    dish.transparent=false;dish.depthWrite=true;dish.defines.PORTION_SHADOW=1;
    place(plate,dish);
    await pixel('depthPass');
    // Render the real first-person shadow pass. Probe a point on either
    // side of the caster and again after moving it out of the light.
    const {SnackPaint}=await import('/src/snack-light.js');
    const {texture,vec2,vec3,float}=await import('three/tsl');
    const table={u:meal,size:64};
    const serving={anchor:v3(0,0,-.95),tilt:v2(),poses:meal.poses.value,level:0,portions:2,loaded:1,spec:{}};
    meal.lamp.value.set(0,0,1);
    const caster=mesh;
    caster.frustumCulled=false;
    const project=()=>{
      renderer.autoClear=false;
      SnackPaint.prototype.project.call(table,renderer,serving,caster);
      renderer.autoClear=true;
      if(renderer.getRenderTarget()!==target)throw Error('Snack shadow leaked its framebuffer')
    };
    project();
    const depthProbe=new T.MeshBasicNodeMaterial({fog:false,toneMapped:false});
    const visible=z=>texture(meal.snackMap.value,vec2(.5)).compare(float(z));
    depthProbe.colorNode=vec3(visible(.8),visible(.3),0);
    scene.remove(mesh);
    mesh=new T.Mesh(new T.PlaneGeometry(1,1),depthProbe);
    scene.add(mesh);
    await pixel('cast');
    meal.poses.value[0].makeTranslation(1,0,-.95);
    project();
    await pixel('uncast');
    table.shadow.dispose();
    const {SnackEffect}=await import('/src/snack-effect.js');
    const steam=new SnackEffect();
    steam.update({spec:{steam:1},life:1.82,level:0,
      poses:[null,null,null,new T.Matrix4().makeTranslation(.049,-.086,-.5)]});
    place(steam.mesh.geometry,steam.mesh.material,steam.mesh.name);
    await pixel('steam');
    const fixtures=new T.PlaneGeometry(1,1);
    put(fixtures,'tile',[-1]);put(fixtures,'tint',[.76,.58,.46]);
    const fence=new T.ShaderMaterial({transparent:true,forceSinglePass:true,depthWrite:false,
      fragmentShader:'varying vec2 grid;'});
    const setWire=u=>{
      const attr=fixtures.attributes.uv;
      for(let i=0;i<attr.count;i++)attr.setXY(i,u,.5);
      attr.needsUpdate=true
    };
    setWire(0);scene.background=new T.Color(0xffffff);
    place(fixtures,fence);
    await pixel('picket');
    setWire(.5/7);
    await pixel('gap');
    scene.background=null;
    const rail=new T.ShaderMaterial({uniforms:uniforms({...motoLight,closeTex:palette,
      reliefMap:palette,highQuality:2,microContrast:1})});
    place(fixtures,rail,'Madison railroad tracks');
    for(const [id,name] of [[1,'steel'],[3,'tie'],[6,'ballast']]){
      fixtures.attributes.tile.array.fill(id);fixtures.attributes.tile.needsUpdate=true;
      await pixel(name)
    }
    // A real Company update drives the imported, packed visitor and
    // the attached remote item. Difference masks measure visible pixels
    // of the drink without mistaking hand movement for a raised glass.
    const [{People},{Company},{decodeVisitors},{gameMaterials}]=await Promise.all([
      import('/src/people.js'),import('/src/room-avatars.js'),
      import('/src/visitor-library.js'),import('/src/webgpu/game-materials.js')
    ]);
    const compressed=await fetch('/world/visitors.gz');
    const archive=await new Response(compressed.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const visitors=decodeVisitors(archive),model=visitors.get('f09');
    const art=async (id,suffix)=>{
      const image=new Image();
      image.src='/art-source/visitors/'+id+suffix+'.webp';
      await image.decode();
      const map=new T.Texture(image);
      map.needsUpdate=true;
      return map
    };
    for(const id of ['f09','m11']){
      const visitor=visitors.get(id);
      [visitor.map,visitor.detail]=await Promise.all([art(id,''),art(id,'-surface')])
    }
    const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0,terraceSeats:[]};
    const {Light}=await import('/src/light.js');
    const solid=new Light(renderer,palette,0).solid;
    const campus=new T.Scene(),shared={solid,u:{...uniforms({...motoLight,skyField:tex([192,192,192,0]),
      probeRect:v4(),lampMap:tex([0,0,0,0]),foliageYear:v4()}),...cascade},visitors,sun:light.sun};
    shared.u.shadeOn.value=0;
    Object.assign(solid.uniforms,shared.u,uniforms({closeTex:palette,reliefMap:palette}));
    const game={world,scene:campus,light:shared,life:{people:new People(campus,world,shared)},
      outdoorChairs:{id:0,grid:{get:()=>[]},floorAt:world.floor}};
    const team=new Company(game,1);
    const peer={id:1,name:'Guest',seat:1,character:'f09',snack:{kind:'beer',bite:0}};
    const state={x:0,y:0,z:0,mode:'walk',interior:0,yaw:180,forward:0,side:0};
    const draw=(time,since=Infinity)=>{
      team.begin();
      team.draw(peer,state,since,time,1/60,3,2);
      team.end();
      return team.records.get(1)
    };
    const stage=new T.Scene();
    const eye=new T.OrthographicCamera(-.92,.92,1,-1,.1,7);
    eye.position.set(0,.94,3);
    const wide=128;
    const screen=new T.RenderTarget(wide,wide);
    renderer.setRenderTarget(screen);
    const translate=gameMaterials();
    const avatar=draw(1),person=avatar.actor.mesh;
    stage.add(person);
    // Keep the original packed source for the WebGL reference before
    // WebGPU adapts strides and wraps static integer attributes.
    const jointBytes=model.geometry.attributes.jointIds.array;
    const packed=new WeakMap();
    // Production Optics adds the key and sky to WebGPU's outdoor
    // draw. Legacy outdoor shaders receive daylight through uniforms only.
    const key=new T.DirectionalLight(0xffefd4,2.15);
    key.position.copy(shared.sun);
    const sky=new T.HemisphereLight(0xeaf4ff,0xe5c292,1.2);
    const drawObject=renderer.renderObject.bind(renderer);
    renderer.renderObject=(object,scene,camera,geometry,source,group,lights,clip,id)=>{
      if(!packed.has(geometry)&&Object.values(geometry.attributes).some(a=>!(a.array instanceof Float32Array))){
        packed.set(geometry,geometry.clone())
      }
      if(source.isShaderMaterial)source.onBeforeRender(renderer,scene,camera,geometry,object,group);
      const material=source.isMeshStandardMaterial&&source.userData.campusLights===false?
        isolatedVehicleMaterial(source):translate(object,source,renderer.getRenderTarget()?.texture.userData.campusColor);
      drawObject(object,scene,camera,geometry,material,group,lights,clip,id)
    };
    const nativeFrame=async (scene,camera,display)=>{
      screen.texture.userData.campusColor=display;
      if(display)scene.add(key,key.target,sky);
      renderer.render(scene,camera);
      if(display)scene.remove(key,key.target,sky);
      return renderer.readRenderTargetPixelsAsync(screen,0,0,wide,wide)
    };
    const view=async held=>{
      const glass=avatar.snack.mesh;
      glass.visible=held;
      const pixels=await nativeFrame(stage,eye,true);
      glass.visible=true;
      return pixels
    };
    const change=(a,b)=>{
      let count=0,x=0,y=0;
      for(let i=0;i<a.length;i+=4){
        if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])<32)continue;
        x+=(i/4)%wide;y+=Math.floor(i/(4*wide));count++
      }
      return [count,x/Math.max(1,count),y/Math.max(1,count)].map(v=>Math.round(v*10)/10)
    };
    // Compare the actual GLSL path with the native WGSL draw on the
    // identical pose, camera, art and light. Readbacks use opposite Y.
    const GL=await import('three');
    const legacy=new GL.WebGLRenderer();
    if(!(legacy.getContext() instanceof WebGL2RenderingContext))throw Error('WebGL2 unavailable');
    const glTarget=new GL.WebGLRenderTarget(wide,wide);
    const glDepth=new GL.DepthTexture(32,32,GL.UnsignedIntType);
    glDepth.minFilter=glDepth.magFilter=GL.LinearFilter;
    glDepth.compareFunction=GL.LessEqualCompare;
    legacy.setRenderTarget(new GL.WebGLRenderTarget(32,32,{depthTexture:glDepth}));
    legacy.clear();
    legacy.setRenderTarget(glTarget);
    const paired=async (name,scene=stage,camera=eye,display=true,onLegacy=null)=>{
      const native=await nativeFrame(scene,camera,display);
      const glEye=camera.clone();
      glEye.coordinateSystem=GL.WebGLCoordinateSystem;
      glEye.updateProjectionMatrix();
      shared.u.shadows.value=shared.u.outsideMap.value=glDepth;
      const widened=[];
      scene.traverseVisible(o=>{
        if(!packed.has(o.geometry))return;
        widened.push([o,o.geometry]);
        o.geometry=packed.get(o.geometry)
      });
      onLegacy?.();
      legacy.render(scene,glEye);
      if(legacy.getContext().getError())throw Error('Failed reference draw for '+name);
      for(const [o,g] of widened)o.geometry=g;
      shared.u.shadows.value=shared.u.outsideMap.value=depth;
      const pixels=new Uint8Array(wide*wide*4);
      legacy.readRenderTargetPixels(glTarget,0,0,wide,wide,pixels);
      compare(name,native,pixels,wide,wide);
      return native
    };
    // Compare foreground coverage separately from color. A missing
    // triangle must count against IoU even if its neighbors are perfect.
    // Color is the mean absolute error per shared RGB channel, in bytes.
    const compare=(name,native,pixels,width,height)=>{
      let coverage=0,error=0,both=0,union=0;
      for(let i=0;i<native.length;i+=4){
        const j=(height-1-Math.floor(i/(4*width)))*4*width+i%(4*width);
        const hasNative=native[i]+native[i+1]+native[i+2]>12;
        const hasGl=pixels[j]+pixels[j+1]+pixels[j+2]>12;
        if(hasNative||hasGl)union++;
        if(hasGl)coverage++;
        if(hasNative&&hasGl){
          both++;
          for(let k=0;k<3;k++)error+=Math.abs(pixels[j+k]-native[i+k])
        }
      }
      result[name]=[coverage,Number((both/union).toFixed(4)),Number((error/(both*3)).toFixed(3))]
    };
    // Build the same first-person sleeves, shoes and trousers from the
    // pristine packed archive before either backend uploads that asset.
    const [{Bicycle},{Recumbent}]=await Promise.all([import('/src/bicycle.js'),import('/src/recumbent.js')]);
    const bikes={bike:new Bicycle(shared),recumbent:new Recumbent(shared)};
    for(const cycle of Object.values(bikes))cycle.wear('f09');
    const [{Motorcycles},{MotorcycleCockpit},{MotorcycleMirrors},{bikeOf,BIKES}]=await Promise.all([
      import('/src/motorcycle.js'),import('/src/motorcycle-cockpit.js'),import('/src/motorcycle-mirrors.js'),
      import('/src/motorcycle-garage.js')
    ]);
    const sport=bikeOf('sport'),artwork=await sport.load(),mirrors=new MotorcycleMirrors(undefined,sport.mirrorsOnBars);
    const seatView=new MotorcycleCockpit(shared,{rpm:4180,gear:2,load:.4},sport,artwork,mirrors);
    seatView.wear('f09');
    await paired('standingPair');
    const jointView=model.geometry.attributes.jointIds;
    const gpuJoints=renderer.backend.get(renderer.backend.getBufferAttribute(jointView)).buffer;
    if(jointView.array!==jointBytes||gpuJoints.size!==jointBytes.byteLength)throw Error('Joint IDs widened on upload');
    result.jointBytes=[gpuJoints.size,jointView.count];
    person.geometry=model.distant;
    eye.position.z=11;
    eye.far=15;eye.updateProjectionMatrix();
    await paired('distantPair');
    if(person.geometry.attributes.jointIds!==jointView)throw Error('Joint IDs duplicated for distant actor');
    person.material.uniforms.alpha.value=.57;
    await paired('fadingPair');
    person.material.uniforms.alpha.value=1;
    person.geometry=model.geometry;
    eye.position.z=3;
    const rest=await view(false);
    result.avatar=change(rest,new Uint8Array(rest.length));
    result.drinkDown=change(rest,await view(true));
    peer.snack.bite=1;
    draw(1.05);draw(1.92);
    result.drinkUp=change(await view(false),await view(true));
    await paired('sipPair');
    draw(3.5,.68);
    result.wave=change(rest,await view(false));
    await paired('wavePair');
    state.side=1.2;
    for(let i=1;i<=14;i++){state.x=i*.02;draw(4+i/60)}
    result.walk=change(rest,await view(false));
    await paired('walkingPair');
    state.x=state.side=0;
    for(const [i,kind] of ['cone','tender'].entries()){
      const t=5+2*i,hand=()=>avatar.snack.mesh;
      const prior=hand();
      peer.snack={kind,bite:0};
      draw(t);
      if(prior.parent||hand().name!=='Held '+kind)throw Error('Held serving did not change');
      result[kind+'Down']=change(await view(false),await view(true));
      peer.snack.bite=1;draw(t+.07);draw(t+.68);
      result[kind+'Up']=change(await view(false),await view(true));
      await paired(kind+'Pair')
    }
    delete peer.snack;
    // Nearby gestures come from the public room token. Freeze the pose for
    // both draws rather than ticking the dance separately on slow devices.
    draw(10);
    const neutral=await nativeFrame(stage,eye,true);
    peer.dance={kind:'groove',started:performance.now()-760};
    draw(10.76);
    result.dance=change(neutral,await nativeFrame(stage,eye,true));
    await paired('dancePair');
    delete peer.dance;
    draw(12.1);
    const face=new T.OrthographicCamera(-.17,.17,.17,-.17,.1,7);
    const head=avatar.actor.visitor.pose[2];
    face.position.copy(person.material.uniforms.eye.value).applyMatrix4(head);
    face.position.x=0;face.position.y-=.03;face.position.z=1.2;
    const expression=avatar.actor.u.expression.value;
    expression.set(0,0);
    const beforeSmile=await nativeFrame(stage,face,true);
    expression.set(1,.9);
    result.smile=change(beforeSmile,await nativeFrame(stage,face,true));
    await paired('facePair',stage,face);
    // Exercise both ordinary wire modes and the seat override used for
    // a remote driver (the car travels on its own replication channel).
    const {sample,pose:peerPose,validSample}=await import('/src/room-wire.js');
    const {beside,seatOf}=await import('/src/car-shape.js');
    const carPose={seed:6,x:0,z:0,dx:0,dz:1,steer:.24};
    const bodyCam=new T.OrthographicCamera(-1.14,1.14,1.14,-1.14,.1,9);
    bodyCam.position.set(3.8,1.75,1.81);
    bodyCam.lookAt(0,.88,0);
    for(const [i,mode] of ['bike','recumbent','kayak','car'].entries()){
      const packet=sample(i+1,{...state,mode},{forward:2.61,side:0},0,0,false,false);
      if(!validSample(packet))throw Error('Invalid '+mode+' sample');
      Object.assign(state,peerPose(packet));
      if(mode==='car'){
        const seat=seatOf(carPose);
        Object.assign(state,beside(carPose,seat.left,seat.ahead),{mode,car:carPose})
      }
      draw(13+i);state.z+=.05;
      const moving=draw(13+i+.02);
      stage.clear();
      stage.add(moving.actor.mesh,moving.parts.root);
      await paired('remote'+mode+'Pair',stage,bodyCam)
    }
    // Profile changes replace the rig, material and atlas. The driver's
    // chair also changes the hand contacts and seat compression.
    const {coaches,seatsOf}=await import('/src/bus-coach.js');
    seatsOf(coaches.long);
    const {foot,cushion,wheel}=coaches.long.driver;
    const chair={x:0,z:0,foot:0,y:cushion-foot,yaw:180,wheel};
    Object.assign(state,{mode:'walk',chair,x:0,z:0,side:0,forward:0});
    peer.character='m11';
    const occupant=draw(18);
    if(occupant.actor.source.id!==peer.character)throw Error('Failed profile change');
    stage.clear();
    stage.add(occupant.actor.mesh);
    await paired('driverPair',stage,bodyCam);
    // Direct indoor entry has no outdoor depth or environment maps.
    // Hide the backpack and attach a spoon using the indoor lighting.
    const room={id:1,scene:new T.Scene(),floor:0,seats:[]};
    const interior={...shared,u:uniforms({sun:light.sun})};
    const guests=new Company({...game,light:interior,interior:room,
      life:{people:new People(room.scene,world,interior)}},1);
    const visitor={...peer,snack:{kind:'bowl',bite:0}};
    const visit=time=>{
      guests.begin();
      guests.draw(visitor,{...state,chair:null,interior:1},Infinity,time,1/60,3,2);
      guests.end()
    };
    visit(18.4);
    visitor.snack.bite=1;
    visit(18.6);visit(19.5);
    if(!guests.records.get(visitor.id).snack.tool?.visible)throw Error('Missing spoon');
    const guestScene=new T.Scene();
    guestScene.add(guests.records.get(visitor.id).actor.mesh);
    await paired('roomPair',guestScene);
    // Exercise the actual cockpit transforms, steering, rolling and
    // character-specific skinning. Both APIs draw the same frozen pose.
    const observer=new T.PerspectiveCamera(62,1,.02,36);
    observer.position.set(0,1.74,0);
    for(const [mode,cycle] of Object.entries(bikes)){
      const rider={state:{mode,yaw:37,pitch:-12},speed:5,distance:1.51,turn:.38,keys:new Set(['Space'])};
      cycle.render({render(){},clearDepth(){}},observer,rider,.33,false,false);
      await paired(mode+'Pair',cycle.scene,cycle.cam,false)
    }
    const driver={state:{mode:'moto',yaw:29,pitch:-13},speed:11,distance:10,turn:.49};
    // Measure only the streams changed by the adapter. Replay the exact
    // same shot with r188's previous uint32x4 controls + float32x3 colors.
    result.motorBytes={};
    const gpuSize=a=>renderer.backend.get(renderer.backend.getBufferAttribute(a)).buffer.size;
    async function checkMotor(name,mesh,root,camera,display,pixels){
      const current=mesh.geometry,original=packed.get(current),wide=original.clone();
      const {tint,rig}=original.attributes;
      const rgb=new Float32Array(tint.count*3);
      for(let i=0;i<tint.count;i++)for(let j=0;j<3;j++)rgb[i*3+j]=tint.getComponent(i,j);
      wide.setAttribute('tint',new T.BufferAttribute(rgb,3));
      if(rig)wide.setAttribute('rig',new T.BufferAttribute(new Uint32Array(rig.array),4));
      const size=g=>gpuSize(g.attributes.tint)+(rig?gpuSize(g.attributes.rig):0);
      const actual=size(current);
      mesh.geometry=wide;
      const previous=await nativeFrame(root,camera,display);
      result.motorBytes[name]=[size(wide),actual];
      mesh.geometry=current;
      wide.dispose();
      if(previous.some((v,i)=>v!==pixels[i]))throw Error('Motorcycle pixel mismatch: '+name)
    }
    seatView.render({render(){},clearDepth(){}},observer,driver,.49,false,false);
    const painted=await paired('seatPair',seatView.scene,seatView.cam,false);
    await checkMotor('sportSeat',seatView.solid,seatView.scene,seatView.cam,false,painted);
    // The curved glass crops its own asymmetric projection. Draw a
    // tilted, two-tone card into each mirror; compare both raw views,
    // then sample those views through the actual cockpit shader.
    const rear=new T.Scene();
    const board=new T.PlaneGeometry(1.5,.88);
    put(board,'tile',[-4]);put(board,'tint',[.22,.8,.31]);
    for(let i=0;i<2;i++)board.attributes.tint.setXYZ(i,.91,.27,.08);
    const card=new T.Mesh(board,solid);
    rear.add(card,key,key.target,sky);
    mirrors.game={...game,scene:rear,settings:{quality:'high'},q:2,optics:{image:screen}};
    shared.u.rayHeader={value:v4()};
    Object.assign(driver.state,{x:0,z:0,foot:0});
    mirrors.update(seatView,renderer,observer,driver,.02,false);
    const frames=[];
    for(const shot of mirrors.shots){
      const glView=mirrors.frame(seatView,observer,shot.side,GL.WebGLCoordinateSystem);
      const center=v3(-shot.side*.12,.03,-5).applyMatrix4(glView.matrixWorld);
      card.position.copy(center);card.quaternion.copy(glView.quaternion);card.rotateZ(.24*shot.side);
      rear.updateMatrixWorld();
      const expected=new T.Matrix4().set(1,0,0,0, 0,1,0,0, 0,0,.5,.5, 0,0,0,1)
        .multiply(glView.projectionMatrix);
      mirrors.take(shot,seatView,renderer,observer,driver.state);
      if(!shot.done||mirrors.failed||renderer.getRenderTarget()!==screen)throw Error('Mirror render failed');
      const target=mirrors.targets[shot.i],view=mirrors.eye;
      if(view.coordinateSystem!==T.WebGPUCoordinateSystem||!target.texture.userData.campusColor||
          expected.elements.some((v,i)=>Math.abs(v-view.projectionMatrix.elements[i])>1e-6)){
        throw Error('Mirror frustum lost')
      }
      const {width,height}=target;
      const native=await renderer.readRenderTargetPixelsAsync(target,0,0,width,height);
      const reference=new GL.WebGLRenderTarget(width,height);
      legacy.setRenderTarget(reference);
      shared.u.shadows.value=shared.u.outsideMap.value=glDepth;
      legacy.render(rear,mirrors.frame(seatView,observer,shot.side,GL.WebGLCoordinateSystem));
      shared.u.shadows.value=shared.u.outsideMap.value=depth;
      const pixels=new Uint8Array(width*height*4);
      legacy.readRenderTargetPixels(reference,0,0,width,height,pixels);
      legacy.setRenderTarget(glTarget);
      compare(shot.name+'Pair',native,pixels,width,height);
      frames.push(reference)
    }
    mirrors.update(seatView,renderer,observer,driver,.3,false);
    if(mirrors.u.rearShown.value.x!==1||mirrors.u.rearShown.value.y!==1)throw Error('Mirror still hidden');
    const liveView=await paired('mirrorsPair',seatView.scene,seatView.cam,false,()=>{
      for(const shot of mirrors.shots)mirrors.u[shot.name].value=frames[shot.i].texture
    });
    result.rearChange=change(painted,liveView);
    mirrors.rest();
    for(const target of frames)target.dispose();
    const shop=new Motorcycles(shared,sport,artwork),moto=shop.create(2);
    moto.pose(1.57,{steer:.17,dive:.031,stop:.71});
    const court=new T.Scene(),side=new T.PerspectiveCamera(49,1,.02,45);
    court.add(moto.root);
    side.position.set(-2.1,1.17,1.41);
    side.lookAt(0,.58,0);
    const sportBody=await paired('motoPair',court,side);
    await checkMotor('sportBody',moto.solid,court,side,true,sportBody);
    if(allBikes)for(const bike of BIKES){
      if(bike===sport)continue;
      const model=await bike.load(),parts=new Motorcycles(shared,bike,model);
      const mirrors=new MotorcycleMirrors(undefined,bike.mirrorsOnBars);
      const seat=new MotorcycleCockpit(shared,{rpm:4180,gear:2,load:.4},bike,model,mirrors);
      seat.wear('f09');
      seat.render({render(){},clearDepth(){}},observer,driver,.49,false,false);
      const cockpit=await paired(bike.id+'SeatPair',seat.scene,seat.cam,false);
      await checkMotor(bike.id+'Seat',seat.solid,seat.scene,seat.cam,false,cockpit);
      const machine=parts.create(2);
      machine.pose(1.57,{steer:.17,dive:.031,stop:.71});
      court.clear();court.add(machine.root);
      const body=await paired(bike.id+'BodyPair',court,side);
      await checkMotor(bike.id+'Body',machine.solid,court,side,true,body);
      machine.dispose();parts.dispose();seat.dispose()
    }
    const [{motorGeometry},{trafficFinish},{coachGeometry},{coachFinish},{SignSheet}]=await Promise.all([
      import('/src/life-traffic-model.js'),import('/src/life-traffic-surface.js'),
      import('/src/bus-coach.js'),import('/src/bus-paint.js'),import('/src/bus-signs.js')
    ]);
    const sheet=new SignSheet();
    const route=sheet.strip({label:'80',text:'LANGDON ST'});
    for(const bus of [false,true]){
      const material={...shared.u,...uniforms({ride:v4(.58,.72,1,bus?.82:0),shape:v4(bus?.48:.331,1,0,+bus),
        bodyColor:bus?[1,1,1]:[.54,.097,.087],wisconsin:tex([225,226,239,255]),signs:sheet.uniform.value,
        wallGrid:null,treeGrid:null,canopyAtlas:null,rayReflection:null,rayHeader:v4(),rayViewport:v4()})};
      if(bus)Object.assign(material,uniforms({coach:v4(route,7013,.2,1),bend:v4(.39,.008,.18,-.03)}));
      const carBody=bus?coachFinish(material):trafficFinish(material);
      if(bus)carBody.push(coachFinish(material)[0]);
      const shape=bus?coachGeometry('long',true):motorGeometry(0,true);
      const streetScene=new T.Scene(),vehicle=new T.Mesh(shape,carBody);
      streetScene.add(vehicle);
      const camera=new T.PerspectiveCamera(55,1,.02,64);
      camera.position.set(...(bus?[-16,5.2,8]:[-3.4,1.98,4.7]));
      camera.lookAt(0,bus?1.7:.79,bus?-4.4:0);
      await paired(bus?'busPair':'carPair',streetScene,camera)
    }
    // The shared van owns its driver and passengers, not Company. The
    // server pose selects the driver and each client's motion interpolates
    // that peer. A first-person passenger must not see their own body.
    const {HotdogVehicle}=await import('/src/hotdog-vehicle.js');
    const vanScene=new T.Scene(),van=new HotdogVehicle(vanScene,world,shared);
    const screenGlass=van.windshield.material;
    if(screenGlass.userData.campusLights!==false)throw Error('Synthetic lighting on vehicle glass');
    const packet=sample(1,{...state,mode:'hotdog',x:0,z:0,yaw:0},{forward:4,side:0},0,0,false,false);
    const poseVan=peerPose(packet),passengers=['driver','guest'].map(id=>({id,
      motion:{samples:[poseVan],read:()=>({...poseVan,x:.09})}}));
    const server=['driver',0,0,0,0];
    van.update({state:{mode:'walk'}},1/60,false,passengers,server);
    if(!van.riders[0].visible||!van.riders[1].visible||van.group.position.x!==.09)throw Error('Missing occupants');
    const cabEye=new T.PerspectiveCamera(51,1,.02,16);
    cabEye.position.set(-2.5,1.77,-5.5);cabEye.lookAt(0,1.13,-.5);
    await paired('vanPair',vanScene,cabEye);
    van.toggleDoor();
    van.update({state:{mode:'hotdog'},hotdogSeat:1,hotdogView:'first'},.2,false,[passengers[0]],server);
    if(!van.riders[0].visible||van.riders[1].visible||!van.interior?.visible)throw Error('Invalid passenger view');
    cabEye.position.set(.45,1.72,-1.04);cabEye.lookAt(-.4,1.53,-1.6);
    await paired('cabPair',vanScene,cabEye);
    // Verify the glass tint against a white card. This catches both a
    // double transparency pass and synthetic scene lights leaking into it.
    for(const o of van.group.children)o.visible=o===van.windshield;
    vanScene.background=new T.Color(0xffffff);
    cabEye.position.set(.09,1.65,-3.04);cabEye.lookAt(.09,1.65,0);
    await paired('windshieldPair',vanScene,cabEye);
    const glassMaterial=isolatedVehicleMaterial(screenGlass);
    if(glassMaterial!==isolatedVehicleMaterial(screenGlass))throw Error('Glass duplicated');
    let releases=0;
    glassMaterial.addEventListener('dispose',()=>releases++);
    screenGlass.dispose();
    if(releases!==1)throw Error('Glass lifetime mismatch');
    legacy.dispose();
    const error=await device.popErrorScope();
    renderer.dispose();
    return {...result,error:error?.message}
  },process.env.MOTORCYCLES==='1');
  console.log(values);
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  const dominant=(name,channel)=>assert.ok(values[name][channel]>24&&
    values[name].every((n,i)=>i===channel||n<values[name][channel]*.5),name);
  for(const name of ['body','distant','indoor','sleeve','outdoorSleeve'])dominant(name,0);
  for(const name of ['head','jacket'])dominant(name,1);
  dominant('hair',2);
  for(const name of ['cutout','moved','invisible'])assert.deepEqual(values[name],[0,0,0]);
  assert.notDeepEqual(values.sleeve,values.outdoorSleeve);
  for(const name of ['foot','cup','underCar','underBus'])assert.ok(values[name][0]<195,name);
  assert.deepEqual(values.hiddenBike,[255,255,255]);
  assert.ok(values.motoStop[0]>values.motoCoast[0]+70);
  assert.deepEqual(values.motoSteer,[0,0,0]);
  assert.ok(values.motoChrome[0]>8);
  assert.ok(values.motoContact[0]<160);
  dominant('motoGauge',1);
  for(const name of ['motoTurn','motoJacket'])assert.deepEqual(values[name],[0,0,0]);
  assert.ok(values.motoCloth[0]>40);
  assert.notDeepEqual(values.motoFallback,values.motoRear);
  dominant('motoRear',0);
  assert.ok(values.motoPane[2]>0&&values.motoRim[2]>values.motoPane[2]+10);
  for(const name of ['pack','helmet','cheek','wavy','iris'])assert.ok(values[name][0]>15,name);
  for(const name of ['movingPack','blink'])assert.deepEqual(values[name],[0,0,0]);
  assert.ok(values.sunlitWalker[0]>values.shadedWalker[0]+12);
  assert.ok(values.litIris[0]>15);
  for(const name of ['foam','coffee','fried','foodSleeve','glass'])assert.ok(values[name][0]>4,name);
  for(const name of ['eaten','dressed','depthPass'])assert.deepEqual(values[name],[0,0,0]);
  assert.deepEqual(values.cast,[0,255,0]);
  assert.deepEqual(values.uncast,[255,255,0]);
  assert.ok(values.steam[0]>0);
  for(const key of ['contactDay','contactWheel'])assert.ok(values[key][0]<195,key);
  assert.ok(values.picket[0]<60&&values.gap[0]===255);
  for(const name of ['steel','tie','ballast'])assert.ok(values[name][0]>3,name);
  // Each fixture needs a substantial silhouette, 99.5% overlap and
  // less than two bytes of average error. Exact driver equality is not
  // required at subpixel edges or between filtered texture samples.
  for(const name of ['standingPair','distantPair','fadingPair','sipPair','wavePair','walkingPair','dancePair','facePair',
    'remotebikePair','remoterecumbentPair','remotekayakPair','remotecarPair','driverPair','roomPair',
    'bikePair','recumbentPair','carPair','busPair','conePair','tenderPair','motoPair','seatPair',
    'rearLeftPair','rearRightPair','mirrorsPair','vanPair','cabPair','windshieldPair']){
    const [coverage,iou,mean]=values[name];
    assert.ok(coverage>700&&iou>.995&&mean<2,name+' '+JSON.stringify(values[name]))
  }
  assert.equal(values.jointBytes[0],4*values.jointBytes[1]);
  assert.equal(Object.keys(values.motorBytes).length,process.env.MOTORCYCLES==='1'?10:2);
  for(const [name,[before,after]] of Object.entries(values.motorBytes)){
    assert.ok(before>0&&after>0&&after<=before/3,name);
    if(!name.startsWith('sport')){
      const [coverage,iou,mean]=values[name+'Pair'];
      assert.ok(coverage>700&&iou>.995&&mean<2,name+' '+JSON.stringify(values[name+'Pair']))
    }
  }
  assert.ok(values.rearChange[0]>5,'No live rear view drawn in the cockpit');
  assert.ok(values.avatar[0]>700);
  for(const kind of ['drink','cone','tender']){
    const down=values[kind+'Down'],up=values[kind+'Up'];
    assert.ok(down[0]>6&&up[0]>6,kind);
    assert.ok(down[2]-up[2]>8,kind)
  }
  assert.ok(values.wave[0]>70&&values.walk[0]>500);
  assert.ok(values.dance[0]>500&&values.smile[0]>50);
  dominant('redCar',0);
  assert.deepEqual(values.plateStart,[0,0,0]);
  dominant('plate',1);
  assert.ok(values.braking[0]>values.coasting[0]+30);
  assert.ok(values.route[0]>values.blank[0]+100);
  assert.ok(values.closedDoor[0]>values.openDoor[0]+100);
  for(const key of ['stopSign','streetLabel'])dominant(key,0);
  dominant('foodCart',1);
  dominant('busStop',2);
  assert.ok(values.redSignal[0]>values.greenSignal[0]+100);
  for(const name of ['beer','indoorBeer','cloth','wheel','skin','sock','shoe','chain','frame']){
    assert.ok(values[name][0]>16,name)
  }
  assert.notDeepEqual(values.beer,values.indoorBeer);
  for(const name of ['maskedSleeve','spinning'])assert.deepEqual(values[name],[0,0,0])
}finally{await browser.close()}
