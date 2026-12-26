// Screenshots of every screen with made-up trades. Usage: node tests/shoot.mjs <folder>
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
const list=trades=>JSON.stringify({S,T:trades});
const broken=[calm[0],{...calm[1],ok:false,lesson:'I moved the stop. Next time I leave it alone.'},...usual.slice(2)];
const type=p=>p.evaluate(()=>{for(const[i,v]of Object.entries({'t-why':'Third test of 1,42 miliar and it held.','t-in':'1.500.000.000','t-stop':'1.425.000.000','t-tar':'1.720.000.000'}))document.getElementById(i).value=v;document.getElementById('tf').dispatchEvent(new Event('input'))});
const SHOTS=[['today','#today',usual],['today-stop','#today',stopped],['new','#new',calm,type],['new-stop','#new',stopped],
  ['tools','#tools',usual],['tools-open','#tools',usual,p=>p.click('#k-size summary')],...['crypto','money','decide'].map(g=>['tools-'+g,'#tools',usual,async p=>{await p.check(`[name=group][value=${g}]`);await p.click({crypto:'#k-crash',money:'#k-loan',decide:'#k-score'}[g]+' summary')}]),['checklist','#tools',usual,async p=>{await p.check('[value=pre]');await p.click('#pre label')}],['words','#tools',usual,p=>p.check('[value=words]')],
  ['journal','#journal',broken,p=>p.click('#log details:nth-child(2) summary')],['lock','#limits',usual,async p=>{await p.click('#pin-set');for(const k of'123')await p.click(`[data-k="${k}"]`)}],['notes','#journal',usual,async p=>{await p.check('[value=notes]');await p.check('[value=calm]');await p.fill('#n-text','Two good hours. I skipped a late ETH entry.');await p.click('#nf .go')}],['results','#results',[...broken.slice(0,2),...stopped.slice(2)]],['results-empty','#results',[]],['limits','#limits',usual],['phone-limits','#limits',usual,async p=>{await p.click('#pin-set');for(const k of'135790135790')await p.click(`[data-k="${k}"]`);await p.locator('#finger-set:visible').waitFor();await p.click('#finger-set');await p.locator('#finger-set',{hasText:'Stop'}).waitFor()}],['close','#today',usual,async p=>{await p.click('[data-a=close]');await p.fill('#c-out','51.000.000')}]];
for(const[name,hash,trades,act]of SHOTS)for(const colorScheme of['light','dark']){
  const c=await b.newContext({viewport:{width:360,height:780},deviceScaleFactor:2,colorScheme,locale:'id-ID'}),p=await c.newPage();p.setDefaultTimeout(4000);
  p.on('pageerror',e=>console.log('ERROR',name,e.message));
  await p.clock.install({time:day(24,15)});
  await p.addInitScript(([k,v])=>localStorage.setItem(k,v),[KEY,list(trades)]);
  if(name.startsWith('phone'))await p.addInitScript(([k,v])=>{const d={[k]:v,'paper-journal-reminder':'{"on":true,"time":"20:00"}'},on={};
    const m={keys:()=>({keys:Object.keys(d)}),get:o=>({value:d[o.key]??null}),set:o=>{d[o.key]=o.value},remove:o=>{delete d[o.key]},checkPermissions:()=>({display:'granted'}),checkBiometry:()=>({isAvailable:true})};
    window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({},{get:()=>new Proxy({},{get:(_,n)=>async o=>m[n]?.(o)??{}})})}},[KEY,list(trades)]);
  await p.goto(`http://localhost:${srv.address().port}/${hash}`);await p.evaluate(()=>document.fonts.ready);await act?.(p);await p.clock.runFor(2000);await p.waitForTimeout(500);
  const m=await p.evaluate(()=>({wide:document.documentElement.scrollWidth,small:[...document.querySelectorAll('a,button,summary,.pick label,.check')].filter(e=>e.checkVisibility()).filter(e=>{const r=e.getBoundingClientRect();return r.width<48||r.height<47.5}).map(e=>e.id||e.textContent),over:[...document.querySelectorAll('dl')].filter(d=>d.checkVisibility()).some(d=>{const r=[...d.children].map(e=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect()});return r.some((a,i)=>r.some((b,j)=>j>i&&a.right>b.left+1&&b.right>a.left+1&&a.bottom>b.top+1&&b.bottom>a.top+1))}),cut:[...document.querySelectorAll('input:not([type=radio],[type=checkbox])')].filter(e=>e.checkVisibility()&&e.scrollWidth>e.clientWidth+1).map(e=>e.id)}));
  if(m.wide>360||m.small.length||m.over||m.cut.length)console.log('CHECK',name,colorScheme,JSON.stringify(m));
  // Grow the window so the fixed bar sits at the end of a long screen
  if(name!=='close'){const h=await p.evaluate(()=>document.documentElement.scrollHeight);await p.setViewportSize({width:360,height:Math.max(780,h)});await p.waitForTimeout(100)}
  await p.screenshot({path:`${out}/${name}-${colorScheme}.png`});await c.close()}
await b.close();srv.close();
