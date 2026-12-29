const assert = require('assert');
const { Room, judge, check, category, categories, RULES } = require('./public/engine.js');
const f = category('fruits');
const eq = (t, w, c = f) => assert.strictEqual(check(c, t), w, `${t} -> ${check(c, t)}`);
eq('Mangoes', 'mango'); eq('PEACHES', 'peach'); eq('strawberries', 'strawberry'); eq('bananna', 'banana');
eq('dragonfruit', 'dragon fruit'); eq('açaí', 'acai'); eq('hammer', null); eq('', null); eq('the lychee', 'lychee');
eq('USA', 'united states', category('countries')); eq("Côte d'Ivoire", 'ivory coast', category('countries'));
eq('St. Lucia', 'saint lucia', category('countries')); eq('Nigeria', 'nigeria', category('countries')); eq('Niger', 'niger', category('countries'));
eq('wolves', 'wolf', category('animals')); eq('mice', 'mouse', category('animals'));
// Spelling: small slips on familiar words are fixed, bigger ones are asked about
const says = (c, t) => { const r = judge(category(c), t); return r.word ? (r.fixed ? 'fixed ' : 'is ') + r.word : r.maybe ? 'maybe ' + r.maybe.join() : r.near ? 'near' : 'no'; };
for (const [c, t, want] of [['fruits', 'strawbery', 'fixed strawberry'], ['fruits', 'pinapple', 'fixed pineapple'], ['fruits', 'mangosteen', 'is mangosteen'], ['fruits', 'watermellon', 'fixed watermelon'], ['fruits', 'granny smith', 'is granny smith'],
  ['animals', 'jiraffe', 'fixed giraffe'], ['animals', 'elefant', 'fixed elephant'], ['animals', 'golden retriever', 'is golden retriever'], ['animals', 'poodles', 'is poodle'], ['animals', 'puppy', 'is puppy'], ['animals', 'hen', 'is hen'], ['animals', 'bunny', 'is rabbit'], ['animals', 'lab', 'is labrador'], ['kitchen', 'frying pan', 'is frying pan'], ['animals', 'golden retreiver', 'maybe golden retriever'], ['animals', 'tyranosaurus rex', 'maybe tyrannosaurus rex'], ['animals', 'cocatiel', 'maybe cockatiel'],
  ['countries', 'Phillipines', 'fixed philippines'], ['countries', 'Kyrgystan', 'fixed kyrgyzstan'], ['countries', 'Scotland', 'is scotland'], ['countries', 'England', 'is england'], ['states', 'NJ', 'is new jersey'], ['states', 'massachusets', 'fixed massachusetts'], ['states', 'missisipi', 'fixed mississippi'],
  ['vegetables', 'brocolli', 'fixed broccoli'], ['instruments', 'zylophone', 'fixed xylophone'], ['colors', 'turqoise', 'fixed turquoise'], ['drinks', 'cappucino', 'fixed cappuccino'], ['drinks', 'OJ', 'is orange juice'], ['kitchen', 'refridgerator', 'is fridge'], ['jobs', 'fire fighter', 'is firefighter'], ['jobs', 'nuerosurgeon', 'maybe neurosurgeon'],
  ['fruits', 'asdfgh', 'no'], ['fruits', 'xx', 'no']]) assert.strictEqual(says(c, t), want, `${c} ${t} -> ${says(c, t)}`);
// Gibberish must rarely be handed an answer, and never a rare one without asking
{ let hit = 0, rare = 0, asked = 0; const N = 6000, C = 'bcdfghjklmnprstvw', V = 'aeiou', R = (s) => s[Math.floor(Math.random() * s.length)];
  for (let i = 0; i < N; i++) { const c = category(categories[i % categories.length].id); let w = ''; for (let k = 0; k < 2 + i % 3; k++) w += R(C) + R(V); if (i % 2) w += R(C);
    const r = judge(c, w); if (r.fixed) { hit++; if (c.extra.has(r.word)) rare++; } else if (r.maybe && !r.word) asked++; }
  assert.strictEqual(rare, 0); assert(hit / N < 0.02, `gibberish fixed ${hit / N}`); console.log(`gibberish: ${(hit / N * 100).toFixed(1)}% corrected, ${(asked / N * 100).toFixed(1)}% asked`); }
