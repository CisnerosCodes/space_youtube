// shared by the giant cat Shorts from ep2 on: helpers, captions, labels, frame loop. A film sets SH, FACTS, CAPS, GAP, HOOK and shot(i,u,d,k,t).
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
const haze=(inner,c,a)=>`<g style="filter:grayscale(1) contrast(.72) brightness(${c}) blur(1.6px)" opacity="${a}">${inner}</g>`;
const DEFS=`<defs><radialGradient id="iris"><stop offset="0" stop-color="#ffdf7a"/><stop offset=".6" stop-color="#F5B83D"/><stop offset="1" stop-color="#a85f0c"/></radialGradient><radialGradient id="sky" cx=".5" cy=".36" r=".75"><stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#e2b878"/><stop offset="1" stop-color="#6b4527"/></radialGradient><linearGradient id="air" x2="0" y2="1"><stop offset="0" stop-color="#c4c4c4" stop-opacity=".5"/><stop offset="1" stop-color="#c4c4c4" stop-opacity="0"/></linearGradient><linearGradient id="top" x2="0" y2="1"><stop offset="0" stop-opacity=".55"/><stop offset="1" stop-opacity="0"/></linearGradient><filter id="halo" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="48"/></filter><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter></defs>`;

const HOLD=(z,x=0,y=0,cx=540,cy=960,r=0)=>`transform="translate(${cx+x} ${cy+y}) scale(${z}) rotate(${r}) translate(${-cx} ${-cy})"`;
let SH,CAPS,GAP=[],HOOK=[],HOOKT=2.05,shot,extra=()=>'',capY=1330;
function caps(t){let c=null;for(const q of CAPS)if(t>=q[0]-.012)c=q;if(!c||GAP.some(g=>t>=g[0]&&t<g[1]))return'';const l=c.raw.split('|'),z=Math.min(c[2],...l.map(s=>980/(s.replace('*','').length*.72))),p=1+.1*Math.exp(-14*Math.max(0,t-c[0])),y=capY-(l.length-1)*z*.5;
 return `<g data-cap="1" transform="translate(540 ${y}) scale(${p})">${l.map((s,i)=>{const [a,b]=s.split('*');return `<text class="ln" y="${i*z*1.1}" font-family="AB" font-size="${z}" fill="#fff" text-anchor="middle" ${O(z*.22)}>${a}${b?`<tspan fill="#F5B83D">${b}</tspan>`:''}</text>`}).join('')}</g>`}
function draw(t){let i=0;SH.forEach((q,j)=>{if(t>=q[0]-1e-6)i=j});const u=t-SH[i][0],d=(SH[i+1]||[DUR])[0]-SH[i][0];
 let lab=FACTS.some(f=>t>=f[0]-1e-6&&t<f[1]-1e-6)?txt(540,150,'SOURCE: NASA','BC',38,'#fff',`font-weight="800" letter-spacing="2" ${O(8)}`):'';
 if(SH[i][1])lab+=txt(540,194,SH[i][1],'BC',SH[i][1].length>58?30:34,'#fff',`font-weight="600" ${O(7)}`);
 const hk=t<HOOKT?`<g transform="translate(540 330) scale(${1+.05*Math.exp(-9*t)})">${HOOK.map((h,j)=>txt(0,j*122,h[0],'AB',h[1],j?'#F5B83D':'#fff',O(25))).join('')}</g>`:'';
 return DEFS+shot(i,u,d,u/d,t)+`<rect width="1080" height="300" fill="url(#top)"/>`+lab+extra(t)+hk+caps(t)}
function start(){SH.forEach(q=>q[0]=Math.round(q[0]*30)/30);CAPS.forEach(c=>{c.raw=c[1];c[1]=c.raw.replace(/\*/g,'').replace(/\|/g,' ')});
 window.CREDITS=SH.map((q,i)=>({from:q[0],to:(SH[i+1]||[DUR])[0],text:q[1]})).filter(c=>c.text);window.CAPS=CAPS;window.DUR=DUR;
 window.frame=async t=>{S.innerHTML=draw(t);await Promise.all([...document.querySelectorAll('image')].map(i=>i.decode?i.decode().catch(()=>{}):0))};window.ready=document.fonts.ready.then(()=>frame(0))}
