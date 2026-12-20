'use strict';
// 未開放銘刻前，依每種符文的原始物品 ID 保存到禮包物品。
window.RunePackItems=(()=>{
  const engravings=[
    ['和鳴箭','rapid'],['精靈威嚇','skylark'],['飛刃分裂','swiftArrow'],['流星分裂','critBurst'],
    ['吐息球','windGust'],['元素結界','fire'],['精靈合擊','luna'],['飛刃之巢','thornBow'],
    ['藥水湧泉','potion'],['元素暴擊','critFlare'],['生命潮汐','springWater'],['環繞星','crescent'],
    ['迴響飛鐮','sawBlade'],['荊棘暴擊','critSun']
  ];
  return {163:['附魔石','enchantStone'],147:['應許遺跡鏟','promiseShovel'],
    ...Object.fromEntries(engravings.map((v,i)=>[340140+100*i,v]))};
})();

window.createRunePacks=function(ui,platform){
  const {B,btn,I,fmt,badge,dialog,notice,play,data,pageId,runeReady,gem,market,compactNumber}=ui;
  const rules=createRunePackRules(ui,platform),periods=['day','week','month'],labels=['每日','每週','每月'];
  const fixed={1:['金幣','coin'],2:['寶石','gem'],125:['遺跡鏟','shovel'],5000:['強化卷軸','scroll'],
    5141:['隨機史詩特殊符文','critStar'],...RunePackItems};
  const choices=ACORN_RUNE_PACKS.choices;
  const daily='rune-packs',confirm='rune-pack-confirm',receipt='rune-pack-receipt';
  let tab=0,shown=[],offer=null,pick=-1,serial=0,shownDay='',position=0;
  const available=items=>items.some(p=>!p.price&&!p.blocked);
  const isMark=id=>id>=340140;
  const category=id=>['攻擊','防禦','特殊','銘刻'][Math.floor(id/10000)-31];
  const price=o=>'NT$ '+fmt(o.price);
  const listNode=()=>document.querySelector('#overlay .rpGrid');
  function entry(){
    shownDay=platform.clock.day();
    const free=periods.some(p=>available(rules.list(p)));
    return B('runePacks',I('starterPack')+'<span>禮包</span>'+badge(free),'rpEntry','符文禮包'+(free?'，可免費領取':''));
  }
  function label(id){
    if(isMark(id))return '銘刻・'+fixed[id][0];
    return fixed[id]?.[0]||'史詩・'+RuneInventory.catalog.get(String(id-30)).name;
  }
  function art(id){
    if(!fixed[id])return gem({id:String(id-30),grade:3});
    const icon=I(fixed[id][1]);
    return isMark(id)?'<span class="rpMark">'+icon+'</span>':icon;
  }
  function productName(p){
    if(!p.price)return '免費禮包';
    if(p.choice)return category(choices[p.choice][0][0])+'自選';
    if(p.rewards.some(([id])=>id===5141))return '特殊符文';
    return p.rewards.some(([id])=>id===147)?'應許遺跡鏟':'遺跡鏟';
  }
  function contents(items){
    return items.map(([id,n])=>label(id)+' × '+fmt(n)).join('、');
  }
  function slot(id,n,custom=false){
    return `<span class="rpSlot item${id}${custom?' choice':''}" title="${custom?'自選'+category(id)+'符文':label(id)} × ${n}">
      ${custom?I('chest'):art(id)}<b>${fmt(n)}</b></span>`;
  }
  function tile(p){
    const option=choices[p.choice]?.[0];
    const desc=contents(p.rewards)+(option?'、自選史詩'+category(option[0])+'符文 × '+option[1]:'');
    const action=p.blocked?p.message:p.price?price(p):'免費領取';
    return B('runeOffer:'+p.id,`<span class="rpName">${productName(p)}</span>
      <span class="rpLoot size${p.rewards.length+Number(!!option)}">${p.rewards.map(([id,n])=>slot(id,n)).join('')}${option?slot(...option,true):''}</span>
      <span class="rpRate">${p.price&&p.rate?p.rate+'% 超值':'限領一次'}</span>
      <span class="rpPrice">${p.taken?I('check'):''}${action}</span>`,
      'rpRow'+(p.price?'':' free')+(p.taken?' taken':''),productName(p)+'，'+desc+'，'+action,p.blocked);
  }
  function wallet(){
    return '<div class="rpWallet">'+[[1,data.gold],[2,data.gems],[125,data.signItems?.signItem125],[147,data.signItems?.signItem147]]
      .map(([id,n])=>`<span data-rp-item="${id}" title="${label(id)} ${fmt(n||0)}">${art(id)}${compactNumber(n||0)}</span>`).join('')+'</div>';
  }
  function show(index=tab,top=0){
    offer=null;tab=index;shownDay=platform.clock.day();
    const all=periods.map(p=>rules.list(p));
    shown=all[tab];
    const tabs=labels.map((s,i)=>B('runePeriod:'+i,s+'特惠'+badge(available(all[i])),i===tab?'active':'',s+'特惠'+(i===tab?'，已選取':''))).join('');
    dialog(daily,'符文禮包',`${wallet()}<div class="rpTabs">${tabs}</div>
      <div class="rpReset">${I('clocktower')}<time>${market.resetLeft(periods[tab])}</time> 後更新</div>
      <div class="rpGrid" data-scroll>${shown.map(tile).join('')}</div>
      <div class="rpBottom">${btn('runeRuins','返回遺跡','drawDismiss')}</div>`,
      {cls:'drawPage rpShop rpPeriod'+tab,close:'runeRuins'});
    listNode().scrollTop=top;
  }
  function manifest(items){
    return '<div class="rpItems">'+items.map(([id,n])=>
      `<div>${art(id)}<span>${label(id)}</span><b>× ${fmt(n)}</b></div>`).join('')+'</div>';
  }
  function preview(){
    const options=choices[offer.choice],cost=price(offer);
    const mark=options&&isMark(options[0][0]);
    const choose=options?`<div class="rpSelector">
      <strong>${pick<0?'選擇一種史詩'+category(options[0][0])+'符文':label(options[pick][0])} × ${options[0][1]}</strong>
      <div class="rpOptions" data-scroll>${options.map(([id,n],i)=>{
        const name=fixed[id]?.[0]||RuneInventory.catalog.get(String(id-30)).name;
        return B('runePick:'+i,art(id)+'<span>'+name+'</span>'+(i===pick?I('check'):''),i===pick?'selected':'',name+' × '+n+(i===pick?'，已選取':''));
      }).join('')}</div></div>`:'';
    dialog(confirm,productName(offer)+'禮包',`${manifest(offer.rewards)}${choose}
      ${mark?'<small>銘刻尚未開放，符文將存入「禮包物品」。</small>':''}
      <small>本機模擬購買，不會實際扣款</small>
      <div class="pair">${btn('runePackBack','取消')}${btn('runeBuy:'+(++serial),cost,'green',!!options&&pick<0)}</div>`,
      {cls:'rpDialog'+(options?' rpChoose':''),close:'runePackBack'});
  }
  function settle(p,index){
    const result=rules.buy(p.id,p.key,index);
    if(!result.ok){show(tab,position);notice(result.message);return}
    offer=null;
    if(!p.price){
      show(tab,position);
      play('coin');
      notice('已領取　'+contents(result.items));
      return;
    }
    play('buy');
    show(tab,position);
    dialog(receipt,'獲得獎勵',manifest(result.items)+
      (result.items.some(([id])=>isMark(id))?'<small>銘刻符文已存入「禮包物品」。</small>':'')+
      btn('runePackBack','收下','green'),{cls:'rpDialog',close:'runePackBack',icon:'check'});
  }
  const commands={
    runePacks(){if(pageId()==='rune-ruins'&&runeReady())show(0)},
    runePeriod(i){if(pageId()===daily&&periods[i])show(i)},
    runeOffer(id){
      if(pageId()!==daily)return;
      const p=shown.find(v=>v.id===id);
      if(!p||p.blocked)return;
      position=listNode().scrollTop;
      if(!p.price)return settle(p,-1);
      offer=p;pick=-1;preview();
    },
    runePick(i){
      if(pageId()!==confirm||!choices[offer?.choice]?.[i])return;
      const y=document.querySelector('#overlay .rpOptions').scrollTop;
      pick=i;preview();document.querySelector('#overlay .rpOptions').scrollTop=y;
    },
    runeBuy(id){
      if(pageId()!==confirm||id!==serial||!offer||offer.choice&&pick<0)return;
      settle(offer,pick);
    },
    runePackBack(){if([confirm,receipt].includes(pageId()))show(tab,position)}
  };
  function tick(){
    const page=pageId();
    if(page===daily){
      if(shownDay!==platform.clock.day())return show(tab,listNode().scrollTop);
      const time=document.querySelector('#overlay .rpReset time');
      if(time)time.textContent=market.resetLeft(periods[tab]);
    }else if(page==='rune-ruins'&&shownDay!==platform.clock.day()){
      const button=document.querySelector('#overlay .rpEntry:enabled');
      if(button)button.outerHTML=entry();
    }
  }
  return {entry,commands,tick};
};
