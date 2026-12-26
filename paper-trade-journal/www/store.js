// Keeps the journal on this device. The only file that knows where data lives.
import {DEF,KEY} from './calc.js';

const okTrade=t=>t&&typeof t.id==='string'&&/^t[\w-]+$/.test(t.id)&&['entry','stop','target','qty','opened'].every(k=>Number.isFinite(t[k]))&&typeof t.why==='string'&&typeof t.coin==='string'&&(!t.closed||[t.closed,t.pnl,t.exit].every(Number.isFinite));
const cleanLimits=o=>{const r={...DEF};for(const k in DEF)if(Number.isFinite(o?.[k])&&o[k]>=0)r[k]=o[k];if(!(r.start>0))r.start=DEF.start;return r};
const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return{}}};

export function load(){const d=read(KEY);return{S:cleanLimits(d.S),T:(Array.isArray(d.T)?d.T:[]).filter(okTrade)}}
export async function save(S,T){localStorage.setItem(KEY,JSON.stringify({S,T}))}
export const toBackup=(S,T)=>JSON.stringify({app:KEY,S,T},null,1);
export function fromBackup(text){const d=JSON.parse(text);if(d.app!==KEY||!Array.isArray(d.T))throw new Error('not a backup');return{S:cleanLimits(d.S),T:d.T.filter(okTrade)}}

const TOOLS='paper-journal-tools';
export const loadTools=()=>read(TOOLS);
export const saveTools=v=>{try{localStorage.setItem(TOOLS,JSON.stringify(v))}catch{}};
