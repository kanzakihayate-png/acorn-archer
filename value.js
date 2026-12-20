'use strict';
// 各頁只負責顯示。可購、可領、餘額與期限都由同一份交易狀態決定。
window.offerValue=function({I,B,dialog,fmt,data,tables,items}){
  const names=['每日好禮','通行證','冒險基金','通天塔基金'];
  const icons=['openChest','trophy','map','skyTower'];
  const badge=ready=>ready?'<i class="badge" aria-label="有獎勵可領"></i>':'';
  const timer=m=>'<time data-offer-time>'+m.remaining+'</time>';
  function choice(action,title,html,selected,disabled=false){
    return `<button type="button" data-action="${action}" aria-label="${title}" aria-pressed="${selected}"
      ${disabled?'disabled':''}>${html}</button>`;
  }
  function tabs(m){
    return '<nav class="valueTabs" aria-label="超值分頁">'+names.map((name,i)=>
      choice('valueTab:'+i,name,I(icons[i])+'<span>'+name+'</span>'+badge(m.tabs[i]),m.tab===i)).join('')+'</nav>';
  }
  function daily(m){
    const target=m.heroes[m.hero],bundle=m.offers[3],singles=m.offers.slice(0,3);
    const original=singles.reduce((n,o)=>n+o.cost,0);
    const bonus=bundle.gems-singles.reduce((n,o)=>n+o.gems,0);
    const stash=(action,icon,label,n)=>B(action,I(icon)+label+' <b>'+fmt(n)+'</b>','valueStash');
    const roster=m.heroes.map(({name,icon},i)=>choice('valueHero:'+i,name,I(icon),i===m.hero,m.locked)).join('');
    const reward=(icon,label,qty)=>`<span title="${label} × ${qty}" aria-label="${label} × ${qty}">${I(icon)}<b>${fmt(qty)}</b></span>`;
    const deals=singles.map((o,i)=>{
      const label=['超值禮包','優選禮包','尊享禮包'][i];
      const bought=o.bought||bundle.bought;
      const price=bought?'已購買':I('aurora')+fmt(o.cost);
      return `<div class="valueDeal">
        <strong>${label}<em>${o.rate}%</em></strong>
        <div class="valuePrizes">${reward('gem','鑽石',o.gems)}${reward(target.icon,target.name+'碎片',o.fixed)}
          ${reward('bag','隨機碎片包',o.random)}${reward('chest','自選箱',o.boxes)}</div>
        <div>${B('valueBuy:'+i,price,'btn',label+'，'+(bought?'已購買':o.cost+' 極光晶'),!o.enabled||bought)}
          <small>每日限購 ${bought?1:0}/1</small></div>
      </div>`;
    }).join('');
    const bundleText=bundle.bought?'已購買':!bundle.enabled&&m.locked?'已單購':I('aurora')+'<s>'+fmt(original)+'</s>'+fmt(bundle.cost);
    return `<header class="valueHeroes">
      <div class="valueFocus"><strong>${m.locked?I('lock'):''}${target.name}</strong>
        ${stash('valueBag','bag','碎片',m.shards)}${stash('valueBoxes','chest','自選箱',m.boxes)}</div>
      <div class="valueHeroList" role="group" aria-label="${m.locked?'今日角色已鎖定':'切換角色'}">${roster}</div>
      </header>
      <div class="valueBalance"><span>${I('aurora')}極光晶 <b>${fmt(data.aurora||0)}</b></span><span>${timer(m)} 更新</span></div>
      <div class="valueScroll valueOffers" data-scroll>
        <div class="valueGift">${I('openChest')}<strong>福利禮包</strong><span>${I('gem')}${tables.free.deals}</span>
          ${B('valueFree',m.free?'免費領取'+badge(true):'已領取','btn green','福利禮包，'+tables.free.deals+' 鑽石',!m.free)}</div>
        ${deals}
      </div>
      <div class="valueBundle">
        <div><strong>一鍵購買所有特惠禮包 <em>${bundle.rate}%</em></strong>
          <span>${I('gem')}${fmt(bundle.gems)} <b>含額外 ${fmt(bonus)} 鑽</b></span></div>
        ${B('valueBuy:3',bundleText,'btn','合購，'+bundle.cost+' 極光晶',!bundle.enabled||bundle.bought)}
      </div>`;
  }
  function journey(m){
    if(m.tab===1){
      const fill=m.next?Math.min(100,100*m.xp/m.next):100;
      return `<header class="valueJourney">${I('trophy')}<div>
        <div class="valueStatus"><strong>第 ${m.season} 賽季</strong><span>剩餘 ${timer(m)}</span></div>
        <div class="valueProgress"><b>Lv. ${m.level}</b><div><i style="width:${fill}%"></i>
          <span>${m.next?fmt(m.xp)+' / '+fmt(m.next):'已滿級'}</span></div></div>
        </div></header>`;
    }
    const stages=Array.from({length:m.stages},(_,i)=>choice('valueStage:'+i,'第 '+(i+1)+' 階段','第 '+(i+1)+' 段',i===m.stage)).join('');
    return `<header class="valueJourney">${I(icons[m.tab])}<div class="valueStatus">
        <strong>${names[m.tab]}</strong><span>已通過 ${fmt(m.progress)} ${m.tab===2?'章':'層'}</span></div>
      </header><div class="valueStages" role="group" aria-label="基金階段">${stages}</div>`;
  }
  function rewardTable(m){
    const unit=['','等級','章節','層數'][m.tab];
    const header=m.tracks.map(t=>'<strong>'+t.name+'</strong>').join('');
    const rows=m.rows.map((row,i)=>{
      const n=m.tab===1?i+1:row.need;
      const cells=row.tracks.map(({loot,claimed,ready},j)=>{
        const track=m.tracks[j];
        const status=claimed?'已領取':ready?'領取':!track.active?'尚未解鎖':'尚未達成';
        const cls=claimed?'taken':ready?'claimable':!track.active?'sealed':'waiting';
        const mark=claimed?I('check'):!track.active?I('lock'):'';
        const content=items(loot)+(mark?'<span class="valueMark">'+mark+'</span>':'');
        const title=loot.map(([id,q])=>(tables.items[id]||'獎勵')+' × '+fmt(q)).join('、');
        return B('valueTake:'+(i*3+j),content,'valueCell '+cls,unit+' '+n+' '+track.name+'，'+status+' '+title,!ready||claimed);
      }).join('');
      return `<div class="valueLine${m.progress>=row.need?' reached':''}"><b>${n}</b>${cells}</div>`;
    }).join('');
    const unlock=m.tracks.map((t,i)=>{
      if(i===0)return B('valueAll','一鍵領取'+badge(m.ready),'btn green','一鍵領取',!m.ready);
      const price=t.price==null?'未開放':'NT$'+fmt(t.price);
      const title=(t.estimate&&!t.active?'模擬 · ':'')+t.name;
      return B('valueTrack:'+i,`<span>${title}</span><b>${t.active?'已解鎖':price}</b>`,'btn',
        t.name+'，'+(t.active?'已解鎖':price),t.active||t.price==null);
    }).join('');
    return `${journey(m)}<div class="valueHead"><b>${unit}</b>${header}</div>
      <div class="valueScroll valueRewards" data-scroll tabindex="0" aria-label="${names[m.tab]}獎勵">${rows}</div>
      <div class="valueUnlock">${unlock}</div>`;
  }
  return function value(m){
    const key=m.tab+'-'+(m.stage??0);
    const list=()=>window.document?.querySelector('#overlay .valuePage .valueScroll');
    const before=list(),offset=before?.dataset.list===key?before.scrollTop:null;
    dialog('value','超值',
      B('valueInfo','!','round valueHelp',names[m.tab]+'說明')+(m.tab===0?daily(m):rewardTable(m))+tabs(m),
      {cls:'valuePage valueTab'+m.tab,close:'offerBack'});
    const after=list();
    if(!after)return;
    after.dataset.list=key;
    if(offset!=null)after.scrollTop=offset;
    else if(m.tab){
      const target=after.querySelector('.claimable')?.parentElement||after.querySelector('.valueLine:not(.reached)')||after.lastElementChild;
      if(target)after.scrollTop=Math.max(0,target.offsetTop-after.clientHeight*.25);
    }
  };
};
