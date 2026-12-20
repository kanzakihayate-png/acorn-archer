// 符文商店 24～26。和主商店共用本機日曆、領取紀錄、錢包和禮包庫存。
'use strict';
window.createRunePackRules=function({data,taskEvent,addRune},platform){
  const {products,choices}=ACORN_RUNE_PACKS;
  const {clock}=platform;
  const prefix=(id,key)=>'shop:rune-'+id+':'+key+':';
  const error=message=>({ok:false,message,items:[]});
  function unavailable(day){
    if(platform.status!=='ok'||!OfferLedger.valid(data.offers)||!RuneInventory.valid(data))
      return '請重新載入存檔';
    if(!data.runeBag?.length)return '獲得第一枚符文後開放';
    if(data.huntDay>day||OfferLedger.state(data).last>OfferLedger.today(platform)||
      data.platformClaims.some(k=>k.startsWith('shop:')||/^topup:[^:]+:\d+:/.test(k)?
        k.slice(-10)>day:k.startsWith('exchange:')&&k.slice(9,19)>day))return '請確認裝置日期';
    return '';
  }
  function rows(period,now){
    const day=clock.day(now);
    const key=period==='week'?clock.week(now):period==='month'?day.slice(0,7):day;
    const reason=unavailable(day);
    return products.filter(p=>p.period===period).map(p=>{
      const start=prefix(p.id,key);
      const used=data.platformClaims.filter(k=>k.startsWith(start)).length;
      const taken=used>=p.limit,message=reason||(taken?(p.price?'已購買':'已領取'):'');
      return {...p,rewards:p.rewards.map(pair=>pair.slice()),key,taken,blocked:!!message,message};
    });
  }
  const list=period=>rows(period,clock.now());
  function buy(id,key,index=-1){
    const product=products.find(p=>p.id===id);
    if(!product)return error('找不到此禮包');
    const now=clock.now(),day=clock.day(now);
    const current=rows(product.period,now).find(p=>p.id===id);
    if(key!==current.key)return error('禮包已更新，請重新選擇');
    if(current.blocked)return error(current.message);
    const entries=[...product.rewards];
    if(product.choice){
      if(!Number.isInteger(index)||index<0||!choices[product.choice]?.[index])return error('請選擇一款符文');
      entries.push(choices[product.choice][index]);
    }else if(index!==-1)return error('此禮包不需自選');

    const delta={},goods=[],runes=[],items=new Map();
    const record=(item,n)=>items.set(item,(items.get(item)||0)+n);
    for(const [item,n] of entries){
      const wallet=OfferLedger.wallet[item];
      if(wallet)delta[wallet]=(delta[wallet]||0)+n;
      else if(item===5141||item>=310140&&item<340000)runes.push([item,n]);
      else goods.push([item,n]);
      if(item!==5141)record(item,n);
    }
    // 各檔每期限一次。跨分頁衝突或儲存失敗時，收據及所有獎勵一起作廢。
    const claimId=prefix(id,key)+'1:'+day;
    const ok=platform.transact(delta,{claimId,mutate:d=>{
      if(clock.day()!==day)return false;
      const ledger=OfferLedger.stamp(d,OfferLedger.today(platform));
      if(!OfferLedger.deposit(d,ledger,goods,taskEvent))return false;
      for(const [item,n] of runes){
        for(let i=0;i<n;i++){
          if(item===5141){
            const r=addRune(d,2,3,'pack');
            record(Number(r.id)+30,1);
          }else{
            // 同款符文用品級 10 的基底 ID，史詩 40 另記為背包品質 3。
            RuneInventory.receive(d,String(item-30),3,'pack');
          }
        }
      }
      if(product.price)taskEvent?.(d,'topup');
    }});
    if(!ok)return error('儲存失敗，未取得禮包');
    return {ok:true,message:product.price?'購買成功':'領取成功',items:[...items]};
  }
  return {list,buy};
};
