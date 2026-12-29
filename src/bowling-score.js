// A short game uses the ordinary tenth-frame rules in its last frame.
// The card stores physical pinfall. A mark and the cumulative score can
// be derived from it independently, even with two bowlers taking turns.
export class Scorecard{
  constructor(players=1,frames=3){
    this.players=players===2?2:1;
    this.frames=frames===10?10:3;
    this.rows=Array.from({length:this.players},()=>Array.from({length:this.frames},()=>[]));
    this.turn=this.frame=0;
    this.left=10;
    this.finished=false
  }
  get next(){return this.rows[this.turn][this.frame].length+1}
  // Only a strike or spare in the last frame earns extra rolls.
  get bonus(){
    return this.frame===this.frames-1&&this.rows[this.turn][this.frame].reduce((sum,n)=>sum+n,0)>=10
  }
  add(count){
    if(this.finished||!Number.isInteger(count)||count<0||count>this.left)throw RangeError('Invalid pinfall');
    const {turn,frame,left}=this,row=this.rows[turn][frame];
    row.push(count);
    const last=frame===this.frames-1;
    const done=last?row.length===3||row.length===2&&row[0]+row[1]<10:
      row[0]===10||row.length===2;
    const fresh=done||count===left;
    this.left=fresh?10:left-count;
    if(done){
      if(turn+1<this.players)this.turn++;
      else if(last)this.finished=true;
      else{this.turn=0;this.frame++}
    }
    return {turn,frame,shot:row.length,count,done,fresh,mark:this.mark(row,row.length-1)}
  }
  mark(row,i){
    if(i>=row.length)return '';
    const n=row[i];
    if(i&&row[i-1]<10&&(i===1||row[0]===10)&&row[i-1]+n===10)return '/';
    return n===10?'X':n===0?'–':String(n)
  }
  scores(player){
    const row=this.rows[player],pins=row.flat();
    let offset=0,sum=0;
    return row.map((f,i)=>{
      const start=offset;
      offset+=f.length;
      if(f.length<2&&f[0]!==10)return null;
      const needsThree=f[0]===10||f[0]+f[1]===10;
      const length=needsThree?3:2;
      if(i===this.frames-1&&f.length<length||start+length>pins.length)return null;
      for(let j=0;j<length;j++)sum+=pins[start+j];
      return sum
    })
  }
  total(player){return this.scores(player).filter(n=>n!==null).at(-1)??0}
  get winner(){
    if(!this.finished||this.players<2)return null;
    const a=this.total(0),b=this.total(1);
    return a===b?null:a>b?0:1
  }
}
