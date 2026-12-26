// Runs the sums from the original HTML next to calc.js and compares every answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as C from '../www/calc.js';

const src=readFileSync(new URL('../reference/paper-trade-journal.html',import.meta.url),'utf8').split('\n');
const lines=(a,b)=>src.slice(a-1,b).join('\n');
const NOW=+new Date(2026,11,24,15,0); // a Thursday
const makeOld=new Function('Date','$','show',`${lines(134,163)}\n${lines(216,233)}\n${lines(242,244)}
const drawChart=()=>{};${lines(176,182)}
return{nf,rp,sg,pc,num,pct,DEF,CALC,result,since,used,status,plan,bal,ind,drawResults,set:(s,t)=>{S=s;T=t}}`);
class FixedDate extends Date{constructor(...a){a.length?super(...a):super(NOW)}static now(){return NOW}}
const fields={};let shown;
const drawn={};
const old=makeOld(FixedDate,id=>/^(verdict|vwhy|nums|hold)$/.test(id)?drawn[id]??={}:{value:fields[id]??''},(_,r)=>{shown=r});

let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const DAY=864e5;
function journal(){
  const S={...C.DEF,quit:8e5+rnd()*15e4,day:1+Math.floor(rnd()*4),week:3+Math.floor(rnd()*4),month:6+Math.floor(rnd()*6)};
  const T=Array.from({length:Math.floor(rnd()*9)},(_,i)=>{const isOpen=rnd()<.2,entry=1e9+rnd()*6e8;
    return{id:'t'+i,coin:'BTC',why:'x',entry,stop:entry*.95,target:entry*1.12,qty:2e5*rnd()/entry,opened:NOW-rnd()*40*DAY,
      ...(isOpen?{}:{closed:NOW-rnd()*(rnd()<.5?.6:35)*DAY,pnl:(rnd()-.65)*22000*(1+rnd()*5),exit:entry,ok:rnd()>.12})}});
  return[S,T]}

test('journal sums and stop rules match the original on 3000 random journals',()=>{
  const seen=new Set();
  for(let i=0;i<3000;i++){const[S,T]=journal();old.set(S,T);
    assert.equal(C.bal(S,T),old.bal());
    for(const k of['day','week','month']){assert.equal(C.since(k,NOW),old.since(k));assert.equal(C.used(S,T,k,NOW),old.used(k)+0)}
    const s=C.status(S,T,NOW);assert.deepEqual(s,old.status());seen.add(s&&s[1]);
    for(const t of T)assert.equal(C.result(S,t,t.stop),old.result(t,t.stop));
    const e=1.5e9,st=e*(.85+rnd()*.17),g=e*(.98+rnd()*.3);
    Object.assign(fields,{'t-in':String(Math.round(e)),'t-stop':String(Math.round(st)),'t-tar':String(Math.round(g))});
    assert.deepEqual(C.plan(S,T,Math.round(e),Math.round(st),Math.round(g)),old.plan())}
  assert.ok(seen.size>=6,'random journals should reach most stop rules, got '+seen.size)});

test('each stop rule blocks on its own',()=>{
  const t=(pnl,ago=0,ok=true)=>({id:'a',closed:NOW-3600e3-ago,pnl,ok}),S=C.DEF,msg=T=>C.status(S,T,NOW)?.[1]??null;
  assert.equal(msg([]),null);
  assert.equal(msg([t(-10000)]),null);
  assert.match(msg([t(-1000,2000),t(-1000,1000)]),/two trades in a row/);
  assert.match(msg([t(5000,0,false)]),/broke one of your rules/);
  assert.match(msg([t(-20000)]),/daily loss limit/);
  assert.match(msg([t(-30000,2*DAY)]),/weekly loss limit/);
  assert.match(msg([t(-60000,10*DAY)]),/monthly loss limit/);
  assert.match(msg([t(-200000,60*DAY)]),/at or below Rp800\.000/)});

