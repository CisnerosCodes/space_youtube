import {launch} from '/home/user/space_youtube/pipeline/engine/lib/browser.mjs';import {writeFileSync,mkdirSync} from 'fs';
// node r.mjs q W t,t,t | node r.mjs W i n
const F='f'+process.env.EP;const [,,a,b,c]=process.argv,q=a=='q',W=q?b:a;const br=await launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files']});const p=await br.newPage({viewport:{width:200,height:200}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text().slice(0,900)));await p.goto('file:///path/to/work/p'+(process.env.EP)+'.html?w='+W);await p.evaluate(()=>window.ready);const D=await p.evaluate(()=>DUR);mkdirSync(F,{recursive:true});mkdirSync('q',{recursive:true});
const T=q?c.split(',').map(Number):Array.from({length:Math.round(D*30)},(_,i)=>i).filter(i=>i%+c==+b);const s=Date.now();
for(let j=0;j<T.length;j++){const t=q?T[j]:T[j]/30;const d=await p.evaluate(async t=>{await frame(t);return document.querySelector('body>canvas').toDataURL('image/jpeg',.93)},t);writeFileSync(q?`q/${String(j).padStart(3,'0')}.jpg`:`${F}/${String(T[j]).padStart(4,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
console.log('ms/frame',(Date.now()-s)/T.length);await br.close();
