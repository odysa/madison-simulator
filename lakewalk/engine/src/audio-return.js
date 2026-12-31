// A mobile browser can report "running" before the device clock restarts.
// Check the clock after foreground events only. Never keep an interval or
// wait for a pending WebKit resume promise before handling a real gesture.
export class AudioReturn {
  constructor(owner){
    this.owner=owner;
    this.parked=false;
    this.cancel()
  }
  cancel(){
    clearTimeout(this.timer);
    this.pending=null;
    this.needsInput=false
  }
  get hidden(){return this.parked||document.hidden}
  active(a){return a&&a===this.owner.ctx&&this.owner.enabled&&!this.hidden}
  listen(){
    if(this.listening)return;
    this.listening=true;
    const park=()=>{
      this.parked=true;this.cancel();this.owner.fade()
    };
    const show=()=>{
      if(document.hidden)return;
      this.parked=false;
      this.wake(true)
    };
    document.addEventListener('visibilitychange',()=>document.hidden?park():show());
    document.addEventListener('freeze',park);
    document.addEventListener('resume',show);
    window.addEventListener('pagehide',park);
    window.addEventListener('pageshow',show);
    window.addEventListener('focus',show);
    const gesture=()=>this.wake(false,true);
    for(const event of ['pointerdown','pointerup','touchend','keydown','click'])
      window.addEventListener(event,gesture,{capture:true,passive:true})
  }
  changed(a){
    if(!this.active(a))return;
    if(a.state==='running'){
      if(this.pending)this.pending.requested=false;
      this.owner.restore()
    }
    else if(!this.pending&&!this.needsInput&&a.state!=='closed')this.wake(true)
  }
  wake(foreground=false,gesture=false){
    const a=this.owner.ctx;
    if(!this.active(a))return;
    if(a.state==='closed'){
      this.cancel();
      this.owner.replaceClosed();
      return
    }
    if(this.pending){
      // Do this synchronously, including when the automatic request is
      // still pending. A deferred call can lose transient user activation.
      if(a.state!=='running'){
        if(gesture||!this.pending.requested)this.resume(a)
      }else if(foreground)this.owner.restore();
      return
    }
    if(!foreground&&!this.needsInput&&a.state==='running')return;
    const retry=this.needsInput&&gesture;
    this.needsInput=false;
    const attempt=this.pending={a,time:a.currentTime};
    if(retry&&a.state==='running')return this.restart(attempt,true);
    if(a.state!=='running')this.resume(a);
    else this.owner.restore();
    this.check(attempt,false)
  }
  resume(a){
    this.pending.requested=true;
    try{a.resume().catch(()=>{})}catch{}
  }
  check(attempt,restarted){
    const {a}=attempt;
    this.timer=setTimeout(()=>{
      if(this.pending!==attempt||!this.active(a))return;
      if(a.state==='closed')return this.owner.replaceClosed();
      if(a.state==='running'&&a.currentTime>attempt.time){
        this.cancel();
        this.owner.restore()
      }else if(!restarted)this.restart(attempt);
      else{
        this.pending=null;
        this.needsInput=true
      }
    },restarted?450:240)
  }
  restart(attempt,gesture=false){
    const {a}=attempt;
    // One suspend/resume cycle per attempt. Some interrupted devices
    // settle neither promise. A watchdog must not race a later tab switch.
    let sent=false;
    const resume=()=>{
      if(sent||this.pending!==attempt||!this.active(a))return;
      sent=true;
      clearTimeout(this.timer);
      attempt.time=a.currentTime;
      this.resume(a);
      this.check(attempt,true)
    };
    this.timer=setTimeout(resume,180);
    try{a.suspend().then(resume,resume)}catch{resume()}
    // If the automatic cycle already failed while falsely reporting
    // running, queue both commands in the next real activation turn.
    if(gesture)resume()
  }
}