// Every listed word must resolve to itself, or a player could be judged wrong.
for (const c of categories) { const k = category(c.id); assert.strictEqual(new Set(k.list).size, k.list.length, c.id + ' has a repeat');
  for (const w of [...k.list, ...k.extra]) assert.strictEqual(check(k, w), w, `${c.id}: ${w} -> ${check(k, w)}`); }

const game = (n) => { let t = 0; const r = new Room({ now: () => t, category: 'fruits' }); const p = []; for (let i = 0; i < n; i++) p.push(r.addPlayer('P' + i)); r.start(); return { r, p, go: (ms) => { t += ms; r.tick(); } }; };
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

// Rejected answers are counted without anything about who typed them
{ const lines = [], m = require('./misses.js')({ log: (l) => lines.push(l) }), r = new Room({ code: 'MISS', category: 'animals' });
  r.onMiss = (c, t) => m.add(c, t);
  const ids = ['Ana', 'Ben', 'Cy'].map((n) => r.addPlayer(n).id); r.start(); r.tick();
  while (r.phase !== 'answer') { r.now = ((n) => () => n() + 1000)(r.now); r.tick(); }
  r.submit(ids[0], 'Quizzlebeast'); r.submit(ids[1], 'quizzlebeast'); r.submit(ids[2], 'call 6095551234'); r.submit(ids[2], 'fuck'); r.submit(ids[2], 'dog');
  m.flush(); m.flush();
  assert.deepStrictEqual(lines, ['REJECTED animals: quizzlebeast x2']); console.log('rejected log pass'); }
// WordNet nicknames never fold two different answers together
for (const [c, a, b] of [['animals', 'axolotl', 'hellbender'], ['animals', 'peacock', 'peacock butterfly'], ['animals', 'dolphin', 'mahi mahi'], ['animals', 'beagle', 'dog'], ['animals', 'ferret', 'black footed ferret'], ['drinks', 'merlot', 'red wine'], ['kitchen', 'trash can', 'garbage'], ['fruits', 'winesap', 'apple']])
  { const k = category(c), x = check(k, a), y = check(k, b); assert(x && y && x !== y, `${a} / ${b} -> ${x} / ${y}`); }

// Rooms start on Random, and it never repeats the category just played
{ const r = new Room({ code: 'RAND' }); ['Ana', 'Ben', 'Cy'].forEach((n) => r.addPlayer(n)); const seen = new Set(); let last = '';
  assert.strictEqual(r.view(1).category.id, 'random');
  for (let i = 0; i < 60; i++) { r.start(); assert.notStrictEqual(r.categoryId, last); assert.strictEqual(r.view(1).category.id, r.categoryId); last = r.categoryId; seen.add(last); r.phase = 'over'; r.toLobby(); }
  assert(seen.size > 15); r.setCategory('birds'); r.start(); assert.strictEqual(r.categoryId, 'birds'); console.log('random category pass'); }
// Removing someone after a game takes their can away at once, and they can't be removed twice
{ const r = new Room({ code: 'GONE' }), ids = ['Ana', 'Ben', 'Cy'].map((n) => r.addPlayer(n).id); r.start(); r.phase = 'over'; r.winners = [ids[1]];
  assert(r.kick(ids[1]).ok); const p = r.view(ids[0]).players.find((x) => x.id === ids[1]); assert(p && p.gone); assert(r.kick(ids[1]).error);
  r.toLobby(); assert.strictEqual(r.players.length, 2); console.log('removed can pass'); }

