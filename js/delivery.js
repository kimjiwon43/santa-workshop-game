// implements SPEC-002 (비행 장애물 + 굴뚝 잠입) · SPEC-001 R-12 결산 · SPEC-004 R-1 레벨업 혜택
const Y = {};
const SX = 400;
const HOUSE_COL = [['#e9b7a6', '#b9473d'], ['#cfe3c9', '#3f7a58'], ['#f3dca0', '#a8642f'], ['#c9d3f0', '#44559b'], ['#f0c6dd', '#a63f78'], ['#d7ecec', '#2f7f86']];
const diffLabel = h => { const d = D.difficulty[h.diff]; return `${'★'.repeat(d.stars)}${'☆'.repeat(5 - d.stars)} ${d.label} ${d.title}`; };
/* 거실(room.png) 좌표 */
let ROOM = null; // 현재 집 배경 레이아웃 (data/rooms.json)
const YR = .62;
const rDepth = y => .66 + (y - 300) / 560 * .55;
function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const roomWalk = (x, y) => ROOM.polys.some(P => inPoly(x, y, P)) && !ROOM.blocks.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.283; while (d < -Math.PI) d += 6.283; return Math.abs(d); };
const seeded = n => { let s = n * 9301 + 49297; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };

SCENES.delivery = {
  enter(orders) {
    const mix = D.diffMix[SAVE.stage], P = perk();
    Y.houses = orders.map((o, i) => ({ ...o, diff: mix[i % mix.length], room: null, res: null, tries: 0, col: HOUSE_COL[i % HOUSE_COL.length], coins: 0, xp: 0 }));
    Y.houses.forEach((h, i) => { const dn = D.difficulty[h.diff].diners > 0, ids = D.rooms.list.filter(k => !dn || D.rooms[k].dining); h.room = ids[Math.floor(seeded(h.id * 31 + SAVE.day * 17 + i * 5 + 3)() * ids.length)]; });
    Object.assign(Y, { i: 0, mode: 'count', t: 0, count: D.flight.countdown, hpMax: P.reindeer, hp: P.reindeer, spd: 1, sx: SX, penalty: 0, flightCoins: 0, popups: [], sy: 430, ty: 430, shake: 0, fade: 0 });
    setUI(`${topbar(4)}<div id="dhud" class="panel"></div><div id="stealthHud" class="panel" style="display:none"></div><div id="items" class="panel" style="display:none"></div>
      <div id="hint" class="panel" style="bottom:14px"></div>`);
    this.startFlight(); this.hud();
  },
  hudHint(html) { $('hint').innerHTML = html; },
  hud() {
    const h = Y.houses[Math.min(Y.i, Y.houses.length - 1)]; if (!h) return; const left = Y.houses.filter(x => !x.res).length;
    $('dhud').innerHTML = Y.mode === 'stealth' ? `<span>🏠 ${h.kid}네 ${D.recipes[h.gift].emoji}</span><span>난이도 ${diffLabel(h)}</span><span>남은 집 <b>${left}</b></span>`
      : `<span>🦌 ${Array.from({ length: Y.hpMax }, (_, i) => i < Y.hp ? '🦌' : '<span style="opacity:.25">🦌</span>').join('')}</span><span>🛡 ${SAVE.items.shield || 0}</span><span>✨ ${Y.flightCoins}</span><span>다음: <b>${h.kid}네</b> ${diffLabel(h)}</span><span>남은 집 <b>${left}</b></span>`;
  },
  /* ---------- 비행 ---------- */
  startFlight() {
    const h = Y.houses[Y.i]; Y.F = { dist: 0, seg: D.flight.segment, obs: [], stars: [], inv: 0, spT: 1.2, starT: 1.5, shownHouse: false };
    Y.mode = Y.i === 0 ? 'count' : 'flight'; Y.count = Y.i === 0 ? D.flight.countdown : 0; Y.sy = Y.ty = 430;
    $('dhud').style.display = 'flex'; $('stealthHud').style.display = 'none'; $('items').style.display = 'none';
    this.hudHint('🖱 <b>↑↓ · W/S · 마우스</b>: 높이 조종<br>⏩ <b>→ / D</b> 가속 (별조각 x2!) · ⏪ <b>← / A</b> 감속<br>☁️구름 🪿기러기 🎈풍선 ☄️혜성을 피해요<br>🦌 순록 = 체력 (레벨이 오르면 늘어나요)');
    toast(`🛷 다음 집: ${h.kid}네 · 난이도 ${diffLabel(h)}`, 2800); this.hud();
  },
  updateFlight(dt) {
    const F = Y.F, h = Y.houses[Y.i], df = D.difficulty[h.diff], FL = D.flight, P = perk(), approach = F.dist > F.seg - 700;
    const want = (keys.a || keys.arrowleft) ? FL.brake : (keys.d || keys.arrowright) ? FL.boost : 1;
    Y.spd += (want - Y.spd) * Math.min(1, dt * 4); Y.sx = SX + (Y.spd - 1) * FL.sxShift;
    const vsp = FL.speed * Y.spd; F.dist += vsp * dt; F.inv = Math.max(0, F.inv - dt);
    if (keys.w || keys.arrowup) Y.ty -= 360 * dt; if (keys.s || keys.arrowdown) Y.ty += 360 * dt;
    Y.ty = clamp(Y.ty, 150, 720); const tgt = approach ? 470 : Y.ty; Y.sy += (tgt - Y.sy) * Math.min(1, dt * 7);
    F.spT -= dt * Y.spd; if (F.spT <= 0 && !approach) {
      F.spT = df.flightGap * (.8 + Math.random() * .5); const k = df.obstacles[Math.floor(Math.random() * df.obstacles.length)], ph = Math.random() * 6;
      const mk = { cloud: { w: 170, h: 90, vx: 0, vy: 0, y: 150 + Math.random() * 560 }, goose: { w: 56, h: 40, vx: -170, vy: 0, y: 150 + Math.random() * 560 }, balloon: { w: 66, h: 100, vx: 0, vy: -55, y: 640 + Math.random() * 120 }, comet: { w: 64, h: 36, vx: -430, vy: 150, y: 60 + Math.random() * 220 } }[k];
      F.obs.push({ k, x: 1750, ph, ...mk });
    }
    F.starT -= dt * Y.spd; if (F.starT <= 0 && !approach) { F.starT = 1.6 + Math.random() * 1.2; const y = 180 + Math.random() * 500; for (let k = 0; k < 4; k++) F.stars.push({ x: 1750 + k * 58, y: y + Math.sin(k * 1.1) * 40, ph: k }); }
    for (const o of F.obs) {
      o.x += (o.vx - vsp) * dt; o.y += o.vy * dt; if (o.k === 'goose') o.y += Math.sin(Y.t * 4 + o.ph) * 40 * dt;
      if (P.assist > 0 && o.x > Y.sx - 40 && o.x < Y.sx + 560) { const dy = o.y - (Y.sy + 30); if (Math.abs(dy) < o.h / 2 + 130) o.y = clamp(o.y + (dy >= 0 ? 1 : -1) * P.assist * 55 * dt, 110, 760); }
      if (F.inv <= 0 && Math.abs(o.x - (Y.sx + 70)) < 140 + o.w / 2 && Math.abs(o.y - (Y.sy + 30)) < 52 + o.h / 2) this.hit(o);
    }
    const boosting = Y.spd >= FL.boostCoinAt;
    for (const s of F.stars) { s.x -= vsp * dt; if (!s.got && Math.abs(s.x - (Y.sx + 70)) < 120 && Math.abs(s.y - (Y.sy + 30)) < 70) { s.got = true; const v = boosting ? 2 : 1; Y.flightCoins += v; SAVE.coins += v; Y.popups.push({ x: s.x, y: s.y, text: boosting ? '+2 ✨ 가속!' : '+1 ✨', t: 1 }); burst(s.x, s.y, 6, '255,235,140'); this.hud(); } }
    F.obs = F.obs.filter(o => o.x > -260 && o.y > -160 && o.y < 980); F.stars = F.stars.filter(s => s.x > -80 && !s.got);
    if (Math.random() < dt * 28 * Y.spd) G.sparks.push({ x: Y.sx - 80, y: Y.sy + 70 + Math.random() * 20, vx: -70 * Y.spd - Math.random() * 40, vy: (Math.random() - .5) * 20, life: 1, c: boosting ? '255,170,90' : '255,225,140', g: 0, r: 3 });
    if (F.dist >= F.seg) { persist(); this.startStealth(); }
  },
  hit(o) {
    const F = Y.F; F.inv = D.flight.hitInvuln; Y.shake = .35; burst(Y.sx + 70, Y.sy + 30, 18, '255,180,150');
    if (SAVE.items.shield > 0) { SAVE.items.shield--; persist(); Y.popups.push({ x: Y.sx + 60, y: Y.sy - 40, text: '🛡 눈보라 방패가 막았어요!', t: 1.6 }); this.hud(); return; }
    Y.hp--; Y.popups.push({ x: Y.sx + 60, y: Y.sy - 40, text: { goose: '꽥! 🦌 -1', cloud: '구름에 쿵! 🦌 -1', balloon: '풍선에 퐁! 🦌 -1', comet: '혜성이 쾅! 🦌 -1' }[o.k], t: 1.4 }); this.hud();
    if (Y.hp <= 0) { Y.hp = 1; Y.penalty = .35; F.dist = F.seg; toast('🦌 순록들이 지쳐서 비틀비틀 착륙해요… 아이 소음이 높아요!', 3200); }
  },
  /* ---------- 잠입 ---------- */
  startStealth() {
    const h = Y.houses[Y.i], df = D.difficulty[h.diff], rnd = seeded(h.id + h.tries * 7);
    ROOM = D.rooms[h.room]; const cast = D.cast, kc = cast.kids[h.id % cast.kids.length]; h.kidImg = kc[0]; h.kidH = kc[1];
    const cand = ROOM.creakCand.map(p => [rnd(), p]).sort((a, b) => a[0] - b[0]).slice(0, df.creaks).map(x => ({ x: x[1][0], y: x[1][1], cd: 0 }));
    const actors = [];
    for (let i = 0; i < df.parents; i++) { const r = ROOM.routes[i % ROOM.routes.length]; actors.push({ k: 'parent', route: r, i: 1, x: r[0][0], y: r[0][1], ang: 0, pause: .5, sp: df.pspeed, cone: df.cone, active: true, tint: '', img: cast.parents[(h.id + i) % cast.parents.length] }); }
    for (let i = 0; i < df.diners; i++) { const seat = ROOM.seats[i], fa = i % 2 ? Math.PI : 0; actors.push({ k: 'diner', seat, faceAng: fa, x: seat[0], y: seat[1], ang: fa, state: 'sit', t: df.dinerSit[0] + rnd() * (df.dinerSit[1] - df.dinerSit[0]) + i * 2.5, sp: df.pspeed, cone: df.cone, active: false, tint: '', i, img: cast.diners[(i + h.id) % cast.diners.length] }); }
    if (df.guest) actors.push({ k: 'guest', route: ROOM.guestRoute, i: 0, x: ROOM.door[0], y: ROOM.door[1], ang: 0, state: 'away', pause: 0, sp: df.pspeed * .8, cone: df.cone * 1.05, active: false, tint: '', arrive: 0, img: cast.guest });
    const dog = df.dog ? { x: ROOM.dogBed[0], y: ROOM.dogBed[1], state: 'sleep', t: D.dog.sleep[0] + rnd() * (D.dog.sleep[1] - D.dog.sleep[0]), alert: 0, cool: 0, bark: 0, face: 1, tx: null, ty: null } : null;
    Y.S = { h, df, x: ROOM.fire[0] + 40, y: ROOM.fire[1] + 40, face: 1, noise: Y.penalty * 100, detect: 0, noisePeak: Y.penalty * 100, detPeak: 0, place: 0, placed: false, timer: df.timer, creaks: cand, hide: false, cloak: 0, freeze: 0, dust: 0, sock: false, state: 'play', t: 0, moving: false, sneak: false, tx: null, ty: null, wake: 0,
      actors, dog, bell: 0, watch: actors.length > 0, };
    Y.penalty = 0; Y.mode = 'stealth'; ov.innerHTML = '';
    $('dhud').style.display = 'none'; $('stealthHud').style.display = 'flex'; $('items').style.display = 'flex'; this.hud(); this.stealthHud(true);
    this.hudHint(`🚶 <b>WASD/방향키</b> 이동 · 클릭으로도 이동<br>🤫 <b>Shift</b> 살금살금 (소음↓)<br>🎁 트리 앞에서 <b>Space 꾹</b>: 선물 놓기<br>🫣 <b>C</b>: 숨기 (표시된 곳 근처)<br>↩ 놓은 뒤 <b>벽난로</b>로 돌아가면 성공`);
    toast(`🏠 ${h.kid}네 · ${diffLabel(h)} — ${df.brief}`, 5200);
  },
  stealthHud(rebuild) {
    const S = Y.S; if (!S) return;
    if (rebuild) { $('stealthHud').innerHTML = `<span style="color:#ffe2a8">🏠 ${S.h.kid}네 ${D.recipes[S.h.gift].emoji} · ${diffLabel(S.h)}</span><span>🔊 아이 소음<span class="meter"><i id="mNoise"></i></span></span>${S.watch ? '<span>👀 발각<span class="meter"><i id="mDet" style="background:#ffb25b"></i></span></span>' : '<span style="opacity:.7">👨‍👩‍👧 어른 없음</span>'}<span>🎁 놓기<span class="meter" style="width:90px"><i id="mPlace" style="background:#ffd35b"></i></span></span>${S.df.timer ? '<span>⏳ 새벽까지 <b id="mTime"></b>s</span>' : ''}<button class="chip" data-act="sneakTog" id="sneakB">🤫 살금살금 (Shift)</button>`;
      $('items').innerHTML = D.items.filter(i => i.use === 'stealth' && (SAVE.items[i.id] > 0)).map(i => `<button data-act="useItem" data-id="${i.id}" id="it_${i.id}">${i.emoji} ${i.name.split(' ').slice(-1)[0]} <b>x${SAVE.items[i.id] || 0}</b> <small>[${i.key}]</small></button>`).join(''); }
    const nz = $('mNoise'); if (!nz) return; nz.style.width = Math.min(100, S.noise) + '%'; nz.style.background = S.noise > 70 ? '#ff6a5a' : S.noise > 40 ? '#ffc65a' : '#8fe0a0';
    if ($('mDet')) $('mDet').style.width = Math.min(100, S.detect * 100) + '%'; $('mPlace').style.width = (S.placed ? 1 : S.place) * 100 + '%'; if ($('mTime')) $('mTime').textContent = Math.max(0, Math.ceil(S.timer));
    const sb = $('sneakB'); if (sb) sb.classList.toggle('on', S.sneak || keys.shift);
    D.items.filter(i => i.use === 'stealth').forEach(i => { const b = $('it_' + i.id); if (b) { b.disabled = !(SAVE.items[i.id] > 0) || S.state !== 'play'; b.querySelector('b').textContent = 'x' + (SAVE.items[i.id] || 0); } });
  },
  /* 어른(부모·식사 가족·손님) 이동 — SPEC-002 R-9, §4 */
  stepActors(dt) {
    const S = Y.S, df = S.df, mvTo = (p, tx, ty, sp) => { const ex = tx - p.x, ey = (ty - p.y) / YR, d = Math.hypot(ex, ey); if (d < 8) return true; p.x += ex / d * sp * dt; p.y += ey / d * sp * dt * YR; p.ang = Math.atan2(ey, ex); return false; };
    if (df.guest && !S.bell && S.t >= df.guestAt) {
      S.bell = 1; Y.popups.push({ x: ROOM.door[0], y: ROOM.door[1] - 70, text: '딩동! 🔔 손님이 왔어요', t: 2.4, room: 1 }); toast('🔔 딩동! 손님이 왔어요 — 부모님이 현관으로 가요!', 3200);
      S.actors.forEach(a => { if (a.k === 'parent') a.goto = { x: ROOM.door[0] - 20, y: ROOM.door[1] + 45, hold: df.doorHold, ang: -1.57, arr: false }; if (a.k === 'guest') { a.state = 'enter'; a.arrive = 1.4; } });
    }
    for (const p of S.actors) {
      if (p.k === 'parent' || (p.k === 'guest' && p.state === 'walk')) {
        if (p.goto) { const g = p.goto; if (!g.arr) { if (mvTo(p, g.x, g.y, p.sp * 1.6)) g.arr = true; } else { p.ang = g.ang; g.hold -= dt; if (g.hold <= 0) p.goto = null; } continue; }
        if (p.pause > 0) { p.pause -= dt; p.ang += Math.sin(S.t * 2.2 + p.i) * dt * .7; } else { const [tx, ty] = p.route[p.i]; if (mvTo(p, tx, ty, p.sp)) { p.i = (p.i + 1) % p.route.length; p.pause = p.k === 'guest' ? 1.8 : .8; } }
      } else if (p.k === 'guest') {
        if (p.state === 'enter') { p.arrive -= dt; if (p.arrive <= 0) { p.state = 'walk'; p.x = ROOM.door[0]; p.y = ROOM.door[1] + 20; p.active = true; p.pause = 0; } }
      } else if (p.k === 'diner') {
        if (p.state === 'sit') { p.active = false; p.t -= dt; if (p.t <= 0) { p.state = 'out'; p.target = ROOM.wander[Math.floor(Math.random() * ROOM.wander.length)]; p.wp = (ROOM.via || []).concat([p.target]); p.wi = 0; p.active = true; Y.popups.push({ x: p.x, y: p.y - 140, text: '🍽 일어났다!', t: 1.3, room: 1 }); } }
        else if (p.state === 'out') { const w = p.wp[p.wi]; if (mvTo(p, w[0], w[1], p.sp)) { p.wi++; if (p.wi >= p.wp.length) { p.state = 'look'; p.lt = df.dinerLook; p.base = p.ang; } } }
        else if (p.state === 'look') { p.lt -= dt; p.ang = p.base + Math.sin(S.t * 2.4 + p.i * 2) * 1.1; if (p.lt <= 0) { p.state = 'back'; p.wp = (ROOM.via || []).slice().reverse().concat([p.seat]); p.wi = 0; } }
        else if (p.state === 'back') { const w = p.wp[p.wi]; if (mvTo(p, w[0], w[1], p.sp)) { p.wi++; if (p.wi >= p.wp.length) { p.state = 'sit'; p.t = df.dinerSit[0] + Math.random() * (df.dinerSit[1] - df.dinerSit[0]); p.active = false; p.ang = p.faceAng; } } }
      }
    }
  },
  /* 강아지 — SPEC-002 §4 5단계 */
  stepDog(dt) {
    const S = Y.S, d = S.dog, DG = D.dog; if (!d) return; d.cool = Math.max(0, d.cool - dt); d.bark = Math.max(0, d.bark - dt);
    const mv = (tx, ty, sp) => { const dx = tx - d.x, dy = (ty - d.y) / YR, l = Math.hypot(dx, dy); if (l < 8) return true; d.x += dx / l * sp * dt; d.y += dy / l * sp * dt * YR; if (Math.abs(dx) > 2) d.face = dx > 0 ? 1 : -1; return false; };
    const dist = Math.hypot(S.x - d.x, (S.y - d.y) / YR), loud = S.moving && !(S.sneak || keys.shift) && !S.sock && S.dust <= 0;
    if (d.state === 'sleep') { d.t -= dt; if (d.t <= 0) { d.state = 'wake'; d.t = DG.wake[0] + Math.random() * (DG.wake[1] - DG.wake[0]); d.tx = null; } }
    else if (d.state === 'wake') { d.t -= dt; if (d.tx == null) { const p = ROOM.dogPts[Math.floor(Math.random() * ROOM.dogPts.length)]; d.tx = p[0]; d.ty = p[1]; } if (mv(d.tx, d.ty, 60)) d.tx = null; if (d.t <= 0) d.state = 'home'; }
    else if (d.state === 'home') { if (mv(ROOM.dogBed[0], ROOM.dogBed[1], 70)) { d.state = 'sleep'; d.t = DG.sleep[0] + Math.random() * (DG.sleep[1] - DG.sleep[0]); } }
    else if (d.state === 'dist') { d.t -= dt; mv(d.tx, d.ty, 150); if (d.t <= 0) { d.state = 'home'; } }
    else if (d.state === 'chase') { if (mv(S.x, S.y, DG.speed) || dist < 60) this.bark(); }
    if (d.state === 'sleep' || d.state === 'wake' || d.state === 'home') {
      const R = d.state === 'sleep' ? DG.hearSleep : DG.hearWake;
      if (loud && dist < R && d.cool <= 0) d.alert += dt * DG.alertRate * (1.3 - dist / R); else d.alert = Math.max(0, d.alert - dt * .6);
      if (d.alert >= 1) { d.state = 'chase'; d.alert = 0; Y.popups.push({ x: d.x, y: d.y - 90, text: '멍! 🐶❗', t: 1.2, room: 1 }); }
    }
  },
  bark() {
    const S = Y.S, d = S.dog, DG = D.dog; d.state = 'home'; d.cool = DG.cool; d.bark = 1.4; d.alert = 0; S.noise += DG.barkNoise; Y.shake = .3;
    Y.popups.push({ x: d.x, y: d.y - 100, text: '멍멍!! 🔊', t: 1.6, room: 1 });
    S.actors.forEach(a => { if (a.k === 'parent' && !a.goto) a.goto = { x: S.x, y: S.y, hold: DG.callParents, ang: Math.atan2((S.y - a.y) / YR, S.x - a.x), arr: false }; });
  },
  updateStealth(dt) {
    const S = Y.S, df = S.df; if (S.state !== 'play') return; S.t += dt;
    let mx = 0, my = 0; if (keys.a || keys.arrowleft) mx--; if (keys.d || keys.arrowright) mx++; if (keys.w || keys.arrowup) my--; if (keys.s || keys.arrowdown) my++;
    if (mx || my) { S.tx = null; const l = Math.hypot(mx, my); mx /= l; my /= l; if (S.hide) S.hide = false; }
    else if (S.tx != null) { const dx = S.tx - S.x, dy = (S.ty - S.y) / YR, d = Math.hypot(dx, dy); if (d < 8) S.tx = null; else { mx = dx / d; my = dy / d; } }
    if (S.hide) { mx = my = 0; }
    const sneak = S.sneak || keys.shift, sp = sneak ? 105 : 215; S.moving = false;
    if (mx || my) { const nx = S.x + mx * sp * dt, ny = S.y + my * sp * dt * YR; if (roomWalk(nx, ny)) { S.x = nx; S.y = ny; S.moving = true; } else if (roomWalk(nx, S.y)) { S.x = nx; S.moving = true; } else if (roomWalk(S.x, ny)) { S.y = ny; S.moving = true; } else S.tx = null; if (Math.abs(mx) > .15) S.face = mx > 0 ? 1 : -1; }
    // 선물 놓기
    const inTree = Math.hypot(S.x - ROOM.tree[0], (S.y - ROOM.tree[1]) / YR) < 105;
    if (!S.placed) { if (keys[' '] && inTree && !S.moving) { S.place += dt / df.place; if (S.place >= 1) { S.placed = true; S.place = 1; burst(ROOM.tree[0], ROOM.tree[1] - 30, 26, '255,230,120'); toast('🎁 선물을 놓았어요! 이제 벽난로로 돌아가요 ↩', 3000); } } else S.place = Math.max(0, S.place - dt * 1.5); }
    // 소음
    if (S.dust > 0) { S.dust -= dt; S.noise = 0; }
    else if (!S.sock) { if (S.moving && !sneak) S.noise += 9 * df.noiseRate * dt; else S.noise = Math.max(0, S.noise - (S.moving ? 3 : 7) * dt); }
    for (const c of S.creaks) { c.cd = Math.max(0, c.cd - dt); if (S.moving && c.cd <= 0 && Math.hypot(S.x - c.x, (S.y - c.y) / YR) < 40) { c.cd = 1.5; if (!S.sock && S.dust <= 0) { S.noise += sneak ? 5 : 30 * df.noiseRate; Y.popups.push({ x: c.x, y: c.y - 50, text: sneak ? '살금…' : '삐거억! 😱', t: 1.1, room: 1 }); } } }
    // 어른 · 강아지
    S.cloak = Math.max(0, S.cloak - dt); const frozen = S.freeze > 0; S.freeze = Math.max(0, S.freeze - dt);
    if (!frozen) { this.stepActors(dt); this.stepDog(dt); } S.noisePeak = Math.max(S.noisePeak, S.noise);
    let seen = 0;
    for (const p of S.actors) {
      if (!p.active) continue; const rx = S.x - p.x, ry = (S.y - p.y) / YR, dist = Math.hypot(rx, ry);
      if (!S.hide && S.cloak <= 0 && dist < p.cone && angDiff(Math.atan2(ry, rx), p.ang) < .5) seen = 1;
    }
    S.detect = seen ? S.detect + dt * .95 : Math.max(0, S.detect - dt * .5); S.detPeak = Math.max(S.detPeak, S.detect);
    if (df.timer && !frozen) S.timer -= dt;
    this.acc = (this.acc || 0) + dt; if (this.acc > .08) { this.acc = 0; this.stealthHud(); }
    // 판정
    if (S.noise >= 100) return this.fail('아이가 잠에서 깼어요! 😳');
    if (S.detect >= 1) return this.fail('들켰어요! 🔦');
    if (df.timer && S.timer <= 0) return this.fail('날이 밝아와요… 🌅');
    if (S.placed && Math.hypot(S.x - ROOM.fire[0], (S.y - ROOM.fire[1]) / YR) < 85) this.win();
  },
  fail(msg) {
    const S = Y.S, h = S.h; S.state = 'fail'; if (msg.includes('깼')) S.wake = 1; this.stealthHud();
    const can = h.tries < 1;
    ov.innerHTML = `<div class="overlay"><div class="shopbox" style="width:min(420px,92vw);text-align:center"><h2>${msg}</h2><p style="font-size:15px;margin:6px 0 12px">${can ? '한 번 더 도전할 수 있어요!' : '이번 집은 포기해야 해요…'}</p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${can ? '<button class="btn hot big" data-act="retry">🔁 다시 도전</button>' : ''}<button class="btn" data-act="giveup">포기하고 다음 집으로</button></div></div></div>`;
  },
  win() {
    const S = Y.S; S.state = 'win'; const res = S.noisePeak < 40 && S.detPeak < .3 ? 'perfect' : S.noisePeak < 75 && S.detPeak < .7 ? 'good' : 'ok';
    burst(ROOM.fire[0], ROOM.fire[1] - 50, 30, '255,225,140'); toast({ perfect: '✨ 완벽한 잠입! 아무도 몰랐어요', good: '👍 성공! 조금 아슬아슬했어요', ok: '😅 간신히 성공!' }[res], 2400);
    setTimeout(() => this.finishHouse(res), 1300);
  },
  finishHouse(res) {
    const h = Y.houses[Y.i], gm = h.match === false ? D.gift.mismatchMult : D.gift.matchMult, mult = (D.coins.diffMult[h.diff] || 1) * gm; h.res = res; h.mult = mult;
    h.coins = Math.round(D.coins.deliver[res] * mult); h.xp = Math.round(D.xp.deliver[res] * mult); SAVE.coins += h.coins; persist();
    ov.innerHTML = ''; Y.i++;
    if (Y.i >= Y.houses.length) { Y.mode = 'end'; toast('🎉 모든 집에 배달했어요!', 1600); setTimeout(() => go('result', { houses: Y.houses }), 1300); return; }
    Y.hp = Math.min(Y.hpMax, Y.hp + 1); this.startFlight();
  },
  /* ---------- 루프 ---------- */
  update(dt) {
    Y.t += dt; Y.shake = Math.max(0, Y.shake - dt); Y.popups.forEach(p => { p.t -= dt; p.y -= 26 * dt; }); Y.popups = Y.popups.filter(p => p.t > 0);
    if (Y.mode === 'count') { Y.count -= dt; const b = $('dbig'); if (Y.count > 0) { b.style.opacity = 1; b.textContent = Y.count > 1 ? '준비…' : '출발!'; } else { b.style.opacity = 0; Y.mode = 'flight'; } }
    else if (Y.mode === 'flight') this.updateFlight(dt);
    else if (Y.mode === 'stealth') this.updateStealth(dt);
  },
  draw(dt) { if (Y.mode === 'stealth' || (Y.mode === 'end' && Y.S && Y.S.state === 'win')) this.drawStealth(dt); else this.drawFlight(dt); },
  /* ---------- 비행 그리기 ---------- */
  drawFlight(dt) {
    const t = G.t, F = Y.F, sy = Y.sy, sh = Y.shake > 0 ? (Math.random() - .5) * 12 * Y.shake / .35 : 0;
    ctx.save(); ctx.translate(sh, sh * .5);
    ctx.drawImage(bgs.sky, OX - 20 * SC - ((F.dist * .03) % 40) * SC, OY - 10 * SC, (BG_W + 80) * SC, (BG_H + 20) * SC);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const x = (i * 197 % 1536), y = (i * 83 % 520), a = .35 + Math.sin(t * 2 + i) * .3; glow(x, y, 16, '255,240,200', Math.max(0, a * .5)); } ctx.restore();
    const PG = spr.fl_ground; ctx.save(); if (PG) ctx.globalAlpha = 0;
    const gy = toScreen(0, 760)[1]; ctx.fillStyle = '#2b2f6b'; ctx.beginPath(); ctx.moveTo(0, VH); for (let x = 0; x <= VW; x += 20) ctx.lineTo(x, gy - 40 * SC + Math.sin((x + F.dist * .3 * SC) * .004) * 30 * SC + Math.sin((x + F.dist * .3 * SC) * .011) * 12 * SC); ctx.lineTo(VW, VH); ctx.fill();
    // 먼 마을 실루엣 (시차 · 반짝이는 창문과 전나무) — 폴리시
    { const off = F.dist * .3 * SC, base = (x) => gy - 40 * SC + Math.sin((x + off) * .004) * 30 * SC + Math.sin((x + off) * .011) * 12 * SC;
      for (let i = 0; i < 22; i++) { const wx = ((i * 173 + 40 - off * .0 - F.dist * .3 * SC) % (VW + 200) + (VW + 200)) % (VW + 200) - 100, by2 = base(wx) + 4 * SC;
        if (i % 3 === 0) { ctx.fillStyle = '#23275c'; const w = 30 * SC, hh = 22 * SC; ctx.fillRect(wx - w / 2, by2 - hh, w, hh); ctx.beginPath(); ctx.moveTo(wx - w * .62, by2 - hh); ctx.lineTo(wx, by2 - hh - 16 * SC); ctx.lineTo(wx + w * .62, by2 - hh); ctx.fill(); ctx.fillStyle = `rgba(255,212,120,${.7 + Math.sin(t * 2 + i) * .25})`; ctx.fillRect(wx - 5 * SC, by2 - 15 * SC, 7 * SC, 7 * SC); }
        else { ctx.fillStyle = '#1f2456'; const h2 = (26 + (i % 4) * 8) * SC; ctx.beginPath(); ctx.moveTo(wx - 11 * SC, by2); ctx.lineTo(wx, by2 - h2); ctx.lineTo(wx + 11 * SC, by2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.moveTo(wx - 5 * SC, by2 - h2 * .55); ctx.lineTo(wx, by2 - h2); ctx.lineTo(wx + 5 * SC, by2 - h2 * .55); ctx.fill(); } } }
    ctx.restore(); if (PG) { const w = VW * .42, h = w * PG.height / PG.width, sc = F.dist * .45 * SC, y0 = VH - h + 4 * SC, n = Math.floor(sc / w); for (let i = 0; i < 4; i++) { const idx = n + i, x = idx * w - sc; ctx.save(); if (idx % 2) { ctx.translate(x + w, y0); ctx.scale(-1, 1); ctx.drawImage(PG, 0, 0, w, h); } else ctx.drawImage(PG, x, y0, w, h); ctx.restore(); } }
    // 도착할 집
    const h = Y.houses[Y.i]; if (h && F.dist > F.seg - 760) { const k = (F.dist - (F.seg - 760)) / 760; this.house(1750 - k * 1150, h, t); }
    ctx.save(); if (PG) ctx.globalAlpha = 0;
    const g2 = ctx.createLinearGradient(0, toScreen(0, 790)[1], 0, VH); g2.addColorStop(0, '#e6eaff'); g2.addColorStop(1, '#a9b2e6'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(0, VH); for (let x = 0; x <= VW; x += 20) ctx.lineTo(x, toScreen(0, 800)[1] + Math.sin(x * .01 + F.dist * .004) * 6 * SC); ctx.lineTo(VW, VH); ctx.fill();
    // 전경 눈 덮인 전나무 + 가로등 (깊이감)
    for (let i = 0; i < 9; i++) { const fx = (((i * 331 - F.dist * 1.0) % (VW / SC + 300)) + (VW / SC + 300)) % (VW / SC + 300) - 120, [px, py] = toScreen(fx, 806 + (i % 3) * 16), s = (1 + (i % 3) * .22) * SC;
      if (i % 4 === 3) { ctx.fillStyle = '#6a5a7a'; ctx.fillRect(px - 2 * s, py - 70 * s, 4 * s, 70 * s); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(px, py - 74 * s, 34 * s, '255,210,130', .55); ctx.restore(); ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(px, py - 74 * s, 6 * s, 0, 7); ctx.fill(); continue; }
      ctx.fillStyle = '#2a3a5e'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(px - (30 - k * 7) * s, py - k * 26 * s); ctx.lineTo(px, py - (38 + k * 26) * s); ctx.lineTo(px + (30 - k * 7) * s, py - k * 26 * s); ctx.fill(); }
      ctx.fillStyle = 'rgba(250,252,255,.85)'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(px - (16 - k * 4) * s, py - (k * 26 + 22) * s); ctx.lineTo(px, py - (38 + k * 26) * s); ctx.lineTo(px + (16 - k * 4) * s, py - (k * 26 + 22) * s); ctx.fill(); } }
    ctx.restore();
    // 별조각
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; F.stars.forEach(s => { glow(s.x, s.y, 36, '255,230,130', .6); }); ctx.restore(); ctx.font = `${30 * SC}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; F.stars.forEach(s => { const [x, y] = toScreen(s.x, s.y + Math.sin(t * 4 + s.ph) * 5); ctx.fillText('⭐', x, y); });
    // 장애물
    F.obs.forEach(o => { const [x, y] = toScreen(o.x, o.y); if (o.k === 'cloud') { ctx.save(); ctx.translate(x, y); if (spr.cloud_storm) { const cs = spr.cloud_storm, cw = 200 * SC, ch = cw * cs.height / cs.width; ctx.drawImage(cs, -cw / 2, -ch / 2, cw, ch); if (Math.sin(t * 7 + o.ph) > .9) { ctx.globalCompositeOperation = 'lighter'; glow(0, 0, 90 * SC, '255,225,140', .55); ctx.globalCompositeOperation = 'source-over'; } ctx.globalAlpha = 0; } ctx.fillStyle = 'rgba(70,70,120,.95)'; for (const [dx, dy, r] of [[-55, 10, 36], [-18, -16, 44], [28, -8, 42], [62, 12, 32], [0, 18, 40]]) { ctx.beginPath(); ctx.arc(dx * SC, dy * SC, r * SC, 0, 7); ctx.fill(); } ctx.fillStyle = 'rgba(120,120,180,.5)'; ctx.beginPath(); ctx.arc(-18 * SC, -26 * SC, 22 * SC, 0, 7); ctx.fill(); if (Math.sin(t * 7 + o.ph) > .93) { ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 4 * SC; ctx.beginPath(); ctx.moveTo(0, 20 * SC); ctx.lineTo(-10 * SC, 44 * SC); ctx.lineTo(6 * SC, 44 * SC); ctx.lineTo(-4 * SC, 70 * SC); ctx.stroke(); } ctx.restore(); }
      else if (o.k === 'balloon') { ctx.save(); ctx.translate(x, y); const sw = Math.sin(t * 2 + o.ph) * 4; ctx.strokeStyle = 'rgba(240,230,255,.8)'; ctx.lineWidth = 2 * SC; ctx.beginPath(); ctx.moveTo(sw * SC, 34 * SC); ctx.lineTo(0, 62 * SC); ctx.stroke(); ctx.fillStyle = '#7a4a2a'; ctx.fillRect(-9 * SC, 60 * SC, 18 * SC, 12 * SC); const g = ctx.createRadialGradient(-12 * SC, -22 * SC, 4 * SC, 0, -4 * SC, 46 * SC); g.addColorStop(0, '#ff9aa8'); g.addColorStop(1, '#c8323c'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(sw * SC, -6 * SC, 32 * SC, 42 * SC, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,230,200,.7)'; ctx.lineWidth = 3 * SC; ctx.beginPath(); ctx.ellipse(sw * SC, -6 * SC, 12 * SC, 42 * SC, 0, 0, 7); ctx.stroke(); ctx.restore(); }
      else if (o.k === 'comet') { ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; const tg = ctx.createLinearGradient(0, 0, 150 * SC, -50 * SC); tg.addColorStop(0, 'rgba(255,230,160,.9)'); tg.addColorStop(1, 'rgba(255,150,80,0)'); ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(0, -16 * SC); ctx.lineTo(160 * SC, -64 * SC); ctx.lineTo(0, 16 * SC); ctx.fill(); { const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 40 * SC); rg.addColorStop(0, 'rgba(255,225,160,.9)'); rg.addColorStop(1, 'rgba(255,225,160,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, 40 * SC, 0, 7); ctx.fill(); } ctx.restore(); ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(x, y, 13 * SC, 0, 7); ctx.fill(); }
      else { ctx.save(); ctx.translate(x, y); const fl = Math.sin(t * 14 + o.ph) * .5; ctx.strokeStyle = '#f4f0ff'; ctx.lineWidth = 6 * SC; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-26 * SC, (-8 - fl * 18) * SC); ctx.quadraticCurveTo(-10 * SC, 0, 0, 0); ctx.quadraticCurveTo(10 * SC, 0, 26 * SC, (-8 - fl * 18) * SC); ctx.stroke(); ctx.fillStyle = '#f4f0ff'; ctx.beginPath(); ctx.ellipse(0, 4 * SC, 12 * SC, 9 * SC, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffb34a'; ctx.beginPath(); ctx.moveTo(-12 * SC, 2 * SC); ctx.lineTo(-24 * SC, 5 * SC); ctx.lineTo(-12 * SC, 8 * SC); ctx.fill(); ctx.restore(); } });
    // 썰매 + 순록 팀
    const sd = santaDef(), blink = Y.F.inv > 0 && Math.floor(t * 14) % 2 === 0, al = blink ? .35 : 1;
    for (let k = 0; k < Y.hpMax; k++) { const sp = spr[D.reindeer[k].img], col = Math.floor(k / 2), row = k % 2, rx = Y.sx + 214 + col * 116 + (row ? 52 : 0), ry = sy + 30 + (row ? 44 : -26) + Math.sin(Y.t * 4 + k) * 7, alive = k < Y.hp;
      ctx.save(); ctx.strokeStyle = 'rgba(255,236,180,.95)'; ctx.lineWidth = 4.6 * SC; const [a1, a2] = toScreen(Y.sx + 80, sy + 10), [b1, b2] = toScreen(rx - 30, ry - 40); ctx.beginPath(); ctx.moveTo(a1, a2); ctx.quadraticCurveTo((a1 + b1) / 2, (a2 + b2) / 2 + 16 * SC, b1, b2); ctx.stroke(); ctx.restore();
      drawChar(sp, rx, ry + 36, k === 0 ? 124 : 108, () => 1, { noShadow: true, rot: Math.sin(Y.t * 4 + k) * .06, alpha: alive ? al : .22 }); if (k === 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(rx + 26, ry - 28, 56, '255,80,80', .4 + Math.sin(t * 6) * .1); ctx.restore(); } }
    drawChar(spr[sd.img], Y.sx + 20, sy + 10, 118, () => 1, { noShadow: true, bob: Math.sin(Y.t * 2.4) * 2, alpha: al });
    drawChar(spr.sleigh, Y.sx, sy + 70, 132, () => 1, { noShadow: true, rot: Math.sin(Y.t * 2) * .03, alpha: al });
    // 썰매 반짝 꼬리 — 폴리시
    { const tr = Y.trail || (Y.trail = []); tr.push({ x: Y.sx - 6, y: sy + 92 + (Math.random() - .5) * 16, a: 1, r: 6 + Math.random() * 7, c: Math.random() < .5 ? '255,226,140' : '255,170,190' }); tr.forEach(p => { p.x -= (180 + 140 * Y.spd) * dt; p.a -= dt * 1.1; }); Y.trail = tr.filter(p => p.a > 0);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; Y.trail.forEach(p => glow(p.x, p.y, p.r * 2.4, p.c, p.a * .55)); ctx.restore(); }
    if (SAVE.items.shield > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(Y.sx + 70, sy + 30, 150, '140,200,255', .22 + Math.sin(t * 4) * .05); ctx.restore(); }
    sparkFx(dt); snowFx(dt, t);
    // 진행 바
    { const w = 360 * SC, x = (VW - w) / 2, y = VH - 62 * SC; ctx.font = `${17 * SC}px Jua`; ctx.textAlign = 'center'; ctx.fillStyle = Y.spd > 1.2 ? '#ffd35b' : Y.spd < .8 ? '#9fd8ff' : '#fff6d0'; ctx.strokeStyle = 'rgba(20,10,50,.8)'; ctx.lineWidth = 4; const tx = `💨 속도 x${Y.spd.toFixed(2)}  (← 느리게 · → 빠르게)`; ctx.strokeText(tx, VW / 2, y); ctx.fillText(tx, VW / 2, y); }
    if (Y.spd > 1.15) { ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${(Y.spd - 1.1) * .5})`; ctx.lineWidth = 2 * SC; for (let i = 0; i < 14; i++) { const lx = ((i * 211 - F.dist * 2.4) % 1700 + 1700) % 1700, ly = (i * 97) % 760 + 60, [a, b] = toScreen(lx, ly); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + 90 * SC, b); ctx.stroke(); } ctx.restore(); }
    { const w = 360 * SC, x = (VW - w) / 2, y = VH - 40 * SC; ctx.fillStyle = 'rgba(20,10,50,.65)'; ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, 16 * SC, 8 * SC); ctx.fill(); ctx.fillStyle = '#ffd35b'; ctx.beginPath(); ctx.roundRect(x, y, Math.max(8 * SC, w * clamp(F.dist / F.seg, 0, 1)), 10 * SC, 5 * SC); ctx.fill(); ctx.font = `${16 * SC}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('🛷', x + w * clamp(F.dist / F.seg, 0, 1), y + 4 * SC); ctx.fillText('🏠', x + w + 14 * SC, y + 4 * SC); }
    this.popups2(); vignette(.4, '10,6,40'); ctx.restore();
  },
  popups2() { Y.popups.forEach(p => { const [sx, sy] = p.room ? toScreen(p.x, p.y) : toScreen(p.x, p.y); ctx.save(); ctx.globalAlpha = Math.min(1, p.t); ctx.font = `${24 * SC}px Jua`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff6d0'; ctx.strokeStyle = 'rgba(80,35,10,.9)'; ctx.lineWidth = 5; ctx.strokeText(p.text, sx, sy); ctx.fillText(p.text, sx, sy); ctx.restore(); }); },
  house(x, h, t) {
    const base = 790, [wall, roof] = h.col, lit = true; const P = (px, py) => toScreen(x + px, base + py), rect = (px, py, w, hh, col, r = 6) => { const [sx, sy] = P(px, py); ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(sx, sy, w * SC, hh * SC, r * SC); ctx.fill(); };
    ctx.save(); const [bx, by] = P(110, 4); ctx.fillStyle = 'rgba(30,30,80,.35)'; ctx.beginPath(); ctx.ellipse(bx, by, 140 * SC, 14 * SC, 0, 0, 7); ctx.fill();
    rect(0, -120, 220, 120, wall, 8);
    ctx.fillStyle = roof; ctx.beginPath(); let p = P(-18, -118); ctx.moveTo(p[0], p[1]); p = P(110, -200); ctx.lineTo(p[0], p[1]); p = P(238, -118); ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fbfcff'; ctx.beginPath(); p = P(-18, -118); ctx.moveTo(p[0], p[1]); p = P(110, -200); ctx.lineTo(p[0], p[1]); p = P(238, -118); ctx.lineTo(p[0], p[1]); p = P(222, -122); ctx.lineTo(p[0], p[1]); p = P(110, -184); ctx.lineTo(p[0], p[1]); p = P(-2, -122); ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill();
    rect(50, -190, 26, 66, '#8a5a3a', 4); rect(44, -198, 38, 12, '#fbfcff', 6); rect(150, -88, 44, 44, '#ffd877', 8); rect(170, -88, 3, 44, 'rgba(120,70,30,.7)', 1); rect(150, -67, 44, 3, 'rgba(120,70,30,.7)', 1); rect(36, -64, 48, 64, '#7a4a2a', 10);
    ctx.globalCompositeOperation = 'lighter'; const [gx, gy] = P(172, -66); const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 90 * SC); g.addColorStop(0, 'rgba(255,200,110,.5)'); g.addColorStop(1, 'rgba(255,200,110,0)'); ctx.fillStyle = g; ctx.fillRect(gx - 90 * SC, gy - 90 * SC, 180 * SC, 180 * SC); ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 9; i++) { const [lx, ly] = P(6 + i * 26, -112 + Math.sin(i) * 3); ctx.fillStyle = ['#ff6b6b', '#ffd35b', '#6bd6ff', '#9bf08a'][i % 4]; ctx.globalAlpha = .75 + Math.sin(t * 3 + i) * .25; ctx.beginPath(); ctx.arc(lx, ly, 3.4 * SC, 0, 7); ctx.fill(); } ctx.globalAlpha = 1;
    const [nx, ny] = P(110, 34); ctx.font = `${18 * SC}px Jua`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff6d0'; ctx.fillText(`${h.kid}네 · ${diffLabel(h)}`, nx, ny); ctx.restore();
  },
  /* ---------- 잠입 그리기 ---------- */
  drawStealth(dt) {
    const t = G.t, S = Y.S, df = S.df, fl = 1 + Math.sin(t * 9) * .08 + Math.sin(t * 23) * .05;
    drawBG(bgs['room_' + ROOM.id]);
    if (ROOM.tint) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${ROOM.tint.join(',')})`; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ROOM.glows.forEach(([gx, gy, gr, gc, ga], gi) => glow(gx, gy, gr * (gi < 2 ? fl : 1), gc, ga + (gi === 2 ? Math.sin(t * 3) * .05 : 0))); if (ROOM.id === 'a') for (let i = 0; i < 7; i++) glow(1370 + (i % 3) * 55, 300 + i * 38, 24, ['255,90,90', '255,230,120', '120,200,255'][i % 3], .35 + Math.sin(t * 4 + i) * .25); ctx.restore();
    // 삐걱 판자 / 숨는 곳 안내
    for (const c of S.creaks) { const d = Math.hypot(S.x - c.x, S.y - c.y); if (d < 260) { const [x, y] = toScreen(c.x, c.y); ctx.save(); ctx.strokeStyle = `rgba(255,150,120,${.35 + Math.sin(t * 5) * .2})`; ctx.lineWidth = 3 * SC; ctx.shadowColor = 'rgba(255,150,120,.8)'; ctx.shadowBlur = 14 * SC; ctx.beginPath(); ctx.ellipse(x, y, 40 * SC, 16 * SC, 0, 0, 7); ctx.stroke(); ctx.restore(); } }
    if (S.watch) for (const [hx, hy] of ROOM.hides) { const [x, y] = toScreen(hx, hy); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(120,200,255,${.1 + Math.sin(t * 2) * .03})`; ctx.strokeStyle = 'rgba(170,225,255,0)'; ctx.lineWidth = 1.5 * SC; ctx.beginPath(); ctx.ellipse(x, y, 52 * SC, 22 * SC, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      const bob = Math.sin(t * 3 + hx) * 3 * SC, py = y - 34 * SC + bob; ctx.fillStyle = 'rgba(40,24,64,.82)'; ctx.strokeStyle = 'rgba(190,230,255,.9)'; ctx.lineWidth = 2 * SC; ctx.beginPath(); ctx.roundRect(x - 40 * SC, py - 13 * SC, 80 * SC, 26 * SC, 13 * SC); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 6 * SC, py + 13 * SC); ctx.lineTo(x, py + 21 * SC); ctx.lineTo(x + 6 * SC, py + 13 * SC); ctx.fillStyle = 'rgba(40,24,64,.82)'; ctx.fill();
      ctx.font = `${15 * SC}px Jua`; ctx.fillStyle = '#e8f6ff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🫥 C 숨기', x, py + 1 * SC); ctx.restore(); }
    // 구역 표시
    { const [fx, fy] = toScreen(...ROOM.fire), [tx, ty] = toScreen(...ROOM.tree); ctx.save(); ctx.lineWidth = 3 * SC; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 20; ctx.strokeStyle = S.placed ? 'rgba(255,240,140,.95)' : 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.ellipse(fx, fy, 85 * SC, 52 * SC, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = !S.placed ? 'rgba(255,240,140,.95)' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(tx, ty, 105 * SC, 65 * SC, 0, 0, 7); ctx.stroke(); ctx.restore(); }
    // 손전등 시야
    for (const p of S.actors) { if (!p.active) continue; const L = p.cone, half = .5, [px, py] = toScreen(p.x, p.y - 4); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(px, py, 0, px, py, L * SC); gr.addColorStop(0, `rgba(255,240,150,${.42 + S.detect * .3})`); gr.addColorStop(1, 'rgba(255,240,150,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(px, py); for (let k = 0; k <= 14; k++) { const a = p.ang - half + half * 2 * k / 14; ctx.lineTo(px + Math.cos(a) * L * SC, py + Math.sin(a) * L * YR * SC); } ctx.closePath(); ctx.fill(); ctx.restore(); }
    // 정렬 그리기
    const items = [];
    items.push({ y: ROOM.kid[1] - 2, d: () => { const [kx, ky] = toScreen(ROOM.kid[0], ROOM.kid[1]), sp = spr[S.h.kidImg || 'kid'], k = (S.h.kidH || 120) * SC / sp.height; ctx.save(); ctx.translate(kx, ky); ctx.rotate(S.wake ? 0 : -1.5); ctx.drawImage(sp, -sp.width * k / 2, -sp.height * k / 2, sp.width * k, sp.height * k); ctx.restore(); const nz = clamp(S.noise / 100, 0, 1); ctx.save(); ctx.font = `${(18 + nz * 10) * SC}px Jua`; ctx.fillStyle = nz > .7 ? '#ff8a7a' : '#fff'; ctx.textAlign = 'center'; ctx.fillText(S.wake ? '❗' : nz > .7 ? '😣' : '💤', kx + 10 * SC, ky - 70 * SC - Math.sin(t * 2) * 5 * SC); ctx.restore(); } });
    this.drawActors(items, t);
    items.push({ y: S.y, d: () => { const sd = santaDef(), invis = S.hide || S.cloak > 0; drawChar(spr[sd.img], S.x, S.y, 128, rDepth, { flip: S.face < 0, bob: S.moving ? Math.abs(Math.sin(t * (S.sneak || keys.shift ? 6 : 11))) * 6 : 0, alpha: S.hide ? .3 : invis ? .45 : 1, sy: (S.sneak || keys.shift) ? .9 : 1, hl: S.cloak > 0 });
      if (!S.placed && !S.hide) { const ws = S.h.wrapSel, [gx, gy] = toScreen(S.x + 36 * S.face, S.y - 120 * rDepth(S.y)); ctx.save(); ctx.fillStyle = ws ? ws.paper.color : '#e8484f'; ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 2 * SC; ctx.beginPath(); ctx.roundRect(gx - 14 * SC, gy - 14 * SC, 28 * SC, 28 * SC, 5 * SC); ctx.fill(); ctx.stroke(); ctx.fillStyle = ws ? ws.ribbon.color : '#ffe08a'; ctx.fillRect(gx - 2.5 * SC, gy - 14 * SC, 5 * SC, 28 * SC); ctx.fillRect(gx - 14 * SC, gy - 2.5 * SC, 28 * SC, 5 * SC); ctx.restore(); } } });
    items.sort((a, b) => a.y - b.y).forEach(i => i.d());
    // 놓은 선물
    if (S.placed) { const ws = S.h.wrapSel, [gx, gy] = toScreen(ROOM.tree[0] - 18, ROOM.tree[1] + 6); ctx.save(); ctx.fillStyle = ws ? ws.paper.color : '#e8484f'; ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 2 * SC; ctx.beginPath(); ctx.roundRect(gx - 20 * SC, gy - 20 * SC, 40 * SC, 40 * SC, 6 * SC); ctx.fill(); ctx.stroke(); ctx.fillStyle = ws ? ws.ribbon.color : '#ffe08a'; ctx.fillRect(gx - 3 * SC, gy - 20 * SC, 6 * SC, 40 * SC); ctx.fillRect(gx - 20 * SC, gy - 3 * SC, 40 * SC, 6 * SC); ctx.font = `${16 * SC}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(ws ? ws.sticker.emoji : '🎁', gx, gy + 6 * SC); ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ROOM.tree[0] - 18, ROOM.tree[1], 80, '255,230,130', .4); ctx.restore(); }
    // 안내 말풍선
    const near = (a, b, r) => Math.hypot(S.x - a, (S.y - b) / YR) < r, say = (txt) => { const [x, y] = toScreen(S.x, S.y - 150 * rDepth(S.y)); ctx.save(); ctx.font = `${17 * SC}px Jua`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff6d0'; ctx.strokeStyle = 'rgba(80,35,10,.9)'; ctx.lineWidth = 5; ctx.strokeText(txt, x, y); ctx.fillText(txt, x, y); ctx.restore(); };
    if (S.state === 'play') { if (!S.placed && near(...ROOM.tree, 105)) say(S.moving ? '멈춰서 Space를 꾹!' : 'Space 꾹! 🎁'); else if (S.placed) say('↩ 벽난로로 돌아가요'); else if (S.hide) say('🫣 숨는 중… (움직이면 나가요)'); }
    if (/debug/.test(location.search)) { ctx.save(); ctx.lineWidth = 2; ROOM.polys.forEach(P => { ctx.strokeStyle = '#0f0'; ctx.beginPath(); P.forEach(([x, y], i) => { const [a, b] = toScreen(x, y); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath(); ctx.stroke(); }); ctx.strokeStyle = '#f33'; ROOM.blocks.forEach(([cx, cy, rx, ry]) => { const [a, b] = toScreen(cx, cy); ctx.beginPath(); ctx.ellipse(a, b, rx * SC, ry * SC, 0, 0, 7); ctx.stroke(); }); ctx.fillStyle = '#ff0'; [...ROOM.creakCand, ...(ROOM.seats || []), ...(ROOM.via || []), ROOM.fire, ROOM.tree, ROOM.door].forEach(([x, y]) => { const [a, b] = toScreen(x, y); ctx.fillRect(a - 4, b - 4, 8, 8); }); ctx.restore(); }
    sparkFx(dt); this.popups2(); vignette(.5, '14,6,24');
    if (df.timer) { const k = 1 - clamp(S.timer / df.timer, 0, 1); ctx.fillStyle = `rgba(255,170,90,${k * .22})`; ctx.fillRect(0, 0, VW, VH); }
  },
  /* 어른·식탁·강아지 그리기 */
  drawActors(items, t) {
    const S = Y.S, df = S.df, tint = (deg, fn) => { ctx.save(); if (deg) ctx.filter = deg; fn(); ctx.restore(); };
    S.actors.forEach(p => {
      if (p.k === 'guest' && (p.state === 'away' || p.state === 'enter')) return;
      items.push({ y: p.y, d: () => {
        const sit = p.k === 'diner' && p.state === 'sit', walking = !sit && !(p.pause > 0) && !(p.goto && p.goto.arr);
        tint(p.tint, () => drawChar(spr[p.img || 'parent'], p.x, p.y + (sit ? 8 : 0), p.k === 'guest' ? 142 : 150, rDepth, { flip: Math.cos(p.ang) < 0, sy: sit ? .86 : 1, bob: walking ? Math.abs(Math.sin(t * 6)) * 5 : 0 }));
        const [bx, by] = toScreen(p.x, p.y - 160 * rDepth(p.y)); ctx.save(); ctx.fillStyle = '#fff'; ctx.font = `${22 * SC}px sans-serif`; ctx.textAlign = 'center';
        if (sit) ctx.fillText(p.t < 1.4 ? '❕' : '🍽', bx, by + 6 * SC - (p.t < 1.4 ? Math.abs(Math.sin(t * 12)) * 6 : 0)); else if (p.k === 'guest') ctx.fillText('👋', bx, by); else if (p.k === 'diner' && p.state === 'look') ctx.fillText('👀', bx, by);
        ctx.restore();
      } });
    });
    const d = S.dog; if (d) items.push({ y: d.y, d: () => {
      const [bx, by] = toScreen(ROOM.dogBed[0], ROOM.dogBed[1] + 14); ctx.save(); ctx.fillStyle = '#b3534a'; ctx.strokeStyle = '#fff1d0'; ctx.lineWidth = 3 * SC; ctx.beginPath(); ctx.ellipse(bx, by, 62 * SC, 24 * SC, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
      const [x, y] = toScreen(d.x, d.y), sz = 58 * SC * rDepth(d.y), sleeping = d.state === 'sleep', run = d.state === 'chase';
      ctx.save(); ctx.translate(x, y - sz * .45 - (run ? Math.abs(Math.sin(t * 16)) * 8 * SC : 0)); ctx.scale(d.face >= 0 ? -1 : 1, 1); ctx.fillStyle = '#fff'; ctx.font = `${sz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(sleeping ? '🐶' : '🐕', 0, 0); ctx.restore();
      ctx.save(); ctx.fillStyle = '#fff'; ctx.font = `${20 * SC}px sans-serif`; ctx.textAlign = 'center'; const ic = sleeping ? '💤' : run ? '❗' : d.state === 'dist' ? '🦴' : d.bark > 0 ? '🔊' : '', yy = y - sz - 4 * SC; if (ic) ctx.fillText(ic, x, yy);
      if (d.alert > .05 && !run) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x - 24 * SC, yy - 22 * SC, 48 * SC, 6 * SC); ctx.fillStyle = '#ff7a5a'; ctx.fillRect(x - 24 * SC, yy - 22 * SC, 48 * SC * Math.min(1, d.alert), 6 * SC); } ctx.restore();
    } });
  },
  ptr(wx, wy) { if (Y.mode === 'flight') Y.ty = wy; else if (Y.mode === 'stealth' && Y.S.state === 'play') { if (roomWalk(wx, wy)) { Y.S.tx = wx; Y.S.ty = wy; Y.S.hide = false; } } },
  move(wx, wy) { if (Y.mode === 'flight') Y.ty = wy; },
  key(e) {
    if (Y.mode !== 'stealth' || !Y.S || Y.S.state !== 'play') return; const S = Y.S;
    if (e.code === 'Space') e.preventDefault();
    if (e.key.toLowerCase() === 'c') { if (S.hide) S.hide = false; else { const sp = ROOM.hides.find(([x, y]) => Math.hypot(S.x - x, (S.y - y) / YR) < 80); if (sp && S.watch) { S.hide = true; S.x = sp[0]; S.y = sp[1]; S.tx = null; } else toast('숨을 수 있는 곳(파란 표시) 가까이에서 C!', 1600); } }
    const it = D.items.find(i => i.key === e.key && i.use === 'stealth'); if (it) actions.useItem({ id: it.id });
  },
};
actions.sneakTog = () => { if (Y.S) { Y.S.sneak = !Y.S.sneak; SCENES.delivery.stealthHud(); } };
actions.useItem = d => {
  const S = Y.S; if (!S || S.state !== 'play') return; const it = D.items.find(i => i.id === d.id); if (!(SAVE.items[it.id] > 0)) { toast(`${it.emoji} ${it.name}이 없어요 (상점에서 살 수 있어요)`); return; }
  if (it.id === 'sock' && S.sock) return; if (it.id === 'cloak' && S.cloak > 0) return; if (it.id === 'hourglass' && S.freeze > 0) return;
  if (it.id === 'bone' && !S.dog) { toast('이 집엔 강아지가 없어요 🐶'); return; } if (it.id === 'cloak' && !S.watch) { toast('어른이 없는 집이에요'); return; } if (it.id === 'hourglass' && !S.watch && !S.df.timer) { toast('이 집엔 필요 없어요'); return; }
  SAVE.items[it.id]--; persist();
  if (it.id === 'sock') { S.sock = true; toast('🧦 이 집에서는 발소리가 나지 않아요!'); } else if (it.id === 'dust') { S.dust = 8; S.noise = 0; toast('💤 꿀잠 가루! 아이가 8초간 깊이 잠들었어요'); } else if (it.id === 'cloak') { S.cloak = 10; toast('🫥 투명 망토! 10초간 부모님 눈에 안 보여요'); } else if (it.id === 'hourglass') { S.freeze = 8; toast('⏳ 시간이 멈췄어요! 8초간'); } else if (it.id === 'bone') { const d = S.dog; d.state = 'dist'; d.t = D.dog.distract; d.alert = 0; d.tx = clamp(S.x + 70 * S.face, 200, 1400); d.ty = S.y + 20; toast('🦴 강아지가 뼈다귀에 푹 빠졌어요!'); }
  burst(S.x, S.y - 60, 16, '200,230,255'); SCENES.delivery.stealthHud();
};
actions.retry = () => { const h = Y.S.h; h.tries++; SCENES.delivery.startStealth(); };
actions.giveup = () => { ov.innerHTML = ''; SCENES.delivery.finishHouse('fail'); };

/* =====================================================================
   씬: 결산
   ===================================================================== */
let RS = null;
SCENES.result = {
  enter({ houses }) {
    const X = D.xp, nOrders = houses.length, st = V.stat, acc = st.brought ? st.correct / st.brought : 0;
    const cnt = { perfect: 0, good: 0, ok: 0, fail: 0 }; houses.forEach(h => cnt[h.res]++);
    const wq = { perfect: 0, good: 0, ok: 0 }; houses.forEach(h => wq[h.wrapQ || 'ok']++);
    const xpOrders = nOrders * X.perOrder, xpAcc = Math.round(acc * X.accuracyMax), xpWrap = wq.perfect * X.wrap.perfect + wq.good * X.wrap.good, xpDel = houses.reduce((a, h) => a + (h.xp || 0), 0), gain = xpOrders + xpAcc + xpWrap + xpDel;
    const coinWrap = wq.perfect * D.coins.wrap.perfect + wq.good * D.coins.wrap.good, coinDel = houses.reduce((a, h) => a + (h.coins || 0), 0);
    const before = SAVE.xp, lvBefore = levelOf(before); SAVE.xp += gain; SAVE.coins += coinWrap; SAVE.day++; const lvAfter = level(); persist();
    const ups = []; for (let l = lvBefore + 1; l <= lvAfter; l++) if (D.perks[l]) ups.push(`<b>Lv.${l}</b> · ${D.perks[l].text}`);
    const nextOpen = D.regions.filter(R => R.stage <= lvAfter && R.stage > lvBefore).map(R => `🗺 새 마을 열림: ${R.stage}단계 ${R.name}`);
    const hearts = houses.reduce((a, h) => a + { perfect: 3, good: 2, ok: 1, fail: 0 }[h.res], 0), max = houses.length * 3, stars = Math.max(1, Math.round(hearts / max * 5));
    RS = { lvAfter };
    setUI(`${topbar(5)}<div id="result"><div class="sheet"><img class="mascot" src="${(spr[santaDef().img] && spr[santaDef().img].toDataURL) ? spr[santaDef().img].toDataURL() : ''}" alt=""><h2>🎉 ${region().name} · 오늘의 결산</h2>
      <div style="text-align:center;font-size:30px" class="stars">${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}</div>
      <div class="row"><span>🎁 배달한 선물</span><b>${cnt.perfect + cnt.good + cnt.ok} / ${nOrders}개</b></div>
      <div class="hero"><b>+${gain} XP</b><span>🪙 +${coinDel + coinWrap + Y.flightCoins} 별조각</span></div>
      <details class="more"><summary>📋 자세히 보기</summary>
      <div class="row"><span>💗 잠입 (완벽 / 좋음 / 아쉬움 / 포기)</span><b>${cnt.perfect} / ${cnt.good} / ${cnt.ok} / ${cnt.fail}</b></div>
      <div class="row"><span>🎀 포장 (완벽 / 좋음 / 보통)</span><b>${wq.perfect} / ${wq.good} / ${wq.ok}</b></div>
      <div class="row"><span>💌 판정 정확도${st.twistTotal ? ` (반전 ${st.twistRight}/${st.twistTotal})` : ''}</span><b>${Math.round(acc * 100)}%</b></div>
      <div class="row"><span>✨ 경험치 · 주문 ${nOrders}건</span><b>+${xpOrders}</b></div><div class="row"><span>✨ 경험치 · 판정 보너스</span><b>+${xpAcc}</b></div><div class="row"><span>✨ 경험치 · 포장 보너스</span><b>+${xpWrap}</b></div><div class="row"><span>✨ 경험치 · 배달 보너스 (난이도 배수)</span><b>+${xpDel}</b></div>
      <div class="row" style="font-size:18px"><span>⭐ 총 획득</span><b>+${gain} XP</b></div>
      <div class="row"><span>🪙 별조각 (배달 ${coinDel} · 포장 ${coinWrap} · 비행 ${Y.flightCoins})</span><b>+${coinDel + coinWrap + Y.flightCoins}</b></div>
      </details>
      <div style="margin-top:10px">Lv.${lvAfter} <span style="opacity:.7">(${SAVE.xp} XP)</span> · 🪙 ${SAVE.coins}</div><div class="bar"><i id="rbar" style="width:${lvPctAt(before)}%"></i></div>
      ${ups.length ? `<div class="lvup">🎊 레벨 업!<br>${ups.join('<br>')}${nextOpen.length ? '<br>' + nextOpen.join('<br>') : ''}</div>` : ''}
      <div style="display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap"><button class="btn hot big" data-act="toMap">🗺 지도로</button>${lvAfter >= 2 ? '<button class="btn big" data-act="shop">🛍 상점</button>' : ''}<button class="btn big" data-act="home">🏠 타이틀</button></div></div></div>`);
    setTimeout(() => { const b = $('rbar'); if (b) b.style.width = lvPct() + '%'; }, 200);
    G.sparks.length = 0; for (let i = 0; i < 40; i++) setTimeout(() => burst(200 + Math.random() * 1100, 200 + Math.random() * 300, 10, '255,225,140', 160), i * 60);
  },
  update() {},
  draw(dt) { const t = G.t; drawBG(bgs.sky); ctx.fillStyle = 'rgba(15,8,40,.35)'; ctx.fillRect(0, 0, VW, VH); ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 26; i++) { const sx = (i * 197 % 1536), sy = (i * 83 % 520); glow(sx, sy, 16, '255,240,200', Math.max(0, (.35 + Math.sin(t * 2 + i) * .3) * .5)); } ctx.restore(); sparkFx(dt); snowFx(dt, t);
    // 결산 색종이 — 폴리시 v2
    const cf = RS.cf || (RS.cf = Array.from({ length: 110 }, (_, i) => ({ x: (i * 61 % 1536), y: -((i * 29) % 760) + 120, v: 70 + i % 7 * 22, w: 14 + i % 4 * 5, c: ['#ff6b6b', '#ffd35b', '#6bd6ff', '#9bf08a', '#ff9ad5'][i % 5], ph: i })));
    cf.forEach(p => { p.y += p.v * dt; p.x += Math.sin(t * 2 + p.ph) * 30 * dt; if (p.y > 900) p.y = -20; const [sx, sy] = toScreen(p.x, p.y); ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * 3 + p.ph); ctx.fillStyle = p.c; ctx.globalAlpha = 1; ctx.fillRect(-p.w * SC / 2, -p.w * SC / 4, p.w * SC, p.w * SC / 2); ctx.restore(); }); },
};
