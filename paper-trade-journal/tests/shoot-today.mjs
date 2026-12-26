// Screenshots of Today with made-up trades. Usage: node tests/shoot-today.mjs <folder>
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {plan,result,DEF,KEY} from '../www/calc.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const out=process.argv[2],www=new URL('../www/',import.meta.url);
const mime={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2'};
const srv=createServer(async(q,r)=>{try{const p=q.url==='/'?'index.html':q.url.slice(1);r.setHeader('Content-Type',mime[p.split('.').pop()]||'text/plain');r.end(await readFile(new URL(p,www)))}catch{r.statusCode=404;r.end()}}).listen(0);
await new Promise(r=>srv.once('listening',r));
const day=(d,h)=>+new Date(2026,11,d,h),S={...DEF},T=[];
const add=(coin,why,e,s,g,opened,exit,closed)=>{const p=plan(S,T,e,s,g),t={id:'t'+T.length,coin,why,entry:e,stop:s,target:g,qty:p.qty,opened};T.push(closed?{...t,exit,closed,ok:true,pnl:result(S,t,exit)}:t)};
add('BTC','Bounced from support twice on the daily chart.',1.48e9,1.42e9,1.65e9,day(9,10),1.62e9,day(14,9));
add('ETH','Breakout above the weekly range.',5.2e7,4.95e7,5.9e7,day(15,10),4.95e7,day(17,9));
const calm=structuredClone(T);
add('BTC','Higher low after the dip, volume picking up.',1.5e9,1.425e9,1.7e9,day(24,8),1.46e9,day(24,11));
add('ETH','Held 48 juta three days in a row. Wrong below 46.',4.9e7,4.6e7,5.8e7,day(24,13));
const usual=structuredClone(T);
const stopped=[...T.slice(0,3),{...T[3],exit:4.6e7,ok:true,closed:day(24,14),pnl:result(S,T[3],4.6e7)}];
const b=await chromium.launch();
for(const[name,trades]of Object.entries({usual,calm,stopped}))for(const colorScheme of['light','dark']){
  const c=await b.newContext({viewport:{width:360,height:780},deviceScaleFactor:2,colorScheme,locale:'id-ID'}),p=await c.newPage();
  p.on('pageerror',e=>console.log('ERROR',e.message));
  await p.clock.install({time:day(24,15)});
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify({S,T:trades})]);
  await p.goto(`http://localhost:${srv.address().port}/`);await p.evaluate(()=>document.fonts.ready);await p.clock.runFor(2000);await p.waitForTimeout(900);
  console.log(name,colorScheme,await p.evaluate(()=>({wide:document.documentElement.scrollWidth,tall:document.documentElement.scrollHeight,small:[...document.querySelectorAll('a,button')].filter(e=>{const r=e.getBoundingClientRect();return r.width<48||r.height<48}).length,num:document.getElementById('d-num').textContent})));
  await p.screenshot({path:`${out}/today-${name}-${colorScheme}.png`});
  await p.screenshot({path:`${out}/today-${name}-${colorScheme}-full.png`,fullPage:true});
  await c.close()}
await b.close();srv.close();
