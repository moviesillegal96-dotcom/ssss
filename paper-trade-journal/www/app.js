import {DEF,KEY,bal,closed,nf,opens,pc,period,rp,sg,status,used,usedIfStopped} from './calc.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const calm=matchMedia('(prefers-reduced-motion:reduce)');

let S={...DEF},T=[];
try{const d=JSON.parse(localStorage.getItem(KEY)||'{}');S={...DEF,...d.S};T=d.T||[]}catch{}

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
  if(calm.matches)return setDial(to);
  const from=shown,t0=performance.now();
  const step=t=>{const k=Math.min(1,Math.max(0,(t-t0)/800));setDial(from+(to-from)*(1-(1-k)**3));if(k<1)frame=requestAnimationFrame(step)};
  frame=requestAnimationFrame(step)}

const day=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const trade=t=>`<article class="trade"><header><b>${esc(t.coin)}</b><time>${day(t.opened)}</time><strong>${rp(t.qty*t.entry)}</strong></header>
<p>${esc(t.why)}</p>
<dl><div><dt>Stop</dt><dd>${rp(t.stop)}</dd></div><div><dt>Entry</dt><dd>${rp(t.entry)}</dd></div><div><dt>Target</dt><dd>${rp(t.target)}</dd></div></dl>
<div class="act"><button class="go" data-a="close" data-id="${esc(t.id)}">Close trade</button><button data-a="del" data-id="${esc(t.id)}">Delete</button></div></article>`;

function drawToday(){
  const stop=status(S,T),part=k=>Math.min(1,used(S,T,k)/S[k]),f=part('day'),open=opens(T),b=bal(S,T);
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

drawToday();
