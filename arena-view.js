window.createArenaView=function(ui,platform){
  'use strict';
  const {overlay,data,change,market,player,addRune,canSkip,I,B,play,notice,fmt,compactNumber:short}=ui;
  const A=AcornArena,L=AcornLeague,D=AcornDuel,rules=A.create(platform,player,addRune);
  const {ticket,token,remaining}=A;
  const button=(id,body,cls='',label='',disabled=false)=>B('ca:'+id,body,cls,label,disabled);
  const pill=(id,body,disabled=false,theme='')=>button(id,body,'caBtn '+theme,'',disabled);
  const icon=(id,key,text)=>button(id,I(key)+'<span>'+text+'</span>','caIcon',text);
  const escape=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  const portrait=(row,frame)=>'<span class="caPortrait'+(frame?' caFrame':'')+'">'+(row.self?'<i></i>':I(row.icon)||I('acorn'))+'</span>';
  const pos=n=>n?'第 '+n+' 名':'未上榜';
  const price=n=>I('gem')+fmt(n);
  const points=(n,label='')=>{
    const sign=label?(n>0?'+':n<0?'−':''):'';
    const value=sign+fmt(Math.abs(n)),tone=sign?(n>0?' win':' loss'):'';
    return '<span class="caPoints'+tone+'" role="img" aria-label="'+label+'積分 '+value+'">'+I('arenaPoint')+value+'</span>';
  };
  const prize=r=>'<div class="caLoot">'+[I('gem'),token,I('coin'),I('scroll')].map((art,i)=>
    '<span>'+art+fmt(r[['gems','tokens','gold','scrolls'][i]])+'</span>').join('')+'</div>';
  const crest=level=>'<div class="caCrest caGrade'+level+'" aria-hidden="true">'+I('wing')+I('wing')+
    '<i>'+I(level>6?'critStar':level>4?'crownBow':level===4?'star':'trophy')+'</i></div>';
  const titles={home:'競技場',challenge:'選擇對手',shop:'競技場商店',tickets:'購買門票',info:'競技規則',
    records:'對戰紀錄',rewards:'排名獎勵',exchange:'確認兌換',settlement:'競技場信件'};
  let root,panel,timer,stopDuel,match,replay,goods,tier,period,backTo,offset,quantity=1;
  function leave(){
    clearInterval(timer);stopDuel?.();stopDuel=null;root=null;match=null;
  }
  function enter(){
    const result=rules.act();
    if(!result.ok)return notice(result.message);
    leave();change('cross-arena');overlay.hidden=false;
    overlay.innerHTML='<section class="caArena" aria-label="競技場"></section>';
    root=overlay.firstElementChild;offset=0;backTo='home';
    root.addEventListener('input',e=>{
      if(panel==='tickets'&&e.target.matches('.caQty input'))setQuantity(e.target.valueAsNumber);
    });
    show(result.grants.length?'settlement':'home');
    timer=setInterval(tick,1000);
  }
  function tick(){
    if(!root||panel==='battle')return;
    const now=platform.clock.now(),end=(data.crossArena.league.day+1)*86400000;
    if(now>=end){
      // 由主程式取得跨分頁交易鎖，再同步日期。展演期間不中斷對戰。
      root.querySelector('.caSync')?.click();return;
    }
    for(const el of root.querySelectorAll('[data-until]'))el.textContent=remaining(+el.dataset.until-now);
    if(now>=end-600000&&root.dataset.open==='true'&&['home','challenge'].includes(panel))show(panel);
  }
  const countdown=(end,now)=>'<time data-until="'+end+'">'+remaining(end-now)+'</time>';
  function bar(v){
    return '<div class="caWallet">'+button('tickets',ticket+fmt(v.tickets)+I('plus'),'caTicket','門票 '+v.tickets+'，購買門票')+
      '<span>'+I('shield')+'我的戰力 '+short(v.me.power)+'</span></div>';
  }
  function head(title,v){
    if(panel==='home')return '<div class="caHead caTop"><h1>'+title+'</h1>'+
      button('tickets',ticket+short(v.tickets)+I('plus'),'caTicket','門票 '+v.tickets+'，購買門票')+
      '<span>'+I('coin')+short(data.gold)+'</span><span>'+I('gem')+short(data.gems)+'</span></div>';
    return '<div class="caHead"><i></i><h1>'+title+'</h1>'+
      button(panel==='result'?'home':'back',I('close'),'caRound caBack','返回')+'</div>';
  }
  function stand(v){
    const podium=v.ranking.slice(0,3).map(r=>
      '<div class="caWinner place'+r.rank+'"><i class="caHero'+(r.self?' caPlayer':'')+'"></i><b class="caPlace n'+r.rank+'">'+r.rank+'</b>'+
      '<strong>'+escape(r.name)+'</strong>'+points(r.score)+'</div>').join('');
    const group=v.ranking.slice(3).map(row=>{
      const mark=row.rank<=v.up?'升':row.rank>v.stay?'降':'';
      return '<div class="caLine'+(row.self?' caMine':'')+'"><b class="caPlace">'+row.rank+'</b>'+
        portrait(row,row.self&&v.frame)+'<div>'+escape(row.name)+'<small>'+I('shield')+short(row.power)+'</small></div>'+
        points(row.score)+'<span class="caTag '+(mark==='降'?'down':'')+'" aria-label="'+(mark==='降'?'降級區':mark?'晉級區':'保級區')+'">'+(mark==='降'?'▼':mark?'▲':'')+'</span></div>';
    }).join('');
    const promotion=(v.up?'前 '+v.up+' 名晉級':'前 '+v.stay+' 名保級')+(v.stay<v.size&&v.up?' · 後 '+(v.size-v.stay)+' 名降級':'');
    return '<div class="caSeason"><div class="caSide">'+button('info','!','caRound','競技規則')+icon('shop','store','商店')+'</div>'+
      '<strong>'+crest(v.level)+v.name+'場</strong><span>賽季剩餘 '+countdown(v.weekEnd,v.now)+'</span>'+
      '<div class="caSide caRight'+(v.mail.length?' caUnread':'')+'">'+icon('rewards','chest','獎勵')+icon('records','scroll','戰報')+'</div>'+
      '<div class="caPodium">'+podium+'</div></div>'+
      '<section class="caPaper caBoard"><div class="caStrip">分組排行<span>'+promotion+'</span></div>'+
      '<div class="caList" data-scroll>'+group+'</div>'+
      '<div class="caSelf">'+portrait({self:true},v.frame)+'<div>'+escape(v.me.name)+'<small>'+I('shield')+short(v.me.power)+'</small></div>'+
        '<b>'+pos(v.rank)+'</b>'+points(v.score)+'</div></section>'+
      '<div class="caDock">'+button('exit',I('arrow'),'caBack caRound','返回競技分頁')+
        pill('challenge',v.open?'挑戰<span>'+ticket+' × 1</span>':'結算中',!v.open,'caBig')+'</div>';
  }
  function challenge(v){
    const list=v.opponents.map((f,i)=>'<div class="caRival">'+portrait(f)+
      '<div>'+escape(f.name)+'<small>'+points(f.score)+'</small></div>'+
      button('fight:'+i,'<span>'+ticket+' × 1</span>挑戰','caBtn','挑戰'+f.name+'，消耗一張門票',!v.open)+
      '<div class="caOdds"><span>'+I('shield')+short(f.power)+'</span>'+points(f.win,'勝利')+points(-f.loss,'落敗')+'</div></div>').join('');
    return bar(v)+'<section class="caPaper caBoard">'+
      '<div class="caList caOpponents" data-scroll>'+(list||'<p>暫無可配對的對手</p>')+'</div></section>'+
      '<div class="caFoot">'+pill('refresh','刷新　'+(v.cost?price(v.cost):'免費 '+(2-v.s.refreshes)+'/2'),!v.open,'caGreen')+
      '<small>'+(v.open?'完成一場挑戰後，恢復免費刷新次數。':'結算中，'+countdown(v.dayEnd,v.now)+' 後開放')+'</small></div>';
  }
  function tickets(v){
    return '<section class="caPaper caCenter">'+ticket+'<h2>競技場門票'+(v.left?' × <output>1</output>':'')+'</h2>'+
      (v.left?'<div class="caQty">'+button('less','−','caRound','減少一張',true)+
       '<input type="range" aria-label="門票張數" min="1" max="'+v.left+'" value="1" step="1"'+(v.left===1?' disabled':'')+'>'+
       button('more','＋','caRound','增加一張',v.left===1)+'</div>':'')+
      '<p>持有 '+fmt(v.tickets)+' 張　今日可購 '+v.left+' 張</p><div class="caBalance">持有 '+price(data.gems)+'</div>'+
      pill('buyTicket',v.price?'購買　'+price(v.price):'今日已售完',!v.price||data.gems<v.price,'caGreen')+
      '<small><span class="caFunds">'+(v.price&&data.gems<v.price?'寶石不足　':'')+'</span>每日 UTC 00:00 重置</small></section>';
  }
  function setQuantity(n){
    const v=rules.view(),total=A.ticketPrice(v.s,n);
    if(!total)return;
    quantity=n;
    root.querySelector('output').value=n;
    root.querySelector('.caQty input').value=n;
    root.querySelector('[data-action="ca:less"]').disabled=n===1;
    root.querySelector('[data-action="ca:more"]').disabled=n===v.left;
    const buy=root.querySelector('[data-action="ca:buyTicket"]');
    buy.innerHTML='購買　'+price(total);buy.disabled=data.gems<total;
    root.querySelector('.caFunds').textContent=buy.disabled?'寶石不足　':'';
  }
  function rewards(v){
    const rows=L.rewards(tier),top=rows.filter(r=>r.frame).at(-1),buff=L.frameInfo(top.frame);
    return '<section class="caPaper caBoard"><div class="caTiers">'+L.levels.map((n,i)=>
      button('tier:'+(i+1),n,tier===i+1?'on':'')).join('')+'</div>'+
      '<div class="caTabs">'+['daily','weekly'].map((p,i)=>button(p,i?'賽季獎勵':'今日獎勵',p===period?'on':'')).join('')+'</div>'+
      '<div class="caList" data-scroll>'+rows.map(r=>'<div class="caPrize'+(tier===v.level&&v.rank>=r.from&&v.rank<=r.to?' caMine':'')+'">'+
        '<b>'+(r.from===r.to?r.from:r.to===999999?r.from+'+':r.from+'–'+r.to)+'</b>'+prize(r[period])+'</div>').join('')+'</div>'+
      '<div class="caNote">'+portrait({self:true},true)+'<div>前 '+top.to+' 名 · '+buff.name+' 7 天'+
      '<small>攻擊 +'+buff.atk+'　生命 +'+buff.hp+'　魅力 '+buff.charm+'</small></div></div></section>'+
      (v.mail.length?pill('settlement','競技場信件 · '+v.mail.length+' 封待領',false,'caGreen'):
        '<div class="caTip">排名獎勵將於結算後寄至競技場信件</div>');
  }
  function shop(v){
    return '<div class="caWallet"><span>'+token+fmt(v.tokens)+'</span><b>'+countdown(v.weekEnd,v.now)+' 後更新</b></div>'+
      '<section class="caPaper caBoard"><div class="caList caGoods" data-scroll>'+A.goods.map(g=>{
        const left=g.limit-(v.s.sold[g.id]||0);
        return button('exchange:'+g.id,'<small>剩 '+left+'</small>'+I(g.icon)+'<span>'+g.name+'</span>× '+fmt(g.count)+
          '<b>'+token+(left?fmt(g.price):'售完')+'</b>','caGood',g.name+'，'+g.price+' 兌換券',!left);
      }).join('')+'</div></section>';
  }
  function exchange(v){
    const g=goods;
    const desc=g.item>=5119?'隨機獲得一枚此類型的史詩符文':g.item>=500?'碎片會存入超值頁的角色庫存':'';
    return '<section class="caPaper caCenter">'+I(g.icon)+'<h2>'+g.name+' × '+fmt(g.count)+'</h2>'+
      (desc?'<small>'+desc+'</small>':'')+'<div class="caBalance">持有 '+token+fmt(v.tokens)+'</div>'+
      pill('confirm:'+g.id,'兌換 '+token+fmt(g.price),v.tokens<g.price)+
      (v.tokens<g.price?'<small>競技場兌換券不足</small>':'')+'</section>';
  }
  function records(v){
    return '<section class="caPaper caBoard"><div class="caStrip">近期戰報<span>本週挑戰 '+v.played+' 場</span></div>'+
      '<div class="caList" data-scroll>'+(v.s.records.map((r,i)=>'<div class="caRecord"><b class="'+(r.won?'win':'loss')+'">'+
      (r.won?'勝':'敗')+'</b><div>'+(r.defending?'防守':'進攻')+' · '+escape(r.foe.name)+
      '<small>'+new Date(r.at).toISOString().slice(5,16).replace('T',' ')+' UTC</small></div>'+
      points(r.delta,'本場')+pill('replay:'+i,'回看',false,'caGreen')+'</div>').join('')||'<div class="caEmpty">'+I('scroll')+'尚無對戰紀錄</div>')+'</div></section>';
  }
  function info(v){
    // 讓曾固定防守數值的舊存檔仍可解除。一般存檔的規則頁維持純文字。
    const legacy=v.s.defense?'<h2>防守戰力已固定為 '+fmt(v.defense.power)+'</h2>'+
      '解除後將跟隨出戰裝備與符文，無法再次固定。'+pill('live','解除固定',false,'caGreen'):'';
    return '<section class="caPaper caBoard"><div class="caList caRules" data-scroll>'+
      legacy+
      '<h2>自動對戰</h2>每場消耗 1 張門票，三局兩勝。每局雙方獲得相同的 3 個新技能，前一局的技能會保留。對手生命歸零即獲勝，60 秒未分出勝負則比總傷害。月卡可跳過觀戰。'+
      '<h2>配對與刷新</h2>每週從 1,000 分開始，優先配對分差 300 內的對手。名單和勝負分數保留至挑戰或刷新。每場前可免費刷新 2 次，之後依次消耗 10、30、50 顆寶石。'+
      '<h2>防守保護</h2>同一名對手每天只有前 2 次進攻獲勝會扣你的分數。每日防守最多扣 75 分，前 5 名不受保護。'+
      '<h2>賽季與獎勵</h2>每日 UTC 00:00 至 23:50 開放。參賽日及賽季排名獎勵分別於每日、每週一 UTC 00:00 寄出，請從「獎勵」領信。賽季結算決定升降段，頭像框自動生效 7 天。'+
      '<h2>本機練習</h2>同組對手由遊戲模擬。每日首次進入補 5 張票，未使用的票可保留。</div></section>';
  }
  function result(){
    const r=match,d=r.result,def=r.defending;
    const side=(score,diff)=>'<div>'+points(score)+'<b class="'+(diff>0?'win':diff<0?'loss':'')+'">'+
      (diff>0?'+':diff<0?'−':'')+Math.abs(diff)+'</b></div>';
    const scoreline=r.foeAfter!==undefined?'<div class="caDeltas">'+side(r.score,r.delta)+
      '<small>'+(r.level?L.levels[r.level-1]+'場':'')+'<b>'+pos(r.rank)+'</b></small>'+
      side(r.foeAfter,r.foeAfter-r.foeBefore)+'</div>':
      '<div class="caNote">'+pos(r.rank)+points(r.score)+points(r.delta,'本場')+'</div>';
    return '<div class="caScore">'+I(r.won?'trophy':'shield')+'<strong>'+[def?d.losses:d.wins,def?d.wins:d.losses].join(' : ')+'</strong></div>'+
      '<section class="caPaper caResults"><div class="caStrip">'+escape(r.me.name)+'<span>對戰傷害</span>'+escape(r.foe.name)+'</div>'+
      d.rounds.map((round,i)=>'<div class="caBreakdown"><b class="'+(def!==round.won?'win':'')+'">'+fmt(def?round.taken:round.damage)+'</b>'+
      '<span>第 '+(i+1)+' 局<small>'+round.seconds+' 秒</small></span><b class="'+(def===round.won?'win':'')+'">'+fmt(def?round.damage:round.taken)+'</b></div>').join('')+
      scoreline+'</section>'+
      '<div class="caActions">'+(replay?pill('records','返回戰報',false,'caGreen'):
        pill('home','競技場',false,'caGreen')+pill('challenge','繼續挑戰'))+'</div>';
  }
  function settlement(v){
    return '<section class="caPaper caBoard"><div class="caStrip">排名獎勵<span>'+v.mail.length+' 封待領</span></div>'+
      '<div class="caList" data-scroll>'+v.mail.map(g=>
        '<article class="caLetter"><small>'+new Date(g.at).toISOString().slice(0,10)+' UTC</small>'+
        '<h2>'+(g.kind==='weekly'?'賽季':'每日')+' · '+L.levels[g.level-1]+'場　'+pos(g.rank)+'</h2>'+prize(g.reward)+
        (g.kind==='weekly'?'<p>新賽季　'+L.levels[g.nextLevel-1]+'場</p>':'')+'</article>').join('')+'</div></section>'+
      pill('claim','全部領取',!v.mail.length);
  }
  const render={home:stand,challenge,tickets,shop,exchange,records,rewards,info,result,settlement};
  function show(id){
    panel=id;
    const v=rules.view();
    root.dataset.panel=panel;root.dataset.open=v.open;
    const title=panel==='result'?(replay?'戰報 · ':'')+(match.won?'勝利':'落敗'):titles[panel];
    root.innerHTML='<div class="caPage">'+head(title,v)+render[panel](v)+'</div>'+
      '<button hidden data-action="ca:sync" class="caSync" aria-hidden="true"></button>';
    if(panel==='shop')root.querySelector('.caList').scrollTop=offset;
  }
  function watch(r,again){
    match=r;replay=again;
    panel=root.dataset.panel='battle';
    const [a,b]=r.defending?[r.foe,r.me]:[r.me,r.foe];
    stopDuel=D.play(root,a,b,r.result,{I,fmt,play,canSkip:again||canSkip(),onEnd(){
      stopDuel=null;if(root&&panel==='battle')show('result');
    }});
  }
  function handle(cmd){
    if(!root||panel==='battle')return;
    ui.clearEffects();
    const [id,arg]=cmd.split(':'),n=Number(arg),v=rules.view();
    if(id==='exit')return market.commands.activityTab(0);
    if(id==='sync'||v.now>=v.dayEnd){
      const update=rules.act();
      if(!update.ok){market.commands.activityTab(0);notice(update.message);return}
      offset=0;return show(update.grants.length?'settlement':'home');
    }
    if(id==='back')return show(panel==='tickets'?backTo:panel==='exchange'?'shop':'home');
    if(id==='tickets'){quantity=1;backTo=panel}
    if(panel==='tickets'&&(id==='more'||id==='less'))return setQuantity(quantity+(id==='more'?1:-1));
    if(id==='rewards'){tier=v.level;period='daily'}
    if(id==='settlement'&&panel==='rewards'&&v.mail.length)return show('settlement');
    if(id==='shop')offset=0;
    if(id==='tier'&&L.levels[n-1]){tier=n;return show('rewards')}
    if(['daily','weekly'].includes(id)){period=id;return show('rewards')}
    if(id==='exchange'&&panel==='shop'){
      offset=root.querySelector('.caList').scrollTop;
      goods=A.goods.find(g=>g.id===n);if(goods)return show('exchange');
    }
    if(id==='replay'&&panel==='records'&&v.s.records[n])return watch(v.s.records[n],true);
    if(['home','challenge','shop','rewards','records','tickets','info'].includes(id))return show(id);
    const source={refresh:'challenge',fight:'challenge',live:'info',buyTicket:'tickets',confirm:'exchange',claim:'settlement'};
    if(source[id]!==panel||id==='confirm'&&goods.id!==n)return;
    if(id==='fight'&&!v.tickets){quantity=1;backTo='challenge';return show('tickets')}
    const r=rules.act(id==='confirm'?'exchange':id,id==='buyTicket'?quantity:n);
    if(!r.ok)return notice(r.message);
    if(r.rollover)return show(r.grants.length?'settlement':'home');
    if(id==='claim'){show('home');return notice('排名獎勵已領取')}
    if(r.match)return watch(r.match,false);
    show(id==='confirm'?'shop':id==='buyTicket'?backTo:panel);
    if(r.receipt)notice('已獲得 '+r.receipt);
    if(id==='buyTicket')notice('競技場門票 +'+quantity);
    if(id==='live')notice('防守已跟隨出戰數值');
  }
  return {enter,handle,leave};
};
