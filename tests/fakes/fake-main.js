// 스탬프북(메인)용 가짜 Firebase. 실제 window.__fb 와 같은 모양(set/del/get/query/watch)
// localStorage 'fakeMainSeed' 에 {경로: 문서} 형태로 시작 데이터, 'fakeUid' 에 로그인 uid
(()=>{
  const seed=JSON.parse(localStorage.getItem('fakeMainSeed')||'{}');
  const docs=window.__mainStore=seed;            // 'events/ev1' -> {...}
  const uid=localStorage.getItem('fakeUid')||null;
  const watchers=[];
  window.__calls=window.__calls||[];
  const log=(...a)=>window.__calls.push(a);
  const inCol=(p,key)=>key.startsWith(p+'/')&&!key.slice(p.length+1).includes('/');
  const list=p=>Object.keys(docs).filter(k=>inCol(p,k)).sort().map(k=>[k.slice(p.length+1),JSON.parse(JSON.stringify(docs[k]))]);
  const notify=key=>watchers.forEach(w=>{if(inCol(w.p,key))setTimeout(()=>w.cb(list(w.p)),0)});
  const fail=()=>localStorage.getItem('fakeFail')?Promise.reject({code:'permission-denied'}):null;
  window.__fb={admin:'ADMIN',name:uid?'테스트 주임':'',photo:'',
    signIn:async()=>{log('signIn')},signOut:async()=>{log('signOut')},
    onUser:cb=>setTimeout(()=>cb(uid?{uid}:null),30),
    set:(p,v)=>{log('set',p,JSON.stringify(v).slice(0,300));return fail()||(docs[p]=JSON.parse(JSON.stringify(v)),notify(p),Promise.resolve())},
    del:p=>{log('del',p);return fail()||(delete docs[p],notify(p),Promise.resolve())},
    get:p=>Promise.resolve(docs[p]?JSON.parse(JSON.stringify(docs[p])):null),
    query:(c,f,v)=>{log('query',c,f,String(v));return Promise.resolve(list(c).filter(([,d])=>d[f]===v))},
    watch:(p,cb,err)=>{log('watch',p);const w={p,cb};watchers.push(w);setTimeout(()=>cb(list(p)),10);return()=>{const i=watchers.indexOf(w);if(i>=0)watchers.splice(i,1)}}
  };
})();
