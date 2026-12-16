// Roundbox Firebase implementation of the transport contract. Only this module imports Firebase.
import {firebaseConfig} from './firebase-config.mjs?v=0.1.5';
const base='https://www.gstatic.com/firebasejs/12.5.0',prefix='roundbox/experimental/v1/';
export async function createFirebaseTransport(){
 if(firebaseConfig.projectId!=='multyplayergame-12de9'||!firebaseConfig.apiKey||!firebaseConfig.appId||!firebaseConfig.databaseURL||!firebaseConfig.databaseURL.startsWith('https://')||!firebaseConfig.databaseURL.includes('multyplayergame-12de9'))throw Error('Konfigurasi Web App Firebase multyplayergame-12de9 belum lengkap. Hubungi pengelola game.');
 const [appSdk,authSdk,d]=await Promise.all([import(base+'/firebase-app.js'),import(base+'/firebase-auth.js'),import(base+'/firebase-database.js')]);
 const app=appSdk.getApps().find(a=>a.name==='roundbox-arena')||appSdk.initializeApp(firebaseConfig,'roundbox-arena'),auth=authSdk.getAuth(app),db=d.getDatabase(app);
 const pathOf=loc=>{try{return decodeURIComponent(new URL(loc.toString()).pathname).replace('/'+prefix,'')}catch{return 'database'}};
 const tagged=(op,loc,e)=>{const err=new Error(op+' '+pathOf(loc)+': '+(e?.message||e));err.code=e?.code;return err};
 const op=(name,fn)=>(loc,...args)=>Promise.resolve().then(()=>fn(loc,...args)).catch(e=>{throw tagged(name,loc,e)});
 d.goOnline(db);await auth.authStateReady();
 return {name:'firebase',disconnect:()=>d.goOffline(db),R:p=>d.ref(db,prefix+p),systemRef:p=>d.ref(db,p),push:d.push,onValue:d.onValue,onDisconnect:d.onDisconnect,serverTimestamp:d.serverTimestamp,query:d.query,limitToLast:d.limitToLast,tagged,
 set:op('WRITE',d.set),update:op('UPDATE',d.update),remove:op('DELETE',d.remove),get:op('READ',d.get),runTransaction:op('TRANSACTION',(loc,fn)=>d.runTransaction(loc,fn,{applyLocally:false})),
 async login(){await authSdk.setPersistence(auth,authSdk.browserLocalPersistence);if(auth.currentUser&&!auth.currentUser.isAnonymous)await authSdk.signOut(auth);if(!auth.currentUser)await authSdk.signInAnonymously(auth);return auth.currentUser}};
}
