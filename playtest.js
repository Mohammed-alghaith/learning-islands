// Plays every level of either game automatically. Paste into the browser console with the game open: it returns one line per level.
(() => {
  const go = p => { const d = camYaw - Math.atan2(p.x - me.x, p.z - me.z); input.x = Math.sin(d); input.y = Math.cos(d); step(.03); };
  const route = (p, goal) => { // shortest walkable way, avoiding scenery
    const D = new Map(), K = (x, z) => x * 1000 + z, ok = (x, z) => Math.hypot(x - isle.x, z - isle.z) < 42.5 && solids.every(s => Math.hypot(s.x - x, s.z - z) >= s.r + .65), q = [];
    for (let x = isle.x - 43; x <= isle.x + 43; x++) for (let z = -43; z <= 43; z++) if (Math.hypot(x - p.x, z - p.z) < goal && ok(x, z)) { D.set(K(x, z), 0); q.push([x, z]); }
    for (let i = 0; i < q.length; i++) { const [x, z] = q[i]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = K(x + a, z + b); if (!D.has(k) && ok(x + a, z + b)) { D.set(k, D.get(K(x, z)) + 1); q.push([x + a, z + b]); } } }
    return () => { let best = p, bd = 1e9; const mx = Math.round(me.x), mz = Math.round(me.z); for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) { const d = D.get(K(mx + a, mz + b)) + Math.hypot(mx + a - me.x, mz + b - me.z) * .3; if (d < bd) { bd = d; best = { x: mx + a, z: mz + b }; } } return bd < 1.5 ? p : best; };
  };
  const walk = (p, ok, goal = 2) => { const f = route(p, goal); let n = 0; while (!ok() && n++ < 1500) go(f()); input.x = input.y = 0; return n <= 1500; };
  const wait = t => { for (; t > 0; t -= .03) step(.03); };
  return Array.from({ length: LEVELS }, (_, n) => {
    startLevel(n); let turns = 0, moves = 0, gateNote = '';
    if (n % 2 === 0) { const was = kid().done; kid().done = []; Object.assign(me, { x: 40, z: 0 }); for (let i = 0; i < 200; i++) go({ x: 100, z: 0 }); if (me.x > 45) gateNote = ' FAILED: walked through the closed gate'; kid().done = was.filter(d => d !== n); Object.assign(me, { x: 0, z: 5 }); }
    while (count && state === 'hunt' && turns++ < 200) { // counting stage
      if (count.l.st !== 'todo') { step(.03); turns -= .99; continue; } const need = count.l.id + 1 - count.got;
      if (need > 0) { const i = count.items.filter(q => q.v <= need).sort((a, b) => b.v - a.v || near(me, a) - near(me, b))[0]; if (!i) return n + ' FAILED: not enough to collect'; const had = count.got; walk(i, () => count.got !== had, 1.2); }
      else walk({ x: count.x, z: count.z + 2 }, () => count.l.st !== 'todo', 1);
    }
    while (!count && letters.some(l => l.st !== 'placed') && turns++ < 8) {
      if (!held) walk(letters.find(l => l.st !== 'placed'), () => held);
      if (!held) continue; const s = stands.find(q => q.id === held.id);
      walk({ x: s.x, z: s.z + 4 }, () => near(me, { x: s.x, z: s.z + 4 }) < 1); walk({ x: s.x, z: s.z + 1.8 }, () => s.done, 1);
    }
    wait(9); if (!ride) return n + ' FAILED: letters not finished';
    walk(ride.g.position, () => state === 'ride', 3);
    while (stars < 10 && state === 'ride' && moves++ < 6000) { const b = [...bubbles].filter(q => ride.fly || bubbles.length < 4 || Math.hypot(q.s.position.x, q.s.position.z) < 35).sort((a, c) => near(me, a.s.position) - near(me, c.s.position))[0]; if (!ride.fly && bubbles.length < 4) break; b ? go(b.s.position) : step(.03); }
    const got = stars; // cars: drive over the bridge, which must open the picture stage on the candy island
    let trip = ''; if (n % 2 === 0) { let t = 0; const via = [{ x: 40, z: 0 }, { x: 150, z: 0 }, { x: 176, z: 0 }]; if (state === 'ride') walk({ x: 40, z: 0 }, () => near(me, { x: 40, z: 0 }) < 2); let k = 1; while (state === 'ride' && t++ < 1500) { if (via[k + 1] && near(me, via[k]) < 3) k++; go(via[k]); } trip = level === n + 1 && isle === ISLES[1] ? ' bridge ok' : ' FAILED: bridge at ' + me.x.toFixed(0) + ',' + me.z.toFixed(0); }
    input.x = input.y = 0; return `${n} ${got >= (n % 2 ? 10 : 7) ? 'ok' : 'FAILED: stars ' + got} ${REWARDS[n % 4]} ${(moves * .03).toFixed(0)}s ride${trip}${gateNote}${lives < HEARTS ? ' hearts ' + lives : ''}`;
  });
})()
