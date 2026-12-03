// implements SPEC-001 / SPEC-004 — 공용: 데이터·세이브·그리기·조명·UI·상점·지도
const D = {};
const IMGS = ['santa_0', 'santa_1', 'santa_2', 'santa_3', 'santa_4', 'santa_5', 'elf_wood', 'elf_sew', 'elf_mech', 'elf_paint', 'elf_wrap', 'elf_check',
  'ruby', 'reindeer_snow', 'reindeer_acorn', 'reindeer_star', 'snowman', 'owl', 'gingerbread', 'sleigh', 'kid', 'parent', 'kid_girl', 'kid_boy', 'kid_toddler', 'parent_mom', 'parent_grandpa', 'guest_neighbor', 'fl_ground', 'cloud_storm'];
const spr = {}, bgs = {};
const $ = id => document.getElementById(id);
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('load fail ' + src)); i.src = src; });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- 크로마키 ---------- */
function keyOut(img, maxH = 520) {
  const sc = Math.min(1, maxH / img.height), w = Math.round(img.width * sc), h = Math.round(img.height * sc);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h), p = d.data; let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2], dom = g - Math.max(r, b);
    const bgness = clamp((g - 140) / 70, 0, 1) * clamp((dom - 38) / 55, 0, 1);
    const a = Math.round(255 * (1 - bgness));
    if (bgness > 0.02 && bgness < 1) p[i + 1] = Math.min(g, Math.max(r, b) + 4);
    else if (bgness === 0 && dom > 12 && g > 120) p[i + 1] = Math.max(r, b) + 6;
    p[i + 3] = a;
    if (a > 40) { const px = (i / 4) % w, py = (i / 4 / w) | 0; if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py; }
  }
  x.putImageData(d, 0, 0);
  const cw = maxX - minX + 1, ch = maxY - minY + 1, out = document.createElement('canvas'); out.width = cw; out.height = ch;
  out.getContext('2d').drawImage(c, minX, minY, cw, ch, 0, 0, cw, ch); return out;
}

/* ---------- 캔버스 / 좌표 (배경 1536x864 기준, cover) ---------- */
const cv = $('c'), ctx = cv.getContext('2d');
const BG_W = 1536, BG_H = 864;
let VW, VH, DPR, SC, OX, OY;
function resize() { DPR = Math.min(devicePixelRatio || 1, 2); VW = innerWidth; VH = innerHeight; cv.width = VW * DPR; cv.height = VH * DPR; SC = Math.max(VW / BG_W, VH / BG_H); OX = (VW - BG_W * SC) / 2; OY = (VH - BG_H * SC) / 2; }
addEventListener('resize', resize); resize();
const toScreen = (x, y) => [OX + x * SC, OY + y * SC], toWorld = (sx, sy) => [(sx - OX) / SC, (sy - OY) / SC];

/* ---------- 저장 / 상태 ---------- */
let SAVE = { santaIdx: 0, xp: 0, stage: 1, day: 1, started: false, coins: 20, wages: {}, items: { sock: 1, dust: 0, cloak: 0, hourglass: 0, shield: 0 } };
try { const s = JSON.parse(localStorage.getItem('santa-save-v3')); if (s) SAVE = { ...SAVE, ...s, items: { ...SAVE.items, ...(s.items || {}) }, wages: { ...(s.wages || {}) } }; } catch (e) {}
const persist = () => { try { localStorage.setItem('santa-save-v3', JSON.stringify(SAVE)); } catch (e) {} };
const levelOf = xp => { let lv = 1; for (const L of D.levels) if (xp >= L.xp) lv = L.lv; return lv; };
const level = () => levelOf(SAVE.xp);
const perk = () => D.perks[Math.min(6, level())];
const region = () => D.regions[SAVE.stage - 1];
const G = { scene: null, t: 0, phase: 'dusk', snow: [], sparks: [], bubble: null, bokeh: [] };
for (let i = 0; i < 150; i++) G.snow.push({ x: Math.random() * BG_W, y: Math.random() * BG_H, v: 20 + Math.random() * 40, r: .8 + Math.random() * 2.2, ph: Math.random() * 6 });
for (let i = 0; i < 40; i++) G.bokeh.push({ x: Math.random() * BG_W, y: 200 + Math.random() * 640, r: 5 + Math.random() * 12, ph: Math.random() * 6, c: ['255,200,110', '255,120,100', '255,235,160', '150,230,170'][i % 4] });

