// 반 도장 세 가지 모양(승차권·우표·여권 도장). 화면용 HTML 과 순례 카드가 같은 디자인 값을 쓴다
import {allPlaces,cnt,tripsOf} from './model.js';
import {st} from './state.js';

export const TILT={asa:'-4deg',hiru:'3deg',yu:'-2deg',yoru:'4deg'};
export const ICON={asa:'M3 18h18M7 18a5 5 0 0 1 10 0M12 4v4M5.2 10.2l1.6 1.6M18.8 10.2l-1.6 1.6M2 14h2M20 14h2',
  hiru:'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8',
  yu:'M3 18h18M7 18a5 5 0 0 1 10 0M12 4v6M9 7.5l3 3 3-3M6 21h12',
  yoru:'M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5zM17 3.5v3M15.5 5h3'};
/* 도장 모양별 화면 HTML (Strategy). 새 모양은 여기와 card.js 의 STAMP_DRAW 에 한 칸씩 더하면 된다 */
const STAMP_HTML={
  postage:(c,{lab})=>`<span class="ps"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[c.id]}"/></svg><span class="k">${c.ko}</span><span class="s-foot"><span>${c.unit}</span><span>${lab}</span></span></span>`,
  passport:(c,{d,lab})=>`<span class="pp${d?'':' off'}" style="--t:${TILT[c.id]}"><span class="pp-u">${c.unit} · <span class="jp">${c.jp}</span></span><span class="k">${c.ko}</span><span class="pp-l">${lab}</span></span>`,
  ticket:(c,{lab,pct,tn})=>`<span class="tk-top"><span>${c.unit}</span><span class="jp">${c.jp}</span></span><span class="tk-body"><span class="k">${c.ko}</span><span class="s-bar"><i style="width:${pct}%"></i></span><span class="s-foot"><span>${lab}</span><span>연수지 ${tn}곳</span></span></span>`,
};
export function stampHtml(c){
  const ps=allPlaces(c.id),n=ps.length,d=cnt(ps),full=n>0&&d===n,tn=tripsOf(c.id).filter(t=>t.kind!=='kv'&&t.kind!=='mine'&&t.kind!=='spot').length;
  const lab=full?'<span class="done">순례 완료</span>':d+' / '+n,pct=n?Math.round(d/n*100):0;
  return (STAMP_HTML[st.sty]||STAMP_HTML.ticket)(c,{d,lab,pct,tn});
}
