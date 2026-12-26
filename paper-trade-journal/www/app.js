import {CALC,bal,closed,groups,indicators,nf,num,opens,pc,pct,period,plan,result,rp,sg,status,summary,used,usedIfStopped} from './calc.js';
import {CRYPTO,DECIDE,MONEY,TRADING} from './money.js';
import {CHECKLIST,GLOSSARY} from './words.js';
import {FEELS,fromBackup,load,loadNotes,loadRemind,loadStopped,loadTheme,loadTools,save,saveNotes,saveRemind,saveStopped,saveTheme,saveTools,toBackup} from './store.js';
import {LENGTH,checkPin,fingerOn,hasPin,removePin,setFinger,setPin,waitLeft} from './pin.js';
import {bars,canFinger,finger,hideApp,native,onBack,onReminder,remind,saveFile} from './device.js';

const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const picked=name=>document.querySelector(`input[name=${name}]:checked`)?.value??'';
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const rows=l=>l.map(([a,b])=>`<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
let{S,T}=load(),N=loadNotes(),closing=null,limitsDirty=false,noteDirty=false,noteDay='',drawnDay='';
const two=n=>String(n).padStart(2,'0'),dayKey=(t=Date.now())=>{const d=new Date(t);return`${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`};
// A stop stays on until midnight, even when the trade behind it is reopened or deleted, or a limit is raised
let stoppedOn=loadStopped();
const stopNow=()=>status(S,T)??(stoppedOn===dayKey()?['Stop for today','A stop began today. Changing trades or limits does not remove it. Come back tomorrow.']:null);
function keepStop(){if(status(S,T)&&stoppedOn!==dayKey()){stoppedOn=dayKey();saveStopped(stoppedOn)}}
// Short when something is saved, longer when a stop begins
const buzz=p=>navigator.vibrate?.(p);

/* The dial: 240 degrees, 0 at lower left, the limit at lower right */
const CX=160,CY=150,R=104,A0=150,SWEEP=240;
const at=(f,r)=>{const a=(A0+SWEEP*f)*Math.PI/180;return[CX+r*Math.cos(a),CY+r*Math.sin(a)]};
const arc=(f,g)=>{if(g-f<.0005)return'';const[x,y]=at(f,R),[u,v]=at(g,R);return`M${x} ${y}A${R} ${R} 0 ${(g-f)*SWEEP>180?1:0} 1 ${u} ${v}`};
const line=(f,a,b)=>{const[x,y]=at(f,a),[u,v]=at(f,b);return[x,y,u,v]};

function drawScale(limit){
  $('d-track').setAttribute('d',arc(0,1));
  let h='';
  for(let i=0;i<=20;i++){const major=i%5===0,[x,y,u,v]=line(i/20,116,major?125:121);
    h+=`<line class="${i===20?'end':major?'major':''}" x1="${x}" y1="${y}" x2="${u}" y2="${v}"/>`;
    if(major){const[p,q]=at(i/20,i===10?139:131),side=i<10?'end':i>10?'start':'middle';h+=`<text text-anchor="${side}" x="${p}" y="${q}">${nf(limit*i/20,2)}%</text>`}}
  $('d-ticks').innerHTML=h}

let shown=0,frame=0;
function setDial(f){shown=f;$('d-fill').setAttribute('d',arc(0,f));const[x,y,u,v]=line(f,R-12,R+12);$('d-mark').setAttribute('d',`M${x} ${y}L${u} ${v}`);$('d-num').textContent=nf(f*100)}
function moveDial(to){
  cancelAnimationFrame(frame);
  if(calm.matches||to===shown)return setDial(to);
  const from=shown,t0=performance.now();
  const step=t=>{const k=Math.min(1,Math.max(0,(t-t0)/800));setDial(from+(to-from)*(1-(1-k)**3));if(k<1)frame=requestAnimationFrame(step)};
  frame=requestAnimationFrame(step)}

/* Trades */
const day=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const prices=(t,done)=>`<dl class="prices">${rows([['Stop price',nf(t.stop)],['Entry price',nf(t.entry)],done?['Exit price',nf(t.exit)]:['Target price',nf(t.target)]])}</dl>`;
const button=(a,t,label,go)=>`<button ${go?'class="go" ':''}data-a="${a}" data-id="${esc(t.id)}">${label}</button>`;
const trade=t=>`<article class="trade"><header class="line"><b>${esc(t.coin)}</b><time>${day(t.opened)}</time><strong>${rp(t.qty*t.entry)}</strong></header>
<p class="why">${esc(t.why)}</p>${prices(t)}<div class="act">${button('close',t,'Close trade',true)}${button('del',t,'Delete')}</div></article>`;
const entry=t=>`<details class="trade"><summary><span class="line"><b>${esc(t.coin)}</b><time>${day(t.closed)}</time><strong>${sg(t.pnl)}</strong></span><span class="why">${esc(t.why)}</span>${t.ok?'':'<span class="broke">Rule broken</span>'}</summary>
${prices(t,true)}<p class="note">Target was ${rp(t.target)}. ${t.ok?'Plan followed.':'Rule broken.'}</p>${t.lesson?`<p class="lesson"><b>Lesson</b> ${esc(t.lesson)}</p>`:''}<div class="act">${button('reopen',t,'Reopen to fix')}${button('del',t,'Delete')}</div></details>`;

function drawToday(){
  const stop=stopNow(),part=k=>Math.min(1,used(S,T,k)/S[k]),f=part('day'),open=opens(T),b=bal(S,T);
  const{base,lost}=period(S,T,'day'),limit=Math.max(0,base*S.day/100);
  $('cluster').className=stop?'stop':'';
  $('st').textContent=stop?stop[0]:'Inside your limits';
  $('why').textContent=stop?stop[1]:'No good setup? Skipping is a valid choice.';
  drawScale(S.day);moveDial(f);
  $('d-rp').textContent=`${rp(lost)} of ${rp(limit)}`;
  $('dial').setAttribute('aria-label',`${nf(f*100)}% of today’s loss limit used, ${rp(lost)} of ${rp(limit)}`);
  const next=Math.min(1,usedIfStopped(S,T,'day')/S.day),show=!stop&&open.length&&next>f;
  $('d-next').setAttribute('d',show?arc(f,next):'');
  $('d-if').innerHTML=show?`<span>${open.length>1?`If all ${open.length} open trades hit their stops:`:'If your open trade hits its stop:'} <b>${nf(next*100)}%</b></span>`:'';
  $('longer').innerHTML=[['Week','week'],['Month','month']].map(([l,k])=>`<div><p><span>${l}</span><b>${pc(used(S,T,k))} of ${pc(S[k])}</b></p><div class="bar"><i style="transform:scaleX(${part(k)})"></i></div></div>`).join('');
  $('bal').innerHTML=[['Paper balance',rp(b)],['Profit or loss',sg(b-S.start)],['Trades closed',`${closed(T).length} of 50`]].map(([l,v])=>`<div><dt>${l}</dt><dd>${v}</dd></div>`).join('');
  $('open').innerHTML=open.map(trade).join('')||`<p class="empty">No open trades.${stop?'':' Tap New when you have a setup you can explain in one sentence.'}</p>`}


const readPlan=()=>plan(S,T,num($('t-in').value),num($('t-stop').value),num($('t-tar').value));
function drawPlan(){
  const s=stopNow(),p=readPlan();
  $('blocked').hidden=!s;if(s){$('blocked').querySelector('b').textContent=s[0];$('blocked').querySelector('p').textContent=s[1]+' You can still use the calculator, but saving is off.'}
  $('t-save').disabled=!!s;
  if(p.m)return $('calc').innerHTML=`<p>${esc(p.m)}</p>`;
  // One loss wide on the left, the gain to the same scale on the right, and a mark where 2x begins
  const r=Math.max(0,p.r),wide=1+Math.max(2.5,r);
  $('calc').innerHTML=`<p class="size"><span>Paper size</span><b>${rp(p.qty*p.e)}</b><span>${nf(p.qty,8)} ${picked('coin')}</span></p>
<div class="rail" aria-hidden="true"><i class="risk" style="width:${100/wide}%"></i><i class="gain" style="width:${100*r/wide}%"></i><i class="need" style="left:${300/wide}%"><span>2x</span></i></div>
<dl>${rows([['If the stop hits',rp(-p.loss)],['If the target hits',sg(p.win)]])}</dl>
<p>${p.r>=2?`Possible gain is ${nf(p.r,1)}x the loss, after costs.`:`Possible gain is only ${nf(r,1)}x the loss after costs. You need at least 2x.`}</p>`}

function drawLog(){
  const f=picked('jf'),q=$('j-q').value.trim().toLowerCase(),c=closed(T);
  const l=c.slice().reverse().filter(t=>(f==='all'||f==='win'&&t.pnl>0||f==='loss'&&t.pnl<0||f==='broke'&&!t.ok)&&`${t.why} ${t.lesson??''}`.toLowerCase().includes(q));
  $('log').innerHTML=l.map(entry).join('')||`<p class="empty">${c.length?'No trades match.':'Closed trades appear here with your reason and the result after costs.'}</p>`}

function drawChart(){
  const s=$('chart'),w=s.clientWidth;if(!w)return;
  let b=S.start;const p=[b,...closed(T).map(t=>b+=t.pnl)];
  s.classList.toggle('none',p.length<2);
  if(p.length<2)return s.innerHTML='<text x="0" y="20">Your balance line starts after the first closed trade.</text>';
  const lo=Math.min(...p),hi=Math.max(...p),r=hi-lo||1,X=i=>i*(w-8)/(p.length-1),Y=v=>168-(v-lo)/r*136;
  const rule=(v,label,dy)=>`<line class="grid" x1="0" x2="${w}" y1="${Y(v)}" y2="${Y(v)}"/><text x="0" y="${Y(v)+dy}">${label} ${rp(v)}</text>`;
  s.innerHTML=rule(hi,'High',-8)+rule(lo,'Low',20)+`<line class="start" x1="0" x2="${w}" y1="${Y(S.start)}" y2="${Y(S.start)}"/><polyline points="${p.map((v,i)=>X(i)+','+Y(v)).join(' ')}"/><circle cx="${X(p.length-1)}" cy="${Y(p.at(-1))}" r="6"/>`}

function drawResults(){
  const r=summary(S,T),orNone=x=>x===null?'No trades':pc(x);
  $('verdict').textContent=r.verdict[0];$('vwhy').textContent=r.verdict[1];
  $('nums').innerHTML=rows([['Return after costs',pc(r.ret)],['Biggest drop',pc(r.dd)],['Win rate',orNone(r.winRate)],['Rules followed',orNone(r.followed)],['Average win',rp(r.avgWin)],['Average loss',rp(r.avgLoss)]]);
  $('hold').textContent=r.hold===null?'Enter both prices to compare over the same period.':`Holding Bitcoin: ${pc(r.hold)}. Your paper trades: ${pc(r.ret)}.`;
  const g=groups(T),part=(l,x)=>[l,x.n?`${x.n} ${x.n===1?'trade':'trades'}, ${sg(x.sum)}`:'No trades'];
  $('split').innerHTML=r.n?`<h2>Where the result comes from</h2><dl class="rows">${rows([part('Rules followed',g.kept),part('Rules broken',g.broken),...g.coins.map(([k,x])=>part(k,x))])}</dl>`:'';
  drawChart()}

function drawNotes(){
  if(!noteDirty){noteDay=dayKey();const n=N[noteDay];$('n-text').value=n?.text??'';all('[name=feel]').forEach(e=>e.checked=e.value===n?.feel)}
  $('notes').innerHTML=Object.keys(N).sort().reverse().map(k=>{
    const n=N[k],c=closed(T).filter(t=>dayKey(t.closed)===k),[y,m,d]=k.split('-');
    return`<article class="day"><header class="line"><b>${day(new Date(y,m-1,d))}</b><time>${n.feel?FEELS[n.feel]:''}</time>${c.length?`<strong>${sg(c.reduce((s,t)=>s+t.pnl,0))}</strong>`:''}</header><p class="why">${esc(n.text)}</p></article>`}).join('')||'<p class="empty">Your evening notes appear here. A day without a trade is worth a note too.</p>'}

const FIELDS={'s-start':'start','s-quit':'quit','s-risk':'risk','s-day':'day','s-week':'week','s-month':'month','s-fee':'fee','s-tax':'tax'};
function fill(){
  if(!limitsDirty)for(const i in FIELDS)$(i).value=nf(S[FIELDS[i]],3);
  if(document.activeElement?.form!==$('hf')){$('h-a').value=S.ha?nf(S.ha,2):'';$('h-b').value=S.hb?nf(S.hb,2):''}}
function draw(){drawnDay=dayKey();drawToday();drawPlan();drawLog();drawResults();drawNotes();fill()}

/* Saving. If the device refuses, the old state comes back. */
async function commit(s,t){const old=[S,T],was=stopNow();S=s;T=t;draw();try{await save(S,T);keepStop();buzz(!was&&stopNow()?[90,60,90,60,180]:25);return true}catch{[S,T]=old;draw();toast('Not saved. Try again.');return false}}
const saveTrade=t=>commit(S,[...T.filter(x=>x.id!==t.id),t]);
const dropTrade=async t=>{if(await commit(S,T.filter(x=>x.id!==t.id)))toast('Trade deleted',()=>saveTrade(t))};
async function commitNotes(n){const old=N;N=n;drawNotes();try{await saveNotes(N);return true}catch{N=old;drawNotes();toast('Not saved. Try again.');return false}}
function toast(m,undo){const t=$('toast'),b=t.children[1];t.children[0].textContent=m;b.hidden=!undo;b.onclick=()=>{t.hidden=true;undo()};t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,undo?8000:3500)}

/* Screens */
const ORDER=['today','new','tools','journal','results','limits'];let current='';
function go(){
  const h=location.hash.slice(1),v=ORDER.includes(h)?h:'today';if(v===current)return;
  const from=ORDER.indexOf(current),to=ORDER.indexOf(v);current=v;
  for(const k of ORDER)$('v-'+k).hidden=k!==v;
  all('nav a').forEach(a=>a.hash==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  scrollTo(0,0);drawBars();if(v==='results')drawChart();
  if(from>=0&&!calm.matches)$('v-'+v).animate([{opacity:0,transform:`translateX(${to>from?24:-24}px)`},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'})}

/* Tools */
const mem=loadTools(),chevron='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const tool=(id,name,about,fields)=>`<details id="k-${id}"><summary>${name}${chevron}</summary><div class="tool"><p class="note">${about}</p>${fields}<div class="out" aria-live="polite"></div></div></details>`;
// The original calculators come first in their group
const inCrypto=c=>['usd','lev'].includes(c[0]),GROUPS={trading:[...CALC.filter(c=>!inCrypto(c)),...TRADING],crypto:[...CALC.filter(inCrypto),...CRYPTO],money:MONEY,decide:DECIDE},EVERY=Object.values(GROUPS).flat();
const groupOf=Object.fromEntries(Object.entries(GROUPS).flatMap(([g,l])=>l.map(c=>['k-'+c[0],g])));groupOf['k-ind']='trading';
$('calcs').innerHTML=EVERY.map(([id,n,d,f])=>tool(id,n,d,`<div class="two">${f.map(([k,l,x])=>`<label>${l}<input id="k-${id}-${k}" inputmode="decimal" autocomplete="off" value="${esc(mem[id+'-'+k]??x)}"></label>`).join('')}</div>`)).join('')
  +tool('ind','Moving average and RSI','Paste daily closing prices, oldest first, one per line. They describe the past. They do not tell you to buy or sell.','<label>Closing prices<textarea id="k-ind-p" rows="5"></textarea></label>');
const show=(id,r)=>document.querySelector(`#k-${id} .out`).innerHTML=typeof r==='string'?`<p>${esc(r)}</p>`:`<dl class="rows">${rows(r)}</dl>`;
function runCalc(c){const v={};for(const[k,l,,p,zero]of c[3]){v[k]=(p?pct:num)($(`k-${c[0]}-${k}`).value);if(!Number.isFinite(v[k]))return show(c[0],'Check this number: '+l);if(!(v[k]>0)&&!zero&&!['fee','tax','w'].includes(k)&&c[0]!=='avg')return show(c[0],'This must be above zero: '+l)}show(c[0],c[4](v))}
EVERY.forEach(c=>{runCalc(c);$('k-'+c[0]).addEventListener('input',e=>{mem[e.target.id.slice(2)]=e.target.value;saveTools(mem);runCalc(c)})});
const runInd=()=>show('ind',indicators($('k-ind-p').value));runInd();$('k-ind-p').oninput=runInd;
$('p-words').innerHTML=rows(GLOSSARY);
$('pre').innerHTML=CHECKLIST.map((t,i)=>`<label class="check"><input type="checkbox" id="pre-${i}"><span>${t}</span></label>`).join('');
const countChecks=()=>{const n=all('#pre input:checked').length;$('pre-r').innerHTML=n===CHECKLIST.length?'<b>All checked.</b> It can still lose, so keep the planned size.':`<b>${n} of ${CHECKLIST.length} checked.</b> If one is missing, skip the trade.`};
$('pre').onchange=countChecks;$('pre-x').onclick=()=>{all('#pre input').forEach(e=>e.checked=false);countChecks()};countChecks();
// Searching looks through calculators and words together
function drawTools(){
  const q=$('q-tool').value.trim().toLowerCase(),pane=picked('pane');let hits=0;
  all('#calcs>details,#p-words>div').forEach(e=>{const hit=q?(e.id?e.querySelector('summary').textContent+e.querySelector('p').textContent:e.textContent).toLowerCase().includes(q):!e.id||groupOf[e.id]===picked('group');e.hidden=!hit;hits+=hit});
  $('pane').hidden=$('group').hidden=!!q;$('p-calcs').hidden=!q&&pane!=='calcs';$('p-pre').hidden=!!q||pane!=='pre';$('p-words').hidden=!q&&pane!=='words';
  $('p-calcs').querySelector('.note').hidden=!!q;$('q-none').hidden=!q||hits>0}
$('q-tool').oninput=drawTools;$('pane').onchange=$('group').onchange=drawTools;drawTools();

/* Events */
all('.price').forEach(e=>e.addEventListener('change',()=>{const n=num(e.value);if(n>0)e.value=nf(n,8)}));
$('tf').addEventListener('input',drawPlan);$('tf').addEventListener('change',drawPlan);
$('tf').onsubmit=async e=>{
  e.preventDefault();if(stopNow())return;
  const p=readPlan(),why=$('t-why').value.trim();
  if(!why)return toast('Write your reason first.'),$('t-why').focus();if(p.m)return toast(p.m);if(p.r<2)return toast('Possible gain is under 2x the loss. Skip this one.');if(!$('t-ok').checked)return toast('Confirm that it follows your rules.');
  $('t-save').disabled=true;const now=Date.now();
  if(await saveTrade({id:'t'+now.toString(36)+Math.random().toString(36).slice(2,6),coin:picked('coin'),why,entry:p.e,stop:p.s,target:p.g,qty:p.qty,opened:now})){$('tf').reset();location.hash='today';toast('Paper trade saved')}
  drawPlan()};
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-a]'),t=b&&T.find(x=>x.id===b.dataset.id);if(!t)return;
  if(b.dataset.a==='del')dropTrade(t);
  if(b.dataset.a==='reopen'){const{closed:_a,exit:_b,pnl:_c,ok:_d,...o}=t;if(await saveTrade(o)){location.hash='today';toast('Reopened',()=>saveTrade(t))}}
  if(b.dataset.a==='close'){closing=t;$('cf').reset();$('c-learn').value=t.lesson??'';$('c-res').textContent='';$('c-t').textContent=`Close ${t.coin} trade`;$('dlg').showModal()}});
