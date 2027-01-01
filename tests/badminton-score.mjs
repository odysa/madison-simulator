import assert from 'node:assert/strict';
import {Score} from '../src/badminton-score.js';

const play=(target,rallies)=>{
  const score=new Score(target);
  let changed=null;
  [...rallies].forEach((side,i)=>{if(score.add(+side))changed=i+1});
  return Object.assign(score,{at:changed})
};
const tie=n=>'01'.repeat(n);

// A game to 11 has no setting. 15 and 21 need two clear points up to a cap.
for(const [target,rallies,winner] of [
  [11,'0'.repeat(10),null],[11,'0'.repeat(11),0],[11,tie(10)+'1',1],
  [15,'0'.repeat(14)+'1'.repeat(13)+'0',0],[15,tie(14)+'0',null],[15,tie(14)+'00',0],
  [15,tie(20),null],[15,tie(20)+'1',1],
  [21,tie(20)+'0',null],[21,tie(20)+'00',0],[21,tie(29),null],[21,tie(29)+'1',1]
])assert.equal(play(target,rallies).winner,winner,target+' after '+rallies.length);
assert.deepEqual(play(21,tie(29)+'1').points,[29,30]);
assert.throws(()=>play(11,'0'.repeat(12)),RangeError);
assert.throws(()=>new Score(12),RangeError);

// Rally scoring: the winner serves next, from the side that fits the score.
const score=new Score(15);
assert(score.right);
score.add(0);assert.deepEqual([score.server,score.right],[0,false]);
score.add(1);assert.deepEqual([score.server,score.right],[1,false]);
score.add(1);assert.deepEqual([score.server,score.right],[1,true]);

assert.equal(play(15,'0'.repeat(14)).gamePoint,0);
assert.equal(play(15,tie(14)).gamePoint,null);
assert.equal(play(15,tie(14)+'1').gamePoint,1);
// At 20-all either side can win, so name the server.
assert.equal(play(15,tie(20)).gamePoint,1);
assert.equal(play(15,tie(20)+'1').gamePoint,null);

// Ends change once, when the leader first reaches 6, 8 or 11.
for(const [target,at] of [[11,6],[15,8],[21,11]]){
  assert.equal(play(target,'0'.repeat(at)).at,at);
  assert.equal(play(target,'0'.repeat(at-1)+'1'.repeat(at+1)).at,at-1+at);
  assert.equal(play(target,tie(at-1)).at,null)
}
console.log('Badminton scoring passed')
