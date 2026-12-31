from sndlib import *
import sndlib
L,D=timeline('op',[1.14,1.1,1.14,1.16,1.12,1.1,1.1,.94],[0,.2,.25,.3,.45,.6,.3,1.3],.3,1.6,lambda i,x: whisper(x) if i==7 else (gate(x) if i==6 else x))
m=Mix(D);[m.put('v',l['x'],l['s']) for l in L]
again=L[3]['s'];none=L[4]['s'];back=L[5]['s'];hole=at(L,6,'hole');wh=L[7]['s'];eyew=at(L,5,'eye');face=at(L,0,'face');mile=at(L,1,'mile');shad=at(L,2,'shadows');op=L[6]['e']+.35;hill=at(L,4,'hill')
# an old picture arriving from Mars: modem bursts, tape hum, a slow detuned organ, a tape that stops
def data(d):
    n=int(d/.045);return np.concatenate([fade(np.sin(P*(1200+300*int(R.integers(0,4)))*T(.045))*(R.random()>.25),.002,.004) for _ in range(n)])
def organ(d,ns,wob=.006):
    t=T(d);x=0
    for i,n in enumerate(ns):
        f=440*2**((n-69)/12);v=wob*np.sin(P*.31*t+i)/(P*.31)
        for h,a in((1,1),(2,.5),(3,.25),(4,.12)): x=x+a*np.sin(P*f*h*(t+v))
    return nrm(fade(flt(x,None,1500)*(1+.25*np.sin(P*4.6*t)),.5,.4))
hum=lambda d:nrm(sum(np.sin(P*f*T(d))*a for f,a in((60,.7),(120,.8),(180,.4)))+.3*flt(nz(d),2000,7000))
m.put('f',sfx('impact_big'),0,-5);m.put('f',boom(),0,-6);m.put('f',flt(data(1.1),600,3000),.02,-19,-.4);m.put('b',hum(back),0,-27)
m.put('b',organ(face-.05,[40,47,52]),0,-17);m.put('b',organ(again-face,[40,47,51,58]),face,-14);m.put('f',boom(),face,-5);m.put('f',rev(sfx('impact_soft'),'hall',.5),face,-7)
m.put('f',sfx('impact_soft'),mile-.01,-7);m.put('b',fade(wind(again-mile,220,700),.4,.3),mile,-19,.3)
m.put('f',rev(flt(knock(1.4),None,700),'hall',.5),shad,-9)
for q in np.arange(again,none-.2,.5): m.put('b',beat(),q,-9)
m.put('b',organ(none-again,[45,48,52,57]),again,-17);m.put('f',servo(1.0,240),at(L,3,'turned'),-13,-.4);m.put('f',sfx('riser_1s'),none-1.05,-9);m.put('f',swell(1.0),none-1.0,-13)
m.put('f',boom(),none,-6);m.put('b',fade(wind(back-none,300,900),.1,.2),none,-15);m.put('b',organ(back-none-.2,[45,52,57,61],.001),none,-19)
m.put('f',flt(down(1.1),None,1500),back-.45,-11);m.put('b',drone(op-back,44,1.08),back,-15);m.put('b',fade(static(op-back),.6,.05),back,-27)
for q in np.arange(eyew,op-.5,.85):
    if not hole-.75<q<hole+.4: m.put('b',beat(),q,-10)
m.put('f',flt(data(.42),600,3000),hole+1.32,-17,.4);m.put('f',sfx('glitch_short'),L[6]['e']+.05,-9);m.put('f',rev(sfx('impact_big'),'hall',.6),op,-4);m.put('f',boom(),op,-2)
m.put('b',fade(purr(D-op),.2,.05),op+.05,-12);m.put('b',organ(D-op,[33,39,45]),op,-20);m.put('f',beat(),wh-.35,-7);m.put('f',beat(),wh+1.0,-8)
sndlib.X=dict(face=face,back=back,eyew=eyew,hole=hole,op=op);m.out('channel',[(back-.3,back+.1),(op-.2,op)]);save('channel',L,D,m)
open('meta.js','w').write('window.META='+json.dumps(META));v=m.v.mean(1);sf.write('voice_stem.wav',v/np.abs(v).max()*.9,SR)
print(D,sndlib.X)
for l in L: print(l['s'],l['e'],' '.join(f'{a}@{float(b):.2f}' for a,b in l['w']))
