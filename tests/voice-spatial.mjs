// Unit tests for deterministic 3D proximity voice math, G.711 mu-law codec,
// binary voice packet framing, and WebRTC audio SDP validation.
import assert from 'node:assert/strict';
import {
  VOICE_FULL,
  VOICE_RANGE,
  VOICE_GAIN_BOOST,
  VOICE_MAX_VOLUME,
  VOICE_RATE,
  VOICE_FRAME_SAMPLES,
  VOICE_VERSION,
  VOICE_CODEC_ULAW,
  VOICE_CLIENT_HEADER,
  VOICE_SERVER_HEADER,
  SpatialVoiceMixer,
  voiceMix,
  encodeUlaw,
  decodeUlaw,
  packVoiceFrame,
  unpackClientVoiceFrame,
  unpackServerVoiceFrame
} from '../src/voice-spatial.js';
import {VoiceController} from '../src/voice.js';
import {Outdoors,VOICE_DUCK} from '../src/audio.js';
import {validSignal} from '../src/room-wire.js';

const approx=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,`expected ${a} ≈ ${b} (±${eps})`);

// 1. Distance attenuation curve (0 m, 5 m, 20 m, 34.9 m, 35 m, 36 m, 3D cutoff).
{
  const me={x:0,y:0,z:0,yaw:0,interior:0};
  const at0=voiceMix(me,{x:0,y:0,z:0,interior:0});
  assert.equal(at0.audible,true);
  approx(at0.distance,0);
  approx(at0.gain,1);
  approx(at0.pan,0);

  const at5=voiceMix(me,{x:5,y:0,z:0,interior:0});
  assert.equal(at5.audible,true);
  approx(at5.distance,5);
  approx(at5.gain,1);

  const at20=voiceMix(me,{x:20,y:0,z:0,interior:0});
  assert.equal(at20.audible,true);
  approx(at20.distance,20);
  approx(at20.gain,Math.pow(1-(20-VOICE_FULL)/(VOICE_RANGE-VOICE_FULL),1.8));
  assert.ok(at20.gain>0.25&&at20.gain<0.32);

  const at349=voiceMix(me,{x:34.9,y:0,z:0,interior:0});
  assert.equal(at349.audible,true);
  assert.ok(at349.gain>0&&at349.gain<0.01);

  for(const d of [35,36,100]){
    const far=voiceMix(me,{x:d,y:0,z:0,interior:0});
    assert.equal(far.audible,false,`distance ${d} m must be inaudible`);
    assert.equal(far.gain,0);
    assert.equal(far.pan,0)
  }

  // 3D vertical separation counts toward the 35 m cutoff.
  const diagFar=voiceMix(me,{x:25,y:25,z:0,interior:0});
  assert.equal(diagFar.audible,false);
  assert.equal(diagFar.gain,0);
  const diagNear=voiceMix(me,{x:20,y:20,z:20,interior:0});
  assert.equal(diagNear.audible,true);
  assert.ok(diagNear.gain>0);
}

// 2. Deterministic stereo panning vs listener yaw.
{
  // Facing north (-Z, yaw=0): +X is right (+1), -X is left (-1), -Z is front (0).
  const north={x:0,y:0,z:0,yaw:0,interior:0};
  approx(voiceMix(north,{x:10,y:0,z:0,interior:0}).pan,1);
  approx(voiceMix(north,{x:-10,y:0,z:0,interior:0}).pan,-1);
  approx(voiceMix(north,{x:0,y:0,z:-10,interior:0}).pan,0);
  approx(voiceMix(north,{x:0,y:0,z:10,interior:0}).pan,0);

  // Facing east (+X, yaw=90): +Z is right (+1), -Z is left (-1).
  const east={x:0,y:0,z:0,yaw:90,interior:0};
  approx(voiceMix(east,{x:0,y:0,z:10,interior:0}).pan,1);
  approx(voiceMix(east,{x:0,y:0,z:-10,interior:0}).pan,-1);
  approx(voiceMix(east,{x:10,y:0,z:0,interior:0}).pan,0);
}

