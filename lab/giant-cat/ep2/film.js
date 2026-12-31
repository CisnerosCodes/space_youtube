// Giant cat, Short 2: the eye on Saturn. Real Cassini photos; the pupils, the eyes and the cat are drawn into them.
const NC='NASA/JPL-CALTECH/SPACE SCIENCE INSTITUTE',NJ='NASA/JPL/SPACE SCIENCE INSTITUTE';
SH=[[0,'THE EYE OF SATURN, 2014. '+NC],[N[1].s-.08,'SATURN’S NIGHT SIDE, 2012. '+NC],[N[2].s-.08,'SATURN’S NORTH POLE, 2009. '+NC],[N[3].s-.08,'NORTH POLE IN SPRING, 2012. '+NC],[w(3,'and')-.05,'THE STORM IN FALSE COLOR, 2012. '+NC],[N[4].s-.08,'THE STORM FROM ABOVE, 2012. '+NC],[N[5].s-.08,'THE HEXAGON IN FALSE COLOR, 2012. '+NC],[N[6].s-.08,'SATURN, 2008. '+NJ],[N[7].s-.05,'SATURN’S SOUTH POLE, 2006. '+NJ],[M.both,'BOTH STORMS: '+NJ]];
window.FACTS=[[0,M.both]].map(q=>[q[0],Math.round(q[1]*30)/30]);HOOK=[["SATURN'S EYE",116],['1,250 MILES WIDE',98]];
CAPS=[[w(0,'saturn'),'SATURN HAS|*AN EYE',120],[w(0,'it'),'IT IS|MORE THAN A',96],[w(0,'thousand'),'*THOUSAND MILES|WIDE',104],[N[1].s,'WHEN NASA\'S|CASSINI SPACECRAFT',80],[w(1,'got'),'GOT THERE|IN *2004',110],[w(1,'that'),'THAT END OF|THE PLANET',96],[w(1,'was'),'WAS *DARK',140],[w(1,'it'),'IT WAS *WINTER',104],
[N[2].s,'*FIVE YEARS|LATER',124],[w(2,'the'),'THE LIGHT WAS|CREEPING IN',96],[w(2,'but'),'BUT THE *MIDDLE',96],[w(2,'was',1),'WAS STILL|*BLACK',132],[N[3].s,'THEN|SPRING CAME',112],[w(3,'and'),'AND THERE|IT WAS',120],[w(3,'already'),'*ALREADY OPEN',104],
[N[4].s,'IT IS A|*HURRICANE',124],[w(4,'but'),'BUT IT NEVER|DRIFTS AWAY',100],[w(4,'it',2),'IT IS *LOCKED|TO THE POLE',104],[N[5].s,'AND NOBODY KNOWS',84],[w(5,'how'),'HOW LONG|IT HAS BEEN *THERE',84],[N[6].s,'NOW LOOK AT|THE *OTHER POLE',96],[N[7].s,'IT HAS AN EYE',100],[w(7,'too'),'*TOO',190],[N[8].s,'who turned on the light?',78]];
GAP=[[M.both,N[8].s-.013]];capY=1400;
// put the point (cx,cy) of a photo of size n at (540,y), scaled by z
const at=(h,nw,nh,cx,cy,z,y=820,r=0,o='')=>`<g transform="translate(540 ${y}) rotate(${r}) scale(${z}) translate(${-cx} ${-cy})" ${o}>${img(h,0,0,nw,nh)}</g>`;
const pupil=(op,y=820,h=150,x=540,gl=1)=>op<=.02?'':`<g><ellipse cx="${x}" cy="${y}" rx="${h*1.45}" ry="${h*1.0}" fill="#F5B83D" opacity="${.42*op*gl}" filter="url(#halo)"/><ellipse cx="${x}" cy="${y}" rx="${h*.24*op}" ry="${h}" fill="#030303"/><ellipse cx="${x-h*.34}" cy="${y-h*.42}" rx="${h*.09}" ry="${h*.07}" fill="#fff" opacity="${.8*op}"/></g>`;
const stars=Array.from({length:110},(_,j)=>`<circle cx="${rnd(j)*1080}" cy="${rnd(j+200)*1920}" r="${1+rnd(j+50)*2.2}" fill="#fff" opacity="${.25+.6*rnd(j+70)}"/>`).join('');
shot=(i,u,d,k,t)=>{
 if(i==0){const p=(1-.92*E(M.slit-.09,M.slit,t)*(1-E(M.slit+.05,M.slit+.2,t)))*(1-E(d-.5,d-.36,u));return bg('#555')+at('PIA18273.jpg',1016,1016,506,398,2.35+.5*k,830,Math.sin(t*.5)*2,'style="filter:contrast(1.25)"')+pupil(p,830,150+40*k)}
 if(i==1){const o=E(1.6,2.0,u)*.62*(Math.abs(u-3.3)<.06?.05:1);return bg('#000')+stars+at('PIA14934.jpg',1920,893,960,454,1.32+.16*k,800,-14+5*k)+eyes(540,800+20*k,120,78,o,L(-.6,.6,k),.1,1.1,.6)}
 if(i==2){const o=E(w(2,'was',1)-SH[2][0],d,u);return bg('#000')+at('PIA11682.jpg',1018,1066,522,530,1.35+.7*k*k,820,t*3)+eyes(540,820,0,150+30*k,.5*o,0,0,1,.35).replace(/opacity="\.8"/g,'opacity="0"')}
 if(i==3)return bg('#000')+`<g style="filter:brightness(${L(.12,1.15,E(.1,1.5,u))})">${at('PIA14945.jpg',745,745,370,380,2.7+.25*k,900,-6*k)}</g>`;
 if(i==4){const h=t-M.open;return bg('#210')+at('PIA14944.jpg',1001,1001,512,500,2.4+.1*k+(h>0?.35*E(0,.18,h):0),830+hit(h)*14,24)+pupil(E(0,.12,h),830,390)}
 if(i==5)return bg('#000')+stars+at('PIA14947.jpg',1009,1009,502,500,1.42+.2*k,820,-u*32)+pupil(E(w(4,'locked')-SH[5][0]-.1,w(4,'locked')-SH[5][0]+.1,u),820,150,540,.8);
 if(i==6)return bg('#000')+stars+at('PIA17652.jpg',1024,1024,512,512,1.12+1.5*k*k,820,k*22)+pupil(E(.55,.75,k),820,L(30,95,k),540,.8);
 if(i==7)return bg('#000')+stars+at('PIA11141.jpg',1920,929,963,460,1.25+.35*k,820,180*E(.15,.95,u));
 if(i==8){const h=t-w(7,'too');return bg('#222')+at('PIA08332.jpg',540,560,282,282,4.2+.3*k+(h>0?.5*E(0,.16,h):0),830+hit(h)*14,0,'style="filter:contrast(1.3)"')+pupil(E(0,.12,h),830,300)}
 if(i==9){const o=Math.abs(t-(N[8].e+.3))<.06?.06:1,s=E(0,.5,u),r=182+10*k,y=820,q=L(20,-70,k);
  const eye=(x,h,nw,nh,cx,cy,z,f)=>`<g transform="translate(${x} ${y}) scale(1 ${o})"><g clip-path="url(#ec)"><g transform="rotate(${t*16}) scale(${z}) translate(${-cx} ${-cy})" style="filter:${f}">${img(h,0,0,nw,nh)}</g><circle r="${r}" fill="none" stroke="#000" stroke-width="26" opacity=".6"/></g><ellipse rx="${L(58,34,E(.4,1.3,u))}" ry="${r*.86}" fill="#030303"/><ellipse cx="${-r*.36}" cy="${-r*.42}" rx="17" ry="12" fill="#fff" opacity=".85"/></g>`;
  return bg('#02030a')+stars+`<defs><clipPath id="ec"><ellipse rx="${r}" ry="${r}"/></clipPath></defs><g transform="translate(540 ${y+20}) rotate(-12)"><g fill="none" stroke="#d9c08a">${[0,1,2,3,4,5,6].map(j=>`<ellipse rx="${660+j*42}" ry="${170+j*13}" stroke-width="${[22,8,26,12,30,6,14][j]}" opacity="${.5*s-.03*j}"/>`).join('')}</g></g><g style="filter:brightness(0) drop-shadow(0 0 14px rgba(245,205,120,.85))">${cat('neutral',{look:[0,0],lidL:0,lidR:0,mouth:{w:30,sm:0,op:0}},540,1330+q*.4,2.12+.06*k)}</g><g opacity="${s}">`+eye(318,'PIA14944.jpg',1001,1001,512,500,.62,'saturate(1.3) hue-rotate(28deg) brightness(1.5)')+eye(762,'PIA08332.jpg',540,560,282,282,1.05,'sepia(1) saturate(4) contrast(1.4) brightness(1.05)')+`</g>`}
};
start();
