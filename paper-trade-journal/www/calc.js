// Sums and stop rules only. No drawing, no storage.
// Copied from reference/paper-trade-journal.html. tests/calc.test.js checks that both give the same answers.

/* numbers, Indonesian format */
export const nf=(n,d=0)=>Number(n).toLocaleString('id-ID',{maximumFractionDigits:d});
export const rp=n=>(n<0?'−':'')+'Rp'+nf(Math.abs(n),Math.abs(n)<100?4:0),sg=n=>(n>0?'+':'')+rp(n),pc=n=>(n<0?'−':'')+nf(Math.abs(n),1)+'%';
export const num=s=>{s=String(s).replace(/[Rp\s]/gi,'');if(!s)return NaN;if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))s=s.replace(/,/g,'');else s=s.replace(',','.');return /^\d*\.?\d+$|^\d+\.$/.test(s)?+s:NaN};
export const pct=s=>{s=String(s).trim().replace(',','.');return /^\d+(\.\d+)?$/.test(s)?+s:NaN};
export const DEF={start:1e6,quit:8e5,risk:1,day:2,week:3,month:6,fee:.3,tax:.21,ha:0,hb:0};
export const KEY='paper-journal-v1';

/* journal sums. S = limits and settings, T = trades, now = time in ms */
export const closed=T=>T.filter(t=>t.closed).sort((a,b)=>a.closed-b.closed);
export const opens=T=>T.filter(t=>!t.closed).sort((a,b)=>b.opened-a.opened);
export const bal=(S,T)=>S.start+closed(T).reduce((s,t)=>s+t.pnl,0);
export const result=(S,t,x)=>t.qty*(x-t.entry)-t.qty*((x+t.entry)*S.fee+x*S.tax)/100;
export function since(k,now=Date.now()){const d=new Date(now);d.setHours(0,0,0,0);if(k==='week')d.setDate(d.getDate()-(d.getDay()+6)%7);if(k==='month')d.setDate(1);return +d}
// base = balance when the period began, low = deepest loss inside it
export function period(S,T,k,now){const from=since(k,now);let b=S.start,c=0,low=0;for(const t of closed(T)){if(t.closed<from)b+=t.pnl;else{c+=t.pnl;low=Math.min(low,c)}}return{base:b,lost:0-low}}
export function used(S,T,k,now){const{base:b,lost}=period(S,T,k,now);return b>0?lost/b*100:100}
// Same rule as used(), as if every open trade closed at its stop right now
export function usedIfStopped(S,T,k,now=Date.now()){return used(S,T.map(t=>t.closed?t:{...t,closed:now,pnl:result(S,t,t.stop)}),k,now)}
export function status(S,T,now){
  if(bal(S,T)<=S.quit)return['Quit line reached',`Your balance is at or below ${rp(S.quit)}. This is the point where you said you would stop.`];
  if(used(S,T,'month',now)>=S.month-1e-6)return['Stop until next month','You hit your monthly loss limit. Review your journal before trading again.'];
  if(used(S,T,'week',now)>=S.week-1e-6)return['Stop until Monday','You hit your weekly loss limit. No more trades this week.'];
  const d=closed(T).filter(t=>t.closed>=since('day',now));
  if(used(S,T,'day',now)>=S.day-1e-6)return['Stop for today','You hit your daily loss limit. Come back tomorrow.'];
  if(d.some((t,i)=>i&&t.pnl<0&&d[i-1].pnl<0))return['Stop for today','You lost two trades in a row. Do not try to win it back.'];
  if(d.some(t=>t.ok===false))return['Stop for today','You broke one of your rules. That counts even if the trade won.'];
  return null}
// e, s, g = entry, stop and target as numbers
export function plan(S,T,e,s,g){
  if(!(e>0&&s>0&&g>0))return{m:'Fill in entry, stop and target to see your position size.'};
  if(s>=e)return{m:'The stop loss must be below the entry price.'};if(g<=e)return{m:'The target must be above the entry price.'};
  const b=bal(S,T),f=S.fee/100,z=f+S.tax/100,cash=b-opens(T).reduce((a,t)=>a+t.qty*t.entry*(1+f),0),unit=(e-s)+f*e+z*s;
  const qty=Math.min(b*S.risk/100/unit,Math.max(0,cash)/(e*(1+f)));
  if(qty*e<1)return{m:'No paper cash left. Close an open trade first.'};
  const loss=qty*unit,win=qty*((g-e)-f*e-z*g);return{e,s,g,qty,loss,win,r:win/loss}}