$('c-out').oninput=()=>{const x=num($('c-out').value);$('c-res').textContent=x>0&&closing?'Result after costs: '+sg(result(S,closing,x)):''};
$('c-x').onclick=()=>$('dlg').close();
$('cf').onsubmit=async e=>{
  e.preventDefault();const x=num($('c-out').value),k=picked('cok');
  if(!(x>0))return $('c-res').textContent='Enter the exit price.';if(!k)return $('c-res').textContent='Say if you followed your plan.';
  const t=T.find(a=>a.id===closing?.id);$('dlg').close();
  if(t&&!t.closed&&await saveTrade({...t,exit:x,pnl:result(S,t,x),ok:k==='y',lesson:$('c-learn').value.trim(),closed:Date.now()}))toast('Trade closed')};
$('j-f').onchange=drawLog;$('j-q').oninput=drawLog;
$('sf').addEventListener('input',()=>limitsDirty=true);
$('sf').onsubmit=async e=>{
  e.preventDefault();const n={...S};for(const i in FIELDS)n[FIELDS[i]]=(i==='s-start'||i==='s-quit'?num:pct)($(i).value);
  if(!Object.values(FIELDS).every(k=>Number.isFinite(n[k])))return toast('Check the numbers. One is empty or not valid.');if(!(n.start>0&&n.quit<n.start))return toast('The quit line must be below the starting balance.');
  if(![n.risk,n.day,n.week,n.month].every(v=>v>0&&v<=100)||n.fee>=10||n.tax>=10)return toast('Limits must be above 0 and up to 100%.');
  if(await commit(n,T)){limitsDirty=false;fill();toast('Limits saved')}};
