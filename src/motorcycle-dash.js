// The motorcycle's dash: speed, gear, posted limit and the time of day on one
// small canvas, drawn by face() of the motorcycle's model. What moves all the
// time, like a rev bar, is in its gauge, which the cockpit's shader draws. This
// picture is only made again when a number changes.
//   const dash=new Dash(bike,model);  dash.show({mph,gear,limit});  dash.texture
import * as T from 'three';

const font='"DM Sans Variable",sans-serif';
export const clock=(d=new Date())=>(d.getHours()%12||12)+':'+String(d.getMinutes()).padStart(2,'0');

export class Dash{
  constructor({dash:[W,H]},{face}){
    this.shown='';this.face=face;this.size=[W,H];
    if(typeof document==='undefined'){
      this.texture=new T.DataTexture(new Uint8Array([11,13,16,255]),1,1);this.texture.needsUpdate=true;return
    }
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    this.ink=canvas.getContext('2d',{alpha:false});
    const t=this.texture=new T.CanvasTexture(canvas);
    t.colorSpace=T.NoColorSpace;t.anisotropy=4
  }
  // mph is a whole number, gear 0 is neutral, limit 0 shows no sign, trip is in miles.
  show({mph=0,gear=0,limit=0,time=clock(),trip=0}={}){
    const key=[mph,gear,limit,time,trip].join();
    if(key===this.shown)return false;
    this.shown=key;
    const c=this.ink,[W,H]=this.size;
    if(!c)return true;
    const text=(words,x,y,size,color,weight=600,align='left')=>{
      c.font=`${weight} ${size}px ${font}`;c.fillStyle=color;c.textAlign=align;c.fillText(words,x,y)
    };
    const box=(x,y,w,h,r,fill,line,thick=0)=>{
      c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
      if(thick){c.lineWidth=thick;c.strokeStyle=line;c.stroke()}
    };
    this.face(c,{mph,gear,limit,time,trip},{W,H,text,box});
    this.texture.needsUpdate=true;return true
  }
  dispose(){this.texture.dispose()}
}
