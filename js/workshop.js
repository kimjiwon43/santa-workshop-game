// implements SPEC-003 (체력 쓰러짐·휴식·쿠키·포장 미니게임) · SPEC-001 R-5~R-10 — 컨베이어 공방
const wDepth = y => 0.8 + (y - 400) / 400 * 0.3;
const BELT_PTS = [[100, 352], [150, 372], [230, 375], [290, 372], [330, 415], [430, 462], [530, 478], [610, 445], [700, 430], [745, 452], [795, 495], [870, 512], [950, 500], [1010, 482], [1050, 492], [1130, 512], [1210, 540], [1300, 552], [1370, 540]];
const PATH = { cum: [0] }; for (let i = 1; i < BELT_PTS.length; i++) PATH.cum.push(PATH.cum[i - 1] + Math.hypot(BELT_PTS[i][0] - BELT_PTS[i - 1][0], BELT_PTS[i][1] - BELT_PTS[i - 1][1])); PATH.len = PATH.cum[PATH.cum.length - 1];
function pathAt(d) { d = Math.max(0, Math.min(PATH.len, d)); let i = 1; while (i < PATH.cum.length - 1 && PATH.cum[i] < d) i++; const a = BELT_PTS[i - 1], b = BELT_PTS[i], f = (d - PATH.cum[i - 1]) / (PATH.cum[i] - PATH.cum[i - 1] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; }
function projectOnPath(x, y) { let best = 0, bd = 1e9; for (let d = 0; d <= PATH.len; d += 4) { const [px, py] = pathAt(d), e = Math.hypot(px - x, py - y); if (e < bd) { bd = e; best = d; } } return best; }
const STPOS = {
  wood: { table: [215, 335], belt: [235, 376], spot: [220, 470] }, sew: { table: [445, 385], belt: [440, 466], spot: [440, 575] }, mech: { table: [670, 385], belt: [690, 432], spot: [670, 545] },
  paint: { table: [900, 425], belt: [880, 512], spot: [905, 600] }, wrap: { table: [1100, 440], belt: [1110, 508], spot: [1105, 600] }, check: { table: [1290, 485], belt: [1290, 552], spot: [1285, 655] },
};
const BELT_SPEED = 85, GAP = 46, IDLE_SPOTS = [[330, 690], [450, 760], [590, 720], [730, 770], [850, 720], [990, 770]], REST = [[130, 720], [190, 770], [95, 790], [215, 705], [60, 740], [160, 820]];
const W = {};
const stationOf = o => D.recipes[o.gift].steps[o.step];
const arrived = c => { if (!c.at) return false; const sp = STPOS[c.at].spot; return Math.hypot(c.x - sp[0], c.y - sp[1]) < 8; };
const workerAt = key => { const e = W.staff.find(s => s.at === key && arrived(s) && !s.col && !(s.slack > 0)); if (e) return { kind: 'elf', w: e }; if (W.santa.at === key && arrived(W.santa)) return { kind: 'santa', w: W.santa }; return null; };
function efficiency(key) {
  const w = workerAt(key); if (!w) return 0; const E = D.efficiency; let e = w.kind === 'santa' ? E.santa : (w.w.job === key ? E.match : E.mismatch);
  if (w.kind === 'elf' && w.w.stamina < E.tiredBelow) e *= E.tired; if (W.buff > 0) e *= E.snack; if (W.cheer[key] > 0) e *= E.cheer; if (w.kind === 'elf') e *= 1 + D.wages.speed * wageOf(w.w.job); return e * perk().prod;
}
const wageOf = job => SAVE.wages[job] || 0;
const wrapReady = () => W.orders.filter(o => !o.done && o.state === 'working' && stationOf(o) === 'wrap' && !o.wrapQ);

SCENES.workshop = {
  enter() {
    for (const k in STPOS) STPOS[k].p = projectOnPath(...STPOS[k].belt);
    const taken = V.letters.filter(l => l.taken);
    W.orders = []; W.takenL = taken; W.prep = taken.length > 0; W.pick = {}; taken.forEach(l => W.pick[l.id] = l.tag ? l.wish : 'star');
    const lv = level(), P = perk(), jobs = Object.keys(D.stations).filter(j => D.staffUnlock[j] <= lv);
    W.staff = jobs.map((job, i) => ({ job, x: IDLE_SPOTS[i][0], y: IDLE_SPOTS[i][1], tx: null, ty: null, at: null, stamina: 1, morale: 1, slack: 0, slackAt: null, talkCd: 0, col: false, resting: false, face: 1, ph: Math.random() * 6 }));
    W.santa = { x: 770, y: 650, tx: null, ty: null, at: null, face: 1 };
    Object.assign(W, { hintedWrap: false, speed: 1, sel: null, buff: 0, snackCd: 0, cheer: {}, pile: 0, beltOff: 0, delivered: false, motes: [], cookies: P.cookies, cookieT: 0, wrapO: null, wsel: {}, wageOpen: false });
    for (let i = 0; i < 30; i++) W.motes.push({ x: Math.random() * BG_W, y: Math.random() * BG_H, v: 4 + Math.random() * 8, r: .8 + Math.random() * 1.6, ph: Math.random() * 6 });
    setUI(`${topbar(2)}
      <div id="orders" class="panel"><h3 class="gold" style="font-size:14px;margin-bottom:4px;display:flex;justify-content:space-between"><span>📋 오늘의 주문서</span><span id="doneCnt"></span></h3><div id="ordList"></div></div>
      <div id="wrapP" class="panel"></div>
      <div id="bar" class="panel"><div id="stat"></div><button class="btn" id="wrapBtn" data-act="wrapOpen">🎀 포장하기</button><button class="btn" id="cookie" data-act="cookie">🍪 쿠키 주기</button><button class="btn" id="talk" data-act="talk">💬 달래기</button><button class="btn" id="rest" data-act="rest">💤 쉬게 하기</button><button class="btn" id="snack" data-act="snack">🍪 간식 시간</button><button class="btn" id="wageB" data-act="wages">💰 월급</button><button class="btn" id="speed" data-act="speed">⏩ 속도 x1</button><button class="btn hot" id="deliver" data-act="deliver" disabled>🛷 배달 출발</button></div>
      <div id="hint" class="panel" style="bottom:88px">👆 <b>요정 클릭</b> → <b>작업대 클릭</b>: 배치<br>🎀 <b>포장 차례</b>가 오면 직접 포장해요<br>😴 체력(HP)이 0이면 쓰러져요: 쿠키·휴식!<br>😒 사기가 낮으면 태업해요: 달래기·월급!<br>🎅 빈 작업대: 산타가 직접 작업</div>`);
    const un = Object.keys(D.staffUnlock).filter(j => D.staffUnlock[j] > lv).map(j => `${D.stations[j].job}(Lv.${D.staffUnlock[j]})`);
    toast(un.length ? `🛠 요정을 눌러 작업대에 세워보세요. 아직 못 온 요정: ${un.join(', ')}` : '🛠 요정을 눌러 작업대에 세워보세요!', 3600);
    W.staff.filter(s => ['sew', 'wrap', 'wood'].includes(s.job)).forEach(s => this.assign(s, s.job, true));
    this.ui(); if (W.prep) actions.prepOpen();
  },
  assign(e, key, quiet) {
    if (e.col) { toast('😴 쓰러진 요정은 쉬어야 해요! 쿠키를 주거나 기다려요'); return false; }
    if (e.slack > 0) { toast('😒 태업 중이에요! 💬달래기나 🍪쿠키로 마음을 풀어줘요'); return false; }
    const prev = W.staff.find(s => s.at === key && s !== e); if (prev) this.sendIdle(prev);
    if (W.santa.at === key) { W.santa.at = null; W.santa.tx = 770; W.santa.ty = 650; }
    e.at = key; e.resting = false; [e.tx, e.ty] = STPOS[key].spot; if (quiet) return true;
    toast(e.job === key ? `${D.stations[e.job].job}가 ${D.stations[key].name}에 섰어요 — 전문 직군! 속도 x${D.efficiency.match}` : `${D.stations[e.job].job}가 ${D.stations[key].name}로 갔어요 — 직군이 달라 속도 x${D.efficiency.mismatch}`); return true;
  },
  sendIdle(e) { e.at = null; e.resting = false; const i = W.staff.indexOf(e); [e.tx, e.ty] = IDLE_SPOTS[i]; },
  sendRest(e) { e.at = null; e.resting = true; const i = W.staff.indexOf(e); [e.tx, e.ty] = REST[i]; },
  startSlack(s) { s.slackAt = s.at; s.slack = D.slack.duration[0] + Math.random() * (D.slack.duration[1] - D.slack.duration[0]); this.sendIdle(s); if (W.sel === s) W.sel = null; const lines = ['일하기 싫어요… 😒', '나 좀 쉴래요~ 😤', '월급이 너무 적어요! 💢', '손이 안 움직여요… 🙄']; G.bubble = { t: 2.6, x: s.x, y: s.y - 150, text: lines[Math.floor(Math.random() * lines.length)] }; toast(`😒 ${D.stations[s.job].job}가 태업을 시작했어요! 💬달래기·🍪쿠키·💰월급으로 풀어줘요`, 3600); },
  endSlack(s, natural) { if (!(s.slack > 0) && !natural) return; const back = s.slackAt; s.slack = 0; s.slackAt = null; s.morale = Math.max(s.morale, D.slack.recoverTo); if (back && !s.col && !W.staff.some(x => x !== s && x.at === back)) this.assign(s, back, true); toast(natural ? `😌 ${D.stations[s.job].job}가 마음을 다잡고 돌아왔어요` : `😊 ${D.stations[s.job].job}가 기분이 풀려 일터로 돌아가요!`); },
  ui() {
    const O = W.orders, d = O.filter(o => o.done).length; $('doneCnt').textContent = `${d}/${O.length}`;
    $('ordList').innerHTML = O.map(o => { const r = D.recipes[o.gift]; const chips = r.steps.map((k, i) => `<span class="sc ${o.done || i < o.step ? 'ok' : i === o.step && o.state === 'working' ? 'now' : ''}">${D.stations[k].icon}${D.stations[k].name}</span>`).join(''); const pct = o.done ? 100 : Math.round(((o.step + (o.state === 'working' ? o.progress : 0)) / r.steps.length) * 100); return `<div class="ord ${o.done ? 'done' : ''}"><b>${r.emoji} ${o.kid} · ${r.name}</b>${o.done ? ' ✅' + ({ perfect: '✨', good: '👍', ok: '' }[o.wrapQ] || '') : ''}<div class="chips">${chips}</div><div class="pbar"><i style="width:${pct}%"></i></div></div>`; }).join('');
    const sl = W.staff.filter(s => s.slack > 0).length, low = W.staff.filter(s => s.stamina < .25 && !s.col).length, col = W.staff.filter(s => s.col).length, wr = wrapReady().length;
    $('stat').innerHTML = `완성 ${d}/${O.length}` + (W.buff > 0 ? ` · 🍪버프 ${Math.ceil(W.buff)}s` : '') + (col ? ` · 💤쓰러짐 ${col}` : '') + (low ? ` · 😴지침 ${low}` : '') + (sl ? ` · 😒태업 ${sl}` : '') + ` · 🍪 ${W.cookies}개`;
    $('snack').disabled = W.snackCd > 0; $('snack').textContent = W.snackCd > 0 ? `🍪 간식 시간 (${Math.ceil(W.snackCd)}s)` : '🍪 간식 시간';
    $('cookie').disabled = !W.sel || W.cookies <= 0; $('rest').disabled = !W.sel;
    $('talk').disabled = !W.sel || W.sel.talkCd > 0 || (W.sel.morale > .95 && !(W.sel.slack > 0)); $('talk').textContent = W.sel && W.sel.talkCd > 0 ? `💬 달래기 (${Math.ceil(W.sel.talkCd)}s)` : '💬 달래기';
    $('wrapBtn').disabled = !wr; $('wrapBtn').textContent = wr ? `🎀 포장하기 (${wr})` : '🎀 포장하기'; $('wrapBtn').className = 'btn' + (wr ? ' hot' : '');
    $('deliver').disabled = !(d === O.length && !O.some(o => o.state === 'exit') && !W.delivered && O.length > 0);
  },
  update(dt) {
    if (W.prep) return;
    const S = D.stamina, v = BELT_SPEED * dt * W.speed; W.beltOff = (W.beltOff + v) % 36; const sdt = dt * W.speed;
    const mv = (c, sp) => { if (c.tx == null) return; const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy); if (d < 4) { c.x = c.tx; c.y = c.ty; c.tx = null; return; } c.x += dx / d * sp * dt; c.y += dy / d * sp * dt; if (Math.abs(dx) > 3) c.face = dx > 0 ? 1 : -1; };
    mv(W.santa, 260); W.staff.forEach(s => mv(s, s.col ? 90 : 210));
    const busy = {}; W.orders.forEach(o => { if (o.state === 'working') busy[stationOf(o)] = o; });
    const groups = {}; W.orders.forEach(o => { if (o.state === 'moving') (groups[stationOf(o)] = groups[stationOf(o)] || []).push(o); });
    for (const k in groups) { const P = STPOS[k].p; let lim = busy[k] ? P - GAP : P; groups[k].sort((a, b) => b.pos - a.pos).forEach(o => { o.pos = Math.min(o.pos + v, lim); if (!busy[k] && o.pos >= P - .5) { o.state = 'working'; o.progress = 0; busy[k] = o; lim = P - GAP; if (k === 'wrap' && !W.hintedWrap) { W.hintedWrap = true; toast('🎀 포장 차례! 아래 "포장하기"로 직접 예쁘게 포장해봐요'); } } else lim = o.pos - GAP; }); }
    W.orders.forEach(o => {
      if (o.state === 'exit') { o.pos += v; if (o.pos >= PATH.len) { o.state = 'gone'; W.pile++; } return; }
      if (o.state !== 'working') return;
      const k = stationOf(o), e = efficiency(k); if (W.wrapO !== o) o.progress += e * sdt / D.stations[k].time;
      if (e > 0 && Math.random() < dt * 8) G.sparks.push({ x: STPOS[k].belt[0] + (Math.random() - .5) * 60, y: STPOS[k].belt[1] - 30, vx: (Math.random() - .5) * 20, vy: -25 - Math.random() * 25, life: 1, c: W.cheer[k] > 0 ? '255,240,120' : '255,200,110' });
      if (o.progress >= 1) {
        if (k === 'wrap' && !o.wrapQ) { const w = workerAt('wrap'); o.wrapQ = w && w.kind === 'elf' && w.w.job === 'wrap' ? 'good' : 'ok'; }
        o.progress = 0; o.step++;
        if (o.step >= D.recipes[o.gift].steps.length) { o.done = true; o.state = 'exit'; toast(`🎁 ${o.kid}의 ${D.recipes[o.gift].name} 완성! 벨트를 타고 출하대로`); burst(STPOS[k].belt[0], STPOS[k].belt[1] - 30, 14); } else o.state = 'moving';
        if (W.wrapO === o) this.closeWrap();
      }
    });
    // 체력: 소모 · 쓰러짐 · 회복 (SPEC-003 R-1~R-3)
    W.staff.forEach(s => {
      const SL = D.slack; s.talkCd = Math.max(0, s.talkCd - dt);
      const working = arrived(s) && !s.col && W.orders.some(o => o.state === 'working' && stationOf(o) === s.at);
      if (working) { s.morale = Math.max(0, s.morale - sdt * (1 - D.wages.moraleDrain * wageOf(s.job)) * (s.stamina < .3 ? SL.lowStaminaMult : 1) / SL.moraleDrainSec); if (s.morale < SL.threshold && Math.random() < dt * SL.chancePerSec) this.startSlack(s); }
      else if (!s.col) s.morale = Math.min(1, s.morale + sdt * SL.idleRegen);
      if (s.slack > 0) { s.slack -= sdt; if (s.slack <= 0) this.endSlack(s, true); }
      if (working) s.stamina = Math.max(0, s.stamina - sdt * perk().drain / S.drainSec);
      else { const atRest = s.resting && s.tx == null && Math.hypot(s.x - REST[W.staff.indexOf(s)][0], s.y - REST[W.staff.indexOf(s)][1]) < 10; s.stamina = Math.min(1, s.stamina + sdt * ((s.col || s.resting) && atRest ? S.restRegen : S.idleRegen)); }
      if (!s.col && s.stamina <= 0) { s.col = true; this.sendRest(s); if (W.sel === s) W.sel = null; toast(`💤 ${D.stations[s.job].job}가 지쳐서 쓰러졌어요! 쉬게 해주거나 쿠키를 주세요`, 3200); G.bubble = { t: 2.4, x: s.x, y: s.y - 150, text: '더는 못 하겠어요… 💤' }; }
      if (s.col && s.stamina >= S.collapseRecover) { s.col = false; s.resting = false; this.sendIdle(s); toast(`😊 ${D.stations[s.job].job}가 기운을 차렸어요!`); }
    });
    for (const k in W.cheer) if (W.cheer[k] > 0) W.cheer[k] -= dt; if (W.buff > 0) W.buff -= dt; if (W.snackCd > 0) W.snackCd -= dt;
    if (W.cookies < perk().cookies) { W.cookieT += sdt; if (W.cookieT >= S.cookieRestock) { W.cookieT = 0; W.cookies++; } } else W.cookieT = 0;
    this.acc = (this.acc || 0) + dt; if (this.acc > .2) { this.acc = 0; this.ui(); }
  },
  draw(dt) {
    const t = G.t; drawBG(bgs.factory);
    ctx.save(); ctx.lineCap = 'round'; for (let d = W.beltOff; d < PATH.len; d += 36) { const [x, y] = pathAt(d), [x2, y2] = pathAt(d + 7), [sx, sy] = toScreen(x, y - 3), [sx2, sy2] = toScreen(x2, y2 - 3); ctx.strokeStyle = 'rgba(255,226,160,.5)'; ctx.lineWidth = 3 * SC; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx2, sy2); ctx.stroke(); } ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const fl = 1 + Math.sin(t * 9) * .08 + Math.sin(t * 23) * .05;
    glow(830, 125, 190 * fl, '255,140,50', .26); glow(830, 130, 70 * fl, '255,200,100', .32); glow(1025, 130, 150, '255,230,150', .13 + Math.sin(t * 3) * .03);
    [[463, 25], [232, 60], [209, 210], [397, 265], [650, 285], [855, 300], [1271, 360], [1507, 215], [1507, 330], [165, 605], [1505, 740]].forEach(([x, y], i) => glow(x, y, 70, '255,185,90', .24 + Math.sin(t * 2 + i) * .05)); ctx.restore();
    // 휴식 구역
    { const [rx, ry] = toScreen(140, 760); ctx.save(); ctx.fillStyle = 'rgba(255,200,140,.18)'; ctx.strokeStyle = 'rgba(255,225,170,.5)'; ctx.setLineDash([8, 7]); ctx.lineWidth = 2.5 * SC; ctx.beginPath(); ctx.ellipse(rx, ry, 150 * SC, 82 * SC, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.font = `${14 * SC}px Jua`; ctx.fillStyle = '#ffe9c0'; ctx.textAlign = 'center'; ctx.fillText('💤 휴식 구역', rx, ry - 92 * SC); ctx.restore(); }
    W.orders.forEach(o => this.gift(o, t));
    const items = [];
    W.staff.forEach(s => items.push({ y: s.y, d: () => {
      const working = arrived(s) && !s.col && W.orders.some(o => o.state === 'working' && stationOf(o) === s.at), moving = s.tx != null;
      const bob = s.col && !moving ? 0 : moving ? Math.abs(Math.sin(t * 12)) * 8 : working ? Math.abs(Math.sin(t * 8 + s.ph)) * 6 : Math.abs(Math.sin(t * 2 + s.ph)) * 2;
      const face = s.at && !moving ? (STPOS[s.at].table[0] > s.x ? 1 : -1) : s.face;
      drawChar(spr['elf_' + s.job], s.x, s.y, 150, wDepth, { bob, flip: face < 0, rot: s.col && !moving ? 1.35 : s.slack > 0 && !moving ? .12 + Math.sin(t * 2 + s.ph) * .03 : moving ? Math.sin(t * 12) * .06 : working ? Math.sin(t * 8 + s.ph) * .05 : Math.sin(t * 1.5 + s.ph) * .02, hl: W.sel === s, mid: s.col && !moving, alpha: s.col ? .92 : 1 });
      const [sx, sy] = toScreen(s.x, s.y - (s.col && !moving ? 70 : 160) * wDepth(s.y)), w = 46 * SC; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(sx - w / 2, sy - 4 * SC, w, 6 * SC); ctx.fillStyle = s.col ? '#b79aff' : s.stamina > .35 ? '#8fe0a0' : '#ff8a6a'; ctx.fillRect(sx - w / 2, sy - 4 * SC, w * s.stamina, 6 * SC);
      { const my = sy + 5 * SC; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(sx - w / 2, my, w, 4 * SC); ctx.fillStyle = s.slack > 0 ? '#ff8ab8' : s.morale > .55 ? '#ffd86b' : '#ff9f5a'; ctx.fillRect(sx - w / 2, my, w * s.morale, 4 * SC); const wl = wageOf(s.job); if (wl) { ctx.font = `${11 * SC}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9a0'; ctx.fillText('💰' + wl, sx, my + 17 * SC); } }
      if (s.slack > 0) { ctx.fillStyle = '#ffd0e0'; ctx.strokeStyle = 'rgba(70,35,20,.9)'; ctx.lineWidth = 3; ctx.font = `${15 * SC}px Jua`; ctx.textAlign = 'center'; const yy = sy - 12 * SC - Math.sin(t * 3) * 3; ctx.strokeText('😒 태업중', sx, yy); ctx.fillText('😒 태업중', sx, yy); }
      if (s.col) { ctx.fillStyle = '#fff'; ctx.font = `${18 * SC}px Jua`; ctx.textAlign = 'left'; ctx.fillText('💤 Zzz', sx + w / 2 + 2, sy - 8 * SC - Math.sin(t * 3) * 4); }
      else if (s.stamina < D.efficiency.tiredBelow) { ctx.fillStyle = '#ffb08a'; ctx.font = `${15 * SC}px Jua`; ctx.textAlign = 'left'; ctx.fillText('😓', sx + w / 2 + 2, sy - 6 * SC); }
    } }));
    items.push({ y: W.santa.y, d: () => { const S = W.santa, moving = S.tx != null, w = arrived(S), sd = santaDef(); drawChar(spr[sd.img], S.x, S.y, sd.h, wDepth, { bob: moving ? Math.abs(Math.sin(t * 12)) * 9 : w ? Math.abs(Math.sin(t * 7)) * 5 : Math.sin(t * 2) * 1.5, flip: (S.at && !moving ? STPOS[S.at].table[0] < S.x : S.face < 0), rot: moving ? Math.sin(t * 12) * .05 : 0 }); } });
    items.sort((a, b) => a.y - b.y).forEach(i => i.d());
    for (const [key, st] of Object.entries(STPOS)) {
      const o = W.orders.find(o => o.state === 'working' && stationOf(o) === key), waiting = W.orders.filter(o => o.state === 'moving' && o.pos >= 0 && stationOf(o) === key).length, S = D.stations[key];
      const [sx, sy] = toScreen(st.table[0], st.table[1] - 110), R = 22 * SC; ctx.save(); ctx.translate(sx, sy);
      ctx.fillStyle = 'rgba(70,35,20,.82)'; ctx.beginPath(); ctx.arc(0, 0, R + 4 * SC, 0, 7); ctx.fill();
      if (o) { ctx.strokeStyle = efficiency(key) > 0 ? '#ffd35b' : '#8a7a68'; ctx.lineWidth = 5 * SC; ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + o.progress * 6.283); ctx.stroke(); } else { ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 3 * SC; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke(); }
      ctx.font = `${20 * SC}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o ? D.recipes[o.gift].emoji : S.icon, 0, 1);
      if (waiting) { ctx.fillStyle = '#c8323c'; ctx.beginPath(); ctx.arc(R, -R, 9 * SC, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `${12 * SC}px Jua`; ctx.fillText(waiting, R, -R + 1); }
      if (key === 'wrap' && o && !o.wrapQ) { const pulse = 1 + Math.sin(t * 6) * .12; ctx.fillStyle = '#ffd35b'; ctx.strokeStyle = 'rgba(70,35,20,.9)'; ctx.lineWidth = 3; ctx.font = `${15 * SC * pulse}px Jua`; ctx.strokeText('🎀 포장 차례!', 0, R + 20 * SC); ctx.fillText('🎀 포장 차례!', 0, R + 20 * SC); }
      else if (o && efficiency(key) === 0) { ctx.fillStyle = '#fff3d0'; ctx.strokeStyle = 'rgba(70,35,20,.8)'; ctx.lineWidth = 3; ctx.font = `${13 * SC}px Jua`; ctx.strokeText('일손이 필요해요', 0, R + 18 * SC); ctx.fillText('일손이 필요해요', 0, R + 18 * SC); }
      ctx.restore();
      if (W.sel) { const [tx, ty] = toScreen(st.table[0], st.table[1] + 40); ctx.save(); ctx.strokeStyle = W.sel.job === key ? 'rgba(255,240,140,.95)' : 'rgba(255,255,255,.5)'; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -t * 20; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(tx, ty, 95 * SC, 95 * SC * .6, 0, 0, 7); ctx.stroke(); ctx.restore(); }
    }
    if (W.pile) { const [sx, sy] = toScreen(1405, 470); ctx.save(); ctx.fillStyle = 'rgba(70,35,20,.85)'; ctx.beginPath(); ctx.roundRect(sx - 34 * SC, sy - 14 * SC, 68 * SC, 26 * SC, 13 * SC); ctx.fill(); ctx.fillStyle = '#ffe2a8'; ctx.font = `${15 * SC}px Jua`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎁 x' + W.pile, sx, sy); ctx.restore(); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const m of W.motes) { m.y -= m.v * dt; m.x += Math.sin(t * .7 + m.ph) * 6 * dt; if (m.y < -10) { m.y = BG_H + 10; m.x = Math.random() * BG_W; } const [sx, sy] = toScreen(m.x, m.y); ctx.fillStyle = 'rgba(255,225,160,.3)'; ctx.beginPath(); ctx.arc(sx, sy, m.r * SC, 0, 7); ctx.fill(); } ctx.restore();
    // 공방 햇살 먼지 + 따뜻한 빛줄기 — 폴리시 v2
    { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const [bx, a0] of [[250, .07], [1180, .06]]) { const [sx0, sy0] = toScreen(bx, 0); const gr = ctx.createLinearGradient(sx0, sy0, sx0 + 220 * SC, sy0 + 560 * SC); gr.addColorStop(0, `rgba(255,214,150,${a0 + Math.sin(t * .8 + bx) * .015})`); gr.addColorStop(1, 'rgba(255,214,150,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(sx0 - 60 * SC, sy0); ctx.lineTo(sx0 + 60 * SC, sy0); ctx.lineTo(sx0 + 340 * SC, sy0 + 640 * SC); ctx.lineTo(sx0 + 40 * SC, sy0 + 640 * SC); ctx.fill(); }
      for (let i = 0; i < 28; i++) { const px = (i * 137 + Math.sin(t * .3 + i) * 40) % 1536, py = ((i * 71 - t * (8 + i % 5 * 3)) % 700 + 700) % 700 + 60; glow(px, py, 5 + i % 3 * 2, '255,230,170', .22 + Math.sin(t * 1.7 + i) * .12); } ctx.restore(); }
    sparkFx(dt); vignette(.35, '40,16,4'); if (G.bubble) drawBubble(G.bubble, dt);
  },
  gift(o, t) {
    if (o.pos < 0 || o.state === 'gone') return; const [x, y] = pathAt(o.pos), [sx, sy] = toScreen(x, y - 14), S = 34 * SC, wob = o.state === 'working' ? Math.sin(t * 14) * 1.5 * SC : 0;
    ctx.save(); ctx.translate(sx, sy + wob); ctx.fillStyle = 'rgba(60,25,8,.25)'; ctx.beginPath(); ctx.ellipse(0, S * .5, S * .5, S * .16, 0, 0, 7); ctx.fill();
    const ws = o.wrapSel; ctx.fillStyle = o.done ? (ws ? ws.paper.color : '#e8484f') : '#fff3d8'; ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 2.2 * SC; ctx.beginPath(); ctx.roundRect(-S / 2, -S / 2, S, S, 9 * SC); ctx.fill(); ctx.stroke();
    if (o.done) { ctx.fillStyle = ws ? ws.ribbon.color : '#ffe08a'; ctx.fillRect(-3 * SC, -S / 2, 6 * SC, S); ctx.fillRect(-S / 2, -3 * SC, S, 6 * SC); if (ws) { ctx.font = `${S * .5}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ws.sticker.emoji, 0, 0); } } else { ctx.font = `${S * .66}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(D.recipes[o.gift].emoji, 0, 1); } ctx.restore();
  },
  closeWrap() { W.wrapO = null; const p = $('wrapP'); if (p) { p.classList.remove('show'); p.innerHTML = ''; } },
  ptr(wx, wy) {
    for (const s of [...W.staff].sort((a, b) => b.y - a.y)) { const sp = spr['elf_' + s.job], k = 150 * wDepth(s.y) / sp.height, w = sp.width * k, h = sp.height * k; if (Math.abs(wx - s.x) < w / 2 && wy < s.y + 10 && wy > s.y - h) { W.sel = W.sel === s ? null : s; if (W.sel) toast(s.col ? `💤 ${D.stations[s.job].job}는 쓰러졌어요 — 쿠키를 주거나 쉬게 해요` : `${D.stations[s.job].job} 선택 — 일할 작업대를 누르거나 🍪쿠키/💤휴식`); this.ui(); return; } }
    for (const [key, st] of Object.entries(STPOS)) if (Math.hypot(wx - st.table[0], (wy - st.table[1]) * 1.2) < 95 || Math.hypot(wx - st.belt[0], wy - st.belt[1]) < 50) {
      if (W.sel) { if (this.assign(W.sel, key)) W.sel = null; this.ui(); return; }
      if (key === 'wrap' && wrapReady().length) { actions.wrapOpen(); return; }
      const w = workerAt(key), occ = W.staff.find(s => s.at === key);
      if ((w && w.kind === 'elf') || occ) { W.cheer[key] = 4; toast(`✨ ${D.stations[key].name} 응원! 4초간 속도 +50%`); G.bubble = { t: 2, x: st.table[0], y: st.table[1] - 125, text: '힘내요, 모두! 💪' }; } else { W.santa.at = key; [W.santa.tx, W.santa.ty] = st.spot; toast(`🎅 ${santaDef().name}가 ${D.stations[key].name}에서 직접 일해요 (효율 ${Math.round(D.efficiency.santa * 100)}%)`); } return;
    }
    if (wy > 540) { W.sel = null; W.santa.at = null; [W.santa.tx, W.santa.ty] = [clamp(wx, 300, 1350), clamp(wy, 640, 800)]; this.ui(); }
  },
};

/* ---------- 쿠키 · 휴식 · 간식 ---------- */
actions.cookie = () => {
  const s = W.sel; if (!s) { toast('먼저 요정을 눌러 선택해요'); return; } if (W.cookies <= 0) { toast('🍪 쿠키가 없어요! 잠시 후 다시 구워져요'); return; }
  W.cookies--; s.stamina = Math.min(1, s.stamina + D.stamina.cookie); s.morale = Math.min(1, s.morale + D.slack.cookieMorale); if (s.slack > 0) SCENES.workshop.endSlack(s); burst(s.x, s.y - 90, 12, '255,210,150');
  if (s.col && s.stamina >= D.stamina.collapseRecover) { s.col = false; s.resting = false; SCENES.workshop.sendIdle(s); toast(`🍪 냠냠! ${D.stations[s.job].job}가 벌떡 일어났어요`); } else toast(`🍪 ${D.stations[s.job].job} 체력 +${Math.round(D.stamina.cookie * 100)}%`);
  SCENES.workshop.ui();
};
actions.rest = () => { const s = W.sel; if (!s) return; if (s.slack > 0) { toast('😒 태업 중이에요! 💬달래기나 🍪쿠키로 먼저 풀어줘요'); return; } if (s.col) { toast('이미 쉬는 중이에요 💤'); return; } SCENES.workshop.sendRest(s); toast(`💤 ${D.stations[s.job].job}가 휴식 구역에서 쉬어요 (빨리 회복)`); W.sel = null; SCENES.workshop.ui(); };
actions.snack = () => {
  const P = perk(); W.staff.forEach(s => { s.stamina = Math.min(1, s.stamina + D.stamina.groupSnack); s.morale = Math.min(1, s.morale + D.slack.snackMorale); if (s.slack > 0) SCENES.workshop.endSlack(s); if (s.col && s.stamina >= D.stamina.collapseRecover) { s.col = false; s.resting = false; SCENES.workshop.sendIdle(s); } });
  W.buff = P.snackDur; W.snackCd = P.snackCd; toast(`🍪 간식 시간! 모두 체력 +${Math.round(D.stamina.groupSnack * 100)}% · ${P.snackDur}초간 속도 +20%`); for (let i = 0; i < 24; i++) G.sparks.push({ x: 190, y: 640, vx: (Math.random() - .5) * 60, vy: -30 - Math.random() * 60, life: 1, c: '255,210,150' });
};
actions.speed = () => { W.speed = W.speed === 1 ? 3 : W.speed === 3 ? 6 : 1; $('speed').textContent = '⏩ 속도 x' + W.speed; };
actions.deliver = () => { W.delivered = true; $('deliver').disabled = true; toast('🛷 선물 자루를 싣고 출발!', 1200); setTimeout(() => go('delivery', W.orders.slice()), 900); };

/* ---------- 포장 미니게임 (SPEC-003 R-6~R-9) ---------- */
function wrapPanelHTML() {
  const o = W.wrapO, r = D.recipes[o.gift], G2 = D.wrapGame, s = W.wsel, left = wrapReady().length;
  const row = (k, arr, label, fmt) => `<div style="font-size:13px;opacity:.9">${label}</div><div class="opts">${arr.map(x => `<button class="opt ${s[k] === x.id ? 'on' : ''}" data-act="wsel" data-k="${k}" data-v="${x.id}">${fmt(x)}</button>`).join('')}</div>`;
  const bx = G2.boxes.find(b => b.id === s.box), paper = G2.papers.find(p => p.id === s.paper), rib = G2.ribbons.find(p => p.id === s.ribbon), st = G2.stickers.find(p => p.id === s.sticker);
  const dims = { round: [86, 86, '50%'], long: [118, 58, '10px'], flat: [112, 46, '8px'], cube: [84, 84, '10px'] }[s.box] || [84, 84, '10px'];
  return `<h3>🎀 ${o.kid}의 ${r.emoji} ${r.name} 포장</h3>
    <div class="ps">P.S. ${o.kid}는 <b>${prefText(o.pref)}</b> 를 좋아해요!</div>
    <div style="font-size:13px;margin-bottom:4px">선물 모양: <b>${D.shapeText[r.box]}</b> ${r.emoji} — 어울리는 상자를 골라요</div>
    ${row('box', G2.boxes, '① 상자', b => `${b.icon} ${b.name}`)}${row('paper', G2.papers, '② 포장지', p => `<span class="sw" style="background:${p.color}"></span>${p.name}`)}
    ${row('ribbon', G2.ribbons, '③ 리본', p => `<span class="sw" style="background:${p.color}"></span>${p.name}`)}${row('sticker', G2.stickers, '④ 스티커', p => `${p.emoji}`)}
    <div class="pv"><div class="box" style="width:${dims[0]}px;height:${dims[1]}px;border-radius:${dims[2]};background:${paper ? paper.color : '#e9ddc2'};--rc:${rib ? rib.color : 'transparent'}">${rib ? '<div class="rb1"></div><div class="rb2"></div>' : ''}<span class="st">${st ? st.emoji : (bx ? '' : '❔')}</span></div></div>
    <div style="display:flex;gap:6px"><button class="btn hot" style="flex:1" data-act="wdone">✅ 포장 완료</button><button class="btn" data-act="wclose">닫기</button></div>
    <div style="font-size:12px;opacity:.75;margin-top:6px">대기 중인 포장 ${left}개 · 직접 포장하면 즉시 끝나고 완벽 포장은 XP·코인 보너스!</div>`;
}
actions.wrapOpen = () => { const l = wrapReady(); if (!l.length) { toast('지금 포장할 선물이 없어요'); return; } W.wrapO = l[0]; W.wsel = {}; const p = $('wrapP'); p.innerHTML = wrapPanelHTML(); p.classList.add('show'); };
actions.wsel = d => { W.wsel[d.k] = d.v; $('wrapP').innerHTML = wrapPanelHTML(); };
actions.wclose = () => SCENES.workshop.closeWrap();
actions.wdone = () => {
  const o = W.wrapO, s = W.wsel, G2 = D.wrapGame; if (!o) return; if (!(s.box && s.paper && s.ribbon && s.sticker)) { toast('상자·포장지·리본·스티커를 모두 골라요 🎀'); return; }
  const boxOK = s.box === D.recipes[o.gift].box, m = (s.paper === o.pref.paper.id) + (s.ribbon === o.pref.ribbon.id) + (s.sticker === o.pref.sticker.id);
  o.wrapQ = !boxOK ? 'ok' : m === 3 ? 'perfect' : m === 2 ? 'good' : 'ok';
  o.wrapSel = { paper: G2.papers.find(p => p.id === s.paper), ribbon: G2.ribbons.find(p => p.id === s.ribbon), sticker: G2.stickers.find(p => p.id === s.sticker), box: s.box };
  o.progress = 1; const [bx, by] = STPOS.wrap.belt; burst(bx, by - 30, o.wrapQ === 'perfect' ? 28 : 12, o.wrapQ === 'perfect' ? '255,230,120' : '255,205,150');
  toast(!boxOK ? '📦 상자 모양이 선물과 안 맞아서 아쉬운 포장이에요' : o.wrapQ === 'perfect' ? `✨ ${o.kid}가 좋아할 완벽한 포장!` : o.wrapQ === 'good' ? '👍 좋은 포장이에요 (취향 2개 일치)' : '🎀 포장 완료 (취향이 조금 달라요)');
  SCENES.workshop.closeWrap(); const nxt = wrapReady(); if (nxt.length) setTimeout(() => actions.wrapOpen(), 350);
};

/* ---------- 달래기 · 월급 (SPEC-003 R-6~R-9) ---------- */
actions.talk = () => {
  const s = W.sel; if (!s) { toast('먼저 요정을 눌러 선택해요'); return; } if (s.talkCd > 0) return;
  s.talkCd = D.slack.talkCd; s.morale = Math.min(1, s.morale + D.slack.talk); const wasSlack = s.slack > 0; if (wasSlack) SCENES.workshop.endSlack(s); else toast(`💬 ${D.stations[s.job].job}를 토닥토닥… 사기 +${Math.round(D.slack.talk * 100)}%`);
  G.bubble = { t: 2, x: s.x, y: s.y - 150, text: wasSlack ? '알겠어요, 다시 해볼게요! 💪' : '힘이 나요! 😊' }; burst(s.x, s.y - 90, 8, '255,200,230'); SCENES.workshop.ui();
};
function wageHTML() {
  const WG = D.wages;
  return `<div class="overlay"><div class="shopbox"><h2>💰 요정 월급</h2><div style="text-align:center;margin-bottom:4px">🪙 내 별조각 <b>${SAVE.coins}</b></div>
    <div style="font-size:13px;opacity:.8;text-align:center;margin-bottom:6px">월급 한 단계마다 일이 <b>+${Math.round(WG.speed * 100)}%</b> 빨라지고, 일할 맛이 덜 떨어져요 (태업↓)</div>
    ${W.staff.map(s => { const lv = wageOf(s.job), max = lv >= WG.max, cost = WG.cost[lv]; return `<div class="item"><div class="em">${D.stations[s.job].icon}</div><div class="tx"><b>${D.stations[s.job].job}</b> <span style="opacity:.75">월급 ${'💰'.repeat(lv)}${'▫️'.repeat(WG.max - lv)}</span><small>속도 +${Math.round(WG.speed * lv * 100)}% · 사기 ${Math.round(s.morale * 100)}% · 체력 ${Math.round(s.stamina * 100)}%${s.slack > 0 ? ' · 😒 태업 중' : ''}</small></div><button data-act="wageUp" data-job="${s.job}" ${max || SAVE.coins < cost ? 'disabled' : ''}>${max ? '최대' : '🪙 ' + cost}</button></div>`; }).join('')}
    <div style="text-align:center;margin-top:12px"><button class="btn" data-act="closeOv">닫기</button></div></div></div>`;
}
actions.wages = () => { ov.innerHTML = wageHTML(); };
actions.wageUp = d => {
  const s = W.staff.find(x => x.job === d.job), lv = wageOf(d.job), WG = D.wages; if (!s || lv >= WG.max) return; const cost = WG.cost[lv]; if (SAVE.coins < cost) { toast('별조각이 부족해요'); return; }
  SAVE.coins -= cost; SAVE.wages[d.job] = lv + 1; s.morale = Math.min(1, s.morale + WG.moraleBoost); if (s.slack > 0) SCENES.workshop.endSlack(s); persist(); refreshCoins(); ov.innerHTML = wageHTML();
  toast(`💰 ${D.stations[d.job].job} 월급 인상! 속도 +${Math.round(WG.speed * (lv + 1) * 100)}%`); G.bubble = { t: 2, x: s.x, y: s.y - 150, text: '월급 인상이다! 신나요! 🎉' }; burst(s.x, s.y - 90, 12, '255,230,120');
};

/* ---------- 선물 컨테이너 (SPEC-003 R-10) ---------- */
const giftCatalog = () => Object.keys(D.recipes).filter(k => k !== 'star');
function prepHTML() {
  const cat = giftCatalog();
  return `<div class="overlay"><div class="shopbox" style="width:min(680px,95vw)"><h2>📦 선물 컨테이너</h2>
    <div style="font-size:13px;opacity:.85;text-align:center;margin-bottom:8px">아이마다 만들 선물을 골라요. 소원(💌)대로 만들면 보상 ×1, 다른 선물이면 ×${D.gift.mismatchMult}. 포장지는 완성 직전에 직접 고를 수 있어요!</div>
    ${W.takenL.map(l => { const sel = W.pick[l.id], star = !l.tag, r = D.recipes[sel]; return `<div class="item" style="flex-wrap:wrap"><div class="em">${r.emoji}</div><div class="tx" style="min-width:150px"><b>${l.name}</b> <span style="opacity:.75">${star ? '(반성이 필요한 아이)' : `💌 ${D.recipes[l.wish].emoji} ${D.recipes[l.wish].name}`}</span><small>${star ? '작은 별 선물로 마음을 전해요' : sel === l.wish ? '소원과 일치! 💗' : `소원과 달라요 (보상 ×${D.gift.mismatchMult})`}</small></div>
      <div class="opts" style="flex:2;display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end">${star ? '<span class="opt on">⭐ 반성의 작은 별</span>' : cat.map(k => `<button class="opt ${sel === k ? 'on' : ''}" data-act="prepPick" data-k="${l.id}" data-v="${k}" title="${D.recipes[k].name}" style="color:#3a2314;background:${sel === k ? "#ffe7a8" : "#f3e6c6"};line-height:1.15">${D.recipes[k].emoji}${k === l.wish ? "💌" : ""}<br><span style="font-size:10.5px">${D.recipes[k].name.replace(/ /g, "")}</span></button>`).join('')}</div></div>`; }).join('')}
    <div style="text-align:center;margin-top:12px"><button class="btn hot big" data-act="prepGo">🏭 생산 시작!</button></div></div></div>`;
}
actions.prepOpen = () => { ov.innerHTML = prepHTML(); };
actions.prepPick = d => { W.pick[d.k] = d.v; ov.innerHTML = prepHTML(); };
actions.prepGo = () => {
  W.orders = W.takenL.map((l, i) => { const gift = W.pick[l.id]; return { id: l.id, kid: l.name, gift, wish: l.wish, match: !l.tag || gift === l.wish, step: 0, progress: 0, state: 'moving', pos: -i * GAP * 1.4, done: false, pref: prefOf(l.id), wrapQ: null, wrapSel: null, stage: SAVE.stage }; });
  W.prep = false; ov.innerHTML = ''; SCENES.workshop.ui(); const mm = W.orders.filter(o => !o.match).length; toast(mm ? `🏭 생산 시작! (소원과 다른 선물 ${mm}개)` : '🏭 생산 시작! 모두 소원대로 만들어요 💗', 2600);
};