$('hf').onsubmit=async e=>{e.preventDefault();const a=num($('h-a').value),b=num($('h-b').value);if(!(a>0&&b>0))return toast('Enter both prices.');if(await commit({...S,ha:a,hb:b},T))toast('Comparison saved')};
$('b-save').onclick=async()=>{try{if(await saveFile(`paper-journal-${dayKey()}.json`,toBackup(S,T,N)))toast('Backup saved')}catch{toast('Backup not saved. Try another place.')}};
// Files sent through chat apps often lose their type, so the phone may show every file
if(native)$('b-file').removeAttribute('accept');
$('b-load').onclick=()=>$('b-file').click();
$('b-file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;let d;try{d=fromBackup(await f.text())}catch{return toast('That is not a backup from this app.')}finally{e.target.value=''}
  const ids=new Set(d.T.map(t=>t.id));limitsDirty=false;if(await commit(d.S,[...T.filter(t=>!ids.has(t.id)),...d.T])&&await commitNotes({...N,...d.N}))toast(`Restored ${d.T.length} trades`)};
$('j-pane').onchange=()=>{const n=picked('jpane')==='notes';$('j-notes').hidden=!n;$('j-trades').hidden=n};
$('nf').addEventListener('input',()=>noteDirty=true);
$('nf').onsubmit=async e=>{
  e.preventDefault();const text=$('n-text').value.trim(),feel=picked('feel'),had=!!N[noteDay],n={...N};
  if(!text&&!had)return toast('Write one sentence first.'),$('n-text').focus();
  if(text)n[noteDay]={text,feel};else delete n[noteDay];
  noteDirty=false;if(await commitNotes(n)){buzz(25);toast(text?'Note saved':'Note removed')}else noteDirty=true};

