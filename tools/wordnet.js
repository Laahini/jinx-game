// Reads whole categories out of WordNet (wordnet.princeton.edu), a free dictionary
// that files every noun under a broader one, so "beagle" sits under "hound" under "dog".
// Each result is a list of names for one thing, best known first.
const fs = require('fs'), path = require('path');
module.exports = (dict) => {
  const syn = new Map(), senses = new Map();
  for (const line of fs.readFileSync(path.join(dict, 'data.noun'), 'utf8').split('\n')) {
    if (!/^\d{8} /.test(line)) continue;
    const [left, gloss] = line.split(' | '), t = left.split(' '), n = parseInt(t[3], 16), names = [];
    for (let i = 0; i < n; i++) names.push(t[4 + i * 2]);
    const kids = [], named = [], at = 4 + n * 2, p = +t[at];
    for (let i = 0; i < p; i++) if (t[at + 1 + i * 4] === '~') kids.push(t[at + 2 + i * 4]); else if (t[at + 1 + i * 4] === '~i') named.push(t[at + 2 + i * 4]); // kinds, then named examples like real cities
    syn.set(t[0], { names, kids, named, gloss });
  }
  for (const line of fs.readFileSync(path.join(dict, 'index.noun'), 'utf8').split('\n')) {
    if (line.startsWith(' ') || !line) continue;
    const t = line.trim().split(' '), n = +t[2]; senses.set(t[0], t.slice(-n));
  }
  // roots look like "dog#1", the first meaning of dog. cut drops whole branches.
  return (roots, cut = [], real = false) => {
    const id = (r) => { const [w, n] = r.split('#'), s = (senses.get(w) || [])[n - 1]; if (!s) throw new Error('no ' + r); return s; };
    const skip = new Set(cut.map(id)), seen = new Set(), out = [];
    const walk = (s) => { if (seen.has(s) || skip.has(s)) return; seen.add(s); const e = syn.get(s);
      // rank 0 is the word's most common meaning. Rare meanings only confuse people.
      out.push({ gloss: e.gloss, all: e.names.map((w) => ({ name: w.replace(/_/g, ' '), rank: Math.max(0, (senses.get(w.toLowerCase()) || [s]).indexOf(s)) })) }); e.kids.forEach(walk); if (real) e.named.forEach(walk); };
    roots.map(id).forEach(walk);
    return out;
  };
};
