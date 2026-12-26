// More calculators, sums only. These are new. The 16 original ones stay in calc.js.
// Same shape as CALC: [id,name,what it does,[[key,label,example,'p' for percent,'0' if zero is allowed]],sum]
import {nf,pc,rp,sg} from './calc.js';

const big=n=>n>=1e12?`Rp${nf(n/1e12,1)} triliun`:n>=1e9?`Rp${nf(n/1e9,1)} miliar`:rp(n);
const months=n=>`${nf(n)} ${n===1?'month':'months'}`;
const perMonth=yearly=>(1+yearly/100)**(1/12)-1;
const over100=(v,...k)=>k.some(x=>v[x]>100)&&'A percentage here cannot be above 100.';
const FEE=['fee','Fee per buy or sell %','0,3','p'],TAX=['tax','Tax on each sale %','0,21','p'];

export const TRADING=[
['quit','Chance of hitting your quit line','How likely a normal run of luck takes you to the balance where you stop. Assumes the same rupiah risk every time and independent trades.',
  [['b','Balance (Rp)','1.000.000'],['q','Quit line (Rp)','800.000'],['r','Risk per trade %','1','p'],['w','Win rate %','40','p'],['m','Average win, times the loss','2'],['n','Number of trades','50']],v=>{
  if(v.q>=v.b)return'The quit line must be below the balance.';const n=Math.round(v.n),win=Math.round(v.m*10);
  if(over100(v,'r','w'))return over100(v,'r','w');if(n<1||n>300||win<1||v.m>50)return'Use 1 to 300 trades and a win of 0,1 to 50 times the loss.';
  // Distance to the line in tenths of one loss. Beyond top, n losses cannot reach it.
  const top=n*10+10,at=Math.min(top,Math.ceil((v.b-v.q)/(v.b*v.r/100)*10-1e-9)),p=v.w/100;let s=new Float64Array(top+1),hit=0;s[at]=1;
  for(let i=0;i<n;i++){const z=new Float64Array(top+1);for(let j=1;j<=top;j++)if(s[j]){z[Math.min(top,j+win)]+=s[j]*p;if(j<=10)hit+=s[j]*(1-p);else z[j-10]+=s[j]*(1-p)}s=z}
  return[['Chance you hit it',pc(hit*100)],['Losses in a row to get there',nf(Math.ceil((v.b-v.q)/(v.b*v.r/100)-1e-9))],['Average per trade',sg(v.b*v.r/100*(p*v.m-(1-p)))]]}],
['heat','Risk of all open trades','What you lose if every stop hits on the same day. BTC and ETH often fall together. Before fees. Use 0 for a trade you do not have.',
  [['b','Balance (Rp)','1.000.000'],['m1','Trade 1 money','170.000'],['s1','Trade 1 stop distance %','5','p'],['m2','Trade 2 money','140.000','','0'],['s2','Trade 2 stop distance %','6','p','0'],['m3','Trade 3 money','0','','0'],['s3','Trade 3 stop distance %','0','p','0']],v=>{
  if(over100(v,'s1','s2','s3'))return over100(v,'s1','s2','s3');const l=[1,2,3].reduce((a,i)=>a+v['m'+i]*v['s'+i]/100,0);return[['Loss if all stops hit',rp(l)],['Share of your balance',pc(l/v.b*100)],['Money in trades',pc((v.m1+v.m2+v.m3)/v.b*100)]]}],
['gap','When price jumps past your stop','In a fast fall you sell lower than planned. This shows the real loss.',
  [['m','Money in the trade (Rp)','170.000'],['e','Entry price','1.500.000.000'],['s','Stop loss price','1.425.000.000'],['g','Sold below the stop by %','4','p','0'],FEE,TAX],v=>{
  if(v.s>=v.e)return'The stop loss must be below the entry.';if(over100(v,'g'))return over100(v,'g');
  const q=v.m/v.e,loss=x=>q*(v.e-x)+v.m*v.fee/100+q*x*(v.fee+v.tax)/100,a=loss(v.s),b=loss(v.s*(1-v.g/100));return[['Planned loss',rp(a)],['Real loss',rp(b)],['Bigger than planned',nf(b/a,1)+'x']]}],
['luck','Luck or skill','A win rate from a few trades can be far from the truth. This gives the likely range, right about 95 times in 100.',
  [['k','Trades won','12','','0'],['n','Trades closed','25'],['d','Win rate you need %','35','p']],v=>{
  if(v.k>v.n)return'You cannot win more trades than you closed.';if(over100(v,'d'))return over100(v,'d');
  const p=v.k/v.n,z=1.96,c=1+z*z/v.n,mid=(p+z*z/2/v.n)/c,half=z*Math.sqrt(p*(1-p)/v.n+z*z/4/v.n/v.n)/c,lo=Math.max(0,mid-half)*100,hi=Math.min(1,mid+half)*100;
  return[['Your win rate',pc(p*100)],['The true rate is likely',`${pc(lo)} to ${pc(hi)}`],['Compared with what you need',lo>v.d?'Looks higher':hi<v.d?'Looks lower':'Too early to tell']]}],
];