/* Light or dark */
const setTheme=t=>{if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t};
all('[name=theme]').forEach(e=>e.checked=e.value===loadTheme());setTheme(loadTheme());
$('theme').onchange=()=>{setTheme(picked('theme'));saveTheme(picked('theme'));drawBars()};
// Icons in the phone's own bars must stand out from what is behind them. Older phones give the bars their own dark strip.
const night=matchMedia('(prefers-color-scheme:dark)');
function drawBars(){const dark=getComputedStyle(document.body,'::before').height==='0px'||!!mode||(picked('theme')==='auto'?night.matches:picked('theme')==='dark');bars(dark||current==='today',dark)}
night.onchange=drawBars;

/* PIN lock. mode: unlock, set, again, off */
let mode='',typed='',first='',busy=false,leftAt=0,ticking=0;
const TITLES={unlock:'Enter your PIN',set:`Choose ${LENGTH} numbers`,again:'Type it once more',off:'Enter your PIN to turn it off'};
$('keys').innerHTML=[1,2,3,4,5,6,7,8,9,'Cancel',0,'Delete'].map(k=>`<button type="button" data-k="${k}">${k}</button>`).join('');
function drawLock(msg){
  if(msg!==undefined)$('l-msg').textContent=msg;
  const asks=mode==='unlock'||mode==='off',wait=asks?waitLeft():0;
  if(wait)$('l-msg').textContent=`Too many wrong tries. Wait ${Math.ceil(wait/1000)} seconds.`;
  clearTimeout(ticking);if(wait)ticking=setTimeout(()=>drawLock(waitLeft()?undefined:''),500);
  $('l-title').textContent=TITLES[mode];
  $('l-dots').setAttribute('aria-label',`${typed.length} of ${LENGTH} numbers typed`);
  $('l-dots').innerHTML=Array.from({length:LENGTH},(_,i)=>`<i class="${i<typed.length?'on':''}"></i>`).join('');
  all('#keys button').forEach(b=>{b.disabled=b.dataset.k!=='Cancel'&&!!wait;if(b.dataset.k==='Cancel'){b.style.visibility=mode==='unlock'&&!fingerOn()?'hidden':'';b.textContent=mode==='unlock'?'Fingerprint':'Cancel'}})}
