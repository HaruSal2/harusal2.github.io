import {S,NOW,log} from './shared.js';
const TS={toMillis:()=>NOW};
const clone=v=>JSON.parse(JSON.stringify(v));
const fix=(path,data,old)=>{const o={};for(const [k,v] of Object.entries(data)){
  if(v&&v.__op==='ts')o[k]='__TS__';
  else if(v&&v.__op==='union'){const a=(old&&old[k])||[];o[k]=a.includes(v.x)?a:[...a,v.x]}
  else if(v&&v.__op==='remove'){o[k]=((old&&old[k])||[]).filter(x=>x!==v.x)}
  else o[k]=clone(v)}return o};
const out=d=>{const x=clone(d);for(const k in x)if(x[k]==='__TS__')x[k]=TS;return x};
const snapOf=(id,d)=>({id,exists:()=>!!d,data:()=>d?out(d):undefined});
const inCol=(c,k)=>k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/');
const notify=k=>S.listeners.forEach(l=>{if(inCol(l.c,k))setTimeout(()=>l.cb(colSnap(l.c,[])),0)});
function colSnap(c,parts){
  let r=Object.keys(S.docs).filter(k=>inCol(c,k)).sort().map(k=>[k.slice(c.length+1),S.docs[k]]);
  for(const p of parts){if(p.t==='where')r=r.filter(([,d])=>d[p.f]===p.v);if(p.t==='orderBy')r.sort((a,b)=>(b[1][p.f]==='__TS__'?NOW:b[1][p.f]||0)-(a[1][p.f]==='__TS__'?NOW:a[1][p.f]||0));if(p.t==='limit')r=r.slice(0,p.n)}
  return {docs:r.map(([id,d])=>snapOf(id,d))};
}
export function getFirestore(){log('getFirestore');return {}}
export function doc(db,...p){return {path:p.join('/'),id:p[p.length-1]}}
export function collection(db,...p){return {col:p.join('/')}}
export const where=(f,op,v)=>({t:'where',f,v});
export const orderBy=(f,d)=>({t:'orderBy',f,d});
export const limit=n=>({t:'limit',n});
export function query(c,...parts){return {col:c.col,parts}}
const fail=()=>localStorage.getItem('fakeFail')?Promise.reject({code:'permission-denied'}):null;
export function setDoc(r,d){log('setDoc',r.path,d);return fail()||(S.docs[r.path]=fix(r.path,d),notify(r.path),Promise.resolve())}
export function updateDoc(r,d){log('updateDoc',r.path,d);if(!S.docs[r.path])return Promise.reject({code:'not-found'});return fail()||(Object.assign(S.docs[r.path],fix(r.path,d,S.docs[r.path])),notify(r.path),Promise.resolve())}
export function deleteDoc(r){log('deleteDoc',r.path);return fail()||(delete S.docs[r.path],notify(r.path),Promise.resolve())}
export function addDoc(c,d){const id='auto'+(++S.n);log('addDoc',c.col,d);S.docs[c.col+'/'+id]=fix(c.col+'/'+id,d);notify(c.col+'/'+id);return Promise.resolve({id})}
export function getDoc(r){log('getDoc',r.path);return Promise.resolve(snapOf(r.id,S.docs[r.path]))}
export function getDocs(q){log('getDocs',q.col,q.parts||[]);return Promise.resolve(colSnap(q.col,q.parts||[]))}
export function onSnapshot(c,cb,err){log('onSnapshot',c.col);const l={c:c.col,cb};S.listeners.push(l);setTimeout(()=>cb(colSnap(c.col,[])),10);return ()=>{const i=S.listeners.indexOf(l);if(i>=0)S.listeners.splice(i,1)}}
export const serverTimestamp=()=>({__op:'ts'});
export const arrayUnion=x=>({__op:'union',x});
export const arrayRemove=x=>({__op:'remove',x});
