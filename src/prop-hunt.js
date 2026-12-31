import {HuntProps} from './hunt-props.js';
const names=['Seeker','Sunburst chair','Street lamp','Planter'];
export const disguised=(h,id)=>!!h&&(h.phase==='hide'||h.phase==='seek')&&h.players[id]>0;
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');

export class PropHunt{
  constructor(friends){
    this.friends=friends;
    this.props=new HuntProps(friends.game);
    this.visible=new Set()
  }
  mount(){
    const el=this.el=document.createElement('section');
    el.id='prop-hunt';
    el.innerHTML='<div><strong></strong><small></small></div><button type="button"></button><button type="button" aria-label="Leave prop hunt">Leave</button>';
    this.title=el.querySelector('strong');this.note=el.querySelector('small');
    [this.action,this.leave]=el.querySelectorAll('button');
    this.leave.onclick=()=>this.friends.room?.huntAction('leave');
    this.action.onclick=()=>this.act();
    this.friends.hud.append(el)
  }
  get canStart(){
    const {room,game}=this.friends;
    return room?.status==='live'&&room.hunt?.phase==='idle'&&!game.interior
  }
  start(){
    if(!this.canStart){
      this.friends.toast('Prop Hunt is no longer available here',2200,'UsersRound');
      return
    }
    this.act('join')
  }
  act(command=this.command){
    const {room:r,game:g,toast}=this.friends;
    if(!r?.hunt||r.status!=='live'||!command)return;
    if(command==='join'&&(g.state.mode!=='walk'||g.interior||g.fishing?.busy||g.player.chair||g.drone?.flying||g.cars?.shared?.claim)){
      toast('Join on foot outdoors',2200,'UsersRound');return
    }
    if(command==='tag'){
      if(performance.now()<this.nextTag)return;
      this.nextTag=performance.now()+2000
    }
    r.huntAction(command);
    this.render()
  }
  render(){
    const {room:r,game:g}=this.friends,h=r?.hunt;
    const joined=h?.players?.[r.id]!==undefined;
    const playing=h?.phase==='hide'||h?.phase==='seek';
    const lobby=h?.phase==='lobby';
    const invite=lobby&&g.state.mode==='walk'&&!g.drone?.flying&&
      Object.keys(h.players).length<12&&Math.hypot(g.state.x-h.x/100,g.state.z-h.z/100)<=60;
    if(h?.phase==='over'&&joined&&this.el&&!this.el.hidden){
      this.friends.toast(h.winner==='props'?'Props win!':'Seeker wins!',2500,'UsersRound')
    }
    if(r?.status!=='live'||g.interior||!(joined?lobby||playing:invite)){
      if(this.el)this.el.hidden=true;
      this.command=null;return
    }
    const role=h.players[r.id],d=Math.hypot(g.state.x-h.x/100,g.state.z-h.z/100);
    if(!this.el)this.mount();
    this.el.hidden=false;
    const roles=Object.values(h.players),left=roles.filter(n=>n>0).length;
    let title='Prop Hunt',note='',button='',command='';
    if(lobby){
      title+=' · '+clock(h.seconds);
      note=roles.length+'/12 nearby · '+(joined?'Stay within 60 m':'Hide as campus objects');
      if(!joined&&roles.length<12){button='Join';command='join'}
    }else{
      title=(role<0?'Caught':h.phase==='hide'?role===0?'Give them time':'Hide!':role===0?'Find the props':'Stay hidden')+' · '+clock(h.seconds);
      note=role>0?names[role]+' · '+Math.ceil(60-d)+' m to edge':left+' hidden';
      if(role>0){command='cycle';button='Change prop'}
      if(role===0&&h.phase==='seek'){
        note+=' · Tag within 3.5 m';
        if(performance.now()<this.nextTag)button='Wait…';
        else{command='tag';button='Tag'}
      }
      if(d>48)note='Head back · '+Math.max(0,Math.ceil(60-d))+' m to edge'
    }
    this.command=command;
    const key=[title,note,button,joined].join('|');
    if(this.key===key)return;
    this.key=key;
    this.title.textContent=title;this.note.textContent=note;
    this.action.hidden=!button;this.action.disabled=!command;this.action.textContent=button;
    this.leave.hidden=!joined
  }
  frame(now){
    const {game,room:r}=this.friends,h=r?.hunt;
    if(!this.updated||now-this.updated>150){this.render();this.updated=now}
    this.visible.clear();
    if(h&&!game.interior&&(h.phase==='hide'||h.phase==='seek')){
      for(const [id,role] of Object.entries(h.players)){
        if(role<=0||h.phase==='hide'&&h.seeker===r.seat)continue;
        const s=game.state;
        const pose=id===r.id?(game.thirdPerson.active||game.drone.flying||game.pilot.dancing?
          {x:s.x,y:s.foot,z:s.z,yaw:s.yaw}:null):r.peers.get(id)?.motion.read(now);
        if(!pose||pose.interior)continue;
        this.props.show(id,role,pose);this.visible.add(id)
      }
    }
    this.props.prune(this.visible)
  }
  dispose(){
    this.props.dispose();this.el?.remove()
  }
}
