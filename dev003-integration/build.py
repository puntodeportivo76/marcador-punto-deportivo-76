"""Generate emulator-only integrated candidate from reviewed DEV-003 branch files.
Strict anchor counts: fail instead of silently producing a partial patch."""
from pathlib import Path
import re, shutil, sys, json, hashlib
HERE=Path(__file__).resolve().parent
BASE=Path(sys.argv[1]) if len(sys.argv)>1 else HERE.parent/'dev003-ui'/'candidate'
if not BASE.is_dir(): BASE=HERE.parent/'candidate'
OUT=Path(sys.argv[2]) if len(sys.argv)>2 else HERE/'dist'
OUT.mkdir(parents=True,exist_ok=True)
def once(s,a,b):
    n=s.count(a)
    if n!=1: raise ValueError(f'Expected single anchor ({n}): {a[:145]}')
    return s.replace(a,b)
def rx(s,pat,repl,count):
    v,n=re.subn(pat,repl,s)
    if n!=count: raise ValueError(f'Expected {count} replacements, got {n}: {pat[:120]}')
    return v
PROJECT='demo-pd76-integration'
CSP="""<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' http://127.0.0.1:9000 ws://127.0.0.1:9000 http://127.0.0.1:9099; frame-src 'self'; object-src 'none'; base-uri 'none'">"""
def sdk(s):
    s=re.sub(r'https://www\.gstatic\.com/firebasejs/[^/]+/(firebase-(?:app|auth|database)\.js)',r'./sdk/\1',s)
    # Both configurations in control and the one in overlay are synthetic.
    s=rx(s,r'(apiKey\s*:\s*)[\'"][^\'"]+[\'"]',r'\1"demo-api-key"',len(re.findall(r'(apiKey\s*:\s*)[\'"][^\'"]+[\'"]',s)))
    for k,v in {'authDomain':'localhost','databaseURL':'https://demo-pd76-integration-default-rtdb.firebaseio.com','projectId':PROJECT,'storageBucket':'demo-pd76-integration.invalid','messagingSenderId':'000000000000','appId':'1:000000000000:web:test'}.items():
        pat=rf'({k}\s*:\s*)[\'"][^\'"]+[\'"]'
        s=re.sub(pat,lambda m:m[1]+json.dumps(v),s)
    s=s.replace('p76---desarrollo',PROJECT).replace('dev003ui-','dev003int-')
    return s
control=sdk((BASE/'P76_control_DEV003_UI_LAB.html').read_text())
control=once(control,'<head>','<head>'+CSP+'<script src="audit_metrics.js"></script>')
control=once(control,"if(a[0]==='p76V2'&&a[1]==='pruebasControlB4043'&&a[2]===window.p76B4043Scope)return 'laboratorio:/'+a.slice(3).join('/')","if(a[0]==='pd76IntegrationV1'&&a[1]===window.p76B4043Scope)return 'laboratorio:/'+a.slice(2).join('/')")
# Change markup URL scope handler before any SDK calls. Preserve strict per-scope prefixes.
control=once(control,'</script>\n<script>\n(function(){\n const key=name', '</script><script src="partition.js"></script><script src="adapter.js"></script>\n<script>\n(function(){\n const key=name')
control=rx(control,r'const ref=\(database,path=\'\'\)=>\{const key=String\(path\|\|\'\'\).*?\};', "const ref=(database,path='')=>window.p76LabRef(firebaseRef,database,path);",12)
for op,adapter in [('get','Get'),('onValue','OnValue'),('update','Update'),('runTransaction','Tx')]:
    control=re.sub(r'window\.p76B406Wrap\("'+op+r'",diag_'+op+r'\)',f'window.p76B406Wrap("{op}",(...args)=>window.p76Lab{adapter}(diag_{op},...args))',control)
# Audit raw SDK calls only; no-op unless audit=1, including partition-internal SDK requests.
for op,adapter in [('get','Get'),('onValue','OnValue'),('update','Update'),('runTransaction','Tx')]:
    control=control.replace(f'window.p76Lab{adapter}(diag_{op},...args)',f'window.p76Lab{adapter}(window.p76AuditWrap("{op}",diag_{op}),...args)')
