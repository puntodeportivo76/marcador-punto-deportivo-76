const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const P=require('./partition.js');
const window={P76Partition:P,p76B4043Scope:'dev003int-adapter01'};
const ctx={window,location:{hostname:'127.0.0.1'},console,queueMicrotask};
vm.runInNewContext(fs.readFileSync(__dirname+'/adapter.js','utf8'),ctx);
const db={app:{options:{projectId:P.PROJECT}}},scope=P.scopePath(window.p76B4043Scope),ref=(db,path)=>({toString:()=> 'http://127.0.0.1:9000/'+path,path});
const tests=[];function check(name,fn){try{fn();tests.push({name,status:'PASS'})}catch(e){tests.push({name,status:'FAIL',detail:e.message})}}
let authDispatch;window.p76LabBindAuth({},(_,cb)=>{authDispatch=cb});const handlers=new Map();let attachCount=0,detachCount=0;
function onValue(r,cb,cancel){attachCount++;handlers.set(r.path,{cb,cancel});return ()=>{detachCount++;handlers.delete(r.path)}}
const values=[];const r=window.p76LabRef(ref,db,'marcador'),r2=window.p76LabRef(ref,db,'marcador');
let a,b;
check('Operational ref never physical root',()=>assert.equal(r.path,scope+'/operacion/marcador'));
check('Unauthenticated private listeners wait for login',()=>{a=window.p76LabOnValue(onValue,r,x=>values.push(['a',x.val()]));b=window.p76LabOnValue(onValue,r2,x=>values.push(['b',x.val()]));assert.equal(attachCount,0)});
check('Two consumers share one SDK subscription after login',()=>{authDispatch({uid:'A'});assert.equal(attachCount,1);handlers.get(r.path).cb(P.snap(3));assert.deepEqual(values,[['a',3],['b',3]])});
check('Logout tears down private subscriptions and drops cached snapshot',()=>{authDispatch(null);assert.equal(detachCount,1);assert.equal(window.p76LabMetrics().rawSubscriptions,0)});
check('New user gets fresh subscription and no previous cached delivery',()=>{authDispatch({uid:'B'});assert.equal(attachCount,2);assert.equal(values.length,2);handlers.get(r.path).cb(P.snap(5));assert.deepEqual(values.slice(2),[['a',5],['b',5]])});
check('Unsubscribe only detaches SDK after last consumer',()=>{a();assert.equal(detachCount,1);b();assert.equal(detachCount,2);assert.equal(window.p76LabMetrics().logical,0)});
check('Production project cannot create ref',()=>assert.throws(()=>window.p76LabRef(ref,{app:{options:{projectId:'puntodeportivo-76'}}},'marcador')));
(async()=>{
 try{
 const root=window.p76LabRef(ref,db);let updateArgs;
 await window.p76LabUpdate(async(r,patch)=>{updateArgs=[r.path,patch]},root,{'p76Jugadores/catalogos/test':{name:'A'},'marcador/homeScore':1});
 assert.equal(updateArgs[0],scope);assert.deepEqual(updateArgs[1],{'meta/p76Jugadores/catalogos/test':{name:'A'},'operacion/marcador/homeScore':1});
 tests.push({name:'Root multipath update translated atomically',status:'PASS'});
 }catch(e){tests.push({name:'Root multipath update translated atomically',status:'FAIL',detail:e.message})}
 try{
 const last=window.p76LabRef(ref,db,'p76Jugadores/estadisticas/old/home');let read=[];
 const s=await window.p76LabGet(async r=>{read.push(r.path);return r.path.includes('/archivo/')?P.snap({p:{two:1}}):P.snap(null)},last);
 assert.equal(s.val().p.two,1);assert.deepEqual(read,[scope+'/operacion/p76Jugadores/estadisticas/old/home',scope+'/archivo/p76Jugadores/estadisticas/old/home']);
 tests.push({name:'Archived stats fallback read',status:'PASS'});
 }catch(e){tests.push({name:'Archived stats fallback read',status:'FAIL',detail:e.message})}
 const report={mode:'simulated SDK callbacks, no network',passed:tests.filter(t=>t.status==='PASS').length,failed:tests.filter(t=>t.status==='FAIL').length,tests};fs.writeFileSync(__dirname+'/adapter_results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.failed)process.exitCode=1;
})();
