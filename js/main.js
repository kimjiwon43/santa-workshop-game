// implements SPEC-001 — 메인 루프 / 로딩
function frame(ts) {
  const dt = Math.min(.05, (ts - (frame.last || ts)) / 1000); frame.last = ts; G.t += dt;
  const s = G.scene; if (s) { if (s.update) s.update(dt); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, VW, VH); s.draw(dt); }
  requestAnimationFrame(frame);
}
(async () => {
  try {
    Object.assign(D, await (await fetch('data/game.json')).json());
    D.rooms = await (await fetch('data/rooms.json')).json();
    const jobs = [];
    D.rooms.list.forEach(k => jobs.push(loadImg(D.rooms[k].img).then(i => bgs['room_' + k] = i)));
    D.regions.forEach(R => { jobs.push(loadImg(R.night).then(i => bgs[R.id + 'n'] = i)); jobs.push(loadImg(R.day).then(i => bgs[R.id + 'd'] = i)); });
    jobs.push(loadImg('img/flat/factory.png').then(i => bgs.factory = i), loadImg('img/r3d/sky.png').then(i => bgs.sky = i));
    await Promise.all(jobs);
    for (const k of IMGS) spr[k] = keyOut(await loadImg(`img/r3d/${k}.png`));
    window.__game = { D, G, SAVE: () => SAVE, go, V, W, Y, SCENES, actions, spr, levelOf, perk, level, keys, get ROOM() { return ROOM; } };
    go('title'); $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 700); requestAnimationFrame(frame);
  } catch (e) { $('loading').textContent = '불러오지 못했어요: ' + e.message; console.error(e); }
})();