/* results after costs, and what they mean */
export function summary(S,T){const c=closed(T),n=c.length,W=c.filter(t=>t.pnl>0),L=c.filter(t=>t.pnl<0),av=a=>a.length?a.reduce((s,t)=>s+t.pnl,0)/a.length:0,ret=(bal(S,T)/S.start-1)*100;
  let b=S.start,pk=b,dd=0;for(const t of c){b+=t.pnl;pk=Math.max(pk,b);dd=Math.max(dd,(pk-b)/pk*100)}
  const hold=S.ha>0&&S.hb>0?(S.hb/S.ha-1)*100:null;
  const verdict=n<50?['Not enough data yet',`${n} of 50 paper trades closed. Any result before 50 can easily be luck.`]:ret<=0?['This strategy is losing','After 50 or more trades it has not made money after costs.']:hold===null?['Profitable on paper so far','Compare it with holding Bitcoin below before you trust it.']:ret>hold?['Beating Bitcoin on paper so far','That is a good sign, not a guarantee. Real trades add slippage and pressure.']:['Holding Bitcoin did better','The strategy made money, but doing nothing made more.'];
  return{n,ret,dd,hold,verdict,winRate:n?W.length/n*100:null,followed:n?c.filter(t=>t.ok).length/n*100:null,avgWin:av(W),avgLoss:av(L)}}

/* where the result comes from: count and total for closed trades in each group */
export function groups(T){const c=closed(T),g=f=>{const l=c.filter(f);return{n:l.length,sum:l.reduce((s,t)=>s+t.pnl,0)}};
  return{kept:g(t=>t.ok),broken:g(t=>!t.ok),coins:[...new Set(c.map(t=>t.coin))].sort().map(k=>[k,g(t=>t.coin===k)])}}