let toastT; function toast(m, ms = 2600) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }

/* ---------- 공용 그리기 ---------- */
function glow(x, y, r, col, a) { const [sx, sy] = toScreen(x, y), rr = r * SC, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); }
function glint(x, y, r, a, t) { const [sx, sy] = toScreen(x, y), rr = r * SC; ctx.save(); ctx.translate(sx, sy); ctx.rotate(t * .3); ctx.strokeStyle = `rgba(255,240,200,${a})`; ctx.lineWidth = 1.6 * SC; ctx.beginPath(); ctx.moveTo(-rr, 0); ctx.lineTo(rr, 0); ctx.moveTo(0, -rr); ctx.lineTo(0, rr); ctx.stroke(); ctx.restore(); }
function drawBG(img, a = 1) { if (a !== 1) ctx.globalAlpha = a; ctx.drawImage(img, OX, OY, BG_W * SC, BG_H * SC); ctx.globalAlpha = 1; }
function drawChar(sp, x, y, h, depth, o = {}) {
  const sc = depth(y) * (o.sc || 1), k = h * sc / sp.height, w = sp.width * k, hh = sp.height * k, [sx, sy] = toScreen(x, y);
  if (!o.noShadow) { ctx.save(); ctx.translate(sx, sy); ctx.scale(1, .3); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * .5 * SC); g.addColorStop(0, 'rgba(30,18,60,.5)'); g.addColorStop(1, 'rgba(30,18,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w * .5 * SC, 0, 7); ctx.fill(); ctx.restore(); }
  ctx.save(); if (o.alpha != null) ctx.globalAlpha = o.alpha; ctx.translate(sx, sy - (o.bob || 0) * SC); ctx.rotate(o.rot || 0); ctx.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1);
  if (o.hl) { ctx.shadowColor = 'rgba(255,230,120,.95)'; ctx.shadowBlur = 24 * SC; }
  if (o.mid) ctx.drawImage(sp, -w / 2 * SC, -hh / 2 * SC, w * SC, hh * SC); else ctx.drawImage(sp, -w / 2 * SC, -hh * SC, w * SC, hh * SC);
  ctx.restore(); return { w, h: hh };
}
function drawBubble(b, dt) {
  b.t -= dt; if (b.t <= 0) { G.bubble = null; return; }
  const [sx, sy] = toScreen(b.x, b.y); ctx.save(); ctx.font = `${Math.max(14, 16 * SC)}px Jua, sans-serif`;
  const tw = ctx.measureText(b.text).width, pw = tw + 28, ph = 38 * Math.max(.8, SC), x = Math.min(VW - pw / 2 - 8, Math.max(pw / 2 + 8, sx));
  ctx.globalAlpha = Math.min(1, b.t * 2); ctx.fillStyle = '#fff8e8'; ctx.strokeStyle = '#e2b65a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(x - pw / 2, sy - ph - 8, pw, ph, 14); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx - 8, sy - 9); ctx.lineTo(sx, sy + 2); ctx.lineTo(sx + 8, sy - 9); ctx.fill();
  ctx.fillStyle = '#4a2f22'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.text, x, sy - ph / 2 - 8); ctx.restore();
}
function snowFx(dt, t, a = .85) {
  ctx.save(); ctx.fillStyle = `rgba(255,255,255,${a})`;
  for (const f of G.snow) { f.y += f.v * dt; f.x += Math.sin(t * .8 + f.ph) * 10 * dt; if (f.y > BG_H + 10) { f.y = -10; f.x = Math.random() * BG_W; } const [sx, sy] = toScreen(f.x, f.y); ctx.beginPath(); ctx.arc(sx, sy, f.r * SC, 0, 7); ctx.fill(); }
  ctx.restore();
}
function sparkFx(dt) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; G.sparks = G.sparks.filter(p => (p.life -= dt * 1.1) > 0);
  for (const p of G.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g ?? 60) * dt; const [sx, sy] = toScreen(p.x, p.y); ctx.fillStyle = `rgba(${p.c},${p.life})`; ctx.beginPath(); ctx.arc(sx, sy, (p.r || 2.6) * SC * p.life + .5, 0, 7); ctx.fill(); }
  ctx.restore();
}
const burst = (x, y, n, c = '255,225,140', pow = 110) => { for (let i = 0; i < n; i++) G.sparks.push({ x, y, vx: (Math.random() - .5) * pow, vy: -40 - Math.random() * pow * .8, life: 1, c }); };
function vignette(a = .5, col = '20,8,40') { const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .4, VW / 2, VH / 2, Math.max(VW, VH) * .78); vg.addColorStop(0, `rgba(${col},0)`); vg.addColorStop(1, `rgba(${col},${a})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH); }

/* ---------- 마을 배경 + 조명 (SPEC-004 R-3) ---------- */
const lightK = ph => ph === 'night' ? 1.25 : ph === 'dusk' ? .85 : .1;
function drawStageBG(R, ph) {
  const day = bgs[R.id + 'd'], night = bgs[R.id + 'n'];
  if (ph === 'day') drawBG(day);
  else if (ph === 'night') { drawBG(night); ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(205,215,255,1)'; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
  else { drawBG(day); drawBG(night, .72); ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,150,90,.55)'; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
}
function stageLights(R, ph, t) {
  const k = lightK(ph), fl = 1 + Math.sin(t * 9) * .08 + Math.sin(t * 23) * .05;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  if (ph === 'day') { const g = ctx.createRadialGradient(VW * .85, 0, 0, VW * .85, 0, VW * .7); g.addColorStop(0, 'rgba(255,245,210,.22)'); g.addColorStop(1, 'rgba(255,245,210,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
  if (R.aurora && ph !== 'day') for (let i = 0; i < 3; i++) { const [sx, sy] = toScreen(300 + i * 450 + Math.sin(t * .4 + i) * 90, 90); const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 330 * SC); g.addColorStop(0, `rgba(${i % 2 ? '170,110,255' : '90,255,190'},${.2 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(sx - 340 * SC, sy - 200 * SC, 680 * SC, 420 * SC); }
  const f = R.fire;
  glow(f[0], f[1] - 8, 260 * fl, '255,140,50', (.3 + .22 * k) * 1); glow(f[0], f[1] - 55, 100 * fl, '255,205,110', .42 + .2 * k); glow(f[0], f[1] - 120, 55 * fl, '255,235,170', .28);
  R.windows.forEach((w, i) => glow(w[0], w[1], 40, '255,190,100', (.3 + Math.sin(t * 1.3 + i * 1.7) * .07) * k));
  R.lamps.forEach((w, i) => { glow(w[0], w[1] - 26, 78, '255,190,110', (.36 + Math.sin(t * 2 + i) * .06) * k); if (k > .5) glint(w[0], w[1] - 26, 22 + Math.sin(t * 3 + i) * 5, .55 * Math.min(1, k), t + i); });
  if (R.tree) glow(R.tree[0], R.tree[1] + 40, 200, '255,225,140', (.22 + Math.sin(t * 3) * .05) * k);
  if (R.carousel) { glow(R.carousel[0], R.carousel[1], 160, '255,170,230', (.22 + Math.sin(t * 2) * .05) * k); }
  if (ph !== 'day') for (const b of G.bokeh) { const a = (.1 + Math.sin(t * 1.3 + b.ph) * .07) * k; if (a > .01) glow(b.x, b.y + Math.sin(t * .5 + b.ph) * 8, b.r * 3, b.c, a); }
  ctx.restore();
  // 모닥불 불씨
  if (Math.random() < .55) G.sparks.push({ x: f[0] + (Math.random() - .5) * 26, y: f[1] - 24, vx: (Math.random() - .5) * 22, vy: -34 - Math.random() * 56, life: 1, c: '255,190,90', g: -6 });
}

/* ---------- UI 공용 ---------- */
const ui = $('ui'), ov = $('ov'); const actions = {};
const clickRoute = e => { const a = e.target.closest('[data-act]'); if (a && actions[a.dataset.act]) actions[a.dataset.act](a.dataset, a); };
ui.addEventListener('click', clickRoute); ov.addEventListener('click', clickRoute);
const setUI = html => { ui.innerHTML = html; ov.innerHTML = ''; };
const stepsHTML = n => ['① 편지 수집', '② 공방 생산', '③ 포장·휴식', '④ 선물 배달', '⑤ 결산'].map((s, i) => `<div class="step ${i + 1 === n ? 'on' : i + 1 < n ? 'ok' : ''}">${s}</div>`).join('');
function lvPctAt(xp) { const lv = levelOf(xp), cur = D.levels.find(l => l.lv === lv), nxt = D.levels.find(l => l.lv === lv + 1); if (!nxt) return 100; return Math.round((xp - cur.xp) / (nxt.xp - cur.xp) * 100); }
const lvPct = () => lvPctAt(SAVE.xp);
const coinsHTML = () => `<div id="coins" class="panel"><span>🪙 <b id="coinN">${SAVE.coins}</b></span>${level() >= 2 ? '<button data-act="shop">🛍 마법 상점</button>' : '<span style="opacity:.6;font-size:12px">🛍 Lv.2 오픈</span>'}</div>`;
const topbar = n => `<div id="brand" class="panel"><h1>🎄 반짝반짝 산타 공방</h1><small>${region().stage}단계 ${region().name} · ${SAVE.day}일째</small></div>
  <div id="steps" class="panel">${stepsHTML(n)}</div>
  <div id="lvl" class="panel"><div class="row" style="margin:0"><span>⭐ Lv.${level()}</span><span>${SAVE.xp} XP</span></div><div class="bar"><i style="width:${lvPct()}%"></i></div></div>${coinsHTML()}`;
const refreshCoins = () => { const c = $('coinN'); if (c) c.textContent = SAVE.coins; };
const santaDef = () => D.santas[SAVE.santaIdx];
function go(name, arg) { const s = SCENES[name]; if (G.scene && G.scene.exit) G.scene.exit(); G.scene = s; G.sceneName = name; G.bubble = null; ov.innerHTML = ''; s.enter(arg); }
const SCENES = {};

cv.addEventListener('pointerdown', e => { const [wx, wy] = toWorld(e.clientX, e.clientY); if (G.scene && G.scene.ptr) G.scene.ptr(wx, wy, e); });
cv.addEventListener('pointermove', e => { const [wx, wy] = toWorld(e.clientX, e.clientY); if (G.scene && G.scene.move) G.scene.move(wx, wy, e); });
const keys = {};
addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (e.shiftKey) keys.shift = true; if (G.scene && G.scene.key) G.scene.key(e); });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; if (!e.shiftKey) keys.shift = false; });

