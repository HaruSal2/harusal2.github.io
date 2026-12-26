// 다섯 반(아침·낮·저녁·밤·요코하마/기타)과 멤버, 반 색
import {JA} from '../core/i18n.js?v=3cd7ce14';
import {KO_NAME,KO_OTHER} from './names.js?v=3cd7ce14';

/* ko: 화면에 크게 쓰는 반 이름 (일본어 화면에선 일본어 반 이름), jp: 일본어 반 이름 */
const KO_JA={asa:'朝班',hiru:'昼班',yu:'夕班',yoru:'夜班',hama:'横浜・その他'};
export const CLS=[
{id:'asa',ko:'아침반',jp:'朝班',unit:'R1ze',members:['西園練牙','大黒可不可','叢雲添','神名雪風','鹿礼光']},
{id:'hiru',ko:'낮반',jp:'昼班',unit:'Day2',members:['五十竹あく太','衣川季肋','斜木七基','輝矢宗氏','久楽間潮']},
{id:'yu',ko:'저녁반',jp:'夕班',unit:'Ev3ns',members:['北片來人','畔川幾成','夏焼千弥','木ノ内太緒','百目鬼潜']},
{id:'yoru',ko:'밤반',jp:'夜班',unit:'L4mps',members:['蜂乃屋凪','白光糖衣','白光琉衣','棗夜鷹','夜半子タろ']},
{id:'hama',ko:'요코하마·기타',jp:'HAMA',unit:'HAMA',members:[]}].map(c=>JA?{...c,ko:KO_JA[c.id]}:c);
/* 멤버 이름을 화면에 쓸 때: 한국어 화면은 한국어 위키 표기(names.js), 일본어 화면은 공식 일본어 이름. members 안은 일본어 이름 그대로 둔다(짝 맞추기용) */
export const nameOf=m=>JA?m:(KO_NAME[m]||KO_OTHER[m]||m);
/* 반 색 (base.css 토큰). COL: 칠하는 색, CT: 그 색으로 쓰는 글자·선, CO: 칠한 색 위 글자 */
export const COL={asa:'var(--asa)',hiru:'var(--hiru)',yu:'var(--yu)',yoru:'var(--yoru)',hama:'var(--hama)'};
export const CT={asa:'var(--asa-t)',hiru:'var(--hiru-t)',yu:'var(--yu-t)',yoru:'var(--yoru-t)',hama:'var(--hama)'};
export const CO={asa:'var(--asa-on)',hiru:'var(--hiru-on)',yu:'var(--yu-on)',yoru:'var(--yoru-on)',hama:'var(--on)'};
/* 요소 style 에 넣는 세 색 한 벌 */
export const clsVars=id=>`--c:${COL[id]};--ct:${CT[id]};--co:${CO[id]}`;