// 3. Interior isolation, Red Gym stacked floor isolation, mute & deafen.
{
  const outside={x:10,y:3,z:10,yaw:0,interior:0};
  const inside1={x:10,y:3,z:10,yaw:0,interior:1};
  const inside2={x:10,y:3,z:10,yaw:0,interior:2};
  assert.equal(voiceMix(outside,inside1).audible,false);
  assert.equal(voiceMix(inside1,outside).audible,false);
  assert.equal(voiceMix(inside1,inside2).audible,false);
  assert.equal(voiceMix(inside1,{...inside1,x:13}).audible,true);

  // Red Gym (interior=3): lower floor 2.86 m, upper floor 7.60 m, stair landing 5.23 m.
  const redGymRoom={id:3,floor:2.86,upper:7.60};
  const lower={x:125,y:2.86,z:97,yaw:0,interior:3};
  const upper={x:125,y:7.60,z:97,yaw:0,interior:3};
  const landing={x:125.5,y:5.23,z:97,yaw:0,interior:3};
  assert.equal(voiceMix(lower,upper).audible,false);
  assert.equal(voiceMix(lower,upper,{room:redGymRoom}).audible,false);
  assert.equal(voiceMix(upper,lower,{room:redGymRoom}).audible,false);
  assert.equal(voiceMix(lower,landing,{room:redGymRoom}).audible,true);
  assert.equal(voiceMix(upper,landing,{room:redGymRoom}).audible,true);

  // Muted & deafened always return silent.
  assert.equal(voiceMix(outside,{...outside,x:11},{muted:true}).audible,false);
  assert.equal(voiceMix(outside,{...outside,x:11},{muted:true}).gain,0);
  assert.equal(voiceMix(outside,{...outside,x:11},{deafened:true}).audible,false);
  assert.equal(voiceMix(outside,{...outside,x:11},{deafened:true}).gain,0);
  assert.equal(voiceMix({x:NaN,z:0},outside).audible,false);
}

// 4. G.711 mu-law encode/decode round-trip SNR.
{
  const measureSnr=(freq,amp)=>{
    const src=new Float32Array(VOICE_FRAME_SAMPLES);
    for(let i=0;i<src.length;i++)src[i]=amp*Math.sin(2*Math.PI*freq*i/VOICE_RATE);
    const encoded=encodeUlaw(src);
    assert.equal(encoded.length,VOICE_FRAME_SAMPLES);
    const decoded=decodeUlaw(encoded);
    assert.equal(decoded.length,VOICE_FRAME_SAMPLES);
    let sig=0,err=0;
    for(let i=0;i<src.length;i++){
      sig+=src[i]*src[i];
      const d=src[i]-decoded[i];
      err+=d*d
    }
    return 10*Math.log10(sig/(err||1e-12))
  };
  const snr1k=measureSnr(1000,0.5);
  const snrLow=measureSnr(440,0.05);
  assert.ok(snr1k>34,`1 kHz mu-law SNR too low: ${snr1k.toFixed(2)} dB`);
  assert.ok(snrLow>30,`low-level mu-law SNR too low: ${snrLow.toFixed(2)} dB`);

  // Silence & clipping sanity.
  const edges=decodeUlaw(encodeUlaw(new Float32Array([0,-1,1,-2,2])));
  assert.ok(Math.abs(edges[0])<1e-3);
  assert.ok(edges[1]<-0.95&&edges[2]>0.95);
  assert.ok(edges.every(Number.isFinite));
}

// 5. Binary voice packet framing (client & server).
{
  const payload=encodeUlaw(new Float32Array(VOICE_FRAME_SAMPLES));
  const pkt=packVoiceFrame(0x1234,payload);
  assert.equal(pkt.length,VOICE_CLIENT_HEADER+VOICE_FRAME_SAMPLES);
  assert.equal(pkt[0],VOICE_VERSION);
  assert.equal(pkt[3],VOICE_CODEC_ULAW);
  const unpacked=unpackClientVoiceFrame(pkt);
  assert.equal(unpacked.version,VOICE_VERSION);
  assert.equal(unpacked.seq,0x1234);
  assert.equal(unpacked.codec,VOICE_CODEC_ULAW);
  assert.deepEqual(unpacked.payload,payload);

  // Server prepends 4-byte uint32 LE senderId.
  const serverBuf=new Uint8Array(4+pkt.length);
  new DataView(serverBuf.buffer).setUint32(0,4242,true);
  serverBuf.set(pkt,4);
  const srv=unpackServerVoiceFrame(serverBuf.buffer);
  assert.equal(serverBuf.length,VOICE_SERVER_HEADER+VOICE_FRAME_SAMPLES);
  assert.equal(srv.senderId,4242);
  assert.equal(srv.seq,0x1234);
  assert.deepEqual(srv.payload,payload);

  // Reject invalid sizes, versions, codecs and zero sender ID.
  assert.equal(packVoiceFrame(1,new Uint8Array(100)),null);
  assert.equal(packVoiceFrame(1,new Uint8Array(961)),null);
  const badVer=new Uint8Array(pkt);badVer[0]=9;
  assert.equal(unpackClientVoiceFrame(badVer),null);
  const badCodec=new Uint8Array(pkt);badCodec[3]=2;
  assert.equal(unpackClientVoiceFrame(badCodec),null);
  const badSender=new Uint8Array(serverBuf);
  new DataView(badSender.buffer).setUint32(0,0,true);
  assert.equal(unpackServerVoiceFrame(badSender),null);
}