/* ---------- 포장 취향 (SPEC-003 R-7) — 편지 id 로 결정적 ---------- */
function prefOf(id) { const W = D.wrapGame; return { paper: W.papers[(id * 7) % W.papers.length], ribbon: W.ribbons[(id * 3) % W.ribbons.length], sticker: W.stickers[(id * 5) % W.stickers.length] }; }
const prefText = p => `${p.paper.name} 포장지 · ${p.ribbon.name} 리본 · ${p.sticker.emoji} ${p.sticker.name} 스티커`;

/* ---------- 마법 상점 ---------- */
function shopHTML() {
  return `<div class="overlay"><div class="shopbox"><h2>🛍 마법 상점</h2><div style="text-align:center;margin-bottom:6px">🪙 내 별조각 <b id="shopCoins">${SAVE.coins}</b></div>
    ${D.items.map(it => `<div class="item"><div class="em">${it.emoji}</div><div class="tx"><b>${it.name}</b> <span style="opacity:.7">(보유 ${SAVE.items[it.id] || 0})</span><small>${it.desc}${it.use === 'stealth' ? ` · 잠입 중 [${it.key}]키` : ''}</small></div><button data-act="buy" data-id="${it.id}" ${SAVE.coins < it.price ? 'disabled' : ''}>🪙 ${it.price}</button></div>`).join('')}
    <div style="text-align:center;margin-top:12px"><button class="btn" data-act="closeOv">닫기</button></div></div></div>`;
}
actions.shop = () => { if (level() < 2) { toast('🛍 상점은 Lv.2에 열려요'); return; } ov.innerHTML = shopHTML(); };
actions.closeOv = () => { ov.innerHTML = ''; };
actions.buy = d => { const it = D.items.find(i => i.id === d.id); if (SAVE.coins < it.price) { toast('별조각이 부족해요'); return; } SAVE.coins -= it.price; SAVE.items[it.id] = (SAVE.items[it.id] || 0) + 1; persist(); ov.innerHTML = shopHTML(); refreshCoins(); toast(`${it.emoji} ${it.name} 구입!`); };

