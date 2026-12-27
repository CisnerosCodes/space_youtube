import json,subprocess,re,numpy as np,soundfile as sf
from scipy import signal as S
SR=48000;R=np.random.default_rng(7);P=np.pi*2
W=json.load(open('v/words.json'));SF='/home/user/space_youtube/lab/sound/sfx/'
def flt(x,lo=None,hi=None,o=2):
    if lo and hi: s=S.butter(o,[lo,hi],'bandpass',fs=SR,output='sos')
    elif lo: s=S.butter(o,lo,'highpass',fs=SR,output='sos')
    else: s=S.butter(o,hi,'lowpass',fs=SR,output='sos')
    return S.sosfilt(s,x)
def T(d): return np.arange(int(d*SR))/SR
def nz(d): return R.standard_normal(int(d*SR))
def nrm(x,p=1.): return x/(np.abs(x).max()+1e-9)*p
def fade(x,a=.01,b=.05):
    x=x.copy();n=min(len(x),int(a*SR));x[:n]*=np.linspace(0,1,n);n=min(len(x),int(b*SR));x[-n:]*=np.linspace(1,0,n);return x
def ir(d,hi): t=T(d);h=flt(nz(d),200,hi)*np.exp(-6*t/d);return h/np.sqrt((h**2).sum())
IRS={'room':ir(.5,4000),'hall':ir(2.6,3500),'tin':ir(.9,2500)}
def rev(x,k='hall',w=.35,tail=True):
    y=S.fftconvolve(x,IRS[k]);d=np.zeros(len(y));d[:len(x)]=x;return d*(1-w*.4)+y*w
def sfx(n): x,_=sf.read(SF+n+'.wav');return x if x.ndim==1 else x.mean(1)
def ph(f): return P*np.cumsum(f)/SR
def drone(d,b=55,bad=1.0):
    t=T(d);x=0
    for m,a in[(1,.8),(2,.7),(3,.45),(4.02,.3),(6.03*bad,.16),(8.5*bad,.09)]:
        x=x+a*np.sin(P*b*m*t+2*np.sin(P*.11*m*t))*(1+.35*np.sin(P*(.07+.03*m)*t+m))
    return nrm(fade(x+flt(nz(d),120,500)*.5,.4,.3))
def wind(d,a=300,b=1200):
    t=T(d);f=S.stft(nz(d+.2),fs=SR,nperseg=2048);c=np.exp(np.interp(f[1],[0,d*.3,d*.6,d],np.log([a,b*.8,a*1.3,b])))+120*np.sin(f[1]*2.3)
    m=np.exp(-.5*((np.log2(np.maximum(f[0],1))[:,None]-np.log2(np.maximum(c,80))[None])/.45)**2);y=S.istft(f[2]*m,fs=SR,nperseg=2048)[1][:len(t)];return nrm(y)
def servo(d=.7,f=260):
    t=T(d);fr=f*(1+.35*np.sin(np.pi*np.minimum(t/d*1.1,1)))*(1+.012*np.sin(P*31*t));x=S.sawtooth(ph(fr))*.6+S.square(ph(fr*2.01))*.25;x=flt(x,300,2600)*(1+.5*np.sign(np.sin(P*19*t)));return nrm(fade(x+flt(nz(d),1500,4000)*.1,.05,.12))
def beat(): t=T(.7);f=lambda s:np.where(t>s,np.sin(P*(52*(t-s)+18*(1-np.exp(-30*(t-s)))/30*10))*np.exp(-11*np.maximum(t-s,0)),0);x=f(0)+.7*f(.24);return nrm(np.tanh(3*x))
def ping(f=880,d=.16): t=T(d);return fade(np.sin(P*f*t)*.8+.2*np.sin(P*2*f*t),.004,.03)
def knock(big=1.,seed=0):
    t=T(.55);x=0
    for f,a,k in[(118,1,16),(196,.9,20),(347,.7,26),(561,.45,34),(893,.28,46),(1430,.15,60)]: x=x+a*np.sin(P*f*(1-.12*(big-1))*t+f)*np.exp(-k*t/big)
    x[:240]+=nz(.005)*.8;return nrm(x)