export const CRYPTO=[
['crash','Crash test','What a big fall does to everything you own. BTC has fallen more than 70% before.',
  [['a','All your savings (Rp)','5.000.000'],['c','Part in crypto (Rp)','1.000.000'],['d','Crypto falls by %','70','p']],v=>{
  if(v.c>v.a)return'The crypto part cannot be more than all your savings.';if(over100(v,'d'))return over100(v,'d');const l=v.c*v.d/100;return[['You lose',rp(l)],['Savings left',rp(v.a-l)],['Fall of all your savings',pc(l/v.a*100)],['Crypto share now',pc(v.c/v.a*100)]]}],
['cap','Price target check','A cheap coin is not small if there are billions of them. See how big it must become.',
  [['p','Price now (Rp)','5.000'],['s','Coins in circulation','10.000.000.000'],['t','Target price (Rp)','500.000']],v=>[['Total value now',big(v.p*v.s)],['Total value at the target',big(v.t*v.s)],['It must grow',nf(v.t/v.p,1)+'x']]],
['dil','New coins coming','Many coins are not released yet. If the total value stays the same, new coins lower the price.',
  [['p','Price now (Rp)','5.000'],['c','Coins in circulation','2.000.000.000'],['t','Coins in the end','10.000.000.000']],v=>v.t<v.c?'The final number cannot be below the coins in circulation.':[['Already released',pc(v.c/v.t*100)],['Price if value stays the same',rp(v.p*v.c/v.t)],['Fall from new coins alone',pc((1-v.c/v.t)*100)]]],
['stake','Staking reward check','A reward paid in coins does not protect you when the coin falls.',
  [['m','Money staked (Rp)','1.000.000'],['y','Reward per year %','8','p'],['k','Months','12'],['d','Coin falls by %','20','p','0']],v=>{
  if(over100(v,'d'))return over100(v,'d');const r=v.m*v.y/100*v.k/12,end=(v.m+r)*(1-v.d/100);return[['Result',sg(end-v.m)],['Reward at today’s price',rp(r)],['Fall that eats the reward',pc(r/(v.m+r)*100)]]}],
['move','Cost of moving coins','Withdrawal and network fees are fixed, so they hurt small amounts most.',
  [['m','Amount you move (Rp)','200.000'],['f','Total fee (Rp)','25.000']],v=>v.f>=v.m?'The fee eats the whole amount.':[['Fee share',pc(v.f/v.m*100)],['You keep',rp(v.m-v.f)],['Rise needed to get it back',pc(v.f/(v.m-v.f)*100)]]],
['instant','Hidden cost of instant buy','Some apps say no fee but sell at a worse price. Compare it with the market price.',
  [['m','Money you spend (Rp)','200.000'],['a','Price the app gives you','1.530.000.000'],['k','Market price','1.500.000.000']],v=>v.a<=v.k?'No hidden cost. You pay the market price or less.':[['Hidden cost',rp(v.m*(1-v.k/v.a))],['Price above the market',nf((v.a/v.k-1)*100,2)+'%']]],
];

