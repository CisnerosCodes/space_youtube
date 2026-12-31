// node r.mjs q 0,1.5,... (stills) | node r.mjs f i n (every n-th frame from i, 1080x1920)
import {launch} from '/home/user/space_youtube/pipeline/engine/lib/browser.mjs';import {mkdirSync} from 'fs';
const [,,m,a,n]=process.argv,q=m=='q',b=await launch(),p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:q?.35:1});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',e=>e.type()=='error'&&console.log('C',e.text()));
await p.goto('file:///tmp/g3/page.html');await p.evaluate(()=>window.ready);await p.waitForTimeout(400);const D=await p.evaluate(()=>window.DUR);mkdirSync(q?'q':'f',{recursive:true});
const T=q?a.split(',').map(Number):Array.from({length:Math.round(D*30)},(_,i)=>i).filter(i=>process.env.TO?i<+process.env.TO:i%+n==+a);const s=Date.now();
for(let j=0;j<T.length;j++){await p.evaluate(t=>frame(t),q?T[j]:T[j]/30);await p.screenshot({path:q?`q/${String(j).padStart(3,'0')}.jpg`:`f/${String(T[j]).padStart(4,'0')}.jpg`,type:'jpeg',quality:q?85:93})}
console.log('ms/frame',(Date.now()-s)/T.length);await b.close();