def purr(d): t=T(d);c=.5+.5*np.sin(P*.42*t);x=flt(nz(d),70,420)*np.maximum(0,np.sin(ph(23+5*c)))**3*(.55+.45*c);return nrm(x)
def static(d): x=flt(nz(d),400,6000);return nrm(x*(.7+.3*np.interp(T(d),np.arange(0,d+.05,.03),R.random(len(np.arange(0,d+.05,.03))))))
def chirp():
    o=[]
    for b in [1,0,1,1,0,0,1,0,1,0,0,1,1,0,1,0]: o.append(np.sin(P*(1250 if b else 1690)*T(.034)))
    x=np.concatenate(o);return fade(x*.8+np.sin(P*620*np.arange(len(x))/SR)*.25,.01,.06)
def tune(d):
    t=T(d);f=900+700*np.sin(P*1.1*t)+500*np.sin(P*2.7*t+1);return nrm(np.sin(ph(np.abs(f)+90))*.35+static(d)*.6)
def box(notes,step=.42,det=.0):
    o=np.zeros(int((len(notes)*step+2.5)*SR))
    for i,n in enumerate(notes):
        if n is None: continue
        t=T(2.2);f=440*2**((n-69)/12)*(1+det*np.sin(i*2.1));x=(np.sin(P*f*t)+.35*np.sin(P*f*3.01*t)*np.exp(-5*t)+.2*np.sin(P*f*5.4*t)*np.exp(-12*t))*np.exp(-2.6*t);p=int(i*step*SR);o[p:p+len(x)]+=x
    return nrm(o)
def epi(ch,d,det=0):
    t=T(d);x=0
    for n in ch: f=440*2**((n-69)/12)*(1+det*np.sin(n));x=x+np.sin(P*f*t+1.6*np.exp(-5*t)*np.sin(P*f*t))*np.exp(-2*t)
    return fade(x,.005,.06)
