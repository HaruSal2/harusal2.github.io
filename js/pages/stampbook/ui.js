// 공용 창(dialog)과 되돌리기 가능한 토스트
import {$} from '../../core/dom.js';
import {st} from './state.js';

export function openDlg(body,act){$('dlg-body').innerHTML=body;$('dlg-act').innerHTML=act;try{$('dlg').showModal()}catch(e){$('dlg').setAttribute('open','')}}

/* fn 을 주면 '되돌리기' 버튼이 붙는다. 창이 열려 있으면 창 안에 띄워서 가려지지 않게 */
export function toast(msg,fn,cls){st.undo=fn;const t=$('toast'),d=document.querySelector('dialog[open]');if(t.parentNode!==(d||document.body))(d||document.body).appendChild(t);t.className='toast show'+(cls?' '+cls:'');$('toast-t').textContent=msg;$('toast-undo').style.display=fn?'':'none';clearTimeout(toast.t);toast.t=setTimeout(()=>$('toast').classList.remove('show'),cls==='lime'?2200:5000)}
export const smooth=()=>matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth';
