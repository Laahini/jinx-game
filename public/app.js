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
  // One color per category. All are light enough for dark text.
  const HUE = { fruits: '#ff8a70', animals: '#6ccb93', countries: '#7fb2ff', states: '#ff9c9c', vegetables: '#b5d45a', sports: '#ffb454', jobs: '#b3a1ff', drinks: '#6fd6d0', kitchen: '#ffd15c', body: '#ffa3c7', colors: '#d99bf0', instruments: '#93a8ff' };
  const COLORS = ['#ff8a70', '#7fb2ff', '#ffd15c', '#b3a1ff', '#6ccb93', '#ffa3c7', '#6fd6d0', '#ffb454'];
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  let online = null;   // facts from the server, or false when there is none
  let link = null;     // the current game connection
  let view = null, deadline = 0, shape = '', message = '', pick = {}, startsAt = 0, kickId = 0;

  const dot = (p) => `<span class="dot" style="--p:${COLORS[p.id % COLORS.length]}">${esc(((p.name.match(/[\p{L}\p{N}]/u) || [...p.name])[0]).toUpperCase())}</span>`;
  const mark = '<svg viewBox="0 0 34 22" aria-hidden="true" style="isolation:isolate"><circle cx="11" cy="11" r="11" fill="#ff6a4d"/><circle cx="23" cy="11" r="11" fill="#6b5bff" style="mix-blend-mode:multiply"/></svg>';

  // A random label for this browser, so a removed player can't walk straight back in.
  let device = store.get('device');
  if (!device) { device = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('device', device); }

  // ---- Motion ----
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const ease = 'cubic-bezier(.2,.8,.2,1)';
  const move = (el, frames, ms, o = {}) => el && !still.matches && el.animate && el.animate(frames, { duration: ms, easing: ease, ...o });
  const hue = (id) => document.documentElement.style.setProperty('--c', HUE[id] || HUE.fruits);

  // ---- Connections ----
  function practice(name) {
    const room = new J.Room({ category: online && online.today || J.dailyCategory(new Date().toDateString()) });
    const me = room.addPlayer(name).id;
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
    const name = store.get('name') || '';
    app.className = 'home';
    app.innerHTML = `<div class="bar">${mark}<span>Jinx</span></div>
    <header class="hero">
      <svg class="venn" viewBox="0 0 640 340" role="img" aria-label="Two people both say mango, and the overlap is a jinx"><circle cx="210" cy="170" r="165" fill="#ff6a4d"/><circle cx="430" cy="170" r="165" fill="#6b5bff"/><text x="152" y="181" fill="#17131f">mango</text><text x="490" y="181" fill="#fff">mango</text><text x="320" y="181" fill="#fff" class="hit">jinx</text></svg>
      <h1>Say the same thing and you’re both out.</h1></header>
    <section>
      <div><label for="name"><b>Your name</b></label><input id="name" maxlength="16" autocomplete="nickname" value="${esc(name)}" style="margin-top:8px"></div>
      <p class="err" role="alert" id="err">${esc(why)}</p>
      <div class="row" id="friends" ${online ? '' : 'hidden'}>
        <button class="grow" data-do="create">Start a room</button>
        <form class="row grow" id="joinform" style="flex-wrap:nowrap"><input id="code" aria-label="Room code" placeholder="Room code" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(code)}"><button class="alt">Join</button></form>
      </div>
      <button class="alt" data-do="practice">Play against bots</button>
      <p class="small mute" id="offline" ${online === false ? '' : 'hidden'}>This copy is for practice. Rooms with friends are on the live site.</p>
    </section>
    <section class="night" ${online ? '' : 'hidden'}><div class="row"><div class="grow"><h3>Tonight’s big game</h3><p class="mute" id="nightline"></p></div><button class="alt" data-do="night">Join the lobby</button></div></section>
    <ul class="how">
      <li><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="18" fill="#ff6a4d"/></svg><h3>Think of one</h3><p class="mute">Everyone gets one category and types an answer in secret.</p></li>
      <li><svg viewBox="0 0 54 36"><circle cx="18" cy="18" r="18" fill="#ff6a4d"/><circle cx="36" cy="18" r="18" fill="#6b5bff" style="mix-blend-mode:multiply"/></svg><h3>Match and you’re out</h3><p class="mute">If anyone else said it too, you all go down together.</p></li>
      <li><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="17" fill="none" stroke="#b9b3c6" stroke-width="2"/><path d="M6 30 30 6" stroke="#b9b3c6" stroke-width="2"/></svg><h3>Words burn</h3><p class="mute">Every word played is gone for good. The easy ones go first.</p></li></ul>`;
    const [a, b] = app.querySelectorAll('.venn circle');
    move(a, [{ transform: 'translateX(-70px)' }, { transform: 'none' }], 900); move(b, [{ transform: 'translateX(70px)' }, { transform: 'none' }], 900);
    move(app.querySelector('.hit'), [{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], 1200);
    if (code && !name) $('name').focus();
    clock();
  }
  function myName() {
    const n = $('name').value.trim();
    if (!n) { $('err').textContent = 'Type a name first.'; $('name').focus(); return null; }
    store.set('name', n); return n;
  }
  async function seat(path, data) {
    const r = await post(path, { ...data, device });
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
    return view.players.some(canKick) ? '<p class="small mute">Tap a player to remove them.</p>' : '';
  }
  function caps(players, lockedIds = []) {
    const me = players.filter((p) => p.id === view.you), rest = players.filter((p) => p.id !== view.you);
    const all = me.concat(rest.sort((a, b) => b.alive - a.alive));
    const live = view.phase === 'answer' || view.phase === 'duel';
    return `<ul class="caps ${players.length > 14 ? 'crowd' : ''} ${live ? 'live' : ''}">${all.map((p) => {
      const face = `${dot(p)}<span class="nm">${p.id === view.you ? 'You' : esc(p.name)}</span>`;
      return `<li data-p="${p.id}" class="${view.phase !== 'lobby' && p.playing && !p.alive ? 'out' : ''} ${lockedIds.includes(p.id) ? 'in' : ''}" title="${esc(p.name)}">${canKick(p) ? `<button class="capbtn" data-kick="${p.id}" aria-label="Remove ${esc(p.name)}">${face}</button>` : face}</li>`;
    }).join('')}</ul>`;
  }
  function burnt() {
    if (!view.burned.length) return '';
    return `<section><h3>Burned words</h3><ul class="burn">${view.burned.slice().reverse().map((b) => `<li><s>${esc(b.word)}</s>${b.n > 1 ? `<b>${b.n}</b>` : ''}</li>`).join('')}</ul></section>`;
  }
  const bar = () => `<div class="bar">${mark}<span>${view.nightly ? 'Tonight’s big game' : link.local ? 'Practice' : 'Room ' + esc(view.code)}</span><button class="link" data-do="leave">Leave</button></div>`;
  const isHost = () => view.hostId === view.you;

  function lobby() {
    const need = J.RULES.minPlayers - view.players.length;
    const top = view.nightly ? `<p>${esc(view.category.name)}</p><h2>Starts in <span id="count"></span></h2><p>Keep this page open and it starts by itself.</p>`
      : link.local ? `<p>Next up</p><h2>${esc(view.category.name)}</h2>`
        : `<p>Friends join with this code</p><p class="code">${esc(view.code)}</p><button class="alt" data-do="invite" style="justify-self:start;margin-top:8px">Copy invite link</button>`;
    return `<div class="block">${top}</div>
    <section><h3>${plural(view.players.length, 'player')}</h3>${caps(view.players)}${kickBar()}
      ${isHost() && !view.nightly ? `<div class="row"><button class="alt" data-do="bots">Add 3 bots</button>${view.players.some((p) => p.bot) ? '<button class="link" data-do="nobots">Remove bots</button>' : ''}</div>` : ''}</section>
    ${view.nightly ? '' : isHost() ? `<section><h3>Category</h3><div class="tiles">${J.categories.map((c) => `<button data-cat="${c.id}" style="--k:${HUE[c.id]}" aria-pressed="${c.id === view.category.id}">${c.name}</button>`).join('')}</div>
      <button data-do="start" ${need > 0 ? 'disabled' : ''}>${need > 0 ? `Need ${need} more to start` : 'Start game'}</button><p class="err" role="alert" id="err">${esc(message)}</p></section>`
      : `<section><h3>Category</h3><p class="said">${esc(view.category.name)}</p><p class="mute">Waiting for ${esc(nameOf(view.hostId))} to start.</p></section>`}`;
  }
  const timed = (small, big) => `<div class="block timed"><div class="fill"></div><div class="top"><div><p>${small}</p><h2>${big}</h2></div><span class="num" id="clock"></span></div></div>`;
  function answer() {
    const me = view.me || {}, left = view.players.filter((p) => p.alive).length;
    let body;
    if (!me.alive) body = `<p>${me.playing ? 'You’re out. Watch who goes next.' : 'You joined mid game. You’re in for the next one.'}</p>`;
    else if (me.answer) body = `<p class="said cap1">${esc(me.answer)}</p><p class="mute">Locked in. Hope nobody else thought of it.</p>`;
    else if (view.shortlist) body = `<p><b>Closing time.</b> Everyone picks from these words.</p><div class="chips">${view.shortlist.map((w) => `<button data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div><p class="err" role="alert" id="err"></p>`;
    else body = `<form id="ansform" class="row" style="flex-wrap:nowrap"><input id="ans" aria-label="Your answer" placeholder="Type one" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send"><button>Lock in</button></form><p class="err" role="alert" id="err"></p>`;
    return `${timed(`Round ${view.round}`, esc(view.category.name))}<section>${body}</section>
    <section><h3>${left} left <span id="lockline" class="mute" style="font-weight:400"></span></h3>${caps(view.players.filter((p) => p.playing), view.locked)}</section>${burnt()}`;
  }
  function duel() {
    const me = view.me || {}, two = view.players.filter((p) => p.alive), foe = two.find((p) => p.id !== view.you);
    const set = (kind) => `<div class="chips">${view.duel.words.map((w) => `<button data-${kind}="${esc(w)}" aria-pressed="${pick[kind] === w}">${esc(w)}</button>`).join('')}</div>`;
    const body = !me.alive ? `<p>${esc(two.map((p) => p.name).join(' and '))} each hide a word and guess the other’s.</p><p class="said cap1">${view.duel.words.map(esc).join(', ')}</p>`
      : me.pick ? `<p class="said cap1">Hiding ${esc(me.pick.hide)}</p><p class="mute">You guessed ${esc(foe.name)} is hiding ${esc(me.pick.guess)}.</p>`
        : `<h3>Hide behind one word</h3>${set('hide')}<h3>Guess where ${esc(foe.name)} is hiding</h3>${set('guess')}<button data-do="duel" ${pick.hide && pick.guess ? '' : 'disabled'}>Lock in</button><p class="err" role="alert" id="err"></p>`;
    return `${timed(view.duel.n > 1 ? `Last two standing, try ${view.duel.n}` : 'Last two standing', 'Showdown')}<section>${body}</section><section>${caps(view.players.filter((p) => p.playing), view.locked)}</section>`;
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
    const who = (ids) => `<span class="lap" aria-hidden="true">${ids.slice(0, 5).map((id) => dot(view.players.find((p) => p.id === id))).join('')}</span>`;
    const item = (ids, title, text) => `<li>${who(ids)}<span class="txt"><b class="cap1">${title}</b><span class="mute">${text}</span></span></li>`;
    let rows;
    if (l.kind === 'duel') rows = l.picks.map((p) => item([p.id], esc(nameOf(p.id)), `Hid behind ${esc(p.hide)} and ${p.guess ? `guessed ${esc(p.guess)}` : 'didn’t guess'}`)).join('');
    else {
      const boom = l.groups.filter((g) => g.ids.length > 1), safe = l.groups.filter((g) => g.ids.length === 1);
      rows = boom.map((g) => item(g.ids, esc(g.word), `${l.replay ? 'Matched' : 'Took out'} ${esc(list(g.ids))}`)).join('')
        + (l.missed.length && !l.replay ? item(l.missed, 'No answer', esc(list(l.missed))) : '')
        + safe.slice(0, 12).map((g) => item(g.ids, esc(g.word), g.ids[0] === view.you ? 'You’re safe' : `${esc(nameOf(g.ids[0]))} is safe`)).join('')
        + (safe.length > 12 ? `<li class="mute">${safe.length - 12} more are safe</li>` : '');
    }
    return `<div class="block"><h2>${esc(head)}</h2>${line ? `<p>${esc(line)}</p>` : ''}</div><ul class="hits">${rows}</ul>
      <section><h3>${view.players.filter((p) => p.alive).length} left</h3>${caps(view.players.filter((p) => p.playing))}</section>${burnt()}`;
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
    return `<div class="block"><h2>${r.won ? (view.winners.length > 1 ? 'It’s a tie' : 'You win') : `${esc(list(view.winners))} ${view.winners.length > 1 ? 'tie' : 'wins'}`}</h2>
      ${me.playing ? `<p>${r.won ? `You outlasted ${plural(r.all.length - view.winners.length, 'player')}.` : `You placed ${r.place} of ${r.all.length}${me.out && me.out.word ? `, jinxed by ${esc(list(me.out.by))} on ${esc(me.out.word)}` : ''}.`}</p>` : ''}</div>
      <section>${view.deadliest ? `<p><b class="cap1">${esc(view.deadliest[0])}</b> was the deadliest word. It took out ${view.deadliest[1]}.</p>` : ''}
      <div class="row">${isHost() ? '<button class="grow" data-do="again">Play again</button>' : ''}${me.playing ? '<button class="alt grow" data-do="share">Copy my result</button>' : ''}</div>
      ${isHost() || view.nightly ? '' : `<p class="mute">Waiting for ${esc(nameOf(view.hostId))} to set up the next one.</p>`}<p class="err" role="status" id="err" style="color:var(--ink)"></p></section>
      <section>${caps(r.all)}${kickBar()}</section>${burnt()}`;
  }

  function show(v) {
    const before = view;
    view = v; deadline = performance.now() + v.endsIn; startsAt = performance.now() + (v.startsIn || 0);
    const newPhase = !before || before.phase !== v.phase || before.round !== v.round;
    if (newPhase) {
      message = ''; pick = {}; kickId = 0;
    }
    // Don't redraw while someone is typing: only the caps change then.
    const s = [v.phase, v.round, v.me && v.me.answer, v.me && !!v.me.pick].join();
    if (s === shape && (v.phase === 'answer' || v.phase === 'duel')) { locked(v.locked); return; }
    shape = s;
    hue(v.category.id); app.className = '';
    app.innerHTML = bar() + ({ lobby, answer, duel, reveal, over })[v.phase]();
    const fill = app.querySelector('.fill');
    if (fill) { // the color drains from the block, even for people who turn other motion off
      const left = Math.min(1, v.endsIn / v.duration);
      fill.animate([{ transform: `scaleX(${left})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, v.endsIn), fill: 'forwards' });
    }
    if (newPhase && v.phase === 'reveal') for (const lap of app.querySelectorAll('.lap')) [...lap.children].forEach((d, k) => k && move(d, [{ transform: 'translateX(26px)' }, { transform: 'none' }], 700));
    if (newPhase) move(app.querySelector('.block'), [{ transform: 'translateY(10px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], 350);
    if (newPhase) { scrollTo(0, 0); if (v.phase === 'reveal') $('say').textContent = verdict().join('. '); if (v.phase === 'answer') $('say').textContent = `Round ${v.round}. ${v.category.name}.`; }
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
    if ($('clock')) $('clock').textContent = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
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
      const at = app.querySelector('section'); const old = at.querySelector('textarea'); if (old) old.remove(); at.append(t); t.select();
    }
  }
  const site = () => location.origin + location.pathname;
  app.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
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
