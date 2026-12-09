// 연수지 제보함·누이카츠 추천 장소·건의함이 같이 쓰는 화면 조각: 토스트, 계정 표시, 오류 문구, 닉네임 기억
import {$} from './dom.js';

export function toast(msg){
  let t=$('toast');if(!t){t=document.createElement('div');t.id='toast';t.className='toast';t.setAttribute('role','status');document.body.appendChild(t)}
  t.textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),3200);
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

/* 권한이 없을 때(보안 규칙이 아직 적용 전일 때 등) 보여줄 문구 */
export const errMsg=e=>{const c=(e&&e.code)||'';return /permission/.test(c)?'권한이 없어 처리하지 못했습니다. (보안 규칙 확인 필요)':'처리하지 못했습니다'+(c?` (${c})`:'')+'.'};

/* 닉네임은 이 브라우저에 기억해 두고 다음 글쓰기 때 채워 줌 */
export const NICK_KEY='18trip-nick';
export const getNick=()=>{try{return localStorage.getItem(NICK_KEY)||''}catch(e){return ''}};
export const setNick=v=>{try{localStorage.setItem(NICK_KEY,v)}catch(e){}};
