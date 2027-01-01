// A 144-spark shell has nine immutable Float32 streams. The 26 split
// stars have three extra axes. Reuse one small arena for all shells and
// copy only the completed prefix back into the live instance buffer.
const cache=new WeakMap(),failed=new WeakSet();
const inputs=['vx','vy','vz','r','g','b','life','size','phase'];
const axes=['splitAxisX','splitAxisY','splitAxisZ'];
export function sparkTrails(wasm,s,time,fade,reduce,split,target,first){
  if(!wasm?.spark_trails||failed.has(wasm)||s.sparkCount>144||s.trailSteps>5||
     s.type===3&&s.sparkCount>26)return;
  try{
    const {memory}=wasm;
    let c=cache.get(memory);
    if(!c||c.input.buffer!==memory.buffer){
      const base=wasm.spark_input();
      c={input:new Float32Array(memory.buffer,base,9*144+3*26)};
      cache.set(memory,c)
    }
    const {input}=c;
    for(let i=0;i<inputs.length;i++)input.set(s[inputs[i]],144*i);
    if(s.type===3)for(let i=0;i<3;i++)input.set(s[axes[i]],9*144+26*i);
    const n=wasm.spark_trails(s.sparkCount,s.type,s.trailSteps,s.trailDt,time,
      s.drag,s.gravity,s.apexX,s.apexY,s.apexZ,fade,s.crackle,reduce,split,
      s.secondaryColor[0],s.secondaryColor[1],s.secondaryColor[2]);
    const energy=wasm.spark_energy();
    if(n<0||n>5*s.sparkCount||!Number.isFinite(energy))throw Error('Invalid spark stream');
    const take=Math.min(n,target.length/12-first);
    if(take)target.set(new Float32Array(memory.buffer,wasm.spark_output(),12*take),first*12);
    return {count:first+take,energy}
  }catch{
    failed.add(wasm);
    // No scheduler, age, audio or seed changes have taken place here.
  }
}