export const MONEY=[
['lose','Money you can afford to lose','Safety money and bills come first. Only a part of what is left can take risk.',
  [['h','Your savings (Rp)','5.000.000','','0'],['e','Safety money you want (Rp)','3.000.000','','0'],['b','Bills coming soon (Rp)','500.000','','0'],['x','Part you would risk %','10','p']],v=>{
  if(over100(v,'x'))return over100(v,'x');const f=v.h-v.e-v.b;return f<=0?'Nothing to spare. Build your safety money first.':[['The most to put at risk',rp(f*v.x/100)],['Really spare',rp(f)],['Savings if you lose it all',rp(v.h-f*v.x/100)]]}],
['budget','Monthly budget','Splits your money into needs, wants and savings. 50, 30 and 20 is a common start, not a law.',
  [['i','Money per month (Rp)','1.500.000'],['n','Needs %','50','p','0'],['w','Wants %','30','p','0']],v=>{const s=100-v.n-v.w;return s<0?'Needs and wants are more than 100% together.':[['Needs',rp(v.i*v.n/100)],['Wants',rp(v.i*v.w/100)],['Save',rp(v.i*s/100)],['Saved in a year',rp(v.i*s/100*12)]]}],
['fund','Safety money','Money for bad months, so you never have to sell at a bad time.',
  [['c','Costs per month (Rp)','1.000.000'],['k','Months to cover','3'],['h','Already saved (Rp)','500.000','','0'],['s','You add per month (Rp)','250.000']],v=>{const t=v.c*v.k,left=Math.max(0,t-v.h);return[['You need',rp(t)],['Still missing',rp(left)],['Time to get there',left?months(Math.ceil(left/v.s-1e-9)):'Done']]}],
['save','Savings goal','How long until you can pay for it without borrowing.',
  [['g','Goal (Rp)','5.000.000'],['h','Already saved (Rp)','500.000','','0'],['s','You add per month (Rp)','300.000','','0'],['r','Interest per year %','3','p','0']],v=>{
  if(v.h>=v.g)return'You already have enough.';const i=perMonth(v.r);let b=v.h,n=0;while(b<v.g-1e-6&&n<1200){b=b*(1+i)+v.s;n++}
  return b<v.g-1e-6?'This takes more than 100 years. Add more per month.':[['Time needed',months(n)],['You put in',rp(v.h+v.s*n)],['Interest earned',rp(b-v.h-v.s*n)]]}],
['grow','Growth over years','What steady saving can become. Real returns move up and down and can be negative.',
  [['b','Start with (Rp)','1.000.000','','0'],['s','You add per month (Rp)','300.000','','0'],['r','Growth per year %','5','p','0'],['y','Years','10']],v=>{
  if(v.y>60)return'Use up to 60 years.';const n=Math.round(v.y*12),i=perMonth(v.r);let b=v.b;for(let k=0;k<n;k++)b=b*(1+i)+v.s;const put=v.b+v.s*n;return[['You end with',rp(b)],['You put in',rp(put)],['Growth',rp(b-put)]]}],
['infl','What inflation does','Money that does nothing buys less every year.',
  [['m','Money (Rp)','1.000.000'],['i','Inflation per year %','3','p','0'],['y','Years','10']],v=>{if(v.y>100||v.i>1000)return'Use up to 100 years and 1.000%.';const k=(1+v.i/100)**v.y;return[['It buys as much as',rp(v.m/k)],['Buying power lost',pc((1-1/k)*100)],['Needed to buy the same',rp(v.m*k)]]}],
['loan','Real cost of paylater','Flat interest looks small, but you pay it on money you already paid back.',
  [['p','Amount borrowed (Rp)','1.000.000'],['i','Flat interest per month %','3','p','0'],['n','Months','6'],['a','Admin fee (Rp)','10.000','','0']],v=>{
  const n=Math.round(v.n);if(n<1||n>360)return'Use 1 to 360 months.';if(v.a>=v.p)return'The admin fee is as big as the loan.';if(over100(v,'i'))return over100(v,'i');
  // True monthly rate: the one that makes all payments worth what you really received
  const pay=v.p/n+v.p*v.i/100,got=v.p-v.a,worth=r=>{let s=0;for(let k=1;k<=n;k++)s+=pay/(1+r)**k;return s};let lo=0,hi=1e4;for(let k=0;k<200;k++){const r=(lo+hi)/2;worth(r)>got?lo=r:hi=r}
  return[['Pay per month',rp(pay)],['Extra you pay',rp(pay*n+v.a-v.p)],['Extra compared with the loan',pc((pay*n+v.a-v.p)/v.p*100)],['True interest per year',pc(hi*1200)]]}],
['debt','Paying off a debt','How long it takes, and what the interest adds.',
  [['d','Debt (Rp)','2.000.000'],['i','Interest per month %','2','p','0'],['p','You pay per month (Rp)','200.000']],v=>{
  if(v.p<=v.d*v.i/100)return'This payment only covers the interest. The debt never ends.';let b=v.d,n=0,paid=0;while(b>1e-6&&n<1200){b*=1+v.i/100;const x=Math.min(b,v.p);b-=x;paid+=x;n++}
  return b>1e-6?'This takes more than 100 years.':[['Time to pay it off',months(n)],['Total paid',rp(paid)],['Interest',rp(paid-v.d)]]}],
];

