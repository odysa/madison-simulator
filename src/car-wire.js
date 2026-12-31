// Immutable pickup position in cm, model seed, and 0 while the NPC exits.
export function validCar(v){
  return Array.isArray(v)&&v.length===5&&v.every(Number.isInteger)&&
    (v[0]===1||v[0]===2)&&v[1]>=-358400&&v[1]<=179200&&v[2]>=-179200&&
    v[2]<=128000&&v[3]>=0&&v[3]<=3071&&(v[4]===0||v[4]===1)
}
