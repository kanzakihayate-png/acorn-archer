// 這批 NPC 只供本機排行榜展示。列序是模擬上榜順序，不參與玩家存檔、資源與戰鬥。
'use strict';
window.createRankings=function({data,I,B,btn,dialog,clock,fmt,lv},heroName){
  const {campaign,challenges:{tower}}=ACORN_TABLES;
  const tabs=[
    ['main','主線','最高通關','主線排行'],
    ['hard','困難','最高通關','困難排行'],
    ['tower','通天塔','最高樓層','通天塔排行'],
    ['power','戰力','個人戰力','個人戰力'],
    ['guild','公會','公會戰力','公會戰力'],
    ['charm','魅力','個人魅力','魅力排行']
  ];
  // 暱稱、肖像、等級、主線章、困難章、通天塔層、戰力、公會戰力、魅力、公會名稱。
  const sample=[
    ['松露隊長','ember',24,3,2,5,23560,185630,3140,'橡木守衛'],
    ['星夜羽','skylark',21,2,2,6,18650,262540,3820,'星羽旅團'],
    ['月光糰子','luna',26,3,3,6,26170,219400,3690,'月光同盟'],
    ['可可','biscuit',19,2,1,4,13710,124820,1490,'可可工坊'],
    ['琥珀','acorn',16,2,2,5,10320,105200,1970,'琥珀樹屋'],
    ['小雨燕','skylark',15,2,1,4,9420,143610,2090,'雨燕小隊'],
    ['紅毛球','ember',17,2,1,3,11540,159760,1360,'楓林獵團'],
    ['雪糕','luna',13,2,1,4,8900,98200,1250,'雪嶺行會'],
    ['晚風','leaf',11,1,1,2,6250,92680,1030,'晚風林場'],
    ['榛果拿鐵','biscuit',12,2,1,3,7710,87760,1740,'榛果小舖'],
    ['金麥','acorn',10,1,1,3,5820,83600,910,'金麥農莊'],
    ['糖霜','luna',8,1,0,2,4960,64200,1260,'糖霜山谷'],
    ['刺栗','ember',9,1,1,2,5260,71350,820,'刺栗堡壘'],
    ['南飛','skylark',6,1,0,1,3720,51630,610,'南風郵局'],
    ['抹茶','leaf',5,1,0,1,3510,42810,580,'抹茶山莊']
  ].map(([name,icon,level,main,hard,tower,power,guild,charm,clan],order)=>({
    name,icon,level,clan,order,scores:[main,hard,tower,power,guild,charm]
  }));
  // 模擬最佳紀錄，依章或樓層指定 NPC 在上表中的索引和秒數。
  const records=[
    [[5,88],[1,112],[2,132]],
    [[4,106],[0,126],[2,154]],
    [[3,23],[0,28],[5,32],[2,34],[1,36],[2,43]]
  ];
  let active=0,scrollTop=0,close='home';
  const player=()=>({name:heroName(),level:lv(),me:true,order:sample.length});
  const count=()=>active===2?tower.limit:campaign.stages.length;
  const key=n=>n+(active===0?'N':'H');
  const cleared=n=>active===2?Number.isFinite(data.belfry.best[n-1]):data.clears.includes(key(n));
  function highest(){
    if(active===2)return Math.min(count(),data.belfry.best.length);
    if(active<3)for(let n=count();n>0;n--)if(cleared(n))return n;
    return 0;
  }
  const scoreText=n=>active<3?'第 '+n+(active===2?' 層':' 章'):fmt(n);
  const nick=p=>active===4?p.clan:p.name;
  const avatar=p=>`<span class="rankAvatar ${p.me?'rankFox':'rank-'+p.icon}">${p.me?'':I(p.icon)}</span>`;
  const meta=p=>`data-place="${p.place}" data-score="${p.score}"`;
  const place=p=>`<span class="rankPlace">${p.place||'—'}</span>`;
  function winner(p){
    return `<div class="rankWinner${p.me?' isMe':''}" ${meta(p)}>
      ${p.place===1?'<span class="rankCrown"></span>':''}${avatar(p)}
      <div class="rankPlinth">${place(p)}<b class="rankName">${nick(p)}</b>
      <strong class="rankScore">${scoreText(p.score)}</strong></div></div>`;
  }
  function row(p,self=false){
    const guild=active===4;
    const label=self?(guild?'我的公會':'我的排名'):guild?'公會':'Lv. '+p.level;
    const score=p.place?scoreText(p.score):guild?'未加入公會':'未上榜';
    return `<div class="${self?'rankSelf':'rankRow'+(p.me?' isMe':'')}" ${meta(p)}>
      ${place(p)}${avatar(p)}<div class="rankName"><small>${label}</small>${self?p.name:nick(p)}</div>
      <strong class="rankScore">${score}</strong></div>`;
  }
  function open(index,back){
    close=back;
    show(index);
  }
  function show(index,offset=0){
    if(!Number.isInteger(index)||!tabs[index])return;
    active=index;
    const [id,,metric,title]=tabs[index],mine={...player(),score:highest(),place:0};
    const list=sample.map(p=>({...p,score:p.scores[index]})).filter(p=>p.score>0);
    if(mine.score)list.push(mine);
    list.sort((a,b)=>b.score-a.score||a.order-b.order);
    list.forEach((p,i)=>p.place=i+1);
    dialog('rank-'+id,'排行榜',`
      <div class="rankTools">${B('rankInfo','?','round rankHelp','排行說明')}
        <span>${index===4?'鄰服':'本服'} · NPC 模擬</span>
        ${index<3?B('rankProgress',I('scroll')+'通關紀錄','rankBook'):'<b>'+title+'</b>'}</div>
      <div class="rankPodium">${list.slice(0,3).map(winner).join('')}</div>
      <div class="rankLabels"><span>名次</span><span>${index===4?'公會':'冒險者'}</span><span>${metric}</span></div>
      <div class="rankList" tabindex="0" aria-label="${title}" data-scroll>${list.slice(3).map(p=>row(p)).join('')}</div>
      ${row(mine,true)}
      <div class="rankTabs">${tabs.map(([,label,,name],i)=>B('rankTab:'+i,label,i===index?'selected':'',name,i===index)).join('')}</div>`,
      {icon:'trophy',cls:'rankBoard',close});
    const sheet=document.querySelector('#overlay .rankBoard');
    sheet.querySelector('.rankList').scrollTop=offset;
    sheet.querySelector('.rankList').focus({preventScroll:true});
  }
  function detail(id,title,html,cls){
    const list=document.querySelector('#overlay .rankList');
    if(list)scrollTop=list.scrollTop;
    dialog(id,title,html+btn('rankBack','返回排行榜','green'),{close:'rankBack',cls,icon:'scroll'});
    document.querySelector('#overlay .cross').focus({preventScroll:true});
  }
  function rankProgress(start){
    if(active>=3)return;
    const byFloor=active===2,size=byFloor?tower.groupSize:count();
    const index=Number.isInteger(start)&&start>=1&&start<=count()?start:Math.max(1,highest());
    const offset=byFloor?Math.floor((index-1)/size)*size:0;
    const last=Math.min(count(),offset+size);
    const pager=byFloor?`<div class="rankTowerNav">
      ${B('rankProgress:'+offset,I('arrow'),'round towerPrev','上一組',offset===0)}
      <b>第 ${offset+1}～${last} 層</b>
      ${B('rankProgress:'+(last+1),I('arrow'),'round','下一組',last===count())}</div>`:'';
    const cards=Array.from({length:last-offset},(_,j)=>{
      const i=offset+j,n=i+1,title=byFloor?'':campaign.stages[i].name;
      const first=sample.find(p=>p.scores[active]>=n)||(byFloor&&cleared(n)?player():null);
      const [who,time]=records[active][i]||[];
      const best=active===2?data.belfry.best[i]:data.best[key(n)];
      const me=cleared(n)&&Number.isFinite(best)&&best>=0&&(time==null||best<time);
      const fast=me?player():sample[who];
      return `<div class="rankMilestone"><b>${scoreText(n)}　${title}</b>
        <div><span>最早通關</span>${first?avatar(first)+first.name:'尚無紀錄'}</div>
        <div><span>最快通關</span>${fast?avatar(fast)+fast.name+(me?'（我）':''):'尚無紀錄'}
        ${fast?'<strong>'+clock(me?best:time)+'</strong>':''}</div></div>`;
    });
    detail('rank-progress',tabs[active][1]+'通關紀錄',
      '<small>本服模擬紀錄 · 不發放獎勵</small>'+pager+'<div class="rankHistory" tabindex="0" data-scroll>'+cards.join('')+'</div>','rankProgressSheet');
  }
  function rankInfo(){
    detail('rank-rules','排行說明',`<div class="rankGuide">
      <b>主線、困難與通天塔</b><p>依最高通關章節或樓層排行。相同進度由先上榜者排前，通關用時只計入最快紀錄。</p>
      <b>我的排名</b><p>通關後再開啟就能看到新名次。榜上的 NPC 已先上榜，名字與成績均為模擬資料。</p>
      <b>戰力、魅力與公會</b><p>這三榜僅展示 NPC。公會榜比較鄰近伺服器的公會總戰力，其他榜只看本服。</p></div>`,'rankRules');
  }
  return {ranking:()=>open(0,'home'),towerRank:()=>open(2,'retower'),
    rankTab:show,rankInfo,rankProgress,rankBack:()=>show(active,scrollTop)};
};