/* =====================================================================
   씬: 타이틀 / 지도(5단계 선택)
   ===================================================================== */
function santaCards() { return D.santas.map((s, i) => `<button class="card ${i === SAVE.santaIdx ? 'on' : ''}" data-act="pick" data-i="${i}"><img alt="" src="${spr[s.img].toDataURL()}"><b>${s.name}</b><span>${s.tag}</span></button>`).join(''); }
SCENES.title = {
  enter() {
    const cont = SAVE.started && (SAVE.xp > 0 || SAVE.day > 1);
    setUI(`<div id="title"><h1>🎄 반짝반짝 산타 공방</h1><p>편지를 읽고, 선물을 만들고, 몰래몰래 온 마을에 배달해요</p>
      <div id="cards">${santaCards()}</div><div id="pick"></div>
      <div style="display:flex;gap:10px;margin-top:8px"><button class="btn hot big" data-act="start">${cont ? '▶ 이어하기' : '🎁 시작하기'}</button>${cont ? '<button class="btn big" data-act="reset">처음부터</button>' : ''}</div></div>`);
    this.pickInfo();
  },
  pickInfo() { const s = santaDef(); $('pick').innerHTML = `<b>${s.name}</b> · ${s.tag}<br>${s.desc}`; },
  update() {},
  draw(dt) {
    const t = G.t, R = D.regions[0]; drawBG(bgs.s1n); ctx.fillStyle = 'rgba(25,10,50,.25)'; ctx.fillRect(0, 0, VW, VH);
    stageLights(R, 'night', t); sparkFx(dt); snowFx(dt, t); vignette(.4);
  },
};
actions.pick = d => { SAVE.santaIdx = +d.i; persist(); document.querySelectorAll('.card').forEach(c => c.classList.toggle('on', +c.dataset.i === SAVE.santaIdx)); if (G.sceneName === 'title') SCENES.title.pickInfo(); else toast(`${santaDef().name} 선택!`); };
actions.start = () => { SAVE.started = true; persist(); go('map'); };
actions.reset = () => { SAVE = { santaIdx: SAVE.santaIdx, xp: 0, stage: 1, day: 1, started: true, coins: 20, wages: {}, items: { sock: 1, dust: 0, cloak: 0, hourglass: 0, shield: 0 } }; persist(); go('map'); };

