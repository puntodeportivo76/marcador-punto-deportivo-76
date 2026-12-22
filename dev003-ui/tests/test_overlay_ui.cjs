// UI execution with a minimal deterministic DOM model. No real rendering or network.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const root=path.resolve(__dirname,'..');
class E {
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this._text='';this.style={setProperty:(n,v)=>{this.style[n]=v}};this.hidden=false}
 append(...nodes){for(const n of nodes){if(n)this.children.push(typeof n==='string'?Object.assign(new E('#text'),{textContent:n}):n)}}
 replaceChildren(...nodes){this._text='';this.children=[];this.append(...nodes)}
 set textContent(t){this._text=String(t??'');this.children=[]}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
 setAttribute(n,v){this.attributes[n]=String(v)}
}
const globals={},body=new E('body'),ids=['stage','demoBar','alert','configPanel','configForm','configCancel','demoConfig','demoSelect','scorePlus','configStatus'];
for(const id of ids){const el=new E();el.id=id;globals[id]=el;body.append(el)}
function find(n,id){if(n.id===id)return n;for(const a of n.children){const f=find(a,id);if(f)return f}return null}
const form=globals.configForm;form.elements={sponsors:{value:''}};for(const k of ['name','number','points','reb','ast','stl'])form.elements['mvp_'+k]={value:''};
let callback,clock=100000;const storage=new Map(),winEvents={};
const doc={body,hidden:false,createElement:t=>new E(t),getElementById:id=>find(body,id)};
const ctx={document:doc,location:{search:'?modo=demo&vista=marcador',hostname:'',origin:'null'},URL,URLSearchParams,window:{addEventListener:(e,fn)=>{winEvents[e]=fn}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setInterval:fn=>{callback=fn;return 1},clearInterval:()=>{},Date:class extends Date{static now(){return clock}},console};
const candidate=fs.readFileSync(path.join(root,'candidate/P76_overlays_DEV003_UI_LAB.html'),'utf8');const script=candidate.match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInNewContext(script,ctx,{filename:'Overlay candidate'});const stage=globals.stage;
const results=[];const check=(name,fn)=>{try{fn();results.push({name,status:'PASS'})}catch(e){results.push({name,status:'FAIL',error:e.message})}};
const select=v=>globals.demoSelect.onchange({target:{value:v}});
check('Initial scoreboard demo',()=>{assert.equal(stage.dataset.mode,'marcador');assert.equal(stage.hidden,false);assert.match(stage.textContent,/56/);assert.match(stage.textContent,/48/);assert.match(stage.textContent,/06:42/)});
check('Increment local score performs update',()=>{globals.scorePlus.onclick();assert.match(stage.textContent,/59/)});
check('Clock tick does not rebuild DOM',()=>{const children=stage.children;clock+=200;callback();assert.equal(children,stage.children)});
check('Presentation view with category',()=>{select('presentacion');assert.equal(stage.dataset.mode,'presentacion');assert.match(stage.textContent,/HALCÓN/);assert.match(stage.textContent,/U13/)});
check('Timeout view and countdown',()=>{select('minuto');assert.match(stage.textContent,/Minuto pedido/);assert.equal(find(stage,'ovTimeout').textContent,'01:00');clock+=1000;callback();assert.equal(find(stage,'ovTimeout').textContent,'00:59')});
check('Period table',()=>{select('periodo');assert.match(stage.textContent,/FIN DEL 1° PERÍODO/);assert.match(stage.textContent,/TOTAL/)});
check('Rest statistics',()=>{select('descanso');assert.match(stage.textContent,/Medio tiempo/);assert.match(stage.textContent,/Rebotes/);assert.match(stage.textContent,/12/)});
check('Closing three digits and non-fake MVP hidden',()=>{select('cierre');assert.match(stage.textContent,/108/);assert.match(stage.textContent,/97/);const mvp=stage.children[2].children[1];assert.equal(mvp.hidden,true)});
check('Sponsor and manual MVP config persists',()=>{globals.demoConfig.onclick();assert.equal(globals.configPanel.hidden,false);form.elements.sponsors.value='Auspiciador test | https://example.test/logo.png\nSegundo';form.elements.mvp_name.value='Demo';form.elements.mvp_number.value='26';form.elements.mvp_points.value='24';form.onsubmit({preventDefault(){},currentTarget:form});assert.match(stage.textContent,/Auspiciador test|Segundo/);assert.match(stage.textContent,/MVP/);assert.match(stage.textContent,/#26 · Demo/);assert.equal(storage.size,1)});
check('Intro uses supplied muted video',()=>{select('inicio');assert.equal(stage.children[0].src,'P76_Intro_8s.mp4');assert.equal(stage.children[0].muted,true)});
check('Hide overlay',()=>{select('oculto');assert.equal(stage.hidden,true)});
const out={mode:'offline DOM model; no real rendering or network',passed:results.filter(x=>x.status==='PASS').length,failed:results.filter(x=>x.status==='FAIL').length,results};
fs.writeFileSync(path.join(__dirname,'overlay_ui_results.json'),JSON.stringify(out,null,2));console.log(out.passed+'/'+results.length+' passed');for(const item of results.filter(x=>x.status==='FAIL'))console.error(item);if(out.failed)process.exitCode=1;
