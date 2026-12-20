// 一般競技場（712）。交易層負責門票與發獎，這裡只改傳入的聯賽副本。
window.AcornLeague=(()=>{
  'use strict';
  const DAY=86400000,dayOf=now=>Math.floor(now/DAY),weekOf=day=>Math.floor((day+3)/7);
  const weekEnd=week=>(week*7+4)*DAY;
  const levels=Object.freeze(['青銅','黃金','鑽石','大師','超凡 I','超凡 II','至尊 I','至尊 II']);
  // 大師無固定人數。本機取 200 人分組，其餘依調查 §3.4。
  const sizes=[50,100,200,200,100,100,100,100];
  function cutoffs(level){
    const size=sizes[level-1];
    const up=level<=3?[15,30,20][level-1]:level===8?0:Math.floor(size*.2);
    const stay=level<=3?[50,60,100][level-1]:Math.floor(size*(level===8?0.4:0.6));
    return {size,up,stay};
  }

  // CrossArenaReward，段位、首名、末名、日與週各四項（2/139/1/5000）、頭框。週獎採獨立表值。
  const rows=[
    [1,1,1,100,1700,1700,17,300,5100,5100,51,72002],
    [1,2,2,80,1360,1530,16,240,4080,4590,46,72002],
    [1,3,3,60,1020,1360,14,180,3060,4080,41,72002],
    [1,4,4,50,850,1190,12,150,2550,3570,36,72002],
    [1,5,5,30,510,1020,11,90,1530,3060,31,72002],
    [1,6,15,20,340,850,9,60,1020,2550,26,72002],
    [1,16,30,15,255,680,7,45,765,2040,21,0],
    [1,31,50,10,170,510,6,30,510,1530,16,0],
    [2,1,1,200,3400,3400,34,600,10200,10200,102,72003],
    [2,2,2,160,2720,3060,31,480,8160,9180,92,72003],
    [2,3,3,120,2040,2720,28,360,6120,8160,82,72003],
    [2,4,4,100,1700,2380,24,300,5100,7140,72,72003],
    [2,5,5,80,1360,2040,21,240,4080,6120,62,72003],
    [2,6,10,60,1020,1700,17,180,3060,5100,51,72003],
    [2,11,30,50,850,1360,14,150,2550,4080,41,0],
    [2,31,60,30,510,1020,11,90,1530,3060,31,0],
    [2,61,100,20,340,680,7,60,1020,2040,21,0],
    [3,1,1,300,5100,5100,51,900,15300,15300,153,72004],
    [3,2,2,240,4080,4590,46,720,12240,13770,138,72004],
    [3,3,3,180,3060,4080,41,540,9180,12240,123,72004],
    [3,4,4,150,2550,3570,36,450,7650,10710,108,72004],
    [3,5,5,120,2040,3060,31,360,6120,9180,92,72004],
    [3,6,10,90,1530,2550,26,270,4590,7650,77,72004],
    [3,11,20,70,1190,2040,21,210,3570,6120,62,0],
    [3,21,60,60,1020,1530,16,180,3060,4590,46,0],
    [3,61,120,50,850,1020,11,150,2550,3060,31,0],
    [3,121,200,40,680,510,6,120,2040,1530,16,0],
    [4,1,1,500,8500,8500,85,1500,25500,25500,255,72005],
    [4,2,2,440,7480,7650,77,1320,22440,22950,230,72005],
    [4,3,3,380,6460,6800,68,1140,19380,20400,204,72005],
    [4,4,4,330,5610,6460,65,990,16830,19380,194,72005],
    [4,5,5,280,4760,6290,63,840,14280,18870,189,72005],
    [4,6,10,260,4420,5950,60,780,13260,17850,179,72005],
    [4,11,20,240,4080,5610,57,720,12240,16830,169,0],
    [4,21,60,220,3740,5440,55,660,11220,16320,164,0],
    [4,61,120,200,3400,5100,51,600,10200,15300,153,0],
    [4,121,999999,140,2380,4250,43,420,7140,12750,128,0],
    [5,1,1,600,10200,8500,85,1800,30600,25500,255,72015],
    [5,2,2,540,9180,7650,77,1620,27540,22950,230,72015],
    [5,3,3,480,8160,6800,68,1440,24480,20400,204,72015],
    [5,4,4,430,7310,6460,65,1290,21930,19380,194,72015],
    [5,5,5,390,6630,6290,63,1170,19890,18870,189,72015],
    [5,6,10,360,6120,5950,60,1080,18360,17850,179,72015],
    [5,11,20,330,5610,5610,57,990,16830,16830,169,0],
    [5,21,40,305,5185,5440,55,915,15555,16320,164,0],
    [5,41,60,285,4845,5100,51,855,14535,15300,153,0],
    [5,61,999999,190,3230,4250,43,570,9690,12750,128,0],
    [6,1,1,660,11220,8500,85,1980,33660,25500,255,72036],
    [6,2,2,600,10200,7650,77,1800,30600,22950,230,72036],
    [6,3,3,540,9180,6800,68,1620,27540,20400,204,72036],
    [6,4,4,490,8330,6460,65,1470,24990,19380,194,72036],
    [6,5,5,450,7650,6290,63,1350,22950,18870,189,72036],
    [6,6,10,420,7140,5950,60,1260,21420,17850,179,72036],
    [6,11,20,390,6630,5610,57,1170,19890,16830,169,0],
    [6,21,40,360,6120,5440,55,1080,18360,16320,164,0],
    [6,41,60,340,5780,5100,51,1020,17340,15300,153,0],
    [6,61,999999,200,3400,4250,43,600,10200,12750,128,0],
    [7,1,1,720,12240,8500,85,2160,36720,25500,255,72016],
    [7,2,2,660,11220,7650,77,1980,33660,22950,230,72016],
    [7,3,3,600,10200,6800,68,1800,30600,20400,204,72016],
    [7,4,4,550,9350,6460,65,1650,28050,19380,194,72016],
    [7,5,5,510,8670,6290,63,1530,26010,18870,189,72016],
    [7,6,10,475,8075,5950,60,1425,24225,17850,179,72016],
    [7,11,20,445,7565,5610,57,1335,22695,16830,169,0],
    [7,21,40,415,7055,5440,55,1245,21165,16320,164,0],
    [7,41,60,385,6545,5100,51,1155,19635,15300,153,0],
    [7,61,999999,230,3910,4250,43,690,11730,12750,128,0],
    [8,1,1,780,13260,9350,94,2340,39780,28050,281,72037],
    [8,2,2,720,12240,8500,85,2160,36720,25500,255,72037],
    [8,3,3,660,11220,7650,77,1980,33660,22950,230,72037],
    [8,4,4,600,10200,6800,68,1800,30600,20400,204,72037],
    [8,5,5,550,9350,6460,65,1650,28050,19380,194,72037],
    [8,6,10,505,8585,6290,63,1515,25755,18870,189,72037],
    [8,11,20,465,7905,5950,60,1395,23715,17850,179,0],
    [8,21,40,425,7225,5610,57,1275,21675,16830,169,0],
    [8,41,999999,245,4165,5440,55,735,12495,16320,164,0]
  ];
  const reward=(gems,tokens,gold,scrolls)=>({gems,tokens,gold,scrolls});
  function rewards(level){
    return rows.filter(row=>row[0]===level).map(r=>({
      from:r[1],to:r[2],daily:reward(...r.slice(3,7)),weekly:reward(...r.slice(7,11)),frame:r[11]
    }));
  }
  // Charm_CharmBase。週結算後可能已升段，頭像框依取得時的獎勵編號判定。
  const frames=new Map([
    [72002,10,20,15],[72003,15,60,30],[72004,25,100,75],[72005,50,200,225],
    [72015,50,200,255],[72036,50,200,255],[72016,75,300,400],[72037,75,300,400]
  ].map(([id,atk,hp,charm],i)=>[id,Object.freeze({id,atk,hp,charm,name:levels[i]+'頭像框'})]));
  const frameInfo=id=>frames.get(id)??null;
  function frameBonus(s,now){
    return s?.frame&&now<s.frameUntil?frameInfo(s.frame):null;
  }

  // 模擬同組已參賽的對手。固定一週的養成快照，不因玩家切換裝備或讀檔而重抽。
  const prefixes='晴月雪茶鹿秋嵐林楓莓星夜溪松霧墨';
  const names=['旅人','團子','銀羽','栗子','隊長','斥候','羽箭','果凍','奶茶','小鹿','尾巴','布丁','游俠','花貓','羽毛','飛燕'];
  const icons=['ember','skylark','luna','biscuit','leaf','acorn'];
  function random(s,limit){
    s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
    return Math.floor(s.seed/4294967296*limit);
  }
  function create(now,me,level=1){
    const day=dayOf(now),week=weekOf(day);
    const s={day,week,level,score:1000,played:0,today:0,frame:0,frameUntil:0,
      seed:(now^Math.imul(week,2654435761))>>>0,roster:[],opponents:[],guard:{},defenseSlot:Math.floor(now*3/DAY)};
    const start=random(s,256);
    for(let id=1;id<sizes[level-1];id++){
      const tag=(start+id*73)%256;
      const score=1000+random(s,501)-240;
      const factor=.67+random(s,55)/100+(score-900)/1100+(level-1)*.012;
      const stat=n=>Math.max(1,Math.round(n*factor));
      s.roster.push({id,tag,score,power:stat(me.power),atk:stat(me.atk),hp:stat(me.hp)});
    }
    refresh(s,me);
    return s;
  }
  function npc({id,tag,power,atk,hp,score}){
    return {id,name:prefixes[tag>>4]+names[tag%16],icon:icons[tag%icons.length],self:false,power,atk,hp,score};
  }
  function ranking(s,me){
    const list=s.roster.map(npc);
    // 實機 001、034 對戰紀錄為空時已有名次。入組即列榜，結算資格仍以實際參賽判定。
    list.push({...me,id:0,score:s.score,self:true});
    list.sort((a,b)=>b.score-a.score||a.id-b.id);
    list.forEach((row,i)=>row.rank=i+1);
    return list;
  }
  const rankOf=list=>list.find(row=>row.self)?.rank||0;
  function view(s,now,me){
    const {level,score,played,week,day,frameUntil}=s,dayEnd=(day+1)*DAY;
    const list=ranking(s,me);
    return {level,name:levels[level-1],score,played,...cutoffs(level),rank:rankOf(list),ranking:list,
      open:day===dayOf(now)&&now<dayEnd-600000,dayEnd,weekEnd:weekEnd(week),
      frame:now<frameUntil?s.frame:0,frameUntil,
      opponents:s.opponents.map(({id,rank,score,win,loss})=>({...npc(s.roster[id-1]),rank,score,win,loss}))};
  }

  // 實機 070、battle 002 和 046 三份名單符合相同的位置定價。
  // 伺服器分段未確定，本機按排序後的位置固定勝負分，下一次刷新才更換。
  const points=[{win:20,loss:5},{win:15,loss:8},{win:10,loss:10},{win:8,loss:10},{win:6,loss:10}];
  // 分差只用來分散配對、估算模擬進攻者眼中的位置。
  const band=diff=>diff>200?0:diff>100?1:diff>=0?2:diff>=-100?3:4;
  function pool(s,me){
    const all=ranking(s,me).filter(row=>!row.self);
    const near=all.filter(row=>Math.abs(row.score-s.score)<=300);
    return near.length?near:all;
  }
  function refresh(s,me){
    const list=pool(s,me),groups=new Map();
    for(const row of list){
      const key=band(row.score-s.score);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(row);
    }
    // 優先各配一位，缺少某個分段時才從其他候選中補齊。
    const picks=Array.from(groups.values(),group=>group[random(s,group.length)]);
    const extra=list.filter(row=>!picks.includes(row));
    while(extra.length&&picks.length<points.length)picks.push(extra.splice(random(s,extra.length),1)[0]);
    s.opponents=picks.sort((a,b)=>a.rank-b.rank).map(({id,rank,score},i)=>({id,rank,score,...points[i]}));
  }
  // 只保護防守方，依對戰前的即時排名判定，前五例外。每日扣分到 75 即截斷。
  function apply(s,me,id,attack,won,win,loss){
    const list=ranking(s,me),before=s.score,other=s.roster[id-1],foeBefore=other.score;
    const [attacker,defender]=attack?[s,other]:[other,s];
    if(attack){s.played++;s.today++}
    const attackerWon=attack?won:!won;
    if(attackerWon){
      const aid=attack?0:id,did=attack?id:0;
      const g=s.guard[did]??={lost:0,hits:{}};
      const count=g.hits[aid]=(g.hits[aid]||0)+1;
      const top=list.find(row=>row.id===did).rank<=5;
      // battle 006 觀察到攻方 +20、守方 −16。其他檔位暫以勝分的八成四捨五入。
      const penalty=Math.round(win*.8);
      const deduction=top?penalty:count>2?0:Math.min(penalty,Math.max(0,75-g.lost));
      g.lost+=Math.min(deduction,defender.score);
      attacker.score+=win;
      defender.score=Math.max(0,defender.score-deduction);
    }else{
      attacker.score=Math.max(0,attacker.score-loss);
      defender.score+=win;
    }
    return {before,score:s.score,delta:s.score-before,rank:rankOf(ranking(s,me)),foeBefore,foeAfter:other.score};
  }
  function resolve(s,index,won,me){
    if(!Number.isInteger(index)||!s.opponents[index]||typeof won!=='boolean')throw Error('競技場對戰資料錯誤');
    const {id,win,loss}=s.opponents[index];
    const result=apply(s,me,id,true,won,win,loss);
    refresh(s,me);
    return result;
  }
  // 本機模擬來襲。每個 UTC 八小時區段至多一場，離線不累積，防守不重配挑戰名單。
  function defend(s,now,me,simulate){
    const slot=Math.floor(now*3/DAY);
    if(slot<=s.defenseSlot||s.day!==dayOf(now)||now>=(s.day+1)*DAY-600000)return null;
    s.defenseSlot=slot;
    if(!s.played)return null;
    const list=pool(s,me);
    if(!list.length)return null;
    const foe=list[random(s,list.length)],seed=1+random(s,2147483646);
    const result=simulate(foe,me,seed),won=!result.won;
    const {win,loss}=points[band(s.score-foe.score)];
    return {foe,seed,result,won,at:now,...apply(s,me,foe.id,false,won,win,loss)};
  }

  // 只有參賽日及參賽週才結算。跨多週只補有參賽的那週，頭框期限從該週結算點起算。
  function sync(s,now,me){
    const day=dayOf(now),week=weekOf(day),out=[];
    if(day<=s.day)return out;
    const {level,played,frame,frameUntil}=s;
    const rank=played?rankOf(ranking(s,me)):0;
    const row=played&&rewards(level).find(r=>rank>=r.from&&rank<=r.to);
    if(row&&s.today)out.push({kind:'daily',at:(s.day+1)*DAY,level,rank,reward:row.daily,frame:0,nextLevel:level});
    if(week>s.week){
      const {up,stay}=cutoffs(level);
      const nextLevel=!rank?level:rank<=up?level+1:rank>stay?level-1:level;
      const at=weekEnd(s.week);
      if(row)out.push({kind:'weekly',at,level,rank,reward:row.weekly,frame:row.frame,nextLevel});
      Object.assign(s,create(now,me,nextLevel));
      if(row?.frame&&now<at+7*DAY){s.frame=row.frame;s.frameUntil=at+7*DAY}
    }else{
      s.day=day;s.today=0;s.guard={};
      if(frame&&now>=frameUntil){s.frame=0;s.frameUntil=0}
    }
    return out;
  }

  function valid(s){
    const int=Number.isSafeInteger,nat=x=>int(x)&&x>=0,pos=x=>int(x)&&x>0;
    const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
    if(!record(s)||!int(s.day)||s.week!==weekOf(s.day)||!pos(s.level)||s.level>8||
      !nat(s.score)||!nat(s.played)||!nat(s.today)||s.today>s.played||!nat(s.seed)||s.seed>4294967295||
      !int(s.defenseSlot)||s.defenseSlot>=3*(s.day+1)||!record(s.guard)||
      !nat(s.frameUntil)||!(s.frame===0?s.frameUntil===0:rows.some(r=>r[11]===s.frame)&&s.frameUntil===weekEnd(s.week)))return false;
    const size=sizes[s.level-1];
    if(!Array.isArray(s.roster)||s.roster.length!==size-1||!s.roster.every((r,i)=>r&&r.id===i+1&&
      nat(r.tag)&&r.tag<256&&nat(r.score)&&pos(r.atk)&&pos(r.hp)&&pos(r.power)))return false;
    if(!Array.isArray(s.opponents)||!s.opponents.length||s.opponents.length>points.length||
      !s.opponents.every(x=>x&&pos(x.id)&&x.id<size&&pos(x.rank)&&x.rank<=size&&nat(x.score)&&
        // 已保存的舊名單仍按當時的勝負分結算。
        (points.some(p=>p.win===x.win&&p.loss===x.loss)||x.loss===8&&x.win===12||x.loss===5&&x.win===15))||
      new Set(s.opponents.map(x=>x.id)).size!==s.opponents.length)return false;
    const id=k=>nat(+k)&&+k<size&&String(+k)===k;
    return Object.entries(s.guard).every(([d,g])=>id(d)&&record(g)&&nat(g.lost)&&record(g.hits)&&
      Object.entries(g.hits).every(([a,hits])=>id(a)&&a!==d&&pos(hits)));
  }
  return Object.freeze({levels,create,sync,view,refresh,resolve,defend,rewards,frameInfo,frameBonus,valid});
})();
