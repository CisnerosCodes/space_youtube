from kit import *
L,D,m,off=begin('photo',[1.2,1.24,1.26,1.22,1.05,1.2,1.0],[0,.2,.35,.45,.45,.95,1.35],tail=1.7)
a=lambda i,w,n=0:at(L,i,w,n)
snap=[a(0,'took')-.02,a(3,'picture.')+.12,a(4,'him')+.45]
for q in snap: m.put('f',charge(.7),q-.72,-24,.4);m.put('f',shutter(),q,-6,.2);m.put('f',flt(down(.8),900,5000),q+.1,-27,.2)
m.put('b',drone(L[4]['e']-L[0]['e'],46,1.05),L[0]['e'],-20);bx=flt(box([69,None,76,None,74,None,71,None,72,None,68,None]*6,.42,.012),None,3500);m.put('b',fade(bx[:int((L[4]['s']-L[0]['e'])*SR)],.4,1.2),L[0]['e'],-19,-.3)
m.put('f',whoosh(.7),L[1]['s']-.35,-12,-.5)
for k in range(5): m.put('f',step_(k),a(1,'two')+.05+.36*k,-13,-.3+.15*k)
m.put('f',whoosh(1.0),a(1,'third')-.3,-13,.6);m.put('f',boom(),a(1,'alone')-.02,-8);m.put('f',rev(ping(740,.2),'hall',.6),a(1,'alone')+.35,-17)
m.put('f',whoosh(.6),L[2]['s']-.3,-14,.5);m.put('f',fade(static(.7),.02,.05),a(2,'lost')-.05,-21);m.put('f',flt(down(.8),None,2000),a(2,'earth')+.15,-15)
q=a(2,'47')-.2;k=0
while q<L[2]['e']: m.put('f',tick(2000 if k%2 else 1500),q,-17,.35-.7*(k%2));q+=.5;k+=1
m.put('b',fade(breath(1.5),.2,.3),a(2,'mission')-.5,-24,-.4);m.put('b',fade(breath(1.6),.2,.3),a(2,'alone')-.3,-22,.4);m.put('f',boom(),a(2,'adam'),-9)
m.put('f',whoosh(.5),L[3]['s']-.3,-13,-.4)
m.put('f',sfx('impact_soft'),a(3,'two'),-9);m.put('f',swell(1.0),a(3,'earth')-1.0,-15);m.put('f',sfx('impact_big'),a(3,'earth'),-10);m.put('f',swell(1.1),a(3,'everyone')-1.1,-15);m.put('f',boom(),a(3,'everyone'),-8)
for w in('everyone','him'): m.put('f',beat(),a(4,w),-6)
m.put('f',sfx('glitch_short'),L[5]['s']-.45,-15);m.put('f',flt(sfx('impact_big'),None,2500),a(5,'two')-.02,-12);m.put('f',fade(static(.2),.01,.08),a(5,'there')-.1,-20)
for k in range(4): m.put('f',rev(step_(k),'hall',.3),L[5]['e']-.9+.42*k,-12+k*1.4,-.9+.55*k)
m.put('b',fade(breath(1.2),.1,.3),L[6]['s']-.85,-15,.8);m.put('b',fade(breath(1.3),.1,.3),L[6]['e']+.15,-13,.85)
cutoff(m,L,off)
finish('photo',3,L,D,m,off,dict(snap=[round(q,3) for q in snap],mute=[(off+.4,L[6]['s']-.9)]))
