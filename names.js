// Decides whether a player name is okay to show to strangers.
// The obscenity library does most of the work. This file adds what it misses
// and lets through real names that it would block by accident.
const { RegExpMatcher, englishDataset, englishRecommendedTransformers } = require('obscenity');
const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });

// Real names and harmless words that contain a blocked one. Whole words only.
const REAL = new Set(`dikshit dixit harshit harshita nishit nishita rakshit rakshita akshit akshita lakshit lakshita arshit arshita
  darshit darshita rishit rishita ashit ashita ishita dishita parikshit shital sheetal shitanshu shitij kshitij kshitija kshitiz kshiti
  yamashita kinoshita matsushita morishita takeshita miyashita shiitake cummings cummins cumali cumming analise annalise analisa
  dickson dickinson dickens dickerson scunthorpe
  fukuda fukui fukuoka fukushima fukunaga fukumoto fukuyama fukuhara fukuzawa`.split(/\s+/));
const WHOLE = new Set(['dick', 'moby dick', 'dick grayson']); // fine only as the full name

// Blocked as a whole word, so they don't trip inside ordinary names.
const WORDS = new Set(`hitler nazi heil kkk kys pedo paedo pedophile spic phuck phuk fuk fuq paki beaner wetback gook raghead towelhead
  rape raper rapist molester incel jihadi isis 1488`.split(/\s+/));
// Blocked even when split up with spaces or symbols.
const ANYWHERE = /fuck|n[i1]gg(er|a)|faggot|cunt|killyourself|heilhitler/;

const LOOKALIKE = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', к: 'k', т: 't', н: 'h', м: 'm', в: 'b', ѕ: 's', α: 'a', ε: 'e', ο: 'o', ι: 'i', κ: 'k', υ: 'u', ƒ: 'f', ı: 'i' };
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

function nameOk(raw) {
  const s = String(raw == null ? '' : raw).normalize('NFKD').replace(/[\p{M}\p{Cf}\p{Cc}]/gu, '').toLowerCase()
    .replace(/./gu, (c) => LOOKALIKE[c] || c).trim();
  if (WHOLE.has(s.replace(/\s+/g, ' '))) return true;
  const kept = s.split(/\s+/).filter((w) => !REAL.has(w.replace(/[^a-z]/g, ''))).join(' ');
  if (!kept) return true;
  if (matcher.hasMatch(kept)) return false;
  const plain = kept.replace(/[013457@$!]/g, (c) => LEET[c]);
  const squashed = plain.replace(/[^a-z]/g, '');
  if (ANYWHERE.test(squashed) || ANYWHERE.test(squashed.replace(/(.)\1+/g, '$1$1'))) return false;
  // "s h i t" and "s.h.i.t" become one word again before checking.
  const joined = plain.replace(/(?<![a-z0-9])[a-z](?:[^a-z0-9]+[a-z](?![a-z0-9])){2,}/g, (m) => m.replace(/[^a-z]/g, ''));
  if (joined !== plain && matcher.hasMatch(joined)) return false;
  for (const text of [kept, joined]) for (const w of text.split(/[^a-z0-9]+/)) {
    const bare = w.replace(/\d+$/, '');
    if ([w, bare, w.replace(/[sz]$/, ''), bare.replace(/[sz]$/, '')].some((x) => WORDS.has(x))) return false;
  }
  return true;
}
module.exports = { nameOk };
