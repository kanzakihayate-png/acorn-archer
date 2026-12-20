'use strict';
window.createMarket=function({data,I,B,btn,dialog,notice,play,fmt,compactNumber=fmt,runeReady,ruinsPending=()=>false,today,towerTickets,clock,isShop,pageId,syncShop,energyCap=()=>ACORN_OPERATIONS.energy.cap,taskEvent},platform){
  const {energy}=ACORN_OPERATIONS;
  const stock={
    scrolls:['scroll','強化卷軸','冒險掉落，也可在裝備頁自行拆解重複裝備。','equip','強化裝備'],
    keys:['chest','寶箱鑰匙','通關取得鑰匙，每把能開一個裝備箱。','crate','查看裝備箱'],
    potions:['potion','復活藥水','主線戰鬥倒下時可使用，每局限一次。','store','森林商店'],
    gold:['coin','金幣','用於強化裝備、抽取天賦與購買補給。','tasks','任務獎勵'],
    gems:['gem','寶石','可從任務和首勝取得，用於開箱與補足祈願石。','events','首勝好禮'],
    energy:['bolt','冒險體力',`每 ${energy.stepMinutes} 分鐘回復 1 點，出發消耗 ${energy.entry} 點。`,'energy','體力說明'],
    wishStones:['star','祈願石','在聖物頁祈願，每抽消耗一顆。可用寶石補足。','taskBook','前往祈願'],
    dewKeys:['dewKey','晨露鑰匙','第 1 章禮包可取得。先用免費次數，再用一把晨露鑰匙。','sideShop','前往裝備池'],
    duskKeys:['duskKey','暮星鑰匙','章節禮包和每日特惠可取得。先用免費次數，再用一把暮星鑰匙。','sideShop','前往裝備池']
  };
  const items=Object.keys(stock);
  const itemId=key=>Number(key.slice(4));
  const resource=id=>OfferLedger.wallet[id]||'item'+id;
  const name=key=>stock[key]?.[1]||shop.itemNames[itemId(key)];
  const goodsIcons={125:'shovel',147:'promiseShovel',154:'gem',182:'scroll',185:'star',220:'gem',245:'gem',
    150110:'acorn',150210:'acorn',3501:'chest',3502:'chest',3503:'chest',5105:'cards',5106:'cards'};
  function icon(key){
    if(stock[key])return I(stock[key][0]);
    const id=itemId(key),hero=ACORN_TABLES.offers.targets.indexOf(id);
    return I(goodsIcons[id]||['acorn','fire','leaf','skylark','ember','luna','moonBow'][hero]||
      (id>=600&&id<700?'star':id>=500&&id<600?'cards':'bag'));
  }
  const count=key=>key==='energy'?platform.clock.regen(data.energy,data.regen,energyCap(),60000*energy.stepMinutes).value:data[key];

  // 商品與報價只引用企劃表。收據末尾帶成交日，週、月與永久商品也可查回撥。
  const {shop}=ACORN_OPERATIONS,{equipment,seals}=ACORN_TABLES;
  const periods=['day','week','month'],labels=['每日','每週','每月'];
  const groups=['每日','裝備','祈願','特惠','儲值'];
  let chapterIndex=0,root,scroll,active=0,order=null,shownDay='',serial=0;
  const recharge=['gems','gold','aurora'],labelsByKey={gems:'鑽石',gold:'金幣',aurora:'極光晶'};
  const walletIcon=k=>I(k==='aurora'?'aurora':stock[k][0]);
  const nt=n=>'NT$ '+n;
  const periodKey=(o,day)=>({day,week:platform.clock.week(),month:day.slice(0,7),once:'ever'})[o.period];
  const receipt=(o,day)=>'shop:'+o.id+':'+periodKey(o,day)+':';
  const stockLeft=(o,day)=>o.limit-data.platformClaims.filter(k=>k.startsWith(receipt(o,day))).length;
  // 舊版兌換收據繼續參與時鐘回撥檢查。
  const future=day=>data.huntDay>day||data.platformClaims.some(k=>
    k.startsWith('shop:')||/^topup:[^:]+:\d+:/.test(k)?k.slice(-10)>day:k.startsWith('exchange:')&&k.slice(9,19)>day);
  const gifts=o=>Object.entries(o.rewards).map(([k,v])=>[k,v==='fill'?Math.max(0,energyCap()-count(k)):v]);
  function reason(o,day){
    if(stockLeft(o,day)<=0)return o.cost==='free'?'已領取':o.period==='once'?'已購買':'售罄';
    if(o.requires&&!data.clears.includes(o.requires))return '通過第 '+o.stage+' 章解鎖';
    if(o.rewards.energy&&count('energy')>=energyCap())return '體力已滿';
    if(future(day))return '請確認日期';
    return '';
  }
  const cost=o=>o.cost==='free'?'免費領取':o.cost==='twd'?nt(o.price):icon(o.cost)+fmt(o.price);
  const loot=o=>`<span class="shopLoot">${gifts(o).map(([k,v])=>`<span title="${name(k)}" aria-label="${name(k)} × ${fmt(v)}">${icon(k)}<b>${fmt(v)}</b></span>`).join('')}${
    (o.choiceIds||[]).map(()=>'<span class="chooseLoot" aria-label="自選一項">＋</span>').join('')}</span>`;
  const manifest=entries=>`<div class="shopManifest">${entries.map(([k,n])=>`<span>${icon(k)}${name(k)}<b>× ${fmt(n)}</b></span>`).join('')}</div>`;
  const artwork=()=>`<span class="shopArt" aria-hidden="true">${I('wing')}${I('wing')}${I('chest')}${I('gem')}${I('coin')}${I('coin')}${I('star')}</span>`;
  const chapterName=o=>ACORN_TABLES.campaign.stages[o.stage-1].name;
  function packCard(o,side=0){
    const state=reason(o,shownDay),label=state||cost(o)+'　限購一次';
    const cls='shopPrice'+(state?' unavailable':'');
    const text=(state.endsWith('解鎖')?I('lock'):'')+label;
    return `<div class="shopFeature shopStage${o.stage}"${side?' inert aria-hidden="true" style="left:'+side*100+'%"':''}>
      <span class="shopRibbon">章節禮包</span>${artwork()}
      <span class="shopFeatureText"><span class="shopChapter">第 ${o.stage} 章　${chapterName(o)}</span>
        <strong>${o.name}</strong>${loot(o)}
        ${side?'<span class="'+cls+'">'+text+'</span>':B('offerPreview',text,cls,'查看第 '+o.stage+' 章'+o.name+'，'+label)}
      </span></div>`;
  }
  function pack(){
    return `<div class="shopRail">${packCard(shop.chapters[chapterIndex])}</div>
      <div class="shopDots" aria-hidden="true">${shop.chapters.map((_,i)=>'<i class="'+(i===chapterIndex?'on':'')+'"></i>').join('')}</div>`;
  }
  // 右滑時下一章從左邊進場。滑動中的相鄰卡片只供顯示，沒有交易入口。
  function neighbor(rail,step){
    const next=shop.chapters[chapterIndex+step];
    if(rail.dataset.step===String(step))return;
    rail.dataset.step=step;
    rail.querySelector('[inert]')?.remove();
    if(next&&step)rail.insertAdjacentHTML('beforeend',packCard(next,-step));
  }
  function settlePack(carousel,step,offset){
    if(step&&shop.chapters[chapterIndex+step]){
      chapterIndex+=step;
      carousel.innerHTML=pack();
      offset-=step;
    }
    const rail=carousel.querySelector('.shopRail');
    rail.style.transform='';
    if(!offset||matchMedia('(prefers-reduced-motion: reduce)').matches)return neighbor(rail,0);
    neighbor(rail,Math.sign(offset));
    const slide=rail.animate([{transform:'translateX('+offset*100+'%)'},{transform:'translateX(0)'}],
      {duration:180,easing:'ease-out'});
    slide.onfinish=()=>neighbor(rail,0);
  }
  const countdown=(p,free=false)=>`<time data-reset="${p}"${free?' data-free="1"':''}></time>`;
  // 距離下次每日、每週一或每月一日午夜重置的時間。任務頁共用。
  function resetLeft(p){
    const now=platform.clock.now(),d=new Date(now);
    d.setHours(0,0,0,0);
    if(p==='month')d.setMonth(d.getMonth()+1,1);
    else d.setDate(d.getDate()+(p==='week'?7-(d.getDay()+6)%7:1));
    const s=Math.ceil((d.getTime()-now)/1000),days=Math.floor(s/86400);
    return (days?days+'天 ':'')+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  function tick(){
    for(const el of root.querySelectorAll('[data-reset]')){
      const text=resetLeft(el.dataset.reset)+(el.dataset.free?' 後免費':' 更新');
      if(el.textContent!==text)el.textContent=text;
    }
  }
  function everyday(){
    const rows=shop.daily.map((o,i)=>{
      const [[k,v]]=gifts(o),state=reason(o,shownDay),left=stockLeft(o,shownDay);
      const discount=o.discount?o.discount/10+' 折':'';
      const quota=left?'還可購買 '+left+' 次':'今日已售罄';
      const quantity=v>1?'<span class="goodsQty">'+fmt(v)+'</span>':'';
      return B('buy:'+i,`<b>${o.name}</b><span class="goodsArt">${icon(k)}${quantity}</span>
        ${discount?'<em>'+discount+'</em>':''}<small>${quota}</small>
        <span class="shopBuy">${left&&state?state:cost(o)}</span>`,'shopProduct',
        [o.name+' × '+fmt(v),discount,quota,labelsByKey[o.cost]+' '+fmt(o.price),left&&state].filter(Boolean).join('，'),!!state);
    }).join('');
    const supplies=shop.supplies.map((o,i)=>{
      if(o.id===shop.freeKeyId)return '';
      const [[k]]=gifts(o),state=reason(o,shownDay);
      return B('supplyBuy:'+i,icon(k)+'<b>'+o.name+'</b><span>'+(state||cost(o))+'</span>','supplyTile','',!!state);
    }).join('');
    return `<div class="shopCarousel" role="group" aria-label="章節禮包" aria-live="polite">${pack()}</div><div class="shopHeading dailyAnchor">
      <b>每日商店</b>${countdown('day')}</div>
      <div class="shopShelf">${rows}</div><div class="shopSupplies">${supplies}</div>`;
  }
  // 按鈕下排顯示實際報價。補買只報差額，仍由既有交易頁確認。
  function drawButton(action,label,price,description,disabled=false){
    return B(action,`<b>${label}</b><span class="drawCost">${price}</span>`,
      'btn green shopDraw',label+'，'+description,disabled);
  }
  function batchButton(gear,n){
    const have=gear?data.keys:data.wishStones;
    const price=Math.max(0,n-have)*(gear?equipment.crate.keyPrice:seals.gemPrice);
    const stock=have?I(gear?'crateKey':'star')+compactNumber(have)+'/'+n:'';
    const extra=price?I('gem')+'×'+fmt(price):'';
    const desc=(gear?'寶箱鑰匙':'祈願石')+'持有 '+fmt(have)+'，需要 '+n+
      (price?'，需確認補購 '+fmt(price)+' 鑽石':'');
    return drawButton((gear?'openCrate:':'sealDraw:')+n,(gear?'抽 ':'祈願 ')+n+' 次',
      [stock,extra].filter(Boolean).join(' + '),desc);
  }
  function sideBoxes(){
    return '<div class="sideCrates">'+equipment.sideCrates.map((o,i)=>{
      const {free,streak,blocked}=GrowthMath.sideState(data,i,shownDay,platform.clock.week());
      const qty=data[o.item],method=blocked?'blocked':free?'free':qty?'item':'gems';
      const price=blocked?'請確認日期':free?'免費':qty?icon(o.item)+compactNumber(qty)+'/1':icon(o.cost)+'×'+fmt(o.price);
      const desc=blocked||free?price:qty?name(o.item)+'持有 '+fmt(qty)+'，需要 1':'需確認花費 '+fmt(o.price)+' 鑽石';
      const [low,high]=o.grades.map(j=>equipment.grades[j]);
      const note=o.pity?`<small class="poolPity"><em>${o.pity+1-streak}</em> 次內必得<span class="grade${o.grades[1]}">${high}</span>裝備</small>`:'';
      const timer=blocked?'日期異常':free?(o.freePeriod==='day'?'每日':'每週')+'免費 1 次':countdown(o.freePeriod,true);
      return `<div class="sideBox ${o.id}" data-method="${method}">
        <b>${o.name}</b>${B('sideRates:'+i,'!','poolInfo',o.name+'機率')}
        <small class="poolContents">含 1 件<span class="grade${o.grades[0]}">${low}</span>或<span class="grade${o.grades[1]}">${high}</span>裝備</small>
        <span class="poolArt" aria-hidden="true">${I('chest')}</span>${note}
        <span class="poolFree">${timer}</span>
        ${drawButton('sideDraw:'+i,'抽 1 次',price,o.name+'，'+desc,blocked)}</div>`;
    }).join('')+'</div>';
  }
  function drawSection(gear){
    const pool=gear?equipment.crate:seals;
    const free=shop.supplies.findIndex(o=>o.id===shop.freeKeyId);
    const left=stockLeft(shop.supplies[free],shownDay),blocked=reason(shop.supplies[free],shownDay);
    const pity=gear?null:RelicWish.remaining(data);
    const top=gear?'裝備寶箱':'聖物祈願';
    const info=gear?`<strong>橡果工坊</strong><b><em>${pool.pity+1-data.crateStreak}</em> 次內必得<span class="grade2">${equipment.grades[2]}</span>裝備</b>`:
      `<b class="wishPity"><em>${pity.epic}</em> 次內必得<span class="epic">史詩</span>聖物</b>
       <b class="wishPity"><em>${pity.legend}</em> 次內必得<span class="legend">傳說</span>或<span class="myth">神話</span>聖物</b>`;
    const draws=pool.drawCounts.map(n=>batchButton(gear,n)).join('');
    const extra=gear?B('supplyBuy:'+free,left?blocked||'每日免費鑰匙':'今日已領取','shopLink','',!!blocked):
      B('shopBook','查看聖物 '+I('arrow'),'shopLink');
    return `<div class="shopHeading"><b>${top}</b>${extra}</div>
      <div class="drawStand ${gear?'gearStand':'wishStand'}">${gear?artwork():''}
        ${B(gear?'crateRates':'sealRates','!','poolInfo',top+'機率')}
        <div class="drawNote">${info}</div>
        <div class="pair">${draws}</div></div>${gear?sideBoxes():''}`;
  }
  function limited(){
    return periods.map((p,i)=>`<div data-period="${i}"><div class="shopHeading"><b>${labels[i]}特惠</b>${countdown(p)}</div>
      ${shop.limited.map((o,j)=>{
        if(o.period!==p)return '';
        const state=reason(o,shownDay);
        return B('specialOffer:'+j,`<span><b>${o.name}</b><small>${labels[i]}剩 ${stockLeft(o,shownDay)} / ${o.limit}</small></span>
          ${loot(o)}<span class="shopBuy">${state||cost(o)}</span>`,'kitRow'+(o.cost==='free'?' freeKit':''),'',!!state);
      }).join('')}</div>`).join('');
  }
  function wallet(){
    return recharge.map((k,i)=>{
      const label=labelsByKey[k],symbol=walletIcon(k);
      let tier=0;
      const cards=shop.topups.map((o,j)=>{
        if(o.currency!==k)return '';
        tier++;
        const bundle=tier>3?I(tier===4?'bag':'chest')+symbol.repeat(tier-3):symbol.repeat(tier);
        const {state,left}=topupStatus(o,shownDay),exchange=k==='gold';
        const quota=o.limit?(o.period==='day'?'今日':'本月')+'剩 '+left+' 次':'';
        return B('topup:'+j,`<span class="topupArt${tier>3?' bundled':''}">${bundle}</span>
          <strong>${fmt(o.amount)}</strong>${quota?'<span class="topupQuota">'+quota+'</span>':''}
          <span class="shopBuy">${state||(exchange?I('gem')+fmt(o.price):nt(o.twd))}</span>`,
          'topupCard',label+' '+fmt(o.amount)+'，'+(state||(exchange?fmt(o.price)+' 鑽石兌換':'模擬購買 '+nt(o.twd)))+' '+quota,!!state);
      }).join('');
      return `<div data-wallet="${i}" class="topupGroup ${k}"><div class="shopHeading">
        <b>${label}${k==='gold'?'兌換':'商店'}</b>${k==='aurora'?'付費鑽石':''}<span>${symbol}${fmt(data[k])}</span></div>
        <div class="topupShelf">${cards}</div><small>${k==='gold'?'使用鑽石兌換 · 每日更新額度':'模擬儲值 · 僅存入本機，不會扣款'}</small></div>`;
    }).join('');
  }
  // 垂直清單保留瀏覽器原生觸控慣性。只有章節卡接管水平手勢，滑鼠補做縱向拖曳。
  function gestures(){
    let drag=null,block=false;
    const carousel=scroll.querySelector('.shopCarousel');
    carousel.addEventListener('keydown',e=>{
      if(drag||!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      const step=e.key==='ArrowRight'?1:-1;
      if(!shop.chapters[chapterIndex+step])return;
      settlePack(carousel,step,0);
      carousel.querySelector('button').focus({preventScroll:true});
    });
    scroll.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      block=false;
      const rail=carousel.contains(e.target)?carousel.querySelector('.shopRail'):null;
      if(rail){
        for(const a of rail.getAnimations())a.cancel();
        neighbor(rail,0);
      }
      drag={x:e.clientX,y:e.clientY,id:e.pointerId,top:scroll.scrollTop,rail,offset:0};
    });
    scroll.addEventListener('pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.axis){
        if(Math.hypot(dx,dy)<7)return;
        block=true;
        drag.axis=drag.rail&&Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';
        // 觸控已由起點隱式捕捉，轉交給清單會先觸發子元素 lostpointercapture。
        if(e.pointerType!=='touch')scroll.setPointerCapture(e.pointerId);
      }
      if(drag.axis==='x'){
        const step=Math.sign(dx),fraction=dx/drag.rail.getBoundingClientRect().width;
        neighbor(drag.rail,step);
        const limit=shop.chapters[chapterIndex+step]?1:.075;
        drag.offset=Math.max(-limit,Math.min(limit,fraction));
        drag.rail.style.transform='translateX('+drag.offset*100+'%)';
      }
      else if(e.pointerType!=='touch')scroll.scrollTop=drag.top-dy;
    });
    function end(e){
      if(drag?.id!==e.pointerId||(e.type==='lostpointercapture'&&e.target!==scroll))return;
      const dx=e.clientX-drag.x;
      if(drag.axis==='x')settlePack(carousel,e.type==='pointerup'&&Math.abs(dx)>30?Math.sign(dx):0,drag.offset);
      drag=null;
    }
    for(const type of ['pointercancel','pointerup','lostpointercapture'])scroll.addEventListener(type,end);
    scroll.addEventListener('click',e=>{
      if(block&&e.detail!==0){e.preventDefault();e.stopPropagation();block=false}
    },true);
  }
  function mark(selector,index){
    root.querySelectorAll(selector+' button').forEach((b,i)=>{
      b.classList.toggle('active',i===index);
      b.setAttribute('aria-pressed',String(i===index));
    });
  }
  let lastTop=0;
  function track(){
    lastTop=scroll.scrollTop;
    const line=scroll.scrollTop+Math.min(115,scroll.clientHeight*.30);
    function current(sel){
      let n=0;
      root.querySelectorAll(sel).forEach((el,i)=>{if(el.offsetTop<=line)n=i});
      return n;
    }
    active=current('[data-section]');
    root.dataset.shop=active;
    mark('.shopTabs',active);
    if(active===3)mark('.periodTabs',current('[data-period]'));
    if(active===4){
      const currentWallet=current('[data-wallet]');
      mark('.walletTabs',currentWallet);
      root.dataset.walletIndex=currentWallet;
    }
  }
  function locate(sel){
    const el=root.querySelector(sel);
    if(!el)return;
    scroll.scrollTop=Math.max(0,el.offsetTop-20);
    track();
  }
  function periodTab(i){if(isShop())locate('[data-period="'+i+'"]')}
  function walletTab(i){
    if(!isShop()||!Number.isInteger(i)||i<0||i>2)return;
    root.dataset.shop=4;
    locate('[data-wallet="'+i+'"]');
  }
  function shopTab(i){
    if(!groups[i])return;
    const old=active,prev=lastTop,returning=!isShop();
    if(returning)renderStore();
    root.dataset.shop=i;
    if(returning&&i===old&&prev!=null){
      scroll.scrollTop=prev;
      track();
      if(active===i)return;
    }
    locate(i===0?'.dailyAnchor':'[data-section="'+i+'"]');
  }
  function store(stage){
    chapterIndex=Math.max(0,shop.chapters.findIndex(o=>o.stage===stage));
    renderStore();
  }
  function renderStore(){
    order=null;
    syncShop();
    shownDay=platform.clock.day();
    const panes=[everyday(),drawSection(true),drawSection(false),limited(),wallet()];
    const bar=(cls,id,names)=>`<div class="${cls}">${names.map((label,i)=>B(id+':'+i,label)).join('')}</div>`;
    dialog('store','森林商店',`<div class="shopDisplay" data-shop="0">
      <div class="shopScroll" data-scroll>${panes.map((html,i)=>`<section data-section="${i}">${html}</section>`).join('')}</div>
      ${bar('periodTabs','periodTab',labels.map(t=>t+'特惠'))}
      ${bar('walletTabs','walletTab',recharge.map(k=>labelsByKey[k]))}
      ${bar('shopTabs','shopTab',groups)}</div>`,{cls:'hubPage shopHub',icon:'store',close:'home'});
    root=document.querySelector('#overlay .shopDisplay');
    scroll=root.querySelector('.shopScroll');
    const host=scroll;
    scroll.addEventListener('scroll',()=>{if(host===scroll&&root.isConnected&&isShop())track()},{passive:true});
    gestures();tick();track();
  }
  function redrawStore(){
    const y=scroll.scrollTop;
    renderStore();scroll.scrollTop=y;track();
  }
  function openOrder(o,index){
    if(!isShop()||!o)return;
    const day=platform.clock.day();
    if(shownDay!==day){refresh('store');return}
    const left=stockLeft(o,day);
    if(o.cost==='free')return settleOrder({o,day,left,index});
    order={o,day,left,index,token:++serial,picks:(o.choiceIds||[]).map(()=>-1)};
    showOrder();
  }
  function shopPick(code){
    if(pageId()!=='shop-confirm'||!order?.o?.choiceIds||!Number.isInteger(code)||code<0)return;
    const group=Math.floor(code/100),option=code%100;
    if(!shop.choices[order.o.choiceIds[group]]?.[option])return;
    const y=document.querySelector('.choiceList')?.scrollTop||0;
    order.picks[group]=option;
    order.token=++serial;
    showOrder();
    const list=document.querySelector('.choiceList');
    if(list)list.scrollTop=y;
  }
  function showOrder(){
    const {o,index,day,left,picks}=order;
    const state=reason(o,day),cash=o.cost==='twd',missing=cash?0:o.price-data[o.cost],back='shopTab:'+index;
    const message=state||(cash?nt(o.price)+' · 本機模擬，不會扣款':missing>0?'還差 '+fmt(missing)+' '+name(o.cost):'花費 '+fmt(o.price)+' '+name(o.cost)+'　剩餘 '+fmt(data[o.cost]-o.price));
    const choices=picks.length?'<div class="choiceList" data-scroll>'+o.choiceIds.map((group,g)=>{
      const options=shop.choices[group];
      const buttons=options.map(([id,n],i)=>{
        const label=shop.itemNames[id]+' × '+fmt(n),on=picks[g]===i;
        return B('shopPick:'+(100*g+i),icon(resource(id))+'<span>'+label+'</span>'+(on?I('check'):''),
          'pickTile'+(on?' selected':''),label+(on?'，已選取':''));
      }).join('');
      return '<section class="shopChoice"><b>自選 '+(g+1)+'　'+(picks[g]<0?'請選一項':shop.itemNames[options[picks[g]][0]])+'</b>'+buttons+'</section>';
    }).join('')+'</div>':'';
    dialog(o.stage?'offer-preview':'shop-confirm',o.name,`
      ${o.stage?`<div class="shopFeature shopStage${o.stage}">${artwork()}</div><b>第 ${o.stage} 章　${chapterName(o)}</b>`:''}
      ${manifest(gifts(o))}${choices}<div class="shopExample">${message}</div>
      <small>${o.stage?'每章限購一次':labels[periods.indexOf(o.period)]+'剩 '+left+' / '+o.limit+' 次'}</small>
      <div class="pair">${btn(back,'取消')}${btn('confirmShop:'+order.token,cash?'模擬購買':'確認購買','green',!!state||missing>0||picks.includes(-1))}</div>`,
      {icon:o.stage?'chest':'store',cls:'shopPreview'+(choices?' choosePack':''),close:back});
  }
  function confirmShop(token){
    if(token!==order?.token||!['shop-confirm','offer-preview','gem-preview'].includes(pageId()))return;
    if(order.topup)return confirmTopup();
    if(order.picks.includes(-1))return;
    const quote=order;
    order=null;
    settleOrder(quote);
  }
  function settleOrder({o,day,left,index,picks=[]}){
    const free=o.cost==='free';
    syncShop(!free);
    const reject=msg=>{if(free)redrawStore();else shopTab(index);notice(msg)};
    if(day!==platform.clock.day()||left!==stockLeft(o,day))return reject('商品已更新，請重新選擇。');
    const state=reason(o,day),spend=!free&&o.cost!=='twd';
    if(state||spend&&data[o.cost]<o.price)return reject(free?state:(state||'餘額不足')+'，沒有扣款。');
    const entries=gifts(o),delta={},goods=[];
    for(const [i,group] of (o.choiceIds||[]).entries()){
      const picked=shop.choices[group]?.[picks[i]];
      if(!picked)return reject('請完成每一組自選。');
      entries.push([resource(picked[0]),picked[1]]);
    }
    for(const [key,n] of entries){
      if(key.startsWith('item'))goods.push([itemId(key),n]);
      else delta[key]=(delta[key]||0)+n;
    }
    if(spend)delta[o.cost]=(delta[o.cost]||0)-o.price;
    const claimId=receipt(o,day)+(o.limit-left+1)+':'+day;
    const mutate=d=>{
      if(goods.length&&!OfferLedger.deposit(d,OfferLedger.stamp(d,OfferLedger.today(platform)),goods,taskEvent))return false;
      if(o.cost==='gems'&&delta.energy>0)taskEvent?.(d,'energy');
      if(o.cost==='twd')taskEvent?.(d,'topup');
    };
    if(!platform.transact(delta,{claimId,mutate}))return reject(free?'無法儲存，領取未完成。':'無法儲存交易，沒有扣款。');
    if(free){
      redrawStore();
      play('coin');
      notice('已領取　'+entries.map(([k,n])=>name(k)+' +'+fmt(n)).join('、'));
      return;
    }
    play('buy');
    const back='shopTab:'+index;
    dialog('shop-receipt','已放入背包',`<b>${o.name}</b>${manifest(entries)}
      <p>${o.cost==='twd'?'模擬購買 '+nt(o.price)+' · 不會扣款':name(o.cost)+'餘額　'+fmt(data[o.cost])}</p>${btn(back,'收下','green')}`,
      {icon:'check',cls:'shopPreview',close:back});
  }
  // 舊版沒有成交日。保留其流水號，日、月額度只計有日期的收據。
  function topupStatus(o,day){
    const prefix='topup:'+o.id+':',period=periodKey(o,day);
    const rows=data.platformClaims.filter(id=>id.startsWith(prefix));
    const used=o.limit?rows.filter(id=>id.slice(prefix.length).split(':')[1]?.startsWith(period)).length:0;
    const left=Math.max(0,o.limit-used);
    return {left,claimId:prefix+(rows.length+1)+':'+day,
      state:future(day)?'請確認日期':o.limit&&!left?'售罄':''};
  }
  function topup(i){
    const o=shop.topups[i];
    if(!o||!isShop())return;
    const day=platform.clock.day();
    if(day!==shownDay)return refresh('store');
    const {claimId,state}=topupStatus(o,day);
    if(state)return notice(state);
    const k=o.currency,symbol=walletIcon(k),label=labelsByKey[k];
    const exchange=k==='gold',short=exchange&&data.gems<o.price;
    const fee=exchange?fmt(o.price)+' 鑽石':nt(o.twd);
    const detail=exchange?(short?'還差 '+fmt(o.price-data.gems)+' 鑽石':'鑽石餘額　'+fmt(data.gems)+' → '+fmt(data.gems-o.price)):
      '模擬購買，僅存入本機，不會扣款。';
    order={topup:o,day,claimId,token:++serial};
    dialog('gem-preview',label+(exchange?'兌換':'儲值'),`<div class="shopGemArt ${k}">${symbol.repeat(3)}</div>
      <div class="shopManifest"><span>${symbol}${label} × ${fmt(o.amount)}<b>${fee}</b></span></div>
      <div class="shopExample">${label}餘額　${fmt(data[k])} → ${fmt(data[k]+o.amount)}</div>
      <small class="shopPreviewNote">${detail}</small>
      <div class="pair">${btn('shopTab:4','取消')}${btn('confirmShop:'+order.token,exchange?'確認兌換':'模擬購買','green',short)}</div>`,
      {cls:'shopPreview',close:'shopTab:4'});
  }
  function confirmTopup(){
    const {topup:o,claimId,day}=order;
    order=null;
    const k=o.currency,label=labelsByKey[k],exchange=k==='gold';
    const status=topupStatus(o,day);
    if(day!==platform.clock.day()||status.state||claimId!==status.claimId){
      shopTab(4);notice(status.state||'商品已更新，請重新選擇。');return;
    }
    const delta=exchange?{gold:o.amount,gems:-o.price}:{[k]:o.amount};
    if(!platform.transact(delta,{claimId,mutate:d=>{if(!exchange)taskEvent?.(d,'topup')}})){
      shopTab(4);notice(exchange?'兌換未完成，請確認鑽石餘額。':'未能儲存這筆模擬購買，請確認餘額。');return;
    }
    play('buy');
    const note=exchange?'花費 '+fmt(o.price)+' 鑽石　剩餘 '+fmt(data.gems):'模擬購買 '+nt(o.twd)+' · 不會扣款';
    dialog('shop-receipt',exchange?'兌換完成':'儲值完成',`<div class="shopManifest"><span>${walletIcon(k)}${label}<b>+ ${fmt(o.amount)}</b></span></div>
      <p>${label}餘額　${fmt(data[k])}</p>
      <small class="shopPreviewNote">${note}</small>${btn('shopTab:4','收下','green')}`,
      {icon:'check',cls:'shopPreview',close:'shopTab:4'});
  }
  let selected=0;
  const inventoryBack=()=>'inventory:'+selected;
  function inventory(index){
    selected=items[index]?index:0;
    const key=items[selected];
    const [,title,description,action,label]=stock[key];
    const tiles=items.map((item,i)=>{
      const n=count(item);
      return B('inventory:'+i,`${icon(item)}<b>${name(item)}</b><span>${fmt(n)}</span>`,
        'market-slot'+(selected===i?' active':'')+(n?'':' empty'),name(item)+'，持有 '+fmt(n)+(selected===i?'，已選取':''));
    }).join('');
    dialog('inventory','冒險背包',`
      <div class="tabs">${B('inventory:'+selected,'物資','active')}${B('gearStock','替換裝備')}</div>
      <div class="market-grid">${tiles}</div>
      <div class="market-detail"><b>${title}　× ${fmt(count(key))}${key==='energy'?' / '+energyCap():''}</b>
        <small>${description}</small></div>
      ${btn(action,label,'green')}`,
      {cls:'market',icon:'bag'});
  }

  const activityGroups=[['競技','trophy'],['挑戰','skyTower'],['副本','map']];
  let selectedActivity=2;
  const visit=(label,key='')=>`<span class="festVisit">${key?I(key):''}${label}${I('arrow')}</span>`;
  const ticketBadge=(key,label,n)=>`<span class="entryTicket" data-ticket="${key}" title="${label}" aria-label="${label} ${fmt(n)} 張">${I(key)}${fmt(n)}</span>`;
  function dungeons(route){
    const claimed=platform.claimed(route.claim),best=data.trail?.find(t=>t.day===route.day&&(t.level??1)===(route.level??1));
    const cave=B('daily',`<span class="festTreasure" aria-hidden="true">${I('coin')}${I('coin')}${I('goldCart')}</span>
      <strong>金幣洞窟</strong>
      <span class="festRoute">難度 ${route.level}${route.suggestPower?`<span>建議戰力 ${fmt(route.suggestPower)}</span>`:''}</span>
      <span class="festPrize">${claimed?I('check')+'首勝已領'+(best?'　最佳 '+clock(best.seconds):''):
        !route.remaining?'今日入場券已用完':'今日首勝 '+I('coin')+route.gold+' '+I('gem')+route.gems}</span>
      ${ticketBadge('caveTicket','金幣洞窟入場券',route.remaining)}`,'festBanner festDaily');
    if(!runeReady())return cave;
    const pending=ruinsPending();
    const toolBadges=[125,147].map(id=>{
      const n=data.signItems?.['signItem'+id]??0,label=id===125?'遺跡鏟':'應許遺跡鏟';
      return `<span class="entryTicket" data-tool="${id}" title="${label}" aria-label="${label} ${fmt(n)} 把，每次 1 把">${I(goodsIcons[id])}${n?fmt(n)+'/1':'0'}</span>`;
    }).join('');
    const ruins=B('runeRuins',`<span class="festTreasure" aria-hidden="true">${I('promiseShovel')}${I('shovel')}${I('chest')}</span>
      <strong>符文遺跡</strong>
      <span class="festRoute">九格尋寶</span>
      ${pending?`<span class="festPrize">已挖掘 ${data.ruins.open.length} / 9 格</span>`:''}
      ${visit(pending?'繼續挖掘':'前往挖掘')}
      <span class="festTools">${toolBadges}</span>`,'festBanner festRuins');
    return cave+ruins;
  }
  function challenge(){
    const {limit,groupSize}=ACORN_TABLES.challenges.tower;
    const cleared=Math.min(data.belfry.best.length,limit),start=Math.min(limit,cleared+1);
    const end=Math.min(limit,Math.ceil(start/groupSize)*groupSize);
    const range=start===end?'第 '+start+' 層':'第 '+start+'～'+end+' 層';
    return B('tower',`<span class="festSpire" aria-hidden="true">${I('skyTower')}</span>
      <strong>通天塔</strong>
      <span class="festRoute">${cleared===limit?'全層通關':range}</span>
      <span class="festPrize">每日 UTC 00:00 補券</span>
      ${ticketBadge('towerTicket','通天塔入場券',towerTickets().count)}`,'festBanner festTower');
  }
  function activityTab(i){
    if(!Number.isInteger(i)||!activityGroups[i])return;
    selectedActivity=i;
    const route=today();
    shownDay=i===1?towerTickets().day:route.day;
    const tabs=activityGroups.map(([label,key],index)=>B('activityTab:'+index,I(key)+label,
      index===i?'selected':'',label+(index===i?'，已選取':''))).join('');
    const cup=`<span class="festCup" aria-hidden="true">${I('wing')}${I('wing')}${I('trophy')}</span><strong>競技場</strong>`;
    let arena='';
    if(i===0){
      if(AcornArena.unlocked(data)){
        const v=AcornArena.card(data,platform.clock.now());
        arena=B('pvp',cup+'<span class="festRoute">'+v.tier+'　'+v.rank+'</span>'+
          '<span class="festPrize">'+AcornArena.ticket+fmt(v.tickets)+'　'+v.time+'</span>'+visit('進入競技場'),'festBanner festArena');
      }else arena='<div class="festBanner festArena">'+cup+'<span class="festLocked">'+I('lock')+'開放條件　抵達普通第 5 章</span></div>';
    }
    dialog('activities','森林活動',`<div class="festDisplay" data-tab="${i}">
      <div class="festBanners">${i===2?dungeons(route):i===1?challenge():arena}</div>
      <div class="festTabs" role="group" aria-label="活動分類">${tabs}</div>
    </div>`,{icon:'calendar',cls:'hubPage activitiesHub'});
  }
  function refresh(page){
    if(page==='store'){
      if(shownDay!==platform.clock.day()){
        redrawStore();
        notice('商店已更新。');
      }else{
        tick();
        if(count('energy')!==data.energy)redrawStore();
      }
      return;
    }
    if(page==='activities'&&shownDay!==(selectedActivity===1?towerTickets().day:platform.clock.day()))activityTab(selectedActivity);
  }
  return {store,shopTab,resetLeft,commands:{shopTab,periodTab,walletTab,confirmShop,
    offerPreview(){openOrder(shop.chapters[chapterIndex],0)},
    buy(i){openOrder(shop.daily[i],0)},
    supplyBuy(i){const o=shop.supplies[i];openOrder(o,o?.id===shop.freeKeyId?1:0)},
    specialOffer(i){openOrder(shop.limited[i],3)},shopPick,
    topup,inventory,activities:()=>activityTab(2),activityTab
  },refresh,inventoryBack};
};
