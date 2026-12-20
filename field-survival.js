/* 戰役的魔藥、站立加成與瀕危效果。狀態使用局內秒數，續玩時沿用原冷卻與掉落位置。 */
'use strict';
window.Forest.makeFieldSurvival=function makeFieldSurvival(env){
  const {world,p,state:s,has,attack,hp,maxHp,hit,gain,random,dist,unit,puff,poisonMeteor}=env;
  const card=id=>window.Forest.cards.researchById.get(id);
  const params=id=>card(id).params;
  const frenzy='field10101',shield='field10102',blades='field10704',harvest='field101003';
  // Skill_Trigger 10105–10108 → Item_battle 105–108 → 101050–101080 的 StarType 1–4。
  // 10704 → Item_battle 104 → 107040 的五把飛劍。各道具保留時間取 Item_battle.p03。
  const potions={
    [frenzy]:{color:'#ff9243',life:15},[shield]:{color:'#50ddff',life:15},
    field10108:{color:'#b6ea58',life:20,type:'poison'},
    field10105:{color:'#ffdb40',life:20,type:'lightning'},
    field10106:{color:'#fc5244',life:20,type:'fire'},
    field10107:{color:'#79ebff',life:20,type:'ice'},
    [blades]:{color:'#53d6b0',life:20}
  };
  const potionIds=Object.keys(potions);
  const wind='field10635',boss='field10634',cookie='field10636',slayer='field10619',wound='field10622';
  const heart='field10649',heartHp='field10638',heartAttack='field10603',breeze='field10614';
  const stand='field10618',shelter='field10621',recovery='field10624',bandage='field10630',life='field10637';
  s.drops??=[];s.cooldowns??={};s.still??=0;s.timer??=0;s.time??=0;
  const epsilon=1e-8;
  function ready(id){return s.time+epsilon>=(s.cooldowns[id]||0)}
  function onGain(id){
    if(id===wind)env.applyStats({movePct:params(wind)['MoveSpeed%']});
    if(id===breeze)env.applyStats({movePct:params(breeze)['MoveSpeed%'],hastePct:params(breeze)['AttackSpeed%']});
    if(id===heart)env.applyStats({hpPct:params(heart)['HPMax%']});
  }
  // Skill_Trigger 10634 的 WaveType 2 只在首領進場時結算，讀回檢查點不再補血。
  function onBoss(){
    if(!has(boss)||hp()<=0||hp()>=maxHp())return;
    const amount=maxHp()-hp();
    gain(amount,boss);puff('ring',p.x,p.y,46,'#ffdf70',.45);
    puff('label',p.x,p.y-30,14,'#b4ffb2',.75,0,-30,'+'+amount);
  }
  function onHeart(){
    if(hp()<=0)return false;
    // Item_battle 1 的 2500 暫按萬分比，HeartHpAdd% 乘在本次回復量。
    const before=hp(),bonus=has(heart)?params(heart)['HeartHpAdd%']:0;
    // 滿血仍是一次拾取，照常判定心之戰士與幸運心，不產生虛假的治療量。
    if(before<maxHp())gain(maxHp()*.25*(1+bonus/100),has(heart)?heart:'heart');
    if(hp()>before)puff('label',p.x,p.y-28,12,'#9effbe',.55,0,-30,'+'+(hp()-before));
    // Skill_Trigger 10638/10604，p09 皆為 10，暫解為各自最多生效十次。
    function improve(id,key){
      if(!has(id)||(s.heartCounts?.[id]||0)>=10||!env.trigger(params(id).rate))return;
      s.heartCounts??={};s.heartCounts[id]=(s.heartCounts[id]||0)+1;
      env.applyStats({[key]:params(id)[key]});
      puff('label',p.x,p.y-(id===heartHp?46:64),12,'#ffde70',.72,0,-26,card(id).name);
    }
    improve(heartHp,'hpPct');
    improve(heartAttack,'atkPct');
    return true;
  }
  // Skill_Trigger 類型 2、TriggerNow=1。戰鬥啟動即判定，以後按週期重試，未掉落也要等下一次。
  function rollPotions(){
    const extra=has(harvest)?params(harvest):null;
    // AttributeString_string 47 預設 100 暫按一瓶。20112100 的同種容量 +1 可對 MapBuffCount。
    const limit=1+(extra?.MapBuffCount||0);
    for(const id of potionIds){
      if(!has(id)||!ready(id))continue;
      // 10105、10106、10107、10704 的 p04=2、p07≈0.1，與 10108 一致。
      const {rate,interval}=params(id);
      s.cooldowns[id]=s.time+interval;
      // 利刃魔藥的第二層暫按增加一次獨立判定，兩層共用同種容量。
      let room=limit-s.drops.filter(d=>d.id===id).length;
      const attempts=id===blades?env.count(id):1;
      for(let i=0;i<attempts&&room>0;i++){
        if(!env.trigger(rate+(extra?.MagicTriggerRate||0)))continue;
        const angle=random()*Math.PI*2;
        s.drops.push({id,x:Math.max(22,Math.min(338,p.x+Math.cos(angle)*unit*3)),
          y:Math.max(124,Math.min(540,p.y+Math.sin(angle)*unit*3)),
          expires:s.time+potions[id].life});
        room--;
      }
    }
  }
  function launch(id){
    const {type}=potions[id];
    if(type)poisonMeteor(id,type);
    if(id===blades)env.bladePotion();
  }
  function collect(drop,betweenWaves){
    const id=drop.id;
    if(id===frenzy)s.frenzyEnd=s.time+params(id).duration;
    if(id===shield){p.inv=Math.max(p.inv,params(id).duration);s.shieldEnd=s.time+params(id).duration}
    const {color,type}=potions[id];
    // 清場時照常拾取。攻擊型魔藥暫存至下波有目標才施放，避免空射或被換房清除。
    if(betweenWaves&&(type||id===blades))(s.pendingPotions??=[]).push(id);
    else launch(id);
    puff('ring',p.x,p.y,28,color,.32);
    puff('label',p.x,p.y-26,11,color,.65,0,-25,card(id).name);
  }
  // Buff_buff 16，每層 +10% 攻擊、持續三秒，上限五層。依最早到期的順序替換。
  function onKill(){
    if(!has(slayer)||hp()<=0)return;
    s.killEnds??=[];
    if(s.killEnds.length>=5)s.killEnds.shift();
    s.killEnds.push(s.time+params(slayer).duration);
  }
  function onHurt(){
    // Buff_buff 22，受傷後五秒內攻擊 +50%。stackingType=1 暫按重置時長。
    if(has(wound)&&hp()>0)s.woundEnd=s.time+params(wound).duration;
    if(has(shelter)&&ready(shelter)){
      const {duration,cooldown}=params(shelter);
      p.inv=Math.max(p.inv,duration);s.cooldowns[shelter]=s.time+cooldown;
      puff('ring',p.x,p.y,46,'#93edff',.45);
    }
    if(has(bandage)&&ready(bandage)){
      const {damagePct,cooldown}=params(bandage);
      s.cooldowns[bandage]=s.time+cooldown;
      for(const q of world.bullets)puff('spark',q.x,q.y,6,'#ffdf76',.24);
      world.bullets=[];
      for(const e of [...world.enemies])if(e.hp>0)hit(e,attack()*damagePct/100,bandage);
      puff('ring',p.x,p.y,410,'#ffc24b',.4);
    }
  }
  function revive(){
    if(!has(life)||s.revived||hp()>0)return false;
    s.revived=true;
    gain(maxHp()*card(life).stats.revivePct/100,life);
    puff('ring',p.x,p.y,88,'#fff483',.7);
    puff('label',p.x,p.y-44,15,'#ffeb88',1,0,-28,'復活');
    return true;
  }
  // Skill_Trigger 10635 → Weapon_Weapon 28 → Bullet_Bullet 28。
  // FollowEntity=1，半徑 1 在 0.6 秒內擴至 4。每個目標的最短受擊間隔約 0.05 秒。
  function windRing(){
    if(s.windStart==null)return null;
    const age=s.time-s.windStart;
    if(age>=1-epsilon)return null;
    return {age,radius:unit*(1+3*Math.min(1,age/.6))};
  }
  function pushWind(){
    if(ready(wind)){
      s.cooldowns[wind]=s.time+params(wind).interval;s.windStart=s.time;
    }
    const pulse=windRing();
    if(!pulse)return;
    for(const e of world.enemies){
      if(e.hp<=0||e.emerging>0||e.windNext>s.time+epsilon)continue;
      const distance=dist(e,p);
      if(distance>pulse.radius+e.r)continue;
      e.windNext=s.time+.05;
      hit(e,attack()*.1,wind);
      if(e.hp<=0||e.boss||e.moveTime>0||e.landing)continue;
      // 擊退力 8 對照主箭 10，沿用橡果的主箭標定與首領例外。
      const angle=Math.atan2(e.y-p.y,e.x-p.x),back=.5*unit*8/10;
      e.x=Math.max(20,Math.min(340,e.x+Math.cos(angle)*back));
      e.y=Math.max(113,Math.min(544,e.y+Math.sin(angle)*back));
    }
  }
  function pickup(betweenWaves=true){
    if(s.drops.length)s.drops=s.drops.filter(drop=>{
      if(drop.expires<=s.time)return false;
      if(dist(p,drop)>unit*1.3)return true;
      collect(drop,betweenWaves);return false;
    });
  }
  function tick(dt,moving){
    s.time+=dt;
    if(s.killEnds)while(s.killEnds[0]<=s.time+epsilon)s.killEnds.shift();
    if(has(wind))pushWind();
    if(has(stand))s.still=moving?0:Math.min(params(stand).limit,s.still+dt);
    if(s.pendingPotions?.length&&world.enemies.some(e=>e.hp>0&&!(e.emerging>0))){
      for(const id of s.pendingPotions.splice(0))launch(id);
    }
    pickup(false);
    rollPotions();
    if(!has(recovery))return;
    const {threshold,interval,healPct}=params(recovery);
    const missing=Math.round(maxHp()*threshold)-hp();
    if(missing<=0||hp()<=0){s.timer=0;return}
    s.timer+=dt;
    if(s.timer>=interval){
      s.timer-=interval;
      const amount=Math.min(missing,Math.max(1,Math.round(maxHp()*healPct/100)));
      gain(amount,recovery);
      puff('label',p.x,p.y-32,13,'#afff92',.7,0,-24,'+'+amount);
    }
  }
  function draw(c){
    const pulse=windRing();
    if(pulse){
      c.save();c.translate(p.x,p.y);c.globalAlpha*=Math.min(1,(1-pulse.age)*4);
      c.lineCap='round';
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+7*pulse.age,r=pulse.radius;
        c.beginPath();c.arc(0,0,r,a,a+1.03);c.strokeStyle='#32797099';c.lineWidth=4;c.stroke();
        c.strokeStyle='#b5ffdf';c.lineWidth=2;c.stroke();
        c.beginPath();c.arc(0,0,r*.75,a+.22,a+.88);c.strokeStyle='#f1ffcd';c.lineWidth=1.2;c.stroke();
      }
      c.restore();
    }
    for(const drop of s.drops){
      const {color,type}=potions[drop.id];
      c.save();c.translate(drop.x,drop.y+Math.sin(s.time*5)*1.6);
      // Item_battle.p04 的末三秒閃光，只改透明度，不改狀態與拾取半徑。
      if(drop.expires-s.time<3)c.globalAlpha*=.75+.25*Math.sin(s.time*12);
      c.lineWidth=1.6;c.strokeStyle='#462524';c.fillStyle='#fff8db';
      c.beginPath();c.arc(0,0,6,0,Math.PI*2);c.fill();c.stroke();
      c.fillRect(-2,-8,4,5);c.fillStyle=color;c.beginPath();c.arc(0,0,4.5,-.3,Math.PI+.3);c.fill();
      c.fillStyle='#7c481d';c.fillRect(-3,-9,6,2);c.fillStyle='#fff';c.fillRect(-3,-2,2,2);
      if(type||drop.id===blades){
        c.strokeStyle='#56352e';c.lineWidth=1.3;c.beginPath();
        if(drop.id===blades){
          c.moveTo(-2,2.5);c.lineTo(2.6,-2.5);c.moveTo(-2.4,-.5);c.lineTo(.5,2.4);
        }else if(type==='lightning'){
          c.moveTo(1.5,-3);c.lineTo(-1.5,.3);c.lineTo(1.5,.3);c.lineTo(-1.5,3);
        }else if(type==='ice'){
          for(let i=0;i<3;i++){c.moveTo(-3,0);c.lineTo(3,0);c.rotate(Math.PI/3)}
        }else if(type==='fire'){
          c.moveTo(-2,2);c.lineTo(0,-2.8);c.lineTo(2,2);c.closePath();
        }else c.arc(.5,.5,1.9,0,Math.PI*2);
        c.stroke();
      }
      c.restore();
    }
    if(s.killEnds?.length||s.woundEnd>s.time){
      c.save();c.translate(p.x,p.y+unit*1.35);
      if(s.woundEnd>s.time){
        c.fillStyle='#a22d27';c.fillRect(-11,3,22,2);
        c.fillStyle='#ffbb7e';c.fillRect(-11,3,22*(s.woundEnd-s.time)/params(wound).duration,2);
      }
      for(let n=0;n<(s.killEnds?.length||0);n++){
        c.fillStyle='#ffe177';c.strokeStyle='#723426';c.lineWidth=1;
        c.beginPath();c.arc(5*(n-(s.killEnds.length-1)*.5),0,2,0,Math.PI*2);c.fill();c.stroke();
      }
      c.restore();
    }
    if(s.time<s.frenzyEnd||p.inv>0&&s.time<s.shieldEnd){
      c.strokeStyle=s.time<s.frenzyEnd?'#ffb752':'#81efff';c.lineWidth=2;
      c.beginPath();c.arc(p.x,p.y,unit*1.5,s.time*4,s.time*4+4.7);c.stroke();
    }
  }
  // StopTimeLimit 限制十層，研究尚未取得每層間隔，暫按站定一秒疊一層。
  const stack=key=>has(stand)?Math.floor(s.still)*card(stand).stats[key]:0;
  const bonus=key=>s.time<s.frenzyEnd?params(frenzy)[key]:0;
  return {onGain,onHurt,onKill,onHeart,onBoss,revive,tick,draw,pickup,
    onWave(isBoss){s.still=0;delete s.windStart;if(env.room)s.drops=[];if(isBoss)onBoss()},
    resetStanding(){s.still=0},
    attackScale:()=>1+stack('stopAttack')+(s.killEnds?.length?s.killEnds.length*params(slayer).atkPct/100:0)
      +(s.woundEnd>s.time?params(wound).atkPct/100:0),
    hasteScale:()=>1+stack('stopSpeed')+bonus('hastePct')/100,
    dodgePct:()=>has(cookie)?params(cookie)['Miss%']:0,
    luckPct:()=>has(cookie)?params(cookie)['Lucky%']:0,
    bossScale:()=>has(boss)?1+params(boss).BossHurtAdd:1,
    critPct:()=>bonus('critPct')};
};
