// 스탬프북(메인)용 가짜 Firebase. 실제 window.__fb 와 같은 모양(set/del/get/query/watch + 페어용 update/has/watchDoc/ops)
// localStorage 'fakeMainSeed' 에 {경로: 문서} 형태로 시작 데이터, 'fakeUid' 에 로그인 uid
// 'fakeAuthLive' 가 있으면 로그인·로그아웃이 진짜처럼 동작하고(onUser 다시 알림, 로그인 uid 는 'fakeSignInUid' 또는 u1),
// 저장소도 새로고침 뒤까지 남는다 (logout_check.py). 없으면 예전처럼 signIn/signOut 은 기록만 남긴다
// rooms/ 아래(페어 연수 타임라인)는 rules-rooms.js 의 규칙으로 검사해서, 진짜 규칙이 거절할 요청은 permission-denied 로 거절한다
(()=>{
  const seed=JSON.parse(localStorage.getItem('fakeMainSeed')||'{}');
  const docs=window.__mainStore=seed;            // 'events/ev1' -> {...}
  const live=!!localStorage.getItem('fakeAuthLive');
  let uid=localStorage.getItem('fakeUid')||null;const users=[];
  const tell=()=>{window.__fb.name=uid?'테스트 주임':'';users.forEach(cb=>setTimeout(()=>cb(uid?{uid}:null),30))};
  const keep=()=>{if(live)localStorage.setItem('fakeMainSeed',JSON.stringify(docs))};
  const watchers=[],docWatchers=[];
  window.__calls=window.__calls||[];
  const log=(...a)=>window.__calls.push(a);
  const clone=v=>JSON.parse(JSON.stringify(v));
  const inCol=(p,key)=>key.startsWith(p+'/')&&!key.slice(p.length+1).includes('/');
  const list=p=>Object.keys(docs).filter(k=>inCol(p,k)).sort().map(k=>[k.slice(p.length+1),clone(docs[k])]);
  const R=window.__roomsRules,TS=R?R.TS:'__TS__';
  const ok=(op,p,o,n)=>!R||R.check(op,p,uid,o,n,q=>docs[q]||null);
  const deny=()=>Promise.reject({code:'permission-denied'});
  /* 컬렉션 감시자: 읽을 권한이 없어지면(방에서 빠지면) 오류를 한 번 주고 끊긴다 (진짜 Firestore 와 같게) */
  const push=w=>{if(!ok('list',w.p,null,null)){const i=watchers.indexOf(w);if(i>=0)watchers.splice(i,1);if(w.err)w.err({code:'permission-denied'});return}w.cb(list(w.p))};
  const notify=key=>{
    watchers.slice().forEach(w=>{if(inCol(w.p,key)||(w.p.startsWith('rooms/')&&w.p===key+'/items'))setTimeout(()=>push(w),0)});
    docWatchers.forEach(w=>{if(w.p===key)setTimeout(()=>w.cb(docs[key]?clone(docs[key]):null),0)});
  };
  window.__mainNotify=notify;   // 테스트가 '다른 사람이 바꾼 것'을 흉내 낼 때: 저장소를 고치고 이걸 부른다
  const fail=()=>localStorage.getItem('fakeFail')?Promise.reject({code:'permission-denied'}):null;
  /* 특수 값: 서버 시각·배열 넣기/빼기·칸 지우기. 'a.b' 키는 안쪽 칸 */
  const ops={union:x=>({__op:'union',x}),remove:x=>({__op:'remove',x}),del:()=>({__op:'del'}),now:()=>({__op:'ts'})};
  const val=(v,old)=>v&&v.__op==='ts'?TS:v&&v.__op==='union'?(Array.isArray(old)?(old.includes(v.x)?old:[...old,v.x]):[v.x]):v&&v.__op==='remove'?(Array.isArray(old)?old.filter(x=>x!==v.x):[]):clone(v);
  const top=v=>{const o={};for(const [k,x] of Object.entries(v))o[k]=val(x);return o};
  const patch=(old,v)=>{const n=clone(old);for(const [k,x] of Object.entries(v)){const ks=k.split('.');let t=n;for(const q of ks.slice(0,-1)){if(!t[q]||typeof t[q]!=='object')t[q]={};t=t[q]}const last=ks[ks.length-1];if(x&&x.__op==='del')delete t[last];else t[last]=val(x,t[last])}return n};
  let seq=0;const stamp=d=>{for(const k in d)if(d[k]===TS)d[k]=Date.now()+(++seq);return d};   // 서버 시각은 쓴 순서대로 1ms씩
  window.__fb={admin:'ADMIN',name:uid?'테스트 주임':'',photo:'',
    signIn:async()=>{log('signIn');if(live){uid=localStorage.getItem('fakeSignInUid')||'u1';localStorage.setItem('fakeUid',uid);tell()}},
    signOut:async()=>{log('signOut');if(live){uid=null;localStorage.removeItem('fakeUid');tell()}},
    onUser:cb=>{users.push(cb);setTimeout(()=>cb(uid?{uid}:null),30)},
    set:(p,v)=>{log('set',p,JSON.stringify(v).slice(0,300));const f=fail();if(f)return f;const o=docs[p]||null,n=top(v);if(!ok(o?'update':'create',p,o,n))return deny();docs[p]=stamp(n);notify(p);keep();return Promise.resolve()},
    del:p=>{log('del',p);const f=fail();if(f)return f;if(!ok('delete',p,docs[p]||null,null))return deny();delete docs[p];notify(p);keep();return Promise.resolve()},
    get:p=>ok('get',p,docs[p]||null,null)?Promise.resolve(docs[p]?clone(docs[p]):null):deny(),
    query:(c,f,v)=>{log('query',c,f,String(v));return Promise.resolve(list(c).filter(([,d])=>d[f]===v))},
    watch:(p,cb,err)=>{log('watch',p);const w={p,cb,err};watchers.push(w);setTimeout(()=>push(w),10);return()=>{const i=watchers.indexOf(w);if(i>=0)watchers.splice(i,1)}},
    update:(p,v)=>{log('update',p,JSON.stringify(v).slice(0,300));const f=fail();if(f)return f;const o=docs[p];if(!o)return ok('update',p,null,null)?Promise.reject({code:'not-found'}):deny();const n=patch(o,v);if(!ok('update',p,o,n))return deny();docs[p]=stamp(n);notify(p);keep();return Promise.resolve()},
    /* 방 목록 규칙: members array-contains 내 uid 로만 조회할 수 있다 */
    has:(c,f,v)=>{log('has',c,f,String(v));if(!uid||(c==='rooms'&&(f!=='members'||v!==uid)))return deny();return Promise.resolve(list(c).filter(([,d])=>Array.isArray(d[f])&&d[f].includes(v)))},
    watchDoc:(p,cb,err)=>{log('watchDoc',p);if(!ok('get',p,docs[p]||null,null)){setTimeout(()=>err&&err({code:'permission-denied'}),10);return()=>{}}const w={p,cb};docWatchers.push(w);setTimeout(()=>cb(docs[p]?clone(docs[p]):null),10);return()=>{const i=docWatchers.indexOf(w);if(i>=0)docWatchers.splice(i,1)}},
    ops
  };
})();
