// Task_Task 類別 11，360001～360010。用任務鍵記錄，與禮包取得的同種碎片分開計算。
'use strict';
window.createLevelGoal=function({data,lv,I,medal,dialog,btn,notice,play,taskEvent},platform){
  const ledger=window.OfferLedger,shard=506,amount=5;
  const goals=[5,9,11,14,18,21,24,26,28,30].map((level,i)=>({level,key:'levelGoal:'+(360001+i)}));
  const total=goals.length*amount;
  // 功能 123 的 3|0 暫依普通第 3 章開放，不跟隨目前正在瀏覽的章節。
  const unlocked=()=>data.clears.some(k=>/^\d+N$/.test(k)&&parseInt(k,10)>=2);
  function progress(){
    const {taken}=ledger.state(data),current=lv();
    return goals.map(({level,key})=>({level,key,current,status:taken[key]?'claimed':current>=level?'ready':'locked'}));
  }
  const ready=row=>row.status==='ready';
  const entry=()=>unlocked()?medal('levelGoal','holly','衝級福利',progress().some(ready)):'';
  function row({level,current,status}){
    const n=Math.min(level,current),label={claimed:'已領取',ready:'可領取',locked:'未達成'}[status];
    return `<div class="goalRow" data-level="${level}" data-status="${status}">
      <b class="goalLevel">${level}<span>級</span></b>
      <div class="goalBar" role="progressbar" aria-label="${level} 級進度" aria-valuemin="0" aria-valuemax="${level}" aria-valuenow="${n}">
        <i style="width:${100*n/level}%"></i><b>${n} / ${level}</b>
      </div>
      <span class="goalShard" role="img" aria-label="冬青碎片 × ${amount}">${I('leaf')}<b>×${amount}</b></span>
      <span class="goalState" role="img" aria-label="${label}">${status==='ready'?'可領':I(status==='claimed'?'check':'lock')}</span>
    </div>`;
  }
  function open(){
    if(!unlocked())return;
    const rows=progress(),taken=rows.filter(r=>r.status==='claimed').length*amount;
    dialog('level-goal','衝級福利',`
      <div class="goalBanner">
        <div class="goalPortrait">${I('holly')}</div>
        <strong>冬青碎片</strong>
        <span>升到 ${goals.at(-1).level} 級，領滿 ${total} 枚</span>
        <div class="goalSummary">已領 ${I('leaf')} <b>${taken} / ${total}</b></div>
      </div>
      <div class="goalTrack" data-scroll tabindex="0" aria-label="帳號等級獎勵">${rows.map(row).join('')}</div>
      ${btn('claimLevelGoal',taken===total?'已全部領取':'一鍵領取','goalClaim green',!rows.some(ready))}`,
      {cls:'goalSheet'});
    const list=document.querySelector('#overlay .goalTrack');
    const focus=list.querySelector('[data-status="ready"]')||list.querySelector('[data-status="locked"]')||list.lastElementChild;
    list.scrollTop=focus.offsetTop-list.firstElementChild.offsetTop-focus.offsetHeight-4;
  }
  function claim(){
    if(!unlocked())return;
    const pending=progress().filter(ready);
    if(!pending.length)return;
    const count=pending.length*amount;
    const ok=platform.transact({},{mutate:d=>{
      const o=ledger.stamp(d,ledger.today(platform));
      for(const {key} of pending){
        if(o.taken[key])return false;
        o.taken[key]=true;
      }
      return ledger.deposit(d,o,[[shard,count]],taskEvent);
    }});
    if(!ok)return notice('未能領取，請確認裝置日期與存檔狀態');
    play('coin');
    document.querySelector('#lobby [data-action="levelGoal"] .badge')?.remove();
    open();
    notice('獲得冬青碎片 × '+count);
  }
  return {entry,open,claim};
};
