// Test-only privileged fixture access via the official Admin SDK, no embedded credentials.
// Refuses non-emulator configuration. Not bundled into the browser or deployed.
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getDatabase}=require('firebase-admin/database');
const project='demo-pd76-integration';
if(process.env.FIREBASE_DATABASE_EMULATOR_HOST!=='127.0.0.1:9000')throw Error('Loopback emulator required');
const app=initializeApp({projectId:project,databaseURL:'https://'+project+'-default-rtdb.firebaseio.com'},'fixture-admin');
const database=getDatabase(app);
const ref=p=>{if(!/^(acl|pd76IntegrationV1|pd76BaselineV1)\/dev003int-[a-z0-9-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(p))throw Error('Fixture path only');return database.ref(p)};
const api={put:async(p,v)=>ref(p).set(v),get:async p=>(await ref(p).get()).val(),update:async(p,v)=>ref(p).update(v),close:()=>deleteApp(app)};
module.exports=api;
if(require.main===module){
 (async()=>{for await(const line of require('node:readline').createInterface({input:process.stdin})){
  try{const {op,path,value}=JSON.parse(line);if(!['get','update'].includes(op))throw Error('Fixture operation only');const result=await api[op](path,value);console.log(JSON.stringify({ok:true,value:result??null}));}
  catch(e){console.log(JSON.stringify({ok:false,error:String(e.message)}));}
 }await api.close()})().catch(()=>process.exitCode=1);
}
