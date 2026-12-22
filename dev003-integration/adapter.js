/* Shared SDK adapter. This build only permits Firebase Emulator Suite on loopback. */
(()=>{'use strict';
 const P=window.P76Partition, scope=window.p76B4043Scope;const base=P.scopePath(scope);
 if(!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Este candidato requiere emuladores locales');
 const ROOTS=new WeakMap();let authUid=null;const slots=new Map();let rawSubscriptions=0,peak=0,logical=0,deliveries=0,authEpoch=0;const counts={};
 function check(db){if(db.app.options.projectId!==P.PROJECT)throw Error('Proyecto no permitido')}
 const full=(sdk,db,path)=>{check(db);return sdk(db,path)};
 window.p76LabRef=(sdk,db,path='')=>{const k=String(path||'').replace(/^\/+|\/+$/g,'');if(k==='.info/connected'||k==='.info/serverTimeOffset')return full(sdk,db,k);const r=full(sdk,db,base+'/'+P.locationFor(k));ROOTS.set(r,{sdk,db,k});return r};
 function metadata(r){const x=ROOTS.get(r);if(!x)throw Error('Referencia sin registro');return x}
 window.p76LabGet=(get,r)=>{const {sdk,db,k}=metadata(r);const archived=P.archiveFor(k);if(!archived)return get(r);return (async()=>{const hot=await get(r);if(hot.exists()&&k.split('/').length>2)return hot;const cold=await get(full(sdk,db,base+'/'+archived));if(k.split('/').length===2)return P.snap({...cold.val(),...hot.val()});return hot.exists()?hot:cold})()};
 window.p76LabUpdate=(update,r,values)=>{const {sdk,db,k}=metadata(r);return k?update(r,values):update(full(sdk,db,base),P.mapUpdate(values))};
 // SDK transactions can first call with a null cache even if server data exists.
 // Offer null only on that first empty snapshot so the server can retry with authoritative data.
 // Never report a missing node as a successful business operation.
 window.p76LabTx=async(run,r,callback,options)=>{const result=await run(r,value=>{const next=callback(value);return value===null&&next===undefined?null:next},options);return result.snapshot.exists()?result:{...result,committed:false}};
 // Prepare/close are the only cross-partition transactions; ordinary scoring/fouls stay under operacion.
 window.p76LabColdTx=async(run,sdk,db,callback,options)=>{const result=await run(full(sdk,db,base),raw=>{const old=P.join(raw);const next=callback(old);if(next===undefined||next===null)return next;return P.split(next)},options);return {...result,snapshot:P.snap(P.join(result.snapshot.val()))}};
 const safeCall=(fn,value)=>{try{fn?.(value)}catch(error){console.error('PD76 listener callback',error)}};
 const keyFor=r=>r.toString();
 function detach(slot){const stop=slot.stop;slot.stop=null;slot.snapshot=null;slot.version++;if(stop){rawSubscriptions--;stop()}}
 function attach(slot){if(slot.stop||(!slot.info&&!authUid)||slot.subs.size===0)return;
  const epoch=authEpoch,version=++slot.version;let synced=false;const seen=()=>slot.version===version&&(slot.info||authEpoch===epoch);rawSubscriptions++;peak=Math.max(peak,rawSubscriptions);
  try{const stop=slot.fn(slot.r,snap=>{if(!seen())return;slot.snapshot=snap;slot.serial++;if(slot.info&&slot.key.includes('/connected'))window.p76LabOnline=snap.val()===true;deliveries++;counts[slot.key]=(counts[slot.key]||0)+1;for(const sub of [...slot.subs])if(slot.subs.has(sub))safeCall(sub.cb,snap)},err=>{if(!seen())return;slot.version++;slot.snapshot=null;if(slot.stop){slot.stop=null;rawSubscriptions--}else{synced=true;rawSubscriptions--};for(const sub of [...slot.subs])safeCall(sub.cancel,err)});if(!synced)slot.stop=stop;else stop()}catch(error){rawSubscriptions--;slot.version++;for(const sub of [...slot.subs])safeCall(sub.cancel,error)}
 }
 window.p76LabOnValue=(fn,r,cb,cancel,opts)=>{
  if(opts!==undefined||typeof cb!=='function')throw Error('Suscripción no admitida');const key=keyFor(r);let slot=slots.get(key);if(!slot){slot={key,r,fn,subs:new Set(),stop:null,snapshot:null,version:0,serial:0,info:key.includes('/.info/')};slots.set(key,slot)}
  const sub={cb,cancel};slot.subs.add(sub);logical++;if(slot.snapshot){const serial=slot.serial,snap=slot.snapshot,epoch=authEpoch;queueMicrotask(()=>{if(slot.subs.has(sub)&&slot.serial===serial&&(slot.info||epoch===authEpoch)&&slot.snapshot===snap)safeCall(cb,snap)})}attach(slot);
  let done=false;return ()=>{if(done)return;done=true;slot.subs.delete(sub);logical--;if(!slot.subs.size){detach(slot);slots.delete(key)}};
 };
 window.p76LabBindAuth=(auth,onAuthStateChanged)=>onAuthStateChanged(auth,user=>{const uid=user?.uid||null;if(uid===authUid)return;authEpoch++;for(const s of slots.values())if(!s.info)detach(s);authUid=uid;for(const s of slots.values())attach(s)});
 window.p76LabMetrics=()=>({logical,rawSubscriptions,peak,deliveries,paths:[...slots.values()].map(s=>({path:s.key.replace(/^https?:\/\/[^/]+/,'').split('?')[0],logical:s.subs.size,active:!!s.stop})),counts:{...counts}});
})();
