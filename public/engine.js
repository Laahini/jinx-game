// The rules of Jinx. No network and no page code in here, so the server and
// the practice mode in the browser run exactly the same game.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const words = node ? require('./words.js') : root.JinxWords;
  const wide = node ? require('./more.js') : root.JinxMore;

  const RULES = {
    minPlayers: 3, maxPlayers: 120,
    firstTimer: 15000, timerStep: 1500, lastTimer: 7000,
    reveal: 6500, duel: 14000,
    closingRound: 7,   // from here everyone picks off one short shared list
    maxDuels: 6, maxBlankReplays: 2,
    hints: 4,          // spelling suggestions per player each round
    pictures: 18,
    looks: ['#ff7a2f #fff0dc', '#7ff0c0 #16505c', '#35a7b5 #fff0dc', '#fff0dc #ff7a2f', '#e8413c #fff0dc', '#8a5bd6 #ffd23f', '#ff8fb3 #ffffff', '#ffd23f #1f4fa0', '#4fc267 #fff0dc', '#1f4fa0 #ff8fb3'], // can color, label color
  };

  // ---- Answer checking ----
  function clean(text) {
    return String(text == null ? '' : text).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  const squash = (s) => s.replace(/ /g, '');
  // Every plausible singular of a word, so "berries" and "peaches" both work.
  function forms(s) {
    const out = [s];
    if (s.endsWith('ies')) out.push(s.slice(0, -3) + 'y');
    if (s.endsWith('ves')) out.push(s.slice(0, -3) + 'f', s.slice(0, -3) + 'fe');
    if (s.endsWith('es')) out.push(s.slice(0, -2));
    if (s.endsWith('s')) out.push(s.slice(0, -1));
    return out;
  }
  const IRREGULAR = { mice: 'mouse', geese: 'goose', feet: 'foot', teeth: 'tooth', wolves: 'wolf', oxen: 'ox', policemen: 'policeman' };

  // How many letters are wrong, missing, extra or swapped. Stops early past max.
  function typos(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let two = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, two[j - 2] + 1);
        row.push(v); if (v < low) low = v;
      }
      if (low > max) return max + 1;
      two = one; one = row;
    }
    return one[b.length];
  }
  // Roughly how a word sounds, so "zylofone" finds xylophone.
  const sound = (s) => s.replace(/^(kn|gn|pn)/, 'n').replace(/^wr/, 'r').replace(/^ps/, 's').replace(/ph/g, 'f').replace(/gh(?=t)/g, '')
    .replace(/ck|q|c(?=[aoulrkt])|c$/g, 'k').replace(/^x|z|c(?=[iey])/g, 's').replace(/^j|g(?=[iey])/g, 'j').replace(/y|ee|ie|ea/g, 'i').replace(/(.)\1+/g, '$1');
  const group = (c) => ('aeiou'.includes(c) ? 'a' : c);

  const cats = words.CATEGORIES.map((c) => {
    const lookup = new Map(), list = [], extra = new Set();
    const put = (entry, isExtra) => {
      const names = entry.split('/').map((n) => n.trim());
      for (const n of names) { const k = squash(clean(n)); if (!lookup.has(k)) lookup.set(k, names[0]); }
      if (isExtra) extra.add(names[0]); else list.push(names[0]);
    };
    for (const entry of c.words) put(entry);
    for (const entry of (wide.MORE[c.id] || '').split(',').filter(Boolean)) put(entry, true);
    for (const [word, also] of Object.entries(wide.ALIAS[c.id] || {})) for (const n of also.split(',')) { const k = squash(clean(n)); if (!lookup.has(k)) lookup.set(k, word); }
    const keys = [...lookup].map(([k, word]) => ({ k, s: sound(k), word, extra: extra.has(word) }));
    return { id: c.id, name: c.name, list, extra, lookup, keys }; // list is the familiar words, extra is accepted too
  });
  const category = (id) => cats.find((c) => c.id === id);

  // Reads one answer. Gives back one of
  //   { word }              it's on the list
  //   { word, fixed: true } a familiar word with a small slip, corrected
  //   { maybe: [words] }    close enough to ask "did you mean"
  //   { near: true }        close to something rare, but we won't say what
  // Rare words are never filled in from a loose guess, or players could type
  // gibberish and be handed a safe answer.
  function judge(cat, text) {
    let s = clean(text);
    if (!s) return {};
    const exact = cat.lookup.get(squash(s));
    if (exact) return { word: exact };
    s = s.replace(/^(a|an|the|my|some) (?=.)/, '');
    s = IRREGULAR[s] || s;
    for (const f of forms(s)) { const hit = cat.lookup.get(squash(f)); if (hit) return { word: hit }; }
    const q = squash(s), n = q.length;
    if (n < 4) return {};
    const max = n >= 10 ? 3 : n >= 6 ? 2 : 1, qs = sound(q), best = new Map();
    for (const e of cat.keys) {
      if (e.k.length < 4 || group(e.s[0]) !== group(qs[0])) continue;
      const d = Math.min(typos(q, e.k, max), typos(qs, e.s, max - 1) + 1);
      if (d > max) continue;
      const old = best.get(e.word);
      if (!old || d < old.d) best.set(e.word, { word: e.word, d, extra: e.extra });
    }
    const found = [...best.values()].sort((a, b) => a.d - b.d || a.extra - b.extra);
    if (!found.length) return {};
    const [top, next] = found;
    const sure = !top.extra && (top.d === 1 ? n >= 5 : top.d === 2 && n >= 8);
    if (sure && !(next && next.d === top.d && !next.extra)) return { word: top.word, fixed: true };
    const maybe = found.filter((f) => !f.extra || (f.d === 1 && n >= 6) || (f.d === 2 && n >= 9)).filter((f) => f.d <= top.d + 1).slice(0, 3).map((f) => f.word);
    return maybe.length ? { maybe } : { near: true };
  }
  const check = (cat, text) => judge(cat, text).word || null;

  function dailyCategory(dateKey) {
    let h = 0;
    for (const ch of dateKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return cats[h % cats.length].id;
  }

  const BOTS = ['Fizz', 'Pop', 'Bubbles', 'Cola', 'Tonic', 'Sherbet', 'Root Beer', 'Seltzer', 'Cherry', 'Ginger', 'Sprinkle', 'Float', 'Sarsaparilla', 'Lemon', 'Slurp', 'Tab', 'Straw', 'Icebox', 'Syrup', 'Dimple'];

  class Room {
    constructor(opts = {}) {
      this.code = opts.code || 'LOCAL';
      this.random = opts.random || Math.random;
      this.now = opts.now || Date.now;
      this.players = [];
      this.nextId = 1;
      this.hostId = null;
      this.surprise = !opts.category; // no pick means a random one each game
      this.categoryId = opts.category || 'fruits';
      this.phase = 'lobby';
      this.version = 1;      // bumps on anything everyone should see
      this.lockVersion = 1;  // bumps when someone locks in, which is a tiny update
      this.reset();
    }
    reset() {
      this.round = 0; this.used = new Set(); this.burned = []; this.last = null; this.winners = [];
      this.shortlist = null; this.duel = null; this.blank = 0; this.history = [];
      this.endsAt = 0; this.duration = 0; this.kills = {};
    }
    bump() { this.version++; }
    player(id) { return this.players.find((p) => p.id === id); }
    alive() { return this.players.filter((p) => p.alive); }
    get cat() { return category(this.categoryId); }

    addPlayer(name, opts = {}) {
      if (this.players.length >= RULES.maxPlayers) return { error: 'This room is full.' };
      let base = String(name || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player';
      let n = base, i = 2;
      while (this.players.some((p) => p.name.toLowerCase() === n.toLowerCase())) n = `${base.slice(0, 13)} ${i++}`;
      const p = { id: this.nextId++, name: n, bot: !!opts.bot, connected: true, alive: false, playing: false, outRound: 0, out: null, answer: null, lockedAt: 0, rounds: 0, pick: null, wins: 0, look: this.look(opts.look), hints: 0, typed: null };
      this.players.push(p);
      if (!p.bot && !this.player(this.hostId)) this.hostId = p.id;
      this.bump();
      return p;
    }
    // A can has a color, a label color and a picture. Picture 0 is the player's initial.
    look(o) {
      const hex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
      const [a, l] = RULES.looks[Math.floor(this.random() * RULES.looks.length)].split(' '), own = o && hex(o.a) && hex(o.l);
      return { a: own ? o.a.toLowerCase() : a, l: own ? o.l.toLowerCase() : l, e: o && Number.isInteger(o.e) && o.e >= 0 && o.e <= RULES.pictures ? o.e : 0 };
    }
    setLook(id, look) {
      const p = this.player(id);
      if (!p || (this.phase !== 'lobby' && this.phase !== 'over')) return { error: 'Change your can between games.' };
      p.look = this.look(look); this.bump();
      return { ok: true };
    }
    addBots(n) {
      for (let k = 0; k < n && this.players.length < RULES.maxPlayers; k++) {
        const free = BOTS.filter((b) => !this.players.some((p) => p.name === b));
        this.addPlayer(free.length ? free[Math.floor(this.random() * free.length)] : 'Bot', { bot: true, look: { e: Math.floor(this.random() * (RULES.pictures + 1)) } });
      }
    }
    removeBots() { if (this.phase === 'lobby') { this.players = this.players.filter((p) => !p.bot); this.bump(); } }
    removePlayer(id) {
      const p = this.player(id);
      if (!p) return;
      if (this.phase === 'lobby' || !p.playing) this.players = this.players.filter((x) => x.id !== id);
      else { p.connected = false; if (this.phase === 'over') p.gone = true; } // mid game the timer knocks them out, after it their can goes
      if (this.hostId === id) this.passHost();
      this.bump();
    }
    // The host can remove someone between games, never in the middle of one.
    kick(id) {
      const p = this.player(id);
      if (this.phase !== 'lobby' && this.phase !== 'over') return { error: 'Wait until this game ends.' };
      if (!p || p.gone || id === this.hostId) return { error: 'That player already left.' };
      this.removePlayer(id);
      return { ok: true };
    }
    passHost() {
      const next = this.players.find((p) => !p.bot && p.connected);
      this.hostId = next ? next.id : null;
    }
    setConnected(id, on) {
      const p = this.player(id);
      if (!p || p.connected === on) return;
      p.connected = on;
      if (!on && this.hostId === id && this.players.some((x) => !x.bot && x.connected)) this.passHost();
      if (on && !this.player(this.hostId)) this.hostId = id;
      this.bump();
    }
    setCategory(id) {
      if (this.phase !== 'lobby' || (id !== 'random' && !category(id))) return;
      this.surprise = id === 'random'; if (!this.surprise) this.categoryId = id;
      this.bump();
    }

    start() {
      if (this.phase !== 'lobby') return { error: 'The game has already started.' };
      this.players = this.players.filter((p) => p.connected);
      if (this.players.length < RULES.minPlayers) { this.bump(); return { error: `You need ${RULES.minPlayers} players. Add a bot or two.` }; }
      if (this.surprise) { const rest = cats.filter((c) => c.id !== this.played); this.categoryId = rest[Math.floor(this.random() * rest.length)].id; }
      this.played = this.categoryId; // so the next surprise is a different one
      this.reset();
      for (const p of this.players) Object.assign(p, { alive: true, playing: true, outRound: 0, out: null, rounds: 0 });
      this.nextRound();
      return { ok: true };
    }
    toLobby() {
      if (this.phase !== 'over') return;
      this.players = this.players.filter((p) => p.connected);
      for (const p of this.players) { p.alive = false; p.playing = false; }
      if (!this.player(this.hostId)) this.passHost();
      this.phase = 'lobby'; this.reset(); this.bump();
    }

    freeWords() { return this.cat.list.filter((w) => !this.used.has(w)); }
    sample(list, n) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a.slice(0, n);
    }
    timer(ms) { this.duration = ms; this.endsAt = this.now() + ms; }

    nextRound() {
      this.round++;
      const live = this.alive();
      if (live.length === 2) return this.startDuel();
      this.phase = 'answer';
      this.timer(Math.max(RULES.lastTimer, RULES.firstTimer - RULES.timerStep * (this.round - 1)));
      const free = this.freeWords();
      this.shortlist = null;
      // Few words left, or a long game: everyone fights over the same few words.
      if (this.round >= RULES.closingRound || free.length < live.length * 2) {
        const size = Math.max(3, live.length);
        let list = this.sample(free.slice(0, size * 3), size);
        if (list.length < size) list = list.concat(this.sample(this.cat.list.filter((w) => !list.includes(w)), size - list.length));
        this.shortlist = list;
      }
      for (const p of this.players) { p.answer = null; p.pick = null; p.lockedAt = 0; p.hints = 0; p.typed = null; }
      for (const p of live) if (p.bot) p.botAt = this.now() + this.duration * (0.15 + this.random() * 0.65);
      this.bump();
    }

    submit(id, text) {
      const p = this.player(id);
      if (this.phase !== 'answer' || !p || !p.alive) return { error: 'You can’t answer right now.' };
      if (p.answer) return { error: 'You’re already locked in.' };
      if (this.now() > this.endsAt + 400) return { error: 'Too late, time ran out.' };
      const r = judge(this.cat, text), w = r.word, Up = (x) => x[0].toUpperCase() + x.slice(1);
      if (!w) {
        const open = (r.maybe || []).filter((x) => (this.shortlist ? this.shortlist.includes(x) : !this.used.has(x)));
        if (r.maybe && !open.length && !this.shortlist) return { error: `If you mean ${r.maybe[0]}, it’s already burned.` };
        if (open.length && p.hints < RULES.hints) { p.hints++; return { error: 'Did you mean this?', maybe: open }; }
        if (this.onMiss) this.onMiss(this.categoryId, clean(text));
        return { error: r.near || r.maybe ? 'So close. Check your spelling.' : 'That one isn’t on the list. Try another.' };
      }
      if (this.shortlist) { if (!this.shortlist.includes(w)) return { error: 'Pick from the words on the board.' }; }
      else if (this.used.has(w)) return { error: `${Up(w)} is already burned.` };
      this.lock(p, w); p.typed = r.fixed ? String(text).trim().slice(0, 40) : null;
      return { ok: true, word: w, typed: p.typed };
    }
    lock(p, w) { p.answer = w; p.lockedAt = this.now(); this.lockVersion++; }

    botAnswer() {
      if (this.shortlist) return this.shortlist[Math.floor(this.random() * this.shortlist.length)];
      const free = this.freeWords();
      if (this.random() < 0.02 + this.round * 0.012) return null; // bots blank too
      // Lean toward obvious words, and get more careful as the game goes on.
      const reach = Math.min(free.length, 18 + this.round * 5 + this.players.length);
      return free[Math.floor(Math.pow(this.random(), 1.35) * reach)];
    }

    tick() {
      const t = this.now();
      if (this.phase === 'answer') {
        for (const p of this.players) if (p.bot && p.alive && !p.answer && p.botAt && t >= p.botAt) {
          const w = this.botAnswer(); p.botAt = 0;
          if (w) this.lock(p, w);
        }
        const live = this.alive();
        if (t >= this.endsAt + 250 || live.every((p) => p.answer || (p.bot && !p.botAt) || !p.connected)) this.resolve();
      } else if (this.phase === 'duel') {
        for (const p of this.alive()) if (p.bot && !p.pick && t >= p.botAt) {
          const r = () => this.duel.words[Math.floor(this.random() * this.duel.words.length)];
          p.pick = { hide: r(), guess: r() }; this.lockVersion++;
        }
        if (t >= this.endsAt + 250 || this.alive().every((p) => p.pick || !p.connected)) this.resolveDuel();
      } else if (this.phase === 'reveal' && t >= this.endsAt) {
        if (this.winners.length) { this.phase = 'over'; this.bump(); } else this.nextRound();
      }
    }

    resolve() {
      const live = this.alive(), by = new Map(), missed = [];
      for (const p of live) {
        if (!p.answer) { missed.push(p.id); continue; }
        if (!by.has(p.answer)) by.set(p.answer, []);
        by.get(p.answer).push(p.id);
      }
      const groups = [...by].map(([word, ids]) => ({ word, ids })).sort((a, b) => b.ids.length - a.ids.length || (a.word < b.word ? -1 : 1));
      const safe = groups.filter((g) => g.ids.length === 1).map((g) => g.ids[0]);
      const replay = safe.length === 0;
      for (const g of groups) {
        if (!this.used.has(g.word)) { this.used.add(g.word); this.burned.push({ word: g.word, n: g.ids.length, round: this.round }); }
        if (g.ids.length > 1 && !replay) this.kills[g.word] = (this.kills[g.word] || 0) + g.ids.length;
      }
      this.blank = replay && groups.length === 0 ? this.blank + 1 : 0;
      if (!replay) {
        for (const g of groups) if (g.ids.length > 1) for (const id of g.ids) this.knock(id, { word: g.word, by: g.ids.filter((x) => x !== id) });
        for (const id of missed) this.knock(id, { word: null, by: [] });
        for (const id of safe) this.player(id).rounds++;
      }
      this.last = { kind: 'round', round: this.round, groups, missed, replay };
      if (safe.length === 1) this.win(safe);
      else if (this.blank >= RULES.maxBlankReplays) this.win(live.map((p) => p.id));
      this.toReveal();
    }
    knock(id, out) { const p = this.player(id); p.alive = false; p.outRound = this.round; p.out = out; }
    toReveal() { this.phase = 'reveal'; this.timer(RULES.reveal); this.bump(); }

    // ---- The last two: hide a word, guess theirs ----
    startDuel() {
      const n = this.duel ? this.duel.n + 1 : 1;
      const size = n === 1 ? 4 : 3;
      let list = this.sample(this.freeWords().slice(0, 24), size);
      if (list.length < size) list = list.concat(this.sample(this.cat.list.filter((w) => !list.includes(w)), size - list.length));
      this.duel = { n, words: list };
      this.phase = 'duel'; this.shortlist = null; this.timer(RULES.duel);
      for (const p of this.players) { p.pick = null; p.answer = null; }
      for (const p of this.alive()) if (p.bot) p.botAt = this.now() + 2500 + this.random() * 5000;
      this.bump();
    }
    duelPick(id, hide, guess) {
      const p = this.player(id);
      if (this.phase !== 'duel' || !p || !p.alive) return { error: 'You’re not in this showdown.' };
      if (p.pick) return { error: 'You’re already locked in.' };
      if (this.now() > this.endsAt + 400) return { error: 'Too late, time ran out.' };
      if (!this.duel.words.includes(hide) || !this.duel.words.includes(guess)) return { error: 'Pick one word to hide and one to guess.' };
      p.pick = { hide, guess }; this.lockVersion++;
      return { ok: true };
    }
    resolveDuel() {
      const [a, b] = this.alive(), w = this.duel.words;
      for (const p of [a, b]) if (!p.pick) p.pick = { hide: w[Math.floor(this.random() * w.length)], guess: null };
      const aHit = a.pick.guess === b.pick.hide, bHit = b.pick.guess === a.pick.hide;
      this.last = { kind: 'duel', round: this.round, words: w, picks: [{ id: a.id, ...a.pick, hit: aHit }, { id: b.id, ...b.pick, hit: bHit }], replay: aHit === bHit };
      if (aHit !== bHit) {
        const [won, lost] = aHit ? [a, b] : [b, a];
        this.knock(lost.id, { word: lost.pick.hide, by: [won.id], duel: true });
        this.kills[lost.pick.hide] = (this.kills[lost.pick.hide] || 0) + 1;
        this.win([won.id]);
      } else if (this.duel.n >= RULES.maxDuels) this.win([a.id, b.id]);
      this.toReveal();
    }
    win(ids) { this.winners = ids; for (const id of ids) { const p = this.player(id); p.wins++; } }

    // What one player is allowed to see. Nobody's live answer is ever in here.
    view(id) {
      const me = this.player(id);
      const live = this.phase === 'answer' || this.phase === 'duel';
      return {
        code: this.code, phase: this.phase, round: this.round, hostId: this.hostId, you: id,
        category: this.phase === 'lobby' && this.surprise ? { id: 'random', name: 'Random' } : { id: this.cat.id, name: this.cat.name },
        endsIn: Math.max(0, this.endsAt - this.now()), duration: this.duration,
        players: this.players.map((p) => ({ id: p.id, name: p.name, bot: p.bot, alive: p.alive, playing: p.playing, on: p.connected, outRound: p.outRound, wins: p.wins, look: p.look, gone: p.gone || undefined })),
        locked: this.lockedIds(), burned: this.burned, shortlist: this.shortlist,
        duel: this.phase === 'duel' ? this.duel : null, last: live ? null : this.last,
        winners: this.phase === 'over' || this.phase === 'reveal' ? this.winners : [],
        deadliest: this.phase === 'over' ? Object.entries(this.kills).sort((x, y) => y[1] - x[1])[0] || null : null,
        me: me ? { alive: me.alive, playing: me.playing, answer: me.answer, typed: me.typed, pick: me.pick, out: me.out, outRound: me.outRound, rounds: me.rounds } : null,
      };
    }
    lockedIds() {
      if (this.phase === 'answer') return this.players.filter((p) => p.alive && p.answer).map((p) => p.id);
      if (this.phase === 'duel') return this.players.filter((p) => p.alive && p.pick).map((p) => p.id);
      return [];
    }
  }

  const api = { Room, RULES, check, judge, category, dailyCategory, categories: cats.map((c) => ({ id: c.id, name: c.name, size: c.list.length })) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Jinx = api;
})(typeof self !== 'undefined' ? self : this);
