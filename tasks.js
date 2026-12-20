// 常駐任務。日週索引是既有存檔的領取編號，與列表順序、成就 ID 分開。
'use strict';
window.AcornTasks=(()=>{
  const dayMs=86400000;
  const day=(ms=Date.now())=>new Date(ms).toISOString().slice(0,10);
  function week(ms=Date.now()){
    return day(ms-((new Date(ms).getUTCDay()+6)%7)*dayMs);
  }
  function left(period,now){
    const weekly=period==='week';
    const end=Date.parse(weekly?week(now):day(now))+(weekly?7:1)*dayMs;
    const seconds=Math.ceil((end-now)/1000);
    const two=n=>String(Math.floor(n)).padStart(2,'0');
    return weekly?Math.floor(seconds/86400)+' 天 '+two(seconds/3600%24)+' 小時':
      two(seconds/3600)+':'+two(seconds/60%60)+':'+two(seconds%60);
  }
  const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const counters=v=>record(v)&&Object.values(v).every(n=>Number.isSafeInteger(n)&&n>=0);
  const valid=p=>p===undefined||record(p)&&[p.total,p.daily,p.weekly].every(counters)&&
    (!p.login||typeof p.login==='string')&&['day','week'].every(k=>p[k]===undefined||
      record(p[k])&&[p[k].to,p[k].from].every(v=>typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)));
  const add=(obj,key,n)=>{obj[key]=(obj[key]??0)+n};
  // 舊版普通裝備無法區分初始配發和掉落。較高品質可由舊檔確認，拆解後也要保留紀錄。
  function rememberGear(total,items){
    for(const {source,grade} of items){
      const quality=GrowthMath.qualityIds[grade];
      if(quality&&(source==='drop'||source==='crate'||source==='smith'||(source==='legacy'&&grade>0)))
        total['gearQuality'+quality]=1;
    }
  }
  function init(d,clock){
    const existing=d.taskProgress;
    const p=d.taskProgress??={daily:{},weekly:{},total:{}};
    rememberGear(p.total,d.gearItems??(d.quality??[]).slice(0,d.gear.length).map(grade=>({grade,source:'legacy'})));
    if(existing)return;
    // 更新前本地午夜與 UTC 零時之間可能已領獎。保留該期舊收據，
    // 下一期同名日期使用獨立鍵，避免舊收據再抵掉新一期。
    const now=clock.now();
    for(const [key,to] of [['day',day(now)],['week',week(now)]]){
      const from=d[key];
      if(from!==to&&from===clock[key](now)){
        p[key]={from,to};
        d[key]=to;
        const c=d.taskConversion;
        if(key==='day'&&c.loginDay===from)c.loginDay=to;
        if(key==='week'&&c.weekKills50===from)c.weekKills50=to;
        for(const field of key==='day'?['runs','kills']:['weekKills']){
          if(c.rebalance[field]===from)c.rebalance[field]=to;
        }
      }
    }
    if(d.huntDay===clock.day(now)&&d.day===day(now)){
      p.daily.hunt=d.huntCount;
      p.daily.quick=d.quickCount;
    }
  }
  function period(d,tab){
    if(tab===3)return 'ever';
    const key=tab===2?'week':'day',value=d[key],alias=d.taskProgress[key];
    return alias?.to===value?alias.from:alias?.from===value?'utc-'+value:value;
  }
  const expired=(d,now)=>d.day!==day(now)||d.week!==week(now);
  function refresh(d,now){
    const p=d.taskProgress,today=day(now),monday=week(now);
    let changed=false;
    // 交易在週結算寫入新段位前會先刷新，記住舊段位，以免降階時失去已達成的獎勵。
    const level=d.crossArena?.league.level;
    if(level>(p.total.arenaLevel??0)){p.total.arenaLevel=level;changed=true}
    if(d.week!==monday){
      Object.assign(d,{week:monday,weekly:[],weekWins:0,weekKills:0,weekFuse:0});
      d.taskConversion.weekKills50=null;
      p.weekly={};changed=true;
    }
    if(d.day!==today){
      Object.assign(d,{day:today,claimed:[],dayRuns:0,dayKills:0,dayWins:0,dayUp:0});
      p.daily={};changed=true;
    }
    if(!p.login||today>p.login){
      add(p.total,'login',1);p.login=today;
    }
    return changed;
  }
  function event(d,kind,n=1){
    const p=d.taskProgress;
    if(kind==='gear')rememberGear(p.total,d.gearItems.slice(-n));
    if(['draw','hunt','quick','cave','energy','topup'].includes(kind))add(p.daily,kind,n);
    if(['draw','tower'].includes(kind))add(p.weekly,kind,n);
    add(p.total,kind,n);
  }
  function kills(d,s){
    const boss=s.bossKills??0,small=s.kills-boss;
    d.dayKills+=small;d.weekKills+=small;
    add(d.taskProgress.weekly,'boss',boss);
    add(d.taskProgress.total,'boss',boss);
    add(d.taskProgress.total,'small',small);
  }

  const keys={2:'gems',112:'duskKeys',113:'keys',115:'wishStones'};
  const itemKey=id=>keys[id]||'signItem'+id;
  const reward=row=>Object.fromEntries(row.reward.map(([id,n])=>[itemKey(id),n]));
  const catalog=ACORN_TABLES.tasks;
  // 這兩項在原表沒有 Group。尾碼 02 的列和 01 條件、獎勵相同，各只用一張收據。
  const pity=catalog.achievements.find(r=>r.id===122701);
  const lucky=catalog.achievements.find(r=>r.id===122901);
  function wish(d,items){
    const total=d.taskProgress.total;
    let hits=0;
    for(const item of items){
      if(!item.whole||item.grade*10<lucky.params.Quality)continue;
      hits++;
      // 只比較相鄰的傳說、神話整件來源。達成後保留領取資格，未領前抽到非保底不會清掉。
      const count=total.wishPity??0;
      if(count<pity.goal)total.wishPity=item.guarantee==='legend'?count+1:0;
    }
    if(items.length===10)total.wishLucky=Math.max(total.wishLucky??0,hits);
  }
  const names=Object.fromEntries(Object.entries(catalog.items).filter(([id])=>+id>6&&!keys[id]).map(([id,name])=>[itemKey(id),name]));
  const routes={3:'equip',5:'map',6:'shopTab:1',9:'smith',13:'hunt',17:'shopTab:4',19:'tower',22:'daily',29:'shopTab:0'};
  const order=[[6,0,7,1,2,8,4,5,9,10,11],[2,0,3,4,5]];
  function recurring(d,tab,done){
    const p=d.taskProgress,c=d.taskConversion,legacy=c.rebalance;
    const daily=tab===1;
    const values=daily?[1,d.dayRuns,p.daily.cave,d.dayKills,d.dayUp,p.daily.draw,p.daily.hunt,
      p.daily.quick,p.daily.energy,p.daily.topup,d.dayRuns]:
      [d.weekFuse,d.weekKills,p.weekly.boss,p.weekly.tower,p.weekly.draw];
    return (daily?catalog.daily:catalog.weekly).map((row,i)=>{
      const {id,jump}=row,j=order[tab-1][i];
      let {title,goal}=row,points=row.reward[0][1],progress=values[i]??0;
      if(id===10002&&legacy.runs===d.day)points=20;
      if(id===10004&&legacy.kills===d.day)goal=20;
      if(id===10102&&legacy.weekKills===d.week)goal=80;
      if(id===10102&&c.weekKills50===d.week)points=50;
      if(goal!==row.goal)title='擊殺 '+goal+' 隻小怪';
      if(id===10005&&d.gear.every(rank=>rank>=GrowthMath.forgeCosts.length)){
        title='全身強化滿階';progress=goal;
      }
      return {j,id,title,progress,goal,points,command:routes[jump],done:done(tab,j),ready:progress>=goal};
    });
  }

  // 只開放已有可追溯進度的鏈。同條件的另一組獎池、未知品質或未開放的模式不重複派獎。
  const op=ACORN_OPERATIONS;
  const chapters=ACORN_TABLES.campaign.stages.length;
  // 困難兩鏈的門檻相同，暫選道具鏈 125000，不再以 123043 發一次鑽石。
  const limits={1202:op.account.xpSteps.length+1,1203:chapters,125000:chapters,
    1211:ACORN_TABLES.equipment.forge.length,1224:op.heroes.length,
    1225:op.heroes.length*op.heroGrowth.costs.length,384000:ACORN_TABLES.challenges.tower.limit};
  const runeQuality=[10,20,30,40].slice(0,op.runeDrops.grades.length);
  const chains=new Map();
  for(const row of catalog.achievements){
    const chain=row.chain||((row===pity||row===lucky)?String(row.id):'');
    if(!row.reward.length||!chain||row.goal>limits[chain]||
      (chain==='1212'&&row.params.Level>ACORN_TABLES.equipment.forge.length)||
      (chain==='133025'&&!runeQuality.includes(row.params.Quality)))continue;
    let entry=row.chain?row:{...row,chain};
    if(chain==='1210'){
      const grade=GrowthMath.qualityIds.indexOf(row.params.Quality);
      if(grade<0)continue;
      entry={...row,title:'取得 '+row.goal+' 件'+ACORN_TABLES.equipment.grades[grade]+'裝備'};
    }
    if(!chains.has(chain))chains.set(chain,[]);
    chains.get(chain).push(entry);
  }
  function achievements(d,level,done){
    const t=d.taskProgress.total;
    // 困難章只需先打過同章普通，允許跳章。未打過目標章時，不以後面某章通關代替。
    const cleared=(mode,limit=chapters)=>ACORN_TABLES.campaign.stages.reduce((n,map)=>
      map.id<=limit&&d.clears.includes(map.id+mode)?Math.max(n,map.id):n,0);
    const hasRune=row=>d.runeBag?.some(r=>
      ['battle','ruins','arena'].includes(r.source)&&runeQuality[r.grade]===row.params.Quality);
    const progress={
      1201:t.login,1202:level,1203:cleared('N'),125000:row=>cleared('H',row.goal),
      1204:d.runs,1205:t.small,1206:t.boss,1207:t.talent,1208:t.spend,1209:t.draw,
      1210:row=>t['gearQuality'+row.params.Quality],1211:Math.max(0,...d.gear),
      1212:row=>d.gear.filter(v=>v>=row.params.Level).length,1213:t.gear,1215:t.fuse,1216:t.energy,1217:t.topup,
      1218:t.cave,1219:t.quick,1223:t.ruins,1224:op.heroes.filter(h=>!h.requires||d.clears.includes(h.requires)).length,
      1225:op.heroes.reduce((n,h)=>n+(d.heroRanks?.[h.id]||0),0),384000:d.belfry.best.length,
      133025:row=>hasRune(row)?1:0,
      [pity.id]:t.wishPity,[lucky.id]:t.wishLucky
    };
    if(window.AcornArena)progress[1221]=Math.max(t.arenaLevel??0,d.crossArena?.league.level??0);
    const results=[];
    for(const [chain,n] of Object.entries(progress)){
      const list=chains.get(chain);
      if(!list)continue;
      const row=list.find(r=>!done(3,r.id))??list.at(-1);
      const value=(typeof n==='function'?n(row):n)??0;
      results.push({...row,j:row.id,progress:value,ready:value>=row.goal,done:done(3,row.id),
        bundle:reward(row)});
    }
    return results;
  }
  return {day,week,left,valid,init,period,expired,refresh,event,kills,wish,names,recurring,achievements,
    details:chain=>chains.get(chain),reward};
})();
