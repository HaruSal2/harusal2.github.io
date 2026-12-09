// 반 도장 두 가지 모양(승차권·여권 도장). 화면용 HTML 과 순례 카드가 같은 디자인 값을 쓴다
import {allPlaces,cnt,tripsOf} from './model.js';
import {st} from './state.js';

export const TILT={asa:'-4deg',hiru:'3deg',yu:'-2deg',yoru:'4deg'};
/* 도장 모양별 화면 HTML (Strategy). 새 모양은 여기와 card.js 의 STAMP_DRAW 에 한 칸씩 더하면 된다 */
const STAMP_HTML={
  passport:(c,{d,lab})=>`<span class="pp${d?'':' off'}" style="--t:${TILT[c.id]}"><span class="pp-u">${c.unit} · <span class="jp">${c.jp}</span></span><span class="k">${c.ko}</span><span class="pp-l">${lab}</span></span>`,
  ticket:(c,{lab,pct,tn})=>`<span class="tk-top"><span>${c.unit}</span><span class="jp">${c.jp}</span></span><span class="tk-body"><span class="k">${c.ko}</span><span class="s-bar"><i style="width:${pct}%"></i></span><span class="s-foot"><span>${lab}</span><span>연수지 ${tn}곳</span></span></span>`,
};
export function stampHtml(c){
  const ps=allPlaces(c.id),n=ps.length,d=cnt(ps),full=n>0&&d===n,tn=tripsOf(c.id).filter(t=>t.kind!=='kv'&&t.kind!=='mine'&&t.kind!=='spot').length;
  const lab=full?'<span class="done">순례 완료</span>':d+' / '+n,pct=n?Math.round(d/n*100):0;
  return (STAMP_HTML[st.sty]||STAMP_HTML.ticket)(c,{d,lab,pct,tn});
}
