"""Real Chrome + Firebase emulators against the full control (not the mock preview)."""
import functools,json,os,threading,time,urllib.request,urllib.parse,traceback
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait,Select
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.service import Service
import shutil,subprocess,select
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'browser_evidence';OUT.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
scope='dev003int-browser01';prep='dev003int-prepare01';base='pd76IntegrationV1/'+scope;hot=base+'/operacion'
if os.environ.get('FIREBASE_DATABASE_EMULATOR_HOST')!='127.0.0.1:9000':raise RuntimeError('Local emulator required')
fixture=subprocess.Popen(['node',str(ROOT/'fixture_db.cjs')],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True,bufsize=1)
def fixture_call(op,path,value=None):
 fixture.stdin.write(json.dumps({'op':op,'path':path,'value':value})+'\n');fixture.stdin.flush()
 if not select.select([fixture.stdout],[],[],8)[0]:raise RuntimeError('Fixture read timeout')
 r=json.loads(fixture.stdout.readline());assert r['ok'],r.get('error');return r.get('value')
def dbvalue(path):return fixture_call('get',path)
def dbupdate(path,obj):return fixture_call('update',path,obj)
results=[];drivers=[];d=None; audit_reports=[]; audit_phases={}; audit_errors=[]
def driver():
 opt=Options()
 for x in ['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--window-size=1440,900','--no-first-run','--disable-sync','--log-level=3']:opt.add_argument(x)
 opt.set_capability('goog:loggingPrefs',{'browser':'ALL'})
 c=webdriver.Chrome(service=Service(shutil.which('chromedriver')) if shutil.which('chromedriver') else Service(),options=opt)
 c.execute_cdp_cmd('Network.enable',{});c.execute_cdp_cmd('Network.setBlockedURLs',{'urls':['https://*','wss://*']})
 drivers.append(c);return c
def wait(fn,seconds=15,msg=""):return WebDriverWait(d,seconds,poll_frequency=.2).until(lambda _:fn(),message=msg)
def elem(q):return d.find_element(By.CSS_SELECTOR,q)
def click(q):wait(lambda:elem(q).is_displayed() and elem(q).is_enabled(),msg="Visible/enabled: "+q);elem(q).click()
def tab(n):click('#p76Tabs [data-tab="'+str(n)+'"]')
def text(q):return elem(q).text
def show(q):return elem(q).is_displayed()
def eq(a,b):assert a==b,(a,b)
def ready(score=0):
 wait(lambda:show('#remotePanel'));tab(1);wait(lambda:len(d.find_elements(By.CSS_SELECTOR,'#p76QuickPlays [data-player]'))==12 and show('#p76QuickPlays'))
 wait(lambda:text('#p76RegisterHomeScore')==str(score))
def login(email):
 wait(lambda:show('#authEmail'));elem('#authEmail').send_keys(email);elem('#authPassword').send_keys(os.environ['PD76_FIXTURE_PASSWORD']);click('#loginBtn');wait(lambda:show('#remotePanel'))
def select_player(p):click('#p76QuickPlays [data-player="'+p+'"]')
def play(kind):click('#p76QuickPlays [data-kind="'+kind+'"]')
def is_state(p,state):return elem('#p76QuickPlays [data-player="'+p+'"]').get_attribute('data-foul-state')==state
def marker():return dbvalue(hot+'/marcador')
def waitdb(pred):wait(lambda:pred(marker()))
def audit_phase(name):
 try:
  d.execute_script("if(window.p76Audit?.enabled) window.p76Audit.phase(arguments[0])",name)
 except Exception: pass
def capture_audit(label):
 try:
  report=d.execute_script("return window.p76Audit?.enabled?window.p76Audit.report():null")
  if report:audit_reports.append({'page':label,'report':report})
 except Exception as e:audit_errors.append(str(type(e).__name__))
def record(name,fn):
 phase='action_'+str(len(results)+1);audit_phases[phase]=name;audit_phase(phase)
 start=time.perf_counter()
 try:fn();results.append({'name':name,'status':'PASS','elapsed_ms':round((time.perf_counter()-start)*1000)});print('PASS',name,flush=True);return True
 except Exception as e:
  results.append({'name':name,'status':'FAIL','elapsed_ms':round((time.perf_counter()-start)*1000),'detail':traceback.format_exc()[-3500:]});print('FAIL',name,traceback.format_exc()[-2500:],flush=True)
  if d:
   d.save_screenshot(str(OUT/('failed_'+str(len(results))+'.png')))
   (OUT/('failed_'+str(len(results))+'_browser.json')).write_text(json.dumps(d.get_log('browser'),indent=2))
  return False
