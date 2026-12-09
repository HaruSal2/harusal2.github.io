// 따봉: 로그인한 사람이 글마다 한 번씩 누르고 다시 누르면 취소. 글 문서의 likers 배열에 uid 를 넣고 뺀다
import {esc} from '../core/dom.js';
import {toast,errMsg} from '../core/ui.js';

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
