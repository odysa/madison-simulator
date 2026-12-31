// Pixel rectangles in our original decorative painting sheet. Images are
// sampled bottom-up on the local wall, from a top-down WebP in memory.
export const paintings={
  toast:[0,0,768,448],lecture:[768,0,768,448],bard:[1536,0,256,320],skipper:[1792,0,256,320],
  der:[1536,320,512,128],fields:[0,448,1024,384],vine:[1024,448,1024,384],
  lute:[0,832,256,320],owl:[256,832,256,320],press:[512,832,256,320],
  crew:[768,832,256,320],book:[1024,832,256,320],horn:[1280,832,256,320],
  medal:[1536,832,256,240],shield:[1792,832,128,144],shield2:[1920,832,128,144],
  exit:[1792,976,256,96],lakesign:[1536,1072,512,80],
  banner:[0,1152,640,160],stift:[640,1152,512,160],taps:[1152,1152,768,208],
  menu:[0,1312,1056,224],order:[1056,1360,352,112],pickup:[1408,1360,352,112],
  tapsLeft:[1760,1360,144,176],tapsRight:[1904,1360,144,176],note:[1920,1152,128,208],
  kitchen:[1056,1472,352,64],arrow:[1408,1472,352,64],
  carving1:[0,1536,576,512],carving2:[576,1536,576,512],
  lake:[1152,1536,608,130],regatta:[1152,1666,608,158],drink:[1760,1536,288,432],
  badge:[1152,1824,144,144],pool:[1296,1824,464,144],
  shelf:[1152,1968,384,80],label:[1536,1968,320,80],mark:[1856,1968,192,80]
};
export function ink(name){
  const [x,y,w,h]=paintings[name];
  return [x+2,y+h-2,w-4,4-h]
}
