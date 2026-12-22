// Pure view model: no Firebase calls. Confirmed and local pending are never conflated.
function p76Dev003FoulView(confirmed,pending=0){
 const normalize=n=>Math.max(0,Math.floor(Number.isFinite(Number(n))?Number(n):0));
 const count=normalize(confirmed),waiting=Math.min(normalize(pending),Math.max(0,5-count));
 return {count,waiting,state:count+waiting>=5?'excluded':count+waiting===4?'warning':'normal',
  cells:Array.from({length:5},(_,i)=>i<count?'confirmed':i<count+waiting?'pending':'empty'),
  label:count+' faltas personales confirmadas'+(waiting?' · '+waiting+' pendiente'+(waiting===1?'':'s'):'')+(count+waiting>=5?' · excluida':'')};
}