SCENES.map = {
  enter() {
    const lv = level();
    setUI(`${topbar(0).replace(stepsHTML(0), '<div class="step on">🗺 어느 마을로 갈까요?</div>')}
      <div class="mapwrap"><h1>🗺 크리스마스 마을 지도</h1><div class="stages">${D.regions.map(R => { const open = lv >= R.stage;
        return `<button class="stg ${open ? '' : 'lock'} ${R.stage === SAVE.stage ? 'cur' : ''}" data-act="${open ? 'pickStage' : 'locked'}" data-s="${R.stage}"><img alt="" src="${R.day}"><div class="in"><b>${R.stage}. ${R.name}</b>${R.tag}<br>${open ? `<span style="color:#9be0b0">${R.letters.length}통의 편지</span>` : `🔒 Lv.${R.stage} 에 열려요`}</div></button>`; }).join('')}</div>
        <div style="font-size:13px;opacity:.85">레벨이 오를수록 새 마을이 열려요 · 지난 마을도 다시 갈 수 있어요</div>
        <button class="btn" data-act="home">🏠 타이틀</button></div>`);
  },
  update() {},
  draw(dt) { const t = G.t, R = region(); drawBG(bgs[R.id + 'n']); ctx.fillStyle = 'rgba(15,8,40,.35)'; ctx.fillRect(0, 0, VW, VH); stageLights(R, 'night', t); sparkFx(dt); snowFx(dt, t); vignette(.5); },
};
actions.pickStage = d => { SAVE.stage = +d.s; persist(); go('village'); };
actions.locked = d => toast(`🔒 Lv.${d.s} 이 되면 열려요 — 경험치를 모아봐요!`);
actions.home = () => go('title');
actions.toMap = () => go('map');

// 동글동글한 게이지 (폴리시 v6) — 디버그 바처럼 보이지 않도록 알약 모양 + 하이라이트
function pillBar(x, y, w, h, f, col) {
  const r = h / 2; ctx.save();
  ctx.fillStyle = 'rgba(40,22,36,.62)'; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5); ctx.fill();
  const fw = Math.max(h, w * Math.max(0, Math.min(1, f))); ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y, fw, h, r); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.roundRect(x + 1, y + 1, Math.max(0, fw - 2), h * .38, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, r + 1.5); ctx.stroke(); ctx.restore();
}