/* calculators: [id,name,what it does,[[key,label,example,'p' for percent]],sum] */
const F=['fee','Fee per buy or sell %','0,3','p'],X=['tax','Tax on each sale %','0,21','p'];
export const CALC=[
['size','Position size','How much to buy so a stop loss costs only what you planned.',[['b','Balance (Rp)','1.000.000'],['r','Risk per trade %','1','p'],['e','Entry price','1.500.000.000'],['s','Stop loss price','1.425.000.000'],F,X],v=>{if(v.s>=v.e)return'The stop loss must be below the entry.';const u=v.e-v.s+v.e*v.fee/100+v.s*(v.fee+v.tax)/100,q=Math.min(v.b*v.r/100/u,v.b/(v.e*(1+v.fee/100)));return[['Buy for',rp(q*v.e)],['Coin amount',nf(q,8)],['Loss if the stop hits',rp(q*u)],['Stop distance',pc((v.e-v.s)/v.e*100)]]}],
['pl','Profit or loss','What you really keep after costs and tax.',[['m','Money used to buy (Rp)','200.000'],['e','Buy price','1.500.000.000'],['x','Sell price','1.600.000.000'],F,X],v=>{const q=v.m/v.e,o=q*v.x,c=v.m*v.fee/100+o*(v.fee+v.tax)/100,n=o-v.m-c;return[['Before costs',sg(o-v.m)],['Fees and tax',rp(c)],['You keep',sg(n)],['Return',pc(n/v.m*100)]]}],
['be','Break-even price','The price where you neither win nor lose after costs.',[['e','Buy price','1.500.000.000'],F,X],v=>{const p=v.e*(1+v.fee/100)/(1-(v.fee+v.tax)/100);return[['Break-even',rp(p)],['Price must rise',nf((p/v.e-1)*100,2)+'%']]}],
['rr','Risk to reward','Compares the possible gain with the possible loss.',[['e','Entry price','1.500.000.000'],['s','Stop loss price','1.425.000.000'],['t','Target price','1.700.000.000'],F,X],v=>{if(!(v.s<v.e&&v.t>v.e))return'The stop must be below entry and the target above it.';const c=x=>v.e*v.fee/100+x*(v.fee+v.tax)/100,l=v.e-v.s+c(v.s),g=v.t-v.e-c(v.t);if(g<=0)return'Fees and tax eat the whole gain. Skip it.';return[['Gain compared with loss',nf(g/l,2)+'x'],['Win rate needed to break even',pc(l/(l+g)*100)],['Meets your 2x rule',g/l>=2?'Yes':'No']]}],
['tar','Target from 2x or 3x','Finds the sell price that gives the reward you want, before costs.',[['e','Entry price','1.500.000.000'],['s','Stop loss price','1.425.000.000'],['k','Reward multiple','2']],v=>v.s>=v.e?'The stop loss must be below the entry.':[['Target price',rp(v.e+(v.e-v.s)*v.k)],['Price must rise',pc((v.e-v.s)*v.k/v.e*100)]]],
['atr','Stop loss from ATR','ATR is the average daily price move. A stop closer than that is often hit by normal noise.',[['e','Entry price','1.500.000.000'],['a','ATR from your chart','40.000.000'],['k','ATR multiple','2']],v=>v.a*v.k>=v.e?'The stop would be below zero. Check the ATR.':[['Stop loss price',rp(v.e-v.a*v.k)],['Distance',pc(v.a*v.k/v.e*100)]]],
['avg','Average buy price','Your real average after buying more than once. Use 0 for a buy you did not make.',[['m1','Buy 1 money','200.000'],['p1','Buy 1 price','1.500.000.000'],['m2','Buy 2 money','200.000'],['p2','Buy 2 price','1.400.000.000'],['m3','Buy 3 money','0'],['p3','Buy 3 price','0']],v=>{let m=0,q=0;for(const i of[1,2,3])if(v['m'+i]>0){if(!(v['p'+i]>0))return'Add a price for buy '+i+'.';m+=v['m'+i];q+=v['m'+i]/v['p'+i]}return q?[['Average price',rp(m/q)],['Total money in',rp(m)],['Total coins',nf(q,8)],['Remember','Adding to a loser raises your risk']]:'Enter at least one buy.'}],
['chg','Percent change','How far a price moved.',[['a','Old price','1.500.000.000'],['b','New price','1.425.000.000']],v=>[['Change',nf((v.b/v.a-1)*100,2)+'%'],['Difference',sg(v.b-v.a)]]],
['usd','Dollar to rupiah','Changes a dollar price into rupiah. Check today\'s rate yourself.',[['u','Price in dollars','100'],['k','Rupiah for 1 dollar','16.000']],v=>[['In rupiah',rp(v.u*v.k)]]],
['rec','Recover from a loss','Why big losses are so hard to fix.',[['l','You lost %','20','p']],v=>v.l>=100?'At 100% there is nothing left to recover with.':[['Gain needed to get back',pc(v.l/(100-v.l)*100)]]],
['str','Losing streak','What a bad run does to you, and how likely it is. Assumes each trade is independent.',[['b','Balance (Rp)','1.000.000'],['r','Risk per trade %','1','p'],['k','Losses in a row','6'],['w','Your win rate %','40','p'],['n','Number of trades','50']],v=>{const k=Math.round(v.k),n=Math.round(v.n);if(k<1||n<1||k>500||n>5000||v.w>100||v.r>100)return'Use 1 to 500 losses, up to 5.000 trades and percentages up to 100.';const q=1-v.w/100;let s=Array(k).fill(0),hit=0;s[0]=1;for(let i=0;i<n;i++){const z=Array(k).fill(0);for(let j=0;j<k;j++){z[0]+=s[j]*(1-q);if(j+1===k)hit+=s[j]*q;else z[j+1]+=s[j]*q}s=z}const e=v.b*(1-v.r/100)**k;return[['Balance after the streak',rp(e)],['Total drop',pc((1-e/v.b)*100)],['Chance it happens at least once',pc(hit*100)]]}],
['exp','Expectancy','The average result per trade. If it is below zero, more trades only lose more.',[['w','Win rate %','40','p'],['g','Average win (Rp)','20.000'],['l','Average loss (Rp)','10.000'],['n','Number of trades','50']],v=>{if(v.w>100)return'Win rate cannot be above 100%.';const x=v.w/100*v.g-(1-v.w/100)*v.l;return[['Average per trade',sg(x)],['Over all trades',sg(x*v.n)],['Profit factor',v.w<100&&v.l>0?nf(v.w*v.g/((100-v.w)*v.l),2):'No losses']]}],
['goal','Goal check','The return a money goal really demands.',[['a','Starting money (Rp)','1.000.000'],['b','Goal (Rp)','20.000.000'],['d','Days','150']],v=>{if(v.b<=v.a)return'The goal must be above your starting money.';if(!(v.d>0))return'Enter the number of days.';const g=v.b/v.a;return[['Needed every day',nf((g**(1/v.d)-1)*100,2)+'%'],['Needed every 30 days',nf((g**(30/v.d)-1)*100,1)+'%'],['Total growth',nf(g,1)+'x']]}],
['cost','Cost of trading often','Fees and tax you pay even if the price never moves.',[['m','Money per trade (Rp)','200.000'],['n','Trades per month','30'],F,X],v=>{const c=v.m*(2*v.fee+v.tax)/100;return[['Cost per round trip',rp(c)],['Cost per month',rp(c*v.n)],['Share of one trade\'s money',pc(c*v.n/v.m*100)]]}],
['lev','Leverage danger','Shows how small a move wipes out a futures position. Rough estimate; the exchange closes you earlier.',[['m','Your money (Rp)','200.000'],['x','Leverage','10']],v=>v.x<1?'Leverage starts at 1.':[['Position size',rp(v.m*v.x)],['Move against you that wipes you out','about '+pc(100/v.x)],['Loss from a 1% move',rp(v.m*v.x/100)]]]
];
// Moving average and RSI from pasted text. Returns a message or rows.
export function indicators(text){const raw=text.split(/[\n;\t]+/).map(s=>s.trim()).filter(Boolean),p=raw.map(num),n=p.length;if(!n)return'Paste at least 15 prices for RSI, 20 for SMA 20 and 50 for SMA 50.';const bad=p.findIndex(x=>!(x>0));if(bad>=0)return`Line ${bad+1} is not a price.`;
  const sma=k=>n<k?`Needs ${k} prices`:rp(p.slice(-k).reduce((a,b)=>a+b)/k);let R='Needs 15 prices';if(n>14){let g=0,l=0;for(let i=1;i<n;i++){const d=p[i]-p[i-1],u=Math.max(d,0),w=Math.max(-d,0);if(i<=14){g+=u/14;l+=w/14}else{g=(g*13+u)/14;l=(l*13+w)/14}}R=g+l===0?'50':nf(100*g/(g+l),1)}
  return[['Prices read',nf(n)],['Last price',rp(p[n-1])],['SMA 20',sma(20)],['SMA 50',sma(50)],['RSI 14',R]]}
