import './world-chat.css';
import {CHAT_LIMIT,worldIdentity} from './world.js';
import {icon} from './interface.js';
import {ChatHUD} from './chat-hud.js';

// One view per public session. The capped DOM log is the only local history.
export class WorldChat{
  muted=new Set();
  constructor(room){
    this.room=room;
    this.button=document.querySelector('#tools [data-do=chat]');
    this.button.hidden=false;
    this.hud=new ChatHUD(room,this.button);
    this.view=document.createElement('section');
    this.view.id='world-chat';
    this.view.setAttribute('aria-label','Public campus chat');
    this.button.setAttribute('aria-expanded','false');
    this.view.innerHTML=`
      <button class="chat-exit" aria-label="Close chat" aria-keyshortcuts="Escape">${icon('X',17)}</button>
      <ol id="world-chat-log" role="log" aria-label="Campus messages"></ol>
      <form>
        <input id="world-message" aria-label="Message everyone" autocomplete="off" maxlength="${2*CHAT_LIMIT}"
          enterkeyhint="send" placeholder="Message everyone…" title="Public campus chat. Keep personal details private.">
        <button aria-label="Send message">${icon('ArrowUp',21)}</button>
      </form>
      <div class="chat-feedback"><span role="status"></span><small></small></div>`;
    this.log=this.view.querySelector('ol');
    this.input=this.view.querySelector('input');
    this.status=this.view.querySelector('[role=status]');
    this.count=this.view.querySelector('small');
    this.form=this.view.querySelector('form');
    this.view.querySelector('.chat-exit').onclick=()=>{
      this.close();document.getElementById('game').focus({preventScroll:true})
    };
    this.view.hidden=true;
    document.getElementById('hud').append(this.view);
    this.hud.resize.observe(this.view);
    this.input.oninput=()=>this.updateCount();
    this.form.onsubmit=e=>{e.preventDefault();this.send()};
    room.onChat=packet=>this.receive(packet);
    this.sync()
  }
  get open(){return !this.view.hidden}
  close(){
    if(!this.open)return;
    this.view.hidden=true;
    // Return to the compact feed without losing the conversation or draft.
    this.hud.feed.hidden=false;
    for(const row of [...this.log.children].slice(-3)){
      this.hud.append(row.dataset.sender,row.firstChild.textContent,
        row.style.getPropertyValue('--bird'),row.querySelector('bdi').textContent)
    }
    this.button.setAttribute('aria-expanded','false')
  }
  mount(){
    this.view.hidden=false;
    this.button.setAttribute('aria-expanded','true');
    this.hud.read();this.hud.feed.hidden=true;
    this.log.scrollTop=this.log.scrollHeight;
    this.input.focus({preventScroll:true})
  }
  project(labels){
    this.hud.project(labels)
  }
  sync(){
    const {status,seat}=this.room;
    if(this.state===status&&this.seat===seat)return this.hud.sync();
    if(status!=='live'||this.seat!==seat){
      this.log.replaceChildren();this.muted.clear();this.hud.clear();
      clearTimeout(this.timeout);
      this.pending=null
    }
    this.state=status;this.seat=seat;
    this.updateCount()
  }
  updateCount(){
    const n=Array.from(this.input.value.trim()).length;
    this.count.classList.toggle('near-limit',n>=CHAT_LIMIT-20);
    this.count.textContent=n+' / '+CHAT_LIMIT;
    this.status.textContent=this.state!=='live'?'Connecting…':n>CHAT_LIMIT?'Shorten your message.':'';
    this.form.querySelector('button').disabled=!n||n>CHAT_LIMIT||this.state!=='live'
  }
  send(){
    const text=this.input.value.trim();
    if(!text||this.state!=='live')return;
    if(this.pending||!this.room.chat(text)){
      this.status.textContent='Cannot send yet. Check your message and try again.';
      return
    }
    // Keep the draft until the server echoes it. A busy chat can reject a send.
    this.pending=text;
    this.timeout=setTimeout(()=>{
      this.pending=null;
      this.status.textContent='Delivery unconfirmed. Check chat before retrying.'
    },6000);
    this.input.focus()
  }
  receive({from,chat,chatError,name:nickname}){
    if(this.state!=='live'||this.room.closed)return;
    if(chatError){
      clearTimeout(this.timeout);
      this.pending=null;
      this.status.textContent=chatError==='rate'?'Chat is busy. Try again in two seconds.':'Use plain text on one line.';
      return
    }
    if(this.muted.has(from))return;
    const self=from===this.room.seat;
    if(self&&chat===this.pending){
      clearTimeout(this.timeout);
      if(this.input.value.trim()===this.pending)this.input.value='';
      this.pending=null;
      this.updateCount()
    }
    const item=document.createElement('li'),author=document.createElement('strong'),body=document.createElement('bdi');
    item.dataset.sender=from;
    const bird=worldIdentity(from),color=bird.color,name=nickname||bird.name;
    author.dir='auto';
    item.style.setProperty('--bird',color);
    author.textContent=self?name+' · You':name;
    author.title=author.textContent;
    body.textContent=chat;
    item.append(author,body);
    if(!self){
      const button=document.createElement('button');
      button.innerHTML=icon('VolumeX',15);
      button.title='Mute '+name;
      button.setAttribute('aria-label','Mute '+name);
      button.onclick=()=>{
        this.muted.add(from);
        this.hud.mute(String(from));
        for(const row of [...this.log.children])if(row.dataset.sender===String(from))row.remove();
        this.status.textContent=name+' muted. ';
        const undo=document.createElement('button');
        undo.textContent='Undo';
        undo.onclick=()=>{this.muted.delete(from);this.status.textContent=''};
        this.status.append(undo)
      };
      item.append(button)
    }
    const log=this.log,follow=log.scrollHeight-log.scrollTop-log.clientHeight<30;
    log.append(item);
    if(log.childElementCount>50)log.firstElementChild.remove();
    this.hud.speak(String(from),chat,self);
    if(!this.open){
      if(self)this.hud.append(String(from),author.textContent,color,chat);
      else this.hud.incoming(String(from),name,color,chat)
    }else if(follow||self)log.scrollTop=log.scrollHeight
  }
  dispose(){
    clearTimeout(this.timeout);
    this.room.onChat=null;
    this.state='left';
    this.close();this.hud.dispose();
    this.button.hidden=true;
    this.log.replaceChildren();this.muted.clear();
    this.view.remove()
  }
}
