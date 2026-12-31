"""Prepare the indoor and sailing ambience loops from their Sound WAVs.

MENDOTA_SOUND points at the original unedited stereo recordings.
The ready-to-play MP3s ship in public/sound. No audio tools run on startup.
"""
import os
from pathlib import Path
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, gaussian_filter1d
from scipy.signal import butter, sosfilt

folder = Path(os.getenv('MENDOTA_SOUND', '../scratch/sound'))
out = Path(__file__).resolve().parent.parent / 'public' / 'sound'


def loop(name, seconds, target):
    sr, raw = wavfile.read(folder / (name + '.wav'))
    if sr != 48000 or raw.dtype != np.int16 or raw.shape[1] != 2:
        raise ValueError('Expected stereo signed 16-bit PCM at 48 kHz')
    hp = butter(2, 68, fs=sr, btype='highpass', output='sos')
    x = sosfilt(hp, raw.astype(float)/32768, axis=0)
    size = round(seconds*sr)
    theta = np.linspace(0, np.pi/2, size)[:, None]
    seam = x[-size:]*np.cos(theta) + x[:size]*np.sin(theta)
    track = np.vstack([seam, x[size:-size]])
    # Smooth a few close hull impacts while preserving both channels and
    # the small water sounds in between. Look ahead across the seam.
    if name == 'dinghy':
        chunks = abs(track).reshape(-1, 480, 2).max(axis=(1, 2))
        peak = maximum_filter1d(chunks, 23, mode='wrap')
        trim = gaussian_filter1d(np.minimum(1., .16*peak.max()/np.maximum(peak, 1e-9)), 4.5, mode='wrap')
        envelope = np.interp((np.arange(len(track))+.5)/480-.5,
                             np.arange(len(trim)), trim, period=len(trim))
        track *= envelope[:, None]
    rms = np.sqrt(np.mean(track**2))
    track *= min(.71/np.max(abs(track)), 10**(target/20)/rms)
    temp = folder / (name + '-seamless.wav')
    wavfile.write(temp, sr, (track*32767).round().astype('int16'))
    dest = out / (name+'.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(temp),
                    '-codec:a', 'libmp3lame', '-b:a', '104k', '-ar', '44100',
                    '-map_metadata', '-1', str(dest)], check=True)
    print(name, len(track)/sr, 's, rms', round(10*np.log10(np.mean(track**2)), 2),
          'dB, peak', round(abs(track).max(), 3), dest.stat().st_size, 'bytes')


if __name__ == '__main__':
    loop('dinghy', 1.5, -27)
    loop('luff', 1, -27)
    loop('hall', 2, -30)
