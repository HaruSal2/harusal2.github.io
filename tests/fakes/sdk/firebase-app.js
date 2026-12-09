import {log} from './shared.js';
export function initializeApp(cfg){log('initializeApp',cfg.projectId||'');return {name:'app'}}
