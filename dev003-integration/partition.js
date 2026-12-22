/* DEV-002 + DEV-003 storage layout. No SDK, pure transformations. */
(function(g){'use strict';
 const PROJECT='demo-pd76-integration', PREFIX='pd76IntegrationV1';
 const MATCH_MAPS=['nominas','estadisticas','sincronizacion'];
 const HOT_TOP=new Set(['marcador','teamIntroOverlay','sponsorOverlay']);
 const HOT_PLAYER=new Set(['partidoActual',...MATCH_MAPS]);
 const META_TOP=new Set(['p76Equipos','p76Configuracion','overlayConfig']);
 const META_PLAYER=new Set(['catalogos','entrenadores','ultimoPartidoFinalizado','partidosFinalizados','parciales']);
 const clone=v=>v==null?null:JSON.parse(JSON.stringify(v));
 const scopeOK=s=>/^dev003int-[A-Za-z0-9_-]{8,70}$/.test(String(s));
 function parts(path){const s=String(path??'').replace(/^\/+|\/+$/g,'');if(!s)return [];const p=s.split('/');if(p.some(k=>!k||/[.#$\[\]\\\x00-\x1f\x7f]/.test(k)||['__proto__','constructor','prototype'].includes(k)||k==='..'))throw Error('Ruta no válida');return p}
 function scopePath(s){if(!scopeOK(s))throw Error('Alcance inválido');return PREFIX+'/'+s}
 function locationFor(path){const p=parts(path);if(!p.length)return 'operacion';if(HOT_TOP.has(p[0]))return 'operacion/'+p.join('/');if(META_TOP.has(p[0]))return 'meta/'+p.join('/');if(p[0]==='p76Jugadores'){if(p.length===1||HOT_PLAYER.has(p[1]))return 'operacion/'+p.join('/');if(META_PLAYER.has(p[1]))return 'meta/'+p.join('/')}throw Error('Ruta no registrada: '+p.join('/'))}
 function archiveFor(path){const p=parts(path);return p[0]==='p76Jugadores'&&MATCH_MAPS.includes(p[1])?'archivo/'+p.join('/'):null}
 function join(data){if(data==null)return null;const live=clone(data.operacion)||{},meta=clone(data.meta)||{},archive=clone(data.archivo)||{};const lp=live.p76Jugadores||{},mp=meta.p76Jugadores||{},ap=archive.p76Jugadores||{};const players={...mp,...lp};for(const k of MATCH_MAPS){const all={...(ap[k]||{}),...(lp[k]||{})};if(Object.keys(all).length)players[k]=all;else delete players[k]};return {...meta,...live,p76Jugadores:players}}
 function split(logical){if(logical==null)return null;const operacion={},meta={},archivo={p76Jugadores:{}},lp={},mp={};const players=logical.p76Jugadores||{},id=players.partidoActual?.id||'preparacion';for(const [k,v] of Object.entries(logical)){if(k==='p76Jugadores')continue;if(HOT_TOP.has(k))operacion[k]=v;else if(META_TOP.has(k))meta[k]=v;else throw Error('Nodo no registrado: '+k)}for(const [k,v] of Object.entries(players)){if(MATCH_MAPS.includes(k)){const current={},old={};for(const [mid,row] of Object.entries(v||{})){(mid===id?current:old)[mid]=row}if(Object.keys(current).length)lp[k]=current;if(Object.keys(old).length)archivo.p76Jugadores[k]=old}else if(HOT_PLAYER.has(k))lp[k]=v;else if(META_PLAYER.has(k))mp[k]=v;else throw Error('Nodo de jugadoras no registrado: '+k)}if(Object.keys(lp).length)operacion.p76Jugadores=lp;if(Object.keys(mp).length)meta.p76Jugadores=mp;return {operacion,meta,archivo}}
 function mapUpdate(updates){const out={};for(const [k,v] of Object.entries(updates)){if(!parts(k).length)throw Error('Actualización de raíz prohibida');out[locationFor(k)]=v}return out}
 const atPath=(v,path)=>parts(path).reduce((x,k)=>x?.[k],v)??null;
 function snap(v){return {val:()=>clone(v),exists:()=>v!=null,child:k=>snap(atPath(v,k))}}
 const api={PROJECT,PREFIX,MATCH_MAPS,scopeOK,scopePath,locationFor,archiveFor,join,split,mapUpdate,snap};if(typeof module!=='undefined')module.exports=api;else g.P76Partition=api;
})(globalThis);