// 6. WebRTC SDP validation allows optional m=audio while rejecting m=video.
{
  const peer='0123456789abcdef01234567';
  const dataOnly='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
  const dataAndAudio='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
  const audioFirst='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';
  const withVideo='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\n';
  const audioOnly='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
  assert.equal(validSignal([peer,1,'offer',dataOnly]),true);
  assert.equal(validSignal([peer,2,'offer',dataAndAudio]),true);
  assert.equal(validSignal([peer,3,'answer',audioFirst]),true);
  assert.equal(validSignal([peer,4,'offer',withVideo]),false);
  assert.equal(validSignal([peer,5,'offer',audioOnly]),false);
  assert.equal(validSignal([peer,6,'offer',dataAndAudio+'a=x\r\n'.repeat(5000)]),false);
}

// 7. Boosted default voice gain, soft compressor, volume scaling, and background ducking.
{
  assert.ok(VOICE_GAIN_BOOST>=2,'default voice boost should lift speech over ambient noise');
  assert.equal(VOICE_MAX_VOLUME,2);
  let compressed=false;
  const mockCtx={
    state:'running',currentTime:0,destination:{},
    createGain(){
      const gain={value:1,setTargetAtTime(v){this.value=v}};
      return {gain,connect(){},disconnect(){}}
    },
    createDynamicsCompressor(){
      compressed=true;
      return {
        threshold:{value:0},knee:{value:0},ratio:{value:0},attack:{value:0},release:{value:0},
        connect(){},disconnect(){}
      }
    }
  };
  const mixer=new SpatialVoiceMixer({ctx:mockCtx,enabled:true});
  await mixer.ensureContext();
  assert.equal(compressed,true,'mixer should route boosted voice through a dynamics compressor');
  approx(mixer.master.gain.value,VOICE_GAIN_BOOST);
  assert.equal(mixer.setVolume(1.5),1.5);
  approx(mixer.master.gain.value,1.5*VOICE_GAIN_BOOST);
  assert.equal(mixer.setVolume(5),VOICE_MAX_VOLUME);
  approx(mixer.master.gain.value,VOICE_MAX_VOLUME*VOICE_GAIN_BOOST);
  assert.equal(mixer.setVolume(-1),0);
  approx(mixer.master.gain.value,0);
  mixer.setVolume(1);
  mixer.setMuted(true);
  approx(mixer.master.gain.value,0);
  mixer.dispose();

  // Outdoors background volume + automatic voice ducking.
  const outdoors=new Outdoors(null,true,0.8);
  outdoors.zone='game';
  outdoors.ctx={currentTime:0};
  outdoors.mix={gain:{value:0,setTargetAtTime(v){this.value=v}}};
  outdoors.fade();
  approx(outdoors.mix.gain.value,0.87*0.8);
  outdoors.setVoiceDuck(true);
  approx(outdoors.mix.gain.value,0.87*0.8*VOICE_DUCK);
  outdoors.setVolume(0.5);
  approx(outdoors.mix.gain.value,0.87*0.5*VOICE_DUCK);
  outdoors.setVoiceDuck(false);
  approx(outdoors.mix.gain.value,0.87*0.5);
  assert.equal(outdoors.setVolume(2),1);
  assert.equal(outdoors.setVolume(-1),0);

  // VoiceController automatically ducks background audio while listening and restores on off/deafen/detach.
  const voice=new VoiceController({audio:outdoors,volume:1.25});
  assert.equal(voice.volume,1.25);
  const room={public:true,closed:false,voiceSupported:true,setVoiceListen(){}};
  voice.attach(room);
  assert.equal(outdoors.duck,1);
  voice.mode='listen';
  voice.syncAudioState();
  assert.equal(outdoors.duck,VOICE_DUCK);
  voice.setDeafened(true);
  assert.equal(outdoors.duck,1);
  voice.setDeafened(false);
  assert.equal(outdoors.duck,VOICE_DUCK);
  voice.detach();
  assert.equal(outdoors.duck,1);
  voice.dispose()
}

console.log('Spatial voice attenuation, stereo pan, floor/interior isolation, mu-law SNR, packet framing, volume mix and audio SDP checks passed.');