export const DECIDE=[
['bet','Sure thing or gamble','Compares a safe amount with a risky one. A higher average does not help if you cannot take the worst case.',
  [['s','Sure amount (Rp)','50.000','','0'],['c','Chance the gamble works %','40','p','0'],['g','You win (Rp)','200.000'],['l','You lose (Rp)','100.000','','0']],v=>{
  if(over100(v,'c'))return over100(v,'c');const e=v.c/100*v.g-(1-v.c/100)*v.l,need=(v.s+v.l)/(v.g+v.l)*100;return[['Average of the gamble',sg(e)],['Better on average',Math.abs(e-v.s)<1e-6?'The same':e>v.s?'The gamble':'The sure amount'],['Worst case',sg(-v.l)],['Chance the gamble needs',need>100?'It can never match':pc(need)]]}],
['score','Compare two choices','Pick three things that matter. Give each an importance from 1 to 10, then score both choices from 1 to 10.',
  [1,2,3].flatMap(i=>[['w'+i,'Importance '+i,['8','5','3'][i-1]],['a'+i,'A on '+i,['6','7','9'][i-1]],['b'+i,'B on '+i,['8','4','5'][i-1]]]),v=>{
  if(Object.values(v).some(x=>x>10))return'Use numbers from 1 to 10.';const w=v.w1+v.w2+v.w3,t=k=>[1,2,3].reduce((s,i)=>s+v['w'+i]*v[k+i],0)/w,a=t('a'),b=t('b');
  return[['Choice A',nf(a,1)+' of 10'],['Choice B',nf(b,1)+' of 10'],['Result',Math.abs(a-b)<.5?'Too close to call':a>b?'A is ahead':'B is ahead']]}],
['signal','Can you trust that alert','An alert that catches most rises can still be wrong most of the time, because real rises are rare.',
  [['b','Days with a real rise %','20','p'],['t','Rises it catches %','70','p'],['f','False alarms on other days %','30','p','0']],v=>{
  if(over100(v,'b','t','f'))return over100(v,'b','t','f');const good=v.b*v.t/100,bad=(100-v.b)*v.f/100;return[['Chance an alert is right',pc(good/(good+bad)*100)],['Alerts in 100 days',nf(good+bad,1)],['Of those, wrong',nf(bad,1)]]}],
['buy','Is it worth buying','Turns a price into weeks of your own spare money, and into a cost each time you use it.',
  [['p','Price (Rp)','600.000'],['s','Spare money per week (Rp)','75.000'],['u','Times you will use it','40']],v=>[['Weeks of spare money',nf(v.p/v.s,1)],['Cost per use',rp(v.p/v.u)]]],
['hour','What trading pays per hour','Counts your chart time as work. Use 0 if you made nothing.',
  [['p','Profit after costs (Rp)','50.000','','0'],['h','Hours spent','20'],['k','Pay per hour elsewhere (Rp)','20.000','','0']],v=>[['Trading pays per hour',rp(v.p/v.h)],['Same hours elsewhere',rp(v.k*v.h)],['Difference',sg(v.p-v.k*v.h)]]],
];
