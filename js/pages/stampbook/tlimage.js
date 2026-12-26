// 방문 타임라인 이미지: 화면의 방문 타임라인을 세로로 긴 그림 한 장으로 그려 저장 창을 띄운다.
// 색은 순례 카드처럼 지금 화면 모드(라이트/다크)를 따른다. 사진은 넣지 않는다.
// 👥 페어 연수 타임라인도 같은 그림을 쓴다 (opt 로 제목·요약·날짜 묶음·파일 이름을 바꾸고, 기록마다 여러 줄 lines)
// 같은 날 간 곳은 한 묶음: 날짜는 그날 첫 곳에만 적고(여러 곳이면 'N곳'도), 그날 안에서는 간격을 좁힌다
import {JA,t as tr} from '../../core/i18n.js?v=3cd7ce14';
import {COL} from '../../data/classes.js?v=3cd7ce14';
import {KIND,fmt,today,visitRows} from './model.js?v=3cd7ce14';
import {resolved,rr} from './card.js?v=3cd7ce14';
import {openDlg,saveHint,saveLink} from './ui.js?v=3cd7ce14';

const W=1080,L=72,R=W-72,LX=214,X=254,MAXH=30000;   // LX: 세로선, X: 글 시작
/* 일본어 화면: 글꼴 끝에 Noto Sans JP (한국어 글꼴엔 일본어 글자가 없어서) */
const JF=JA?',"Noto Sans JP"':'';
const F={month:'34px "Do Hyeon"'+JF,date:'38px "Do Hyeon"'+JF,name:'44px "Do Hyeon"'+JF,jp:'400 26px "Noto Sans JP"',sub:'500 26px SUIT'+JF,memo:'500 28px SUIT'+JF};

/* 너비에 맞춰 줄 나누기. 넘칠 때 줄 안에 띄어쓰기가 있으면 거기서 자른다 */
function wrap(g,text,max){
  const out=[];let line='';
  for(const ch of [...String(text)]){
    if(line&&g.measureText(line+ch).width>max){
      const sp=line.lastIndexOf(' ');
      if(sp>0&&ch!==' '){out.push(line.slice(0,sp));line=line.slice(sp+1)+ch}else{out.push(line);line=ch===' '?'':ch}
    }else line+=ch;
  }
  if(line)out.push(line);
  return out;
}

