import {S,log} from './shared.js';
const user=()=>S.uid?{uid:S.uid,displayName:'시험 주임',photoURL:'https://example.com/me.png'}:null;
export function getAuth(app){log('getAuth');return {get currentUser(){return user()}}}
export class GoogleAuthProvider{}
export function onAuthStateChanged(auth,cb){log('onAuthStateChanged');setTimeout(()=>cb(user()),20);return ()=>{}}
export function signInWithPopup(){log('signInWithPopup');return Promise.resolve()}
export function signInWithRedirect(){log('signInWithRedirect');return Promise.resolve()}
export function signOut(){log('signOut');return Promise.resolve()}
