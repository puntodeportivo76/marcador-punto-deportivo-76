from pathlib import Path
from html.parser import HTMLParser
import subprocess,tempfile,json,hashlib,re
class Parser(HTMLParser):
 def __init__(self):super().__init__(convert_charrefs=False);self.active=False;self.scripts=[]
 def handle_starttag(self,t,a):
  d=dict(a)
  if t=='script' and 'src' not in d and d.get('type','text/javascript') in ('text/javascript','module','application/javascript'):
   self.active=True;self.scripts.append([d.get('type'),self.getpos()[0],''])
 def handle_data(self,t):
  if self.active:self.scripts[-1][2]+=t
 def handle_endtag(self,t):
  if t=='script':self.active=False
d=Path(__file__).resolve().parent.parent; root=d/'candidate' if (d/'candidate').is_dir() else d
result=[]
with tempfile.TemporaryDirectory() as temp:
 for f in sorted(root.glob('*.html')):
  p=Parser();p.feed(f.read_text());checks=[]
  for i,(typ,line,content) in enumerate(p.scripts):
   js=Path(temp)/f'{i}.{"mjs" if typ=="module" else "js"}';js.write_text(content)
   r=subprocess.run(['node','--check',str(js)],capture_output=True,text=True)
   checks.append({'line':line,'passed':r.returncode==0,'error':r.stderr[:500] if r.returncode else None})
  result.append({'file':f.name,'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'count':len(checks),'passed':sum(x['passed'] for x in checks),'checks':checks})
control=(root/'P76_control_DEV003_UI_LAB.html').read_text()
assert control.count('dev003ui-')>=2 and 'b4082a-' not in control
assert len(re.findall(r'\brunTransaction\s*\(',control))==25
assert len(re.findall(r'\bonValue\s*\(',control))==33
overlay=(root/'P76_overlays_DEV003_UI_LAB.html').read_text()
assert 'const demo=qs.get(\'modo\')!==\'dev\'' in overlay and 'if(!validScope||!devHost)' in overlay
assert 'runTransaction(' not in overlay and not re.search(r'\b(?:set|update|remove)\(ref\(db',overlay)
out={'files':result,'passed':sum(x['passed'] for x in result),'count':sum(x['count'] for x in result),'guard':'dev003ui isolated; no overlay writes; control same transaction/listener call sites'}
(d/'tests'/'static_results.json').write_text(json.dumps(out,indent=2))
print(out['passed'],'/',out['count'])
assert out['passed']==out['count']
