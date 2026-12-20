// 新手禮包與特權卡只呈現目前的資格。確認、領取、跨日與寫入由共用交易流程處理。
'use strict';
window.offerBenefits=function({I,B,btn,fmt,dialog,tables,items}){
  const nt=n=>'NT$ '+fmt(n);
  const dot=ready=>ready?'<i class="badge" aria-label="可領取">!</i>':'';
  function starter({index,tiers}){
    const offer=tables.starter[index],state=tiers[index];
    const tabs=tables.starter.map(({price},i)=>{
      const t=tiers[i];
      const label=nt(price);
      return B('starterTab:'+i,label+dot(t.ready>=0),'giftTier'+(i===index?' selected':''),
        label+(i===index?'，已選擇':'')+(t.ready>=0?'，可領取':''));
    }).join('');
    const days=offer.days.map((pairs,i)=>{
      const done=state.claimed[i],ready=state.ready===i;
      const status=done?I('check')+'已領':ready?'可領取':state.owned?I('lock'):'';
      return `<div class="giftDay${done?' done':ready?' ready':''}">
        <div class="giftDate">第 ${i+1} 天${status?'<span>'+status+'</span>':''}</div>
        <div class="giftItems">${items(pairs)}</div>
      </div>`;
    }).join('');
    const purchase=btn('starterBuy:'+index,nt(offer.price)+
      (offer.rate?'<span class="giftRate">'+offer.rate+'%</span>':''),'giftClaim');
    const collect=btn('starterTake:'+index,state.ready>=0?'領取第 '+(state.ready+1)+' 天獎勵':
      state.claimed.every(Boolean)?'已全部領取':'明日再領','giftClaim green',state.ready<0);
    dialog('starter','新手禮包',`
      <div class="giftPanorama">
        <div class="giftChest" aria-hidden="true">${I('openChest')||I('chest')}${I('coin')}${I('gem')}</div>
        <strong>豪禮<em>3</em>日連享</strong>
      </div>
      <div class="giftTiers" role="group" aria-label="禮包價格">${tabs}</div>
      <div class="giftDays" data-scroll>${days}</div>
      ${state.owned?collect:purchase}
      ${B('offerBack','點按空白處關閉','giftDismiss','關閉新手禮包')}`,
      {cls:'starterGift',close:'offerBack'});
  }

  function rewards(label,pairs){
    if(!pairs.length)return '';
    const gems=pairs.find(([id])=>id===2);
    const other=pairs.filter(([id])=>id!==2);
    return '<div class="privilegeAward"><b>'+label+'</b>'+
      (gems?'<span aria-label="鑽石 '+fmt(gems[1])+'">'+I('gem')+fmt(gems[1])+'</span>':'')+
      (other.length?items(other):'')+'</div>';
  }
  function cardButtons(row,card){
    const buy='cardBuy:'+row.id,price=card.price==null?'尚未開放':nt(card.price);
    if(!card.active)return btn(buy,price,'',card.price==null)+
      (card.estimate&&card.price!=null?'<small>模擬價格</small>':'');
    const receive=row.daily.length?
      btn('cardTake:'+row.id,card.ready?'領取'+dot(true):'今日已領','green',!card.ready):
      '<b class="privilegeOwned">'+I('check')+'已啟用</b>';
    const renew=row.id===121&&card.enabled&&card.price!=null?
      B(buy,'續購 '+price,'privilegeRenew'):'';
    return receive+renew;
  }
  function privilege({cards,free,ready}){
    const list=tables.cards.map((row,i)=>{
      const card=cards[i];
      if(!card.enabled&&!card.active)return '';
      const term=row.days===0?'永久':(card.active?'剩餘 '+card.left:row.days)+' 天';
      return `<section class="privilegeCard" data-card="${row.id}">
        <div class="privilegeHead">
          <span aria-hidden="true">${I(card.icon)||I('shield')}</span>
          <strong>${card.name}</strong>
          <b>${term}</b>
        </div>
        <div class="privilegeDetail">
          <div class="privilegePrizes">
            ${rewards('立得',row.instant)}${rewards('每日',row.daily)}
          </div>
          <div class="privilegePay">${cardButtons(row,card)}</div>
        </div>
        ${card.info?'<small>'+card.info+'</small>':''}
      </section>`;
    }).join('');
    const last=document.querySelector('#overlay .privilegeScroll')?.scrollTop||0;
    dialog('privilege','特權卡',`
      <div class="privilegeScroll" data-scroll tabindex="0" aria-label="特權卡清單">
        <div class="privilegeFree">
          <strong>每日好禮</strong><span>${I('gem')}${tables.free.cards}</span>
          ${btn('cardFree',free?'領取'+dot(true):'今日已領','green',!free)}
        </div>
        ${list}
      </div>
      <div class="privilegeFoot">${btn('cardAll','一鍵領取'+dot(ready),'green',!ready)}</div>`,
      {cls:'privilegePage',close:'offerBack'});
    if(last)document.querySelector('#overlay .privilegeScroll').scrollTop=last;
  }
  return {starter,privilege};
};
