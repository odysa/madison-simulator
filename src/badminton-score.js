// One game to 11, 15 or 21. Laws of Badminton 6.0, in force from 4 January
// 2027, make 15 the standard game (7.2, 7.4, 7.5). A game to 11 comes from
// the best-of-five alternative, which has no setting. A game to 21 is the
// single-game alternative. Its text leaves out 20-all and 29-all, so those
// follow the rule for three games to 21 in the same document.
// https://extranet.bwf.sport/docs/document-system/81/1466/1470/Section%204.1%20-%20Laws%20of%20Badminton%20-%2004%20January%202027%20V6.0.pdf
export const RULES={
  11:{win:11,lead:1,cap:11,ends:6},
  15:{win:15,lead:2,cap:21,ends:8},
  21:{win:21,lead:2,cap:30,ends:11}
};
export class Score{
  constructor(target=15,server=0){
    this.rule=RULES[target];
    if(!this.rule)throw RangeError('Choose 11, 15 or 21 points');
    this.target=target;this.server=server;
    this.points=[0,0];this.winner=null;this.changed=false
  }
  // An even score serves from the right court, an odd score from the left.
  get right(){return this.points[this.server]%2===0}
  takes(side){
    const {win,lead,cap}=this.rule,n=this.points[side]+1;
    return n>=cap||n>=win&&n-this.points[1-side]>=lead
  }
  // Returns true when the players change ends, once per game.
  add(side){
    if(this.winner!==null)throw RangeError('Game over');
    if(this.takes(side))this.winner=side;
    this.points[side]++;this.server=side;
    if(this.changed||this.winner!==null||this.points[side]<this.rule.ends)return false;
    return this.changed=true
  }
  // Whoever would win the game on the next rally, the server first.
  get gamePoint(){
    if(this.winner!==null)return null;
    return [this.server,1-this.server].find(i=>this.takes(i))??null
  }
}
