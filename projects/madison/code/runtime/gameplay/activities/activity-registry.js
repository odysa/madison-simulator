// Keep venue lookup synchronous. Sessions own their animation loops, input
// and GPU resources between open() and close(). Reopening resumes local play.
export const activities={
  pool:{load:()=>import('#src/pool.js').then(m=>m.PoolSession)},
  bags:{venue:'terrace',load:()=>import('#src/bags-session.js').then(m=>m.BagsSession)},
  bowling:{venue:'union',load:()=>import('#src/bowling-session.js').then(m=>m.BowlingSession)},
  fieldgoal:{venue:'stadium',load:()=>import('#src/field-goal-session.js').then(m=>m.FieldGoalSession)},
  badminton:{venue:'nick',load:()=>import('#src/badminton-session.js').then(m=>m.BadmintonSession)}
};

export class ActivityRegistry{
  constructor(entries=activities){
    this.entries=entries;
    this.loads=new Map();
    this.sessions=new Map();
    this.generation=0
  }
  load(id){
    if(!this.loads.has(id)){
      const pending=this.entries[id].load().catch(error=>{
        this.loads.delete(id);
        throw error
      });
      this.loads.set(id,pending)
    }
    return this.loads.get(id)
  }
  preload(id){
    // The explicit launch handles errors and can retry a failed preload.
    if(Object.hasOwn(this.entries,id))this.load(id).catch(()=>{})
  }
  async open(id,context){
    const generation=++this.generation;
    let Session;
    try{Session=await this.load(id)}
    catch(error){
      if(generation!==this.generation)return;
      throw error
    }
    if(generation!==this.generation)return;
    const session=this.sessions.get(id)??new Session(context);
    this.sessions.set(id,session);
    try{
      session.open();
      return session
    }catch(error){
      this.sessions.delete(id);
      session.close(false);
      throw error
    }
  }
  clear(){
    this.generation++;
    for(const session of this.sessions.values())session.close(false);
    this.sessions.clear()
  }
}
