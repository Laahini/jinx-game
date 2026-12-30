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
  const Art = self.JinxArt;
  const tin = (src) => `<img src="${src}" alt="">`;
  const flavor = Object.fromEntries(J.categories.map((c, i) => [c.id, i + (i >> 2)])); // so neighbors on a shelf differ
  const catCan = (id) => tin(Art.can(flavor[id] || 0, id));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  let online = null;   // facts from the server, or false when there is none
  let link = null;     // the current game connection
  let view = null, deadline = 0, shape = '', message = '', pick = {}, startsAt = 0, kickId = 0;

  const initial = (name) => (((name || '').match(/[\p{L}\p{N}]/u) || ['?'])[0]).toUpperCase();
  const can = (look, name) => `<span class="tin" style="--k:${Art.ink(look)}">${tin(Art.mine(look))}${look.e ? '' : `<i>${esc(initial(name))}</i>`}</span>`;
  const dot = (p, out) => (out ? `<span class="tin">${tin(Art.crushed(p.look))}</span>` : can(p.look, p.name));

  // Your own can, remembered on this browser
  const SWATCHES = ['#e8413c', '#ff7a2f', '#ffd23f', '#4fc267', '#7ff0c0', '#35a7b5', '#3b8be0', '#1f4fa0', '#8a5bd6', '#ff8fb3', '#96582f', '#fff0dc', '#33424b'];
  const NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Mint', 'Teal', 'Blue', 'Navy', 'Purple', 'Pink', 'Brown', 'Cream', 'Black'];
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c);
  let look, making = false;
  { const [a, l] = J.RULES.looks[Math.floor(Math.random() * J.RULES.looks.length)].split(' '); look = { a, l, e: 0 }; }
  try {
    const o = JSON.parse(store.get('look'));
    if (o && Art.flavors[o.f]) [o.a, o.l] = Art.flavors[o.f]; // a can from before colors were free
    if (o && isHex(o.a) && isHex(o.l) && o.e >= 0 && o.e <= Art.pictures.length) look = { a: o.a, l: o.l, e: o.e | 0 };
  } catch { /* start fresh */ }
  const nameOf2 = (id) => (view.players.find((p) => p.id === id) || {}).name;
  const canName = () => (view ? nameOf2(view.you) : $('name') ? $('name').value : store.get('name')) || '';
  function maker(name) {
    if (!making) return `<div class="mycan">${can(look, name)}<div><button class="alt" data-do="make">Design your can</button></div></div>`;
    const colors = (part, title) => `<h3>${title}</h3><div class="swatches">${SWATCHES.map((c, i) => `<button type="button" data-${part}="${c}" style="--c:${c}" aria-pressed="${look[part] === c}" aria-label="${NAMES[i]}"></button>`).join('')}
      <label class="any" style="--c:${look[part]}" data-on="${!SWATCHES.includes(look[part])}"><input type="color" data-part="${part}" value="${look[part]}" aria-label="${title}, any color"></label></div>`;
    return `<div class="maker inset"><div class="big">${can(look, name)}</div>
      ${colors('a', 'Can color')}${colors('l', 'Label color')}
      <h3>Picture</h3><div class="picks">${['Your initial', ...Art.pictures].map((n, e) => `<button type="button" data-pic="${e}" aria-pressed="${e === look.e}" aria-label="${n}">${can({ ...look, e }, name)}</button>`).join('')}</div>
      <button data-do="made">Done</button></div>`;
  }
  const redoMaker = () => { const m = $('maker'); if (m) m.innerHTML = maker(canName()); };

  // A random label for this browser, so a removed player can't walk straight back in.
  let device = store.get('device');
  if (!device) { device = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('device', device); }

  // ---- Motion ----
  const still = matchMedia('(prefers-reduced-motion:reduce)');
  const move = (el, frames, ms, o = {}) => el && !still.matches && el.animate && el.animate(frames, { duration: ms, ...o });
  const liquid = $('liquid');
  let pour = null;
  function level(from, to, ms, easing = 'ease-out') { // how full the screen is, in percent
    if (pour) pour.cancel();
    const at = (n) => `translateY(${100 - n}%)`;
    liquid.style.transform = at(to);
    if (!still.matches && liquid.animate) pour = liquid.animate([{ transform: at(from) }, { transform: at(to) }], { duration: ms, easing });
  }
  liquid.insertAdjacentHTML('afterend', Array.from({ length: 16 }, (_, i) => `<s class="bub" style="left:${(i * 37 + 5) % 97}%;width:${8 + i % 3 * 4}px;height:${8 + i % 3 * 4}px;animation-duration:${8 + i * 3 % 9}s;animation-delay:-${i * 1.9}s"></s>`).join(''));

  const Sound = self.JinxSound, Fizz = self.JinxFizz;
  if (store.get('sound') === 'off') Sound.set(false);
  const mute = $('mute'), showMute = () => { mute.setAttribute('aria-pressed', Sound.on); mute.setAttribute('aria-label', Sound.on ? 'Turn sound off' : 'Turn sound on'); mute.classList.toggle('off', !Sound.on); };
  showMute(); mute.addEventListener('click', () => { Sound.set(!Sound.on); store.set('sound', Sound.on ? 'on' : 'off'); showMute(); });
  for (const e of ['pointerup', 'keydown']) document.addEventListener(e, () => Sound.wake(), { passive: true });
  // On the home screen a tablet drops in now and then, and tapping the background drops one too.
  setInterval(() => { if (!view && !document.activeElement.matches('input')) Fizz.drop(1, { x: innerWidth * (Math.random() < 0.5 ? 0.04 + Math.random() * 0.1 : 0.86 + Math.random() * 0.1) }); }, 9000);
  setTimeout(() => { if (!view) Fizz.drop(2); }, 900);
  document.addEventListener('pointerdown', (e) => { if (e.target === document.body || e.target === document.documentElement || e.target === app) Fizz.drop(1, { x: e.clientX }); });

  // ---- Connections ----
  function practice(name) {
    const room = new J.Room();
    const me = room.addPlayer(name, { look }).id;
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
          : m.type === 'look' ? room.setLook(me, m.look) : m.type === 'kick' ? room.kick(m.id) : m.type === 'start' ? room.start() : m.type === 'again' ? room.toLobby() : null;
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
  const SAME = { a: Art.flavors[0][0], l: Art.flavors[0][1], e: 0 };
  function home(why = '', code = '') {
    const name = store.get('name') || '';
    level(16, 16, 1);
    app.className = 'home'; mute.classList.add('home');
    const shelf = (from) => `<div class="shelf">${J.categories.slice(from, from + 6).map((c, i) => from + i === 1 || from + i === 10 ? `<img class="same" src="${Art.can(0, 'fruits')}" alt="">` : catCan(c.id === 'fruits' ? 'colors' : c.id)).join('')}</div>`;
    app.innerHTML = `<div class="machine">
      <header class="inset sign"><h1>Jinx</h1><p>Say the same thing as anyone else and you’re both out.</p></header>
      <div class="inset shelves" aria-hidden="true">${shelf(0)}${shelf(6)}</div>
      <section class="inset panel">
        <div class="who"><div class="namebox"><label for="name">Your name</label><input id="name" maxlength="16" autocomplete="nickname" value="${esc(name)}"></div>
        <div id="maker">${maker(name)}</div></div>
        <p class="err" role="alert" id="err">${esc(why)}</p>
        <button data-do="create" ${online ? '' : 'hidden'}>Start a room</button>
        <div id="friends" ${online ? '' : 'hidden'}><form class="row" id="joinform" style="flex-wrap:nowrap;gap:4px"><input id="code" aria-label="Room code" placeholder="Room code" maxlength="5" autocapitalize="characters" autocomplete="off" value="${esc(code)}"><button class="alt">Join</button></form></div>
        <button class="${online ? 'alt' : ''}" data-do="practice">Play against bots</button>
        <p class="mute" id="offline" ${online === false ? '' : 'hidden'}>This copy is for practice. Rooms with friends are on the live site.</p>
      </section></div>
    <div class="below"><section class="card tonight" ${online ? '' : 'hidden'}><div class="row"><div class="grow"><h3>Tonight’s big game</h3><p class="mute" id="nightline"></p></div><button class="alt" data-do="night">Join the lobby</button></div></section>
    <section class="card"><ul class="how">
      <li><div>${tin(Art.can(1))}</div><h3>Think of one</h3><p class="mute">Everyone gets one category and types an answer in secret.</p></li>
      <li><div>${tin(Art.crushed(SAME))}${tin(Art.crushed(SAME))}</div><h3>Match and get crushed</h3><p class="mute">If anyone else said it too, you all go down together.</p></li>
      <li><div>${tin(Art.can(3))}</div><h3>Last can wins</h3><p class="mute">Every word played is gone for good, so it keeps getting harder.</p></li></ul></section></div>`;
    if (code && !name) $('name').focus();
    clock();
  }
  function myName() {
    const n = $('name').value.trim();
    if (!n) { $('err').textContent = 'Type a name first.'; $('name').focus(); return null; }
    store.set('name', n); return n;
  }
  async function seat(path, data) {
    const r = await post(path, { ...data, device, look });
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
      const out = view.phase !== 'lobby' && p.playing && !p.alive;
      const face = `${dot(p, out)}<span class="nm">${p.id === view.you ? 'You' : esc(p.name)}</span>`;
      return `<li data-p="${p.id}" class="${out ? 'out' : ''} ${lockedIds.includes(p.id) ? 'in' : ''}" title="${esc(p.name)}">${canKick(p) ? `<button class="capbtn" data-kick="${p.id}" aria-label="Remove ${esc(p.name)}">${face}</button>` : face}</li>`;
    }).join('')}</ul>`;
  }
  function burnt() {
    if (!view.burned.length) return '';
    return `<section class="card"><h3>Burned words</h3><ul class="burn">${view.burned.slice().reverse().map((b) => `<li><s>${esc(b.word)}</s>${b.n > 1 ? `<b>${b.n}</b>` : ''}</li>`).join('')}</ul></section>`;
  }
  const bar = () => `<div class="bar"><span>${view.nightly ? 'Tonight’s big game' : link.local ? 'Practice' : 'Room ' + esc(view.code)}</span><button class="link" data-do="leave">Leave</button></div>`;
  const isHost = () => view.hostId === view.you;

  function lobby() {
    const need = J.RULES.minPlayers - view.players.length;
    const top = view.nightly ? `<div class="head">${catCan(view.category.id)}<div><p>${esc(view.category.name)}</p><h2>Starts in <span id="count"></span></h2></div></div><p class="mute">Keep this page open and it starts by itself.</p>`
      : link.local ? '<h2>Practice</h2><p class="mute">Just you and the bots.</p>'
        : `<p>Friends join with this code</p><p class="code">${esc(view.code)}</p><button class="alt" data-do="invite" style="justify-self:start">Copy invite link</button>`;
    return `<section class="card">${top}</section>
    <section class="card"><h3>${plural(view.players.length, 'player')}</h3>${caps(view.players)}${kickBar()}
      <div id="maker">${maker(nameOf2(view.you))}</div>
      ${isHost() && !view.nightly ? `<div class="row"><button class="alt" data-do="bots">Add 3 bots</button>${view.players.some((p) => p.bot) ? '<button class="link" data-do="nobots">Remove bots</button>' : ''}</div>` : ''}</section>
    ${view.nightly ? '' : isHost() ? `<section class="card"><div class="head">${catCan(view.category.id)}<div><p>Category</p><h2>${esc(view.category.name)}</h2></div></div>${view.category.id === 'random' ? '<p class="mute">A surprise every game. Or pick one below.</p>' : ''}
      <button data-do="start" ${need > 0 ? 'disabled' : ''}>${need > 0 ? `Need ${need} more to start` : 'Start game'}</button><p class="err" role="alert" id="err">${esc(message)}</p>
      <div class="tiles">${[{ id: 'random', name: 'Random' }, ...J.categories].map((c) => `<button data-cat="${c.id}" aria-pressed="${c.id === view.category.id}">${catCan(c.id)}${c.name}</button>`).join('')}</div></section>`
      : `<section class="card"><div class="head">${catCan(view.category.id)}<div><p>Category</p><h2>${esc(view.category.name)}</h2></div></div><p class="mute">Waiting for ${esc(nameOf(view.hostId))} to start.</p></section>`}`;
  }
  const timed = (small, big) => `<div class="head">${catCan(view.category.id)}<div><p>${small}</p><h2>${big}</h2></div><span class="num" id="clock"></span></div>`;
  function answer() {
    const me = view.me || {}, left = view.players.filter((p) => p.alive).length;
    let body;
    if (!me.alive) body = `<p>${me.playing ? 'You’re out. Watch who goes next.' : 'You joined mid game. You’re in for the next one.'}</p>`;
    else if (me.answer) body = `<p class="said cap1">${esc(me.answer)}</p><p class="mute">${me.typed ? `We read “${esc(me.typed)}” as ${esc(me.answer)}. ` : ''}Locked in. Hope nobody else thought of it.</p>`;
    else if (view.shortlist) body = `<p><b>Closing time.</b> Everyone picks from these words.</p><div class="chips">${view.shortlist.map((w) => `<button data-word="${esc(w)}">${esc(w)}</button>`).join('')}</div><p class="err" role="alert" id="err"></p>`;
    else body = `<form id="ansform" class="row" style="flex-wrap:nowrap"><input id="ans" aria-label="Your answer" placeholder="Type one" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="send"><button>Lock in</button></form><p class="err" role="alert" id="err"></p>`;
    return `<section class="card">${timed(`Round ${view.round}`, esc(view.category.name))}${body}</section>
    <section class="card"><h3>${left} left <span id="lockline" class="mute"></span></h3>${caps(view.players.filter((p) => p.playing), view.locked)}</section>${burnt()}`;
  }
  function duel() {
    const me = view.me || {}, two = view.players.filter((p) => p.alive), foe = two.find((p) => p.id !== view.you);
    const set = (kind) => `<div class="chips duo">${view.duel.words.map((w) => `<button data-${kind}="${esc(w)}" aria-pressed="${pick[kind] === w}">${esc(w)}</button>`).join('')}</div>`;
    const body = !me.alive ? `<p>${esc(two.map((p) => p.name).join(' and '))} each hide a word and guess the other’s.</p><p class="said cap1">${view.duel.words.map(esc).join(', ')}</p>`
      : me.pick ? `<p class="said cap1">Hiding ${esc(me.pick.hide)}</p><p class="mute">You guessed ${esc(foe.name)} is hiding ${esc(me.pick.guess)}.</p>`
        : `<h3>Hide behind one word</h3>${set('hide')}<h3>Guess where ${esc(foe.name)} is hiding</h3>${set('guess')}<button data-do="duel" ${pick.hide && pick.guess ? '' : 'disabled'}>Lock in</button><p class="err" role="alert" id="err"></p>`;
    return `<section class="card">${timed(view.duel.n > 1 ? `Last two, try ${view.duel.n}` : 'Last two', 'Showdown')}${body}</section><section class="card">${caps(view.players.filter((p) => p.playing), view.locked)}</section>`;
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
    const who = (ids) => `<span class="lap ${ids.length > 2 ? 'many' : ''}" aria-hidden="true">${ids.length === 1 && view.players.find((p) => p.id === ids[0]).alive ? ((p) => can(p.look, p.name))(view.players.find((p) => p.id === ids[0])) : ids.slice(0, 4).map((id) => ((p) => tin(p.alive ? Art.mine(p.look) : Art.crushed(p.look)))(view.players.find((p) => p.id === id))).join('')}</span>`;
    const item = (ids, title, text, boom) => `<li ${boom ? 'class="boom"' : ''}>${who(ids)}<span class="txt"><strong class="cap1">${title}</strong><span class="mute">${text}</span></span></li>`;
    let rows;
    if (l.kind === 'duel') rows = l.picks.map((p) => item([p.id], esc(nameOf(p.id)), `Hid behind ${esc(p.hide)} and ${p.guess ? `guessed ${esc(p.guess)}` : 'didn’t guess'}`)).join('');
    else {
      const boom = l.groups.filter((g) => g.ids.length > 1), safe = l.groups.filter((g) => g.ids.length === 1);
      rows = boom.map((g) => item(g.ids, esc(g.word), `${l.replay ? 'Matched' : 'Crushed'} ${esc(list(g.ids))}`, true)).join('')
        + (l.missed.length && !l.replay ? item(l.missed, 'No answer', esc(list(l.missed))) : '')
        + safe.slice(0, 12).map((g) => item(g.ids, esc(g.word), g.ids[0] === view.you ? 'You’re safe' : `${esc(nameOf(g.ids[0]))} is safe`)).join('')
        + (safe.length > 12 ? `<li class="mute">${safe.length - 12} more are safe</li>` : '');
    }
    return `<section class="card"><div><h2>${esc(head)}</h2>${line ? `<p style="margin-top:10px">${esc(line)}</p>` : ''}</div><ul class="hits">${rows}</ul></section>
      <section class="card"><h3>${view.players.filter((p) => p.alive).length} left</h3>${caps(view.players.filter((p) => p.playing))}</section>${burnt()}`;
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
    const champ = view.players.find((p) => p.id === view.winners[0]);
    return `<section class="card"><div class="head">${can(champ.look, champ.name)}<div><h2>${r.won ? (view.winners.length > 1 ? 'It’s a tie' : 'You win') : `${esc(list(view.winners))} ${view.winners.length > 1 ? 'tie' : 'wins'}`}</h2>
      ${me.playing ? `<p>${r.won ? `You outlasted ${plural(r.all.length - view.winners.length, 'player')}.` : `You placed ${r.place} of ${r.all.length}${me.out && me.out.word ? `, jinxed by ${esc(list(me.out.by))} on ${esc(me.out.word)}` : ''}.`}</p>` : ''}</div></div>
      ${view.deadliest ? `<p><b class="cap1">${esc(view.deadliest[0])}</b> was the deadliest word. It crushed ${view.deadliest[1]}.</p>` : ''}
      <div class="row">${isHost() ? '<button class="grow" data-do="again">Play again</button>' : ''}${me.playing ? '<button class="alt grow" data-do="share">Copy my result</button>' : ''}</div>
      ${isHost() || view.nightly ? '' : `<p class="mute">Waiting for ${esc(nameOf(view.hostId))} to set up the next one.</p>`}<p class="err" role="status" id="err"></p></section>
      <section class="card">${caps(r.all.filter((p) => !p.gone))}${kickBar()}</section>${burnt()}`;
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
    app.className = ''; mute.classList.remove('home');
    app.innerHTML = bar() + ({ lobby, answer, duel, reveal, over })[v.phase]();
    if (newPhase) {
      if (v.phase === 'answer' || v.phase === 'duel') level(4 + 92 * v.endsIn / v.duration, 4, Math.max(1, v.endsIn), 'linear');
      else level(v.phase === 'lobby' ? 16 : 4, v.phase === 'over' ? 60 : 16, 900);
      const card = app.querySelector('.card'), hurt = v.last && v.last.groups ? v.last.groups.reduce((n, g) => n + (g.ids.length > 1 ? g.ids.length : 0), 0) : 0;
      if (v.phase === 'reveal' && before) { Sound.fx(hurt ? 'crush' : 'pop'); if (hurt) { if (innerWidth < 760) Fizz.front(); Fizz.drop(Math.min(6, hurt), { sides: innerWidth >= 900, high: innerWidth < 760 ? 0.4 : 1 }); } }
      if (v.phase === 'over' && before) { Fizz.front(); Fizz.drop(innerWidth < 600 ? 3 : 6, { big: true }); Sound.fx('win'); }
      if (v.phase === 'reveal' && v.me && v.me.out && v.me.outRound === v.round) move(card, [0, -10, 10, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), 420, { easing: 'steps(6)' });
      if (v.phase === 'reveal') for (const x of app.querySelectorAll('.boom .lap img')) move(x, [{ transform: 'translateY(-40px)' }, { transform: 'none' }], 260, { easing: 'steps(5)' });
    }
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
    if (r.maybe && $('err')) {
      $('err').innerHTML = `<span class="fix">${esc(r.error)} ${r.maybe.map((w) => `<button type="button" data-word="${esc(w)}">${esc(w)}</button>`).join('')}</span>`;
      const a = $('ans'); if (a) a.focus();
    } else if (r.error) { message = r.error; if ($('err')) $('err').textContent = r.error; const a = $('ans'); if (a) { a.select(); a.focus(); } }
    else if (m.type === 'answer' && view && view.phase === 'answer') { Sound.fx('pop'); view.me.answer = r.word; view.me.typed = r.typed; show({ ...view, locked: view.locked.concat(view.you), endsIn: deadline - performance.now(), startsIn: startsAt - performance.now() }); }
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
    if (d.a || d.l || d.pic || d.do === 'make' || d.do === 'made') {
      if (d.a) look = { ...look, a: d.a };
      if (d.l) look = { ...look, l: d.l };
      if (d.pic) look = { ...look, e: +d.pic };
      if (d.do) making = d.do === 'make';
      store.set('look', JSON.stringify(look));
      const key = d.a ? `[data-a="${d.a}"]` : d.l ? `[data-l="${d.l}"]` : d.pic ? `[data-pic="${d.pic}"]` : '#maker button';
      redoMaker(); const next = app.querySelector(key); if (next) next.focus({ preventScroll: !d.do });
      if (view && !d.do) send({ type: 'look', look });
      return;
    }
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
  // Any color. The cans follow along while you drag, and the room hears once you settle.
  app.addEventListener('input', (e) => {
    const part = e.target.dataset.part; if (!part) return;
    look = { ...look, [part]: e.target.value }; const box = $('maker'), name = canName();
    box.querySelector('.big').innerHTML = can(look, name);
    for (const b of box.querySelectorAll('[data-pic]')) b.innerHTML = can({ ...look, e: +b.dataset.pic }, name);
    for (const b of box.querySelectorAll(`[data-${part}]`)) b.setAttribute('aria-pressed', b.dataset[part] === look[part]);
    e.target.parentNode.style.setProperty('--c', look[part]); e.target.parentNode.dataset.on = !SWATCHES.includes(look[part]);
  });
  app.addEventListener('change', (e) => { if (e.target.dataset.part) { store.set('look', JSON.stringify(look)); if (view) send({ type: 'look', look }); } });
  app.addEventListener('input', (e) => { if (e.target.id === 'name' && !look.e) for (const i of app.querySelectorAll('#maker i')) i.textContent = initial(e.target.value); });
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
