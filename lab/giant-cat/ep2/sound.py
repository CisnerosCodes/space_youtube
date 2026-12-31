from sndlib import *
from sndlib import W as _W
import sndlib
L,D=timeline('op',[1.14,1.18,1.18,1.12,1.16,1.12,1.0,.98,.94],[0,.22,.2,.3,.35,.3,.7,.55,1.35],.3,1.5,lambda i,x: whisper(x) if i==8 else (gate(x) if i in(6,7) else x))
m=Mix(D);[m.put('v',l['x'],l['s']) for l in L]
opn=at(L,3,'open');hur=L[4]['s'];oth=L[6]['s'];too=L[7]['s'];wh=L[8]['s'];spring=L[3]['s'];blk=at(L,2,'middle');slit=1.35;both=L[7]['e']+.18
# deep orbit: a slow choir of detuned tones, a heartbeat of the storm, ice bells instead of the music box
def choir(d,ns,det=.004):
    t=T(d);x=0
    for i,n in enumerate(ns):
        for q in(-1,1): f=440*2**((n-69)/12)*(1+q*det*(1+.3*i));x=x+np.sin(P*f*t+2*np.sin(P*.13*(i+1)*t))*(.6+.4*np.sin(P*(.09+.04*i)*t+i+q))/(1+.25*i)
    return nrm(fade(flt(x+.25*flt(nz(d),300,1100),None,2400),.6,.5))
def bell(n,d=3): t=T(d);f=440*2**((n-69)/12);return nrm(sum(a*np.sin(P*f*r*t)*np.exp(-k*t) for r,a,k in((1,1,1.4),(2.76,.5,2.4),(5.4,.25,4),(8.9,.12,7))))
m.put('f',sfx('impact_big'),0,-5);m.put('f',boom(),0,-6);m.put('b',choir(blk+.2,[38,45,50,53]),0,-15)
for x,n in((.05,74),(1.0,73),(2.2,69),(3.5,74),(4.8,77),(6.2,76),(7.6,69),(9.0,73)):
    if x<blk: m.put('b',rev(bell(n),'hall',.5),x,-20,(-.5 if n%2 else .5))
m.put('f',flt(creak(.7),None,900),slit-.1,-9);m.put('b',purr(1.6),slit,-15)
m.put('b',wind(blk-L[1]['s'],200,600),L[1]['s'],-20,-.3)
for q in np.arange(L[2]['s'],spring,.7): m.put('b',beat(),q,-10)
m.put('f',flt(down(1.0),None,1200),blk-.05,-12);m.put('b',drone(spring-blk+.2,43,1.07),blk,-13)
m.put('b',choir(opn-spring,[57,62,65,69]),spring,-16);m.put('f',swell(1.3),opn-1.3,-9);m.put('f',boom(),opn,-2);m.put('f',rev(sfx('impact_big'),'hall',.6),opn,-6);m.put('b',fade(purr(1.3),.05,.4),opn+.1,-13)
w1=wind(oth-hur+.2,350,2400);m.put('b',fade(w1,.4,.05),hur-.2,-10,-.4);m.put('b',fade(wind(oth-hur+.2,900,3400),.4,.05),hur-.2,-15,.5)
for q in np.arange(hur,oth-.3,.52): m.put('b',beat(),q,-10)
for w_ in('hurricane','drifts','locked'): m.put('f',sfx('impact_soft'),at(L,4,w_)-.01,-9)
m.put('b',drone(too-oth+.4,41,1.09),oth,-13);m.put('f',sfx('riser_1s'),too-1.0,-12);m.put('f',boom(),too,-3);m.put('f',rev(sfx('impact_big'),'hall',.6),both,-5);m.put('f',boom(),both,-3)
m.put('b',fade(purr(D-both),.3,.05),both+.1,-13);m.put('b',choir(D-both,[38,44,50]),both,-19);m.put('f',beat(),wh-.6,-7);m.put('f',beat(),wh+.9,-8)
sndlib.X=dict(blk=blk,open=opn,slit=slit,both=both);m.out('channel',[(oth-.35,oth+.05)]);save('channel',L,D,m)
open('meta.js','w').write('window.META='+json.dumps(META));v=m.v.mean(1);sf.write('voice_stem.wav',v/np.abs(v).max()*.9,SR)
print(D,sndlib.X)
for l in L: print(l['s'],l['e'],' '.join(f'{a}@{float(b):.2f}' for a,b in l['w']))
