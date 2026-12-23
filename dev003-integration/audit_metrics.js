/* Opt-in SDK-boundary audit. Values never retained; counts/JSON size are NOT network or billing. */
(function(g){'use strict';
 const enabled=typeof location!=='undefined'&&new URLSearchParams(location.search).get('audit')==='1';
 let phase='inicio',seq=0,pending=0;const rows=new Map(),started=performance.now(),enc=new TextEncoder();
 const pageTab=()=>typeof document==='undefined'?'test':document.querySelector('#p76Tabs button.active')?.dataset.tab||'overlay';
 const refPath=ref=>{try{let p=new URL(ref.toString()).pathname.replace(/^\/+|\/+$/g,'');return p.replace(/^(pd76IntegrationV1\/)[^/]+/,'$1<scope>')||'/'}catch{return '?' }};
 const bytes=value=>{try{return enc.encode(JSON.stringify(value)??'').byteLength}catch{return 0}};
 const context=ref=>({phase,tab:pageTab(),path:refPath(ref)});
 function bump(ctx,kind,{size=0,ms,error=false,committed}={}){
  if(!enabled)return;
  const key=JSON.stringify([ctx.phase,ctx.tab,ctx.path,kind]);
  if(!rows.has(key)){if(rows.size>=4096)return;rows.set(key,{...ctx,kind,count:0,bytes:0,errors:0,commits:0,aborts:0,msTotal:0,msMax:0,samples:[]})}
  const r=rows.get(key);r.count++;r.bytes+=size;r.errors+=Number(error);
  if(committed===true)r.commits++;if(committed===false)r.aborts++;
  if(Number.isFinite(ms)){r.msTotal+=ms;r.msMax=Math.max(r.msMax,ms);if(r.samples.length<2048)r.samples.push(ms)}
 }
 function wrap(op,fn){
  if(!enabled)return fn;
  return function(ref,...args){
   const ctx=context(ref),t0=performance.now();
   if(op==='onValue'){
    const cb=args[0],cancel=args[1];let first=true,closed=false;
    args[0]=function(s){bump(context(ref),first?'snapshot_initial':'snapshot_update',{size:bytes(s.val()),ms:first?performance.now()-t0:undefined});first=false;return cb.apply(this,arguments)};
    if(typeof cancel==='function')args[1]=function(){bump(context(ref),'listen_error',{error:true});return cancel.apply(this,arguments)};
    bump(ctx,'subscribe');let stop;
    try{stop=fn.apply(this,[ref,...args])}catch(e){bump(ctx,'listen_error',{error:true});throw e}
    return function(){if(!closed){closed=true;bump(context(ref),'unsubscribe')}return stop.apply(this,arguments)};
   }
   if(op==='runTransaction'){const cb=args[0];let attempt=0;args[0]=function(value){bump(ctx,++attempt===1?'tx_callback_first':'tx_callback_retry',{size:bytes(value)});const out=cb.apply(this,arguments);bump(ctx,'tx_callback_output',{size:bytes(out)});return out}}
   bump(ctx,op+'_start',{size:['set','update'].includes(op)?bytes(args[0]):0});pending++;
   let value;try{value=fn.apply(this,[ref,...args])}catch(e){pending--;bump(ctx,op+'_finish',{ms:performance.now()-t0,error:true});throw e}
   return Promise.resolve(value).then(v=>{pending--;bump(ctx,op+'_finish',{ms:performance.now()-t0,size:op==='get'?bytes(v.val()):0,committed:op==='runTransaction'?v.committed:undefined});return v},e=>{pending--;bump(ctx,op+'_finish',{ms:performance.now()-t0,error:true});throw e});
  }
 }
 const percentile=(s,p)=>{if(!s.length)return null;const a=s.slice().sort((x,y)=>x-y);return +a[Math.max(0,Math.ceil(p*a.length)-1)].toFixed(3)};
 g.p76AuditWrap=wrap;
 g.p76Audit={enabled,phase:name=>{if(typeof name!=='string'||!/^[a-zA-Z0-9 _-]{1,80}$/.test(name))throw Error('Invalid phase');phase=name;seq++;return seq},report:()=>({mode:'SDK boundary, JSON sizes, not transport or billing',phase,pending,duration_ms:Math.round(performance.now()-started),rows:[...rows.values()].map(({samples,...r})=>({...r,msTotal:+r.msTotal.toFixed(3),msMax:+r.msMax.toFixed(3),p50_ms:percentile(samples,.5),p95_ms:percentile(samples,.95),sample_count:samples.length}))})};
})(globalThis);
