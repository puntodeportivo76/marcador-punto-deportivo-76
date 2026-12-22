"""Browser tests for DEV-003 offline design preview and read-only overlay demo.
No login, Firebase, production data or deployment. Browser accesses loopback only."""
import functools, json, os, shutil, tempfile, threading, time
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait, Select

ROOT=Path(__file__).resolve().parent
WEB=ROOT.parent/'candidate'
if not WEB.is_dir(): WEB=ROOT.parent  # branch places files in dev003-ui/
OUT=Path(os.environ.get('PD76_EVIDENCE',str(ROOT/'browser_evidence')));OUT.mkdir(parents=True,exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(WEB)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/'
opts=Options()
for val in ['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-sync','--no-first-run','--window-size=1440,900','--log-level=3']:opts.add_argument(val)
driver=None;results=[]
def check(name,fn):
 try: fn();results.append({'name':name,'status':'PASS'});print('PASS',name,flush=True)
 except Exception as exc:
  results.append({'name':name,'status':'FAIL','detail':str(exc)[:700]});print('FAIL',name,str(exc)[:300],flush=True)
  if driver:driver.save_screenshot(str(OUT/f'failed_{len(results):02}.png'))
def attrib(selector,name):return driver.find_element(By.CSS_SELECTOR,selector).get_attribute(name)
def txt(id):return driver.find_element(By.ID,id).text
def click(selector):driver.find_element(By.CSS_SELECTOR,selector).click()
def viewport(w,h):
 driver.execute_cdp_cmd('Emulation.setDeviceMetricsOverride',{'width':w,'height':h,'deviceScaleFactor':1,'mobile':False,'screenOrientation':{'type':'landscapePrimary' if w>h else 'portraitPrimary','angle':90 if w>h else 0}})
def equal(a,b):assert a==b,(a,b)
def bounds(selector):
 return driver.execute_script('return [...document.querySelectorAll(arguments[0])].map(e=>{const r=e.getBoundingClientRect();return {w:r.width,l:r.left,r:r.right,t:r.top,b:r.bottom,scroll:e.scrollWidth,client:e.clientWidth}})',selector)
def screenshot(name):driver.save_screenshot(str(OUT/(name+'.png')))
def select_overlay(value):Select(driver.find_element(By.ID,'demoSelect')).select_by_value(value);WebDriverWait(driver,5).until(lambda d:d.find_element(By.ID,'stage').get_attribute('data-mode')==value or value=='oculto')
try:
 driver=webdriver.Chrome(service=Service(shutil.which('chromedriver')) if shutil.which('chromedriver') else Service(),options=opts)
 driver.execute_cdp_cmd('Network.enable',{})
 # Block public SDK, remote logos and any real Firebase request even if a regression introduces a URL.
 driver.execute_cdp_cmd('Network.setBlockedURLs',{'urls':['https://*','http://*.firebaseio.com/*','wss://*']})
 driver.get(url+'P76_CONTROL_PREVIEW_DEV003.html')
 wait=WebDriverWait(driver,8)
 wait.until(lambda d:len(d.find_elements(By.CSS_SELECTOR,'button[data-player]'))==12)
 check('12 jerseys with 5 foul squares each',lambda:equal(len(driver.find_elements(By.CSS_SELECTOR,'[data-player] .p76-dev003-fouls i')),60))
 check('Dorsal 26 contains 3 confirmed squares',lambda:equal(len(driver.find_elements(By.CSS_SELECTOR,'[data-player="26"] i.confirmed')),3))
 def foul():
  click('[data-player="28"]');equal(attrib('[data-player="28"]','data-foul-state'),'warning');click('[data-kind="personal"]');equal(attrib('[data-player="28"]','data-foul-state'),'excluded');assert not driver.find_element(By.CSS_SELECTOR,'[data-kind="2"]').is_enabled();click('#p76RegisterUndo');equal(attrib('[data-player="28"]','data-foul-state'),'warning')
 check('Fourth/fifth foul, exclusion and undo',foul)
 def points():
  click('[data-player="26"]');click('[data-kind="2"]');equal(txt('p76RegisterHomeScore'),'26')
  click('[data-register-side="away"]');click('[data-player="04"]');click('[data-kind="3"]');equal(txt('p76RegisterAwayScore'),'24')
 check('Two-touch scoring for both sides',points)
 def timing():
  click('[data-p76-original="p76Shot14"]');equal(txt('p76Dev003Shot'),'14 s');click('[data-p76-original="p76Shot24"]');equal(txt('p76Dev003Shot'),'24 s');click('[data-p76-original="p76PauseAll"]');wait.until(lambda d:txt('p76RegisterClock')!='06:42');click('[data-p76-original="p76PauseAll"]')
 check('Pause and both shot clock controls',timing)
 def reading():
  click('#p76Dev003Chronicle');assert driver.find_element(By.ID,'history').is_displayed();assert len(driver.find_elements(By.CSS_SELECTOR,'#historyList li'))>=2;click('#closeHistory')
 check('Chronicle separate view',reading)
 def mobile():
  viewport(771,360);time.sleep(.25);click('[data-register-side="home"]')
  rs=bounds('[data-player]');assert len(rs)==12 and all(r['w']>=25 and r['l']>=0 and r['r']<=772 for r in rs),rs
  assert driver.execute_script('return document.documentElement.scrollWidth<=innerWidth+1')
  screenshot('control_771x360')
 check('Honor X9c landscape layout 771x360',mobile)
 def portrait():
  viewport(390,780);time.sleep(.2);assert driver.execute_script('return document.documentElement.scrollWidth<=innerWidth+1');screenshot('control_390x780')
 check('Responsive portrait no horizontal overflow',portrait)
 viewport(1440,900);driver.get(url+'P76_overlays_DEV003_UI_LAB.html?modo=demo');wait.until(lambda d:d.find_element(By.CSS_SELECTOR,'.scorebar').is_displayed())
 check('Official logo loaded in the scoreboard',lambda:equal(driver.execute_script('return document.querySelector(".center img").naturalWidth>0'),True))
 check('Live score visual',lambda:screenshot('overlay_live'))
 def closing():
  select_overlay('cierre')
  assert '108' in txt('stage'), ('final score missing', txt('stage'))
  assert all(r['scroll']<=r['client']+2 for r in bounds('.points')),bounds('.points')
  click('#demoConfig');driver.find_element(By.NAME,'sponsors').send_keys('Auspiciador de prueba')
  driver.find_element(By.NAME,'mvp_name').send_keys('Selección de prueba');driver.find_element(By.NAME,'mvp_number').send_keys('26')
  click('#configForm button[type=submit]');assert 'auspiciador de prueba' in txt('stage').casefold(), ('sponsor absent', txt('stage'));assert 'selección de prueba' in txt('stage').casefold(), ('MVP absent', txt('stage'))
  screenshot('overlay_closing')
 check('Three digits, sponsor configuration and selected MVP',closing)
 for mode in ['presentacion','minuto','periodo','descanso','inicio']:
  def run(view=mode):
   select_overlay(view);assert driver.find_element(By.ID,'stage').is_displayed();screenshot('overlay_'+view)
  check('Overlay mode '+mode,run)
 def hidden():
  select_overlay('oculto');assert not driver.find_element(By.ID,'stage').is_displayed()
 check('Hide overlay',hidden)
 def deny():
  driver.get(url+'P76_overlays_DEV003_UI_LAB.html?modo=dev&prueba=invalid')
  assert 'alcance' in txt('alert');assert not driver.find_element(By.ID,'stage').is_displayed()
 check('Reject invalid scope before importing Firebase',deny)
finally:
 if driver:driver.quit()
 server.shutdown()
 report={'mode':'real Selenium browser, synthetic data, localhost only','passed':sum(r['status']=='PASS' for r in results),'failed':sum(r['status']=='FAIL' for r in results),'results':results}
 (OUT/'selenium_results.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));print(json.dumps(report,ensure_ascii=False),flush=True)
if not results or report['failed']:raise SystemExit(1)
