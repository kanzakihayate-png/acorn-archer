// 聖物祈願。呼叫端在同一份交易草稿扣祈願幣，這裡只發獎和推進兩條保障。
(() => {
  'use strict';

  // 系統規格 09、20261218-draw/機率組、逐件對位、祈願對照。
  // 箱 4 的六組合計 10000。組內各件等權，逐件值跨組加總 10003，不能拿來當分母。
  const myth=Object.freeze([65010,65011,65012,65013,65014]);
  const legend=Object.freeze([65001,65002,65003,65004,65005,65006,65007,65008,65009]);
  const epic=Object.freeze([64001,64002,64003,64004,64005,64006,64007]);
  const rare=Object.freeze([63001,63002,63003,63004,63005]);
  function group(id,grade,name,weight,ids,whole=true){
    return Object.freeze({id,grade,name,weight,rate:weight/100,ids,whole});
  }
  const groups=Object.freeze([
    group(10,6,'神話聖物',10,myth),
    group(11,5,'傳說聖物',100,legend),
    group(12,4,'史詩聖物',900,epic),
    group(13,3,'稀有聖物',1800,rare),
    group(14,4,'史詩聖物碎片＋隨機資源',2400,epic,false),
    group(15,3,'稀有聖物碎片＋隨機資源',4790,rare,false)
  ]);

  // 掉落逐項 Item_drop 5002 的六個末值與上述機率等比。兩個碎片包的內容另見
  // 20261218-core/道具索引 Item_Item 20005、20006，分別連至 5007、5008，均另連 5006。
  // 5007/5008 每件各有 1、2、3 片，末值 3、2、1。各件分布相同，可拆成等機率選件再選數量。
  // 5006 的六種卷軸在橡果共用 scrolls，保留原道具號供結算核對。
  const extras=[
    [1,1800,6,'gold'],[1,1200,12,'gold'],[1,600,12,'gold'],
    ...[[10,1],[8,1],[6,2],[4,2]].flatMap(([amount,weight])=>
      [105,106,107,108,109,110].map(item=>[item,amount,weight,'scrolls'])),
    [111,1,6,'dewKeys'],[112,1,6,'duskKeys']
  ].map(([item,amount,weight,field])=>({item,amount,weight,field}));
  function roll(rng){
    const value=rng();
    if(!Number.isFinite(value)||value<0||value>=1)throw new RangeError('無效的祈願亂數');
    return value;
  }
  function pick(pool,rng){
    const total=pool.reduce((sum,row)=>sum+row.weight,0);
    const value=roll(rng);
    let sum=0;
    return pool.find(row=>value<(sum+=row.weight)/total);
  }

  // 20261218-draw/保底、保底路徑，規則 4、5。存連續未中該組的次數，舊檔於首抽才建欄。
  const EPIC=20,LEGEND=100;
  const count=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<max;
  function valid(data){
    if(!data||typeof data!=='object'||Array.isArray(data))return false;
    const state=data.relicWish;
    if(state===undefined)return true;
    return !!state&&typeof state==='object'&&!Array.isArray(state)&&
      count(state.epic,EPIC)&&count(state.legend,LEGEND)&&
      !(state.epic===EPIC-1&&state.legend===LEGEND-1);
  }
  function remaining(data){
    if(!valid(data))throw new RangeError('無效的祈願保障計數');
    return {epic:EPIC-(data.relicWish?.epic??0),legend:LEGEND-(data.relicWish?.legend??0)};
  }
  function draw(data,rng){
    const left=remaining(data);
    // 計數重置與同抽到期沒有實機逐抽紀錄。本機按各自整件池重置，若兩者都剩兩抽，
    // 提前一抽兌現史詩，保留下一抽給傳說或神話，確保都在期限內且一抽一件。
    const guarantee=left.legend===1?'legend':
      left.epic===1||(left.epic===2&&left.legend===2)?'epic':null;
    // 5009 分支末值為 1:10，優先採用配表。繁中文案為 10% 和 90%，線上結果未驗。
    const selected=guarantee==='legend'?groups[roll(rng)<1/11?0:1]:
      guarantee==='epic'?groups[2]:pick(groups,rng);
    const {ids,whole,grade}=selected;
    const index=Math.floor(roll(rng)*ids.length),id=ids[index];
    const item=window.ACORN_TABLES.relics.items.find(row=>row.id===id);
    if(!item||item.grade!==grade||!Number.isSafeInteger(item.activate)||item.activate<1||
       (!whole&&item.shard!==(grade===4?606:601)+index))throw new Error('聖物祈願表對應錯誤 '+id);
    // 20261220-relics/聖物總表。整件以啟動所需的專屬碎片入帳，由玩家在圖鑑啟動。
    let amount=item.activate,extra=null,balance;
    if(!whole){
      const quantity=roll(rng);
      amount=quantity<3/6?1:quantity<5/6?2:3;
      const reward=pick(extras,rng);
      extra={item:reward.item,amount:reward.amount,field:reward.field};
      const before=data[extra.field]??0;
      balance=before+extra.amount;
      if(!Number.isSafeInteger(before)||before<0||!Number.isSafeInteger(balance))
        throw new RangeError('祈願附加資源數量異常');
    }
    if(!window.RelicMath.add(data,id,amount))throw new Error('聖物碎片入帳失敗 '+id);
    if(extra)data[extra.field]=balance;
    data.relicWish={
      epic:selected.id===12?0:EPIC-left.epic+1,
      legend:selected.id===10||selected.id===11?0:LEGEND-left.legend+1
    };
    return {id,amount,whole,grade,group:selected.id,guarantee,extra};
  }
  window.RelicWish=Object.freeze({groups,draw,remaining,valid});
})();
