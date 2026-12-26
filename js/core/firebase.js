// Firebase 연결. SDK(gstatic)는 처음 필요할 때 한 번만 불러오고, 페이지 성격에 맞는 창구 두 개를 준다.
//  - connectStampbook(): 스탬프북. 'users/{uid}/items/v_장소', 'rooms/{코드}' 같은 문서 경로로 읽고 쓴다.
//  - connect(): 연수지 제보함·누이카츠 추천 장소·우편함. 컬렉션 단위로 목록·추가·수정·삭제·따봉.
// 테스트에서는 window.__fb(스탬프북) / window.__fbTest(나머지)에 가짜를 넣어 바꿔 끼운다.

/* 설정(config.js)은 필요할 때 불러온다. 파일이 없거나 깨져도 화면은 뜨고 로그인·저장만 빠진다 */
let cfgP=null;
const loadConfig=()=>cfgP||(cfgP=import('../../config.js?v=3cd7ce14'));

const V='https://www.gstatic.com/firebasejs/10.12.2/';
let sdkP=null;
function sdk(FIREBASE_CONFIG){
  if(!sdkP)sdkP=Promise.all([import(V+'firebase-app.js'),import(V+'firebase-auth.js'),import(V+'firebase-firestore.js')]).then(([{initializeApp},A,F])=>{
    const app=initializeApp(FIREBASE_CONFIG);
    return {A,F,auth:A.getAuth(app),db:F.getFirestore(app),prov:new A.GoogleAuthProvider()};
  });
  return sdkP;
}

/* 스탬프북용. 설정이 비어 있으면 null (로그인 없이 이 브라우저에만 저장) */
export async function connectStampbook(){
  const {FIREBASE_CONFIG,ADMIN_UID}=await loadConfig();
  if(!(FIREBASE_CONFIG&&FIREBASE_CONFIG.apiKey&&!FIREBASE_CONFIG.apiKey.startsWith('PASTE')))return null;
  const {A,F,auth,db,prov}=await sdk(FIREBASE_CONFIG);
  const api={admin:ADMIN_UID||'',name:'',photo:'',
    signIn:()=>A.signInWithPopup(auth,prov).catch(e=>{if(e&&/popup/.test(e.code||''))return A.signInWithRedirect(auth,prov);throw e}),
    signOut:()=>A.signOut(auth),
    onUser:cb=>A.onAuthStateChanged(auth,u=>{api.name=u?(u.displayName||''):'';api.photo=u&&/^https:\/\//.test(u.photoURL||'')?u.photoURL:'';cb(u)}),
    set:(p,v)=>F.setDoc(F.doc(db,p),v),del:p=>F.deleteDoc(F.doc(db,p)),
    get:p=>F.getDoc(F.doc(db,p)).then(s=>s.exists()?s.data():null),
    query:(c,f,v)=>F.getDocs(F.query(F.collection(db,c),F.where(f,'==',v))).then(s=>s.docs.map(d=>[d.id,d.data()])),
    watch:(p,cb,err)=>F.onSnapshot(F.collection(db,p),s=>cb(s.docs.map(d=>[d.id,d.data()])),e=>err&&err(e)),
    /* 페어 연수 타임라인용: 몇 칸만 고치기('a.b' 는 안쪽 칸), 배열에 값이 든 문서 찾기, 문서 하나 지켜보기, 특수 값 */
    update:(p,v)=>F.updateDoc(F.doc(db,p),v),
    has:(c,f,v)=>F.getDocs(F.query(F.collection(db,c),F.where(f,'array-contains',v))).then(s=>s.docs.map(d=>[d.id,d.data()])),
    watchDoc:(p,cb,err)=>F.onSnapshot(F.doc(db,p),s=>cb(s.exists()?s.data():null),e=>err&&err(e)),
    ops:{union:x=>F.arrayUnion(x),remove:x=>F.arrayRemove(x),del:()=>F.deleteField(),now:()=>F.serverTimestamp()}};
  return api;
}

/* 연수지 제보함·누이카츠 추천 장소·우편함용. 시각(at, edited)은 밀리초 숫자로 바꿔서 돌려준다 */
export async function connect(){
  if(window.__fbTest)return window.__fbTest;
  const {FIREBASE_CONFIG,ADMIN_UID}=await loadConfig();
  if(!FIREBASE_CONFIG||!FIREBASE_CONFIG.apiKey)throw new Error('no-config');
  const {A,F,auth,db,prov}=await sdk(FIREBASE_CONFIG);
  const ms=v=>v&&typeof v.toMillis==='function'?v.toMillis():v;
  const norm=d=>{const x={id:d.id,...d.data()};for(const k of ['at','edited'])x[k]=ms(x[k]);return x};
  return {
    admin:ADMIN_UID||'',
    onUser:cb=>A.onAuthStateChanged(auth,u=>cb(u?{uid:u.uid}:null)),
    signIn:()=>A.signInWithPopup(auth,prov).catch(e=>{if(e&&/popup/.test(e.code||''))return A.signInWithRedirect(auth,prov);throw e}),
    signOut:()=>A.signOut(auth),
    list:async(col,opt={})=>{
      const parts=[];if(opt.where)parts.push(F.where(opt.where[0],'==',opt.where[1]));if(opt.order)parts.push(F.orderBy(opt.order,'desc'));if(opt.limit)parts.push(F.limit(opt.limit));
      const s=await F.getDocs(F.query(F.collection(db,col),...parts));return s.docs.map(norm);
    },
    get:async(col,id)=>{const s=await F.getDoc(F.doc(db,col,id));return s.exists()?norm(s):null},
    add:async(col,data)=>{const r=await F.addDoc(F.collection(db,col),{...data,at:F.serverTimestamp()});return r.id},
    update:(col,id,data)=>F.updateDoc(F.doc(db,col,id),{...data,edited:F.serverTimestamp()}),
    set:(col,id,data)=>F.setDoc(F.doc(db,col,id),data),
    del:(col,id)=>F.deleteDoc(F.doc(db,col,id)),
    /* 따봉: 내 uid만 likers 배열에 넣고 빼기 */
    like:(col,id,on)=>{const u=auth.currentUser;if(!u)return Promise.reject({code:'unauthenticated'});return F.updateDoc(F.doc(db,col,id),{likers:on?F.arrayUnion(u.uid):F.arrayRemove(u.uid)})},
    /* 관리자 승인처럼 수정 시각 없이 몇 칸만 바꾸기 */
    patch:(col,id,data)=>F.updateDoc(F.doc(db,col,id),data),
  };
}
