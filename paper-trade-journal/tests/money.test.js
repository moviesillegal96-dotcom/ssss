// The newer calculators, checked against hand sums and simple truths.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CALC,num,pct} from '../www/calc.js';
import {CRYPTO,DECIDE,MONEY,TRADING} from '../www/money.js';
const ALL=[...TRADING,...CRYPTO,...MONEY,...DECIDE];
const run=(id,over={})=>{const c=ALL.find(c=>c[0]===id),v={};for(const[k,,x,p]of c[3])v[k]=(p?pct:num)(String(over[k]??x));const r=c[4](v);return typeof r==='string'?r:Object.fromEntries(r)};
const n=s=>+s.replace(/[^\d,−]/g,'').replace('−','-').replace(',','.');

test('ids are unique and every example gives an answer',()=>{
  const ids=[...CALC,...ALL].map(c=>c[0]);assert.equal(new Set(ids).size,ids.length);
  for(const c of ALL){const r=run(c[0]);assert.equal(typeof r,'object',c[0]+': '+r);assert.doesNotMatch(JSON.stringify(r),/NaN|∞|undefined/)}});
test('no calculator breaks on small, large or zero input',()=>{
  for(const c of ALL)for(const[k,,,,zero]of c[3])for(const x of[...(zero?['0']:[]),'0,5','1','100','999999']){const r=run(c[0],{[k]:x});assert.doesNotMatch(JSON.stringify(r),/NaN|∞|undefined/,`${c[0]} ${k}=${x}`)}});

test('quit line: exact small cases and a simulation',()=>{
  // Two losses away, two trades, 50%: only loss+loss = 25%
  assert.equal(run('quit',{q:980000,w:50,n:2})['Chance you hit it'],'25%');
  assert.equal(run('quit',{w:100})['Chance you hit it'],'0%');
  assert.equal(run('quit',{w:0,n:20})['Chance you hit it'],'100%');
  assert.equal(run('quit',{w:0,n:19})['Chance you hit it'],'0%');
  let s=11,hits=0;const rnd=()=>(s=s*16807%2147483647)/2147483647,N=200000;
  for(let i=0;i<N;i++){let d=5;for(let j=0;j<30;j++){d+=rnd()<.4?1.5:-1;if(d<=0){hits++;break}}}
  assert.ok(Math.abs(n(run('quit',{q:950000,m:'1,5',n:30})['Chance you hit it'])-hits/N*100)<.6)});
test('trading',()=>{
  assert.equal(run('heat')['Loss if all stops hit'],'Rp16.900');
  assert.equal(run('gap',{g:0})['Bigger than planned'],'1x');
  assert.equal(run('gap',{m:1500000,e:1000,s:900,g:10,fee:0,tax:0})['Real loss'],'Rp285.000');
  assert.equal(run('luck',{k:50,n:100})['The true rate is likely'],'40,4% to 59,6%'); // known Wilson interval
  assert.equal(run('luck')['Compared with what you need'],'Too early to tell')});
test('crypto',()=>{
  assert.equal(run('crash')['You lose'],'Rp700.000');assert.equal(run('crash')['Fall of all your savings'],'14%');
  assert.equal(run('cap')['Total value now'],'Rp50 triliun');assert.equal(run('cap')['It must grow'],'100x');
  assert.equal(run('dil')['Price if value stays the same'],'Rp1.000');
  assert.equal(run('stake')['Result'],'−Rp136.000');
  assert.equal(run('move')['Fee share'],'12,5%');
  assert.equal(run('instant',{a:2000,k:1000})['Hidden cost'],'Rp100.000')});
test('personal money',()=>{
  assert.equal(run('lose')['The most to put at risk'],'Rp150.000');assert.match(run('lose',{h:3000000}),/Nothing to spare/);
  assert.equal(run('budget')['Save'],'Rp300.000');
  assert.equal(run('fund')['Time to get there'],'10 months');
  assert.equal(run('save',{h:0,g:900000,r:0})['Time needed'],'3 months');
  assert.equal(run('grow',{s:0,r:10,y:2})['You end with'],'Rp1.210.000');
  assert.equal(run('infl')['It buys as much as'],'Rp744.094');
  assert.equal(run('loan',{i:0,a:0})['True interest per year'],'0%');
  assert.equal(run('loan',{n:1,i:3,a:0})['True interest per year'],'36%');
  assert.equal(run('loan')['Extra you pay'],'Rp190.000');
  assert.ok(n(run('loan',{a:0})['True interest per year'])>36);
  assert.equal(run('debt',{i:0})['Time to pay it off'],'10 months');
  assert.equal(run('debt',{d:100000,i:10,p:110000})['Interest'],'Rp10.000');
  assert.match(run('debt',{p:40000}),/never ends/)});
test('decisions',()=>{
  assert.equal(run('bet')['Average of the gamble'],'+Rp20.000');assert.equal(run('bet')['Better on average'],'The sure amount');assert.equal(run('bet')['Chance the gamble needs'],'50%');
  assert.equal(run('score')['Choice A'],'6,9 of 10');assert.equal(run('score')['Choice B'],'6,2 of 10');
  assert.equal(run('signal')['Chance an alert is right'],'36,8%');
  assert.equal(run('buy')['Weeks of spare money'],'8');
  assert.equal(run('hour')['Difference'],'−Rp350.000')});