control=control.replace('window.p76B406Wrap("set",diag_set)','window.p76B406Wrap("set",window.p76AuditWrap("set",diag_set))')
control=once(control,'import {getDatabase,ref as firebaseRef,onValue as diag_onValue,set as diag_set,get as diag_get,update as diag_update,runTransaction as diag_runTransaction,push}', 'import {getDatabase,connectDatabaseEmulator,goOffline,goOnline,ref as firebaseRef,onValue as diag_onValue,set as diag_set,get as diag_get,update as diag_update,runTransaction as diag_runTransaction,push}')
control=once(control,'import {initializeAuth,indexedDBLocalPersistence','import {initializeAuth,connectAuthEmulator,indexedDBLocalPersistence')
control=once(control,'const db=getDatabase(app),gameRef=ref(db,"marcador");','''if(!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Candidato exclusivo de emulador');
connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
window.p76LabBindAuth(auth,onAuthStateChanged);
const db=getDatabase(app);connectDatabaseEmulator(db,'127.0.0.1',9000);window.p76LabNetwork={offline:()=>goOffline(db),online:()=>goOnline(db)};const gameRef=ref(db,"marcador");''')
# Only prepare and finish need catalog/archive. No ordinary event transaction touches them.
control=once(control,'const result=await runTransaction(ref(db),data=>{\n   if(data===null)return null;\n   const players=data.p76Jugadores||{},intro=data.teamIntroOverlay||{},live=data.marcador||{};', 'const result=await window.p76LabColdTx(runTransaction,firebaseRef,db,data=>{\n   if(data===null)return null;\n   const players=data.p76Jugadores||{},intro=data.teamIntroOverlay||{},live=data.marcador||{};')
control=once(control,'const root=ref(db);\n  const result=await runTransaction(root,data=>{','const result=await window.p76LabColdTx(runTransaction,firebaseRef,db,data=>{')
control=control.replace("['','Raíz']","['','Operación activa']")
# Embedded scoreboard consumes the parent's already subscribed snapshot.
control=once(control,"frame.src='P76_tablero_publico.html?embedded=1&rev=registro';","frame.src='P76_overlays_INTEGRACION.html?modo=embed&vista=marcador&prueba='+encodeURIComponent(window.p76B4043Scope);")
control=once(control,'href="control-publicidad.html"','href="#" onclick="window.open(\'P76_overlays_INTEGRACION.html?modo=dev&config=1&prueba=\'+encodeURIComponent(window.p76B4043Scope),\'_blank\',\'noopener\');return false"')
# local UI test identifier: no remote hosting.
control=once(control,'window.p76B4043Scope=\'\';','window.p76B4043Scope=\'\';')
# Honest display of latest layout; expose diagnostics and overlay config, not credentials.
# Disable the legacy two-stage compound write. Keep the entire validated action in one hot transaction.
control=once(control,"const useFast=fastPoints&&(request.command==='create'||!!localAndOne(request).job);\n   const saved=await (useFast?saveFastAndOne(request):window.p76AndOne(request));", """if(window.p76LabOnline!==true){status.textContent='Canasta + falta requiere conexión para validar la acción completa.';return false}
    const saved=await window.p76AndOne(request);""")
control=once(control,"window.p76FastAndOne=async job=>{\n if(authUser?.uid!==job.player.context.operator)return false;", "window.p76FastAndOne=async job=>{\n  return false; // Legacy two-stage queue: fail closed; do not write marker alone.\n if(authUser?.uid!==job.player.context.operator)return false;")
control=once(control,'</body>','''<script>
document.addEventListener('DOMContentLoaded',()=>{const parent=document.getElementById('p76SessionInfo');if(!parent)return;const link=document.createElement('a');link.textContent='Configurar overlays de este laboratorio';link.href='P76_overlays_INTEGRACION.html?modo=dev&config=1&prueba='+encodeURIComponent(window.p76B4043Scope);link.target='_blank';link.rel='noopener';link.style.cssText='color:#ffae60;display:block;margin:.5rem 0';parent.after(link)});
</script></body>''')
# Do not publicly expose / load remote sources. All Firebase modules served from /sdk.
for old in ['https://www.gstatic.com/firebasejs/','p76---desarrollo','AIzaSy','puntodeportivo-76-default-rtdb']:
    if old in control: raise ValueError('Unexpected remote Firebase config: '+old)
