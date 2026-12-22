// Exercise exact B4.08.2A transaction bridge and its pure helpers in a
// synthetic compare-and-swap store. No requests to Firebase or production.
const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(process.argv[2],'utf8');
function section(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+a.length);if(i<0||j<0)throw Error('source anchors missing');return src.slice(i,j);}
const code=[
 section('window.p76SetLastPlay=function(game,entry,at){','window.p76PlayLabels='),
 section('function mainClockMs(game,now=clockNow()){','function pauseAllPatch('),
 section('const periodKey=current=>','function periodOperation('),
 section('function basketPatch(game,side,points,now){','async function writeBaskets('),
 section('window.p76FastPoint=async job=>{','function applyFastAndOne('),
 'window.p76Timing={periodKey};window.p76MainClock={remaining:mainClockMs};'
].join('\n');
const NOW=1797930000000, MATCH='test-match',OP='operator-1';
const clone=x=>x===undefined?null:structuredClone(x);
let root,revision=0,commits=0,calls=0,retries=0;
const snap=v=>({val:()=>clone(v),exists:()=>v!=null,child:path=>snap(path.split('/').filter(Boolean).reduce((a,k)=>a?.[k],v))});
const ctx={window:{},authUser:{uid:OP},db:{},ref:(_db,path='')=>({path}),clockNow:()=>NOW,
 runTransaction:async(ref,callback)=>{
  calls++;
  if(ref.path!=='')throw Error('unexpected mock ref');
  for(let i=0;i<100;i++){
   const prev=revision,obj=callback(clone(root));retries++;
   if(obj===undefined)return {committed:false,snapshot:snap(root)};
   await new Promise(res=>setImmediate(res));
   if(prev!==revision)continue;
   root=clone(obj);revision++;commits++;return{committed:true,snapshot:snap(root)};
  }throw Error('CAS retries exceeded')
 }
};
vm.runInNewContext(code,ctx);
function reset(extra={}){
 root={marcador:{p76PeriodMatchId:MATCH,q:4,homeScore:0,awayScore:0,clockRunning:false,clockRemainingMs:100000,shotClockRunning:false,shotClockRemainingMs:24000,...extra},
  p76Jugadores:{partidoActual:{id:MATCH,started:true},nominas:{[MATCH]:{home:{players:[{id:'p1'},{id:'p2'},{id:'p5'}]},away:{players:[{id:'p3'}]}}},estadisticas:{[MATCH]:{home:{p5:{fouls:5}}}}},
  p76Equipos:{catalogo:{irrelevant:'x'.repeat(10240)}}};
 revision=0;commits=0;calls=0;retries=0;ctx.authUser={uid:OP};
}
function job(eventId='evt',points=2,playerId='p1',side='home',opts={}){return {eventId,points,side,player:{playerId,dorsal:'01',context:{id:MATCH,period:'Q4',operator:OP,at:NOW,...opts}}}}
const score=()=>[root.marcador.homeScore,root.marcador.awayScore];
const events=side=>root.p76Jugadores.estadisticas[MATCH][side]?.__team?.scoreEvents??{};
const pass=(a,msg='assertion')=>{if(!a)throw Error(msg)};
const tests=[];
async function test(name,fn){reset();try{await fn();tests.push({name,status:'PASS'})}catch(e){tests.push({name,status:'FAIL',detail:e.message})}}
(async()=>{
 await test('01 canasta y recibo atómicos',async()=>{pass(await ctx.window.p76FastPoint(job()));pass(score()[0]===2&&events('home').evt.points===2&&root.marcador.p76ScoreReceipts.evt.synced===true&&root.p76Jugadores.estadisticas[MATCH].home.p1.two===1)});
 await test('02 puntos ambos equipos',async()=>{for(const j of [job('a',1),job('b',2),job('c',3,'p2'),job('d',2,'p3','away')])pass(await ctx.window.p76FastPoint(j));pass(score()[0]===6&&score()[1]===2)});
 await test('03 reintento idéntico no duplica',async()=>{const j=job();pass(await ctx.window.p76FastPoint(j));pass(await ctx.window.p76FastPoint(j));pass(score()[0]===2&&Object.keys(events('home')).length===1&&commits===1)});
 await test('04 mismo ID distinto puntaje no confirma',async()=>{pass(await ctx.window.p76FastPoint(job()));pass(!(await ctx.window.p76FastPoint(job('evt',3))));pass(score()[0]===2&&commits===1)});
 await test('05 mismo ID distinto operador no confirma',async()=>{pass(await ctx.window.p76FastPoint(job()));ctx.authUser={uid:'otro'};pass(!(await ctx.window.p76FastPoint(job('evt',2,'p1','home',{operator:'otro'}))));pass(score()[0]===2)});
 await test('06 operador no autenticado no modifica',async()=>{ctx.authUser=null;pass(!(await ctx.window.p76FastPoint(job())));pass(calls===0&&score()[0]===0)});
 await test('07 periodo incorrecto no modifica',async()=>{pass(!(await ctx.window.p76FastPoint(job('evt',2,'p1','home',{period:'Q3'}))));pass(commits===0)});
 await test('08 partido incorrecto no modifica',async()=>{pass(!(await ctx.window.p76FastPoint(job('evt',2,'p1','home',{id:'otro'}))));pass(commits===0)});
 await test('09 jugador no habilitado no modifica',async()=>{pass(!(await ctx.window.p76FastPoint(job('evt',2,'no-existe'))));pass(commits===0)});
 await test('10 jugador excluido cinco faltas no modifica',async()=>{pass(!(await ctx.window.p76FastPoint(job('evt',2,'p5'))));pass(commits===0)});
 await test('11 partido cerrado no modifica',async()=>{root.marcador.p76PeriodClosed=true;pass(!(await ctx.window.p76FastPoint(job())));pass(commits===0)});
 await test('12 recibo huérfano no repite',async()=>{root.marcador.p76ScoreReceipts={evt:{side:'home',points:2,synced:true}};pass(!(await ctx.window.p76FastPoint(job())));pass(commits===0)});
 await test('13 evento huérfano no repite',async()=>{root.p76Jugadores.estadisticas[MATCH].home.__team={scoreEvents:{evt:{side:'home',points:2,operator:OP,playerId:'p1',period:'Q4'}}};pass(!(await ctx.window.p76FastPoint(job())));pass(commits===0)});
 await test('14 diez solicitudes simultáneas',async()=>{const a=await Promise.all(Array.from({length:10},(_,i)=>ctx.window.p76FastPoint(job('e'+i))));pass(a.every(Boolean)&&score()[0]===20&&Object.keys(events('home')).length===10)});
 await test('15 doble clic concurrente mismo ID',async()=>{const a=await Promise.all([ctx.window.p76FastPoint(job()),ctx.window.p76FastPoint(job())]);pass(a.every(Boolean)&&score()[0]===2&&commits===1)});
 await test('16 canasta últimos 2 minutos Q4 detiene relojes',async()=>{root.marcador.clockRunning=true;root.marcador.clockEndAt=NOW+90000;root.marcador.shotClockRunning=true;root.marcador.shotClockEndAt=NOW+14000;pass(await ctx.window.p76FastPoint(job()));pass(root.marcador.clockRunning===false&&root.marcador.shotClockRunning===false&&root.marcador.clockRemainingMs===90000)});
 await test('17 recibo incoherente con evento no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));root.marcador.p76ScoreReceipts.evt.points=3;const confirmed=await ctx.window.p76FastPoint(job());pass(!confirmed,'Confirma un recibo de 3 puntos para un evento de 2 puntos; debería bloquear y conciliar');});
 await test('18 recibo con otro lado no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));root.marcador.p76ScoreReceipts.evt.side='away';const confirmed=await ctx.window.p76FastPoint(job());pass(!confirmed,'Confirma un recibo cuyo lado no coincide con el evento');});
 await test('19 recibo con reloj distinto no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));root.marcador.p76ScoreReceipts.evt.clockMs=1;pass(!(await ctx.window.p76FastPoint(job())),'Confirma recibo cuyo reloj no coincide con evento');});
 await test('20 recibo con resultado distinto no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));root.marcador.p76ScoreReceipts.evt.score='99–99';pass(!(await ctx.window.p76FastPoint(job())),'Confirma recibo cuyo marcador no coincide con evento');});
 await test('21 recibo de otro periodo no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));root.marcador.p76ScoreReceipts.evt.period='Q3';pass(!(await ctx.window.p76FastPoint(job())));});
 await test('22 evento almacenado con otro lado no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));events('home').evt.side='away';pass(!(await ctx.window.p76FastPoint(job())));});
 await test('23 ambos registros sin reloj no deben confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));delete events('home').evt.clockMs;delete root.marcador.p76ScoreReceipts.evt.clockMs;pass(!(await ctx.window.p76FastPoint(job())));});
 await test('24 ambos registros sin marcador no deben confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));delete events('home').evt.score;delete root.marcador.p76ScoreReceipts.evt.score;pass(!(await ctx.window.p76FastPoint(job())));});
 await test('25 reloj negativo coincidente no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));events('home').evt.clockMs=-1;root.marcador.p76ScoreReceipts.evt.clockMs=-1;pass(!(await ctx.window.p76FastPoint(job())));});
 await test('26 marcador no canónico coincidente no debe confirmar',async()=>{pass(await ctx.window.p76FastPoint(job()));events('home').evt.score='invalido';root.marcador.p76ScoreReceipts.evt.score='invalido';pass(!(await ctx.window.p76FastPoint(job())));});
 const report={mode:'OFFLINE CAS in-memory; no Firebase SDK/network, no Selenium',source:process.argv[2],tests,passed:tests.filter(t=>t.status==='PASS').length,failed:tests.filter(t=>t.status==='FAIL').length};
 fs.writeFileSync('dev003-ui/tests/registration_result.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));if(report.failed)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=2})
