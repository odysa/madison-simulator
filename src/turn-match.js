// Friend Room pose links are unordered and lossy. A guest requests the next
// committed input by index until it arrives. Only the host appends to the log.
// Keep an entire casual match in memory for late watchers and returning peers.
const limit=512;
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const coord=n=>Math.round(n*10000);
const busy=g=>g.rolling||g.playing||g.moving;

// Compare settled positions and scores before accepting the next input.
// No remote score, turn number or physics object is installed in a simulation.
export function stateKey(g){
  const state=g.balls?[g.groups,g.inHand,g.breaking,g.winner,
    g.balls.map(b=>b.pocketed?null:[coord(b.x),coord(b.z)])]:
    g.bags?[g.points,g.random,g.bags.map(b=>[b.phase,coord(b.x),coord(b.p)])]:
    [g.card.rows,g.standing.map(p=>[p.id,coord(p.p.x),coord(p.p.z)])];
  return JSON.stringify([g.turn,g.finished,state])
}

function apply(game,g,input){
  if(busy(g)||g.finished||!Array.isArray(input)||input.length!==3||!input.every(Number.isFinite))return false;
  const [a,b,c]=input;
  if(game==='pool'){
    if(a===0)return g.placing&&g.place(b,c);
    return a===1&&Math.abs(b)<=Math.PI&&c>=4&&c<=100&&g.hit(Math.cos(b),Math.sin(b),c/100)
  }
  if(game==='bags')return Math.abs(a)<=.47&&b>=-.04&&b<=1.4092&&(c===0||c===1)&&
    g.toss({x:a,p:b,loft:!!c});
  return game==='bowling'&&Math.abs(a)<=.78&&b>=0&&b<=100&&Math.abs(c)<=100&&
    g.roll({aim:a,power:b,hook:c})
}

export class TurnMatch{
  constructor(game,room,adapter){
    this.game=game;
    this.room=room;
    this.adapter=adapter;
    this.offers=new Map();
    this.end()
  }
  end(){
    this.host=null;
    this.player=null;
    this.log=[];
    this.pending=null;
    this.seat=-1;
    this.synced=false;
    this.error='';
    this.last=-Infinity;
    this.latest=0
  }
  get local(){return this.host===this.room.id&&!!this.host}
  get sim(){return this.adapter.sim}
  get connected(){return !this.room.closed&&this.room.status==='live'&&performance.now()-this.last<5000}
  get ready(){
    return this.connected&&this.synced&&!this.error&&!this.pending&&this.log.length<limit&&
      this.seat===this.sim.turn&&!busy(this.sim)&&!this.sim.finished
  }
  get status(){
    if(!this.host)return '';
    if(this.room.closed)return 'Room closed';
    if(this.error)return this.error;
    if(this.local&&!this.player)return 'Waiting for a friend';
    if(!this.connected)return 'Waiting for connection';
    if(this.log.length>=limit)return 'Match limit reached';
    if(this.sim.finished)return 'Match complete';
    if(this.pending)return 'Sending…';
    if(!this.synced)return 'Syncing…';
    if(this.seat<0)return 'Watching';
    return this.ready?'Your turn':'Player '+(this.seat+1)
  }
  start(host,seed,play){
    this.end();
    this.host=host;
    this.seed=seed;
    this.play=play;
    if(this.local)this.seat=0;
    this.adapter.reset(seed)
  }
  send(id,...message){
    const text=JSON.stringify({turns:[this.game,this.seed,...message]});
    if(text.length<=512)this.room.connections.get(id)?.send(text)
  }
  tick(){
    for(const [id,offer] of this.offers)if(performance.now()-offer.time>4000||!this.room.peers.has(id))this.offers.delete(id);
    if(!this.host||this.room.closed||this.room.status!=='live')return;
    if(this.local){
      if(this.player&&!this.room.peers.has(this.player)){
        this.player=null;
        this.synced=false
      }
      for(const id of this.room.connections.keys())this.send(id,'offer',!this.player||id===this.player)
    }else if(!this.error&&!busy(this.sim)){
      this.send(this.host,'next',this.log.length,this.play,this.pending,this.pending?stateKey(this.sim):null)
    }
  }
  submit(input){
    if(!this.ready)return;
    if(this.local)this.commit(input,false);
    else{
      this.pending=input;
      this.tick()
    }
  }
  commit(input,catchUp){
    if(this.log.length>=limit||!apply(this.game,this.sim,input))return false;
    this.log.push(input);
    this.pending=null;
    if(catchUp){
      const g=this.sim,event=g.onEvent;
      g.onEvent=null;
      try{for(let i=0;i<300&&busy(g);i++)g.step(.2)}
      finally{g.onEvent=event}
    }
    this.adapter.played(input,catchUp);
    return true
  }
  receive(id,packet){
    if(this.room.status!=='live'||!this.room.peers.has(id)||!Array.isArray(packet)||packet[0]!==this.game||!uint(packet[1]))return;
    const [,seed,kind,n,a,b,c,d]=packet;
    if(kind==='offer'&&typeof n==='boolean'){
      this.offers.set(id,{seed,free:n,time:performance.now()});
      return
    }
    if(!this.host||this.room.closed||seed!==this.seed||!uint(n)||n>limit)return;
    if(this.local&&kind==='next'&&typeof a==='boolean'&&n<=this.log.length){
      if(!this.player&&a)this.player=id;
      const seat=this.player===id&&a?1:-1;
      if(seat===1){
        this.last=performance.now();
        this.synced=n===this.log.length;
        if(b&&this.sim.turn===1&&this.synced&&!busy(this.sim)&&!this.adapter.paused){
          if(c!==stateKey(this.sim)||!this.commit(b,false)){this.send(id,'reject',n);return}
        }
      }
      const next=this.log[n]??null;
      this.send(id,'state',n,seat,this.log.length,next,next||busy(this.sim)?null:stateKey(this.sim));
      return
    }
    if(this.local||id!==this.host||n!==this.log.length||this.error)return;
    if(kind==='reject'&&this.pending){this.pending=null;this.error='Move rejected · rejoin';return}
    if(kind!=='state'||(a!==1&&a!==-1)||!uint(b)||b<n||b>limit||b<this.latest||busy(this.sim))return;
    this.latest=b;
    this.last=performance.now();
    this.seat=a;
    this.synced=false;
    if(n<b){
      if(!this.commit(c,n+1<b))this.error='Replay failed · rejoin'
    }else if(typeof d==='string'){
      if(d!==stateKey(this.sim))this.error='State differs · rejoin';
      else this.synced=true
    }
  }
}
