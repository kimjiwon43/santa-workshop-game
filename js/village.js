// implements SPEC-001 R-2/R-3 · SPEC-004 R-3/R-5/R-6 — 마을: 편지 판정(반전·힌트), 낮/저녁/밤
const vDepth = y => 0.8 + (y - 450) / 400 * 0.35;
const V = {};
function walkable(R, x, y) { const [x0, y0, x1, y1] = R.walk.rect; if (x < x0 || x > x1 || y < y0 || y > y1) return false; for (const [cx, cy, rx, ry] of R.walk.blocks) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) return false; return true; }
function nearestWalk(R, x, y) { const [x0, y0, x1, y1] = R.walk.rect; x = clamp(x, x0, x1); y = clamp(y, y0, y1); if (walkable(R, x, y)) return [x, y]; for (let r = 6; r < 400; r += 6) for (let a = 0; a < 6.28; a += .35) { const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * .6; if (walkable(R, px, py)) return [px, py]; } return [R.start[0], R.start[1]]; }

SCENES.village = {
  enter() {
    const R = region(); V.R = R; V.letters = R.letters.map(l => ({ ...l, taken: false, gone: false, tag: null }));
    V.niceTotal = V.letters.filter(l => l.nice).length; V.niceNeed = Math.ceil(V.niceTotal * .5);
    V.stat = { brought: 0, niceTag: 0, naughtyTag: 0, correct: 0, twistTotal: 0, twistRight: 0 };
    V.hints = perk().hints; V.x = R.start[0]; V.y = R.start[1]; V.tx = null; V.pending = null; V.modal = false; V.facing = 1; V.moving = false;
    G.phase = 'dusk';
    setUI(`${topbar(1)}
      <div id="hud" class="panel"><h3>💌 ${R.name} · 편지함</h3>
        <div class="row"><span>가져온 편지</span><span id="cnt"></span></div>
        <div class="row"><span>💚 착한아이 / 💢 장난꾸러기</span><span id="split"></span></div>
        <div class="bar"><i id="barfill"></i></div><div id="req"></div>
        <div class="row" style="margin-top:8px"><span>판정 정확도</span><span id="acc">-</span></div>
        <div class="row"><span>🦉 부엉이 힌트</span><span id="hintN"></span></div>
        <button id="go" class="btn hot" data-act="toWork">🛠 공방으로 이동</button></div>
      <div id="phase" class="panel"><button class="chip" data-act="phase" data-p="day">☀️ 낮</button><button class="chip on" data-act="phase" data-p="dusk">🌇 저녁</button><button class="chip" data-act="phase" data-p="night">🌙 밤</button><button class="chip" data-act="toMap">🗺 지도</button></div>
      <div id="select" class="panel">${santaCards()}</div>
      <div id="hint" class="panel">🖱 <b>땅 클릭</b>: 산타 이동 · ⌨ <b>WASD</b><br>💌 <b>편지 클릭</b>: 읽고 판정<br>🐾 <b>친구 클릭</b>: 말 걸기<br>💡 기록과 사연이 다르면 힌트를 써보세요</div>
      <div class="modal" id="modal"><div class="letter" id="letter"></div></div>`);
    this.hud(); toast(`🎄 ${R.stage}단계 · ${R.name} 도착! 떠 있는 편지를 눌러보세요`);
  },
  hud() {
    const s = V.stat, ok = s.niceTag >= V.niceNeed;
    $('cnt').textContent = `${s.brought} / ${V.letters.length}`; $('split').textContent = `${s.niceTag} / ${s.naughtyTag}`;
    $('barfill').style.width = Math.min(100, s.niceTag / V.niceNeed * 100) + '%';
    $('acc').textContent = s.brought ? Math.round(s.correct / s.brought * 100) + '%' : '-'; $('hintN').textContent = `${V.hints}회 남음`;
    $('req').innerHTML = ok ? '✅ <b>50% 규칙 달성!</b> 공방으로 갈 수 있어요' : `착한아이 편지 <b>최소 ${V.niceNeed}통</b> 필요 (${s.niceTag}/${V.niceNeed})`;
    $('go').style.display = ok ? 'block' : 'none';
  },
  update(dt) {
    let mx = 0, my = 0; const R = V.R;
    if (!V.modal) {
      if (keys.a || keys.arrowleft) mx--; if (keys.d || keys.arrowright) mx++; if (keys.w || keys.arrowup) my--; if (keys.s || keys.arrowdown) my++;
      if (mx || my) { V.tx = null; V.pending = null; const l = Math.hypot(mx, my); mx /= l; my /= l; }
      else if (V.tx != null) { const dx = V.tx - V.x, dy = V.ty - V.y, d = Math.hypot(dx, dy), stop = V.pending ? 30 : 4; if (d < stop) { V.tx = null; if (V.pending) openLetter(V.pending); } else { mx = dx / d; my = dy / d; } }
    }
    V.moving = false;
    if (mx || my) {
      const sp = 250 * dt, nx = V.x + mx * sp, ny = V.y + my * sp * .72;
      if (walkable(R, nx, ny)) { V.x = nx; V.y = ny; V.moving = true; } else if (walkable(R, nx, V.y)) { V.x = nx; V.moving = true; } else if (walkable(R, V.x, ny)) { V.y = ny; V.moving = true; } else V.tx = null;
      if (Math.abs(mx) > .15) V.facing = mx > 0 ? 1 : -1;
    }
  },
  draw(dt) {
    const t = G.t, R = V.R, ph = G.phase;
    drawStageBG(R, ph); stageLights(R, ph, t);
    const items = [];
    R.npcs.forEach(n => items.push({ y: n.y, d: () => { const ph2 = (n.x * .013) % 6.28; drawChar(spr[n.img], n.x, n.y, n.h, vDepth, { bob: Math.abs(Math.sin(t * 2.2 + ph2)) * 3, rot: Math.sin(t * 1.6 + ph2) * .025 }); } }));
    items.push({ y: V.y, d: () => {
      const sd = santaDef(), bob = V.moving ? Math.abs(Math.sin(t * 11)) * 9 : Math.sin(t * 2) * 1.5;
      drawChar(spr[sd.img], V.x, V.y, sd.h, vDepth, { bob, flip: V.facing < 0, rot: V.moving ? Math.sin(t * 11) * .05 : 0 });
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; const sc = vDepth(V.y); glow(V.x - V.facing * 30 * sc, V.y - 50 * sc, (60 + level() * 12) * sc, '255,200,110', .26 + Math.sin(t * 6) * .04 + (ph === 'day' ? 0 : .08)); ctx.restore();
    } });
    items.sort((a, b) => a.y - b.y).forEach(i => i.d());
    V.letters.forEach(L => this.drawLetter(L, t));
    snowFx(dt, t, ph === 'day' ? .95 : .85); sparkFx(dt);
    if (ph === 'night') { ctx.save(); ctx.globalCompositeOperation = 'multiply'; const g = ctx.createRadialGradient(VW / 2, VH * .65, VH * .2, VW / 2, VH * .65, VH); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(140,150,215,1)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); ctx.restore(); }
    vignette(ph === 'day' ? .16 : .42, ph === 'day' ? '40,50,90' : '20,8,40');
    if (G.bubble) drawBubble(G.bubble, dt);
  },
  drawLetter(L, t) {
    if (L.gone) return; let { x, y } = L, a = 1, sc = 1;
    if (L.fly !== undefined) { L.fly += .03; const k = Math.min(1, L.fly); x += (V.x - x) * k; y += (V.y - 80 - y) * k; sc = 1 - k * .8; a = 1 - k; if (L.fly >= 1) { L.gone = true; return; } }
    const [sx, sy] = toScreen(x, y - 70 + Math.sin(t * 1.8 + L.id) * 6);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const rr = 46 * SC * sc, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr); g.addColorStop(0, `rgba(255,224,150,${.75 * a})`); g.addColorStop(1, 'rgba(255,224,150,0)'); ctx.fillStyle = g; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); ctx.restore();
    ctx.save(); ctx.globalAlpha = a; ctx.translate(sx, sy); ctx.rotate(Math.sin(t * 1.2 + L.id) * .12); ctx.scale(SC * sc, SC * sc);
    ctx.fillStyle = '#fff8e8'; ctx.strokeStyle = '#d9b36a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(-22, -15, 44, 30, 4); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-22, -15); ctx.lineTo(0, 3); ctx.lineTo(22, -15); ctx.stroke();
    ctx.fillStyle = '#c8323c'; ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-11, 3, -5, -5, 0, 1); ctx.bezierCurveTo(5, -5, 11, 3, 0, 12); ctx.fill(); ctx.restore();
  },
  ptr(wx, wy) {
    if (V.modal) return; const R = V.R;
    for (const L of V.letters) if (!L.taken && Math.hypot(wx - L.x, wy - (L.y - 70)) < 44) { V.pending = L; [V.tx, V.ty] = nearestWalk(R, L.x, L.y + 12); toast(`${L.name}의 편지로 걸어가는 중…`, 1200); return; }
    for (const n of R.npcs) { const s = spr[n.img], k = n.h * vDepth(n.y) / s.height, w = s.width * k, h = s.height * k; if (Math.abs(wx - n.x) < w / 2 && wy < n.y && wy > n.y - h) { G.bubble = { t: 3.4, x: n.x, y: n.y - h - 6, text: `${n.name}: ${n.say}` }; return; } }
    V.pending = null; [V.tx, V.ty] = nearestWalk(R, wx, wy);
  },
};
actions.phase = d => { G.phase = d.p; document.querySelectorAll('#phase .chip[data-p]').forEach(x => x.classList.toggle('on', x.dataset.p === d.p)); };