function openLock(m,msg=''){mode=m;typed='';if($('dlg').open)$('dlg').close();$('toast').hidden=true;document.body.classList.add('locked');$('lock').hidden=false;drawLock(msg);drawBars()}
function closeLock(){mode=typed=first='';clearTimeout(ticking);document.body.classList.remove('locked');$('lock').hidden=true;drawPin();drawChart();drawBars()}
// Shows the phone's own fingerprint screen. Cancel falls back to the PIN.
let asking=false;
async function askFinger(){if(asking||mode!=='unlock'||!fingerOn())return;asking=true;const ok=await finger();asking=false;if(ok&&mode==='unlock')closeLock()}
async function press(k){
  if(!mode||busy)return;
  if(k==='Cancel')return mode==='unlock'?askFinger():closeLock();
  if((mode==='unlock'||mode==='off')&&waitLeft())return;
  if(k==='Delete'){typed=typed.slice(0,-1);return drawLock()}
  typed+=k;drawLock('');if(typed.length<LENGTH)return;
  const pin=typed;busy=true;
  try{
    if(mode==='set'){first=pin;openLock('again')}
    else if(mode==='again'){if(pin===first){await setPin(pin);closeLock();toast('PIN lock is on')}else openLock('set','Those two did not match. Start again.')}
    else if(await checkPin(pin)){const off=mode==='off';if(off)await removePin();closeLock();if(off)toast('PIN lock is off')}
    else{buzz(60);openLock(mode,'Wrong PIN. Try again.')}
  }catch{openLock(mode,'That did not work. Try again.')}finally{busy=false}}
