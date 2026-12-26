// The Android-only parts, against a pretend phone in a browser. Usage: node tests/phone.mjs
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const mime={html:'text/html',css:'text/css',js:'text/javascript',woff2:'font/woff2'},www=new URL('../www/',import.meta.url);
const srv=createServer(async(q,r)=>{try{const p=q.url==='/'?'index.html':q.url.slice(1);r.setHeader('Content-Type',mime[p.split('.').pop()]||'text/plain');r.end(await readFile(new URL(p,www)))}catch{r.statusCode=404;r.end()}}).listen(0);
await new Promise(r=>srv.once('listening',r));
const b=await chromium.launch(),c=await b.newContext({viewport:{width:360,height:780},reducedMotion:'reduce'}),p=await c.newPage(),errors=[],disk={},calls=[],say={saved:true,notify:'granted',finger:true,has:true};
p.setDefaultTimeout(4000);p.on('pageerror',e=>errors.push(e.message));
await p.exposeFunction('phone',(plugin,method,o={})=>{
  calls.push([method,o]);
  if(method==='keys')return{keys:Object.keys(disk)};if(method==='get')return{value:disk[o.key]??null};if(method==='set'){disk[o.key]=o.value;return}if(method==='remove'){delete disk[o.key];return}
  if(method==='save')return{saved:say.saved};if(/Permissions/.test(method))return{display:say.notify};
  if(method==='checkBiometry')return{isAvailable:say.has};if(method==='internalAuthenticate'&&!say.finger)throw new Error('cancel')});
await p.addInitScript(()=>{const on={},plugin=n=>new Proxy({},{get:(_,m)=>m==='addListener'?(e,f)=>{on[e]=f}:o=>window.phone(n,m,o)});window.fire=e=>on[e]({});window.Capacitor={isNativePlatform:()=>true,Plugins:new Proxy({},{get:(_,n)=>plugin(n)})}});
const step=n=>console.log('ok',n),toast=m=>p.locator('#toast span',{hasText:m}).waitFor(),keys=async n=>{for(const k of n)await p.click(`[data-k="${k}"]`)},last=m=>calls.findLast(x=>x[0]===m)?.[1],at=()=>p.evaluate(()=>location.hash);
const open=async()=>{await p.goto(`http://localhost:${srv.address().port}/`);await p.reload()};
await open();
await p.click('.limits');await p.fill('#s-fee','0,2');await p.click('#sf .go');await toast('Limits saved');assert.equal(JSON.parse(disk['paper-journal-v1']).S.fee,.2);assert.equal(await p.evaluate(()=>localStorage.length),0);
await open();await p.click('.limits');assert.equal(await p.inputValue('#s-fee'),'0,2');step('journal is kept in Android storage and survives a restart');
await p.click('#b-save');await toast('Backup saved');assert.equal(JSON.parse(last('save').text).app,'paper-journal-v1');
await p.click('h1:visible');say.saved=false;await p.click('#b-save');await p.waitForTimeout(150);assert.ok(!await p.isVisible('#toast'));step('backup uses the save screen, and cancelling claims nothing');
await p.check('#r-on');await toast('Reminder set for 20:00');assert.deepEqual(last('schedule').notifications[0].schedule.on,{hour:20,minute:0,second:0});
await p.fill('#r-time','19:15');await toast('19:15');assert.equal(last('schedule').notifications[0].schedule.on.minute,15);
await p.uncheck('#r-on');await toast('Reminder is off');assert.equal(calls.at(-1)[1].key,'paper-journal-reminder');assert.equal(JSON.parse(disk['paper-journal-reminder']).on,false);
say.notify='denied';await p.click('#r-on');await toast('Notifications are off');assert.ok(!await p.isChecked('#r-on'));say.notify='granted';step('evening reminder: on, new time, off, and refused by the phone');
await p.evaluate(()=>fire('localNotificationActionPerformed'));await p.waitForFunction(()=>location.hash==='#journal');assert.ok(await p.isVisible('#nf'));step('tapping the reminder opens the evening note');
await p.evaluate(()=>fire('backButton'));await p.waitForFunction(()=>location.hash==='#today');await p.evaluate(()=>fire('backButton'));await p.waitForTimeout(100);assert.ok(last('minimizeApp'));step('back goes to Today, then out');
await p.click('.limits');assert.ok(!await p.isVisible('#finger-set'));await p.click('#pin-set');await keys('135790135790');await toast('PIN lock is on');
say.has=false;await p.click('#finger-set');await toast('No fingerprint');say.has=true;await p.click('#finger-set');await toast('Fingerprint is on');
await open();await p.locator('main').waitFor();step('fingerprint opens the app');
say.finger=false;await open();await p.locator('#lock').waitFor();await p.evaluate(()=>fire('backButton'));assert.ok(await p.isVisible('#lock'));await keys('135790');await p.locator('main').waitFor();step('without the fingerprint the PIN is still needed, and back does not skip it');
await p.click('.limits');await p.click('#pin-set');await keys('135790');await toast('PIN lock is off');assert.ok(!Object.keys(disk).some(k=>/pin|finger/.test(k)));step('turning the PIN off removes the fingerprint too');
await p.click('#s-risk');await p.setViewportSize({width:360,height:440});await p.waitForFunction(()=>document.body.classList.contains('typing'));assert.ok(!await p.isVisible('nav'));await p.setViewportSize({width:360,height:780});await p.locator('nav').waitFor();step('bottom bar steps aside for the keyboard');
const t=T=>+new Date(2026,11,24,23,T),lose=i=>({id:'t'+i,coin:'BTC',why:'x',entry:1.5e9,stop:1.4e9,target:1.8e9,qty:.0001,opened:t(1),closed:t(2+i),exit:1.4e9,pnl:-11000,ok:true});
disk['paper-journal-v1']=JSON.stringify({S:{},T:[lose(1),lose(2)]});await p.clock.install({time:t(58)});await open();const says=m=>p.locator('#st',{hasText:m}).waitFor();await says('Stop for today');await p.clock.runFor(180000);await says('Inside your limits');step('left open past midnight, the new day starts');
assert.deepEqual(errors,[]);step('no errors');await b.close();srv.close();
