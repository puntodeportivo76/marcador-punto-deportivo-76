(()=>{
'use strict';
const qs=new URLSearchParams(location.search);
const demo=qs.get('modo')!=='dev';
const scope=qs.get('prueba')||'';
const validScope=/^dev003ui-[A-Za-z0-9_-]{8,70}$/.test(scope);
const devHost=['p76---desarrollo.web.app','p76---desarrollo.firebaseapp.com','p76-desarrollo.web.app','localhost','127.0.0.1'].includes(location.hostname);
const by=id=>document.getElementById(id);
const stage=by('stage'),bar=by('demoBar'),alert=by('alert'),configPanel=by('configPanel');
const views=['auto','marcador','presentacion','minuto','periodo','descanso','cierre','inicio','oculto'];
let vista=views.includes(qs.get('vista'))?qs.get('vista'):(demo?'marcador':'auto');
let game={},teams={},stats=null,statsMatch='',offset=0,ready=false,online=false;
let currentSignature='',stopStats=()=>{},syncStats=()=>{},stopAll=()=>{},timer=null,settings={sponsors:[],mvp:{}};
const STORE='p76-dev003-overlay-config:'+ (demo?'demo':scope);
const text=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value!==undefined&&value!==null)e.textContent=String(value);return e};
const add=(parent,...children)=>{parent.append(...children.filter(Boolean));return parent};
const safeLogo=value=>{
 if(typeof value!=='string'||value.length>3000000)return '';
 if(/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value))return value;
 try{let u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
 return '';
};
const safeColor=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value||''))?value:fallback;
const numbers=v=>v===null||v===undefined||!Number.isFinite(Number(v))?'—':String(Number(v));
const shortName=name=>Array.from(String(name||'')).slice(0,6).join('');
const logo=()=>{const img=text('img','logo');img.src='p76-logo.webp';img.alt='P76';return img};
const teamBadge=(t)=>{const el=text('div','team-logo');const url=safeLogo(t.logo);if(url){const img=text('img');img.alt='';img.referrerPolicy='no-referrer';img.src=url;img.onerror=()=>{el.replaceChildren(text('span','',shortName(t.name).slice(0,3)))};el.append(img)}else el.textContent=shortName(t.name).slice(0,3);return el};
const heading=(label,timerID)=>{const el=text('div','banner');return add(el,logo(),text('h1','',label),timerID?Object.assign(text('b','badge-time','—'),{id:timerID}):text('span',''))};
function teamCard(t,side,full=false){
 const el=text('div',full?'intro-card':'team '+side);
 el.style.setProperty('--team',safeColor(t.color,side==='home'?'#b90d19':'#0754a7'));
 return add(el,teamBadge(t),text(full?'h2':'span',full?'':'team-name',full?t.name:shortName(t.name)));
}
function scoreBar(v,brand=false){
 const el=text('div','scorebar');
 const home=text('strong','points',String(v.home.score).padStart(2,'0')),away=text('strong','points',String(v.away.score).padStart(2,'0'));
 const center=text('div','center','VS');if(brand)center.append(logo());
 return add(el,teamCard(v.home,'home'),home,center,away,teamCard(v.away,'away'));
}
function liveInfo(v){
 const el=text('div','live-info');
 const side=(t,key)=>{const span=text('span',key==='away'?'end':'');const dots=text('span','foul-indicators');dots.setAttribute('aria-label',t.fouls+' faltas de equipo');
  for(let i=0;i<5;i++)dots.append(text('i',i<t.fouls?'on':''));
  span.append(text('strong','',v.possession===key?(key==='home'?'◀ ':' ▶'):''),dots,text('span','','TF '+t.timeouts));return span};
 const mid=text('span','middle');add(mid,text('span','',v.period+' · '),Object.assign(text('strong','','—'),{id:'ovClock'}),text('span','',' · 24/14 '),Object.assign(text('strong','','—'),{id:'ovShot'}));
 return add(el,side(v.home,'home'),mid,side(v.away,'away'));
}
function periodTable(v){
 const panel=text('section','panel period-panel');
 const extras=Object.keys(v.periodResults||{}).filter(k=>/^OT\d+$/.test(k)).sort((a,b)=>Number(a.slice(2))-Number(b.slice(2)));
 const periods=['Q1','Q2','Q3','Q4',...extras].slice(0,12);
 const grid=text('div','period-grid');grid.style.setProperty('--cols',String(periods.length+1));
 grid.append(text('span','head','EQUIPO'),...periods.map(p=>text('span','head',p.startsWith('Q')?p.slice(1)+'° P':p)),text('span','head total','TOTAL'));
 for(const key of ['home','away']){
  grid.append(text('span',key==='home'?'hname':'aname',shortName(v[key].name)),...periods.map(p=>text('span','',numbers(v.periodResults?.[p]?.[key+'Points']))),text('span','total',v[key].score));
 }
 return add(panel,grid);
}
function metricsPanel(v,selected,caption){
 const panel=text('section','panel metric-panel');panel.append(text('h2','',caption));
 const grid=text('div','metric-grid');
 const metrics=[['points','Puntos'],['fgPct','Efectividad de tiro'],['reb','Rebotes'],['ast','Asistencias'],['stl','Robos'],['tov','Pérdidas']];
 for(const [key,label] of metrics){
  const val=(side)=>{
   if(key==='points')return caption.includes('PERÍODO')?numbers(v.periodResults?.[v.after]?.[side+'Points']):String(v[side].score);
   const m=selected?.[side];if(!m?.hasEvents||m[key]===undefined||m[key]===null)return '—';
   return key==='fgPct'?String(m[key])+'%':numbers(m[key]);
  };
  grid.append(add(text('div','metric-row'),text('span','',val('home')),text('span','',label),text('span','',val('away'))));
 }
 return add(panel,grid);
}
function mvpCard(){
 const m=settings.mvp||{};const el=text('section','panel mvp');el.hidden=!String(m.name||'').trim();if(el.hidden)return el;
 add(el,text('h2','','MVP'),text('div','mv-name',(m.number?'#'+m.number+' · ':'')+m.name));
 const dl=text('dl');for(const [k,label] of [['points','Puntos'],['reb','Rebotes'],['ast','Asistencias'],['stl','Robos']])add(dl,text('dt','',label),text('dd','',m[k]!==''&&m[k]!=null?numbers(m[k]):'—'));
 return add(el,dl);
}
function sponsorBar(){
 if(!settings.sponsors?.length)return null;
 const el=text('div','sponsors');el.append(text('span','thanks','Agradecemos a nuestros auspiciadores'));
 for(const sp of settings.sponsors.slice(0,5)){
  const box=text('div','sponsor');const url=safeLogo(sp.logo);if(url){const img=text('img');img.src=url;img.alt=sp.name;img.referrerPolicy='no-referrer';img.onerror=()=>box.replaceChildren(text('span','',sp.name));box.append(img)}else box.append(text('span','',sp.name));
  el.append(box);
 }
 return el;
}
function initialConfig(){
 try{const data=JSON.parse(localStorage.getItem(STORE)||'null');if(data&&typeof data==='object')settings={sponsors:Array.isArray(data.sponsors)?data.sponsors.slice(0,5):[],mvp:data.mvp||{}}}catch{}
}
function configOpen(){
 const f=by('configForm'),m=settings.mvp||{};f.elements.sponsors.value=(settings.sponsors||[]).map(s=>s.name+(s.logo?' | '+s.logo:'')).join('\n');
 for(const k of ['name','number','points','reb','ast','stl'])f.elements['mvp_'+k].value=m[k]??'';
 configPanel.hidden=false;
}
by('configForm').onsubmit=e=>{
 e.preventDefault();
 const f=e.currentTarget,sponsors=f.elements.sponsors.value.split(/\r?\n/).filter(s=>s.trim()).slice(0,5).map(s=>{const [name,...url]=s.split('|');return {name:name.trim().slice(0,80),logo:safeLogo(url.join('|').trim())}}).filter(s=>s.name);
 const mvp={};for(const k of ['name','number','points','reb','ast','stl'])mvp[k]=f.elements['mvp_'+k].value.trim().slice(0,k==='name'?90:8);
 settings={sponsors,mvp};try{localStorage.setItem(STORE,JSON.stringify(settings));configPanel.hidden=true;currentSignature='';render()}catch{by('configStatus').textContent='El navegador no permite guardar la configuración local.'}
};
by('configCancel').onclick=()=>configPanel.hidden=true;
by('demoConfig').onclick=configOpen;
by('demoSelect').value=vista;
by('demoSelect').onchange=e=>{vista=e.target.value;initDemo(vista);currentSignature='';render()};
by('scorePlus').onclick=()=>{const target=game.p76ClearedAfterFinish&&game.p76PublicResult?game.p76PublicResult:game;target.homeScore=p76OverlayNumber(target.homeScore)+3;render()};
initialConfig();
if(qs.get('config')==='1')configOpen();
window.addEventListener('storage',event=>{if(event.key===STORE){initialConfig();currentSignature='';render()}});
function render(){
 if(!ready){stage.hidden=true;return}
 const now=Date.now()+offset,v=p76OverlayView(game,teams,vista,now);
 if(!demo&&v.mode==='cierre'&&!v.final&&game.finalOverlay?.visible!==true){stage.hidden=true;return}
 if(v.mode==='oculto'){stage.hidden=true;stopStats();return}
 stage.hidden=false;stage.dataset.mode=v.mode;
 const periodMetrics=v.mode==='descanso'&&statsMatch===game.p76PeriodMatchId&&stats?{home:p76OverlayMetric(stats.home,v.after),away:p76OverlayMetric(stats.away,v.after)}:null;
 const fixed={...v,clock:null,shot:null,timeoutActive:v.timeout!==null,timeout:null,breakActive:v.breakClock!==null,breakClock:null,periodMetrics,settings};
 const signature=JSON.stringify(fixed);
 stage.style.setProperty('--home',safeColor(v.home.color,'#b90d19'));stage.style.setProperty('--away',safeColor(v.away.color,'#0754a7'));
 if(signature!==currentSignature){
  currentSignature=signature;const children=[];
  switch(v.mode){
   case 'marcador':children.push(scoreBar(v,true),liveInfo(v));break;
   case 'presentacion':children.push(add(text('div','intro-grid'),teamCard(v.home,'home',true),logo(),teamCard(v.away,'away',true)));if(v.category)children.push(text('div','category',v.category));break;
   case 'minuto':children.push(heading('Minuto pedido','ovTimeout'),scoreBar(v));break;
   case 'periodo':children.push(heading(v.titlePeriod,v.breakClock?'ovBreak':null),scoreBar(v),periodTable(v));break;
   case 'descanso':children.push(heading(Number(game.breakAfterPeriod)===2?'Medio tiempo':'Descanso entre períodos','ovBreak'),scoreBar(v),metricsPanel(v,periodMetrics,'ESTADÍSTICAS DEL PERÍODO'));break;
   case 'cierre':children.push(heading(v.administrative?'Partido cerrado':'Cierre de transmisión'),scoreBar(v),add(text('div','closing-grid'),metricsPanel(v,v.stats,'ESTADÍSTICAS DEL PARTIDO'),mvpCard()),sponsorBar());break;
   case 'inicio':{const video=text('video','intro-video');video.src='P76_Intro_8s.mp4';video.muted=true;video.autoplay=true;video.playsInline=true;video.controls=demo;children.push(video);break}
  }
  stage.replaceChildren(...children.filter(Boolean));
 }
 updateClocks(v);
 syncStats(v.mode==='descanso'?game.p76PeriodMatchId:null);
}
function updateClocks(v){
 const update=(id,value)=>{const el=by(id);if(el&&el.textContent!==String(value))el.textContent=String(value)};
 update('ovClock',v.clock);update('ovShot',v.shot+' s');update('ovTimeout',v.timeout??'—');update('ovBreak',v.breakClock??'—');
}
function tick(){
 if(!ready||document.hidden)return;
 const v=p76OverlayView(game,teams,vista,Date.now()+offset);
 // Tick only updates clock text; never rebuilds logos or re-aggregates stats.
 if(v.mode!==stage.dataset.mode)render();else updateClocks(v);
}
function fail(message){ready=false;stage.hidden=true;alert.hidden=false;alert.textContent=message;stopStats()}
function initDemo(view){
 const now=Date.now();teams={homeName:'HALCÓN',awayName:'PANTERA',category:'U13',branch:'Femenino',visible:view==='presentacion'};
 game={p76PeriodMatchId:'demo-game',q:2,homeScore:56,awayScore:48,homeFouls:3,awayFouls:4,homeTimeouts:1,awayTimeouts:0,homeColor:'#ad1926',awayColor:'#0754a7',clockRemainingMs:402000,clockRunning:false,shotClockRemainingMs:18000,shotClockRunning:false,possession:'away',ballControlTeam:'home',scoreboardVisible:true,
 p76PeriodResults:{Q1:{homePoints:24,awayPoints:21,homeScore:24,awayScore:21},Q2:{homePoints:32,awayPoints:27,homeScore:56,awayScore:48}}};
 const sampleSide=(points,reb,ast,stl,tov)=>{let id=0,scoreEvents={},playEvents={};for(let a=0;a<Math.floor(points/2);a++)scoreEvents['s'+a]={points:2,period:'Q2'};if(points%2)scoreEvents.extra={points:1,period:'Q2'};for(const [kind,total] of [['drb',reb],['ast',ast],['stl',stl],['tov',tov],['twoMiss',12]])for(let i=0;i<total;i++)playEvents['p'+id++]={kind,period:'Q2'};return {__team:{scoreEvents,playEvents}}};
 stats={home:sampleSide(32,12,6,3,5),away:sampleSide(27,8,4,2,7)};statsMatch='demo-game';
 if(view==='minuto')Object.assign(game,{timeoutTeam:'home',timeoutEndAt:now+60000});
 if(view==='periodo')Object.assign(game,{q:1,homeScore:24,awayScore:21,breakActive:true,breakAfterPeriod:1,breakEndAt:now+60000,p76PeriodClosed:true,p76PeriodResults:{Q1:game.p76PeriodResults.Q1}});
 if(view==='descanso')Object.assign(game,{breakActive:true,breakAfterPeriod:2,breakEndAt:now+600000,p76PeriodClosed:true});
 if(view==='cierre')Object.assign(game,{p76ClearedAfterFinish:true,p76PublicResult:{homeScore:108,awayScore:97,homeName:teams.homeName,awayName:teams.awayName,homeColor:game.homeColor,awayColor:game.awayColor,teamStats:{home:{points:108,fgPct:44,reb:42,ast:18,stl:9,tov:15,hasEvents:true},away:{points:97,fgPct:38,reb:34,ast:14,stl:7,tov:18,hasEvents:true}},periodResults:game.p76PeriodResults}});
 ready=true;online=true;
}
async function startDev(){
 if(!validScope||!devHost){fail('Laboratorio: se requiere el alcance dev003ui-… y el host autorizado de Desarrollo. No se inició ninguna conexión.');return}
 try{
  const {initializeApp}=await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js');
  const {getAuth,onAuthStateChanged}=await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js');
  const {getDatabase,ref,onValue}=await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-database.js');
  const app=initializeApp(__CONFIG__);
  if(app.options.projectId!=='p76---desarrollo')throw Error('Proyecto fuera de laboratorio');
  const auth=getAuth(app),db=getDatabase(app),prefix='p76V2/pruebasControlB4043/'+scope;
  let listeners=[],activeStats=null,unsubStats=null,gameReady=false,teamsReady=false;
  stopStats=()=>{if(unsubStats)unsubStats();unsubStats=null;activeStats=null;stats=null;statsMatch=''};
  stopAll=()=>{for(const stop of listeners.splice(0))stop();stopStats();gameReady=false;teamsReady=false;ready=false};
  syncStats=id=>{
   if(typeof id!=='string'||!/^[A-Za-z0-9_-]+$/.test(id)){if(activeStats)stopStats();return}
   if(id===activeStats)return;
   stopStats();activeStats=id;
   unsubStats=onValue(ref(db,prefix+'/p76Jugadores/estadisticas/'+id),snap=>{if(activeStats!==id)return;stats=snap.val();statsMatch=id;render()},()=>{if(activeStats===id){stats=null;statsMatch='';render()}});
  };
  const ensureReady=()=>{ready=gameReady&&teamsReady&&online;alert.hidden=ready;if(ready)render();else stage.hidden=true};
  onAuthStateChanged(auth,user=>{
   stopAll();
   if(!user){fail('Inicia sesión en el control del mismo laboratorio de Desarrollo; no se consultarán datos sin autorización.');return}
   alert.hidden=false;alert.textContent='Conectando al laboratorio…';
   listeners.push(onValue(ref(db,'.info/connected'),snap=>{online=snap.val()===true;alert.textContent=online?'Esperando datos del laboratorio…':'Sin conexión · overlay oculto';ensureReady()},()=>fail('Sin conexión')));
   listeners.push(onValue(ref(db,'.info/serverTimeOffset'),snap=>{offset=Number(snap.val())||0;render()}));
   listeners.push(onValue(ref(db,prefix+'/marcador'),snap=>{game=snap.val()||{};gameReady=snap.exists();ensureReady()},()=>fail('Lectura del marcador no autorizada')));
   listeners.push(onValue(ref(db,prefix+'/teamIntroOverlay'),snap=>{teams=snap.val()||{};teamsReady=true;ensureReady()},()=>fail('Lectura de equipos no autorizada')));
  });
 }catch{fail('No se pudo iniciar Firebase Desarrollo. No se consultó Producción.')}
}
bar.hidden=!demo;document.body.dataset.demo=String(demo);
if(demo){initDemo(vista);render()}else startDev();
timer=setInterval(tick,200);
window.addEventListener('pagehide',()=>{clearInterval(timer);stopAll()},{once:true});
})();