(OUT/'P76_control_INTEGRACION.html').write_text(control)
overlay=sdk((BASE/'P76_overlays_DEV003_UI_LAB.html').read_text())
overlay=once(overlay,'<head>','<head>'+CSP+'<script src="audit_metrics.js"></script>')
overlay=once(overlay,"const demo=qs.get('modo')!=='dev';","const embed=qs.get('modo')==='embed';const demo=!embed&&qs.get('modo')!=='dev';")
overlay=once(overlay,"if(demo){initDemo(vista);render()}else startDev();",'''if(embed){
 if(!validScope||!devHost||window.parent===window){fail('Vista integrada requiere control local');}
 else{window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='p76-board-state')return;const message=event.data;game=message.snapshot||{};teams=message.teams||{};offset=Number(message.offset)||0;online=message.connected===true;ready=message.ready===true&&!message.readError&&online;render()});window.parent.postMessage({type:'p76-board-ready'},location.origin);}
}else if(demo){initDemo(vista);render()}else startDev();''')
overlay=once(overlay,"const devHost=['demo-pd76-integration.web.app','demo-pd76-integration.firebaseapp.com','p76-desarrollo.web.app','localhost','127.0.0.1'].includes(location.hostname);", "const devHost=['localhost','127.0.0.1'].includes(location.hostname);")
overlay=once(overlay,"const {getAuth,onAuthStateChanged}=await import('./sdk/firebase-auth.js');","const {getAuth,connectAuthEmulator,onAuthStateChanged}=await import('./sdk/firebase-auth.js');")
overlay=once(overlay,"const {getDatabase,ref,onValue}=await import('./sdk/firebase-database.js');","const {getDatabase,connectDatabaseEmulator,ref,onValue,set}=await import('./sdk/firebase-database.js');")
overlay=once(overlay,"const {getDatabase,connectDatabaseEmulator,ref,onValue,set}=await import('./sdk/firebase-database.js');","const {getDatabase,connectDatabaseEmulator,ref,onValue:rawOnValue,set:rawSet}=await import('./sdk/firebase-database.js');const onValue=window.p76AuditWrap('onValue',rawOnValue),set=window.p76AuditWrap('set',rawSet);")
overlay=once(overlay,"const auth=getAuth(app),db=getDatabase(app),prefix='p76V2/pruebasControlB4043/'+scope;", "const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});const db=getDatabase(app);connectDatabaseEmulator(db,'127.0.0.1',9000);const base='pd76IntegrationV1/'+scope,prefix=base+'/operacion';")
# Separate explicit configuration mode from read-only display; shared settings by scope.
overlay=once(overlay,"const STORE='p76-dev003-overlay-config:'", "let saveShared=null;const STORE='p76-dev003-overlay-config:'")
overlay=once(overlay,"by('configForm').onsubmit=e=>{","by('configForm').onsubmit=async e=>{")
overlay=once(overlay,"settings={sponsors,mvp};try{localStorage.setItem(STORE,JSON.stringify(settings));configPanel.hidden=true;currentSignature='';render()}catch{by('configStatus').textContent='El navegador no permite guardar la configuración local.'}","""try{if(!demo){if(qs.get('config')!=='1'||!saveShared)throw Error('Sin permisos de configuración');await saveShared({sponsors,mvp});}else{settings={sponsors,mvp};localStorage.setItem(STORE,JSON.stringify(settings))}configPanel.hidden=true;currentSignature='';render()}catch(e){by('configStatus').textContent='No se confirmó la configuración: '+e.message}""")
overlay=once(overlay,"stopAll();\n   if(!user)", "stopAll();saveShared=null;settings={sponsors:[],mvp:{}};\n   if(!user)")
overlay=once(overlay,"alert.hidden=false;alert.textContent='Conectando al laboratorio…';","""alert.hidden=false;alert.textContent='Conectando al laboratorio…';
   if(qs.get('config')==='1')saveShared=value=>set(ref(db,base+'/meta/overlayConfig'),value);
   listeners.push(onValue(ref(db,base+'/meta/overlayConfig'),snap=>{const v=snap.val()||{};settings={sponsors:Array.isArray(v.sponsors)?v.sponsors.slice(0,5):[],mvp:v.mvp||{}};if(qs.get('config')==='1'&&!configPanel.hidden)configOpen();render()},()=>{settings={sponsors:[],mvp:{}};render()}));""")
overlay=once(overlay,'Se conserva únicamente en este navegador y alcance.','En modo conectado, queda compartida en el alcance de laboratorio. En demo, solo en este navegador.')
overlay=once(overlay,"if(v.mode==='oculto'){stage.hidden=true;stopStats();return}","if(v.mode==='oculto'){stage.hidden=true;stage.dataset.mode='oculto';stopStats();return}")
# Eliminate unnecessary local config read in live mode.
overlay=once(overlay,"initialConfig();\nif(qs.get('config')==='1')", "if(demo)initialConfig();\nif(qs.get('config')==='1')")
overlay=once(overlay,"if(event.key===STORE)","if(demo&&event.key===STORE)")
for old in ['https://www.gstatic.com/firebasejs/','p76---desarrollo','AIzaSy','puntodeportivo-76-default-rtdb','p76V2/pruebasControlB4043/']:
    if old in overlay: raise ValueError('Unexpected remote Firebase config: '+old)
(OUT/'P76_overlays_INTEGRACION.html').write_text(overlay)
for f in ['p76-logo.webp','P76_Intro_8s.mp4']:shutil.copy2(BASE/f,OUT/f)
for f in ['partition.js','adapter.js','audit_metrics.js']:shutil.copy2(HERE/f,OUT/f)
print(json.dumps({x.name:hashlib.sha256(x.read_bytes()).hexdigest() for x in OUT.iterdir() if x.is_file()},indent=2))
