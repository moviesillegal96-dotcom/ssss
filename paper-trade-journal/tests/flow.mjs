// Uses the app like a person would, in a real browser. Usage: node tests/flow.mjs
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const mime={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2'},www=new URL('../www/',import.meta.url);
const srv=createServer(async(q,r)=>{try{const p=q.url==='/'?'index.html':q.url.slice(1);r.setHeader('Content-Type',mime[p.split('.').pop()]||'text/plain');r.end(await readFile(new URL(p,www)))}catch{r.statusCode=404;r.end()}}).listen(0);
await new Promise(r=>srv.once('listening',r));
const b=await chromium.launch(),c=await b.newContext({viewport:{width:360,height:780},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
p.setDefaultTimeout(4000);p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!/^(http:\/\/localhost|blob:)/.test(r.url()))errors.push('outside request '+r.url())});
const text=s=>p.locator(s).innerText(),tab=n=>p.click(`nav >> text=${n}`),stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('paper-journal-v1')));
const toast=async m=>p.locator('#toast span',{hasText:m}).waitFor();
const step=(n)=>console.log('ok',n);
async function planTrade(target='1720000000'){await tab('New');await p.fill('#t-why','Test reason');await p.fill('#t-in','1500000000');await p.fill('#t-stop','1425000000');await p.fill('#t-tar',target)}
async function close(price,ok){await p.click('[data-a=close]');await p.fill('#c-out',price);await p.check(`[name=cok][value=${ok}]`);await p.click('#cf .go');await toast('Trade closed')}

await p.goto(`http://localhost:${srv.address().port}/`);
await planTrade();
assert.match(await text('#calc'),/Rp172\.876/);assert.match(await text('#calc'),/−Rp10\.000/);step('planner gives Rp172.876 and Rp10.000');
await p.click('#t-save');await toast('Confirm that it follows');await p.check('#t-ok');
await p.fill('#t-tar','1560000000');await p.click('#t-save');await toast('under 2x');step('no save without the checkbox or under 2x');
await p.fill('#t-tar','1720000000');await p.click('#t-save');await toast('Paper trade saved');assert.equal((await stored()).T.length,1);step('trade saved');
await close('1425000000','y');assert.equal(await text('#d-num'),'50');step('one full loss fills half of the dial');
await planTrade();await p.check('#t-ok');await p.click('#t-save');await toast('Paper trade saved');
await close('1490000000','y');assert.equal(await text('#st'),'Stop for today');
await planTrade();await p.check('#t-ok');assert.ok(await p.isDisabled('#t-save'));
await p.evaluate(()=>document.getElementById('tf').requestSubmit());assert.equal((await stored()).T.length,2);step('two losses in a row block saving, even when the form is forced');
await tab('Journal');await p.click('#log summary');await p.click('#log [open] [data-a=reopen]');await toast('Reopened');await p.click('#toast button');
assert.equal(await text('#st'),'Stop for today');step('reopen and undo');
await tab('Journal');await p.click('#log summary');await p.click('#log [open] [data-a=del]');await toast('Trade deleted');await p.click('#toast button');assert.equal((await stored()).T.length,2);step('delete and undo');
await tab('Today');await p.click('.limits');await p.fill('#s-quit','2000000');await p.click('#sf .go');await toast('quit line must be below');
await p.fill('#s-quit','700000');await p.fill('#s-fee','0,25');await p.click('#sf .go');await toast('Limits saved');assert.equal((await stored()).S.fee,.25);step('limits check and save');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#b-save')]),file=await readFile(await dl.path(),'utf8');assert.equal(JSON.parse(file).app,'paper-journal-v1');step('backup file made');
const old={app:'paper-journal-v1',S:{start:1e6,quit:8e5,risk:1,day:2,week:3,month:6,fee:.3,tax:.21,ha:0,hb:0},T:[{id:'told1',coin:'ETH',why:'From the old app',entry:5e7,stop:4.8e7,target:5.6e7,qty:.003,opened:1.75e12}]};
await p.setInputFiles('#b-file',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"app":"other","T":[]}')});await toast('not a backup');
await p.setInputFiles('#b-file',{name:'x.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});await toast('Restored 1 trades');assert.equal((await stored()).T.length,3);assert.equal((await stored()).S.fee,.3);step('old backup restores, a wrong file does not');
await p.reload();assert.equal((await stored()).T.length,3);await tab('Today');assert.match(await text('#open'),/From the old app/);step('still there after a restart');
await tab('Tools');await p.fill('#q-tool','slippage');assert.ok(await p.isVisible('#p-words'));await p.fill('#q-tool','zzz');assert.ok(await p.isVisible('#q-none'));step('search');
await tab('Results');await p.fill('#h-a','1000000000');await p.fill('#h-b','1100000000');await p.click('#hf button');await toast('Comparison saved');assert.match(await text('#hold'),/Holding Bitcoin: 10%/);step('compare with Bitcoin');
assert.deepEqual(errors,[]);step('no errors, nothing loaded from the internet');
await b.close();srv.close();
