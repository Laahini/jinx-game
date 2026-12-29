// Plays real matches over HTTP against a running server.
process.env.JOIN_LIMIT = '1000';
const assert = require('assert');
const { server, nextNightly, wall } = require('./server.js');
const { category } = require('./public/engine.js');
// 9pm New York in winter, summer and across both clock changes
for (const d of ['2026-12-29T15:00Z', '2026-07-01T00:59Z', '2027-03-14T05:00Z', '2027-11-07T04:00Z', '2026-12-30T02:00:00Z']) {
  const at = nextNightly(Date.parse(d)); assert.strictEqual(wall(at).hour, 21); assert.strictEqual(wall(at).minute, 0); assert(at > Date.parse(d) && at - Date.parse(d) <= 25.1 * 3600e3);
}
server.listen(0, async () => {
  const base = `http://localhost:${server.address().port}`;
  const post = async (p, d) => (await fetch(base + '/api/' + p, { method: 'POST', body: JSON.stringify({ ...d, v: undefined }) })).json();
  const listen = async (s, on) => { const r = await fetch(`${base}/api/events?code=${s.code}&token=${s.token}`); let buf = ''; const dec = new TextDecoder();
    (async () => { try { for await (const c of r.body) { buf += dec.decode(c, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('event: state')) on(JSON.parse(m.split('data: ')[1])); s.bytes = (s.bytes || 0) + m.length; } } } catch {} })(); };
  try {
    assert((await post('join', { code: 'ZZZZ', name: 'x' })).error);
    assert.strictEqual((await fetch(base + '/../server.js')).status, 404); assert.strictEqual((await fetch(base + '/%2e%2e/server.js')).status, 404);
    assert(/different name/.test((await post('room', { name: 'f.u.c.k' })).error)); assert(/different name/.test((await post('join', { code: 'NIGHT', name: 'nazi' })).error)); assert((await post('join', { code: 'NIGHT', name: 'Harshit' })).token);
    { // Host removes someone: they hear about it, can't act or rejoin, others can
      const h = await post('room', { name: 'Host', device: 'h' }), g = await post('join', { code: h.code, name: 'Guest', device: 'g' });
      let hv, gv; await listen(h, (v) => { hv = v; }); let heard = '';
      const r = await fetch(`${base}/api/events?code=${g.code}&token=${g.token}`); const all = (async () => { for await (const c of r.body) heard += Buffer.from(c); })();
      await new Promise((ok) => setTimeout(ok, 300)); const id = hv.players.find((p) => p.name === 'Guest').id;
      assert(/host/.test((await post('act', { ...g, type: 'kick', id: hv.you })).error));
      assert((await post('act', { ...h, type: 'kick', id: hv.you })).error);
      assert((await post('act', { ...h, type: 'kick', id })).ok); await all; assert(heard.includes('event: kicked'));
      assert((await post('act', { ...g, type: 'answer', text: 'x' })).error);
      assert(/removed/.test((await post('join', { code: h.code, name: 'Sneaky', device: 'g' })).error));
      assert((await post('join', { code: h.code, name: 'Friend', device: 'f' })).token);
      await new Promise((ok) => setTimeout(ok, 300)); assert.deepStrictEqual(hv.players.map((p) => p.name), ['Host', 'Friend']);
      const n = await post('join', { code: 'NIGHT', name: 'Nina' }); assert(/host/.test((await post('act', { ...n, type: 'kick', id: 1 })).error));
      console.log('kick pass');
    }
    const N = 100, host = await post('room', { name: 'Host' }), seats = [host];
    const tj = Date.now();
    for (let i = 1; i < N; i++) seats.push(await post('join', { code: host.code, name: 'Sam' }));
    console.log(`99 joins took ${Date.now() - tj}ms`);
    let over = 0, leaks = 0, slow = 0; const done = new Promise((ok) => {
      seats.forEach((s, i) => listen(s, (v) => {
        s.v = v;
        if (v.phase === 'answer' && (v.players.some((p) => 'answer' in p) || v.last)) leaks++;
        const go = async (m) => { const t = Date.now(); await post('act', { ...s, ...m }); slow = Math.max(slow, Date.now() - t); };
        const key = v.phase + v.round;
        if (v.me.alive && s.did !== key) { s.did = key;
          if (v.phase === 'answer') { const burned = new Set(v.burned.map((b) => b.word)); const free = v.shortlist || category(v.category.id).list.filter((w) => !burned.has(w)); go({ type: 'answer', text: free[Math.floor(Math.random() * free.length)] }); }
          if (v.phase === 'duel') go({ type: 'duel', hide: v.duel.words[i % v.duel.words.length], guess: v.duel.words[(i * 7 + v.round) % v.duel.words.length] }); }
        if (v.phase === 'over' && !s.over) { s.over = 1; if (++over === N) ok(); }
      }));
    });
    await new Promise((r) => setTimeout(r, 1500));
    assert.strictEqual(host.v.players.length, N); assert.strictEqual(new Set(host.v.players.map((p) => p.name)).size, N, 'names repeat');
    assert(/host/.test((await post('act', { ...seats[1], type: 'start' })).error)); // guests cannot start
    await post('act', { ...host, type: 'category', id: 'animals' });
    const t = Date.now(); assert((await post('act', { ...host, type: 'start' })).ok);
    await Promise.race([done, new Promise((_, no) => setTimeout(() => no(new Error('match did not finish')), 240000))]);
    assert.strictEqual(leaks, 0);
    console.log(`server pass: ${N} live players, ${host.v.round} rounds in ${((Date.now() - t) / 1000).toFixed(0)}s, slowest action ${slow}ms, ${(host.bytes / 1024).toFixed(0)}KB per player`);
    process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
