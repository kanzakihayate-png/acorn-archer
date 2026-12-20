// 聖物圖鑑、套裝、熔爐與祈願。舊版收藏獨立保留。
(() => {
  'use strict';
  const {initialStones,drawCounts,gemPrice,starCosts,items}=window.ACORN_TABLES.seals;
  const drawLabel=n=>n===1?'單抽':n+'連抽';
  const cap=starCosts.length;
  const legacyIds=[['leaf','bow','heart','wing','acorn'],['bell','boot','shield','fire','trophy']];
  const known=new Set(items.map(item=>item.id));
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const amount=n=>Number.isSafeInteger(n)&&n>=0;
  function valid({sealBook,wishStones}){
    if(sealBook===undefined&&wishStones===undefined)return true;
    return amount(wishStones)&&record(sealBook)&&Object.entries(sealBook).every(([id,v])=>
      known.has(id)&&record(v)&&amount(v.stars)&&v.stars<=cap&&amount(v.shards));
  }
  function receive(book,id){
    if(book[id]){book[id].shards++;return false}
    book[id]={stars:0,shards:0};
    return true;
  }
  function init(data){
    // 首次隨原有存檔交易一同寫回。日後只讀印記冊，舊任務收據仍由任務系統保存。
    if(data.sealBook!==undefined||data.wishStones!==undefined)return;
    const book={};
    for(const receipt of data.platformClaims||[]){
      const m=/^task-mark:([12]):(20|40|60|80|100):\d{4}-\d\d-\d\d$/.exec(receipt);
      if(m)receive(book,legacyIds[Number(m[1])-1][Number(m[2])/20-1]);
    }
    data.sealBook=book;
    data.wishStones=initialStones;
  }
  function effect(item,stars){
    const factor=stars===undefined?0:stars+2;
    return {atk:item.atk*factor,hp:item.hp*factor};
  }
  function bonus(data){
    const sum={atk:0,hp:0};
    for(const item of items){
      const value=effect(item,data?.sealBook?.[item.id]?.stars);
      sum.atk+=value.atk;sum.hp+=value.hp;
    }
    return sum;
  }
  // 舊印記只讀取歷史加成，不用外觀近似的聖物替代，也不再抽出。
  const R=window.RelicMath,W=window.RelicWish;
  const stats={
    HurtReduceForMonster:'小怪減傷',HurtReduceForElite:'菁英減傷',HurtReduceForBoss:'Boss減傷',
    HurtReduceForFly:'飛行減傷',HurtReduceForGround:'地面減傷',GoldDungeonGold:'金幣洞窟金幣',MoveSpeed:'移動速度',
    CritValue:'暴擊傷害',HurtAddForMonster:'對小怪傷害',HurtAddForElite:'對菁英傷害',BossHurtAdd:'對Boss傷害',
    HurtAddForFly:'對飛行傷害',HurtAddForGround:'對地面傷害',Attack:'攻擊加成',HPMax:'生命加成',
    EquipmentAttribute:'裝備屬性',CritRate:'暴擊率',AttackSpeed:'攻擊速度',HurtDecrease:'傷害減免',Miss:'閃避率',
    PoisonHurtAdd:'毒傷害',CriValueReduceForPlayer:'玩家暴擊傷害減免',MainWeaponHurtDecrease:'主武器減傷',
    StarHurtDecrease:'流星減傷',SpriteHurtDecrease:'精靈減傷',SwardHurtDecrease:'飛劍減傷',ElementHurtDecrease:'元素減傷',
    RotateBallHurtDecrease:'旋轉球減傷',IceHurtAdd:'冰傷害',BuffMiss:'異常狀態閃避',HurtReduceForPlayer:'玩家減傷',
    SpriteAttack:'精靈攻擊',HurtAddForPlayer:'對玩家傷害',FireHurtAdd:'火傷害',StormHurt:'龍捲風傷害',
    RotateBallAttack:'旋轉球攻擊',CriAddForPlayer:'對玩家暴擊',CriReduceForPlayer:'玩家暴擊抵抗',
    FlySwardAttack:'飛劍攻擊',StallFallHurt:'隕石傷害',ThunderHurtAdd:'雷傷害',HitRate:'命中率',MainWeaponHurt:'主武器傷害',
    ExDragonMissRate:'巨龍閃避',ExBatterRate:'連擊率',ExGriffinDis:'獅鷲距離',PlantAttack:'植物攻擊'
  };
  const trim=n=>+n.toFixed(4);
  function specialStat(k,v){
    const key=k.replace('%',''),flat=key==='ExGriffinDis';
    return {name:stats[key]||key,value:trim(v*(k.endsWith('%')||flat?1:100)),unit:flat?'':'%'};
  }
  const specialText=(k,v)=>{
    const {name,value,unit}=specialStat(k,v);
    return name+' +'+value+unit;
  };
  window.SealMath=Object.freeze({
    valid:d=>valid(d)&&(!R||R.valid(d))&&(!W||W.valid(d)),
    init(d){init(d);R?.init(d)},bonus,effect,specialStat,specialText
  });
  const specialRows=s=>Object.entries(s).filter(([,v])=>v).map(([k,v])=>'<span>'+specialText(k,v)+'</span>').join('');
  const stars=n=>'<span class="relicStars" aria-label="'+n+' 星">'+Array.from({length:5},(_,i)=>
    '<i class="rs'+(n>i+10?3:n>i+5?2:n>i?1:0)+'">★</i>').join('')+'</span>';
  const grades={3:'稀有',4:'史詩',5:'傳說',6:'神話'};
  window.createSeals=function({data,I,B,btn,fmt,dialog,notice,play,bookTabs=()=>'',isShop=()=>false,shopTab,pageId,taskEvent,taskWish},platform){
    const {items:all,sets}=window.ACORN_TABLES.relics;
    const byId=new Map(all.map(t=>[t.id,t])),art=window.relicArt;
    const lookup=id=>byId.get(id);
    const stone=I('star');
    const showDraw=window.createDrawPage({dialog,I,btn,fmt});
    const pages=['task-book','store','relic-pray'];
    const here=()=>pageId?.();
    let view=0,filter=false,selected,scroll=0,quote,serial=0,last,origin='taskBook',confirmValue=0;
    const pop=(id,title,body,close='taskBook',cls='')=>dialog(id,title,body,{cls:'sealPopup relicPopup '+cls,close});
    const action=(cmd,label,cls='')=>B(cmd,label,'relicLink '+cls);
    const owned=id=>data.relics[id].stars>=0;
    const full=id=>data.relics[id].stars===lookup(id).levels.length-1;
    const furnace=()=>R.salvageValue(data)>0||data.relicHearts>0||all.some(t=>full(t.id));
    const panel=()=>window.document?.querySelector?.('#overlay .relicShelf');
    const remember=()=>{if(here()==='task-book')scroll=panel()?.scrollTop||0};
    const fail=()=>notice(platform.status==='conflict'?'其他分頁已更新，請重新載入。':'資料已改變或儲存失敗，未扣除資源。');
    function tile(t){
      const {id,grade,name}=t,r=data.relics[id],active=owned(id),ready=R.ready(data,id);
      const state=active?r.stars+' 星':r.shards+' / '+t.activate+' 片';
      return B('sealPick:'+id,'<span class="relicDisplay">'+art(id)+'<i class="relicCushion"></i>'+
        (active?stars(r.stars):r.shards?'<small>'+r.shards+'/'+t.activate+'</small>':'')+
        (ready?'<em>'+(active?'↑':'啟動')+'</em>':'')+'</span><b>'+name+'</b>',
        'sealTile grade'+grade+(active?' owned':'')+(ready?' ready':''),name+'，'+grades[grade]+'，'+state);
    }
    function setCard(s){
      const tier=R.setTier(data,s);
      return '<section class="relicSet"><h3>'+s.name+(tier>=0?'<small>已啟用</small>':'')+'</h3><div class="sealGrid">'+
        s.members.map(id=>tile(lookup(id))).join('')+'</div><div class="relicTiers">'+s.levels.map((v,i)=>
          '<div class="'+(tier===i?'lit':'')+'"><b>'+(i?'全體 '+i*3+' 星':'激活')+'</b><span>攻擊 +'+v.atkPct+'%</span><span>生命 +'+v.hpPct+'%</span></div>').join('')+'</div></section>';
    }
    function taskBook(){
      if(!['task-book','relic-detail','relic-levels','relic-summary','relic-furnace','relic-pray','seal-rates','seal-result','seal-buy'].includes(here())){
        view=0;scroll=0;filter=false;
      }
      quote=null;selected=null;
      const list=R.order(data).filter(t=>!filter||R.ready(data,t.id));
      const body=view?sets.map(setCard).join(''):list.length?'<div class="sealGrid">'+list.map(tile).join('')+'</div>':
        '<div class="relicEmpty">目前沒有可啟動或升星的聖物</div>';
      dialog('task-book','聖物',bookTabs('taskBook')+
        '<div class="relicCabinet">'+B('relicOverview','i','relicInfo','聖物總加成')+
        '<div class="relicShelf" data-scroll>'+body+'</div></div>'+
        '<div class="relicTabs">'+[0,1].map(i=>B('relicView:'+i,i?'套裝':'圖鑑',i===view?'chosen':'','',i===view)).join('')+'</div>'+
        '<div class="sealDraw">'+(!view?action('relicFilter',filter?'可升星 ▾':'全部 ▾'):'')+
        (furnace()?action('relicFurnace:0','熔爐'):'')+'<small>祈願石　'+fmt(data.wishStones)+'</small>'+
        btn('relicPray',stone+'祈願','mini')+'</div>',{cls:'hubPage sealHub',icon:'star'});
      const el=panel();if(el)el.scrollTop=scroll;
    }
    function relicView(n){if(n!==0&&n!==1)return;view=n;scroll=0;taskBook()}
    function relicFilter(){filter=!filter;scroll=0;taskBook()}
    function relicOverview(){
      remember();
      const b=R.bonus(data),old=bonus(data),base='<span>攻擊力 +'+fmt(b.atk)+'</span><span>最大生命值 +'+fmt(b.hp)+'</span>';
      const pct=specialRows({'Attack%':b.atkPct,'HPMax%':b.hpPct,...b.special});
      pop('relic-summary','聖物總加成','<div class="relicList" data-scroll>'+base+pct+
        (old.atk||old.hp?'<small>另保留舊收藏加成　攻擊 +'+old.atk+'　生命 +'+old.hp+'</small>':'')+'</div>');
    }
    function sealPick(id){
      const t=lookup(id);if(!t)return;
      remember();selected=id;
      const r=data.relics[id],active=owned(id),n=Math.max(0,r.stars),lv=t.levels[n],max=full(id);
      const universal=t.universal&&active?data.relicUniversal[t.grade]:0,cost=active?lv.cost:t.activate;
      const detail=specialRows(lv.special)+(lv.skillDesc?'<span>'+lv.skillDesc+'</span>':'');
      const set=sets.find(s=>s.id===t.setId);
      pop('relic-detail',t.name,'<div class="relicHero grade'+t.grade+'"><div>'+art(id)+stars(n)+'</div><section><b>'+grades[t.grade]+
        (active?' · '+r.stars+' 星':' · 未啟動')+'</b><p>'+t.desc+'</p>'+(set?'<small>'+set.name+'</small>':'')+'</section></div>'+
        '<div class="relicBlock"><b>基礎屬性'+(active?'':'（啟動後）')+'</b>'+B('relicLevels:'+id,'i','relicInfo','查看逐星屬性')+
        '<div>攻擊力 +'+lv.atk+'　 最大生命值 +'+lv.hp+'</div></div>'+
        (detail?'<div class="relicBlock"><b>特殊屬性</b><div data-scroll>'+detail+'</div></div>':'')+
        '<div class="relicCost">'+(max?'已滿星　剩餘 '+r.shards+' 片':(active?'升星':'啟動')+'碎片　'+
          (universal?'通用 '+universal+' ＋ ':'')+r.shards+' / '+cost)+'</div>'+
        btn('sealStar:'+id,max?'已滿星':active?'升星':'啟動','',!R.ready(data,id)),'taskBook','relicDetail');
    }
    function relicLevels(id){
      const t=lookup(id);if(!t)return;
      pop('relic-levels',t.name+' · 星級','<div class="relicList" data-scroll>'+t.levels.map((lv,i)=>
        '<div><b>'+i+' 星　 攻擊 +'+lv.atk+'　生命 +'+lv.hp+'</b>'+specialRows(lv.special)+
        (lv.skillDesc?'<span>'+lv.skillDesc+'</span>':'')+'<small>'+(lv.cost?'升星需要 '+lv.cost+' 片':'已達最高星級')+'</small></div>').join('')+'</div>','sealPick:'+id);
    }
    function sealStar(id){
      if(here()!=='relic-detail'||selected!==id||!R.ready(data,id))return;
      const before=data.relics[id].stars;
      if(!platform.transact({},{mutate:d=>d.relics[id].stars===before&&R.upgrade(d,id)}))return fail();
      play('buy');sealPick(id);notice(lookup(id).name+(before<0?' 已啟動':' 已升至 '+(before+1)+' 星'));
    }
    function relicFurnace(n=0){
      if(!furnace())return;
      remember();confirmValue=0;
      const trade=n===1,value=R.salvageValue(data);
      const rows=all.filter(t=>trade?t.price>0:full(t.id)&&data.relics[t.id].shards>0).map(t=>{
        const count=data.relics[t.id].shards;
        return '<div class="relicLine">'+art(t.id)+'<b>'+t.name+'<small>持有 '+count+' 片</small></b>'+
          (trade?btn('relicTrade:'+t.id,t.price+' 兌換','mini',data.relicHearts<t.price||full(t.id)):'<b>＋'+count*t.breakValue+'</b>')+'</div>';
      }).join('');
      pop('relic-furnace','聖物熔爐','<div class="relicTabs">'+B('relicFurnace:0','分解',trade?'':'chosen')+B('relicFurnace:1','兌換',trade?'chosen':'')+
        '</div><b>聖物之心　'+fmt(data.relicHearts)+'</b><div class="relicList" data-scroll>'+(rows||'暫無可分解的滿星碎片')+'</div>'+
        (trade?'<small>每次兌換 1 片指定聖物碎片</small>':btn('relicBreak','一鍵分解','',!value)));
    }
    function relicBreak(n){
      if(n!==1&&here()==='relic-furnace'){
        confirmValue=R.salvageValue(data);if(!confirmValue)return;
        return pop('relic-confirm','確認分解','<p>分解全部滿星聖物的多餘碎片，取得 '+fmt(confirmValue)+' 顆聖物之心。</p>'+
          btn('relicBreak:1','確認分解'),'relicFurnace:0');
      }
      if(here()!=='relic-confirm'||n!==1||!confirmValue)return;
      if(!platform.transact({},{mutate:d=>R.salvageValue(d)===confirmValue&&R.salvage(d)}))return fail();
      play('buy');relicFurnace(0);
    }
    function relicTrade(id){
      if(here()!=='relic-furnace'||!lookup(id)||full(id))return;
      const y=window.document?.querySelector?.('#overlay .relicList')?.scrollTop||0;
      if(!platform.transact({},{mutate:d=>R.exchange(d,id)}))return fail();
      play('buy');relicFurnace(1);
      const el=window.document?.querySelector?.('#overlay .relicList');if(el)el.scrollTop=y;
      notice(lookup(id).name+'碎片 +1');
    }
    function relicPray(){
      remember();quote=null;
      const have=data.wishStones,gem=I('gem');
      const balance=(icon,name,value)=>'<span aria-label="'+name+' '+fmt(value)+'">'+icon+fmt(value)+'</span>';
      const funds=(have?balance(stone,'祈願石',have):'')+
        (drawCounts.some(n=>n>have)?balance(gem,'寶石',data.gems):'');
      const buttons=drawCounts.map(n=>{
        const used=Math.min(n,have),missing=n-used;
        const price=[used?stone+'×'+used:'',missing?gem+'×'+fmt(missing*gemPrice):''].filter(Boolean).join(' + ');
        const label='祈願 '+n+' 次';
        return B('sealDraw:'+n,'<b>'+label+'</b><span>'+price+'</span>','btn green',
          label+(used?'，祈願石 '+used+' 顆':'')+(missing?'，需確認補購 '+fmt(missing*gemPrice)+' 寶石':''));
      }).join('');
      dialog('relic-pray','聖物祈願','<div class="wishFunds">'+funds+'</div>'+
        '<div class="drawActions">'+buttons+'</div>',{close:'taskBook',cls:'drawPage relicSpring'});
    }
    function sealRates(){
      remember();
      const back=isShop()?'shopTab:2':'taskBook',p=W.remaining(data);
      const odds=W.groups.map(g=>'<section><div class="sealRate">'+art(g.ids[0])+'<b>'+g.name+'</b><strong>'+g.rate+'%</strong></div>'+
        '<small>'+g.ids.map(id=>lookup(id).name).join('、')+'</small></section>').join('');
      pop('seal-rates','祈願機率','<div class="relicList sealOdds" data-scroll>'+
        '<div>'+p.epic+' 次內必得史詩聖物<br>'+p.legend+' 次內必得傳說或神話聖物</div>'+odds+
        '<p>每抽消耗 1 顆祈願石。整件可得 10 片對應碎片，碎片組可得 1～3 片及額外資源。各組內每件機會相同。</p>'+
        '<p>每 20 抽內必得史詩聖物，100 抽內必得傳說或神話聖物。命中對應整件後，該項保底重新計算。</p></div>'+
        btn(back,back==='taskBook'?'返回聖物':'返回祈願','green mini'),back);
    }
    function sealBuy(token){
      if(!quote||token!==quote.token||here()!=='seal-buy')return;
      const {cost,count,n,day,back}=quote;quote=null;
      if(day!==platform.clock.day()||n-data.wishStones!==count||cost>data.gems||
         !platform.transact({gems:-cost,wishStones:count})){
        if(back==='shopTab:2')shopTab(2);else if(back==='resumeSeal')resumeSeal();else relicPray();
        return fail();
      }
      play('buy');if(back==='resumeSeal')resumeSeal();else if(back==='shopTab:2')shopTab(2);else relicPray();
      notice('祈願石 +'+count+'　寶石 −'+cost);
    }
    function sealDraw(n,repeat=false){
      if(!drawCounts.includes(n))return;
      if(repeat){if(!last||here()!=='seal-result')return}
      else{
        if(!pages.includes(here()))return;
        origin=isShop()?'shopTab:2':'taskBook';
      }
      quote=null;
      if(data.wishStones<n){
        const back=repeat?'resumeSeal':origin==='taskBook'?'relicPray':origin;
        const count=n-data.wishStones,cost=count*gemPrice,short=cost-data.gems;
        quote={token:++serial,count,cost,n,back,day:platform.clock.day()};
        return pop('seal-buy','補買祈願石','<div class="sealOffer"><div>'+stone+'祈願石 × '+count+'</div>'+
          '<p>'+drawLabel(n)+'需要 '+n+' 顆，目前有 '+data.wishStones+' 顆<br>每顆 '+gemPrice+' 寶石，合計 '+cost+' 寶石</p>'+
          '<b>'+I('gem')+'持有 '+fmt(data.gems)+'　'+(short>0?'還差 '+short+' 寶石':'購買後剩 '+fmt(-short))+'</b>'+
          '<small>只補足祈願石，購買後可自行祈願。</small><div class="pair">'+btn(back,'取消')+
          btn('sealBuy:'+quote.token,'確認購買','green',short>0)+'</div></div>',back);
      }
      const results=[];
      if(!platform.transact({wishStones:-n},{mutate:d=>{
        R.init(d);
        for(let i=0;i<n;i++)results.push(W.draw(d,()=>platform.random()));
        taskEvent?.(d,'draw',n);
        taskWish?.(d,results);
      }})){
        if(here()==='store')shopTab(2);
        return fail();
      }
      last=results;
      for(const row of results)window.AcornLog?.log('loot','relic',row);
      play('buy');sealResult(true);
    }
    function resumeSeal(){if(here()==='seal-buy'&&last){quote=null;sealResult(false)}}
    function sealResult(animate){
      const extras={},extraNames={gold:'金幣',scrolls:'強化卷軸',dewKeys:'晨露鑰匙',duskKeys:'暮星鑰匙'};
      const rows=last.map(r=>{
        if(r.extra)extras[r.extra.field]=(extras[r.extra.field]||0)+r.extra.amount;
        return '<div class="sealReward grade'+r.grade+(r.whole?' whole':'')+'" data-id="'+r.id+'" data-amount="'+r.amount+'">'+
          art(r.id)+'<b>'+lookup(r.id).name+'</b><small>碎片 ×'+r.amount+'</small></div>';
      }).join('');
      const awards=Object.entries(extras).map(([k,v])=>'<span>'+extraNames[k]+' +'+fmt(v)+'</span>').join('');
      const back=origin==='taskBook'?'返回聖物':'返回祈願';
      const result='<div class="sealResults'+(last.length===1?' single':'')+'">'+rows+'</div>'+
        (awards?'<small class="relicBonus">'+awards+'</small>':'');
      const detail='<p>消耗 '+last.length+' 顆祈願石，剩餘 '+fmt(data.wishStones)+' 顆</p>';
      showDraw({id:'seal-result',kind:'seal',title:'祈願結果',source:'聖物祈願',
        rewards:result,detail,choices:drawCounts.map(n=>({action:'againSeal:'+n,n,icon:'star',have:data.wishStones})),
        close:origin,back},animate);
    }
    return {commands:{taskBook,relicOverview,relicLevels,relicFilter,relicView,relicPray,relicFurnace,relicTrade,relicBreak,
      sealPick,sealRates,sealDraw,sealBuy,sealStar,resumeSeal,againSeal:n=>sealDraw(n,true)}};
  };
})();
