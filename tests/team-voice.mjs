// Regression tests for Team-Up Private Voice: 20s invite countdown & queue,
// Team vs Team + Nearby toggle, distant/indoor teammate audio bypass,
// Friend Room wire-level privacy gating, and backward compatibility.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {voiceMix} from '../src/voice-spatial.js';
import {VoiceController,TEAM_INVITE_MS} from '../src/voice.js';
import {FriendRoom} from '../src/friend-room.js';
import {World} from '../src/world.js';
import {roomCode,sample} from '../src/room-wire.js';

const hooks=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  if(url.endsWith('/src/interface.js'))return {format:'module',source:'export const icon=(n)=>"<i data-icon=\\""+n+"\\"></i>",worldPrivacy=""',shortCircuit:true};
  return next(url,context)
}});
const {voicePanelMarkup}=await import('../src/voice-ui.js');
hooks.deregister();

const realNow=performance.now.bind(performance);
let now=10000;
performance.now=()=>now;

try{
  // 1. Spatial voiceMix bypasses 35 m cutoff and indoor/floor isolation for teammates.
  {
    const listener={x:0,y:0,z:0,yaw:0,interior:0};
    const farIndoor={x:500,y:7.6,z:400,interior:3};
    assert.equal(voiceMix(listener,farIndoor).audible,false);
    const mate=voiceMix(listener,farIndoor,{teammate:true});
    assert.equal(mate.audible,true,'distant indoor teammate must stay audible');
    assert.equal(mate.gain,1);
    assert.equal(mate.pan,0);

    // Nearby same-interior teammate keeps full volume + directional stereo pan.
    const nearRight=voiceMix(listener,{x:4,y:0,z:0,interior:0},{teammate:true});
    assert.equal(nearRight.audible,true);
    assert.equal(nearRight.gain,1);
    assert.equal(nearRight.pan,1);

    // Missing pose (outside 185 m nearby set) still produces full-volume teammate mix.
    const offMap=voiceMix(listener,null,{teammate:true});
    assert.equal(offMap.audible,true);
    assert.equal(offMap.gain,1);
    assert.equal(offMap.pan,0);

    // Per-peer mute & deafen still silence muted teammates.
    assert.equal(voiceMix(listener,farIndoor,{teammate:true,muted:true}).audible,false);
    assert.equal(voiceMix(listener,farIndoor,{teammate:true,deafened:true}).audible,false);
  }

  // 2. Public Campus backward compatibility when older server omits team:true.
  {
    const sent=[];
    const w=new World({endpoint:'ws://local/api/world/v1',read:()=>({}),change(){}});
    w.socket={readyState:1,bufferedAmount:0,send(m){sent.push(JSON.parse(m))}};
    globalThis.WebSocket={OPEN:1};
    w.receive({self:1,online:2,nearby:[[2,sample(1,{x:0,z:0,foot:0,yaw:0,mode:'walk'},{forward:0,side:0},0,0,false,false)]],voice:true});
    assert.equal(w.voiceSupported,true);
    assert.equal(w.teamSupported,false,'older server without team:true must not enable team controls');
    assert.equal(w.sendTeamInvite(2),false,'must not send teamInvite to older server');
    assert.equal(sent.length,0);

    // New server advertising team:true enables team messaging cleanly.
    w.receive({self:1,online:2,nearby:[[2,sample(2,{x:0,z:0,foot:0,yaw:0,mode:'walk'},{forward:0,side:0},0,0,false,false)]],voice:true,team:true});
    assert.equal(w.teamSupported,true);
    assert.equal(w.sendTeamInvite(2),true);
    assert.deepEqual(sent.pop(),{teamInvite:2});
    assert.equal(w.respondTeamInvite(2,true),true);
    assert.deepEqual(sent.pop(),{teamRespond:{from:2,accept:true}});
    assert.equal(w.setVoiceScope('all'),true);
    assert.deepEqual(sent.pop(),{voiceScope:'all'});
    assert.equal(w.leaveTeam(),true);
    assert.deepEqual(sent.pop(),{teamLeave:true});
  }

  // 3. VoiceController invite queue, 20-second expiry, scope toggle, and distant teammate retention.
  {
    const toasts=[],controls=[];
    const updates=[];
    const mockCtx={
      state:'running',currentTime:1,destination:{},listener:{},
      createGain(){return {gain:{value:1,setTargetAtTime(v){this.value=v}},connect(){},disconnect(){}}},
      createBuffer(_ch,len,rate){return {duration:len/rate,copyToChannel(){}}},
      createBufferSource(){return {connect(){},disconnect(){},start(){}}}
    };
    const voice=new VoiceController({
      audio:{enabled:true,ctx:mockCtx,setVoiceDuck(){}},
      toast:(msg)=>toasts.push(msg)
    });
    const origUpdatePeer=voice.mixer.updatePeer.bind(voice.mixer);
    voice.mixer.updatePeer=(id,l,s,o)=>{updates.push({id,teammate:!!o.teammate,muted:!!o.muted,hasPose:!!s});return origUpdatePeer(id,l,s,o)};

    const room={
      public:true,closed:false,id:'1',voiceSupported:true,teamSupported:true,
      peers:new Map([['2',{id:'2',name:'Cardinal 2'}],['3',{id:'3',name:'Blue Jay 3'}]]),
      setVoiceListen(){},
      sendTeamInvite(id){controls.push(['inv',id]);return true},
      respondTeamInvite(id,acc){controls.push(['resp',id,acc]);return true},
      leaveTeam(){controls.push(['leave']);return true},
      setVoiceScope(s){controls.push(['scope',s]);return true}
    };
    voice.attach(room);
    assert.equal(voice.teamSupported,true);
    assert.equal(voice.inTeam,false);

    // Receive two invites (queueing): Cardinal 2 first, then Blue Jay 3.
    now=10000;
    room.onTeamEvent({teamEvent:'invite',from:'2',name:'Cardinal 2',expiresMs:TEAM_INVITE_MS});
    now=12000;
    room.onTeamEvent({teamEvent:'invite',from:'3',name:'Blue Jay 3',expiresMs:TEAM_INVITE_MS});
    assert.equal(voice.currentInvite.from,'2');
    assert.equal(voice.pendingInvites.length,2);

    // Declining Cardinal 2 advances immediately to Blue Jay 3.
    assert.equal(voice.declineInvite('2'),true);
    assert.deepEqual(controls.pop(),['resp','2',false]);
    assert.equal(voice.currentInvite.from,'3');

    // After 20s (at t=32001), Blue Jay 3's invite auto-expires cleanly.
    now=32001;
    assert.equal(voice.currentInvite,null,'invite must auto-expire after 20 seconds');
    assert.equal(voice.pendingInvites.length,0);

    // Outgoing invite stays pending for 20s then expires.
    now=40000;
    assert.equal(voice.sendTeamInvite('2'),true);
    assert.equal(voice.isInvitePending('2'),true);
    now=60001;
    voice.pruneExpiredInvites(now);
    assert.equal(voice.isInvitePending('2'),false);

    // A campus departure cancels only that player's invitations.
    room.status='live';
    room.roster=new Map([['1','Me'],['2','A'],['3','B']]);
    voice.syncCampusInvites();
    room.onTeamEvent({teamEvent:'invite',from:'2',name:'A',expiresMs:TEAM_INVITE_MS});
    voice.sendTeamInvite('3');
    room.roster=new Map([['1','Me'],['3','B']]);
    voice.syncCampusInvites();
    assert.equal(voice.currentInvite,null);
    assert.equal(voice.isInvitePending('3'),true);
    room.status='reconnecting';
    voice.syncCampusInvites();
    assert.equal(voice.isInvitePending('3'),false);
    room.status='live';

    // Forming team defaults to private "team" scope and keeps distant off-map teammate alive in mixer.
    room.onTeamEvent({
      teamEvent:'state',teamId:42,scope:'team',
      members:[{id:'1',name:'Me'},{id:'2',name:'Cardinal 2'},{id:'99',name:'Distant Mallard'}]
    });
    assert.equal(voice.inTeam,true);
    assert.equal(voice.voiceScope,'team');
    assert.equal(voice.isTeammate('99'),true);
    assert.equal(voice.isTeammate('1'),false);

    // Distant teammate 99 sends audio packet while absent from peerPoses -> never pruned, updated with teammate:true.
    room.onVoice(99,1,new Uint8Array(640).fill(0x55));
    updates.length=0;
    voice.update({x:0,y:0,z:0,yaw:0,interior:0},new Map([['2',{x:3,y:0,z:0,interior:0}]]),null);
    assert.ok(updates.some(u=>u.id==='99'&&u.teammate&&!u.hasPose),'off-map teammate must be updated with teammate:true');
    assert.ok(voice.mixer.peers.has('99'),'off-map teammate must not be pruned from mixer');

    // 1-tap toggle switches Team <-> Team + Nearby.
    assert.equal(voice.toggleScope(),true);
    assert.equal(voice.voiceScope,'all');
    assert.deepEqual(controls.pop(),['scope','all']);
    assert.equal(voice.toggleScope(),true);
    assert.equal(voice.voiceScope,'team');
    assert.deepEqual(controls.pop(),['scope','team']);

    // UI markup reflects team roster & scope cleanly.
    const teamHtml=voicePanelMarkup(voice,room);
    assert.match(teamHtml,/Team \(3\/8\)/);
    assert.match(teamHtml,/Team only \(private\)/);
    assert.match(teamHtml,/Distant Mallard/);
    assert.match(teamHtml,/Leave team/);
    voice.voiceScope='all';
    assert.match(voicePanelMarkup(voice,room),/Team \+ Nearby/);

    // Older server with teamSupported=false hides team UI completely.
    room.teamSupported=false;
    assert.doesNotMatch(voicePanelMarkup(voice,room),/data-team-roster|team-hint/);

    voice.dispose();
  }

  // 4. Friend Room team-up flow & wire-level WebRTC audio gating (private team vs Team + Nearby).
  {
    const state={x:0,z:0,foot:0,mode:'walk',yaw:0},player={forward:0,side:0};
    const input={state,player,interior:0};
    const me='a'.repeat(24),mate='b'.repeat(24),outsider='c'.repeat(24);
    const room=new FriendRoom({code:roomCode(),endpoint:'local',read:()=>input});
    room.direct=true;
    room.status='live';
    room.teamSupported=true;
    let seq=0;
    const snap=(mateX,outsiderX)=>{
      const p=x=>sample(++seq,{...state,x},player,0,0,false,true);
      room.links({peer:me,incoming:[],members:[
        [me,0,0,p(0)],[mate,1,0,p(mateX)],[outsider,2,0,p(outsiderX)]
      ]})
    };
    snap(500,2); // Mate is 500 m away, Outsider is 2 m away!
    const mateLink=room.connections.get(mate);
    const outLink=room.connections.get(outsider);
    const sentToMate=[],sentToOut=[];
    mateLink.channel={readyState:'open',bufferedAmount:0,send(d){sentToMate.push(JSON.parse(d))},close(){}};
    outLink.channel={readyState:'open',bufferedAmount:0,send(d){sentToOut.push(JSON.parse(d))},close(){}};

    const track={kind:'audio',id:'mic'};
    room.setLocalAudioTrack(track);
    room.routeVoice(input,now);
    // Before teaming up: nearby outsider gets audio, 500m mate does not.
    assert.equal(outLink.localTrack,track);
    assert.equal(mateLink.localTrack,null);

    // Invite mate & receive mate's accept -> private team {me, mate} with scope='team'.
    const events=[];
    room.onTeamEvent=e=>events.push(e);
    assert.equal(room.sendTeamInvite(mate),true);
    assert.equal(sentToMate.at(-1).team,'inv');
    room.handlePeerTeam(mate,{team:'acc',t:'team-ab',m:[me,mate],s:'team'});
    assert.equal(room.teamMembers.size,2);
    assert.equal(room.voiceScope,'team');
    assert.equal(mateLink.localTrack,track,'distant 500 m teammate MUST receive audio track');
    assert.equal(outLink.localTrack,null,'2 m outsider MUST NOT receive private team audio on the wire');

    // Toggle to "all" (Team + Nearby): BOTH 500 m teammate AND 2 m outsider receive audio!
    room.setVoiceScope('all');
    assert.equal(mateLink.localTrack,track);
    assert.equal(outLink.localTrack,track);

    // Move outsider out of 35 m range (40 m): distant teammate still receives, distant outsider does not!
    snap(500,40);
    room.routeVoice(input,now);
    assert.equal(mateLink.localTrack,track);
    assert.equal(outLink.localTrack,null);

    // Toggle back to private "team" with outsider back at 2 m: outsider silenced immediately!
    snap(500,2);
    room.setVoiceScope('team');
    assert.equal(mateLink.localTrack,track);
    assert.equal(outLink.localTrack,null);

    // Leaving team restores normal 35 m proximity voice.
    room.leaveTeam();
    assert.equal(room.teamMembers.size,0);
    assert.equal(mateLink.localTrack,null);
    assert.equal(outLink.localTrack,track);
  }
}finally{
  performance.now=realNow
}
console.log('Team-up private voice: 20s invite queue/expiry, distant teammate bypass, Team/Nearby toggle, Friend Room gating and legacy compatibility passed.');
