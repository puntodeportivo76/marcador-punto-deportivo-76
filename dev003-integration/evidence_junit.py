"""Export only observed results, never mark QA-001 cases or communicate with TestLink."""
from pathlib import Path
import json,xml.etree.ElementTree as ET
root=Path(__file__).resolve().parent
suites=ET.Element('testsuites',name='PD76 DEV-002/003 laboratorio de integración')
for file,key in [('partition_results.json','tests'),('adapter_results.json','tests'),('timing_results.json','tests'),('compound_results.json','tests'),('audit_unit_results.json','tests'),('syntax_results.json','checks'),('emulator_results.json','testResults'),('browser_results.json','results')]:
 p=root/file
 if not p.exists():continue
 data=json.loads(p.read_text());rows=data[key]
 suite=ET.SubElement(suites,'testsuite',name=p.stem,tests=str(len(rows)),failures=str(sum(r.get('status')=='FAIL' for r in rows)))
 for r in rows:
  c=ET.SubElement(suite,'testcase',classname='DEV003-INTEGRACION.'+p.stem,name=r.get('name') or str(r.get('file'))+':'+str(r.get('script')))
  if r.get('status')=='FAIL':ET.SubElement(c,'failure',message=str(r.get('detail','Failed'))[:4000])
ET.ElementTree(suites).write(root/'PD76_DEV003_INTEGRACION_junit.xml',encoding='utf-8',xml_declaration=True)
