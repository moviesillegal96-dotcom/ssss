// What is kept on this device, and how it is checked when it is read back.
import {DEF,KEY} from './calc.js';
import {get,set} from './device.js';

const okTrade=t=>t&&typeof t.id==='string'&&/^t[\w-]+$/.test(t.id)&&['entry','stop','target','qty','opened'].every(k=>Number.isFinite(t[k]))&&typeof t.why==='string'&&typeof t.coin==='string'&&(!t.closed||[t.closed,t.pnl,t.exit].every(Number.isFinite));
const cleanLimits=o=>{const r={...DEF};for(const k in DEF)if(Number.isFinite(o?.[k])&&o[k]>=0)r[k]=o[k];if(!(r.start>0))r.start=DEF.start;return r};
const read=k=>{try{return JSON.parse(get(k))||{}}catch{return{}}};

export function load(){const d=read(KEY);return{S:cleanLimits(d.S),T:(Array.isArray(d.T)?d.T:[]).filter(okTrade)}}
export const save=(S,T)=>set(KEY,JSON.stringify({S,T}));
// Evening notes: one per day, {'2026-12-24':{text,feel}}
export const FEELS={calm:'Calm',rushed:'Rushed',none:'Did not trade'};
const NOTES='paper-journal-notes';
const cleanNotes=o=>Object.fromEntries(Object.entries(o||{}).filter(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&typeof v?.text==='string').map(([k,v])=>[k,{text:v.text,feel:Object.hasOwn(FEELS,v.feel)?v.feel:''}]));
export const loadNotes=()=>cleanNotes(read(NOTES));
export const saveNotes=N=>set(NOTES,JSON.stringify(N));

export const toBackup=(S,T,N)=>JSON.stringify({app:KEY,S,T,N},null,1);
export function fromBackup(text){const d=JSON.parse(text);if(d.app!==KEY||!Array.isArray(d.T))throw new Error('not a backup');return{S:cleanLimits(d.S),T:d.T.filter(okTrade),N:cleanNotes(d.N)}}

// The last day on which a stop began, as '2026-12-24'
const STOPPED='paper-journal-stopped';
export const loadStopped=()=>get(STOPPED)??'';
export const saveStopped=d=>set(STOPPED,d).catch(()=>{});

const THEME='paper-journal-theme';
export const loadTheme=()=>{const t=get(THEME);return t==='light'||t==='dark'?t:'auto'};
export const saveTheme=t=>set(THEME,t).catch(()=>{});

const TOOLS='paper-journal-tools';
export const loadTools=()=>read(TOOLS);
export const saveTools=v=>set(TOOLS,JSON.stringify(v)).catch(()=>{});

// Evening reminder: {on,time}
const REMIND='paper-journal-reminder';
export const loadRemind=()=>{const r=read(REMIND);return{on:r.on===true,time:/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)?r.time:'20:00'}};
export const saveRemind=r=>set(REMIND,JSON.stringify(r));
