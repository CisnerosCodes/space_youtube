// Giant cat, Short 1: the last picture the Opportunity rover sent. Real NASA photos; the cat is drawn into them.
const {state,EXPR,merge,clamp,smooth}=M_core,M=META.channel,S=document.getElementById('S'),N=M.L,DUR=M.dur;
const E=(a,b,t)=>smooth(a,b,t),L=(a,b,u)=>a+(b-a)*u,X=(t,a,b)=>clamp((t-a)/(b-a),0,1),hit=t=>t<0?0:Math.exp(-7*t)*Math.cos(42*t);
const rnd=i=>{const x=Math.sin(i*127.1)*43758.5;return x-Math.floor(x)},num=n=>Math.round(n).toLocaleString('en-US');
const w=(i,s,n=0)=>{const c=N[i].w.filter(q=>q[0].toLowerCase().replace(/[^a-z0-9]/g,'')==s.toLowerCase());return c.length?c[Math.min(n,c.length-1)][1]:(console.error('no word',i,s),N[i].s)};
const O=q=>`stroke="#0B0B0C" stroke-width="${q}" stroke-linejoin="round" paint-order="stroke"`;
const txt=(x,y,s,f,z,c,o='')=>`<text x="${x}" y="${y}" font-family="${f}" font-size="${z}" fill="${c}" text-anchor="middle" ${o}>${s}</text>`;
const cat=(e,o,x,y,s,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${M_cat.draw({state:merge(EXPR[e]||EXPR.neutral,{fx:null,blink:0,...o})})}</g>`;
const img=(h,x,y,a,b,o='')=>`<image href="a/${h}" x="${x}" y="${y}" width="${a}" height="${b||a}" preserveAspectRatio="none" ${o}/>`;
const bg=c=>`<rect width="1080" height="1920" fill="${c}"/>`;
const eyes=(x,y,g,r,op,lx=0,ly=0,p=1,glow=1)=>{if(op<=.02)return'';const one=c=>`<ellipse cx="${c}" cy="${y}" rx="${r}" ry="${Math.max(1,r*op)}" fill="url(#iris)"/><ellipse cx="${c+lx*r*.3}" cy="${y+ly*r*.3}" rx="${r*.24*p}" ry="${Math.max(0,r*op*.78)}" fill="#050506"/><ellipse cx="${c-r*.3}" cy="${y-r*op*.45}" rx="${r*.09}" ry="${r*.07*op}" fill="#fff" opacity=".8"/>`;
 return (glow?`<g filter="url(#halo)" opacity="${.55*glow}"><ellipse cx="${x-g}" cy="${y}" rx="${r}" ry="${r*op}" fill="#F5B83D"/><ellipse cx="${x+g}" cy="${y}" rx="${r}" ry="${r*op}" fill="#F5B83D"/></g>`:'')+one(x-g)+one(x+g)};
const cam=(z,x=0,y=0,r=0)=>`transform="translate(${540+x} ${960+y}) scale(${z}) rotate(${r}) translate(-540 -960)"`;
const NC='NASA/JPL-CALTECH',LAST='OPPORTUNITY’S LAST PICTURE, JUNE 10, 2018. '+NC+'/CORNELL/ASU';
// shot list: [start, credit]
const SH=[[0,LAST],[N[1].s-.08,'OPPORTUNITY’S SHADOW, 2004. '+NC],[N[2].s-.08,'OPPORTUNITY’S TRACKS, 2010. '+NC],[M.ten-.08,'OPPORTUNITY’S SHADOW, 2014. '+NC],[M.sti-.08,'OPPORTUNITY FROM ABOVE, 2014. '+NC+'/CORNELL/ASU'],[M.storm,'SIMULATED MARS SKY, 2018. '+NC+'/TAMU'],[M.silent,''],[N[4].s-.05,''],[N[5].s-.08,LAST],[M.sun,''],[M.black,''],[M.open,LAST]];
SH.forEach(q=>q[0]=Math.round(q[0]*30)/30);
window.FACTS=[[0,SH[6][0]],[SH[7][0],SH[10][0]]];
window.CREDITS=SH.map((q,i)=>({from:q[0],to:(SH[i+1]||[DUR])[0],text:q[1]})).filter(c=>c.text);
const CAPS=[[N[0].s,'THIS IS THE LAST PICTURE',68],[w(0,'the',1),'THE|OPPORTUNITY ROVER',84],[w(0,'ever'),'EVER SENT|FROM *MARS',108],[N[1].s,'THE ROVER WAS',92],[w(1,'only'),'ONLY BUILT TO LAST',72],[w(1,'90'),'*90 DAYS',170],
[N[2].s,'*SIX YEARS|LATER',130],[w(2,'it'),'IT WAS STILL GOING',84],[w(2,'ten'),'*TEN YEARS|LATER',130],[w(2,'still',1),'STILL GOING',124],[N[3].s,'THEN A STORM',104],[w(3,'swallowed'),'SWALLOWED|*THE WHOLE PLANET',84],[w(3,'and'),'AND THE ROVER',96],[w(3,'went'),'WENT *SILENT',116],
[N[4].s,'NASA SENT IT',84],[w(4,'more'),'MORE THAN|*1,000 COMMANDS',84],[w(4,'nothing'),'NOTHING EVER|CAME BACK',104],[N[5].s,'NOW LOOK AT THAT|LAST PICTURE *AGAIN',76],[N[6].s,'THE CAMERA|WAS POINTING',104],[w(6,'straight'),'STRAIGHT AT|THE *SUN',116],[N[7].s,'SOMETHING WAS',92],[w(7,'in'),'IN THE WAY',140],[w(8,'you'),'you can stop calling',84]];
CAPS.forEach(c=>{c.raw=c[1];c[1]=c.raw.replace(/\*/g,'').replace(/\|/g,' ')});
const GAP=[[M.silent-.02,N[4].s],[M.black+.35,w(8,'you')-.013]];
const caps=t=>{let c=null;for(const q of CAPS)if(t>=q[0]-.012)c=q;if(!c||GAP.some(g=>t>=g[0]&&t<g[1]))return'';const l=c.raw.split('|'),z=Math.min(c[2],...l.map(s=>980/(s.replace('*','').length*.72))),p=1+.1*Math.exp(-14*Math.max(0,t-c[0])),y=1330-(l.length-1)*z*.5;
 return `<g data-cap="1" transform="translate(540 ${y}) scale(${p})">${l.map((s,i)=>{const [a,b]=s.split('*');return `<text class="ln" y="${i*z*1.1}" font-family="AB" font-size="${z}" fill="#fff" text-anchor="middle" ${O(z*.22)}>${a}${b?`<tspan fill="#F5B83D">${b}</tspan>`:''}</text>`}).join('')}</g>`};
const hook=t=>{const o=t<2.05?1:0;return o?`<g transform="translate(540 330) scale(${1+.05*Math.exp(-9*t)})">${txt(0,0,'OPPORTUNITY\'S','AB',102,'#fff',O(24))}${txt(0,126,'LAST PICTURE','AB',114,'#F5B83D',O(26))}</g>`:''};
// a cat far away in a photo: grey like the picture, faded by the air, with its eyes left lit
const haze=(inner,c,a)=>`<g style="filter:grayscale(1) contrast(.72) brightness(${c}) blur(1.6px)" opacity="${a}">${inner}</g>`;
const last=(z,b=1,x=0)=>`<g transform="translate(${540+x} 800) scale(${z}) translate(-540 -800)" style="filter:brightness(${b})">${img('PIA22929.jpg',-560,-250,2200)}</g>`;
function draw(t){
 let i=0;SH.forEach((q,j)=>{if(t>=q[0]-1e-6)i=j});const u=t-SH[i][0],d=(SH[i+1]||[DUR])[0]-SH[i][0],k=u/d;let g='';
 if(i==0){const op=.62*(1-E(M.blink-.07,M.blink+.05,t)),n=M.blink;g=bg('#000')+last(1.02+.045*u,1.35)+eyes(540,790,258,205,op,0,.05,1.15,1)+(t<n+.05?`<g opacity=".28" style="mix-blend-mode:screen">${img('PIA22929.jpg',-560,-250,2200)}</g>`:'')}
 if(i==1){g=bg('#111')+`<g ${cam(1.03+.05*k,0,0)}>${img('PIA06739.jpg',-420,0,1920)}${eyes(620,300,66,36,E(.7,1.0,u)*.8*(u>1.75&&u<1.87?.05:1),L(-.5,.4,k),.6,1,.6)}</g>`}
 if(i==2){const y=L(1250,790,E(0,1.3,u)),lid=u>.75?0:.5,c=cat('neutral',{look:[0,.8],lidL:lid,lidR:lid,mouth:{w:30,sm:0,op:0}},560,y,1.25);
  g=`<rect width="1080" height="1920" fill="#c4c4c4"/><g ${cam(1.03+.06*k)}><g>${haze(c,1.55,.62)}${''}</g>${img('PIA22928.jpg',-460,470,1700,1700,'clip-path="inset(14.9% 0 0 0)"')}</g><rect width="1080" height="820" fill="url(#air)"/>`}
 if(i==3){g=bg('#050505')+`<g ${cam(1.04+.07*k,Math.sin(t*23)*3,0,Math.sin(t*20)*.3)}>${img('PIA17956.jpg',-470,-20,2000)}${eyes(690,330,122,72,E(.05,.28,u)*.9,-.6,.8,1,.8)}</g>`}
 if(i==4){const q=E(0,.45,u);g=bg('#2a1711')+`<g ${cam(1.02+.07*k)}>${img('opp.jpg',-405,-10,1760,1956)}<ellipse cx="540" cy="${L(-500,120,q)}" rx="900" ry="620" fill="#0a0503" opacity=".55" filter="url(#soft)"/><g style="filter:sepia(.35) brightness(.82)">${cat('curious',{look:[0,-.9],tilt:Math.sin(t*2)*4,lidL:0,lidR:0},540,L(-560,40,q),1.75,180)}</g></g>`}
 if(i==5){const n=Math.min(5,Math.floor(k*6)),f=(k*6)%1,s=q=>`<svg width="1080" height="1920" viewBox="${q*250+4} 0 242 1000" preserveAspectRatio="none">${img('PIA22521.jpg',0,0,1500,1000)}</svg>`;let dust='';for(let j=0;j<70;j++){const x=(rnd(j)*1500+t*(900+rnd(j+5)*900))%1500-200;dust+=`<ellipse cx="${x}" cy="${rnd(j+30)*1920}" rx="${60+rnd(j+9)*170}" ry="${4+rnd(j+2)*9}" fill="#c98f52" opacity="${.12+.25*k}"/>`}
  const step=Math.abs(Math.sin(u*2.6))*26;
  g=`<g transform="rotate(${Math.sin(t*31)*.5} 540 960) translate(-20 -20) scale(1.04)">${s(n)}<g opacity="${E(.35,1,f)}">${s(Math.min(5,n+1))}</g></g><g opacity="${.3+.62*k}" style="filter:sepia(.7) brightness(${L(.9,.55,k)})">${cat('neutral',{look:[0,.3],lidL:0,lidR:0,mouth:{w:30,sm:0,op:0}},540+Math.sin(u*2.6)*14,L(2250,1330,E(0,1,k))-step,L(1.8,2.5,k))}</g>${eyes(540,0,0,0,0)}${dust}`}
 if(i==6){const q=Math.max(0,1-u*4);g=bg('#050403')+`<rect y="957" width="${1080*q}" x="${540-540*q}" height="6" fill="#fff"/>`}
 if(i==7){const n=Math.floor(Math.pow(clamp(u/2.0,0,1),2.2)*1000),r=Math.min(11,2+Math.floor(u*4.6));let s='';for(let j=0;j<r;j++)s+=`<text x="90" y="${330+j*70}" font-family="PM" font-size="42" fill="#ffb24a" opacity="${.35+.65*(j/r)}">OPPORTUNITY?<tspan fill="#a8743a"> ... no answer</tspan></text>`;
  g=bg('#070504')+`<g ${cam(1+.05*k)}>`+eyes(540,L(760,700,k),L(235,262,k),L(170,200,k),.55+.06*Math.sin(t*2),0,.2,1,0).replace(/url\(#iris\)/g,'#3a290b').replace(/fill="#fff"/g,'fill="#000"')+s+`</g>`+txt(540,1610,n>=1000?'1,000+':num(n),'AB',150,'#fff')+txt(540,1680,'COMMANDS SENT','BC',56,'#ffb24a','font-weight="800"')}
 if(i==8){const z=1.05+.11*u,g0=t>=N[6].s-.1?E(N[6].s-.1,M.sun,t):0;g=bg('#000')+last(z,1.25+.35*g0,Math.sin(t*17)*2*g0)+`<circle cx="540" cy="760" r="${L(420,300,g0)}" fill="none" stroke="#fff" stroke-width="5" opacity="${.7*E(0,.2,t-N[6].s)}" stroke-dasharray="60 24" transform="rotate(${t*25} 540 760)"/><path d="M540 700V820M480 760H600" stroke="#fff" stroke-width="4" opacity="${.7*E(0,.2,t-N[6].s)}"/>`}
 if(i==9){const c=E(.25,M.black-M.sun-.55,u),z=E(M.black-M.sun-.75,M.black-M.sun,u),lit=E(0,.12,u)*(1-.62*c),y=L(2650,1130,c),sz=L(1.55,2.1,z);
  g=bg('#120a05')+`<g opacity="${lit}"><rect width="1080" height="1920" fill="url(#sky)"/><circle cx="540" cy="700" r="${330+6*Math.sin(t*9)}" fill="#fff" filter="url(#halo)"/><circle cx="540" cy="700" r="265" fill="#fffbe8"/></g><g style="filter:brightness(0) drop-shadow(0 0 16px rgba(255,226,160,${L(.9,.8,c)}))">${cat('neutral',{look:[0,0],lidL:0,lidR:0,mouth:{w:30,sm:0,op:0}},540+Math.sin(u*3)*10,y+(sz-1.55)*256,sz)}</g><rect width="1080" height="1920" opacity="${.85*E(.5,1,z)}"/>`}
 if(i==10){g=bg('#000')}
 if(i==11){const h=t-M.open,op=h<.05?0:.62*E(.05,.42,h)*(Math.abs(t-(N[8].e+.28))<.055?.05:1);g=bg('#000')+last(1.02+.05*k,1.35)+eyes(540,790,L(258,264,k),205+5*k,op,.5*(E(.5,.65,h)-2*E(1.1,1.25,h)+E(2.2,2.4,h)),.05,L(.5,1.15,E(.2,1.6,h)),1)+`<g opacity=".28" style="mix-blend-mode:screen">${img('PIA22929.jpg',-560,-250,2200)}</g>`}
 const fact=FACTS.some(f=>t>=f[0]-1e-6&&t<f[1]-1e-6);
 let lab=fact?txt(540,150,'SOURCE: NASA','BC',38,'#fff',`font-weight="800" letter-spacing="2" ${O(8)}`):'';
 if(SH[i][1])lab+=txt(540,i==0||i==11||1?194:0,SH[i][1],'BC',SH[i][1].length>58?30:34,'#fff',`font-weight="600" ${O(7)}`);
 if(i==9)lab+=txt(540,200,'WHAT NASA SAYS: A DUST STORM BLOTTED OUT THE SUN','BC',40,'#fff',`font-weight="600" ${O(8)}`);
 return DEFS+g+`<rect width="1080" height="300" fill="url(#top)"/>`+lab+hook(t)+caps(t)}
const DEFS=`<defs><radialGradient id="iris"><stop offset="0" stop-color="#ffdf7a"/><stop offset=".6" stop-color="#F5B83D"/><stop offset="1" stop-color="#a85f0c"/></radialGradient><radialGradient id="sky" cx=".5" cy=".36" r=".75"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#e2b878"/><stop offset="1" stop-color="#6b4527"/></radialGradient><linearGradient id="air" x2="0" y2="1"><stop offset="0" stop-color="#c4c4c4" stop-opacity=".5"/><stop offset="1" stop-color="#c4c4c4" stop-opacity="0"/></linearGradient><linearGradient id="top" x2="0" y2="1"><stop offset="0" stop-opacity=".55"/><stop offset="1" stop-opacity="0"/></linearGradient><filter id="halo" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="48"/></filter><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter></defs>`;
window.CAPS=CAPS;window.DUR=DUR;
window.frame=async t=>{S.innerHTML=draw(t);await Promise.all([...document.querySelectorAll('image')].map(i=>i.decode?i.decode().catch(()=>{}):0))};
window.ready=document.fonts.ready.then(()=>frame(0));
