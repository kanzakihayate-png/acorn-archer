// 驗收用記錄。只存在這個分頁的記憶體，不擲亂數、不寫存檔、不輸出到主控台。
(()=>{
'use strict';
// 每個分類各自的保留筆數。超過時丟最舊的，彙總不受影響。
const caps={error:500,op:2000,ledger:5000,run:500,stage:3000,combat:8000,enemy:6000,draft:2000,loot:2000};
// 戰鬥回報的事件各自歸到哪個分類，沒列的都算關卡。
const battleChannel={offer:'draft',pick:'draft',bargain:'draft',shot:'combat',hit:'combat',hurt:'combat',hp:'combat',shield:'combat',
  warn:'enemy',act:'enemy',volley:'enemy',phase:'enemy'};
const buffers={},counts={},sums={},off=new Set(),listeners=new Set();
const started=Date.now();
let seq=0,host=null,baseline=null,claims=0,boot=null,current=null,source='',run=0,runs=0,reported='';
const skip=new Set(['regen','huntAt','legacyHuntAt','gearNext','activeRun','platformClaims','schemaVersion','projectId']);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);

function log(ch,type,data){
  if(off.has(ch))return null;
  const e={seq:++seq,ms:Date.now()-started,ch,type};
  if(run)e.run=run;
  if(current&&ch!=='op')e.op=current.seq;
  // 流水號、分類這些核心欄位不讓事件資料蓋掉。
  for(const k in data)if(!(k in e))e[k]=data[k];
  const list=buffers[ch]||(buffers[ch]=[]);
  list.push(e);
  if(list.length>(caps[ch]||1000))list.shift();
  counts[ch+'.'+type]=(counts[ch+'.'+type]||0)+1;
  // 接收端出錯不能波及正在進行的戰鬥。
  for(const fn of listeners)try{fn(e)}catch{}
  return e;
}
// 存檔攤平成「欄位路徑 → 值」。物件陣列只記長度，戰役檢查點與時間戳不列入。
function flatten(value,path,out,depth){
  if(typeof value==='number'||typeof value==='string'||typeof value==='boolean')out[path]=value;
  else if(Array.isArray(value)){
    if(depth<3&&value.every(v=>typeof v==='number'))value.forEach((v,i)=>{out[path+'.'+i]=v});
    else out[path+'#']=value.length;
  }else if(plain(value)&&depth<3)for(const k of Object.keys(value))flatten(value[k],path+'.'+k,out,depth+1);
}
function snapshot(){
  const out={};
  for(const k of Object.keys(host.data))if(!skip.has(k))flatten(host.data[k],k,out,1);
  return out;
}
// 與上次比對後的差異記成一筆帳，並把比對基準移到現在。
function flush(src){
  if(!host)return null;
  // 存檔在操作之外恢復正常時，下一次同樣的異常要能重記。
  if(host.platform.status==='ok')reported='';
  const now=snapshot(),changes=[],zeros=[];
  const by=src||current?.id||source||'unattributed';
  for(const k of new Set([...Object.keys(baseline),...Object.keys(now)])){
    const a=baseline[k],b=now[k];
    if(a===b)continue;
    // 開啟頁面時補上的零值欄位只列名稱。其他時候出現的新欄位照樣算一筆變動。
    if(b===0&&a===undefined&&by==='restore')zeros.push(k);
    else if(typeof b==='number'&&(typeof a==='number'||a===undefined))changes.push({k,d:b-(a||0),v:b,...(a===undefined?{added:true}:{})});
    else changes.push({k,from:a??null,to:b??null});
  }
  const list=host.data.platformClaims||[],fresh=list.slice(claims);
  baseline=now;claims=list.length;
  if(!changes.length&&!fresh.length&&!zeros.length)return null;
  for(const c of changes)if(c.d){
    const row=sums[c.k]||(sums[c.k]={});
    row[by]=(row[by]||0)+c.d;
  }
  // 操作那一筆只數自己造成的變動，同時發生的回復與同步另有來源。
  if(current&&by===current.id)current.changes=(current.changes||0)+changes.length;
  return log('ledger','change',{src:by,page:host.page(),changes,...(fresh.length?{claims:fresh}:{}),...(zeros.length?{zeros}:{})});
}
const raw=()=>{try{return localStorage.getItem(host.key)}catch{return undefined}};
function close(entry,before,began){
  const after=raw();
  entry.wrote=before===undefined||after===undefined?null:before!==after;
  entry.took=Math.round(performance.now()-began);
  const {status,reason}=host.platform,state=status==='ok'?'':status+(reason?':'+reason:'');
  if(state)entry.status=state;
  // 同一種存檔異常只記一次，恢復正常後再出現才會重記。
  if(state&&state!==reported)log('error','save',{status,reason,during:entry.cmd||entry.name||entry.src});
  reported=state;
}
// 一次玩家操作。期間的提示、存檔變動與寫入結果都掛在同一筆。
function op(cmd,fn){
  if(!host||current)return fn();
  flush();
  const before=raw(),began=performance.now();
  // 操作分類關掉時仍要知道是哪個指令，帳本才有來源。
  const entry=log('op','cmd',{cmd,from:host.page()})||{cmd};
  entry.id=cmd.split(':')[0];
  current=entry;
  try{return fn()}
  catch(error){entry.threw=String(error?.message||error);throw error}
  finally{
    flush();
    entry.to=host.page();
    close(entry,before,began);
    current=null;
  }
}
// 不是玩家按出來的變動，例如結算、計時器。
function scope(name,fn){
  if(!host||current||source)return fn();
  flush();
  const before=raw(),began=performance.now();
  source=name;
  try{return fn()}
  finally{
    const entry=flush(name);
    source='';
    if(entry)close(entry,before,began);
    else if(host.platform.status!=='ok')close({name},before,began);
    else reported='';
  }
}
function notice(text){
  if(current)(current.notices||(current.notices=[])).push(text);
  else log('op','notice',{text,page:host?.page()});
}
function attach(next){
  host=next;
  baseline=snapshot();
  claims=(host.data.platformClaims||[]).length;
  boot=raw()??null;
  const {status,reason}=host.platform;
  if(status!=='ok'){
    reported=status+(reason?':'+reason:'');
    log('error','save',{status,reason,during:'boot'});
  }
}
// tooled：這一局用過驗收工具，結束那一筆會標出來。
let tooled=false;
const begin=data=>{run=++runs;tooled=false;return log('run','start',data)};
// 結算的入帳先記，才會帶著這一局的編號。
const end=data=>{flush();const e=log('run','end',tooled?{...data,tooled}:data);run=0;return e};
function fingerprint(){
  // FNV-1a。只用來辨識這份記錄對應哪一版配表。
  const text=JSON.stringify(window.ACORN_TABLES||0)+JSON.stringify(window.ACORN_OPERATIONS||0);
  let h=0x811c9dc5;
  for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,0x01000193)}
  return (h>>>0).toString(16).padStart(8,'0');
}
const entries=ch=>ch?(buffers[ch]||[]).slice():Object.values(buffers).flat().sort((a,b)=>a.seq-b.seq);
function exportLines(){
  const head={kind:'header',project:window.ACORN_PROJECT?.id,schemaVersion:window.ACORN_PROJECT?.schemaVersion,config:fingerprint(),
    startedAt:new Date(started).toISOString(),exportedAt:new Date().toISOString(),url:location.href,
    viewport:[innerWidth,innerHeight],agent:navigator.userAgent,caps,off:[...off]};
  const lines=[head,{kind:'save',when:'boot',raw:boot},{kind:'save',when:'export',raw:host?raw()??null:null},
    ...entries(),{kind:'summary',counts,sums}];
  return lines.map(row=>JSON.stringify(row)).join('\n')+'\n';
}
addEventListener('error',e=>{log('error','script',{message:e.message,file:(e.filename||'').split('/').pop(),line:e.lineno,col:e.colno})});
addEventListener('unhandledrejection',e=>{log('error','promise',{message:String(e.reason?.message||e.reason)})});

window.AcornLog={log,op,scope,flush,notice,attach,begin,end,entries,export:exportLines,counts,sums,caps,
  on:ch=>!off.has(ch),
  toggle(ch,enabled){if(enabled)off.delete(ch);else off.add(ch)},
  listen(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
  clear(){for(const k of Object.keys(buffers))delete buffers[k];for(const k of Object.keys(counts))delete counts[k];for(const k of Object.keys(sums))delete sums[k]},
  get run(){return run},
  get host(){return host},
  // 驗收面板指定的下一局種子，開戰時讀走。
  nextSeed:undefined,
  battle:(type,data)=>{if(type==='qa'||type==='restore'&&data?.tooled)tooled=true;return log(battleChannel[type]||'stage',type,data)}};
})();
