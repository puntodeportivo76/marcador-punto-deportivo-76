from html.parser import HTMLParser
from pathlib import Path
import subprocess,tempfile,json
class Parser(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=False);self.s=[];self.active=False
 def handle_starttag(self,t,a):
  a=dict(a)
  if t=='script' and 'src' not in a and a.get('type','text/javascript') in ['text/javascript','module']:self.active=True;self.s.append([a.get('type'),''])
 def handle_data(self,t):
  if self.active:self.s[-1][1]+=t
 def handle_endtag(self,t):
  if t=='script':self.active=False
root=Path(__file__).resolve().parent
res=[]
for f in sorted((root/'dist').glob('*.html')):
 p=Parser();p.feed(f.read_text())
 for i,(kind,s) in enumerate(p.s):
  with tempfile.NamedTemporaryFile('w',suffix='.mjs' if kind=='module' else '.js') as file:
   file.write(s);file.flush();r=subprocess.run(['node','--check',file.name],capture_output=True,text=True)
   res.append({'file':f.name,'script':i,'status':'PASS' if not r.returncode else 'FAIL','detail':r.stderr[:400]})
 assert 'demo-pd76-integration' in f.read_text()
 assert 'Content-Security-Policy' in f.read_text()
 assert 'https://www.gstatic.com/firebasejs/' not in f.read_text()
control=(root/'dist'/'P76_control_INTEGRACION.html').read_text()
assert control.count('window.p76LabRef(')==12 and control.count('window.p76LabColdTx(')==2
report={'passed':sum(x['status']=='PASS' for x in res),'failed':sum(x['status']=='FAIL' for x in res),'checks':res}
(root/'syntax_results.json').write_text(json.dumps(report,indent=2));print('SYNTAX',report['passed'],report['failed'])
assert not report['failed']