$('keys').onclick=e=>{const b=e.target.closest('button');if(b)press(b.dataset.k)};
addEventListener('keydown',e=>{if(!mode||e.ctrlKey||e.metaKey)return;if(/^\d$/.test(e.key))press(e.key);if(e.key==='Backspace')press('Delete');if(e.key==='Escape')press('Cancel')});
function drawPin(){const on=hasPin();$('pin-set').textContent=on?'Turn PIN lock off':'Set a PIN';
  $('pin-about').textContent=on?'The app asks for your PIN when it opens, and after one minute in the background.':'Asks for a PIN when the app opens. A forgotten PIN cannot be recovered, so save a backup first.';
  $('finger-set').hidden=!native||!on;$('finger-set').textContent=fingerOn()?'Stop using fingerprint':'Use fingerprint too'}
$('finger-set').onclick=async()=>{
  if(!fingerOn()){if(!await canFinger())return toast('No fingerprint is set up on this phone.');if(!await finger())return toast('Fingerprint was not confirmed.')}
  await setFinger(!fingerOn());drawPin();toast(fingerOn()?'Fingerprint is on':'Fingerprint is off')};
$('pin-set').onclick=()=>openLock(hasPin()?'off':'set');
// Back from the background: lock after a minute, and redraw because the day may have changed
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return leftAt=Date.now();
  if(hasPin()&&mode!=='unlock'&&leftAt&&Date.now()-leftAt>=60000){openLock('unlock');askFinger()}keepStop();draw()});
