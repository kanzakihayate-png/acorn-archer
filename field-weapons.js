'use strict';

// 角色的武器效果。時間由 Arena 的戰鬥時鐘推進，繪圖不擲亂數、不消耗蓄力。
window.Forest.makeFieldWeapons=function makeFieldWeapons(env){
  const {world,p,has,count,state,unit,attack,hit,puff,nearest,random,dist}=env;
  const {PI,sin,cos,atan2,abs,min,max}=Math, tau=2*PI, epsilon=1e-8;
  const params=id=>window.Forest.cards.researchById.get(id).params;
  const valid=e=>e.hp>0&&!(e.emerging>0);
  const top=e=>e.y-(e.z||0);
  const angle=(a,b)=>atan2(top(b)-a.y,b.x-a.x);
  const autonomous=()=>has('field10201');
  function origin(){
    return autonomous()?{x:p.x+14*sin(world.t*2),y:p.y-31+3*cos(world.t*4)}:null;
  }
  function boost(key){
    let bonus=0;
    if(autonomous())bonus+=params('field10201')[key];
    if(has('field10202'))bonus+=params('field10202')[key];
    if(key==='AttackSpeed%'&&has('field10404'))bonus+=params('field10404')[key];
    return 1+bonus/100;
  }

  // Skill_Main 10401/10408.c10。連射在同一段 FireHoldTime 中追加一次完整齊射。
  // 排程只記局內時間和波次，延後射擊時重新找有效目標，重開不會保留失效的敵人物件。
  function onShot(){
    if(!has('field10401'))return;
    const multi=params('field10401');
    const bursts=state.bursts??=[];
    for(let i=1;i<=multi.FireCount;i++){
      bursts.push({wave:world.wave,at:world.t+i*multi.FireInterval,until:world.t+multi.FireHoldTime});
    }
  }
  function followUp(){
    const bursts=state.bursts;
    while(bursts?.length&&bursts[0].at<=world.t+epsilon){
      const {wave,until}=bursts.shift();
      if(world.wave!==wave||world.t>until+epsilon||!has('field10401'))continue;
      let target=null,best=Infinity;
      for(const e of world.enemies){
        if(!valid(e))continue;
        const distance=dist(p,e);
        if(distance<best){best=distance;target=e}
      }
      if(target)env.repeatShot(target);
    }
  }
  // 每枚主箭只在第一次有效碰撞分裂。ChangeSpeed 暫用原速百分點，RandomAngle 作整組偏角。
  function splitArrow(e,q){
    const split=params('field10408');
    q.didSplit=true;
    const base=q.a+(random()*2-1)*split.RandomAngle*PI/180;
    const stride=split.TotalAngle*PI/180/split.SplitCount;
    for(let i=0;i<split.SplitCount;i++){
      world.arrows.push({
        x:q.x,y:q.y,a:base+i*stride,life:q.life,speed:q.speed*(1+split.ChangeSpeed/100),
        power:q.power*(1+split.AttackPercent),scale:(q.scale??1)*split.ScalePercent,
        range:q.range,travelled:q.travelled,element:q.element,crit:q.crit,
        target:null,visited:[...q.visited,e],pierce:0,bounceCount:0,didSplit:true,weaponSource:'field10408'
      });
    }
    puff('ring',q.x,q.y,15,'#ffd56a',.18);
  }

  // Skill_Main 10404、10409、10202、10210。射程沿彈道累計，轉向後不重置。
  function tuneArrow(q){
    if(has('field10404')){
      const swift=params('field10404');
      q.power*=1+swift['BulletAttack%']/100;
      q.scale=1+swift['BulletScale%']/100;
      q.a+=(random()*2-1)*swift.BulletDeflectionAngle*PI/180;
    }
    if(has('field10409'))q.eject=count('field10409')*params('field10409').EjectCount;
    if(has('field10202'))q.range=params('field10202').BulletLifeRange*unit;
    if(has('field10210')||q.range)q.travelled=0;
    if(!q.element)q.element=has('field10504')?'lightning':has('field10501')?'poison':undefined;
    // Skill_Trigger 10509.c12、c16、c18：同一次觸發啟用翅膀與 Attack%=100。
    const wing=has('field10509')&&params('field10509');
    if(wing&&random()<wing.rate){
      q.wing=true;
      q.power*=1+wing.damagePct/100;
      q.weaponSource='field10509';
    }
  }
  function expired(q,travel){
    if(q.travelled===undefined)return false;
    q.travelled+=travel;
    return q.range!==undefined&&q.travelled>q.range+epsilon;
  }
  function arrowPower(e,q){
    if(!has('field10210'))return q.power;
    const far=params('field10210');
    return q.power*(1+min(far.BulletRangeAttackMax,(q.travelled??dist(p,e))/unit*far.BulletRangeAttack));
  }
  // Bullet 1.c31 WingShape、c32 WingCoordinate。沿箭軸旋轉雙翼，以左右鏡射矩形檢查圓形目標。
  function wingHit(q,e){
    if(!q.wing)return false;
    const u=unit*(q.scale??1),x=e.x-q.x,y=top(e)-q.y,dx=cos(q.a),dy=sin(q.a);
    const side=max(0,abs(abs(x*dy-y*dx)-.561*u)-.5*u);
    const forward=max(0,abs(x*dx+y*dy+.562*u)-.28999*u/2);
    return side*side+forward*forward<=e.r*e.r;
  }
  function onArrow(e,q){
    if(e.emerging>0)return false;
    if(q.wing)puff('star',q.x,q.y,7,'#ffda71',.26,0,-30);
    if(!q.didSplit&&has('field10408'))splitArrow(e,q);
    if(has('field10501'))element(e,'poison','field10501');
    if(has('field10504'))element(e,'lightning','field10504');
    if(!(q.eject>0))return false;
    let target=null,best=Infinity;
    for(const other of world.enemies){
      if(other===e||!valid(other)||q.visited.includes(other))continue;
      const distance=dist(e,other);
      if(distance<best){target=other;best=distance}
    }
    if(!target)return false;
    const eject=params('field10409');
    q.visited.push(e);q.eject--;q.a=angle(q,target);
    q.power*=1+eject.AttackPercent;q.speed*=1+eject.SpeedPercent;
    if(q.target)q.target=target;
    puff('ring',q.x,q.y,11,'#ffde69',.15);
    return true;
  }

  // 10501 → Buff_buff 2：附毒刷新時間，不疊層或重置已開始的計時。
  // 10504 → Weapon_Weapon 2017 → Bullet_Bullet 2017，主目標計入抽取上限。
  const poison=params('field10501'),lightning=params('field10504');
  // 120020 替換為 Weapon 2018，仍指向 Bullet 2017，額外雷傷採乘數層。
  function element(e,type,sourceId){
    if(type==='poison'&&valid(e)){
      if(!e.venom){
        e.venom={next:world.t+poison.interval};
        puff('ring',e.x,top(e),e.r+4,'#bbf857',.22);
      }
      e.venom.until=world.t+poison.duration;
      e.venom.source=sourceId;
    }else if(type==='lightning'&&!(e.emerging>0)&&world.t+epsilon>=(e.sparkAt??0)){
      e.sparkAt=world.t+lightning.TargetTriggerCd;
      const upgraded=has('field12002'),spec=upgraded?params('field12002'):lightning;
      const ratio=lightning.ratio*(upgraded?1+spec.ThunderHurtAdd:1);
      const pool=world.enemies.filter(other=>other!==e&&valid(other)&&dist(e,other)<=spec.Range*unit);
      const targets=[e];
      while(pool.length&&targets.length<spec.RandomCount){
        const n=pool.length===1?0:Math.floor(random()*pool.length);
        targets.push(pool.splice(n,1)[0]);
      }
      for(const other of targets){
        const x=e.x,y=top(e)-(other===e?2*unit:0);
        world.motes.push({kind:'arc',x,y,dx:other.x-x,dy:top(other)-y,vx:0,vy:0,life:.2,maxLife:.2});
        if(upgraded)puff('ring',other.x,top(other),other.r+5,'#a8eaff',.19);
        if(valid(other))hit(other,attack()*ratio,upgraded?'field12002':sourceId);
      }
    }
  }
  // 120040 把 Buff 4 換成 40。clearWeapon 4000 → Bullet 4000。
  // 採時間清除時在目標位置結算一次碎冰。start 為假代表仍在凍結間隔內，只結算冰傷。
  function enhancedFreeze(e,start=true){
    if(!has('field12004')||!valid(e))return false;
    const freeze=params('field12004');
    if(start){
      e.ice=freeze.duration;
      e.thawBurst=true;
      puff('ring',e.x,top(e),e.r*1.8,'#ccfaff',.2);
    }
    hit(e,attack()*freeze.damagePct/100,'field12004');
    return true;
  }
  function thaw(e){
    delete e.thawBurst;
    for(let i=0;i<6;i++){
      const a=tau*i/6;
      puff('spark',e.x,top(e),8,'#a4effc',.24,cos(a)*78,sin(a)*78);
    }
    for(const other of world.enemies){
      if(valid(other)&&dist(e,other)<=other.r+.2*unit)hit(other,attack(),'field12004');
    }
  }
  function venom(e){
    const v=e.venom;
    if(world.t>v.until+epsilon){delete e.venom;return}
    if(world.t+epsilon<v.next)return;
    v.next+=poison.interval;
    // PoisonHurtAdd 的疊法未實測，採加在毒傷倍率層。
    const bonus=has('field12003')?params('field12003').PoisonHurtAdd:0;
    hit(e,attack()*poison.ratio*(1+bonus),v.source);
    puff('dust',e.x,top(e),e.r,'#a8e941b8',.32,0,-24);
  }

  // 10302 → Skill_Ring 200、Buff_buff 1001。離開範圍即解除易傷。
  const aura=params('field10302'),radius=aura.radius*unit;
  const vulnerability=e=>has('field10302')&&dist(p,e)<=radius?1+aura.VulnerabilityPct/100:1;
  function corrode(e){
    if(dist(p,e)>radius||world.t+epsilon<(e.corrodeAt??0))return;
    e.corrodeAt=world.t+aura.Interval;
    hit(e,attack()*aura.Damage,'field10302');
    puff('spark',e.x,top(e),8,'#b9fa43',.22,0,-50);
  }
  // 10901 → 23、Consts_Const 57。沿實際移動軌跡留火，重疊足跡合併命中。
  const trail=state.trail??=[];
  const shoe=params('field10901'),footprint=shoe.radius*unit;
  function step(moving){
    while(trail.length&&trail[0].until<=world.t+epsilon)trail.shift();
    if(moving&&(!trail.length||dist(p,trail.at(-1))>=footprint)){
      trail.push({x:p.x,y:p.y,until:world.t+shoe.FireShoeExistTime});
    }
    for(const e of world.enemies){
      if(!valid(e)||world.t+epsilon<(e.trailAt??0))continue;
      if(!trail.some(mark=>dist(e,mark)<=e.r+footprint))continue;
      e.trailAt=world.t+shoe.interval;
      hit(e,attack()*shoe.ratio,'field10901');
      if(valid(e))env.element(e,'fire','field10901');
    }
  }

  // Skill_Trigger 10203/4/5 → Weapon 5/2/4 → Bullet 5/2/44。
  // HoldTime、ThroughCount、單段倍率採表。c07 作飛速、c25 作判定尺寸、
  // c03 作射線重擊間隔，站定蓄力與中斷重置為本機推算。C065、C067 有進度環與多枚飛環。
  const chargeTypes=[
    {id:'field10203',color:'#ffca43'},
    {id:'field10204',beam:true,color:'#58e4ea'},
    {id:'field10205',color:'#f59353'}
  ].map(spec=>({...spec,...params(spec.id)}));
  const charge=state.charge??={},active=state.active??=[];
  // 巨箭的蓄力是主武器的發射時鐘。由戰場共用射擊流程套用箭數、連射和命中能力。
  const giant=()=>has('field10205')?params('field10205'):null;
  function fire(spec,target){
    const start=origin()||p;
    const a=angle(start,target);
    active.push({id:spec.id,x:start.x,y:start.y,a,dx:cos(a),dy:sin(a),power:attack()*spec.ratio,
      left:spec.life,wait:0,visited:[]});
    puff('ring',start.x,start.y,14,spec.color,.17);
  }
  function advance(q,dt){
    const spec=chargeTypes.find(s=>s.id===q.id);
    q.left-=dt;
    const step=(spec.beam?spec.length:spec.speed*dt)*unit;
    if(!spec.beam||(q.wait-=dt)<=epsilon){
      if(spec.beam){q.wait+=spec.interval;q.visited.length=0}
      const hits=[];
      for(const e of world.enemies){
        if(!valid(e)||q.visited.includes(e.fieldVictim))continue;
        const x=e.x-q.x,y=top(e)-q.y,r=e.r+spec.radius*unit;
        const forward=x*q.dx+y*q.dy;
        const distance=forward<0?-forward:forward>step?forward-step:0;
        if(distance**2+(x*q.dy-y*q.dx)**2<=r*r)hits.push({e,forward});
      }
      hits.sort((a,b)=>a.forward-b.forward);
      for(const {e} of hits){
        if(q.visited.length>=spec.ThroughCount)break;
        // 只保存編號；存檔還原後亦能辨認已命中的敵人。
        if(e.fieldVictim===undefined)e.fieldVictim=state.serial=(state.serial||0)+1;
        q.visited.push(e.fieldVictim);
        hit(e,q.power,q.id);
      }
    }
    if(!spec.beam){
      q.x+=q.dx*step;q.y+=q.dy*step;
      if(q.visited.length>=spec.ThroughCount||q.x< -30||q.x>390||q.y<55||q.y>590)q.left=0;
    }
    return q.left>epsilon;
  }
  function tick(dt,moving){
    if(world.exitOpen||world.announcement>.36)return;
    followUp();
    if(has('field10901'))step(moving);
    for(const e of world.enemies){
      if(valid(e)&&e.thawBurst&&e.ice<=epsilon)thaw(e);
      if(valid(e)&&e.venom)venom(e);
      if(valid(e)&&has('field10302'))corrode(e);
    }
    for(const spec of chargeTypes){
      if(!has(spec.id))continue;
      const target=(!moving||autonomous())&&nearest(p);
      if(!target){charge[spec.id]=0;continue}
      const primary=spec.id==='field10205'&&env.chargedShot;
      charge[spec.id]=(charge[spec.id]||0)+dt*(primary?env.shotRate():1);
      if(charge[spec.id]+epsilon>=spec.HoldTime){
        charge[spec.id]=max(0,charge[spec.id]-spec.HoldTime);
        if(primary)env.chargedShot(target);
        else fire(spec,target);
      }
    }
    for(let i=active.length-1;i>=0;i--)if(!advance(active[i],dt))active.splice(i,1);
  }
  function clearTransient(){
    active.length=trail.length=0;
    if(state.bursts)state.bursts.length=0;
    for(const id of Object.keys(charge))delete charge[id];
  }

  function draw(c){
    const t=world.t;
    function stroke(color,width){
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    function arc(x,y,r,color,width,from=0,to=tau){
      c.beginPath();c.arc(x,y,r,from,to);stroke(color,width);
    }
    c.save();
    c.lineCap='round';
    // 光翼與碎片拖尾使用飛行中的箭本身，不因讀檔、檢視或畫面刷新再抽一次效果。
    for(const q of world.arrows||[]){
      if(!(q.wing||q.weaponSource==='field10408'))continue;
      c.save();c.translate(q.x,q.y);c.rotate(q.a);
      if(q.wing){
        const v=(q.scale??1)*(.92+.08*sin(30*t));
        c.scale(v,v);
        for(const side of [-1,1]){
          c.beginPath();c.moveTo(3,0);
          c.quadraticCurveTo(-3,side*10,-15,side*13);
          c.quadraticCurveTo(-13,side*8,-8,side*7);
          c.lineTo(-13,side*6);c.quadraticCurveTo(-10,side*2,3,0);
          c.fillStyle='#fffbdf';c.fill();stroke('#e9a62a',1.35);
        }
      }else{
        c.beginPath();c.moveTo(-14,0);c.lineTo(1,0);stroke('#ffc044a8',5);
      }
      c.restore();
    }
    for(const e of world.enemies)if(e.thawBurst&&e.ice>0&&valid(e)){
      const r=e.r+3;
      c.beginPath();
      for(let i=0;i<=6;i++){
        const a=(i/6-.25)*tau,x=e.x+r*cos(a),y=top(e)+r*sin(a);
        if(i===0)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.fillStyle='#84eaf640';c.fill();stroke('#d1fcff',1.5);
    }
    if(has('field10302')){
      arc(p.x,p.y,radius,'#82da742e',5);
      for(let i=0;i<6;i++){
        const a=i*tau/6-t*.5;
        arc(p.x,p.y,radius,'#d8fa86aa',1.5,a,a+.7);
      }
    }
    for(const m of trail){
      const k=min(1,max(0,m.until-t));
      const h=(5+sin(t*15+m.x)*2)*k;
      c.beginPath();c.moveTo(m.x-5*k,m.y);c.lineTo(m.x,m.y-h);c.lineTo(m.x+5*k,m.y);
      stroke('#f56e27b8',4*k);stroke('#ffe887',1.6*k);
    }
    for(const e of world.enemies)if(e.venom&&valid(e)){
      arc(e.x+e.r*.6,top(e)-e.r-3+sin(t*6),2.6,'#478340',3);
      arc(e.x+e.r*.6,top(e)-e.r-3+sin(t*6),1.8,'#d5ff7b',2);
    }
    const bow=origin();
    if(bow){
      const target=nearest(p);
      c.save();c.translate(bow.x,bow.y);c.rotate(target?angle(bow,target):p.aim);
      c.beginPath();c.moveTo(-4,-10);c.quadraticCurveTo(6,0,-4,10);
      stroke('#553517',4);stroke('#ffdf8a',2.3);
      c.beginPath();c.moveTo(-4,-10);c.lineTo(-8,0);c.lineTo(-4,10);stroke('#fff3ac',1);
      c.beginPath();c.moveTo(-8,0);c.lineTo(8,0);stroke('#73e1e7',2);
      c.restore();
    }
    let offset=0;
    for(const spec of chargeTypes){
      if(!(charge[spec.id]>0))continue;
      const x=p.x+20,y=p.y-15+offset;
      arc(x,y,4.5,'#3b251dd1',4);
      arc(x,y,4.5,spec.color,2,-PI/2,tau*charge[spec.id]/spec.HoldTime-PI/2);
      offset+=12;
    }
    for(const q of active){
      c.save();c.translate(q.x,q.y);c.rotate(q.a);
      if(q.id==='field10204'){
        c.beginPath();c.moveTo(0,0);c.lineTo(params(q.id).length*unit,0);
        stroke('#6bf4f650',12);stroke('#21bcc7',6);stroke('#eeffec',2.2);
      }else if(q.id==='field10203'){
        const r=unit*params(q.id).radius;
        arc(0,0,r,'#ff9b284d',8);arc(0,0,r,'#ffd152',3);
        for(let i=0;i<3;i++){
          const a=t*8+tau*i/3;
          arc(0,0,r-1.8,'#ffffdc',1.8,a,a+1.3);
        }
      }else{
        c.beginPath();c.moveTo(-30,0);c.lineTo(4,0);
        stroke('#ec793d88',10);stroke('#ffe175',4);
        c.beginPath();c.moveTo(-4,-7);c.lineTo(9,0);c.lineTo(-4,7);
        stroke('#72361c',5);stroke('#ffefd0',2.8);
      }
      c.restore();
    }
    c.restore();
  }
  return {tick,draw,onWave:clearTransient,onClear:clearTransient,onShot,enhancedFreeze,origin,autonomous,giant,attackScale:()=>boost('Attack%'),
    hasteScale:()=>boost('AttackSpeed%'),vulnerability,element,tuneArrow,arrowPower,expired,onArrow,wingHit};
};
