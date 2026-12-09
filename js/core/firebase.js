// Firebase 연결. SDK(gstatic)는 처음 필요할 때 한 번만 불러오고, 페이지 성격에 맞는 창구 두 개를 준다.
//  - connectStampbook(): 스탬프북. 'users/{uid}/items/v_장소' 같은 문서 경로로 읽고 쓴다.
//  - connect(): 연수지 제보함·누이카츠 제보지·건의함. 컬렉션 단위로 목록·추가·수정·삭제·따봉.
// 테스트에서는 window.__fb(스탬프북) / window.__fbTest(나머지)에 가짜를 넣어 바꿔 끼운다.
import {FIREBASE_CONFIG,ADMIN_UID} from '../../config.js';

const V='https://www.gstatic.com/firebasejs/10.12.2/';
let sdkP=null;
function sdk(){
  if(!sdkP)sdkP=Promise.all([import(V+'firebase-app.js'),import(V+'firebase-auth.js'),import(V+'firebase-firestore.js')]).then(([{initializeApp},A,F])=>{
    const app=initializeApp(FIREBASE_CONFIG);
    return {A,F,auth:A.getAuth(app),db:F.getFirestore(app),prov:new A.GoogleAuthProvider()};
  });
  return sdkP;
}

/* 스탬프북용. 설정이 비어 있으면 null (로그인 없이 이 브라우저에만 저장) */
export async function connectStampbook(){
  if(!(FIREBASE_CONFIG&&FIREBASE_CONFIG.apiKey&&!FIREBASE_CONFIG.apiKey.startsWith('PASTE')))return null;
  const {A,F,auth,db,prov}=await sdk();
  const api={admin:ADMIN_UID||'',name:'',photo:'',
    signIn:()=>A.signInWithPopup(auth,prov).catch(e=>{if(e&&/popup/.test(e.code||''))return A.signInWithRedirect(auth,prov);throw e}),
    signOut:()=>A.signOut(auth),
    onUser:cb=>A.onAuthStateChanged(auth,u=>{api.name=u?(u.displayName||''):'';api.photo=u&&/^https:\/\//.test(u.photoURL||'')?u.photoURL:'';cb(u)}),
    set:(p,v)=>F.setDoc(F.doc(db,p),v),del:p=>F.deleteDoc(F.doc(db,p)),
    get:p=>F.getDoc(F.doc(db,p)).then(s=>s.exists()?s.data():null),
    query:(c,f,v)=>F.getDocs(F.query(F.collection(db,c),F.where(f,'==',v))).then(s=>s.docs.map(d=>[d.id,d.data()])),
    watch:(p,cb,err)=>F.onSnapshot(F.collection(db,p),s=>cb(s.docs.map(d=>[d.id,d.data()])),e=>err&&err(e))};
  return api;
}
