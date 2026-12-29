// The page. It talks to a real server when there is one, and to a room
// running right here in the browser for practice games against bots.
{
  const J = self.Jinx;
  const $ = (id) => document.getElementById(id);
  const app = $('app');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, s = 'localStorage') { try { return self[s].getItem('jinx.' + k); } catch { return null; } },
    set(k, v, s = 'localStorage') { try { v == null ? self[s].removeItem('jinx.' + k) : self[s].setItem('jinx.' + k, v); } catch { /* storage is off */ } },
  };
  const PEOPLE = ['monkey', 'fox', 'frog', 'panda', 'lion', 'tiger', 'koala', 'pig', 'cat', 'dog', 'bear', 'rabbit', 'hamster', 'unicorn', 'octopus', 'penguin', 'chick', 'owl', 'dragon', 'raccoon', 'cow', 'mouse', 'ghost', 'alien'];
  const TREATS = ['boba', 'juice', 'cup', 'cone', 'donut', 'cupcake', 'lollipop', 'cookie', 'sundae', 'custard'];
  const COLORS = ['#ffd86b', '#ffb3d1', '#9fe8df', '#c9b6ff', '#ffc09a', '#a9dcff', '#c3ee9a', '#ffa9a9'];
  // Every category is its own color world: background, then the three waves.
  const WORLDS = {
    home: ['#7cd8ff', '#ffd23f', '#ff8a3d', '#ff4f93'], fruits: ['#ffd23f', '#ffa51f', '#ff6d9d', '#e0286c'], animals: ['#b4ee8e', '#5bd484', '#1bb394', '#0b7f86'],
    countries: ['#8fdcff', '#55bcff', '#2f7cf6', '#4a3fe0'], states: ['#ffb9ae', '#ff8272', '#e8415f', '#7b3ff2'], vegetables: ['#ddf36e', '#96da45', '#3dae5b', '#15775c'],
    sports: ['#ffc885', '#ff9a3c', '#f2542d', '#c2264b'], jobs: ['#cdbdff', '#a283ff', '#6d4df2', '#3f2bb8'], drinks: ['#a5f2e8', '#45d5d1', '#ff94b0', '#e63f77'],
    kitchen: ['#ffe59f', '#ffb947', '#ff7a59', '#d03c78'], body: ['#ffc8e0', '#ff93c4', '#d957d9', '#7d3bd6'], colors: ['#fff07a', '#ff9ad5', '#7b6cff', '#0f9fae'], instruments: ['#ffc0e9', '#bd7bff', '#6a5cff', '#2b3fc9'],
  };
  const pic = (n, cls = '') => `<img src="img/${n}.webp" alt="" ${cls && `class="${cls}"`} draggable="false">`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  let online = null;   // facts from the server, or false when there is none
  let link = null;     // the current game connection
  let view = null, deadline = 0, shape = '', message = '', pick = {}, startsAt = 0, kickId = 0;

  const cap = (p) => `<span class="ava" style="--c:${COLORS[p.id % COLORS.length]}">${pic((p.bot ? TREATS : PEOPLE)[p.face] || 'ghost')}${pic('boom', 'hit')}</span>`;
  let face = parseInt(store.get('face'), 10);
  if (!(face >= 0 && face < PEOPLE.length)) face = Math.floor(Math.random() * PEOPLE.length);

  // A random label for this browser, so a removed player can't walk straight back in.
  let device = store.get('device');
  if (!device) { device = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('device', device); }

  // ---- Soda level ----
  const liquid = $('liquid'), still = matchMedia('(prefers-reduced-motion:reduce)');
  let pour = null;
  function level(from, to, ms) { // percent full
    if (pour) pour.cancel();
    const at = (p) => `translateY(${100 - p}%)`;
    liquid.style.transform = at(to);
    if (!still.matches && liquid.animate) pour = liquid.animate([{ transform: at(from) }, { transform: at(to) }], { duration: ms, easing: ms > 2000 ? 'linear' : 'ease-out' });
  }
  const wave = (n, k) => `<svg class="wave ${k}" viewBox="0 0 1600 46" preserveAspectRatio="none"><path style="fill:var(--w${n})" d="M0 24q100-34 200 0t200 0 200 0 200 0 200 0 200 0 200 0 200 0v24H0z"/></svg>`;
  liquid.innerHTML = `${wave(1, 'c')}<u></u>${wave(2, 'b')}<u></u>${wave(3, 'a')}<i></i>`;
  $('soda').insertAdjacentHTML('beforeend', Array.from({ length: 10 }, (_, i) => `<s class="bub" style="left:${(i * 37 + 5) % 97}%;width:${12 + i * 7 % 26}px;height:${12 + i * 7 % 26}px;animation-duration:${8 + i * 3 % 9}s;animation-delay:-${i * 1.9}s"></s>`).join(''));
  function world(id) {
    const [bg, a, b, c] = WORLDS[id] || WORLDS.home, r = document.documentElement.style;
    r.setProperty('--bg', bg); r.setProperty('--w1', a); r.setProperty('--w2', b); r.setProperty('--w3', c);
    document.querySelector('meta[name=theme-color]').content = bg;
  }

  // ---- Little moments ----
  const M = self.Motion;
  function pop(sel, from = {}, gap = 0) { // springs things in, skipped for people who ask for less motion
    const els = [...app.querySelectorAll(sel)];
    if (!els.length || still.matches || !M || document.hidden) return;
    M.animate(els, { scale: [from.scale ?? 0.6, 1], y: [from.y ?? 0, 0] }, { type: 'spring', stiffness: 420, damping: 17, delay: gap ? M.stagger(gap) : 0 });
  }
  const shake = () => { const el = app.querySelector('.label'); if (el && !still.matches && M) M.animate(el, { x: [0, -14, 12, -9, 6, 0], rotate: [0, -1.5, 1.2, -0.8, 0.4, 0] }, { duration: 0.5 }); };
  function party() {
    if (still.matches || !self.confetti) return;
    const go = (x, angle) => confetti({ particleCount: 90, spread: 75, startVelocity: 52, angle, origin: { x, y: 0.75 }, colors: ['#ffd23f', '#ff4f93', '#6a35e8', '#2fd6c8', '#ff8a3d', '#35a7ff'], scalar: 1.2 });
    go(0, 60); go(1, 120); setTimeout(() => { go(0.2, 80); go(0.8, 100); }, 350);
  }

  // ---- Connections ----
  function practice(name) {
    const room = new J.Room({ category: online && online.today || J.dailyCategory(new Date().toDateString()) });
    const me = room.addPlayer(name, { face }).id;
    room.addBots(7); room.start();
    let v = 0, l = 0;
    const push = () => {
      if (v !== room.version) { v = room.version; l = room.lockVersion; show(room.view(me)); }
      else if (l !== room.lockVersion) { l = room.lockVersion; locked(room.lockedIds()); }
    };
    const timer = setInterval(() => { room.tick(); push(); }, 100);
    return {
      local: true, open: push,
      async act(m) {
        const out = m.type === 'answer' ? room.submit(me, m.text) : m.type === 'duel' ? room.duelPick(me, m.hide, m.guess)
          : m.type === 'category' ? room.setCategory(m.id) : m.type === 'bots' ? room.addBots(m.n) : m.type === 'nobots' ? room.removeBots()
          : m.type === 'kick' ? room.kick(m.id) : m.type === 'start' ? room.start() : m.type === 'again' ? room.toLobby() : null;
        return out || { ok: true };
      },
      close() { clearInterval(timer); },
    };
  }
  async function post(path, data) {
    try {
      const r = await fetch('api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
      return await r.json();
    } catch { return { error: 'Can’t reach the game. Check your connection.' }; }
  }
  function remote(code, token) {
    store.set('seat.' + code, token, 'sessionStorage');
    let es, dead = false, fails = 0;
    return {
      code,
      open() {
        es = new EventSource(`api/events?code=${code}&token=${encodeURIComponent(token)}`);
        es.addEventListener('state', (e) => { fails = 0; show(JSON.parse(e.data)); });
        es.addEventListener('locked', (e) => locked(JSON.parse(e.data)));
        es.addEventListener('kicked', () => { dead = true; es.close(); quit('The host removed you from that room.'); });
        es.onerror = () => {
          if (dead || es.readyState !== 2) return; // the browser retries by itself
          // A refresh also closes the stream, so wait a beat before giving up the seat.
          setTimeout(() => { if (dead) return; if (++fails < 3) this.open(); else lost(); }, 900);
        };
        const lost = () => {
          if (!view) { store.set('seat.' + code, null, 'sessionStorage'); link = null; home('', code === 'NIGHT' ? '' : code); }
          else quit('That game has ended.');
        };
      },
      act: (m) => post('act', { code, token, ...m }),
      close() { dead = true; es && es.close(); post('act', { code, token, type: 'leave' }); store.set('seat.' + code, null, 'sessionStorage'); },
    };
  }
  function enter(l) { link = l; view = null; shape = ''; message = ''; l.open(); }
  function quit(why) {
    if (link) link.close();
    link = null; view = null; shape = '';
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    home(why);
  }

  // ---- Home ----
  function home(why = '', code = '') {
    level(38, 38, 600);
    const name = store.get('name') || '';
    world('home');
    app.innerHTML = `<header class="hero">
      <div class="scene" aria-hidden="true">${pic('monkey', 'm')}${pic('fox', 'f')}${pic('boom', 'x')}<span class="say l">Mango!</span><span class="say r">Mango!</span></div>
      <h1 class="logo" aria-label="Jinx">${[['J', '#6a35e8', -6], ['i', '#ff4f93', 4], ['n', '#f47a16', -3], ['x', '#0fa99d', 6]].map(([l, c, r]) => `<span aria-hidden="true" style="--c:${c};--r:${r}deg">${l}</span>`).join('')}</h1>
      <p class="tag">Say the same thing as anyone else and you’re both out.</p></header>
    <section class="label">
      <div><label for="name"><b>Your name</b></label><input id="name" maxlength="16" autocomplete="nickname" placeholder="What do friends call you?" value="${esc(name)}"></div>
      <div role="group" aria-label="Pick your character"><p style="margin-bottom:8px"><b>Pick your character</b></p><div class="faces">${PEOPLE.map((n, i) => `<button type="button" data-face="${i}" aria-pressed="${i === face}" aria-label="${n}">${pic(n)}</button>`).join('')}</div></div>
      <p class="err" role="alert" id="err">${esc(why)}</p>
      <div class="row" id="friends" ${online ? '' : 'hidden'}>
        <button class="grow" data-do="create">Start a room</button>
        <form class="row grow" id="joinform" style="flex-wrap:nowrap"><input id="code" aria-label="Room code" placeholder="Room code" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(code)}"><button class="alt">Join</button></form>
      </div>
      <button class="aqua" data-do="practice">Play against bots</button>
      <p class="small" id="offline" ${online === false ? '' : 'hidden'}>This copy is for practice. Rooms with friends are on the live site.</p>
    </section>
    <section class="label night" ${online ? '' : 'hidden'}><div class="row">${pic('moon', 'moon')}<div class="grow"><h2 style="font-size:30px">Tonight’s big game</h2><p id="nightline"></p></div><button class="alt" data-do="night">Join the lobby</button></div></section>
    <ul class="steps">
      <li>${pic('shush')}<b>Think of one</b>Everyone types an answer in secret before time runs out.</li>
      <li>${pic('boom')}<b>Match and boom</b>If anyone else said it too, you all go down together.</li>
      <li>${pic('fire')}<b>Words burn</b>Every word played is gone for good. The easy ones go first.</li></ul>`;
    const mine = app.querySelector('.faces [aria-pressed=true]'), strip = app.querySelector('.faces');
    strip.scrollLeft = mine.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + 30;
    pop('.logo span', { y: -40 }, 0.07); pop('.say', { scale: 0 }, 0.15);
    if (code && !name) $('name').focus();
    clock();
  }
  function myName() {
    const n = $('name').value.trim();
    if (!n) { $('err').textContent = 'Type a name first.'; $('name').focus(); return null; }
    store.set('name', n); return n;
  }
  async function seat(path, data) {
    const r = await post(path, { ...data, device, face });
    if (r.error) { if ($('err')) $('err').textContent = r.error; return; }
    if (r.code !== 'NIGHT') history.replaceState(null, '', '#' + r.code);
    enter(remote(r.code, r.token));
  }

  // ---- Game ----
  const nameOf = (id) => id === view.you ? 'you' : (view.players.find((p) => p.id === id) || { name: 'someone' }).name;
  const list = (ids) => { const n = ids.map(nameOf); if (n.length > 4) return `${n.slice(0, 3).join(', ')} and ${n.length - 3} more`; return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`; };
  const canKick = (p) => isHost() && !view.nightly && p.on && p.id !== view.you && (view.phase === 'lobby' || view.phase === 'over');
  function kickBar() {
    const p = view.players.find((x) => x.id === kickId);
    if (p && canKick(p)) return `<div class="row kick" role="group" aria-label="Remove a player"><b class="grow">Remove ${esc(p.name)}?</b><button data-do="kick">Remove</button><button class="alt" data-do="keep">Keep</button></div>`;
    return view.players.some(canKick) ? '<p class="small">Tap a player to remove them.</p>' : '';
  }
  function caps(players, lockedIds = []) {
    const me = players.filter((p) => p.id === view.you), rest = players.filter((p) => p.id !== view.you);
    const all = me.concat(rest.sort((a, b) => b.alive - a.alive));
    return `<ul class="caps ${players.length > 14 ? 'crowd' : ''}">${all.map((p) => `<li data-p="${p.id}" class="${view.phase !== 'lobby' && p.playing && !p.alive ? 'out' : ''} ${lockedIds.includes(p.id) ? 'in' : ''}" title="${esc(p.name)}">${canKick(p) ? `<button class="capbtn" data-kick="${p.id}" aria-label="Remove ${esc(p.name)}">` : ''}${cap(p)}<span>${p.id === view.you ? 'You' : esc(p.name)}</span>${canKick(p) ? '</button>' : ''}</li>`).join('')}</ul>`;
  }
  function burnt() {
    if (!view.burned.length) return '';
    return `<section class="label"><p class="title">${pic('fire')}Burned words</p><ul class="burn">${view.burned.slice().reverse().map((b) => `<li>${esc(b.word)}${b.n > 1 ? `<b>${b.n}</b>` : ''}</li>`).join('')}</ul></section>`;
  }
  const bar = () => `<div class="bar"><span>${view.nightly ? 'Tonight’s big game' : link.local ? 'Practice' : 'Room ' + esc(view.code)}</span><button class="alt" data-do="leave">Leave</button></div>`;
  const isHost = () => view.hostId === view.you;

  function lobby() {
    const need = J.RULES.minPlayers - view.players.length;
    return `<section class="label">
      ${view.nightly ? `<h2>Starts in <span id="count"></span></h2><p>The category is <b>${esc(view.category.name)}</b>. Keep this page open and it starts by itself.</p>`
        : link.local ? '<h2>Go again?</h2>' : `<div><p>Friends join with this code</p><p class="code">${esc(view.code)}</p></div><button class="alt" data-do="invite" style="justify-self:start">Copy invite link</button>`}
      <p class="title">${plural(view.players.length, 'player')}</p>${caps(view.players)}${kickBar()}</section>
    ${view.nightly ? '' : `<section class="label"><p class="title">Category</p>${isHost()
        ? `<div class="tiles">${J.categories.map((c) => `<button data-cat="${c.id}" style="--c:${WORLDS[c.id][0]}" aria-pressed="${c.id === view.category.id}">${pic('c-' + c.id)}${c.name}</button>`).join('')}</div>
      <div class="row"><button class="aqua" data-do="bots">Add 3 bots</button>${view.players.some((p) => p.bot) ? '<button class="link" data-do="nobots">Remove bots</button>' : ''}</div>
      <button data-do="start" ${need > 0 ? 'disabled' : ''}>${need > 0 ? `Need ${need} more to start` : 'Start game'}</button><p class="err" role="alert" id="err">${esc(message)}</p>`
        : `<div class="head">${pic('c-' + view.category.id, 'pic')}<h2>${esc(view.category.name)}</h2></div><p>Waiting for ${esc(nameOf(view.hostId))} to start.</p>`}</section>`}`;
  }
  function answer() {
    const me = view.me || {}, left = view.players.filter((p) => p.alive).length;
    let body;
    if (!me.alive) body = `<p>${me.playing ? 'You’re out. Watch who goes next.' : 'You joined mid game. You’re in for the next one.'}</p>`;
    else if (me.answer) body = `<p class="locked">${esc(me.answer)}</p><p>Locked in. Hope nobody else thought of it.</p>`;
    else if (view.shortlist) body = `<p><b>Closing time.</b> Everyone picks from these words.</p><div class="chips">${view.shortlist.map((w) => `<button class="cap1" data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div><p class="err" role="alert" id="err"></p>`;
    else body = `<form id="ansform" class="row" style="flex-wrap:nowrap"><input id="ans" aria-label="Your answer" placeholder="Type one" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send"><button>Lock in</button></form><p class="err" role="alert" id="err"></p>`;
    return `<section class="label"><div class="head">${pic('c-' + view.category.id, 'pic')}<div><p><b>Round ${view.round}</b></p><h2>${esc(view.category.name)}</h2></div><span class="clock" id="clock"></span></div>${body}</section>
    <section class="label"><p class="title">${left} left <span id="lockline" class="small" style="font-weight:500"></span></p>${caps(view.players.filter((p) => p.playing), view.locked)}</section>${burnt()}`;
  }
  function duel() {
    const me = view.me || {}, two = view.players.filter((p) => p.alive), foe = two.find((p) => p.id !== view.you);
    const set = (kind) => `<div class="chips">${view.duel.words.map((w) => `<button class="cap1" data-${kind}="${esc(w)}" aria-pressed="${pick[kind] === w}">${esc(w)}</button>`).join('')}</div>`;
    const body = !me.alive ? `<p>${esc(two.map((p) => p.name).join(' and '))} each hide a word and guess the other’s.</p><p class="big cap1" style="font-size:26px">${view.duel.words.map(esc).join(', ')}</p>`
      : me.pick ? `<p class="locked">Hiding ${esc(me.pick.hide)}</p><p>You guessed ${esc(foe.name)} is hiding <b>${esc(me.pick.guess)}</b>.</p>`
        : `<p><b>Hide behind one word</b></p>${set('hide')}<p><b>Guess where ${esc(foe.name)} is hiding</b></p>${set('guess')}<button data-do="duel" ${pick.hide && pick.guess ? '' : 'disabled'}>Lock in</button><p class="err" role="alert" id="err"></p>`;
    return `<section class="label"><div class="head">${pic('zap', 'pic')}<div><p>${view.duel.n > 1 ? `Showdown, try ${view.duel.n}` : 'Last two standing'}</p><h2>Showdown</h2></div><span class="clock" id="clock"></span></div>${body}</section><section class="label">${caps(view.players.filter((p) => p.playing), view.locked)}</section>`;
  }
  function verdict() { // headline and line for the person looking
    const l = view.last, me = view.me || {}, won = view.winners;
    if (won.includes(view.you)) return won.length > 1 ? ['It’s a tie', 'Nobody could finish it. You share the win.'] : ['You win', l.kind === 'duel' ? 'You found their word and they missed yours.' : 'Nobody else is left standing.'];
    if (l.kind === 'duel') { if (l.replay) return ['Still tied', l.picks[0].hit ? 'You both guessed right. Go again.' : 'You both missed. Go again.'].map((s) => me.alive ? s : s.replace('You both', 'They both').replace('Go again', 'They go again')); }
    if (l.replay && l.kind === 'round') return l.groups.length ? ['Everyone got jinxed', 'Nobody was safe, so everyone still in goes again.'] : ['Nobody answered', 'One more try.'];
    if (me.out && me.outRound === l.round) return me.out.word ? ['Jinxed', me.out.duel ? `${list(me.out.by)} found you hiding behind ${me.out.word}.` : `${list(me.out.by)} said ${me.out.word} too. ${me.out.by.length === 1 ? `You owe ${nameOf(me.out.by[0])} a soda.` : 'That’s a lot of sodas.'}`] : ['Out of time', 'No answer means you’re out.'];
    if (me.alive) { const mine = l.groups.find((g) => g.ids[0] === view.you); return ['Safe', `Nobody else said ${mine ? mine.word : 'that'}.`]; }
    if (won.length) return [`${list(won)} ${won.length > 1 ? 'tie' : 'wins'}`, ''];
    const hits = l.groups.filter((g) => g.ids.length > 1).length;
    return [hits ? plural(hits, 'jinx').replace('jinxs', 'jinxes') : 'All clear', hits ? '' : 'No matches this round.'];
  }
  function reveal() {
    const l = view.last, [head, line] = verdict();
    let rows;
    if (l.kind === 'duel') rows = l.picks.map((p) => `<li class="${p.hit && !l.replay ? 'boom' : ''} ${p.id === view.you ? 'you' : ''}"><b>${esc(nameOf(p.id))}</b><span>hid behind ${esc(p.hide)} and ${p.guess ? `guessed ${esc(p.guess)}` : 'didn’t guess'}</span></li>`).join('');
    else {
      const boom = l.groups.filter((g) => g.ids.length > 1), safe = l.groups.filter((g) => g.ids.length === 1);
      rows = boom.map((g) => `<li class="boom ${g.ids.includes(view.you) ? 'you' : ''}">${pic('boom')}<b>${esc(g.word)}</b><span>${l.replay ? 'matched' : 'took out'} ${esc(list(g.ids))}</span></li>`).join('')
        + (l.missed.length && !l.replay ? `<li class="miss ${l.missed.includes(view.you) ? 'you' : ''}"><b>No answer</b><span>${esc(list(l.missed))}</span></li>` : '')
        + (safe.length ? `<li><b style="text-transform:none">Safe</b><span>${esc(safe.slice(0, 12).map((g) => `${nameOf(g.ids[0])} with ${g.word}`).join(', '))}${safe.length > 12 ? ` and ${safe.length - 12} more` : ''}</span></li>` : '');
    }
    const face = view.winners.includes(view.you) ? 'trophy' : head === 'Jinxed' || head === 'Everyone got jinxed' ? 'boom' : head === 'Safe' ? 'party' : head === 'Out of time' || head === 'Nobody answered' ? 'hourglass' : view.winners.length ? 'crown' : l.kind === 'duel' ? 'zap' : 'c-' + view.category.id;
    return `<section class="label"><div class="verdict">${pic(face)}<div><h2>${esc(head)}</h2>${line ? `<p>${esc(line)}</p>` : ''}</div></div><ul class="hits">${rows}</ul></section>
      <section class="label"><p class="title">${view.players.filter((p) => p.alive).length} left</p>${caps(view.players.filter((p) => p.playing))}</section>${burnt()}`;
  }
  function result() {
    const me = view.me || {}, all = view.players.filter((p) => p.playing);
    const won = view.winners.includes(view.you);
    const place = won ? 1 : 1 + all.filter((p) => p.alive || p.outRound > me.outRound).length;
    const lines = [`Jinx, ${view.category.name}`, won ? `Last one standing out of ${all.length}` : `Placed ${place} of ${all.length}`, '🟩'.repeat(Math.min(12, me.rounds || 0)) + (won ? '🏆' : '🟥')];
    if (me.out && me.out.word) lines.push(`Jinxed by ${list(me.out.by)} on ${me.out.word}`);
    return { won, place, all, text: lines.join('\n') };
  }
  function over() {
    const r = result(), me = view.me || {};
    return `<section class="label"><div class="verdict">${pic(r.won ? 'trophy' : 'crown')}<div><h2>${r.won ? (view.winners.length > 1 ? 'It’s a tie' : 'You win') : `${esc(list(view.winners))} ${view.winners.length > 1 ? 'tie' : 'wins'}`}</h2>
      ${me.playing ? `<p>${r.won ? `You outlasted ${plural(r.all.length - view.winners.length, 'player')}.` : `You placed ${r.place} of ${r.all.length}${me.out && me.out.word ? `, jinxed by ${esc(list(me.out.by))} on <b>${esc(me.out.word)}</b>` : ''}.`}</p>` : ''}</div></div>
      ${view.deadliest ? `<p class="locked" style="text-transform:none;font-size:20px"><span class="cap1">${esc(view.deadliest[0])}</span> was the deadliest word. It took out ${view.deadliest[1]}.</p>` : ''}
      <div class="row">${isHost() ? '<button class="grow" data-do="again">Play again</button>' : ''}${me.playing ? '<button class="alt grow" data-do="share">Copy my result</button>' : ''}</div>
      ${isHost() || view.nightly ? '' : `<p>Waiting for ${esc(nameOf(view.hostId))} to set up the next one.</p>`}<p class="err" role="status" id="err"></p></section>
      <section class="label">${caps(r.all)}${kickBar()}</section>${burnt()}`;
  }

  function show(v) {
    const before = view;
    view = v; deadline = performance.now() + v.endsIn; startsAt = performance.now() + (v.startsIn || 0);
    const newPhase = !before || before.phase !== v.phase || before.round !== v.round;
    if (newPhase) {
      message = ''; pick = {}; kickId = 0;
      if (v.phase === 'answer' || v.phase === 'duel') { const now = 8 + 87 * v.endsIn / v.duration; level(now, 8, Math.max(1, v.endsIn)); }
      else level(v.phase === 'over' ? 20 : 8, v.phase === 'over' ? 70 : v.phase === 'lobby' ? 38 : 30, 1200);
    }
    world(v.category.id);
    // Don't redraw while someone is typing: only the caps change then.
    const s = [v.phase, v.round, v.me && v.me.answer, v.me && !!v.me.pick].join();
    if (s === shape && (v.phase === 'answer' || v.phase === 'duel')) { locked(v.locked); return; }
    shape = s;
    app.innerHTML = bar() + ({ lobby, answer, duel, reveal, over })[v.phase]();
    if (newPhase) {
      scrollTo(0, 0);
      if (v.phase === 'reveal') {
        $('say').textContent = verdict().join('. ');
        pop('.verdict > img', { scale: 0 }); pop('.hits li', { scale: 0.8, y: 24 }, 0.09);
        if (v.me && v.me.out && v.me.outRound === v.round) shake();
        if (v.winners.includes(v.you)) party();
      } else { pop('.caps .ava', { scale: 0.4 }, Math.min(0.04, 0.6 / v.players.length)); pop('.verdict > img, .head .pic', { scale: 0 }); pop('.tiles button', { scale: 0.8 }, 0.025); } if (v.phase === 'answer') $('say').textContent = `Round ${v.round}. ${v.category.name}.`; }
    if ($('ans')) $('ans').focus({ preventScroll: true });
    locked(v.locked); clock();
  }
  const redraw = () => show({ ...view, endsIn: deadline - performance.now(), startsIn: startsAt - performance.now() });
  function locked(ids) {
    if (!view) return;
    view.locked = ids;
    for (const li of app.querySelectorAll('[data-p]')) li.classList.toggle('in', ids.includes(+li.dataset.p));
    if ($('lockline')) $('lockline').textContent = ids.length ? `${ids.length} locked in` : '';
  }
  const span = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`; };
  function clock() {
    if ($('clock')) { const s = Math.max(0, Math.ceil((deadline - performance.now()) / 1000)); $('clock').textContent = s; $('clock').classList.toggle('hot', s <= 3); }
    if ($('count')) $('count').textContent = span(startsAt - performance.now());
    if ($('nightline') && online) $('nightline').textContent = `${online.nightlyCategory}. Starts in ${span(online.at - performance.now())}.`;
  }
  setInterval(clock, 200);

  async function send(m) {
    const l = link, r = await l.act(m);
    if (link !== l) return;
    if (r.error) { message = r.error; if ($('err')) $('err').textContent = r.error; const a = $('ans'); if (a) { a.select(); a.focus(); } }
    else if (m.type === 'answer' && view && view.phase === 'answer') { view.me.answer = r.word; show({ ...view, locked: view.locked.concat(view.you), endsIn: deadline - performance.now(), startsIn: startsAt - performance.now() }); }
    else if (m.type === 'duel' && view && view.phase === 'duel') { view.me.pick = { hide: m.hide, guess: m.guess }; show({ ...view, endsIn: deadline - performance.now() }); }
  }
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); if ($('err')) $('err').textContent = done; return true; } catch {
      const t = document.createElement('textarea'); t.value = text; t.rows = 5; t.readOnly = true; t.setAttribute('aria-label', 'Copy this text'); t.style.cssText = 'width:100%;font:inherit;padding:12px;border-radius:14px';
      const at = app.querySelector('.label'); const old = at.querySelector('textarea'); if (old) old.remove(); at.append(t); t.select();
    }
  }
  const site = () => location.origin + location.pathname;
  app.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.face) { face = +d.face; store.set('face', face); for (const x of app.querySelectorAll('[data-face]')) x.setAttribute('aria-pressed', x === b); return; }
    if (d.cat) return send({ type: 'category', id: d.cat });
    if (d.word) return send({ type: 'answer', text: d.word });
    if (d.hide || d.guess) { const k = d.hide ? 'hide' : 'guess'; pick[k] = d[k]; for (const x of app.querySelectorAll(`[data-${k}]`)) x.setAttribute('aria-pressed', x === b); app.querySelector('[data-do=duel]').disabled = !(pick.hide && pick.guess); return; }
    if (d.kick || d.do === 'keep') { kickId = +d.kick || 0; redraw(); const k = app.querySelector('[data-do=kick]'); if (k) k.focus({ preventScroll: true }); return; }
    if (d.do === 'kick') { const id = kickId; kickId = 0; redraw(); return send({ type: 'kick', id }); }
    if (d.do === 'practice') { const n = myName(); if (n) enter(practice(n)); }
    if (d.do === 'create') { const n = myName(); if (n) seat('room', { name: n }); }
    if (d.do === 'night') { const n = myName(); if (n) seat('join', { name: n, code: 'NIGHT' }); }
    if (d.do === 'leave') quit();
    if (d.do === 'bots') send({ type: 'bots', n: 3 });
    if (['nobots', 'start', 'again'].includes(d.do)) send({ type: d.do });
    if (d.do === 'duel') send({ type: 'duel', ...pick });
    if (d.do === 'invite') { if (await copy(`${site()}#${view.code}`, 'Invite link copied.')) b.textContent = 'Copied'; }
    if (d.do === 'share') copy(result().text + (link.local ? '' : '\n' + site()), 'Copied. Paste it in the group chat.');
  });
  app.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'ansform') { const t = $('ans').value.trim(); if (t) send({ type: 'answer', text: t }); }
    if (e.target.id === 'joinform') { const n = myName(); if (n) seat('join', { name: n, code: $('code').value }); }
  });

  home();
  (async () => {
    try { const r = await fetch('api/health'); const h = await r.json(); online = h && h.jinx ? { ...h, at: performance.now() + h.nightlyIn } : false; } catch { online = false; }
    if (link) return; // they already started a practice game
    const code = /^#[A-Za-z]{4}$/.test(location.hash) ? location.hash.slice(1).toUpperCase() : '';
    const token = online && code && store.get('seat.' + code, 'sessionStorage');
    if (token) return enter(remote(code, token)); // back after a refresh
    const typed = $('name') && $('name').value; home('', online ? code : ''); if (typed) $('name').value = typed;
  })();
}
