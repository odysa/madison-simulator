import {icon} from './interface.js';

// Short previews only. The complete text stays in the session's chat log.
let characters;
function preview(text){
  if(text.length<=86)return text;
  if(globalThis.Intl?.Segmenter)characters??=new Intl.Segmenter(undefined,{granularity:'grapheme'});
  const parts=characters?Array.from(characters.segment(text),part=>part.segment):Array.from(text);
  return parts.length>86?parts.slice(0,85).join('')+'…':text
}
const controls='#map-thumb, #nav, #stick, #sail-panel, #tools, #jump-button, #run-button, #gesture-button, #games-button, #serving, .location, .tackle-deck, #chat-preview, #world-chat';
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));

// Find the unobstructed span containing this speaker's tail. Keep the
// message as close to centered as possible without crossing another name.
function placement({width,height},at,labels,boxes){
  const bottom=at.y-(at.self?11:36),top=bottom-height;
  if(!width||top<8)return;
  let min=10,max=innerWidth-10;
  const exclude=(x1,x2)=>{
    if(x2<at.x)min=Math.max(min,x2+5);
    else max=Math.min(max,x1-5)
  };
  for(const b of boxes){
    if(bottom+10>b.top&&top-5<b.bottom)exclude(b.left,b.right)
  }
  for(const b of labels){
    if(b===at||bottom+8<b.y-26||top>b.y)continue;
    const half=b.half??16;
    exclude(b.x-half,b.x+half)
  }
  if(max-min<width||at.x-min<11||max-at.x<11)return;
  const left=clamp(Math.round(at.x-width*.5),min,max-width);
  return {left,right:left+width,top,bottom}
}

export class ChatHUD{
  speech=[];
  labels=[];
  avoid=[];
  constructor(room,button){
    this.room=room;
    this.button=button;
    this.badge=document.createElement('span');
    this.badge.className='chat-count';
    this.badge.setAttribute('aria-hidden','true');
    button.append(this.badge);
    const hud=document.getElementById('hud');
    this.field=document.createElement('div');
    this.field.id='chat-bubbles';
    this.field.setAttribute('aria-hidden','true');
    hud.prepend(this.field);
    const feed=this.feed=document.createElement('aside');
    feed.id='chat-preview';
    feed.hidden=true;
    feed.innerHTML=`
      <button class="chat-open" aria-label="Open campus chat" aria-keyshortcuts="/" aria-controls="world-chat">
        ${icon('MessageCircle',17)}Campus chat <kbd>/</kbd>
      </button>
      <button class="chat-close" aria-label="Dismiss chat preview" title="Dismiss preview">${icon('X',17)}</button>
      <ol aria-live="polite" aria-relevant="additions"></ol>`;
    this.lines=feed.querySelector('ol');
    feed.querySelector('.chat-open').onclick=()=>button.click();
    feed.querySelector('.chat-close').onclick=()=>this.dismiss();
    hud.append(feed);
    this.unread(0);

    // Measure when text or layout changes. The camera loop only updates
    // transforms, using the same screen coordinates as the projected names.
    this.resize=new ResizeObserver(()=>{
      if(!this.speech.length)return;
      for(const voice of this.speech){
        const {width,height}=voice.node.getBoundingClientRect();
        voice.width=width;voice.height=height
      }
      this.avoid=Array.from(document.querySelectorAll(controls),node=>node.getBoundingClientRect())
        .filter(box=>box.width&&box.height);
      this.project(this.labels)
    });
    this.resize.observe(hud);
    for(const node of document.querySelectorAll(controls))this.resize.observe(node)
  }
  unread(n){
    this.total=Math.min(n,100);
    const count=n>99?'99+':String(n);
    this.badge.textContent=n?count:'';
    this.button.classList.toggle('unread',n>0);
    this.button.setAttribute('aria-label',n?'Campus chat, '+count+' unread message'+(n===1?'':'s'):'Campus chat')
  }
  dismiss(){
    for(const line of this.lines.children)clearTimeout(line.expiry);
    this.lines.replaceChildren();
    this.feed.hidden=true
  }
  read(){
    this.unread(0);this.dismiss()
  }
  incoming(id,name,color,text){
    this.unread(this.total+1);
    const row=document.createElement('li'),author=document.createElement('strong'),body=document.createElement('bdi');
    row.dataset.sender=id;
    row.style.setProperty('--bird',color);
    author.dir='auto';
    author.textContent=name;
    body.textContent=text;
    row.append(author,body);
    this.lines.append(row);
    this.feed.hidden=false;
    if(this.lines.childElementCount>3){
      clearTimeout(this.lines.firstChild.expiry);
      this.lines.firstChild.remove()
    }
    row.expiry=setTimeout(()=>{
      row.remove();
      this.feed.hidden=!this.lines.childElementCount
    },9000)
  }
  speak(id,text,self){
    if(!self&&!this.room.peers.has(id))return;
    this.drop(this.speech.find(v=>v.id===id));
    if(this.speech.length>=8)this.drop(this.speech.at(-1));
    const node=document.createElement('div'),body=document.createElement('bdi');
    node.className='chat-bubble';
    node.dataset.sender=id;
    body.textContent=preview(text);
    node.append(body);
    this.field.append(node);
    const voice={id,node,self};
    this.speech.unshift(voice);
    this.resize.observe(node);
    voice.expiry=setTimeout(()=>this.drop(voice),6800)
  }
  drop(voice){
    if(!voice)return;
    clearTimeout(voice.expiry);
    this.resize.unobserve(voice.node);
    voice.node.remove();
    this.speech.splice(this.speech.indexOf(voice),1)
  }
  mute(id){
    this.drop(this.speech.find(v=>v.id===id));
    for(const line of [...this.lines.children])if(line.dataset.sender===id){
      clearTimeout(line.expiry);line.remove()
    }
    this.feed.hidden=!this.lines.childElementCount
  }
  sync(){
    for(let i=this.speech.length-1;i>=0;i--){
      const voice=this.speech[i];
      if(!voice.self&&!this.room.peers.has(voice.id))this.drop(voice)
    }
  }
  project(labels){
    this.labels=labels;
    if(!this.speech.length)return;
    const boxes=this.avoid.slice();
    let free=innerWidth<620?2:3;
    for(const voice of this.speech){
      const {node,id,self}=voice;
      const at=free&&labels?.find(l=>l.id===id&&!!l.self===self);
      const box=at&&placement(voice,at,labels,boxes);
      node.classList.toggle('shown',!!box);
      if(!box)continue;
      boxes.push(box);
      free--;
      node.style.transform='translate('+box.left+'px,'+box.top+'px)';
      node.style.setProperty('--tail',(at.x-box.left)+'px')
    }
  }
  clear(){
    this.read();
    while(this.speech.length)this.drop(this.speech[0]);
    this.labels=[];this.avoid=[]
  }
  dispose(){
    this.clear();this.resize.disconnect();
    this.badge.remove();this.field.remove();this.feed.remove()
  }
}
