// 순례 카드: 캔버스에 요약 이미지를 그리고, 공유 창을 띄움
import {$} from '../../core/dom.js';
import {CLS,COL,CO,CT} from '../../data/classes.js';
import {allPlaces,cnt,every,today,tripsOf} from './model.js';
import {ICON,TILT} from './stamps.js';
import {STY,st} from './state.js';
import {openDlg} from './ui.js';

/* CSS 변수 색을 캔버스에서 쓸 수 있게 실제 색 값으로 바꾸기 */
export function resolved(v){const e=document.createElement('i');e.style.color=v;document.body.appendChild(e);const c=getComputedStyle(e).color;e.remove();return c}
/* 순례 카드의 도장: 화면의 도장 3종(승차권·우표·여권 도장)과 같은 모양으로 그림 */
export function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
export function cardLab(g,x,y,full,txt,align,col,font){
  g.textAlign=align;g.font=font;
  if(!full){g.fillStyle=col;g.fillText(txt,x,y);return}
  const t='순례 완료',w=g.measureText(t).width+32,lx=align==='left'?x:align==='right'?x-w:x-w/2;
  g.fillStyle='#c8ff46';rr(g,lx,y-34,w,46,23);g.fill();g.fillStyle=resolved('var(--lime-ink)');g.textAlign='left';g.fillText(t,lx+16,y);
}
/* 도장 모양별 카드 그림 (Strategy). 화면 쪽 짝은 stamps.js 의 STAMP_HTML */
const STAMP_DRAW={
  postage(g,c,{x,y,w,h,bgc,full,col,ct,ink,tint,soft,lab,cx}){
    const p=14,step=28;g.fillStyle=col;g.fillRect(x,y,w,h);g.fillStyle=bgc;
    for(let i=x;i<=x+w;i+=step){g.beginPath();g.arc(i,y,9,0,7);g.arc(i,y+h,9,0,7);g.fill()}
    for(let j=y;j<=y+h;j+=step){g.beginPath();g.arc(x,j,9,0,7);g.arc(x+w,j,9,0,7);g.fill()}
    g.fillStyle=tint;g.fillRect(x+p,y+p,w-2*p,h-2*p);g.strokeStyle=soft;g.lineWidth=2;g.strokeRect(x+p,y+p,w-2*p,h-2*p);
    g.save();g.translate(cx-54,y+34);g.scale(4.5,4.5);g.strokeStyle=ct;g.lineWidth=1.6;g.lineCap='round';g.lineJoin='round';g.stroke(new Path2D(ICON[c.id]));g.restore();
    g.fillStyle=ink;g.textAlign='center';g.font='76px "Do Hyeon"';g.fillText(c.ko,cx,y+h-92);
    g.font='700 28px SUIT';g.fillStyle=ct;g.textAlign='left';g.fillText(c.unit,x+p+20,y+h-p-24);
    cardLab(g,x+w-p-20,y+h-p-24,full,lab,'right',ct,'700 28px SUIT');
  },
  passport(g,c,{y,w,h,k,full,ct:col,lab,cx}){   // 여권 도장은 잉크라 글자용 진한 색(ct)으로
    const deg=parseFloat(TILT[c.id])||0,bw=w-60,bh=h-70;
    g.translate(cx,y+h/2);g.rotate(deg*Math.PI/180);if(!k)g.globalAlpha=.65;
    g.strokeStyle=col;g.lineWidth=6;rr(g,-bw/2,-bh/2,bw,bh,24);g.stroke();g.lineWidth=2;rr(g,-bw/2-10,-bh/2-10,bw+20,bh+20,32);g.stroke();
    g.fillStyle=col;g.textAlign='center';g.font='700 28px SUIT';const ut=c.unit+' · ';const jw=(g.font='700 28px "Noto Sans JP"',g.measureText(c.jp).width);g.font='700 28px SUIT';const uw=g.measureText(ut).width;
    g.textAlign='left';g.fillText(ut,-(uw+jw)/2,-bh/2+56);g.font='700 28px "Noto Sans JP"';g.fillText(c.jp,-(uw+jw)/2+uw,-bh/2+56);
    g.setLineDash([6,6]);g.lineWidth=2;g.beginPath();g.moveTo(-bw/2+30,-bh/2+76);g.lineTo(bw/2-30,-bh/2+76);g.stroke();g.setLineDash([]);
    g.textAlign='center';g.font='92px "Do Hyeon"';g.fillText(c.ko,0,40);
    cardLab(g,0,bh/2-34,full,lab,'center',col,'700 32px SUIT');
  },
  ticket(g,c,{x,y,w,h,bgc,n,k,full,tn,col,ink,mute,co:on,tint,soft,trk,lab}){
    const top=84,r=28,body=y+top;
    g.fillStyle=tint;rr(g,x,y,w,h,r);g.fill();
    g.save();rr(g,x,y,w,h,r);g.clip();g.fillStyle=col;g.fillRect(x,y,w,top);g.restore();
    g.fillStyle=on;g.font='700 30px SUIT';g.textAlign='left';g.fillText(c.unit,x+28,y+54);g.font='700 30px "Noto Sans JP"';g.textAlign='right';g.fillText(c.jp,x+w-28,y+54);
    g.strokeStyle=soft;g.lineWidth=3;g.setLineDash([12,8]);g.beginPath();g.moveTo(x+22,body);g.lineTo(x+w-22,body);g.stroke();g.setLineDash([]);
    g.fillStyle=bgc;g.beginPath();g.arc(x,body,16,0,7);g.arc(x+w,body,16,0,7);g.fill();
    g.fillStyle=ink;g.textAlign='left';g.font='88px "Do Hyeon"';g.fillText(c.ko,x+28,body+116);
    const by=body+152,bwid=w-56;g.fillStyle=trk;rr(g,x+28,by,bwid,12,6);g.fill();if(k){g.fillStyle=col;rr(g,x+28,by,Math.max(12,bwid*k/n),12,6);g.fill()}
    cardLab(g,x+28,by+58,full,lab,'left',mute,'500 28px SUIT');
    g.fillStyle=mute;g.font='500 28px SUIT';g.textAlign='right';g.fillText('연수지 '+tn+'곳',x+w-28,by+58);
  },
};
export function drawStamp(g,style,c,x,y,w,h,bgc){
  const ps=allPlaces(c.id),n=ps.length,k=cnt(ps),full=n>0&&k===n,tn=tripsOf(c.id).filter(t=>t.kind!=='kv'&&t.kind!=='mine'&&t.kind!=='spot').length;
  const col=resolved(COL[c.id]),ct=resolved(CT[c.id]),co=resolved(CO[c.id]),ink=resolved('var(--ink)'),mute=resolved('var(--mute)');
  const tint=resolved(`color-mix(in srgb,${COL[c.id]} 9%,var(--bg))`),soft=resolved(`color-mix(in srgb,${COL[c.id]} 45%,var(--bg))`),trk=resolved(`color-mix(in srgb,${COL[c.id]} 20%,var(--bg))`);
  const lab=k+' / '+n,cx=x+w/2;
  g.save();
  (STAMP_DRAW[style]||STAMP_DRAW.ticket)(g,c,{x,y,w,h,bgc,n,k,full,tn,col,ct,co,ink,mute,tint,soft,trk,lab,cx});
  g.restore();
}
/* 카드 위쪽 요약: 왼쪽 원형 게이지에 달성률, 오른쪽에 '지금까지 찍은 도장 N / 전체곳' */
function drawGauge(g,d,n,ink,mute){
  const pct=d>=n?100:d?Math.min(99,Math.max(1,Math.round(d/n*100))):0;   // 하나라도 찍었으면 1%부터, 다 찍기 전엔 99%까지
  const x=168,y=366,r=86,tx=x+r+64;
  g.save();
  g.lineCap='round';g.lineWidth=28;
  g.strokeStyle=resolved('color-mix(in srgb,#c8ff46 28%,var(--line))');g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();
  if(d){g.strokeStyle='#c8ff46';g.beginPath();g.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,d/n));g.stroke()}
  g.textAlign='center';g.fillStyle=ink;g.font=(pct===100?'50px':'60px')+' "Do Hyeon"';g.fillText(pct+'%',x,y+(pct===100?17:20));
  g.textAlign='left';g.fillStyle=mute;g.font='500 32px SUIT';g.fillText('지금까지 찍은 도장',tx,318);
  g.fillStyle=ink;g.font='124px "Do Hyeon"';g.fillText(String(d),tx,432);
  const w=g.measureText(String(d)).width;
  g.fillStyle=mute;g.font='60px "Do Hyeon"';g.fillText('/ '+n+'곳',tx+w+16,432);
  g.restore();
}
export async function makeCard(style){
  try{await Promise.all(['72px "Do Hyeon"','500 34px SUIT','700 28px SUIT','700 28px "Noto Sans JP"'].map(f=>document.fonts.load(f,'가朝')));await document.fonts.ready}catch(e){}
  const W=1080,H=1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const bg=resolved('var(--bg)'),ink=resolved('var(--ink)'),mute=resolved('var(--mute)');
  g.fillStyle=bg;g.fillRect(0,0,W,H);
  g.fillStyle='#c8ff46';g.fillRect(0,0,W,236);g.fillStyle=resolved('var(--lime-ink)');g.font='72px "Do Hyeon"';g.fillText('18TRIP 스탬프북',72,140);
  const ev=every(),d=cnt(ev);
  g.font='500 34px SUIT';g.fillStyle='#3b4626';g.fillText(today().replace(/-/g,'.')+' 기준',72,196);
  drawGauge(g,d,ev.length,ink,mute);
  CLS.slice(0,4).forEach((c,i)=>drawStamp(g,STY.includes(style)?style:'ticket',c,72+(i%2)*496,488+Math.floor(i/2)*376,440,330,bg));
  const hp=allPlaces('hama');g.textAlign='left';g.fillStyle=ink;g.font='500 34px SUIT';g.fillText('요코하마·기타 성지 '+cnt(hp)+' / '+hp.length,72,1290);
  g.textAlign='right';g.fillStyle=mute;g.font='500 26px SUIT';g.fillText('팬이 만든 비공식 사이트',W-72,1290);   // 공식 이미지로 오해받지 않게
  return cv;
}
export function shareText(){const ev=every();return `18TRIP 연수지 순례 ${cnt(ev)}/${ev.length}곳 방문! `+CLS.slice(0,4).map(c=>{const p=allPlaces(c.id);return c.unit+' '+cnt(p)+'/'+p.length}).join(' · ')+' #エイトリ #18TRIP'}
export const CSTY=[['ticket','승차권'],['postage','우표'],['passport','여권 도장']];
let cardSty=null;
export async function openCard(){
  if(!cardSty){try{cardSty=localStorage.getItem('18trip-card-style')}catch(e){}if(!STY.includes(cardSty))cardSty=st.sty}
  const cv=await makeCard(cardSty),url=cv.toDataURL('image/png');
  openDlg(`<h3>순례 카드</h3><p class="note">X나 SNS에 올릴 수 있는 이미지입니다. 도장 모양을 골라서 저장할 수 있어요.</p><div class="sty card-sty" role="group" aria-label="카드 도장 모양">도장 모양${CSTY.map(([k,l])=>`<button type="button" data-csty="${k}" aria-pressed="${k===cardSty}">${l}</button>`).join('')}</div><img id="cardImg" src="${url}" alt="순례 기록 요약 카드">`,
   `<a class="btn" id="cardDl" href="${url}" download="18trip-stampbook.png">이미지 저장</a><button class="btn ghost" data-copy="1">문구 복사</button><a class="btn ghost" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText())}" target="_blank" rel="noopener">X에 올리기</a><button class="btn ghost" data-close="1">닫기</button>`);
  $('dlg').dataset.png=url;
}
export async function setCardSty(v){
  if(!STY.includes(v)||v===cardSty)return;cardSty=v;try{localStorage.setItem('18trip-card-style',v)}catch(e){}
  document.querySelectorAll('[data-csty]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.csty===v));
  const cv=await makeCard(v),url=cv.toDataURL('image/png');if(cardSty!==v)return;
  const im=$('cardImg'),dl=$('cardDl');if(im)im.src=url;if(dl)dl.href=url;$('dlg').dataset.png=url;
}
