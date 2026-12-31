// Place the walker in a clear aisle, facing the nearest free seat. The
// interaction itself still goes through the keyboard or the touch HUD.
export async function atChair(page,index){
  return page.evaluate(async index=>{
    const {selectChair}=await import('/src/indoor-chair.js');
    const {game:g,player:p,counters,indoors}=tour,r=g.interior,a=r.seats[index];
    for(let i=0;i<360;i+=12){
      for(const d of [.84,.63,1.15]){
        const yaw=a.yaw+i,rad=yaw*Math.PI/180;
        const q={x:a.x-d*Math.sin(rad),z:a.z+d*Math.cos(rad),yaw,pitch:-20};
        if(!r.blocked(q.x,q.z,.265)&&selectChair(r,q)===a&&p.enter(r,q)){
          counters.update();indoors.update();
          if(indoors.seat===a){g.force=true;return {index,x:a.x,z:a.z,y:a.y,from:q}}
        }
      }
    }
    throw Error('Could not approach seat '+index)
  },index)
}
