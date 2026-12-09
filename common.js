// 임시: 배포 직전에 받은 옛 HTML(캐시 최대 10분)이 옛 파일 이름을 찾아도 깨지지 않게 둔 연결 파일. 배포 후 지워도 됨
export * from './js/core/dom.js';
export * from './js/core/format.js';
export * from './js/core/ui.js';
export * from './js/core/image.js';
export {connect} from './js/core/firebase.js';
export * from './js/features/likes.js';
export * from './js/features/icons.js';
