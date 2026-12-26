from kit import *
L,D,m,off=begin('music',[1.2,1.24,1.2,1.1,1.16,1.16,1.0],[0,.2,.45,.45,.45,.75,1.6],tail=1.6)
a=lambda i,w,n=0:at(L,i,w,n);end=L[5]['e']+.75
st=.36;n=len(TUNE)*st;q=.0
# the plant: the same tune never stops, on the gramophone in the studio, then as a whistle in their headsets
mus=a(1,'music')-.1
g=flt(box(TUNE*2,st,.012),350,3000);g=g+.12*static(len(g)/SR)[:len(g)];m.put('f',fade(g[:int((mus-.2)*SR)],.05,.9),.1,-19,-.2)
W2=whistle(TUNE*4,st,.0);W2=rev(W2,'hall',.4);m.put('f',fade(W2[:int((end-mus)*SR)],.6,.02),mus,-16.5,.25);W3=whistle(TUNE*4,st,.018,5.3);m.put('f',fade(rev(flt(W3,300,2400),'tin',.4)[:int((end-mus-3)*SR)],1.5,.02),mus+3,-24,-.5)
m.put('b',drone(L[4]['e']-L[0]['e'],49,1.03),L[0]['e'],-20)
m.put('f',whoosh(.7),L[1]['s']-.35,-12,-.5);m.put('f',whoosh(.9),a(1,'behind')-.2,-13,.5);m.put('f',boom(),a(1,'behind')+.1,-13)
for k in range(3): m.put('f',beep(2525 if k%2 else 2475,.2),L[1]['s']+.35+.7*k,-29,.4)
m.put('f',fade(static(.8),.02,.05),a(1,'no')-.1,-21);m.put('f',flt(down(.7),None,2000),a(1,'earth')+.1,-15)
m.put('f',swell(.9),mus-.9,-14);m.put('f',sfx('impact_soft'),mus,-9)
m.put('f',beep(2525,.14),L[2]['s']-.18,-27);m.put('f',beep(2475,.14),a(2,'other')-.2,-27);m.put('f',whoosh(.5),a(2,'man')-.3,-13,-.5)
for w in('hear','whistling'): m.put('f',beat(),a(2,w)-.05,-9)
m.put('f',creak(1.1),L[2]['e']+.05,-22,.5);m.put('f',boom(),a(3,'believe'),-10);m.put('b',fade(wind(4,160,700),.6,.6),L[3]['s']-.6,-19)
for k in range(9): m.put('f',tick(2300-260*(k%2)),L[4]['s']+.2*k,-19,.3-.6*(k%2))
for w,n_ in(('own',0),): m.put('f',rev(clunk(),'hall',.5),a(4,w)-.05,-6);m.put('f',sfx('impact_big'),a(4,w),-10)
m.put('f',fade(static(.45),.01,.2),a(4,'own')+.05,-22)
m.put('f',sfx('glitch_short'),L[5]['s']-.45,-15);m.put('f',flt(sfx('impact_big'),None,2500),a(5,'never'),-13)
m.put('f',flt(static(.12),None,3000),end,-12);m.put('f',clunk(),end,-8)
hum_=whistle(TUNE[:12],.5,-.02,4.6);hum_=flt(np.interp(np.arange(len(hum_)),np.arange(len(hum_)),hum_),None,900);h0=L[6]['e']-.1
m.put('f',flt(down(.6),None,1500),end,-20);m.put('f',boom(),L[6]['e']+.05,-4)
m.put('b',fade(rev(flt(box([76,None,75,76,72,69],.3,.03),200,1800),'hall',.6),.02,.6),h0,-15,-.3)
finish('music',2,L,D,m,end,dict(mus=mus,mute=[(end+.15,L[6]['s']-.1)]))