def muzak(d,det=0):
    ch=[[57,60,64,67],[62,65,69,72],[55,59,62,65],[60,64,67,71]];o=np.zeros(int((d+2)*SR));i=0;p=0
    while p<d:
        c=ch[(i//3)%4];x=epi(c,.75,det)*.25;b=epi([c[0]-12],.7,det)*.35;k=int(p*SR);o[k:k+len(x)]+=x
        if i%3==0:o[k:k+len(b)]+=b
        m=epi([c[(i*2)%4]+12],.5,det)*.22;k2=int((p+.2)*SR);o[k2:k2+len(m)]+=m;p+=[.6,.4,.6][i%3];i+=1
    return nrm(o[:int(d*SR)])
def ding(a=784,b=622): return np.concatenate([fade(np.sin(P*a*T(.42))*np.exp(-3*T(.42)),.004,.05),fade((np.sin(P*b*T(1.3))+.3*np.sin(P*2*b*T(1.3)))*np.exp(-3*T(1.3)),.004,.1)])
def creak(d=.9): t=T(d);f=90+60*np.sin(P*.9*t)+R.standard_normal(1)*5;x=S.sawtooth(ph(f))*(R.random(len(t))>.0);return nrm(fade(flt(x,350,1900,2)*(.4+.6*np.sin(np.pi*t/d)),.1,.2))
def boom(): t=T(2.2);x=np.sin(ph(38+70*np.exp(-9*t)))*np.exp(-2.2*t);return nrm(np.tanh(2.6*x)+rev(flt(nz(.12),90,900),'hall',.6)[:len(t)]*.5 if False else np.tanh(2.6*x))
def swell(d=1.2): t=T(d);return nrm(fade(flt(nz(d),200,3000)*(t/d)**3+np.sin(P*110*t)*(t/d)**3*2,.02,.006))
def down(d=1.1): t=T(d);return nrm(fade(S.sawtooth(ph(420*np.exp(-3.2*t)))*np.exp(-1.2*t),.01,.1))
class Mix:
    def __init__(s,d): s.n=int(d*SR);s.d=d;s.v=np.zeros((s.n,2));s.b=np.zeros((s.n,2));s.f=np.zeros((s.n,2))
    def put(s,bus,x,t,db=0,pan=0):
        i=int(t*SR);g=10**(db/20)
        if i<0:x=x[-i:];i=0
        e=min(s.n,i+len(x));
        if e<=i:return
        a=(pan+1)*np.pi/4;getattr(s,bus)[i:e]+=np.outer(x[:e-i],[np.cos(a),np.sin(a)])*g*1.2
    def out(s,name,mute=[]):
        m=np.ones(s.n)
        for a,b in mute: m[int(a*SR):int(b*SR)]=0
        m=S.sosfiltfilt(S.butter(1,60,fs=SR,output='sos'),m)[:,None]
        e=np.sqrt(S.sosfiltfilt(S.butter(1,4,fs=SR,output='sos'),(s.v**2).mean(1)).clip(0));duck=(1-.5*np.clip(e/.09,0,1))[:,None]
        x=s.v+s.b*duck*m+s.f*(1-.25*(1-duck)*2);x=np.tanh(x*1.05);sf.write('raw_'+name+'.wav',x*.9,SR)
        subprocess.run(['ffmpeg','-v','error','-y','-i','raw_'+name+'.wav','-af','loudnorm=I=-14:TP=-2:LRA=14','-ar','48000',name+'.wav'],check=True)
META={}
def timeline(k,tempo,gaps,lead,tail,proc):
    t=lead;L=[]
    for i,g in enumerate(gaps):
        w=W[f'{k}{i}'];tp=tempo[i] if isinstance(tempo,list) else tempo
        raw=subprocess.run(['ffmpeg','-v','error','-i',f'v/{k}{i}.wav','-af',f'atempo={tp},deesser=i=0.5,loudnorm=I=-16:TP=-2,aresample=48000','-f','f32le','-ac','1','-'],capture_output=True).stdout;x=np.frombuffer(raw,'f4').astype(float)
        on=np.where(np.abs(x)>.02)[0];a=on[0]/SR;x=x[on[0]:on[-1]+3000];t+=g
        L.append(dict(text=w['text'],s=round(t,3),e=round(t+len(x)/SR,3),w=[[q['w'].strip(),round(max(t,t+q['start']/tp-a),3)] for q in w['doc']['words']],x=proc(i,fade(x,.004,.03))));t+=len(x)/SR
    return L,t+tail
def at(L,i,word,n=0):
    c=[w[1] for w in L[i]['w'] if word.lower() in w[0].lower()];return c[min(n,len(c)-1)] if c else L[i]['s']
def save(k,L,D,m):
    v=m.v.mean(1);h=SR//24;r=np.sqrt(np.array([(v[i:i+h]**2).mean() for i in range(0,len(v)-h,h)]));META[k]=dict(dur=round(D,3),rms=[round(float(z),2) for z in np.clip(r/r.max()*1.3,0,1)],L=[{q:l[q] for q in('text','s','e','w')} for l in L],**X)
def gate(x):
    e=np.sqrt(S.sosfiltfilt(S.butter(1,12,fs=SR,output='sos'),x**2).clip(0));return x*np.clip(e/.035,.15,1)
def whisper(x): 
    y=flt(x,250,7000);n=len(y);lo=S.resample(y,int(n*1.12));z=y.copy();z=z+.13*lo[:n];return rev(nrm(z,.95),'room',.12)[:n+4000]
# ---- channel
tv=lambda i,x:(whisper(x) if i==6 else rev(np.tanh(flt(x,140,5200)*1.6)*.75,'room',.16))
import os
TP=float(os.environ.get('TP','1.19'))
L,D=timeline('channel',[1.24,TP,1.18,1.26,1.05,1.16,1.0],[0,.18,.582,.2,.45,.95,1.35],.45,1.3,tv)
m=Mix(D);[m.put('v',l['x'] if i<6 else rev(nrm(.55*l['x']+.9*flt(l['x'],450,3200)),'hall',.1),l['s'],0 if i<6 else 4) for i,l in enumerate(L)];off=L[5]['e']+.28;hum=nrm(sum(np.sin(P*f*T(off))*a for f,a in((60,.6),(120,.8),(180,.5),(300,.25))))
m.put('f',flt(static(.3),None,4000),0,-13);m.put('f',sfx('impact_soft'),.02,-6);m.put('b',hum,.1,-24);m.put('b',static(off),.1,-33)
jg=box([72,76,79,84,83],.13,.012);m.put('f',flt(jg,None,2600),.12,-19.5);q4=L[4]['s']
m.put('b',drone(q4-L[0]['e'],52,1.04),L[0]['e'],-21);m.put('b',box([64,None,63,None,67,None,63,None]*6,.5,.01)[:int((q4-3)*SR)],3,-21,.3)
m.put('f',tune(2.2),at(L,1,'listening')-.1,-24,-.4);m.put('f',sfx('glitch_short'),L[1]['s']-.1,-11);m.put('f',rev(chirp(),'room',.3),L[1]['e']+.05,-13,.3);m.put('f',boom(),L[1]['e'],-14)
m.put('f',sfx('impact_big'),at(L,2,'NASA'),-9);m.put('f',swell(.9),at(L,2,'12')-.9,-13);m.put('f',boom(),at(L,2,'12'),-8)
CH=[];q=L[3]['s']+.2
while q<D-.5: CH.append(round(q,2));m.put('f',rev(chirp(),'hall',.35),q,-22 if q<q4 else -17,.35);q+=1.55
for w,n in(('still',0),('still',1),('still',2)): m.put('f',beat(),at(L,3,w,n),-6)
m.put('f',sfx('glitch_short'),L[5]['s']-.45,-15);m.put('f',flt(box([72,76,79,84],.12,.012),None,2600),L[5]['s']-.7,-21);m.put('f',box([79,76,72],.2,.03),at(L,5,'air'),-18.5)
m.put('f',flt(down(.6),None,1500),off-.02,-18);m.put('f',flt(static(.34),None,2200),off,-19);m.put('f',flt(sfx('impact_big'),None,2500),off,-11);m.put('f',boom(),L[6]['e']+.05,-3)

def clunk(): t=T(.4);return nrm(np.sin(P*92*t)*np.exp(-18*t)+.6*np.sin(P*410*t)*np.exp(-40*t)+.35*nz(.4)*np.exp(-90*t))
def whoosh(d=.5): t=T(d);return nrm(flt(nz(d),160,1500)*np.sin(np.pi*t/d)**2)
for q,p in((5.95,-.5),(14.14,.5),(17.0,-.5)): m.put('f',whoosh(.55),q-.3,-12,p)
m.put('f',tune(1.35),at(L,0,'radio')-.05,-19,-.6)
m.put('b',fade(wind(2.3,260,900),.3,.4),5.8,-15,-.3);m.put('b',fade(wind(3.1,240,800),.3,.5),14.0,-17,.4)
for i,q in enumerate((at(L,3,'over')-.02,at(L,3,'everyone')+.1,at(L,3,'moved')-.05,at(L,3,'on.')+.1)): m.put('f',rev(clunk(),'hall',.6),q,-8-i,(-.5,.5)[i%2])
m.put('f',flt(down(.9),None,700),at(L,3,'on.')+.4,-17)
m.put('f',rev(creak(1.0),'hall',.5),at(L,5,'went')-.1,-18,.6)
m.put('b',fade(wind(4.2,200,600),.4,.1),27.8,-17);m.put('b',fade(purr(2.6),.8,.3),L[6]['e']-1.6,-17)
m.put('f',tune(.35),L[6]['s']-.4,-24)
sf.write('voice_stem.wav',np.clip(m.v,-1,1),SR);X=dict(off=off,ch=CH);m.out('channel',[(off+.4,L[6]['s']-.45)]);save('channel',L,D,m)
open('meta2.js','w').write('window.META='+json.dumps(META))
print(META['channel']['dur'])
