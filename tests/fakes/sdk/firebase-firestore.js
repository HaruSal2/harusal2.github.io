import {S,NOW,log} from './shared.js';
// rooms/ 아래(페어 연수 타임라인)는 rules-rooms.js(테스트가 미리 넣어 둔 window.__roomsRules)의 규칙으로 검사한다
const TS={toMillis:()=>NOW};
const clone=v=>JSON.parse(JSON.stringify(v));
const val=(v,old)=>v&&v.__op==='ts'?'__TS__':v&&v.__op==='union'?(Array.isArray(old)?(old.includes(v.x)?old:[...old,v.x]):[v.x]):v&&v.__op==='remove'?(Array.isArray(old)?old.filter(x=>x!==v.x):[]):clone(v);
const fix=(path,data,old)=>{const o={};for(const [k,v] of Object.entries(data))o[k]=val(v,old&&old[k]);return o};
/* updateDoc: 'a.b' 키는 안쪽 칸, deleteField 는 칸 지우기 */
const patch=(old,data)=>{const n=clone(old);for(const [k,v] of Object.entries(data)){const ks=k.split('.');let t=n;for(const q of ks.slice(0,-1)){if(!t[q]||typeof t[q]!=='object')t[q]={};t=t[q]}const last=ks[ks.length-1];if(v&&v.__op==='del')delete t[last];else t[last]=val(v,t[last])}return n};
const out=d=>{const x=clone(d);for(const k in x)if(x[k]==='__TS__')x[k]=TS;return x};
const snapOf=(id,d)=>({id,exists:()=>!!d,data:()=>d?out(d):undefined});
const inCol=(c,k)=>k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/');
const rules=()=>window.__roomsRules;
const ok=(op,p,o,n)=>!rules()||rules().check(op,p,S.uid,o,n,q=>S.docs[q]||null);
const deny=()=>Promise.reject({code:'permission-denied'});
const notify=k=>S.listeners.slice().forEach(l=>{
  if(l.doc){if(l.doc===k)setTimeout(()=>l.cb(snapOf(k.split('/').pop(),S.docs[k])),0);return}
  if(inCol(l.c,k)||l.c===k+'/items')setTimeout(()=>push(l),0);
});
/* 컬렉션 감시: 읽을 권한이 없어지면 오류를 한 번 주고 끊긴다 */
function push(l){if(!ok('list',l.c,null,null)){const i=S.listeners.indexOf(l);if(i>=0)S.listeners.splice(i,1);if(l.err)l.err({code:'permission-denied'});return}l.cb(colSnap(l.c,[]))}
function colSnap(c,parts){
  let r=Object.keys(S.docs).filter(k=>inCol(c,k)).sort().map(k=>[k.slice(c.length+1),S.docs[k]]);
  for(const p of parts){if(p.t==='where')r=r.filter(([,d])=>p.op==='array-contains'?Array.isArray(d[p.f])&&d[p.f].includes(p.v):d[p.f]===p.v);if(p.t==='orderBy')r.sort((a,b)=>(b[1][p.f]==='__TS__'?NOW:b[1][p.f]||0)-(a[1][p.f]==='__TS__'?NOW:a[1][p.f]||0));if(p.t==='limit')r=r.slice(0,p.n)}
  return {docs:r.map(([id,d])=>snapOf(id,d))};
}
export function getFirestore(){log('getFirestore');return {}}
export function doc(db,...p){return {path:p.join('/'),id:p[p.length-1]}}
export function collection(db,...p){return {col:p.join('/')}}
export const where=(f,op,v)=>({t:'where',f,op,v});
export const orderBy=(f,d)=>({t:'orderBy',f,d});
export const limit=n=>({t:'limit',n});
export function query(c,...parts){return {col:c.col,parts}}
const fail=()=>localStorage.getItem('fakeFail')?Promise.reject({code:'permission-denied'}):null;
export function setDoc(r,d){log('setDoc',r.path,d);const f=fail();if(f)return f;const o=S.docs[r.path]||null,n=fix(r.path,d);if(!ok(o?'update':'create',r.path,o,n))return deny();S.docs[r.path]=n;notify(r.path);return Promise.resolve()}
export function updateDoc(r,d){log('updateDoc',r.path,d);const o=S.docs[r.path];if(!o)return ok('update',r.path,null,null)?Promise.reject({code:'not-found'}):deny();const f=fail();if(f)return f;const n=patch(o,d);if(!ok('update',r.path,o,n))return deny();S.docs[r.path]=n;notify(r.path);return Promise.resolve()}
export function deleteDoc(r){log('deleteDoc',r.path);const f=fail();if(f)return f;if(!ok('delete',r.path,S.docs[r.path]||null,null))return deny();delete S.docs[r.path];notify(r.path);return Promise.resolve()}
export function addDoc(c,d){const id='auto'+(++S.n);log('addDoc',c.col,d);S.docs[c.col+'/'+id]=fix(c.col+'/'+id,d);notify(c.col+'/'+id);return Promise.resolve({id})}
export function getDoc(r){log('getDoc',r.path);if(!ok('get',r.path,S.docs[r.path]||null,null))return deny();return Promise.resolve(snapOf(r.id,S.docs[r.path]))}
export function getDocs(q){
  log('getDocs',q.col,q.parts||[]);
  /* 방 목록은 members array-contains 내 uid 로만 (규칙의 list 조건) */
  if(q.col==='rooms'&&!(q.parts||[]).some(p=>p.t==='where'&&p.op==='array-contains'&&p.f==='members'&&p.v===S.uid))return deny();
  return Promise.resolve(colSnap(q.col,q.parts||[]));
}
export function onSnapshot(r,cb,err){
  if(r.path){   // 문서 하나
    log('onSnapshot',r.path);
    if(!ok('get',r.path,S.docs[r.path]||null,null)){setTimeout(()=>err&&err({code:'permission-denied'}),10);return ()=>{}}
    const l={doc:r.path,cb};S.listeners.push(l);setTimeout(()=>cb(snapOf(r.id,S.docs[r.path])),10);return ()=>{const i=S.listeners.indexOf(l);if(i>=0)S.listeners.splice(i,1)};
  }
  log('onSnapshot',r.col);const l={c:r.col,cb,err};S.listeners.push(l);setTimeout(()=>push(l),10);return ()=>{const i=S.listeners.indexOf(l);if(i>=0)S.listeners.splice(i,1)};
}
export const serverTimestamp=()=>({__op:'ts'});
export const arrayUnion=x=>({__op:'union',x});
export const arrayRemove=x=>({__op:'remove',x});
export const deleteField=()=>({__op:'del'});
