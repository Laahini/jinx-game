const assert = require('assert');
const { Room, check, category, categories, RULES } = require('./public/engine.js');
const f = category('fruits');
const eq = (t, w, c = f) => assert.strictEqual(check(c, t), w, `${t} -> ${check(c, t)}`);
eq('Mangoes', 'mango'); eq('PEACHES', 'peach'); eq('strawberries', 'strawberry'); eq('bananna', 'banana');
eq('dragonfruit', 'dragon fruit'); eq('açaí', 'acai'); eq('hammer', null); eq('', null); eq('the lychee', 'lychee');
eq('USA', 'united states', category('countries')); eq("Côte d'Ivoire", 'ivory coast', category('countries'));
eq('St. Lucia', 'saint lucia', category('countries')); eq('Nigeria', 'nigeria', category('countries')); eq('Niger', 'niger', category('countries'));
eq('wolves', 'wolf', category('animals')); eq('mice', 'mouse', category('animals'));
// Every listed word must resolve to itself, or a player could be judged wrong.
for (const c of categories) { const k = category(c.id); assert.strictEqual(new Set(k.list).size, k.list.length, c.id + ' has a repeat');
  for (const w of k.list) assert.strictEqual(check(k, w), w, `${c.id}: ${w} -> ${check(k, w)}`); }

const game = (n) => { let t = 0; const r = new Room({ now: () => t }); const p = []; for (let i = 0; i < n; i++) p.push(r.addPlayer('P' + i)); r.start(); return { r, p, go: (ms) => { t += ms; r.tick(); } }; };
{ // Match knocks both out, unique survives and wins
  const { r, p, go } = game(3);
  r.submit(p[0].id, 'apple'); r.submit(p[1].id, 'Apples');
  assert(!JSON.stringify(r.view(p[2].id)).includes('apple'), 'live answers leaked');
  r.submit(p[2].id, 'mango'); go(1);
  assert.strictEqual(r.phase, 'reveal'); assert.deepStrictEqual(r.winners, [p[2].id]); go(RULES.reveal); assert.strictEqual(r.phase, 'over');
}
{ // Everyone out means a replay, words stay burned
  const { r, p, go } = game(3);
  p.forEach((x) => r.submit(x.id, 'apple')); go(1);
  assert(r.last.replay && r.alive().length === 3); go(RULES.reveal);
  assert.strictEqual(r.round, 2); assert(/burned/.test(r.submit(p[0].id, 'apple').error));
}
{ // Last two go to a showdown; a one sided hit wins
  const { r, p, go } = game(4);
  r.submit(p[0].id, 'apple'); r.submit(p[1].id, 'apple'); r.submit(p[2].id, 'fig'); r.submit(p[3].id, 'kiwi'); go(1); go(RULES.reveal);
  assert.strictEqual(r.phase, 'duel'); const [a, b, c] = r.duel.words;
  r.duelPick(p[2].id, a, b); assert(!('hide' in (r.view(p[3].id).me.pick || {}))); r.duelPick(p[3].id, b, c); go(1);
  assert.deepStrictEqual(r.winners, [p[2].id]);
}
{ // Nobody answering twice ends the game
  const { r, go } = game(3); go(20000); go(RULES.reveal); go(20000); assert.strictEqual(r.winners.length, 3);
}
// Bot matches of all sizes and categories always finish
const stats = {};
for (const n of [3, 5, 8, 20, 100]) { let R = 0, S = 0, max = 0; const N = 360;
  for (let g = 0; g < N; g++) { let t = 0; const r = new Room({ now: () => t, category: categories[g % categories.length].id }); r.addBots(n); r.start();
    let k = 0; while (r.phase !== 'over') { t += 200; r.tick(); assert(++k < 20000, 'game never ended'); }
    assert(r.winners.length >= 1); R += r.round; S += t; max = Math.max(max, t); }
  stats[n] = `avg rounds ${(R / N).toFixed(1)}, avg ${(S / N / 1000).toFixed(0)}s, longest ${(max / 1000).toFixed(0)}s`; }
console.log('all rules pass'); console.log(stats);
