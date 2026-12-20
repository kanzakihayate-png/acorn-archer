// 海島探寶的次頁只組畫面。按鈕交由主頁路由，實際限購、扣費與發獎由規則層核對。
window.islandPanel = function islandPanel(name, n, qty, v, ui) {
  'use strict';
  const { I, button, loot, fmt, gemBalance } = ui;
  const page = (title, body, back) => ({title, html:`<div class="isP">${body}</div>`, back});
  const press = (action, text, disabled = false, extra = '', label = '') =>
    button(action, text, `isPButton ${extra}`, disabled, label);
  const amount = (icon, value) => `<span class="isPAmount">${I(icon)}${fmt(value)}</span>`;
  const tip = text => `<div class="isPTip">${text}</div>`;
  const banner = (left, right = '') => `<div class="isPBanner"><span>${left}</span>${right}</div>`;
  const heading = text => `<div class="isPHeading">${text}</div>`;
  const badge = (text, locked = false) =>
    `<span class="isPBadge${locked ? ' isPLocked' : ''}">${I(locked ? 'lock' : 'check')}${text}</span>`;
  const bar = (value, goal) =>
    `<span class="isPBar"><span style="width:${Math.min(100, 100 * value / goal)}%"></span></span>`;
  const progress = (value, goal) =>
    `<div class="isPProgress">${bar(value, goal)}${fmt(value)} / ${fmt(goal)}</div>`;
  const row = (label, content, action, state = '', icon = '') =>
    `<div class="isPRow ${state}">${icon ? `<span class="isPEmblem">${I(icon)}</span>` : ''}
      <div class="isPItem"><div class="isPName">${label}</div>${content}</div>${action}</div>`;
  const note = text => `<span class="isPNote">${text}</span>`;
  const busy = !!v.pending;

  if (name === 'rules') {
    const guide = (icon, title, text) =>
      `<div class="isPGuide">${I(icon)}<div><b>${title}</b>${text}</div></div>`;
    return page('探寶指南',
      guide('dice', '擲骰繞島', '點一下骰鈕，按雙骰點數總和前進。長按會自動擲骰和轉動轉盤。再點骰鈕或「停止自動」，領完這次獎勵就會停下。') +
      guide('points', '選擇倍率', '點骰鈕右側切換倍率。選 ×2 時，每次用 2 顆骰子，獎勵也加倍。各倍率需要持有的骰子數如下。' +
        `<div class="isPMults">${v.mults.map(m =>
          `<span class="${m.enabled ? 'isPReady' : ''}">×${m.value}${note(m.need ? fmt(m.need) : '起始')}</span>`
        ).join('')}</div>`) +
      guide('wheel', '幸運轉盤', '停在轉盤格即可轉動。積分轉盤先抽基礎積分，再轉一次決定加成倍率。') +
      guide('chest', '累積積分', '領完本輪寶箱，多出的積分會帶到下一輪。累計 20,000 分可跳過動畫。') +
      guide('tokens', '兌換寶藏', '從積分寶箱、排行獎勵或鑽石贈禮取得寶藏幣，到商店兌換道具。') +
      guide('trophy', '每期 28 天', '最後 10 分鐘停止擲骰，依排名領獎。積分為 0 不發獎。骰子和寶藏幣可留到下期。'));
  }

  if (name === 'tasks' || name === 'chests') {
    const chest = name === 'chests';
    const rows = chest ? v.chests : v.tasks;
    const head = chest
      ? banner(`第 ${fmt(v.round)} 輪`, amount('points', v.roundPoints)) + bar(v.roundPoints, v.roundGoal)
      : banner('持有骰子', amount('dice', v.dice));
    return page(chest ? '積分寶箱' : '海島任務', head + rows.map((item, index) => {
      const {goal, value, ready, claimed, reward} = item;
      const claim = press(`act:${chest ? 'chest' : 'task'}:${index}`, '領取', busy);
      return row(chest ? `${fmt(goal)} 分` : item.name,
        (!chest && !claimed ? progress(value, goal) : '') + loot(reward),
        claimed ? badge('已領') : ready ? claim : badge('未達成', true),
        claimed ? 'isPDone' : ready ? 'isPReady' : '',
        chest ? claimed ? 'openChest' : 'chest' : '');
    }).join(''));
  }

  if (name === 'rank' || name === 'prizes') {
    const prizes = name === 'prizes';
    const mine = v.points > 0 ? `第 ${v.rank} 名` : '未上榜';
    const header = banner(`我　${mine} ${amount('points', v.points)}`,
      prizes ? '' : press('page:prizes', '排名獎勵'));
    if (prizes) {
      return page('排名獎勵', header + tip('每期結算時依名次發獎，至少要有 1 分。') +
        v.prizes.map(({min, max, reward}) => {
          const current = v.points > 0 && v.rank >= min && v.rank <= max;
          const range = min === max ? min : `${min}～${max}`;
          return row(`第 ${range} 名`, loot(reward), current ? badge('目前') : '',
            current ? 'isPReady' : '', min <= 3 ? 'trophy' : '');
        }).join(''), 'page:rank');
    }
    const payout = v.rankReward;
    const reward = payout ? row(`結算獎勵 · 第 ${payout.rank} 名`, loot(payout.reward),
      press('act:rank', '領取', busy), 'isPReady') : '';
    const ranks = v.ranks.map(({rank, points, name, me}) => {
      const medal = rank <= 3 && points > 0;
      return `<div class="isPRank${me ? ' isPMine' : ''}">
        <span class="isPPlace${medal ? ' isPMedal' + rank : ''}">${medal ? I('trophy') : ''}${points ? rank : '–'}</span>
        <span class="isPPlayer">${me ? '我' : name}</span>${amount('points', points)}</div>`;
    }).join('');
    return page('積分排行', header + reward + `<div class="isPRanks">${ranks}</div>`);
  }

  if (name === 'shop' || name === 'quantity') {
    const maxBuy = item => Math.min(item.left, Math.floor(v.tokens / item.price));
    const wallet = banner(`持有 ${amount('tokens', v.tokens)}`, amount('points', v.points));
    const item = v.shop[n];
    if (name === 'quantity' && item && item.goal <= v.points && maxBuy(item) > 0) {
      const max = maxBuy(item);
      const count = Math.max(1, Math.min(max, Math.floor(qty) || 1));
      const cost = item.price * count;
      const total = Object.fromEntries(Object.entries(item.reward).map(([key,value]) => [key, value * count]));
      const step = (next, text, label) => press(`page:quantity:${n}:${next}`, text,
        next < 1 || next > max || next === count, 'isPStep', label);
      return page('確認兌換', wallet + heading(item.name) +
        `<div class="isPTotal">${loot(total)}</div>
         <div class="isPAdjust">${step(count - 1, '−', '減少一份')}<b>${fmt(count)}</b>
           ${step(count + 1, '＋', '增加一份')}${step(max, '最大', '兌換最大數量')}</div>` +
        tip(`還可兌換 ${fmt(item.left)} 份　兌換後剩 ${amount('tokens', v.tokens - cost)}`) +
        press(`act:shop:${n}:${count}`, `兌換 ${amount('tokens', cost)}`, busy, 'isPConfirm'), 'page:shop');
    }
    return page('兌換商店', wallet + v.shop.map((entry, index) => {
      const {name, goal, reward, left, limit, price} = entry;
      const locked = v.points < goal;
      const action = !left ? badge('售完') : locked ? badge(`${fmt(goal)} 分`, true)
        : press(`page:quantity:${index}:1`, amount('tokens', price), busy || !maxBuy(entry),
          '', `${name}，${fmt(price)} 寶藏幣`);
      const state = locked ? '達標後開放' : left && !maxBuy(entry) ? '寶藏幣不足' : `剩 ${left}/${limit}`;
      return row(name + note(state), loot(reward), action, left ? '' : 'isPDone');
    }).join(''));
  }

  // 付款頁借用數量欄區分來源，禮包為 1，鑽石贈禮為 2。
  const chain = name === 'chain' || (name === 'pay' && Number(qty) === 2);
  const costLabel = ({cost, price}) => {
    if (cost === 'ad') return I('play') + '模擬觀看';
    if (cost === 'twd') return `NT$ ${fmt(price)}`;
    return price ? amount('gem', price) : '免費領取';
  };
  const canPay = entry => entry.cost === 'twd' || entry.cost === 'ad' || gemBalance >= entry.price;
  const entry = (chain ? v.chain : v.packs)[n];
  const available = item => chain ? item.ready && !item.claimed : item.left > 0;
  if (name === 'pay' && entry && available(entry) && (entry.price || entry.cost === 'ad')) {
    const ad = entry.cost === 'ad', twd = entry.cost === 'twd';
    const description = ad ? '模擬觀看完成後即可獲得獎勵。'
      : twd ? '僅模擬購買，不會實際扣款。'
      : canPay(entry) ? `購買後剩餘 ${amount('gem', gemBalance - entry.price)}` : '鑽石不足';
    return page(ad ? '模擬觀看' : twd ? '模擬購買' : '確認花費',
      heading(chain ? `${fmt(entry.goal)} 分贈禮` : entry.name) +
      `<div class="isPTotal">${loot(entry.reward)}</div>` + tip(description) +
      press(`act:${chain ? 'chain' : 'pack'}:${n}`, (ad ? '' : '確認 ') + costLabel(entry),
        busy || !canPay(entry), 'isPConfirm'), chain ? 'page:chain' : 'page:packs');
  }

  const tabs = `<div class="isPTabs">${['活動禮包', '鑽石贈禮'].map((text, i) =>
    press(i ? 'page:chain' : 'page:packs', text, false, !!i === chain ? 'isPActive' : '')).join('')}</div>`;
  const balance = banner(`持有 ${amount('gem', gemBalance)}`, amount('points', v.points));
  const offer = (item, index) => {
    const {name, goal, reward, left, limit, price, cost} = item;
    const done = chain ? item.claimed : !left;
    const free = cost === 'free' || (chain && !price);
    const pay = free ? `act:${chain ? 'chain' : 'pack'}:${index}` : `page:pay:${index}:${chain ? 2 : 1}`;
    const label = chain ? `${fmt(goal)} 分` : name + note(`剩 ${left}/${limit}`);
    const action = done ? badge(chain ? '已領' : '售完')
      : !available(item) ? badge(v.points < goal ? '未達成' : '依序領取', true)
      : press(pay, costLabel(item), busy || !canPay(item), free ? 'isPFree' : '');
    const info = !done && available(item) && !canPay(item) ? note('鑽石不足') : '';
    return row(label + info, loot(reward), action, done ? 'isPDone' : free && available(item) ? 'isPReady' : '');
  };
  if (chain) {
    return page('鑽石贈禮', tabs + balance + tip('達到指定積分後，可依序領取或用鑽石購買。') +
      v.chain.map(offer).join(''));
  }
  const packs = period => v.packs.map((item, i) => item.period === period ? offer(item, i) : '').join('');
  return page('活動禮包', tabs + balance + tip('觀看廣告和台幣購買均為模擬，不會扣款。') +
    heading('每日禮包') + packs('day') + heading('每週禮包') + packs('week'));
};
