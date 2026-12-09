// 누이카츠 제보지·건의함이 같이 쓰는 Firebase 연결과 작은 도구들
import {FIREBASE_CONFIG,ADMIN_UID} from './config.js';

export const $=id=>document.getElementById(id);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const PLANE='M0,-10C1.2,-10 1.8,-8.6 1.8,-6.8L1.8,-3L9.8,1.6L9.8,3.8L1.8,1.4L1.8,5L4.4,7L4.4,8.8L0,7.6L-4.4,8.8L-4.4,7L-1.8,5L-1.8,1.4L-9.8,3.8L-9.8,1.6L-1.8,-3L-1.8,-6.8C-1.8,-8.6 -1.2,-10 0,-10Z';
export const IMGRE=/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
export const fmtDate=ms=>{if(!ms)return '';const d=new Date(ms);return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`};
export const NICK_KEY='18trip-nick';
export const getNick=()=>{try{return localStorage.getItem(NICK_KEY)||''}catch(e){return ''}};
export const setNick=v=>{try{localStorage.setItem(NICK_KEY,v)}catch(e){}};

/* 화면 모드: 스탬프북에서 고른 설정을 그대로 따름 */
try{const t=localStorage.getItem('18trip-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}

/* 사진을 WebP(안 되면 JPEG)로 줄이기 */
export async function shrink(f,max,q){
  const bmp=await createImageBitmap(f),sc=Math.min(1,max/Math.max(bmp.width,bmp.height)),cv=document.createElement('canvas');
  cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
  let u=cv.toDataURL('image/webp',q);if(!u.startsWith('data:image/webp'))u=cv.toDataURL('image/jpeg',q);return u;
}

export function toast(msg){
  let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t)}
  t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),3200);
}

/* Firebase. 시험할 때는 window.__fbTest 로 바꿔 끼울 수 있음 */
export async function connect(){
  if(window.__fbTest)return window.__fbTest;
  if(!FIREBASE_CONFIG||!FIREBASE_CONFIG.apiKey)throw new Error('no-config');
  const V='https://www.gstatic.com/firebasejs/10.12.2/';
  const [{initializeApp},A,F]=await Promise.all([import(V+'firebase-app.js'),import(V+'firebase-auth.js'),import(V+'firebase-firestore.js')]);
  const app=initializeApp(FIREBASE_CONFIG),auth=A.getAuth(app),db=F.getFirestore(app),prov=new A.GoogleAuthProvider();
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

/* 상단 계정 표시: 로그인 버튼 또는 로그아웃 버튼 */
export function accountUI(el,api,state){
  const draw=()=>{
    if(!api){el.innerHTML='<span class="note">연결 중…</span>';return}
    el.innerHTML=state.uid?`<span class="note">${state.uid===api.admin?'관리자로 ':''}로그인됨</span><button class="btn ghost sm" type="button" data-auth="out">로그아웃</button>`:'<button class="btn sm" type="button" data-auth="in">Google로 로그인</button>';
  };
  el.addEventListener('click',e=>{const b=e.target.closest('[data-auth]');if(!b||!api)return;(b.dataset.auth==='in'?api.signIn():api.signOut()).catch(err=>toast('로그인하지 못했습니다: '+(err&&err.code||'')))});
  return draw;
}

/* 따봉 버튼 */
export const likeCount=x=>Array.isArray(x.likers)?x.likers.length:0;
export function likeHtml(x,uid){
  const n=likeCount(x),on=!!uid&&Array.isArray(x.likers)&&x.likers.includes(uid);
  return `<button class="like" type="button" data-like="${esc(x.id)}" aria-pressed="${on}" aria-label="따봉 ${n}개${on?' (눌렀음)':''}" title="${uid?(on?'따봉 취소':'따봉'):'로그인하면 따봉을 누를 수 있어요'}"><span aria-hidden="true">👍</span><b>${n}</b></button>`;
}
/* 누르면 화면 먼저 바꾸고, 저장에 실패하면 되돌림 */
export async function toggleLike(api,col,x,uid,redraw){
  if(!uid){toast('Google로 로그인하면 따봉을 누를 수 있어요.');return}
  if(!api||x._liking)return;
  const before=Array.isArray(x.likers)?x.likers:[],on=!before.includes(uid);
  x._liking=true;x.likers=on?[...before,uid]:before.filter(u=>u!==uid);redraw();
  try{await api.like(col,x.id,on)}catch(err){x.likers=before;redraw();toast(errMsg(err))}
  finally{x._liking=false}
}

/* 권한이 없을 때(보안 규칙이 아직 적용 전일 때 등) 보여줄 문구 */
export const errMsg=e=>{const c=(e&&e.code)||'';return /permission/.test(c)?'권한이 없어 처리하지 못했습니다. (보안 규칙 확인 필요)':'처리하지 못했습니다'+(c?` (${c})`:'')+'.'};