/* 너비를 넘으면 끝을 …로 */
function fit(g,text,max){let t=String(text);if(g.measureText(t).width<=max)return t;while(t&&g.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…'}
/* 기본 묶음: 달마다 */
const month=v=>v.d?tr(v.d.slice(0,4)+'년 '+Number(v.d.slice(5,7))+'월',v.d.slice(0,4)+'年'+Number(v.d.slice(5,7))+'月'):tr('날짜 없음','日付なし');

/* 1단계: 자리 잡기(높이 계산). 2단계(drawTimeline)에서 그 자리에 그린다 */
function layout(g,rows,group){
  const items=[];let y=380,last='',cut=0,lastD=null;
  const dOf=i=>rows[i]?rows[i][1].d||'':null;
  for(let i=0;i<rows.length;i++){
    const [[p,t],v]=rows[i];
    const ym=group(v),head=ym!==last?96:0;
    if(head)lastD=null;
    const d=v.d||'',first=d!==lastD,next=i+1<rows.length&&dOf(i+1)===d&&group(rows[i+1][1])===ym;   // next: 다음 곳도 같은 날 (같은 묶음 안)
    let n=0;if(first)for(let j=i;j<rows.length&&dOf(j)===d&&group(rows[j][1])===ym;j++)n++;
    lastD=d;
    g.font=F.name;const name=wrap(g,p.ko,R-X);
    g.font=F.memo;const memo=v.lines?v.lines.flatMap(s=>wrap(g,s,R-X)):v.m?wrap(g,v.m,R-X):[];
    const sub=(t.dest||'')+(t.kind?' · '+KIND[t.kind]:''),jp=p.jp&&p.jp!==p.ko?p.jp:'';   // 일본어 화면에선 이름이 이미 일본어라 같은 줄을 또 쓰지 않는다
    const h=Math.max(name.length*54+(jp?36:0)+(sub?38:0)+(memo.length?10+memo.length*40:0),first&&n>1?70:0)+(next?24:44);   // 그날 안에서는 간격을 좁게
    if(y+head+h>MAXH-160){cut=rows.length-i;break}   // 너무 길면 남은 곳 수만 적는다
    if(head){items.push({month:ym,y});y+=head;last=ym}
    items.push({p,v,name,memo,sub,jp,y,cls:(t.cls&&t.cls[0])||'hama',first,n});
    y+=h;
  }
  return {items,end:y,cut};
}

export async function drawTimeline(rows,opt={}){
  /* 웹 글꼴은 글자 묶음별로 쪼개져 있어서, 그릴 글자를 모두 미리 받아 둔다. 빠진 글자는 처음 그릴 때 다른 글꼴로 나온다. 이미지 문구를 바꾸면 여기도 같이 고칠 것 */
  const words=tr('18TRIP 스탬프북방문 타임라인곳 방문 기준첫 방문마지막 방문날짜 없음년월그 밖에곳은 이미지에 다 들어가지 않았어요팬이 만든 비공식 사이트','18TRIP スタンプブック訪問タイムラインか所訪問時点初訪問最終訪問日付なし年月ほかの画像に入りきりませんでした。ファンが作った非公式サイト');
  const sample=[...new Set([words,'0123456789.-/·・…— harusal2.github.io',opt.kicker,opt.title,opt.summary,
    ...rows.flatMap(([[p,t],v])=>[p.ko,p.jp,t.dest,t.kind?KIND[t.kind]:'',...(v.lines||[v.m||'']),(opt.group||month)(v)])].join(''))].join('');
  try{await Promise.all([...Object.values(F),'700 30px SUIT'+JF].map(f=>document.fonts.load(f,sample)));await document.fonts.ready}catch(e){}
  const m=document.createElement('canvas').getContext('2d');
  const {items,end,cut}=layout(m,rows,opt.group||month);
  const H=end+(cut?60:0)+140,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const bg=resolved('var(--bg)'),ink=resolved('var(--ink)'),mute=resolved('var(--mute)'),line=resolved('var(--line)'),lime='#c8ff46',limeInk=resolved('var(--lime-ink)');
  g.fillStyle=bg;g.fillRect(0,0,W,H);
  /* 머리: 형광 연두 띠 */
  g.fillStyle=lime;g.fillRect(0,0,W,252);
  const VIS=tr('곳 방문','か所訪問');g.font='500 32px SUIT'+JF;const uw=g.measureText(VIS).width;g.font='100px "Do Hyeon"'+JF;const nw=g.measureText(String(rows.length)).width;
  g.textAlign='left';g.fillStyle=limeInk;g.font='700 30px SUIT'+JF;g.fillText(fit(g,opt.kicker||tr('18TRIP 스탬프북','18TRIP スタンプブック'),R-L-260),L,96);
  /* 제목이 오른쪽 숫자에 닿으면 글자를 60px 까지 줄이고, 그래도 넘치는 긴 방 이름만 끝을 자른다 */
  const title=opt.title||tr('방문 타임라인','訪問タイムライン'),tw=R-L-uw-nw-48;let ts=84;
  const tf=()=>{g.font=ts+'px "Do Hyeon"'+JF};tf();while(ts>60&&g.measureText(title).width>tw){ts-=2;tf()}
  g.fillText(fit(g,title,tw),L,190);
  g.textAlign='right';g.font='500 26px SUIT'+JF;g.fillStyle='#3b4626';g.fillText(today().replace(/-/g,'.')+tr(' 기준',' 時点'),R,96);
  g.fillStyle=limeInk;g.font='500 32px SUIT'+JF;g.fillText(VIS,R,190);
  g.font='100px "Do Hyeon"'+JF;g.fillText(String(rows.length),R-uw-12,190);
  /* 요약 (방문 타임라인은 첫·마지막 방문, 페어는 기간과 멤버) */
  const dated=rows.filter(r=>r[1].d),first=dated.length?dated[dated.length-1][1].d:'',lastD=dated.length?dated[0][1].d:'';
  g.textAlign='left';g.fillStyle=mute;g.font='500 30px SUIT'+JF;
  g.fillText(fit(g,opt.summary||tr('첫 방문 ','初訪問 ')+(fmt(first)||tr('날짜 없음','日付なし'))+(lastD&&lastD!==first?tr(' · 마지막 방문 ','・最終訪問 ')+fmt(lastD):''),R-L),L,320);
  /* 세로선 (달 표시·점이 위에 덮는다) */
  const visits=items.filter(x=>!x.month);
  if(visits.length>1){g.strokeStyle=line;g.lineWidth=4;g.beginPath();g.moveTo(LX,visits[0].y+28);g.lineTo(LX,visits[visits.length-1].y+28);g.stroke()}
  for(const it of items){
    if(it.month){
      g.font=F.month;const w=g.measureText(it.month).width+40;
      g.fillStyle=lime;rr(g,L,it.y+14,w,54,27);g.fill();g.fillStyle=limeInk;g.textAlign='left';g.fillText(it.month,L+20,it.y+52);
      continue;
    }
    let y=it.y+44;
    g.textAlign='left';
    if(it.first){g.fillStyle=ink;g.font=F.date;g.fillText(it.v.d?it.v.d.slice(5).replace('-','.'):'—',L,y);
      if(it.n>1){g.fillStyle=mute;g.font=F.sub;g.fillText(tr(it.n+'곳',it.n+'か所'),L,y+36)}}
    g.fillStyle=resolved(COL[it.cls]||'var(--mute)');g.strokeStyle=bg;g.lineWidth=6;g.beginPath();g.arc(LX,it.y+28,13,0,Math.PI*2);g.fill();g.stroke();
    g.fillStyle=ink;g.font=F.name;for(const s of it.name){g.fillText(s,X,y);y+=54}
    y-=54;
    if(it.jp){y+=36;g.fillStyle=mute;g.font=F.jp;g.fillText(it.jp,X,y)}
    if(it.sub){y+=38;g.fillStyle=mute;g.font=F.sub;g.fillText(it.sub,X,y)}
    if(it.memo.length){y+=10;g.fillStyle=ink;g.font=F.memo;for(const s of it.memo){y+=40;g.fillText(s,X,y)}}
  }
  if(cut){g.fillStyle=mute;g.font='500 28px SUIT'+JF;g.textAlign='left';g.fillText(tr(`그 밖에 ${cut}곳은 이미지에 다 들어가지 않았어요.`,`ほかの${cut}か所は画像に入りきりませんでした。`),X,end+30)}
  /* 바닥 */
  g.strokeStyle=line;g.lineWidth=2;g.beginPath();g.moveTo(L,H-96);g.lineTo(R,H-96);g.stroke();
  g.fillStyle=mute;g.font='500 24px SUIT'+JF;g.textAlign='left';g.fillText('harusal2.github.io',L,H-48);
  g.textAlign='right';g.fillText(tr('팬이 만든 비공식 사이트','ファンが作った非公式サイト'),R,H-48);   // 공식 이미지로 오해받지 않게
  return cv;
}

let shown=null;   // 열려 있는 이미지 주소 (다음 이미지를 만들 때 놓아 준다)
/* opt.label: 창에 쓰는 이름, opt.file: 저장 파일 이름 (둘 다 코드에서 정한 글자만) */
export async function openImage(rows,opt={}){
  if(!rows.length)return;
  const cv=await drawTimeline(rows,opt);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
  if(shown)URL.revokeObjectURL(shown);
  const url=shown=URL.createObjectURL(blob),label=opt.label||tr('방문 타임라인','訪問タイムライン');
  openDlg(`<h3>${tr('타임라인 이미지','タイムライン画像')}</h3><p class="note">${tr(`${label}을 이미지 한 장으로 저장해요. 사진은 들어가지 않아요.`,`${label}を1枚の画像にして保存します。写真は入りません。`)}</p>${saveHint()}<div class="tlimg"><img id="tlImg" src="${url}" alt="${tr(`${label} 이미지`,`${label}の画像`)}"></div>`,
    `${saveLink(url,opt.file||'18trip-timeline.png')}<button class="btn ghost" data-close="1">${tr('닫기','閉じる')}</button>`);
}
export const openTimelineImage=()=>openImage(visitRows());