function openLetter(L) {
  V.modal = true; $('modal').classList.add('show'); const rc = D.recipes[L.wish], pf = prefOf(L.id); V.cur = L; L.hintShown = !!L.hintShown;
  $('letter').innerHTML = `<h2>💌 ${L.name}의 소원 편지</h2>
    <p><span class="tag">소원</span> <b>${rc.emoji} ${rc.name}</b></p>
    <div class="deed"><span class="tag">행동 기록</span><br>${L.record.map(r => `· ${r}`).join('<br>')}</div>
    <p style="font-size:14.5px">“${L.story}”</p>
    <p style="font-size:12.5px;opacity:.8">P.S. 포장은 <b>${prefText(pf)}</b> 이면 좋겠어요 🎀</p>
    <div class="hintbox" id="hb" style="display:${L.hintShown ? 'block' : 'none'}">${L.hint || '호호: 이 편지는 기록 그대로인 것 같아요.'}</div>
    <p style="font-size:13px;opacity:.75;margin-top:10px">기록만 믿지 말고 사연을 잘 읽어보세요. 모든 편지를 가져올 필요는 없어요.</p>
    <div class="btns"><button class="b-nice" data-act="judge" data-v="1">💚 착한아이로 가져가기</button><button class="b-bad" data-act="judge" data-v="0">💢 장난꾸러기로 가져가기</button>
    <button class="b-hint" id="hintBtn" data-act="hint" ${(L.hintShown || V.hints <= 0) ? 'style="display:none"' : ''}>🦉 부엉이 호호에게 사연 물어보기 (남은 ${V.hints}회)</button><button class="b-skip" data-act="skip">나중에 / 두고 가기</button></div>`;
}
function closeLetter() { V.modal = false; $('modal').classList.remove('show'); V.pending = null; V.tx = null; }
actions.hint = () => { const L = V.cur; if (V.hints <= 0) { toast('힌트를 모두 썼어요 (레벨업하면 늘어나요)'); return; } V.hints--; L.hintShown = true; $('hb').style.display = 'block'; $('hintBtn').style.display = 'none'; SCENES.village.hud(); };
actions.skip = closeLetter;
actions.judge = d => {
  const L = V.cur, nice = d.v === '1', right = nice === L.nice, s = V.stat; s.brought++; nice ? s.niceTag++ : s.naughtyTag++; if (right) s.correct++;
  L.taken = true; L.tag = nice; L.fly = 0; L.right = right;
  if (L.twist) {
    s.twistTotal++; if (right) s.twistRight++;
    $('letter').innerHTML = `<h2>📖 ${L.name}의 뒷이야기</h2><p>${L.hint}</p><p style="font-size:17px;text-align:center;margin:12px 0">${right ? '🎉 속사정을 꿰뚫어 봤어요!' : '😮 겉모습에 속았어요…'}</p><p style="font-size:13px;opacity:.8">${L.twist === 'hidden-good' ? '나빠 보였지만 사실은 착한 아이였어요.' : '착해 보였지만 사실은 속사정이 있었어요.'}</p><div class="btns"><button class="b-skip" style="grid-column:span 2" data-act="closeReveal">확인</button></div>`;
  } else closeLetter();
  toast(nice ? `💚 ${L.name}의 편지를 가방에 넣었어요` : `💢 ${L.name}에게는 "반성의 작은 별"을 준비할게요 ⭐`); SCENES.village.hud();
};
actions.closeReveal = closeLetter;
actions.toWork = () => { toast('🛠 공방으로 이동합니다…', 900); setTimeout(() => go('workshop'), 700); };
