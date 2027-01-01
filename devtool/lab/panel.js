// No persistent settings. Reload or visit the release to get a clean image.
const lab=globalThis.__lightLab={
  mode:0,gain:1,fix:false,hold:false,
  get stage(){return this.mode>=30&&this.mode<=48?this.mode:0},
  get component(){return this.stage?0:this.mode},
  get code(){return this.component+(this.fix?128:0)},
  get raw(){return [2,5,12,13,17,20,23,24,25,26,28,37,38,43,44,46,47,51,52,53,54,55,58,60,61,62,63,64,65,66].includes(this.mode)},
  get post(){return !this.component?0:this.raw?-256:(this.mode===19||this.mode===11)?-1:-this.gain},
  attach(g,ui){this.game=g;this.ui=ui;mount(g);this.sync?.()},
  replay(draw){
    this.replaying=true;
    try{draw()}finally{this.replaying=false}
  },
  change(mode){
    this.mode=mode;
    const g=this.game;
    g.optics.temporal?.reset();g.optics.rays?.reset();
    if(this.hold)this.replay(()=>g.render(0));
    this.refresh?.()
  }
};
export const views=[
 ['Scene',0,'Final image','Original exposure, tone mapping and post effects.'],
 ['Scene',15,'Lighting sum','Pre-fog lighting in display sRGB. Lower gain for highlights.'],
 ['Scene',22,'After fog','Emission and fog before camera processing.','gpu'],
 ['Sun',16,'Sun color','Pre-exposed sunlight at normal incidence. Black after sunset.'],
 ['Sun',1,'Sun incident','Includes surface angle, before shadows or albedo.'],
 ['Sun',2,'Sun shadow','White is blocked. Includes the weather profile.'],
 ['Sun',53,'Shadow cascades','Near to far in red, green, blue and gold. Blends follow the shadow atlas.'],
 ['Sun',3,'Sun diffuse','Direct diffuse after shadowing and surface response.'],
 ['Sun',8,'Sun specular','Reflected sunlight. Raise gain for dim highlights.'],
 ['Environment',4,'Sky incident','Skylight and probes before albedo and material AO.'],
 ['Environment',14,'Light probes','Spatial modulation of indirect lighting.'],
 ['Environment',17,'Screen AO','White is open. Filtered screen-space occlusion.','gl'],
 ['Environment',6,'Sky diffuse','Indirect diffuse with probes and AO. WebGPU includes night fill.'],
 ['Environment',9,'Sky specular','Environment reflections. See Glass for windows.'],
 ['Local lighting',7,'Local lights','Streetlights, window spill and local bounce. May be black by day.'],
 ['Local lighting',10,'Emission','Self-lit surfaces before bloom.'],
 ['Local lighting',18,'Glass','Window transmission mixed with reflections.'],
 ['Local lighting',21,'Leaf transmission','Light through thin leaves and petals.','gpu'],
 ['Local lighting',61,'Cluster load','White means 32 or more candidate lights in the visible cluster.','gpu'],
 ['Local lighting',62,'Window mask','Window blend weight. WebGL includes fully glazed panes.'],
 ['Atmosphere',27,'Fog color','Target color before weighting. Includes distant lake haze.'],
 ['Atmosphere',28,'Fog strength','Raw fog blend weight. White hides the surface, black is clear.'],
 ['Atmosphere',29,'Fog contribution','Fog color weighted in the original blend space. Raise gain to see thin haze.'],
 ['Atmosphere',49,'Sky color','Sky before camera processing. The lake has separate views.'],
 ['Atmosphere',50,'Sky scattering','Rayleigh and Mie terms from the atmospheric lookup before extinction.'],
 ['Atmosphere',51,'High clouds','Cirrus blend weight before lower clouds.'],
 ['Atmosphere',52,'Low clouds','Accumulated cloud opacity including the horizon fade.'],
 ['Weather',54,'Wetness','Surface wetness. WebGL covers selected paint and hardware.'],
 ['Weather',55,'Snow cover','Snow blend. WebGL covers selected paint and hardware.'],
 ['Lake',56,'Reflected light','Weighted environment and planar reflections before glitter.'],
 ['Lake',57,'Water body','Weighted lake color with depth and shallow bed detail.'],
 ['Lake',58,'Reflectivity','Angle-dependent reflection weight before foam.'],
 ['Lake',59,'Wave crests','Direct light on breaking crests, excluding boat wakes.'],
 ['Lake',63,'Planar mask','Planar sample weight before blending with the water body.'],
 ['PBR materials',11,'Albedo','Base color after tint and weather. Gain is locked.'],
 ['PBR materials',64,'Albedo density','Base color texture density.'],
 ['PBR materials',65,'Normal density','Normal texture density.'],
 ['PBR materials',66,'Roughness density','Roughness texture density.'],
 ['PBR materials',24,'Albedo range','Red is high, cyan is low. Neutral grays 30–240/255 are in range. Review purple separately.'],
 ['PBR materials',26,'RGB overflow','Channels above 1 light up. Yellow means both red and green exceed 1.'],
 ['PBR materials',25,'Linear luma','Linear Rec. 709 luminance. Raw grayscale without display encoding.'],
 ['PBR materials',5,'Material AO','White is open. Dark areas indicate self-occlusion.'],
 ['PBR materials',12,'World normal','World XYZ maps to RGB from −1 to 1.'],
 ['PBR materials',60,'Normal detail','Length of the difference between shading and reference normals, scaled by four.'],
 ['PBR materials',13,'Roughness','White is rough, black is smooth.'],
 ['PBR materials',20,'Metallic','White is metal. WebGL shows explicit metal parameters only.'],
 ['Post stages',30,'Before post','Complete scene before anti-aliasing and color grading.'],
 ['Post stages',31,'After spatial AA','Edge filtering before bloom.'],
 ['Post stages',39,'Light correction','After window spill, tracing and AO. Before bloom.','gl'],
 ['Post stages',34,'After bloom','Glow added to the scene.'],
 ['Post stages',40,'After light shafts','After scattering, before lens flare.','gl'],
 ['Post stages',42,'After flare','Lens flare added before exposure.','gl'],
 ['Post stages',35,'After exposure','Camera exposure before color grading.'],
 ['Post stages',36,'Color grade','Shadow and highlight tints before highlight compression.'],
 ['Post stages',37,'Tone map','Highlight roll-off and sRGB encoding before contrast.'],
 ['Post stages',38,'Contrast','Final contrast curve. WebGL still has dither and temporal processing.'],
 ['Post stages',46,'Before temporal','Dithered frame. Return to Final image for temporal filtering and sharpening.','gl'],
 ['Post buffers',32,'Bright pass','Bloom source. WebGL shows the decoded light field.'],
 ['Post buffers',33,'Bloom buffer','Filtered glow before compositing.'],
 ['Post buffers',41,'Lens flare','Lens contribution only. Can be black if the sun is out of frame.','gl'],
 ['Post buffers',43,'Scene depth','Black at the camera, white at 100 m and beyond.','gl'],
 ['Post buffers',44,'Ray confidence','White is high confidence. Black when tracing is disabled.','gl'],
 ['Post buffers',45,'Ray correction','Midgray is unchanged. Darker subtracts light, brighter adds it.','gl'],
 ['Post buffers',47,'Raw occlusion','Before filtering and surface masking. White is blocked.','gl'],
 ['Post buffers',48,'Window spill','Screen-space contribution from local lights.','gl'],
 ['Checks',23,'Coverage','White marks surfaces included in the lighting sum check.','gpu'],
 ['Checks',19,'Sum error','Absolute linear lighting error at 1024×. Expect black within coverage.','gpu']
];
function mount(g){
 const backend=g.native?'gpu':'gl';
 const notes=backend==='gl'?{
   50:'Clear sky panorama before cloud mixing. This renderer has no separate scattering lookup.',
   51:'No separate cirrus layer on WebGL. The cloud deck is shown in Low clouds.',
   52:'Cloud deck blend weight, including the night sky transition.',
   53:'Near and far shadow maps in red and green. Colors mix in the transition zone.',
   40:'After forward scattering and before tone mapping.',
   41:'No separate lens flare on this renderer. The contribution is zero.',
   42:'Same as After light shafts because WebGL has no separate lens flare.'
 }:{5:'No separate material occlusion multiplier on this lighting path. White means fully open.'};
 const categories=new Map(),byId=new Map();
 for(const [category,id,name,description,limit] of views){
   if(limit&&limit!==backend)continue;
   if(!categories.has(category))categories.set(category,[]);
   if(byId.has(id))throw Error('Duplicate debug view '+id);
   const item={category,id,name,description:notes[id]||description};
   categories.get(category).push(item);
   byId.set(id,item)
 }
 // The scanner needs the full supported list even when one category is visible.
 lab.available=Object.freeze([...byId.keys()]);
 const box=document.createElement('aside');
 box.id='light-lab';box.lang='en';
 box.innerHTML=`<style>
 #light-lab{all:initial;position:fixed;display:block;z-index:45;right:max(12px,env(safe-area-inset-right));top:calc(213px + env(safe-area-inset-top));max-height:calc(100dvh - 238px - env(safe-area-inset-top));overflow:auto;box-sizing:border-box;font:13px/1.45 system-ui,sans-serif;color:#fff;background:rgba(19,24,24,.92);border:1px solid #fff3;border-radius:16px;box-shadow:0 4px 20px #0003;width:min(234px,72vw);padding:8px;pointer-events:auto;overscroll-behavior:contain;touch-action:pan-y;color-scheme:dark}
 #light-lab[hidden],#light-lab [hidden],#light-lab[data-mini] .body{display:none!important}
 #light-lab *{box-sizing:border-box;letter-spacing:normal}
 #light-lab button,#light-lab select{appearance:auto;min-width:0;display:block;position:static;margin:0;padding:6px 8px;width:100%;height:40px;background:#ffffff14;border:0;border-radius:9px;color:white;font:inherit;cursor:pointer;touch-action:manipulation}
 #light-lab select{font-size:16px;appearance:none;padding-right:24px;background:#ffffff16 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='7'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23fff' fill='none' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 8px center}#light-lab option,#light-lab optgroup{background:#202829;color:white}
 #light-lab .bar{display:flex;gap:6px;align-items:center;justify-content:space-between}#light-lab .body{display:grid;gap:7px}
 #light-lab .picker{display:grid;gap:3px;min-width:0}
 #light-lab .picker label{display:block;text-align:left;color:#cbd2d0;font-size:11px;font-weight:600;padding-left:4px}
 #light-lab #lab-head{background:#202627;position:sticky;top:0;z-index:1;font-size:12px;font-weight:650;padding:0 4px;height:34px;color:#ffda93}
 #light-lab small{display:block;font-size:12px;line-height:1.5;color:#dededb;padding:0 3px}
 #light-lab button[aria-pressed=true]{background:#f7cf86;color:#161812;opacity:1;text-shadow:none}
 #light-lab #lab-gain{width:54%;font-size:14px;flex-shrink:0}
 #light-lab button:disabled,#light-lab select:disabled{opacity:.45;cursor:default}
 #light-lab[data-mini]{width:auto;padding:3px 8px}
 #light-lab #lab-legend{font-size:12px;line-height:1.45;padding:0 3px;color:#e0e5e2}
 #light-lab .swatches{display:grid;grid-template-columns:1fr 1fr;gap:4px}
 #light-lab .swatches span{display:flex;gap:6px;align-items:center}
 #light-lab .swatches i{height:11px;width:11px;border-radius:3px;box-shadow:inset 0 0 0 1px #fff4}
 #light-lab summary{padding:6px 0;color:#fff;cursor:pointer;touch-action:manipulation}
 #light-lab .targets{display:grid;grid-template-columns:1fr auto;gap:2px 5px;font-variant-numeric:tabular-nums}
 #light-lab .targets span:nth-child(even){text-align:right}
 #light-lab a{color:#afdaca;font-size:12px;text-decoration:underline}
 @media(max-height:575px){#light-lab{right:max(9px,env(safe-area-inset-right));top:76px;max-height:calc(100dvh - 93px);width:min(224px,72vw)}#light-lab[data-mini]{top:min(calc(194px + env(safe-area-inset-top)),100dvh - 45px)}}
 </style>
 <button type="button" class="bar" id="lab-head" aria-expanded="false"><span id="lab-caption">Light Lab · ${g.native?'WebGPU':'WebGL 2'}</span><span id="lab-fold">+</span></button>
 <div class="body">
 <div class="picker"><label for="lab-category">Category</label><select id="lab-category"></select></div>
 <div class="picker"><label for="lab-mode">View</label><select id="lab-mode" aria-describedby="lab-note"></select></div>
 <div id="lab-legend" hidden>
 <div class="swatches" aria-label="Texture density">
 <span><i style="background:#1a5cfc"></i>Low</span>
 <span><i style="background:#24d654"></i>On target</span>
 <span><i style="background:#ff2e1a"></i>High</span>
 <span><i style="background:#404040"></i>No map*</span>
 </div>
 <details><summary>Targets · texels/m</summary><div class="targets">
 <span>Stone, 0–4 m</span><span>384–512</span>
 <span>General, 0–4 m</span><span>128–256</span>
 <span>Signs, 0–4 m</span><span>512–768</span>
 <span>25–50 m</span><span>64–128</span>
 <span>65 m and beyond</span><span>32–64</span>
 </div><small>Targets blend smoothly at 4–25 m and 50–65 m. *Gray or black can mean an uninstrumented path. Primary map at mip 0. Secondary height detail is excluded.</small></details>
 </div>
 <div class="bar"><button type="button" id="lab-pause" aria-pressed="false">Freeze</button><select aria-label="Display gain" id="lab-gain"><option value=".0625">× 1/16</option><option value=".25">× 1/4</option><option value=".5">× 1/2</option><option selected value="1">× 1</option><option value="2">× 2</option><option value="4">× 4</option><option value="16">× 16</option></select></div>
 <small id="lab-note" aria-live="polite"></small>
 <button type="button" id="lab-fix" aria-pressed="false" hidden>Compare wall normals</button>
 <div class="bar"><span>Development build</span><button type="button" style="width:auto;height:30px" id="lab-reset">Reset</button></div>
 </div>`;
 box.dataset.mini='';document.body.append(box);
 const el=id=>box.querySelector('#lab-'+id);
 const select=el('mode'),category=el('category');
 let activeGroup;
 for(const group of categories.keys())category.add(new Option(group,group));
 const showGroup=group=>{
   category.value=group;
   if(group===activeGroup)return;
   activeGroup=group;
   select.replaceChildren(...categories.get(group).map(({id,name})=>new Option(name,String(id))));
 };
 for(const type of ['pointerdown','pointerup','touchstart','touchend','click','keydown','keyup','wheel'])
   box.addEventListener(type,e=>e.stopPropagation());
 const pressed=(id,v)=>el(id).setAttribute('aria-pressed',String(v));
 lab.refresh=()=>{
   const item=byId.get(lab.mode);
   if(item)showGroup(item.category);
   select.value=String(lab.mode);
   const density=lab.mode>=64&&lab.mode<=66;
   el('legend').hidden=!density;
   el('gain').disabled=!lab.mode||lab.raw||lab.mode===19||lab.mode===11;
   el('gain').value=String(el('gain').disabled?1:lab.gain);
   el('pause').textContent=lab.hold?'Resume':'Freeze';
   const description=lab.mode===10?(g.native?'Signs and emitters. See Glass for interiors.':'Includes window lights, overlapping Glass.'):item?.description;
   el('note').textContent=description?description+(lab.component&&!density?' Unsupported paths stay black.':''):'View unavailable on this renderer.';
   el('caption').textContent=box.hasAttribute('data-mini')?(item?.name??'Unavailable')+' · '+(lab.hold?'Frozen':'Live'):'Light Lab · '+(g.native?'WebGPU':'WebGL 2');
   el('fix').hidden=!g.native||![0,15,18,22].includes(lab.mode)&&!lab.fix;
   el('fix').textContent=lab.fix?'Wall normals active':'Compare wall normals';
   pressed('pause',lab.hold);pressed('fix',lab.fix)
 };
 el('head').onclick=()=>{
   const mini=box.toggleAttribute('data-mini');
   box.scrollTop=0;lab.refresh();
   el('fold').textContent=mini?'+':'−';el('head').setAttribute('aria-expanded',String(!mini))
 };
 category.onchange=()=>{
   box.scrollTop=0;
   lab.change(categories.get(category.value)[0].id)
 };
 select.onchange=()=>lab.change(+select.value);
 el('gain').onchange=()=>{lab.gain=+el('gain').value;lab.change(lab.mode)};
 el('pause').onclick=()=>{lab.hold=!lab.hold;lab.refresh()};
 el('fix').onclick=()=>{lab.fix=!lab.fix;lab.change(lab.mode)};
 el('reset').onclick=()=>{box.scrollTop=0;lab.fix=false;lab.gain=1;lab.change(0)};
 const hud=document.querySelector('#hud');
 const sync=()=>{
   box.hidden=hud.hidden;
   if(hud.hidden&&lab.hold){lab.hold=false;lab.refresh()}
 };
 new MutationObserver(sync).observe(hud,{attributes:true,attributeFilter:['hidden']});
 sync();lab.refresh()
}
