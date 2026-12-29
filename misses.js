// Remembers answers the lists turned down, so good ones can be added later.
// Only the category, the word and a count are kept. Never who typed it or where.
const { nameOk } = require('./names.js');
module.exports = function misses({ log = console.log, max = 2000 } = {}) {
  let seen = new Map();
  return {
    add(category, text) {
      const w = String(text || '').trim();
      // Letters only and short, so nobody's phone number or chatter ends up in the log.
      if (!/^\p{L}[\p{L} ]{1,28}\p{L}$/u.test(w) || w.split(' ').length > 4 || !nameOk(w)) return;
      const k = `${category}|${w}`;
      if (seen.has(k) || seen.size < max) seen.set(k, (seen.get(k) || 0) + 1);
    },
    flush() {
      if (!seen.size) return;
      const by = {};
      for (const [k, n] of [...seen].sort((a, b) => b[1] - a[1])) { const [c, w] = k.split('|'); (by[c] = by[c] || []).push(n > 1 ? `${w} x${n}` : w); }
      seen = new Map();
      for (const [c, list] of Object.entries(by)) for (let i = 0; i < list.length; i += 60) log(`REJECTED ${c}: ${list.slice(i, i + 60).join(', ')}`);
    },
  };
};
