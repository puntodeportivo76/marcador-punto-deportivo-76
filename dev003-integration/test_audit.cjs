const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const src=fs.readFileSync(path.join(__dirname,'audit_metrics.js'),'utf8'),results=[];
function setup(search='?audit=1'){
 const c={location:{search},URL,URLSearchParams,TextEncoder,performance,document:{querySelector:()=>({dataset:{tab:'1'}})}};
 vm.createContext(c);vm.runInContext(src,c);return c;
}
const ref={toString:()=> 'https://demo.example/pd76IntegrationV1/synthetic01/operacion/marcador'};
const snap=(v)=>({val:()=>v});
const pick=(c,kind)=>c.p76Audit.report().rows.find(x=>x.kind===kind);
async function test(name,fn){try{await fn();results.push({name,status:'PASS'})}catch(e){results.push({name,status:'FAIL',detail:String(e.stack).slice(0,600)})}}
(async()=>{
 await test('Profiling disabled returns identical SDK method',()=>{const c=setup(''),fn=()=>1;assert.equal(c.p76AuditWrap('get',fn),fn);assert.equal(c.p76Audit.enabled,false)});
 await test('Get counts request and snapshot JSON size, masks scope and never stores values',async()=>{const c=setup(),s=snap({secret:'FICTICIO_DATA_NOT_STORED'});let ret=await c.p76AuditWrap('get',async()=>s)(ref);assert.equal(ret,s);assert.equal(pick(c,'get_start').count,1);assert.equal(pick(c,'get_finish').bytes,Buffer.byteLength(JSON.stringify(s.val())));assert.equal(pick(c,'get_finish').path,'pd76IntegrationV1/<scope>/operacion/marcador');assert.ok(!JSON.stringify(c.p76Audit.report()).includes('FICTICIO_DATA_NOT_STORED'))});
 await test('Observer measures initial/update deliveries and unsubscribes exactly once in metrics',()=>{const c=setup();let receiver,callbacks=0;const stop=c.p76AuditWrap('onValue',(r,cb)=>{receiver=cb;return ()=>{}})(ref,()=>callbacks++);receiver(snap({x:1}));c.p76Audit.phase('idle');receiver(snap({x:2}));stop();stop();assert.equal(callbacks,2);assert.equal(pick(c,'snapshot_initial').count,1);assert.equal(pick(c,'snapshot_update').phase,'idle');assert.equal(pick(c,'unsubscribe').count,1)});
 await test('Transaction callbacks and retry counts preserve original return and commit status',async()=>{const c=setup();const fn=async(r,cb)=>{cb(1);return {committed:true,value:cb(2)}};const v=await c.p76AuditWrap('runTransaction',fn)(ref,x=>x+1);assert.equal(v.value,3);assert.equal(pick(c,'tx_callback_first').count,1);assert.equal(pick(c,'tx_callback_retry').count,1);assert.equal(pick(c,'tx_callback_output').count,2);assert.equal(pick(c,'runTransaction_finish').commits,1)});
 await test('Failed SDK action records error and releases pending',async()=>{const c=setup();await assert.rejects(c.p76AuditWrap('set',async()=>{throw Error('FICTITIOUS_ERROR')})(ref,{x:1}));assert.equal(pick(c,'set_finish').errors,1);assert.equal(c.p76Audit.report().pending,0);assert.ok(!JSON.stringify(c.p76Audit.report()).includes('FICTITIOUS_ERROR'))});
 await test('Root distinguishable from permitted operational path',async()=>{const c=setup();const root={toString:()=> 'https://demo.example/'};await c.p76AuditWrap('get',async()=>snap(null))(root);assert.equal(pick(c,'get_start').path,'/');assert.equal(pick(c,'get_finish').bytes,4)});
 fs.writeFileSync(path.join(__dirname,'audit_unit_results.json'),JSON.stringify({passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL').length,tests:results},null,2));console.log(JSON.stringify(results));if(results.some(x=>x.status==='FAIL'))process.exitCode=1;
})()