// Left open past midnight: a new day starts with a new limit
setInterval(()=>{if(dayKey()!==drawnDay){keepStop();draw()}},15000);

/* Evening reminder. Only in the Android app. */
let rem=loadRemind();
$('remind').hidden=!native;
const drawRemind=()=>{$('r-on').checked=rem.on;$('r-time').value=rem.time;$('r-when').hidden=!rem.on};
$('remind').onchange=async()=>{
  const next={on:$('r-on').checked,time:$('r-time').value||rem.time};
  try{
    if(!await remind(next.on?next.time:'',true)){next.on=false;toast('Notifications are off. Allow them for this app in Android settings.')}
    else toast(next.on?`Reminder set for ${next.time}`:'Reminder is off');
    rem=next;await saveRemind(rem)}catch{toast('That did not work. Try again.')}
  drawRemind()};
// Android forgets reminders when an app is force stopped, so it is set again at every start
if(native){drawRemind();if(rem.on)remind(rem.time).then(ok=>{if(!ok){rem.on=false;drawRemind()}}).catch(()=>{})}
onReminder(()=>{location.hash='journal';$('j-pane').querySelector('[value=notes]').click()});

onBack(()=>{
  if(mode==='unlock')hideApp();else if(mode)closeLock();else if($('dlg').open)$('dlg').close();
  else if(current!=='today')location.hash='today';else hideApp()});

// The keyboard needs the room, so the bottom bar steps aside while typing
let tall=innerHeight,wide=innerWidth;
addEventListener('resize',()=>{
  if(innerWidth!==wide){wide=innerWidth;tall=0}tall=Math.max(tall,innerHeight);
  document.body.classList.toggle('typing',innerHeight<tall-150&&!!document.activeElement?.matches('input,textarea'));drawBars()});

// A plain message goes away at the next touch, so it never covers a button. Undo stays.
addEventListener('pointerdown',()=>{if($('toast').children[1].hidden)$('toast').hidden=true},true);
addEventListener('hashchange',go);new ResizeObserver(()=>current==='results'&&drawChart()).observe($('chart'));

drawPin();if(hasPin()){openLock('unlock');askFinger()}
keepStop();draw();go();
