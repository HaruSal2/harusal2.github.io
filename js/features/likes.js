// 따봉: 로그인한 사람이 글마다 한 번씩 누르고 다시 누르면 취소. 글 문서의 likers 배열에 uid 를 넣고 뺀다
import {esc} from '../core/dom.js?v=3cd7ce14';
import {t as L} from '../core/i18n.js?v=3cd7ce14';
import {toast,errMsg} from '../core/ui.js?v=3cd7ce14';

export const likeCount=x=>Array.isArray(x.likers)?x.likers.length:0;
export function likeHtml(x,uid){
  const n=likeCount(x),on=!!uid&&Array.isArray(x.likers)&&x.likers.includes(uid);
  return `<button class="like" type="button" data-like="${esc(x.id)}" aria-pressed="${on}" aria-label="${L(`따봉 ${n}개`,`いいね ${n}件`)}${on?L(' (눌렀음)','（押しました）'):''}" title="${uid?(on?L('따봉 취소','いいねを取り消す'):L('따봉','いいね')):L('로그인하면 따봉을 누를 수 있어요','ログインすると、いいねを押せます')}"><span aria-hidden="true">👍</span><b>${n}</b></button>`;
}
/* 누르면 화면 먼저 바꾸고, 저장에 실패하면 되돌림 */
export async function toggleLike(api,col,x,uid,redraw){
  if(!uid){toast(L('Google로 로그인하면 따봉을 누를 수 있어요.','Googleでログインすると、いいねを押せます。'));return}
  if(!api||x._liking)return;
  const before=Array.isArray(x.likers)?x.likers:[],on=!before.includes(uid);
  x._liking=true;x.likers=on?[...before,uid]:before.filter(u=>u!==uid);redraw();
  try{await api.like(col,x.id,on)}catch(err){x.likers=before;redraw();toast(errMsg(err))}
  finally{x._liking=false}
}
