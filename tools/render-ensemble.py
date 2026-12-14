"""Eclipse Tokyo sample bank. Original synthesis, no recorded samples required.
Rebuild using Python 3 with scipy, numpy, ffmpeg with libmp3lame on Linux.
"""
import os, base64, json, subprocess
from pathlib import Path
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import uniform_filter1d

sr=44100
tau=2*np.pi
notes=(48,55,60,67,74,81)
def ramp(t,d):
    x=np.clip(t/d,0,1)
    return x*x*(3-2*x)
def rms(x): return np.sqrt(np.mean(x*x))
def db(x): return 20*np.log10(max(x,1e-14))
def bell(x,at,width):
    return np.exp(-.5*((x-at)/width)**2)
def noise(t,rate,r):
    points=int(np.ceil(t[-1]*rate))+2
    return np.interp(t,np.arange(points)/rate,r.standard_normal(points))
def filt(x,f,kind='lowpass',order=2):return sosfilt(butter(order,f,btype=kind,fs=sr,output='sos'),x,axis=0)
def band(x,lo,hi):
    y=filt(x,[lo,hi],'bandpass')
    return y/(rms(y)+1e-9)
def table(ph,h,amps,angles):
    n=4096
    spec=np.zeros(n//2+1,np.complex128)
    spec[h]=amps*np.exp(1j*angles)
    wave=np.fft.irfft(spec,n)*n
    wave=np.r_[wave,wave[0]]
    x=n*(ph-np.floor(ph))
    idx=x.astype(np.int32)
    return wave[idx]+(x-idx)*(wave[idx+1]-wave[idx])
def instrument(t,note,timbre,r,cents):
    # Milder, lower body resonance for the cello desk.
    f=440*2**((note-69)/12)
    st=timbre=='spiccato';sing=timbre=='choir'
    v=r.uniform
    onset=v(.000,.009) if st else v(.003,.047 if sing else .030)
    x=np.maximum(t-onset,0)
    # Each player arrives at pitch separately and changes vibrato rate mid-bow.
    freq=v(4.7,5.95)+.23*noise(t,2,r)
    vib=(v(8,18) if sing else v(12,24))*np.sin(tau*np.cumsum(freq)/sr+v(0,tau))
    vib*=ramp(x-.05,v(.13,.34))*(.95+.115*noise(t,3,r))
    slide=v(-33,9)*np.exp(-x/(.022 if st else .057))
    drift=3.3*noise(t,3,r)+.98*noise(t,49,r)
    ph=np.cumsum(f/sr *np.exp2((cents+slide+drift+vib)/1200))
    ph+=v(0,1)+.00081*noise(t,690,r)
    h=np.arange(1,int(13900/f)+1)
    hz=f*h
    breath=r.standard_normal(len(x))
    if sing:
        # A round oo opening into an ah. Keep the low vowel partial broad
        # enough for samples at high pitches. Soft consonant-free onset.
        shift=v(.925,1.105)*(1+.12*np.clip((note-61)/19,-.5,1))
        angles=-.52*h+.22*np.sin(.85*h)+r.normal(0,.10,len(h))
        def vowel(centers,weights,widths):
            body=sum(w*bell(hz,q*shift,bw*shift) for q,w,bw in zip(centers,weights,widths))
            body+=.31*bell(hz,.85*f,.69*f)+.075
            return table(ph,h,body/h**1.19 *np.exp(-hz/5100),angles)
        closed=vowel((440,875,2400,3220,4300),(1,.53,.54,.3,.13),(141,186,345,430,330))
        opened=vowel((762,1240,2600,3290,4070),(1.42,.91,.62,.47,.16),(206,204,321,310,440))
        u=.12+.79*ramp(x-v(.03,.17),v(.56,1.12))-.49*ramp(x-1.78,.93)
        tone=closed/rms(closed)*(1-u)+opened/rms(opened)*u
        air=.72*band(breath,1550,4600)+.41*band(breath,4400,9500)
        tone+=air*(.047+.12*np.exp(-x/.21))
        env=ramp(x,v(.155,.302))*(.84+.11*noise(t,2,r))*(.84+.17*ramp(x,.69))
        env*=1-.23*ramp(x-1.53,.70)+.21*ramp(x-2.12,.55)
    else:
        # A section of independently bowed steel strings. Change the note's
        # brightness without moving the formants or the bridge resonance.
        size=v(.927,1.089)*np.interp(note,[48,55,62,74],[.62,.83,.95,1.02])
        u=hz/size
        body=.48+1.07*bell(u,462,163)+.63*bell(u,642,151)+.52*bell(u,1030,232)
        body+=1.19*bell(u,v(2220,2820),615)+.34*bell(u,4290,630)+.35*bell(u,5590,890)
        body*=1-.43*bell(u,1570,246)
        body*=np.exp(r.normal(0,.184,len(h)))
        a=body * h**-v(.91,1.08) /np.sqrt(1+(hz/5700)**4)
        a[0]+=.26
        # Excitation point and bridge reflection vary with bow pressure.
        a*=.87+.13*np.sin(v(.081,.106)*tau*h+.35)
        angles=h*.17+.82*np.arctan((u-630)/110)+.46*np.arctan((u-2300)/350)+r.normal(0,.22,len(h))
        low=1/(1+(hz/1770)**2)
        lo=table(ph,h,a*low,angles)
        hi=table(ph,h,a*(1-low),angles)
        bow=bell(x,v(.81,1.52),.063)+bell(x,v(1.92,2.59),.065)
        brightness=.69+.22*noise(t,4.6,r)+(.99 if st else .42)*np.exp(-x/.047)
        brightness+=.33*ramp(x,.76)+.23*bow
        tone=lo+hi*brightness
        tone/=rms(tone)
        hair=.72*band(breath,1480,4810)+.56*band(breath,4420,8100)
        tone+=hair*(.027+.05*bow+(.23 if st else .14)*np.exp(-x/.042))
        if st:
            env=ramp(x,v(.006,.021))*(.66*np.exp(-x/.067)+.55*np.exp(-x/.122))
            env*=1-.86*ramp(x-v(.068,.104),.109)
            tone+=.26*band(breath,260,1100)*np.exp(-x/.018)
        else:
            env=ramp(x,v(.036,.109))*(.87+.106*noise(t,4,r))
            env*=(1-.25*bow)*(.85+.145*ramp(x,.68)-.14*ramp(x-1.1,.47)+.17*ramp(x-1.9,.62))
    return env*tone
def room(y,r,st):
    N=int(sr*(.27 if st else .79))
    t=np.arange(N)/sr
    wet=np.zeros_like(y)
    for i in range(2):
        a=filt(r.standard_normal(N),4700)
        ir=a*np.exp(-t/(.059 if st else .116))*ramp(t-.018,.021)
        ir*=.42/np.sqrt(np.dot(ir,ir))
        for j,d in enumerate((.009,.017,.028,.041,.063,.098)):
            ix=int(sr*d*r.uniform(.89,1.13))
            ir[ix]+=(1 if j%3 else -1)*.28*.81**j
        wet[:,i]=fftconvolve(.57*y[:,i]+.43*y[:,1-i],ir)[:len(y)]
    return wet*rms(y)/rms(wet)
def generate(k,n):
    st=k=='spiccato'
    r=np.random.default_rng(14675+n+{'spiccato':1,'legato':2,'choir':3}[k]*90)
    u=.4 if st else 3.
    t=np.arange(int(sr*u))/sr
    players=14 if k=='choir' else 12
    y=np.zeros((len(t),2))
    scatter=r.normal(0,5.2 if st else 4.2,players);scatter-=np.mean(scatter)
    for j in range(players):
        voice=instrument(t,n,k,r,scatter[j])
        pos=(2*j/(players-1)-1)*.83
        pan=(1+pos)*np.pi/4
        delay=int(r.uniform(.0001,.0006)*abs(pos)*sr)
        farther=np.pad(voice,(delay,0))[:len(voice)]
        y[:,0]+=np.cos(pan)*(farther if pos>0 else voice)
        y[:,1]+=np.sin(pan)*(farther if pos<0 else voice)
    y=filt(y,95 if n>55 else 66,'highpass')
    y=filt(y,7800 if st else 6900)
    if not st:
        # Let individual vibrato and phrase dynamics through while curbing
        # pronounced fundamental cancellations caused by independent players.
        envelope=np.sqrt(np.maximum(1.e-6,uniform_filter1d(np.mean(y*y,axis=1),int(.17*sr))))
        corr=(np.clip(envelope/rms(y),.64,1.46))**-.61
        y*=corr[:,None]
    y+=room(y,r,st)*(.28 if st else .37 if k=='legato' else .46)
    y*=ramp(t,.002)[:,None]*ramp(u-t,.042 if st else .295)[:,None]
    # Keep the perceived section center stable between sampled notes.
    window=y[int(.012*sr):int(.092*sr)] if st else y[int(.39*sr):int(2.63*sr)]
    y*=10**(-16.35/20)/np.sqrt(np.mean(window*window,axis=0))
    return .78*np.tanh(y/.78)
def pack(y):
    # Seekable memory for a gapless frame count and exact encoder padding.
    fd=os.memfd_create('ensemble',0)
    try:
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','pipe:0','-map_metadata','-1','-codec:a','libmp3lame','-b:a','160k','-f','mp3','/proc/self/fd/'+str(fd)],pass_fds=[fd],input=np.ascontiguousarray(y,dtype='<f4').tobytes(),check=True)
        pcm=subprocess.check_output(['ffmpeg','-v','error','-i','/proc/self/fd/'+str(fd),'-f','f32le','-'],pass_fds=[fd])
        dec=np.frombuffer(pcm,dtype='<f4').reshape(-1,2)
        assert len(dec)==len(y)
        b=os.read(fd,2000000)
        assert b[:3]==b'ID3'
        return b,dec
    finally:os.close(fd)
if __name__=='__main__':
    bank={}
    for k in ('spiccato','legato','choir'):
        bank[k]={}
        for n in notes:
            y=generate(k,n)
            b,v=pack(y)
            y=v.astype('float64')
            window=y[int(.012*sr):int(.092*sr)] if k=='spiccato' else y[int(.39*sr):int(2.63*sr)]
            peak=db(abs(y).max());av=db(rms(window));m=db(rms(window.mean(1))/rms(window))
            balance=db(rms(window[:,0])/rms(window[:,1]))
            latency=np.argmax(np.max(np.abs(y),axis=1)>.07)*1e3/sr
            print(k,n,len(b),'pk %.2f rms %.2f mono %.2f L/R %.2f latency %.2f ms'%(peak,av,m,balance,latency),flush=True)
            assert peak<=-2 and m>-4.3 and abs(y[-32:]).max()<.01 and abs(balance)<.5 and abs(av+17)<.6
            bank[k][n]=base64.b64encode(b).decode()
    dest=Path(__file__).resolve().parents[1]/'src'/'game'/'ensemble.json'
    dest.write_text(json.dumps(bank,separators=(',',':')))
    print(dest.stat().st_size)
