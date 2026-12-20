// 一般競技場 712。單次交易內完成結算與扣票，存檔後才播放比賽。
// 報告 §3.2 的 5 暫定為每日首次進入補票量，不清空舊票、不補發離線日。
// §3.3 連刷第五次以上暫按末檔。店 58 按週重置，只開放可入帳的本作商品。
window.AcornArena=(()=>{
  'use strict';
  const L=AcornLeague,dayMs=86400000,grant=5,buy=[20,30,50,100,200],refresh=[0,0,10,30,50];
  const unlocked=d=>d.clears.some(k=>/^\d+N$/.test(k)&&parseInt(k,10)>=4);
  const ticket='<svg class="icon" aria-hidden="true" viewBox="0 0 48 48"><g transform="rotate(-27 24 24)" stroke="#321c13" stroke-width="2.6" stroke-linejoin="round"><path fill="#fa7042" d="M3 10H45V19Q36 24 45 29V38H3V29Q12 24 3 19Z"/><path fill="none" stroke="#ffe6a0" d="M11 14H37M11 34H37"/><path fill="#ffe378" d="M24 14L27 20L34 21L29 26L30 33L24 30L18 33L19 26L14 21L21 20Z"/></g></svg>';
  const token=ticket.replace('#fa7042','#4ccabd').replace('#ffe378','#ffbb36');
  // 商品、道具、數量、售價、週限量。裝備卷軸 8235～8240 在本作共用庫存與額度。
  const goods=[
    [8241,'金幣','coin',1,12500,3750],[8235,'強化卷軸','scroll',105,50,7500,60],[8234,'遺跡鏟','shovel',125,5,15000],
    [8228,'史詩攻擊符文','bow',5119,1,20250],[8229,'史詩防禦符文','shield',5130,1,20250],[8230,'史詩特殊符文','critStar',5141,1,30750],
    [8231,'暮星鑰匙','duskKey',112,10,45000],[8232,'寶箱鑰匙','crateKey',113,10,60000],[8233,'祈願石','star',115,10,60000],
    [8226,'橘尾碎片','acorn',505,1,5400,50],[8227,'赤焰碎片','fire',503,1,5400,50],[8678,'冬青碎片','leaf',506,1,5400,50],
    [9199,'辣椒碎片','ember',512,1,5400,50],[9277,'棉花碎片','luna',515,1,5400,50]
  ].map(([id,name,icon,item,count,price,limit=10])=>({id,name,icon,item,count,price,limit}));
  const nat=n=>Number.isSafeInteger(n)&&n>=0,record=o=>o&&typeof o==='object'&&!Array.isArray(o);
  const fighter=x=>record(x)&&['power','atk','hp'].every(k=>nat(x[k])&&x[k]>0)&&typeof x.name==='string'&&x.name.length<32;
  // 只存結算憑據。領信時按名次重取表值，不接受存檔傳入的貨幣數量。
  const contents=m=>L.rewards(m.level).find(r=>m.rank>=r.from&&m.rank<=r.to)?.[m.kind];
  const mailOK=list=>list===undefined||Array.isArray(list)&&list.every(m=>record(m)&&
    ['daily','weekly'].includes(m.kind)&&nat(m.at)&&m.at%dayMs===0&&nat(m.rank)&&
    L.levels[m.level-1]&&L.levels[m.nextLevel-1]&&Number.isInteger(m.nextLevel)&&contents(m))&&
    new Set(list.map(m=>m.kind+'-'+m.at)).size===list.length;
  const resultOK=r=>record(r)&&typeof r.won==='boolean'&&nat(r.wins)&&nat(r.losses)&&Math.max(r.wins,r.losses)===2&&
    Math.min(r.wins,r.losses)<=1&&r.won===(r.wins===2)&&Array.isArray(r.rounds)&&r.rounds.length===r.wins+r.losses&&
    r.rounds.every(o=>o&&typeof o.won==='boolean'&&[o.damage,o.taken,o.seconds].every(n=>Number.isFinite(n)&&n>=0))&&
    r.rounds.filter(o=>o.won).length===r.wins;
  const valid=s=>s===undefined||!!(record(s)&&L.valid(s.league)&&nat(s.bought)&&s.bought<=buy.length&&nat(s.refreshes)&&
    nat(s.attacks)&&nat(s.wins)&&s.wins<=s.attacks&&mailOK(s.mail)&&record(s.sold)&&Object.entries(s.sold).every(([id,n])=>nat(n)&&goods.some(g=>String(g.id)===id&&g.limit>=n))&&
    (s.defense===null||fighter(s.defense))&&Array.isArray(s.records)&&s.records.length<=20&&s.records.every(r=>
      record(r)&&fighter(r.me)&&fighter(r.foe)&&nat(r.at)&&nat(r.seed)&&typeof r.defending==='boolean'&&typeof r.won==='boolean'&&r.won===(r.defending!==r.result?.won)&&
      Number.isSafeInteger(r.delta)&&nat(r.score)&&nat(r.rank)&&resultOK(r.result)&&
      (r.level===undefined||Number.isInteger(r.level)&&r.level>0&&r.level<=L.levels.length)&&
      (r.foeAfter===undefined&&r.foeBefore===undefined||nat(r.foeAfter)&&nat(r.foeBefore))));
  const tickets=d=>d.signItems?.signItem116||0,tokens=d=>d.signItems?.signItem139||0;
  const cost=s=>refresh[Math.min(s.refreshes,refresh.length-1)];
  const ticketPrice=(s,n=1)=>Number.isInteger(n)&&n>0&&s.bought+n<=buy.length?
    buy.slice(s.bought,s.bought+n).reduce((sum,value)=>sum+value,0):undefined;
  const remaining=ms=>ms>=dayMs?Math.floor(ms/dayMs)+' 天 '+Math.floor(ms/3600000%24)+' 小時':
    [3600000,60000,1000].map((n,i)=>String(Math.floor(Math.max(0,ms)/n)%(i?60:24)).padStart(2,'0')).join(':');
  function card(d,now){
    const day=Math.floor(now/dayMs),me={name:'',power:1,atk:1,hp:1};
    const s=d.crossArena?.league,league=s?structuredClone(s):L.create(now,me);
    if(s)L.sync(league,now,me);
    const v=L.view(league,now,me);
    return {tier:v.name,rank:s?.week===league.week?'第 '+v.rank+' 名':'未上榜',tickets:tickets(d)+(!s||day>s.day?grant:0),
      time:v.open?'賽季剩餘 '+remaining(v.weekEnd-now):'結算中'};
  }
  function create(platform,player,addRune){
    const {data}=platform;
    // 防守只固定裝備等常駐數值。當期頭像框隨賽季更換，不寫進固定陣容。
    function guardStats(s,me,now){
      if(!s.defense)return me;
      const base=s.defense,frame=L.frameBonus(s.league,now);
      if(!frame)return base;
      const powerBonus=me.power-player(null).power;
      return {...base,atk:base.atk+frame.atk,hp:base.hp+frame.hp,power:base.power+powerBonus};
    }
    function view(){
      const me=player(),now=platform.clock.now(),s=data.crossArena;
      return {...L.view(s.league,now,me),s,me,now,tickets:tickets(data),tokens:tokens(data),
        mail:(s.mail||[]).map(m=>({...m,reward:contents(m)})),
        price:ticketPrice(s),left:buy.length-s.bought,cost:cost(s),defense:guardStats(s,me,now)};
    }
    const error=message=>({ok:false,message});
    function act(action='enter',arg){
      if(!unlocked(data))return error('抵達普通第 5 章後開放');
      const now=platform.clock.now(),me=player(),day=Math.floor(now/dayMs);
      const s=data.crossArena?structuredClone(data.crossArena):{league:L.create(now,me),bought:0,refreshes:0,
        attacks:0,wins:0,sold:{},records:[],defense:null};
      const a=s.league;
      if(day<a.day)return error('請先確認裝置日期');
      const daily=!data.crossArena||day>a.day,week=a.week,grants=L.sync(a,now,me);
      if(daily)s.bought=0;
      if(week!==a.week){s.sold={};s.refreshes=0}
      let pass=daily?grant:0,coins=0,item;
      const delta={},out={ok:true,grants},add=(key,n)=>delta[key]=(delta[key]||0)+n;
      s.mail??=[];
      for(const {at,kind,rank,level,nextLevel} of grants)s.mail.unshift({at,kind,rank,level,nextLevel});
      const push=r=>{s.records.unshift(r);s.records.length=Math.min(s.records.length,20)};
      const guard=guardStats(s,me,now);
      const defense=L.defend(a,now,guard,AcornDuel.simulate);
      if(defense)push({...defense,level:a.level,me:guard,defending:true});
      // 日期更換後重新確認名單、售價，舊按鈕不消耗資源。
      if(daily&&action!=='enter'){action='enter';out.rollover=true}
      const v=L.view(a,now,me);
      if(['fight','refresh'].includes(action)&&!v.open)return error('每日結算中，請稍後再挑戰');
      switch(action){
        case 'enter':break;
        case 'claim':
          if(!s.mail.length)return error('沒有待領取的信件');
          for(const m of s.mail){
            const reward=contents(m);
            coins+=reward.tokens;
            for(const key of ['gems','gold','scrolls'])add(key,reward[key]);
          }
          s.mail=[];break;
        case 'pin':s.defense=player(null);break;
        case 'live':s.defense=null;break;
        case 'buyTicket':{
          const count=arg===undefined?1:arg,price=ticketPrice(s,count);
          if(!price)return error('超過今日可購買的數量');
          add('gems',-price);s.bought+=count;pass+=count;break;
        }
        case 'refresh':
          if(cost(s))add('gems',-cost(s));
          s.refreshes++;L.refresh(a,me);break;
        case 'fight':{
          const foe=v.opponents[arg];
          if(!Number.isInteger(arg)||!foe)return error('請重新選擇對手');
          if(!tickets(data))return error('競技場門票不足');
          const seed=1+Math.floor(platform.random()*2147483646);
          const result=AcornDuel.simulate(me,foe,seed);
          const score=L.resolve(a,arg,result.won,me);
          pass--;s.refreshes=0;s.attacks++;s.wins+=Number(result.won);
          out.match={at:now,level:a.level,defending:false,me,foe,seed,result,won:result.won,...score};
          push(out.match);break;
        }
        case 'exchange':{
          item=goods.find(g=>g.id===arg);
          if(!item||(s.sold[arg]||0)>=item.limit)return error('本週已售完');
          if(tokens(data)<item.price)return error('競技場兌換券不足');
          coins-=item.price;s.sold[arg]=(s.sold[arg]||0)+1;
          const key=OfferLedger.wallet[item.item];
          if(key)add(key,item.count);
          out.receipt=item.name+' × '+item.count;
          break;
        }
        default:return error('未支援的操作');
      }
      if(data.gems+delta.gems<0)return error('寶石不足');
      if(!valid(s)||!platform.transact(delta,{mutate:d=>{
        d.crossArena=s;d.signItems??={};
        if(d.taskProgress?.total){
          const total=d.taskProgress.total;
          total.arenaLevel=Math.max(total.arenaLevel||0,a.level);
          total.arenaChallenges=s.attacks;
          total.arenaWins=s.wins;
        }
        d.signItems.signItem116=tickets(d)+pass;
        d.signItems.signItem139=tokens(d)+coins;
        if(item&&!OfferLedger.wallet[item.item]){
          if(item.id>=8228&&item.id<=8230){
            const r=addRune(d,item.id-8228,3,'arena');
            out.receipt='史詩 · '+RuneInventory.catalog.get(r.id).name;
          }else return OfferLedger.deposit(d,OfferLedger.stamp(d,OfferLedger.today(platform)),[[item.item,item.count]]);
        }
      }}))return error('儲存未成功，未扣除資源');
      return out;
    }
    return {act,view};
  }
  return Object.freeze({unlocked,ticket,token,ticketPrice,goods,remaining,card,create,valid});
})();