const run=(list,id,over={})=>{const c=list.find(c=>c[0]===id),v={};for(const[k,,x,p]of c[3])v[k]=(p?C.pct:C.num)(over[k]??x);return c[4](v)};
test('all calculators match the original',()=>{
  assert.equal(C.CALC.length,old.CALC.length);
  for(const c of old.CALC){assert.deepEqual(C.CALC.find(x=>x[0]===c[0]).slice(0,4),c.slice(0,4));
    for(let i=0;i<200;i++){const over=i?Object.fromEntries(c[3].map(([k,,x,p])=>[k,String(+((p?C.pct:C.num)(x)*(.5+rnd())).toFixed(p?2:0))])):{};
      assert.deepEqual(run(C.CALC,c[0],over),run(old.CALC,c[0],over),c[0])}}});

test('moving average and RSI match the original',()=>{
  for(const n of[0,5,15,20,60]){fields['k-ind-p']=Array.from({length:n},()=>Math.round(1e9+rnd()*1e8)).join('\n');old.ind();assert.deepEqual(C.indicators(fields['k-ind-p']),shown)}
  assert.equal(C.indicators('100\nabc'),'Line 2 is not a price.')});

test('the fixed example from PROMPT.md',()=>{
  const rows=Object.fromEntries(run(C.CALC,'size'));
  assert.equal(rows['Buy for'],'Rp172.876');assert.equal(rows['Loss if the stop hits'],'Rp10.000');
  assert.equal(Object.fromEntries(run(C.CALC,'be'))['Price must rise'],'0,81%')});

test('Indonesian number format',()=>{
  assert.equal(C.nf(1500000),'1.500.000');assert.equal(C.num('1.500.000'),1500000);assert.equal(C.num('Rp1.500.000,5'),1500000.5);assert.equal(C.pct('0,3'),.3);assert.equal(C.nf(.3,1)+'%','0,3%')});

test('usedIfStopped equals closing the open trades at their stops',()=>{
  const e=1.5e9,s=1.425e9,p=C.plan(C.DEF,[],e,s,1.7e9),t={id:'a',entry:e,stop:s,qty:p.qty,opened:NOW};
  assert.ok(Math.abs(C.usedIfStopped(C.DEF,[t],'day',NOW)-1)<1e-9);
  assert.equal(C.usedIfStopped(C.DEF,[],'day',NOW),0)});

test('results and verdict match the original on 2000 random journals',()=>{
  const seen=new Set();
  for(let i=0;i<2000;i++){const[S,T]=journal();
    if(i%2){const m=[-.65,-.4,-.3][i%3];while(T.length<55)T.push({id:'x'+T.length,closed:NOW-T.length*DAY,pnl:(rnd()+m)*9000,ok:true})}
    if(i%5){S.ha=1e9;S.hb=(.9+rnd()*.4)*1e9}
    old.set(S,T);old.drawResults();const r=C.summary(S,T),p=x=>x===null?'No trades':C.pc(x);
    assert.deepEqual(r.verdict,[drawn.verdict.textContent,drawn.vwhy.textContent]);seen.add(r.verdict[0]);
    assert.deepEqual([...drawn.nums.innerHTML.matchAll(/<b>(.*?)<\/b>/g)].map(m=>m[1]),[C.pc(r.ret),C.pc(r.dd),p(r.winRate),p(r.followed),C.rp(r.avgWin),C.rp(r.avgLoss)]);
    assert.equal(drawn.hold.textContent,r.hold===null?'Enter both prices to compare over the same period.':`Holding Bitcoin: ${C.pc(r.hold)}. Your paper trades: ${C.pc(r.ret)}.`)}
  assert.equal(seen.size,5)});

test('groups add up to the whole result',()=>{
  for(let i=0;i<300;i++){const[S,T]=journal(),g=C.groups(T),total=C.bal(S,T)-S.start,near=x=>assert.ok(Math.abs(x-total)<1e-6);
    near(g.kept.sum+g.broken.sum);near(g.coins.reduce((s,[,x])=>s+x.sum,0));assert.equal(g.kept.n+g.broken.n,C.closed(T).length)}});
