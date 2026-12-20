// 海島探寶。所有帳號資源與活動進度共用一次存檔，畫面只讀取快照。
window.IslandRules=(()=>{
  'use strict';
  const DAY=86400000, PERIOD=28*DAY, CLOSING=10*60000, SKIP=20000, CHAIN_LENGTH=47;
  const multipliers=[[1,0],[2,10],[3,30],[5,50],[10,100]];
  const wheelTypes=['fate','jackpot','score'];
  const copy=x=>JSON.parse(JSON.stringify(x));
  const times=(reward,n)=>Object.fromEntries(Object.entries(reward).map(([k,v])=>[k,v*n]));
  const cell=(type,value=0)=>({type,value,reward:type==='supply'?{gold:1000,scrolls:5}:value?{[type]:value}:{}});
  const points=n=>cell('points',n);
  const board=[
    cell('jackpot'),points(50),cell('supply'),points(200),cell('dice',2),points(400),
    cell('score'),points(200),cell('gems',50),points(800),cell('supply'),points(50),
    cell('fate'),points(400),cell('supply'),points(50),cell('dice',2),points(200),
    cell('score'),points(50),cell('gems',50),points(200),cell('supply'),points(800)
  ];
  const slot=(weight,reward)=>({weight,reward});
  const boostSlot=value=>({value,weight:1,reward:{points:value}});
  const wheels={
    fate:[slot(50,{gold:2000}),slot(25,{points:500}),slot(15,{dice:1}),slot(7,{wishStones:1}),slot(3,{keys:2})],
    jackpot:[slot(4,{wishStones:1}),slot(4,{gems:100}),slot(4,{dice:1}),slot(1,{keys:2}),slot(1,{scrolls:10}),slot(1,{dice:2})],
    score:[slot(8,{points:100}),slot(8,{points:200}),slot(6,{points:500}),slot(1,{points:1000})],
    boost:[2,3,5,2,3,5,2,3].map(boostSlot)
  };
  // 舊存檔只有 0～2 三個索引。保留已抽定的 ×1／3／5，畫面與結算使用同一份格位。
  const legacyBoost=[boostSlot(1),...wheels.boost.slice(1)];
  const boostSlots=p=>p?.type==='score'&&p.boostSize===undefined?legacyBoost:wheels.boost;
  function draw(slots,random){
    let roll=random()*slots.reduce((sum,x)=>sum+x.weight,0);
    return slots.findIndex(x=>(roll-=x.weight)<0);
  }

  const goods=[
    ['強化卷軸',1,0,30,{scrolls:30}],['寶箱鑰匙',1,0,20,{keys:2}],
    ['祈願石',2,0,15,{wishStones:3}],['船長的錢袋',2,100000,10,{gold:25000}],
    ['鑽石袋',3,200000,5,{gems:1200}],['星光禮盒',5,300000,5,{wishStones:10,scrolls:50}],
    ['航海寶箱',8,400000,3,{keys:20,gold:50000}],['橡果珍藏',12,500000,2,{wishStones:30,keys:10}]
  ].map(([name,price,goal,limit,reward])=>({name,price,goal,limit,reward}));
  const packs=[
    ['每日補給','day','free',0,1,{gold:500,gems:20}],
    ['碼頭補給','day','ad',0,1,{dice:1,gold:800,scrolls:3}],
    ['鑽石補給','week','gems',750,7,{dice:5,gold:1000,scrolls:5}],
    ...[[30,5,0,10],[150,10,500,15],[300,20,1200,15],[790,50,3300,99],[1490,100,6500,99],[2990,200,14000,99]]
      .map(([price,dice,gems,limit],i)=>[['獨木舟','帆船','商船','巡洋船','探險船','遠航船'][i]+'禮包',
        'week','twd',price,limit,gems?{dice,gems}:{dice}])
  ].map(([name,period,cost,price,limit,reward])=>({name,period,cost,price,limit,reward}));
  function chainStep(i){
    if(i<3)return {goal:30000+10000*i,price:0,reward:{gold:5000}};
    if(i===3)return {goal:60000,price:2400,reward:{tokens:1}};
    if(i===4)return {goal:100000,price:4800,reward:{tokens:2}};
    return {goal:150000+(i-5)*50000,price:12000,reward:{tokens:5}};
  }
  const taskDefs=[
    ['累計消耗骰子','spent',[5,10,20,40,70,100,150,200,300,500]],
    ['本期累計登入','login',[1,2,3,5,7,10,14,18,21,25,28]],
    ['主線擊敗敵人','kills',[50,150,300,500,1000,2000,3000,5000,10000]],
    ['主線出戰','runs',[1,3,5,10,15,20,30,45,60,80,100]],
    ['累計遊獵','hunt',[1,3,5,10,15,20,30,40,50,60]]
  ];
  function tasks(s,d){
    const totals=d.taskProgress?.total;
    const progress={spent:s.spent,login:Math.max(s.days,(totals?.login||0)-s.base.login+1),
      kills:(d.kills||0)-s.base.kills,runs:(d.runs||0)-s.base.runs,hunt:(totals?.hunt||0)-s.base.hunt};
    return taskDefs.map(([name,key,goals],i)=>{
      const step=s.tasks[i],claimed=step===goals.length,level=claimed?step-1:step;
      const goal=goals[level],value=Math.max(0,progress[key]);
      return {name,value,goal,reward:{dice:1+Math.floor(level/3)},ready:!claimed&&value>=goal,claimed};
    });
  }
  function chestRows(round){
    if(round<=5)return [
      [2000,{dice:2}],[5000,{gold:1000*round}],[8000,{keys:1}],
      [12000,{scrolls:5*round}],[16000,{wishStones:1}],[20000,{tokens:round<=2?1:2}]
    ];
    if(round===6)return [[10000,{keys:2,gold:4000}],[20000,{tokens:1,wishStones:3,scrolls:20}]];
    return [[10000,{gold:5000,scrolls:10}]];
  }
  const roundStart=round=>Math.min(6,round-1)*20000+Math.max(0,round-7)*10000;
  function chests(s){
    const progress=s.points-roundStart(s.round);
    return chestRows(s.round).map(([goal,reward],i)=>{
      const claimed=!!(s.chestMask&(1<<i));
      return {goal,reward,claimed,ready:!claimed&&progress>=goal};
    });
  }
  const prizes=[
    [1,1,{tokens:10,gems:1500}],[2,3,{tokens:6,gems:1000}],[4,10,{tokens:4,gems:600}],
    [11,20,{tokens:2,gems:300}],[21,50,{tokens:1,gems:100}]
  ].map(([min,max,reward])=>({min,max,reward}));
  // 單機對手採固定分數，瀏覽或重讀存檔不會重抽名次。
  const opponents=Array.from({length:49},(_,i)=>({
    name:['晨曦','夕照','霜月','晴空','漁火','海風','深藍'][i%7]+
      ['松鼠','赤狐','海獺','灰熊','白鯨','海鷗','飛魚'][Math.floor(i/7)],
    points:Math.ceil(5000*(1-i/50)**3)*50,me:false
  }));
  const ranking=s=>1+opponents.filter(x=>x.points>=s.points).length;
  const rankPrize=rank=>({rank,reward:prizes.find(p=>p.max>=rank).reward});
  const due=(s,now)=>s.points>0&&!s.ranked&&!s.pending&&now>=s.end-CLOSING;
  function fresh(d,now){
    const day=Math.floor(now/DAY),total=d.taskProgress?.total;
    return {season:1,end:(day+28)*DAY,day,days:1,base:{login:total?.login||0,hunt:total?.hunt||0,
      kills:d.kills||0,runs:d.runs||0},dice:20,tokens:0,points:0,pos:0,spent:0,mult:1,skip:false,
      pending:null,forced:'',round:1,chestMask:0,chain:0,ranked:false,mail:[],
      tasks:taskDefs.map(()=>0),packs:packs.map(()=>0),shop:goods.map(()=>0)};
  }
  function current(d,now){
    if(!d.island)return fresh(d,now);
    const s=copy(d.island),day=Math.floor(now/DAY);
    // 未結算的擲骰屬於原期，先履行已扣骰的獎勵，再進下一期。
    if(s.pending)return s;
    if(day>s.day){
      const newWeek=Math.floor((day+3)/7)>Math.floor((s.day+3)/7);
      s.packs=s.packs.map((used,i)=>newWeek||packs[i].period==='day'?0:used);
      s.day=day;
      s.days++;
    }
    if(now<s.end)return s;
    if(due(s,now))s.mail.push(ranking(s));
    const elapsed=1+Math.floor((now-s.end)/PERIOD);
    return {...fresh(d,now),season:s.season+elapsed,end:s.end+elapsed*PERIOD,
      dice:s.dice,tokens:s.tokens,mail:s.mail,packs:s.packs};
  }

  const nat=n=>Number.isSafeInteger(n)&&n>=0;
  const index=(n,rows)=>nat(n)&&n<rows.length;
  const counts=(a,rows,limit)=>Array.isArray(a)&&a.length===rows.length&&
    rows.every((row,i)=>nat(a[i])&&a[i]<=limit(row));
  function validPending(s){
    const p=s.pending;
    if(p===null)return true;
    if(!p||!['move','wheel'].includes(p.phase)||!index(p.from,board)||!index(p.to,board)||
      p.type!==board[p.to].type||!Array.isArray(p.dice)||p.dice.length!==2||
      !p.dice.every(x=>nat(x)&&x>=1&&x<=6)||!nat(p.steps)||p.steps<2||p.steps>25||
      (p.from+p.steps)%board.length!==p.to||!multipliers.some(([v])=>v===p.mult)||
      s.pos!==(p.phase==='move'?p.from:p.to))return false;
    if(!wheelTypes.includes(p.type))return p.phase==='move'&&p.steps===p.dice[0]+p.dice[1];
    if(!index(p.index,wheels[p.type]))return false;
    if(p.type!=='score')return p.boostIndex===-1;
    if(p.boostSize===undefined)return nat(p.boostIndex)&&p.boostIndex<3;
    return p.boostSize===wheels.boost.length&&index(p.boostIndex,wheels.boost);
  }
  function valid(s){
    if(s===undefined)return true;
    if(!s||!['season','end','day','days','dice','tokens','points','spent','round','chestMask','chain'].every(k=>nat(s[k]))||
      s.season<1||s.round<1||s.days<1||s.end<=s.day*DAY||s.end%DAY!==0||
      !s.base||!['kills','runs','login','hunt'].every(k=>nat(s.base[k]))||
      !index(s.pos,board)||!multipliers.some(([v])=>v===s.mult)||
      typeof s.skip!=='boolean'||(s.skip&&s.points<SKIP)||typeof s.ranked!=='boolean'||
      ![...wheelTypes,''].includes(s.forced)||!validPending(s))return false;
    const rows=chestRows(s.round),progress=s.points-roundStart(s.round);
    return progress>=0&&s.chestMask<(1<<rows.length)-1&&
      rows.every(([goal],i)=>!(s.chestMask&(1<<i))||progress>=goal)&&
      s.chain<=CHAIN_LENGTH&&(!s.chain||chainStep(s.chain-1).goal<=s.points)&&
      counts(s.tasks,taskDefs,x=>x[2].length)&&counts(s.packs,packs,x=>x.limit)&&counts(s.shop,goods,x=>x.limit)&&
      Array.isArray(s.mail)&&s.mail.every(rank=>nat(rank)&&rank>=1&&rank<=50);
  }
  const visiblePending=p=>p&&({phase:p.phase,from:p.from,to:p.to,dice:[...p.dice],steps:p.steps,mult:p.mult,type:p.type});
  function create(platform){
    const {data,clock,random}=platform;
    function view(){
      const now=clock.now(),s=current(data,now);
      const {season,end,dice,tokens,points,pos,spent,mult,skip,forced,round}=s;
      const remaining=Math.max(0,end-now),closing=s.ranked||remaining<=CLOSING,rank=ranking(s);
      const ranks=[...opponents];
      ranks.splice(rank-1,0,{name:'我',points,me:true});
      const chain=Array.from({length:Math.min(CHAIN_LENGTH,Math.max(6,s.chain+1))},(_,i)=>{
        const row=chainStep(i);
        return {...row,claimed:i<s.chain,ready:i===s.chain&&points>=row.goal};
      });
      return copy({season,end,remaining,closing,dice,tokens,points,pos,spent,mult,skip,canSkip:points>=SKIP,
        mults:multipliers.map(([value,need])=>({value,need,enabled:dice>=need})),
        board,pending:visiblePending(s.pending),forced,wheels:{...wheels,boost:boostSlots(s.pending)},
        round,roundPoints:points-roundStart(round),
        roundGoal:chestRows(round).at(-1)[0],chests:chests(s),tasks:tasks(s,data),chain,
        shop:goods.map((x,i)=>({...x,left:x.limit-s.shop[i]})),
        packs:packs.map((x,i)=>({...x,left:x.limit-s.packs[i]})),
        rank,ranks:ranks.map((x,i)=>({...x,rank:i+1})),prizes,
        rankReward:s.mail.length?rankPrize(s.mail[0]):due(s,now)?rankPrize(rank):null});
    }
    function act(action,n=0,qty=1){
      const now=clock.now(),s=current(data,now),p=s.pending;
      const error=error=>({ok:false,error});
      if(p&&!['enter','settle','spin'].includes(action))return error('請先完成本次探寶');
      if(!p&&Math.floor(now/DAY)<s.day)return error('請確認裝置日期');
      if(!p&&(s.ranked||now>=s.end-CLOSING)&&['roll','mult','skip','qaPoints'].includes(action))return error('本期已停止擲骰');
      const delta={},result={ok:true};
      let reward=null;
      switch(action){
        case 'enter':break;
        case 'mult':
          if(!multipliers.some(([v,min])=>v===n&&s.dice>=min))return error('持有骰子不足');
          s.mult=n;
          break;
        case 'skip':
          if(s.points<SKIP)return error('累計 20,000 積分後開啟');
          s.skip=!s.skip;
          break;
        case 'roll':{
          if(s.dice<s.mult)return error('骰子不足');
          const dice=[1+Math.floor(random()*6),1+Math.floor(random()*6)];
          let steps=dice[0]+dice[1];
          if(s.forced){
            steps=2;
            while(board[(s.pos+steps)%board.length].type!==s.forced)steps++;
            s.forced='';
          }
          const to=(s.pos+steps)%board.length,type=board[to].type;
          // 一次存下扣款、落點與轉盤結果，動畫中斷也只能領這一次的獎。
          const next={phase:'move',from:s.pos,to,dice,steps,mult:s.mult,type};
          if(wheelTypes.includes(type)){
            next.index=draw(wheels[type],random);
            next.boostIndex=type==='score'?draw(wheels.boost,random):-1;
            if(type==='score')next.boostSize=wheels.boost.length;
          }
          s.pending=next;
          s.dice-=s.mult;
          s.spent+=s.mult;
          if(!multipliers.some(([v,min])=>v===s.mult&&s.dice>=min))s.mult=1;
          result.pending=visiblePending(next);
          break;
        }
        case 'settle':
          if(p?.phase!=='move')return error('目前沒有待結算的移動');
          s.pos=p.to;
          if(wheelTypes.includes(p.type)){
            p.phase='wheel';
            result.pending=visiblePending(p);
          }else{
            reward=times(board[p.to].reward,p.mult);
            s.pending=null;
          }
          break;
        case 'spin':{
          if(p?.phase!=='wheel')return error('目前沒有待轉的轉盤');
          const {index,boostIndex,type,mult}=p;
          const boost=type==='score'?boostSlots(p)[boostIndex].value:1;
          Object.assign(result,{index,boostIndex,boost});
          reward=times(wheels[type][index].reward,mult*boost);
          s.pending=null;
          break;
        }
        case 'chest':{
          const rows=chests(s);
          if(!index(n,rows)||!rows[n].ready)return error('寶箱尚未達標或已領取');
          reward=rows[n].reward;
          s.chestMask|=1<<n;
          if(s.chestMask===(1<<rows.length)-1){
            s.round++;
            s.chestMask=0;
          }
          break;
        }
        case 'task':{
          const rows=tasks(s,data);
          if(!index(n,rows)||!rows[n].ready)return error('任務尚未完成或已領取');
          reward=rows[n].reward;
          s.tasks[n]++;
          break;
        }
        case 'shop':{
          if(!index(n,goods)||!nat(qty)||qty<1)return error('請選擇兌換數量');
          const item=goods[n];
          if(s.points<item.goal)return error('本期積分不足');
          if(qty>item.limit-s.shop[n])return error('已超過本期限量');
          if(s.tokens<item.price*qty)return error('寶藏幣不足');
          s.tokens-=item.price*qty;
          s.shop[n]+=qty;
          reward=times(item.reward,qty);
          break;
        }
        case 'pack':{
          if(!index(n,packs)||s.packs[n]>=packs[n].limit)return error('已達領取上限');
          const item=packs[n];
          if(item.cost==='gems')delta.gems=-item.price;
          s.packs[n]++;
          reward=item.reward;
          break;
        }
        case 'chain':{
          if(n!==s.chain||n>=CHAIN_LENGTH)return error('請依序領取贈禮');
          const step=chainStep(n);
          if(s.points<step.goal)return error('本期積分不足');
          if(step.price)delta.gems=-step.price;
          reward=step.reward;
          s.chain++;
          break;
        }
        case 'rank':
          if(s.mail.length)reward=rankPrize(s.mail.shift()).reward;
          else if(due(s,now)){
            reward=rankPrize(ranking(s)).reward;
            s.ranked=true;
          }else return error('目前沒有可領的排行獎勵');
          break;
        case 'qaWheel':
          if(![...wheelTypes,''].includes(n))return error('請選擇轉盤');
          s.forced=n;
          break;
        case 'qaDice':case 'qaPoints':case 'qaTokens':
          if(!nat(n)||!n||n>10000000)return error('請輸入有效數量');
          reward={[{qaDice:'dice',qaPoints:'points',qaTokens:'tokens'}[action]]:n};
          break;
        default:return error('未知的探寶操作');
      }
      if(reward){
        result.reward={...reward};
        for(const [key,value] of Object.entries(reward)){
          if(['points','tokens','dice'].includes(key))s[key]+=value;
          else delta[key]=(delta[key]||0)+value;
        }
      }
      if(delta.gems<0&&data.gems+delta.gems<0)return error('鑽石不足');
      if(!valid(s)||!platform.transact(delta,{mutate:d=>{
        // 主程式可能在這次交易才記錄今天登入，首日只算一次。
        if(d.island?.season!==s.season)s.base.login=d.taskProgress?.total?.login||0;
        d.island=s;
      }}))return error('存檔未成功，請重新開啟活動');
      return result;
    }
    return Object.freeze({view,act});
  }
  return Object.freeze({create,valid});
})();