def shot_value(x):return marker().get('shotClockSeconds')==x
try:
 d=driver();d.get(url+'P76_control_INTEGRACION.html?prueba='+scope+'&puntosRapidos=1&audit=1')
 def initial():
  login('operator-a@example.test');ready();wait(lambda:d.execute_script('return window.p76LabOnline===true'))
  eq(len(d.find_elements(By.CSS_SELECTOR,'#p76QuickPlays [data-player] .p76-dev003-fouls i')),60)
  eq(len(d.find_elements(By.CSS_SELECTOR,'[data-player="h3"] i.confirmed')),3);assert is_state('h4','warning');assert is_state('h5','excluded')
  d.save_screenshot(str(OUT/'control_real.png'))
 if not record('Login, live roster jerseys and confirmed fouls (full control)',initial):raise RuntimeError('Initial integration blocked; dependent tests not executed')
 def profile_tabs():
  assert d.execute_script('return window.p76Audit?.enabled')
  tabs=d.execute_script("return [...document.querySelectorAll('#p76Tabs button[data-tab]')].filter(b=>!b.disabled&&b.getClientRects().length).map(b=>({id:b.dataset.tab,name:b.textContent.trim()}))")
  assert {t["id"] for t in tabs}=={"0","1","7","9","10"},tabs
  for t in tabs:
   label='tab_'+t['id'];audit_phases[label]=t['name'];audit_phase(label);tab(t['id']);time.sleep(1.2)
  tab(1);time.sleep(1)
  audit_phase('idle_paused');audit_phases['idle_paused']='Inactividad sin juego (8 s)'
  time.sleep(8)
  audit_phase('profile_check');r=d.execute_script('return window.p76Audit.report()')
  assert any(x['kind'].startswith('snapshot_') for x in r['rows']),r
  assert not any(x['phase']=='idle_paused' and x['kind'] in ['set_start','update_start','runTransaction_start'] for x in r['rows']),r
  capture_audit('control-tabs-idle')
 record('Audit every visible tab and paused idle: no SDK writes',profile_tabs)

 def points():
  select_player('h1');play('2');waitdb(lambda m:m.get('homeScore')==2);wait(lambda:text('#p76RegisterHomeScore')=='2')
  stats=dbvalue(hot+'/p76Jugadores/estadisticas/match-browser/home')
  eq(stats['h1']['two'],1);eq(len(stats['__team']['scoreEvents']),1)
  eq(len(marker()['p76ScoreReceipts']),1)
 record('Real score action atomic with player statistics and receipt',points)
 def foul():
  select_player('h4');play('personal');wait(lambda:show('#p76FoulDialog'));Select(elem('#p76FoulPenalty')).select_by_value('throwIn');click('#p76FoulConfirm')
  wait(lambda:dbvalue(hot+'/p76Jugadores/estadisticas/match-browser/home/h4/fouls')==5);wait(lambda:is_state('h4','excluded'))
  assert not elem('#p76QuickPlays [data-kind="2"]').is_enabled()
 record('Fifth personal foul persists and excludes player',foul)
 def clocks():
  click('#p76QuickPlays [data-p76-original="p76Shot14"]');waitdb(lambda m:m.get('shotClockSeconds')==14)
  click('#p76QuickPlays [data-p76-original="p76Shot24"]');waitdb(lambda m:m.get('shotClockSeconds')==24)
  click('#p76QuickPlays [data-p76-original="p76PauseAll"]');waitdb(lambda m:m.get('clockRunning') is True)
  time.sleep(1.2);click('#p76QuickPlays [data-p76-original="p76PauseAll"]');waitdb(lambda m:m.get('clockRunning') is False)
  assert 0<marker()['clockRemainingMs']<300000
 record('Actual clock resume, pause, 14 and 24 seconds persisted',clocks)
 def offline():
  old=marker()['homeScore'];d.execute_script('window.p76LabNetwork.offline()');wait(lambda:d.execute_script('return window.p76LabOnline===false'))
  select_player('h2');play('3');time.sleep(.4);eq(marker()['homeScore'],old)
  assert d.execute_script('return Object.keys(localStorage).some(k=>k.includes(":puntos:"))')
  d.execute_script('window.p76LabNetwork.online()');wait(lambda:d.execute_script('return window.p76LabOnline===true'))
  waitdb(lambda m:m.get('homeScore')==old+3);wait(lambda:text('#p76RegisterHomeScore')==str(old+3))
  wait(lambda:not d.execute_script('return Object.keys(localStorage).some(k=>k.includes(":puntos:"))'))
 record('Offline queue and exactly-once reconnection',offline)
 def compound():
  old=marker()['homeScore'];old_fouls=marker()['awayFouls'];stat=hot+'/p76Jugadores/estadisticas/match-browser'
  select_player('h2');click('#p76RegisterAndOne');wait(lambda:show('.p76-and-one-dialog'))
  Select(elem('.p76-and-one-dialog select[name=defender]')).select_by_value('a1')
  click('.p76-and-one-dialog [type=submit]')
  waitdb(lambda m:m.get('homeScore')==old+2 and bool(m.get('p76AndOnePending')))
  eq(dbvalue(stat+'/away/a1/fouls'),1);eq(marker()['awayFouls'],old_fouls+1);eq(dbvalue(stat+'/home/h2/two'),1)
  click('.p76-and-one-free [data-result=made]')
  waitdb(lambda m:m.get('homeScore')==old+3 and not m.get('p76AndOnePending'))
  eq(dbvalue(stat+'/home/h2/ft'),1)
  click('#p76RegisterUndo');click('[data-command=undoAll]')
  waitdb(lambda m:m.get('homeScore')==old and m.get('awayFouls')==old_fouls)
  eq(dbvalue(stat+'/away/a1/fouls'),0);eq(dbvalue(stat+'/home/h2/two'),0)
 record('Atomic canasta + falta, free throw, and full undo via real UI',compound)

 def possession():
  old=marker();target='away' if old.get('ballControlTeam')!='away' else 'home';tab(0);click('#p76Possession');click('button[data-action="steal'+target.title()+'"]');waitdb(lambda m:m.get('ballControlTeam')==target)
  eq(marker()['shotClockSeconds'],24);eq(marker()['possession'],old['possession']);tab(1)
 record('Real possession transfer preserves separate alternating arrow',possession)
 def timeout_test():
  tab(0);click('#p76V57TimeoutHome');click('#p76TimeoutConfirm');waitdb(lambda m:m.get('homeTimeoutRequest') is True)
  click('#p76V57TimeoutHome');click('#p76TimeoutConfirm');waitdb(lambda m:m.get('timeoutTeam')=='home' and m.get('homeTimeouts')==1)
  # Synthetic boundary only; the granted timeout above was a real click/transaction.
  dbupdate(hot+'/marcador',{'timeoutEndAt':int(time.time()*1000)-1});tab(1)
 record('Real timeout request and grant with persisted balance',timeout_test)
 def expiry():
  at=int(time.time()*1000)
  dbupdate(hot+'/marcador',{'clockRunning':True,'clockEndAt':at+50000,'shotClockRunning':True,'shotClockEndAt':at+800,'shotClockSide':'away','ballControlTeam':'away','timeoutEndAt':None})
  waitdb(lambda m:bool(m.get('shotClockPendingAt')) and m.get('shotClockSeconds')==0 and m.get('clockRunning') is False)
  tab(0);click('#p76ShotSwitch');wait(lambda:show('#p76ShotResolution'));Select(elem('#p76ShotResolution')).select_by_value('offensive');click('#p76MatchDialogConfirm')
  waitdb(lambda m:not m.get('shotClockPendingAt') and m.get('shotClockSeconds')==14 and m.get('ballControlTeam')=='away');tab(1)
 record('Actual shot-clock expiry with adjudicated offensive rebound and 14 s',expiry)
 def period():
  at=int(time.time()*1000);dbupdate(hot+'/marcador',{'clockRunning':True,'clockEndAt':at+600,'shotClockRunning':False,'shotClockEndAt':None,'shotClockPendingAt':None,'shotClockPendingSide':None})
  waitdb(lambda m:m.get('clockRunning') is False and m.get('clockSeconds')==0)
  tab(0);click('#v10NextPartido');click('#p76MatchDialogConfirm');waitdb(lambda m:m.get('q')==2)
  assert marker().get('p76PeriodResults',{}).get('Q1') is not None;tab(1)
 record('Actual period clock expiration and atomic Q1 close/transition',period)
 def subscriptions():
  m=d.execute_script('return window.p76LabMetrics()');assert m['logical']>m['rawSubscriptions']>0,m
  assert all(x['path'] not in [base,'/'+base] for x in m['paths']),m
  (OUT/'listeners.json').write_text(json.dumps(m,indent=2));d.save_screenshot(str(OUT/'control_after_actions.png'))
 record('Shared subscriptions: logical consumers versus SDK subscriptions',subscriptions)
 main=d.current_window_handle
 def overlay():
  d.switch_to.new_window('tab');d.get(url+'P76_overlays_INTEGRACION.html?modo=dev&audit=1&prueba='+scope)
  wait(lambda:show('#stage'));audit_phase('overlay_connected');wait(lambda:str(marker()['homeScore']) in text('#stage'))
  assert show('.scorebar');d.save_screenshot(str(OUT/'overlay_connected.png'))
 record('Read-only overlay synchronizes actual marker via same authenticated origin',overlay)
 overlay_tab=d.current_window_handle
 def shared():
  d.switch_to.new_window('tab');conf=d.current_window_handle;d.get(url+'P76_overlays_INTEGRACION.html?modo=dev&config=1&audit=1&prueba='+scope)
  wait(lambda:show('#configPanel') and show('#stage'));audit_phase('overlay_config');time.sleep(.4)
  elem('[name=sponsors]').clear();elem('[name=sponsors]').send_keys('Auspiciador de prueba');elem('[name=mvp_name]').send_keys('MVP FICTICIO');elem('[name=mvp_number]').send_keys('26')
  click('#configForm button[type=submit]');wait(lambda:dbvalue(base+'/meta/overlayConfig') is not None)
  eq(dbvalue(base+'/meta/overlayConfig')['mvp']['name'],'MVP FICTICIO')
  capture_audit('overlay-config');d.close();d.switch_to.window(overlay_tab)
 record('Overlay configuration persisted by explicit authorized config mode',shared)
 def finish():
  d.switch_to.window(main);audit_phase('administrative_close');tab(7);click('#p76AdministrativeClose');wait(lambda:show('#p76AdministrativeReason'));elem('#p76AdministrativeReason').send_keys('Cierre QA ficticio');click('#p76MatchDialogConfirm')
  waitdb(lambda m:m.get('p76ClearedAfterFinish') is True);eq(dbvalue(hot+'/p76Jugadores/estadisticas/match-browser'),None)
  assert dbvalue(base+'/archivo/p76Jugadores/estadisticas/match-browser/home/h1/two')==1
  assert marker().get('p76PublicResult',{}).get('teamStats') is not None
  capture_audit('control-final');d.switch_to.window(overlay_tab);audit_phase('overlay_final');wait(lambda:elem('#stage').get_attribute('data-mode')=='cierre');wait(lambda:'mvp ficticio' in text('#stage').casefold() and 'auspiciador de prueba' in text('#stage').casefold())
  d.save_screenshot(str(OUT/'overlay_final.png'));capture_audit('overlay-final')
 record('Actual administrative close, archive and synchronized final MVP/sponsors',finish)
 def preparation():
  d.switch_to.new_window('tab');d.get(url+'P76_control_INTEGRACION.html?prueba='+prep+'&puntosRapidos=1&audit=1');wait(lambda:show('#remotePanel'));tab(7)
  btn=wait(lambda:next((x for x in d.find_elements(By.TAG_NAME,'button') if 'Preparar prueba 12 / 12' in x.text and x.is_displayed()),False));btn.click();wait(lambda:show('#p76MatchDialogConfirm'));click('#p76MatchDialogConfirm')
  path='pd76IntegrationV1/'+prep+'/operacion';wait(lambda:dbvalue(path+'/p76Jugadores/partidoActual').get('started') is True)
  curr=dbvalue(path+'/p76Jugadores/partidoActual');eq(len(dbvalue(path+'/p76Jugadores/nominas/'+curr['id']+'/home/players')),12)
  tab(1);wait(lambda:show('#p76QuickPlays') and len(d.find_elements(By.CSS_SELECTOR,'#p76QuickPlays [data-player]'))==12)
 record('Real preparation of a fresh 12/12 match through the UI',preparation)
 capture_audit('preparation')
 def match_four_periods():
  # Actual score/period/final UI actions; only clock boundary and break deadline accelerated.
  livepath='pd76IntegrationV1/'+prep+'/operacion';mp=livepath+'/marcador'
  def current():return dbvalue(mp)
  match=dbvalue(livepath+'/p76Jugadores/partidoActual')['id']
  eq(current()['homeScore'],0);eq(current()['awayScore'],0)
  for q in range(1,5):
   wait(lambda:current().get('q')==q and not current().get('breakActive') and not current().get('p76PeriodClosed'))
   tab(1);click('#p76QuickPlays [data-register-side="home"]')
   player=wait(lambda:next((b for b in d.find_elements(By.CSS_SELECTOR,'#p76QuickPlays [data-player]') if b.is_displayed() and b.is_enabled() and b.get_attribute('data-foul-state')!='excluded'),False))
   player.click();play('2');wait(lambda:current().get('homeScore')==2*q)
   at=int(time.time()*1000)
   dbupdate(mp,{'clockRunning':True,'clockEndAt':at+2000,'clockRemainingMs':2000,'clockSeconds':2,'shotClockRunning':False,'shotClockEndAt':None,'shotClockPendingAt':None,'shotClockPendingSide':None})
   wait(lambda:current().get('clockSeconds')==0 and not current().get('clockRunning'))
   tab(0);click('#v10NextPartido');click('#p76MatchDialogConfirm')
   wait(lambda:bool(current().get('p76PeriodResults',{}).get('Q'+str(q))))
   if q<4:
    if current().get('breakActive'):
     dbupdate(mp,{'breakEndAt':int(time.time()*1000)-1000,'breakPaused':False})
    wait(lambda:current().get('q')==q+1 and not current().get('breakActive'))
   else:
    wait(lambda:current().get('p76PeriodClosed') is True)
  eq(current()['homeScore'],8);eq(current()['awayScore'],0)
  click('#p76EndMatch');click('#p76MatchDialogConfirm')
  wait(lambda:current().get('p76ClearedAfterFinish') is True)
  final=current()['p76PublicResult']
  eq(final['homeScore'],8);eq(final['awayScore'],0);eq(set(final['periodResults']),{'Q1','Q2','Q3','Q4'})
  assert dbvalue('pd76IntegrationV1/'+prep+'/archivo/p76Jugadores/estadisticas/'+match) is not None
  d.save_screenshot(str(OUT/'full_match_final.png'));capture_audit('control-full-match')
 record('Accelerated four-quarter match with normal final, four recorded scores and archived statistics',match_four_periods)
 def audit_scope():
  assert len(audit_reports)>=3,audit_reports
  allrows=[x for report in audit_reports for x in report['report']['rows']]
  starts=[x for x in allrows if x['kind']=='runTransaction_start']
  assert starts and all(x['path'] not in ['/','?'] and x['path'].startswith('pd76IntegrationV1/<scope>') for x in starts),starts
  assert any(x['kind']=='tx_callback_first' and x['bytes']>0 for x in allrows)
  assert any(x['kind']=='snapshot_update' and x['bytes']>0 for x in allrows)
 record('Audit observed SDK transactions never target global root; snapshot sizes recorded',audit_scope)
finally:
 if d:
  try:
   for handle in d.window_handles:
    d.switch_to.window(handle);capture_audit('final-open-tab')
  except Exception:pass
  try:(OUT/'browser_logs.json').write_text(json.dumps(d.get_log('browser'),indent=2))
  except Exception:pass
 for c in drivers:
  try:c.quit()
  except:pass
 fixture.stdin.close()
 try:fixture.wait(timeout=5)
 except subprocess.TimeoutExpired:fixture.kill()
 server.shutdown()
 report={'mode':'real Chrome + real Firebase SDK / Auth and RTDB emulators, synthetic data only','passed':sum(t['status']=='PASS' for t in results),'failed':sum(t['status']=='FAIL' for t in results),'results':results}
 (ROOT/'audit_sdk_results.json').write_text(json.dumps({'mode':'emulator SDK calls, not transport bytes or real billing','phases':audit_phases,'captures':audit_reports,'capture_errors':audit_errors},indent=2))
 (ROOT/'browser_results.json').write_text(json.dumps(report,indent=2));print('BROWSER_REPORT',json.dumps(report),flush=True)
if not results or report['failed']:raise SystemExit(1)
