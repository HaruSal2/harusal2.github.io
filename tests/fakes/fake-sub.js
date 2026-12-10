// 서브 페이지(누이카츠·우편함·제보함)용 가짜 Firebase. js/core/firebase.js 의 connect() 가 window.__fbTest 를 먼저 씀
// localStorage 'fakeSeed' = {컬렉션: {id: 문서}}, 'fakeUid' = 로그인 uid, 'fakeFail' = 따봉 저장 실패 흉내
(()=>{
  const seed = JSON.parse(localStorage.getItem('fakeSeed') || '{}');
  const store = window.__store = seed; let n = 0;
  const uid = localStorage.getItem('fakeUid') || null;
  const now = Date.now();
  window.__calls = [];
  const J = d => JSON.stringify(d).slice(0, 200);
  window.__fbTest = {
    admin: 'ADMIN',
    onUser: cb => setTimeout(() => cb(uid ? { uid } : null), 30),
    signIn: async () => {}, signOut: async () => {},
    list: async (col, opt = {}) => { window.__calls.push(['list', col, JSON.stringify(opt)]);
      let r = Object.entries(store[col] || {}).map(([id, d]) => ({ id, ...d }));
      if (opt.where) r = r.filter(x => x[opt.where[0]] === opt.where[1]);
      if (opt.order) r.sort((a, b) => (b[opt.order] || 0) - (a[opt.order] || 0));
      return r; },
    get: async (col, id) => { const d = (store[col] || {})[id]; return d ? { id, ...d } : null; },
    add: async (col, data) => { const id = 'new' + (++n); (store[col] ||= {})[id] = { ...data, at: Date.now() }; window.__calls.push(['add', col, id, J(data)]); return id; },
    update: async (col, id, data) => { if (!store[col] || !store[col][id]) throw { code: 'not-found' }; Object.assign(store[col][id], data, { edited: Date.now() + 120000 }); window.__calls.push(['update', col, id, J(data)]); },
    set: async (col, id, data) => { (store[col] ||= {})[id] = { ...data }; window.__calls.push(['set', col, id, J(data)]); },
    del: async (col, id) => { if (store[col]) delete store[col][id]; window.__calls.push(['del', col, id]); },
  };
})();
(()=>{const f=window.__fbTest;const uid=localStorage.getItem('fakeUid')||null;
  f.like=async(col,id,on)=>{if(localStorage.getItem('fakeFail'))throw{code:'permission-denied'};const d=window.__store[col][id];const L=d.likers||[];d.likers=on?(L.includes(uid)?L:[...L,uid]):L.filter(u=>u!==uid);window.__calls.push(['like',col,id,on])};
  f.patch=async(col,id,data)=>{Object.assign(window.__store[col][id],data);window.__calls.push(['patch',col,id,JSON.stringify(data)])};
})();
