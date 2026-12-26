// PIN lock. Only a random salt and a slow hash are stored, never the PIN.
// The PIN hides the app. It does not encrypt the journal.
import {get,remove,set} from './device.js';

const KEY='paper-journal-pin',FINGER='paper-journal-finger',ROUNDS=210000,TRIES=5,WAIT=30000;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const read=()=>{try{return JSON.parse(get(KEY))}catch{return null}};
const write=v=>set(KEY,JSON.stringify(v));
async function hash(pin,salt,rounds){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Uint8Array.from(salt.match(/../g),h=>parseInt(h,16)),iterations:rounds},key,256))}

export const LENGTH=6;
export const hasPin=()=>!!read()?.hash;
export const waitLeft=()=>Math.max(0,(read()?.until||0)-Date.now());
export async function setPin(pin){const salt=hex(crypto.getRandomValues(new Uint8Array(16)));await write({salt,rounds:ROUNDS,hash:await hash(pin,salt,ROUNDS),misses:0,until:0})}
export async function removePin(){await remove(FINGER);await remove(KEY)}
// Fingerprint is only a quicker way in. The PIN always works too.
export const fingerOn=()=>hasPin()&&get(FINGER)==='1';
export const setFinger=on=>on?set(FINGER,'1'):remove(FINGER);
// After every 5 wrong tries there is a 30 second wait. It survives a restart.
export async function checkPin(pin){
  const p=read();if(!p||waitLeft())return false;
  const ok=await hash(pin,p.salt,p.rounds)===p.hash,misses=ok?0:p.misses+1;
  await write({...p,misses,until:!ok&&misses%TRIES===0?Date.now()+WAIT:0});return ok}
