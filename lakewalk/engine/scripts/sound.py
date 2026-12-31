"""Produce seamless, amplitude-matched loops from the Sound ambience WAVs."""
import os,subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter,sosfilt
from pathlib import Path
folder=Path(os.getenv('MENDOTA_SOUND','../scratch/sound'))
for key,boost in [('lake',18),('grove',26)]:
    sample_rate,raw=wavfile.read(folder/(key+'.wav'))
    xp=sosfilt(butter(2,70,fs=sample_rate,btype='highpass',output='sos'),raw.astype(float),axis=0)
    n=2*sample_rate
    roll=np.linspace(0,np.pi/2,n,endpoint=True)[:,None]
    cross=xp[-n:]*np.cos(roll)+xp[:n]*np.sin(roll)
    joined=np.concatenate((cross,xp[n:-n]))*(10**(boost/20))
    print(key,'before',len(xp)/sample_rate,'after',len(joined)/sample_rate,'peak',abs(joined).max()/32768)
    assert np.max(np.abs(joined))<32767
    out=str(folder/(key+'-seamless.wav'))
    wavfile.write(out,sample_rate,joined.round().astype('int16'))
    subprocess.run(['ffmpeg','-v','error','-y','-i',out,'-codec:a','libmp3lame','-q:a','2','public/sound/'+key+'.mp3'],check=True)

def mono(name):
    sr,raw=wavfile.read(folder/(name+'.wav'))
    assert sr==48000
    return raw.mean(axis=1)/32768
def cut(a,low,high):
    v=a[int(48000*low):int(48000*high)].copy()
    return v/(max(abs(v))+.0000001)*.71
def fade(a):
    a[:250]*=np.linspace(0,1,250)
    a[-2200:]*=np.linspace(1,0,2200)
    return a
def save(name,a):
    out=str(folder/(name+'-edit.wav'))
    wavfile.write(out,48000,np.int16(np.clip(a,-.98,.98)*32767))
    subprocess.run(['ffmpeg','-v','error','-y','-i',out,'-codec:a','libmp3lame','-q:a','2','public/sound/'+name+'.mp3'],check=True)
save('bell',fade(cut(mono('bell'),.155,3.38)))
steps=mono('steps')
save('steps',np.concatenate([fade(cut(steps,j,j+.48)[:23040]) for j in [.2,1.054,1.992,3.045,4.086,5.135]]))
bike=mono('bike')
a=cut(bike,5.692,6.968)
b=cut(bike,7.27,8.945)
n=13050
g=np.linspace(0,np.pi/2,n)
def join(a,b):
    return np.cos(g)*a[-n:]+np.sin(g)*b[:n]
save('bike',np.hstack([join(b,a),a[n:-n],join(a,b),b[n:-n]]))
