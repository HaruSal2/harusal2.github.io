// 세계 지도(등장방형 투영) 좌표 도구. 자유 우편함과 연수지 제보함이 같이 쓴다
import {WORLD} from '../data/maps/world.js?v=3cd7ce14';

const VB=WORLD.viewBox.split(' ').map(Number);
export const WORLD_W=VB[2],WORLD_H=VB[3];
const K=WORLD.k,TOP=WORLD.latTop;
/* 경도·위도 ↔ 지도 좌표 (위도는 지도에 그린 범위 안으로 맞춤) */
export const toXY=(lon,lat)=>[(lon+180)*K,(TOP-lat)*K];
export const toLL=(x,y)=>[Math.max(-180,Math.min(180,x/K-180)),Math.max(-58,Math.min(84,TOP-y/K))];
/* 30도 간격 격자선 */
export function graticule(){
  const g=[];
  for(let lon=-150;lon<=150;lon+=30){const x=(lon+180)*K;g.push(`M${x} 0V${WORLD_H}`)}
  for(let lat=60;lat>=-30;lat-=30){const y=(TOP-lat)*K;g.push(`M0 ${y}H${WORLD_W}`)}
  return g.join('');
}
/* 누른 자리를 지도 좌표로 */
export function svgPoint(svg,e){const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(svg.getScreenCTM().inverse())}
