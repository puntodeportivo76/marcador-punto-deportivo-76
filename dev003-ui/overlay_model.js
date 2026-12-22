// PD76 overlay model. Functions are shared between the test control and read-only overlay.
// Only aggregate data is exported, never player-level records.
function p76OverlayMetric(team,period=null){
 if(!team||typeof team!=='object')return null;
 const rows=Object.entries(team).sort(([a],[b])=>a==='__team'?-1:b==='__team'?1:0);
 const collect=key=>{
  const list=new Map();
  for(const [,row] of rows)for(const [id,event] of Object.entries(row?.[key]||{}))
   if(!list.has(id)&&event&&typeof event==='object')list.set(id,event);
  return [...list.values()].filter(e=>!e.voidedAt&&(!period||p76OverlayPeriodKey(e.period,e.overtime)===period));
 };
 const scores=collect('scoreEvents'),plays=collect('playEvents');
 const points=scores.reduce((n,e)=>n+(Number.isFinite(Number(e.points))?Number(e.points):0),0);
 const made=scores.filter(e=>[2,3].includes(Number(e.points))).length;
 const miss=plays.filter(e=>['twoMiss','threeMiss'].includes(e.kind)).length;
 const count=(...k)=>plays.filter(e=>k.includes(e.kind)).length;
 return {points,fgPct:made+miss?Math.round(100*made/(made+miss)):null,reb:count('orb','drb'),ast:count('ast'),stl:count('stl'),tov:count('tov'),hasEvents:scores.length+plays.length>0};
}
function p76OverlayPeriodKey(q,extra=1){
 if(q==='EX')return 'OT'+Math.max(1,Number(extra)||1);
 if(/^OT\d*$/.test(String(q)))return q==='OT'?'OT1':String(q);
 if(/^Q[1-4]$/.test(String(q)))return String(q);
 return /^\d$/.test(String(q))?'Q'+q:'';
}
function p76OverlayNumber(n){return Math.max(0,Math.floor(Number.isFinite(Number(n))?Number(n):0))}
function p76OverlayClock(ms){const n=Math.max(0,Math.ceil(Number(ms)||0));const s=Math.ceil(n/1000);return Math.floor(s/60).toString().padStart(2,'0')+':'+(s%60).toString().padStart(2,'0')}
function p76OverlayRemaining(game,now,shot=false){
 const field=shot?'shotClock':'clock';
 if(game[field+'Running']&&(!shot||game.clockRunning)&&Number(game[field+'EndAt'])>0)return Math.max(0,Number(game[field+'EndAt'])-now);
 return Math.max(0,Number(game[field+'RemainingMs']??Number(game[field+'Seconds']??(shot?24:600))*1000)||0);
}
function p76OverlayView(game,teams,vista,now){
 const final=game.p76ClearedAfterFinish===true?game.p76PublicResult:null;
 const timeout=Number(game.timeoutEndAt)>now&&['home','away'].includes(game.timeoutTeam);
 const modes=['marcador','presentacion','minuto','periodo','descanso','cierre','inicio','oculto'];
 let mode=modes.includes(vista)?vista:'marcador';
 if(vista==='auto'){
  if(final)mode='cierre';
  else if(game.finalOverlay?.visible===true)mode='cierre';
  else if(teams.visible===true)mode='presentacion';
  else if(timeout)mode='minuto';
  else if(game.breakActive)mode=Number(game.breakAfterPeriod)===2?'descanso':'periodo';
  else if(game.p76PeriodClosed)mode='periodo';
  else if(game.scoreboardVisible===false)mode='oculto';
 }
 const result=final||(mode==='cierre'&&game.finalOverlay?.visible?game.finalOverlay:null);
 const data=result||game, sideData=side=>({
  name:String(result?.[side+'Name']||teams[side+'Name']||game[side+'Name']||(side==='home'?'LOCAL':'VISITA')),
  logo:result?.[side+'Logo']||teams[side+'Logo']||game[side+'Logo']||'',
  color:result?.[side+'Color']||game[side+'Color']||(side==='home'?'#b90d19':'#0754a7'),
  score:p76OverlayNumber(data[side+'Score']),
  fouls:Math.min(5,p76OverlayNumber(game[side+'Fouls'])),
  timeouts:p76OverlayNumber(game[side+'Timeouts'])
 });
 const period=p76OverlayPeriodKey(game.q,game.overtimeNumber)||'Q1';
 const after=game.breakActive?(p76OverlayPeriodKey(game.breakAfterPeriod,game.overtimeNumber)||period):period;
 const titlePeriod=after.startsWith('OT')?'FIN DE PRÓRROGA '+after.slice(2):'FIN DEL '+after.slice(1)+'° PERÍODO';
 const remainingBreak=game.breakPaused?Number(game.breakPausedMs??Number(game.breakPausedSeconds||0)*1000):Number(game.breakEndAt)-now;
 return {mode,home:sideData('home'),away:sideData('away'),period,after,titlePeriod,
  clock:p76OverlayClock(p76OverlayRemaining(game,now)),shot:Math.ceil(p76OverlayRemaining(game,now,true)/1000),
  timeout:timeout?p76OverlayClock(Number(game.timeoutEndAt)-now):null,
  breakClock:game.breakActive?p76OverlayClock(remainingBreak):null,
  final:!!final,periodResults:result?.periodResults||game.p76PeriodResults||{},stats:result?.teamStats||null,
  category:[teams.categoria||teams.category||game.category,teams.rama||teams.branch||game.branch].filter(Boolean).join(' · '),
  possession:game.possession,ballControl:game.ballControlTeam,administrative:!!result?.administrative};
}
